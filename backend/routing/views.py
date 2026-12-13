"""
API views for the truck routing application.
"""
from datetime import datetime
import requests
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.conf import settings

from .models import RouteRequest, RouteOption, WeatherCheckpoint
from .services import (
    RoutingService, WeatherService,
    calculate_route_risk, rank_routes,
    generate_checkpoints_along_route,
)


@api_view(['GET'])
def health_check(request):
    """Health check endpoint for Render."""
    return Response({'status': 'healthy', 'service': 'truck-routing-api'})


@csrf_exempt
@api_view(['POST'])
def calculate_routes(request):
    """
    Main endpoint to calculate routes with weather risk analysis.
    Expects: origin, destination, departure_time, load_weight_lbs
    Returns: 3 ranked route options with checkpoints, risk levels, and recommendation.
    """
    data = request.data

    # Validate required fields
    required = ['origin', 'destination', 'departure_time', 'load_weight_lbs']
    for field in required:
        if field not in data:
            return Response(
                {'error': f'Missing required field: {field}'},
                status=status.HTTP_400_BAD_REQUEST
            )

    try:
        origin = data['origin'].strip()
        destination = data['destination'].strip()
        departure_time = datetime.fromisoformat(data['departure_time'].replace('Z', '+00:00'))
        load_weight_lbs = int(data['load_weight_lbs'])

        if load_weight_lbs < 0 or load_weight_lbs > 80000:
            return Response(
                {'error': 'Load weight must be between 0 and 80,000 lbs'},
                status=status.HTTP_400_BAD_REQUEST
            )
    except (ValueError, TypeError) as e:
        return Response(
            {'error': f'Invalid data format: {str(e)}'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Save request
    route_request = RouteRequest.objects.create(
        origin=origin,
        destination=destination,
        departure_time=departure_time,
        load_weight_lbs=load_weight_lbs,
    )

    # Get routes from routing service
    routing_service = RoutingService()
    routes = routing_service.get_routes(origin, destination, departure_time)

    if not routes:
        return Response(
            {'error': 'Could not calculate routes. Please check locations.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    # Generate checkpoints for each route - adaptive interval based on distance
    # Shorter routes: 25 miles, Medium: 50 miles, Long: 100 miles
    for route in routes:
        distance = route['distance_miles']
        if distance < 300:
            interval = 25
        elif distance < 800:
            interval = 50
        else:
            interval = 100
        route['checkpoints'] = generate_checkpoints_along_route(
            route['geometry'], interval
        )

    # Get weather for all UNIQUE checkpoints across all routes (deduplicate by location)
    seen_locations = set()
    all_checkpoints = []
    for route in routes:
        for cp in route['checkpoints']:
            key = f"{cp['latitude']:.3f},{cp['longitude']:.3f}"
            if key not in seen_locations:
                seen_locations.add(key)
                all_checkpoints.append(cp)

    weather_service = WeatherService()
    corridor_weather = weather_service.get_forecast_along_corridor(
        all_checkpoints, departure_time
    )

    # Calculate risk for each route
    for route in routes:
        risk_data = calculate_route_risk(
            route, route['checkpoints'], corridor_weather,
            load_weight_lbs, departure_time
        )
        route.update(risk_data)

    # Rank routes
    ranked_routes = rank_routes(routes)

    # Save to database and collect route objects
    route_objects = []
    for route_data in ranked_routes:
        route_obj = RouteOption.objects.create(
            request=route_request,
            name=route_data['name'],
            distance_miles=route_data['distance_miles'],
            duration_hours=route_data['duration_hours'],
            geometry={'type': 'LineString', 'coordinates': route_data['geometry']},
            checkpoints=route_data['checkpoints'],
            severe_miles=route_data['severe_miles'],
            high_miles=route_data['high_miles'],
            moderate_miles=route_data['moderate_miles'],
            low_miles=route_data['low_miles'],
            no_travel_miles=route_data['no_travel_miles'],
            avg_risk_score=route_data['avg_risk_score'],
            is_recommended=route_data['is_recommended'],
        )
        route_objects.append(route_obj)

        # Save weather checkpoints
        for cp in route_data['checkpoints']:
            WeatherCheckpoint.objects.create(
                route=route_obj,
                sequence=cp['sequence'],
                latitude=cp['latitude'],
                longitude=cp['longitude'],
                miles_from_start=cp['miles_from_start'],
                eta=datetime.fromisoformat(cp['eta'].replace('Z', '+00:00')),
                wind_speed_mph=cp['wind_speed_mph'],
                rain_in_per_hr=cp['rain_in_per_hr'],
                snow_in_per_hr=cp['snow_in_per_hr'],
                wind_risk=cp['wind_risk'],
                rain_risk=cp['rain_risk'],
                snow_risk=cp['snow_risk'],
                overall_risk=cp['overall_risk'],
                load_adjusted_risk=cp['load_adjusted_risk'],
            )

    # Prepare response
    response_data = {
        'request_id': str(route_request.id),
        'origin': origin,
        'destination': destination,
        'departure_time': departure_time.isoformat(),
        'load_weight_lbs': load_weight_lbs,
        'routes': [
            {
                'id': str(route_obj.id),
                'name': route_data['name'],
                'distance_miles': route_data['distance_miles'],
                'duration_hours': route_data['duration_hours'],
                'geometry': route_data['geometry'],
                'checkpoints': route_data['checkpoints'],
                'severe_miles': route_data['severe_miles'],
                'high_miles': route_data['high_miles'],
                'moderate_miles': route_data['moderate_miles'],
                'low_miles': route_data['low_miles'],
                'no_travel_miles': route_data['no_travel_miles'],
                'avg_risk_score': route_data['avg_risk_score'],
                'is_recommended': route_data['is_recommended'],
                'rank': route_data['rank'],
            }
            for route_data, route_obj in zip(ranked_routes, route_objects)
        ],
        'recommended_route': next(
            (r for r in ranked_routes if r['is_recommended']), None
        )['name'] if any(r['is_recommended'] for r in ranked_routes) else None,
    }

    return Response(response_data)


@api_view(['GET'])
def get_route_history(request):
    """Get recent route requests."""
    requests_qs = RouteRequest.objects.all()[:20]
    data = [
        {
            'id': str(r.id),
            'origin': r.origin,
            'destination': r.destination,
            'departure_time': r.departure_time.isoformat(),
            'load_weight_lbs': r.load_weight_lbs,
            'created_at': r.created_at.isoformat(),
            'routes_count': r.routes.count(),
        }
        for r in requests_qs
    ]
    return Response({'history': data})


@api_view(['GET'])
def get_route_detail(request, request_id):
    """Get detailed route analysis for a specific request."""
    try:
        route_request = RouteRequest.objects.get(id=request_id)
    except RouteRequest.DoesNotExist:
        return Response(
            {'error': 'Route request not found'},
            status=status.HTTP_404_NOT_FOUND
        )

    routes = route_request.routes.all()
    data = {
        'request': {
            'id': str(route_request.id),
            'origin': route_request.origin,
            'destination': route_request.destination,
            'departure_time': route_request.departure_time.isoformat(),
            'load_weight_lbs': route_request.load_weight_lbs,
            'created_at': route_request.created_at.isoformat(),
        },
        'routes': [
            {
                'id': str(r.id),
                'name': r.name,
                'distance_miles': r.distance_miles,
                'duration_hours': r.duration_hours,
                'geometry': r.geometry,
                'checkpoints': r.checkpoints,
                'severe_miles': r.severe_miles,
                'high_miles': r.high_miles,
                'moderate_miles': r.moderate_miles,
                'low_miles': r.low_miles,
                'no_travel_miles': r.no_travel_miles,
                'avg_risk_score': r.avg_risk_score,
                'is_recommended': r.is_recommended,
            }
            for r in routes
        ],
    }
    return Response(data)


@api_view(['GET'])
def get_weather_heatmap(request):
    """
    Get weather heatmap data for a corridor.
    Query params: origin, destination, departure_time, hours (default 48)
    Returns grid of weather risk for map visualization.
    """
    origin = request.GET.get('origin')
    destination = request.GET.get('destination')
    departure_time_str = request.GET.get('departure_time')
    hours = int(request.GET.get('hours', 48))

    if not all([origin, destination, departure_time_str]):
        return Response(
            {'error': 'Missing required parameters: origin, destination, departure_time'},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:
        departure_time = datetime.fromisoformat(departure_time_str.replace('Z', '+00:00'))
    except ValueError:
        return Response(
            {'error': 'Invalid departure_time format'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Get a sample route for the corridor
    routing_service = RoutingService()
    routes = routing_service.get_routes(origin, destination, departure_time)

    if not routes:
        return Response(
            {'error': 'Could not calculate route for heatmap'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

    # Use the first route for heatmap corridor
    route = routes[0]
    checkpoints = generate_checkpoints_along_route(route['geometry'], 25)

    weather_service = WeatherService()
    corridor_weather = weather_service.get_forecast_along_corridor(checkpoints, departure_time)

    # Build heatmap data: for each checkpoint, get risk at each hour
    heatmap_data = []
    for cp in checkpoints:
        key = f"{cp['latitude']:.4f},{cp['longitude']:.4f}"
        forecasts = corridor_weather.get(key, [])

        hourly_risks = []
        for fc in forecasts[:hours]:
            wind_risk = get_wind_risk(fc['wind_speed_mph'])
            rain_risk = get_rain_risk(fc['rain_in_per_hr'])
            snow_risk = get_snow_risk(fc['snow_in_per_hr'])
            overall = get_overall_risk(wind_risk, rain_risk, snow_risk)
            hourly_risks.append({
                'datetime': fc['datetime'].isoformat(),
                'risk_level': overall,
                'risk_score': RISK_SCORES[overall],
                'wind_mph': fc['wind_speed_mph'],
                'rain_in_hr': fc['rain_in_per_hr'],
                'snow_in_hr': fc['snow_in_per_hr'],
            })

        heatmap_data.append({
            'latitude': cp['latitude'],
            'longitude': cp['longitude'],
            'miles_from_start': cp['miles_from_start'],
            'hourly_risks': hourly_risks,
        })

    return Response({
        'corridor': heatmap_data,
        'route_geometry': route['geometry'],
        'hours': hours,
    })


@api_view(['GET'])
def search_locations(request):
    """
    Search/autocomplete locations using geocoding services.
    Query params: q (search query), limit (default 5)
    Returns list of locations with display_name, lat, lon
    Priority: Serper Google Search + Nominatim > Nominatim direct
    """
    query = request.GET.get('q', '').strip()
    limit = int(request.GET.get('limit', 5))

    if not query or len(query) < 2:
        return Response({'results': []})

    results = []

    # 1. Try Serper (Google Search) first - most accurate for places
    # Serper places endpoint returns empty, so we use search + Nominatim geocoding
    serper_key = getattr(settings, 'SERPER_API_KEY', '')
    if serper_key:
        try:
            url = 'https://google.serper.dev/search'
            headers = {'X-API-KEY': serper_key, 'Content-Type': 'application/json'}
            payload = {'q': f"{query} location", 'num': limit}
            resp = requests.post(url, json=payload, headers=headers, timeout=10)
            if resp.status_code == 200:
                data = resp.json()
                # Extract potential place names from organic results
                for result in data.get('organic', [])[:limit]:
                    title = result.get('title', '')
                    # Try to geocode the title via Nominatim for coordinates
                    try:
                        geo_url = 'https://nominatim.openstreetmap.org/search'
                        geo_params = {'q': title, 'format': 'json', 'limit': 1}
                        geo_headers = {'User-Agent': 'TruckRoutingApp/1.0'}
                        geo_resp = requests.get(geo_url, params=geo_params, headers=geo_headers, timeout=5)
                        if geo_resp.status_code == 200:
                            geo_data = geo_resp.json()
                            if geo_data:
                                display_name = geo_data[0].get('display_name', title)
                                # Avoid duplicates
                                if not any(r['display_name'] == display_name for r in results):
                                    results.append({
                                        'display_name': display_name,
                                        'latitude': float(geo_data[0]['lat']),
                                        'longitude': float(geo_data[0]['lon']),
                                        'source': 'serper+nominatim',
                                    })
                    except Exception:
                        pass
        except Exception as e:
            print(f"Serper search error: {e}")

    # 2. Fallback: use Nominatim (OpenStreetMap) directly
    if len(results) < limit:
        try:
            url = 'https://nominatim.openstreetmap.org/search'
            params = {'q': query, 'format': 'json', 'limit': limit - len(results), 'addressdetails': 1}
            headers = {'User-Agent': 'TruckRoutingApp/1.0'}
            resp = requests.get(url, params=params, headers=headers, timeout=10)
            if resp.status_code == 200:
                data = resp.json()
                for item in data:
                    display_name = item.get('display_name', query)
                    # Avoid duplicates
                    if not any(r['display_name'] == display_name for r in results):
                        results.append({
                            'display_name': display_name,
                            'latitude': float(item['lat']),
                            'longitude': float(item['lon']),
                            'source': 'nominatim',
                        })
        except Exception:
            pass

    return Response({'results': results[:limit]})


# Import risk functions for heatmap
from .services import (
    get_wind_risk, get_rain_risk, get_snow_risk, get_overall_risk, RISK_SCORES
)