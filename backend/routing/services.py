"""
Core services for routing, weather, and risk calculation.
"""
import os
import requests
import math
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Tuple, Optional
from django.conf import settings


# Risk thresholds from assessment
WIND_THRESHOLDS = [
    (55, 'NO_TRAVEL'),
    (45, 'SEVERE'),
    (35, 'HIGH'),
    (25, 'MODERATE'),
    (0, 'LOW'),
]

RAIN_THRESHOLDS = [
    (1.00, 'NO_TRAVEL'),
    (0.50, 'SEVERE'),
    (0.25, 'HIGH'),
    (0.10, 'MODERATE'),
    (0, 'LOW'),
]

SNOW_THRESHOLDS = [
    (3.0, 'NO_TRAVEL'),
    (2.0, 'SEVERE'),
    (1.0, 'HIGH'),
    (0.5, 'MODERATE'),
    (0, 'LOW'),
]

RISK_SCORES = {
    'LOW': 1,
    'MODERATE': 2,
    'HIGH': 3,
    'SEVERE': 4,
    'NO_TRAVEL': 5,
}

RISK_ORDER = ['LOW', 'MODERATE', 'HIGH', 'SEVERE', 'NO_TRAVEL']


def classify_risk(value: float, thresholds: List[Tuple[float, str]]) -> str:
    """Classify a weather value into risk level based on thresholds."""
    for threshold, level in thresholds:
        if value >= threshold:
            return level
    return 'LOW'


def get_wind_risk(wind_mph: float) -> str:
    return classify_risk(wind_mph, WIND_THRESHOLDS)


def get_rain_risk(rain_in_per_hr: float) -> str:
    return classify_risk(rain_in_per_hr, RAIN_THRESHOLDS)


def get_snow_risk(snow_in_per_hr: float) -> str:
    return classify_risk(snow_in_per_hr, SNOW_THRESHOLDS)


def get_overall_risk(wind_risk: str, rain_risk: str, snow_risk: str) -> str:
    """Overall risk is the maximum of individual risks."""
    risks = [wind_risk, rain_risk, snow_risk]
    return max(risks, key=lambda r: RISK_SCORES[r])


def apply_load_rules(wind_mph: float, load_weight_lbs: int, base_risk: str) -> str:
    """
    Apply load-specific rules to adjust risk level.
    Rules from assessment:
    - ≥55 mph → No Travel for any load
    - 45–54 mph + >30,000 lb → No Travel
    - 35–44 mph + >40,000 lb → Severe
    """
    if wind_mph >= 55:
        return 'NO_TRAVEL'
    if 45 <= wind_mph <= 54 and load_weight_lbs > 30000:
        return 'NO_TRAVEL'
    if 35 <= wind_mph <= 44 and load_weight_lbs > 40000:
        return 'SEVERE'
    return base_risk


def calculate_risk_score(risk_level: str) -> int:
    return RISK_SCORES.get(risk_level, 0)


def interpolate_coords(coord1: Tuple[float, float], coord2: Tuple[float, float], fraction: float) -> Tuple[float, float]:
    """Linear interpolation between two coordinates."""
    lat1, lon1 = coord1
    lat2, lon2 = coord2
    lat = lat1 + (lat2 - lat1) * fraction
    lon = lon1 + (lon2 - lon1) * fraction
    return (lat, lon)


def haversine_distance(coord1: Tuple[float, float], coord2: Tuple[float, float]) -> float:
    """Calculate distance in miles between two lat/lon points."""
    lat1, lon1 = math.radians(coord1[0]), math.radians(coord1[1])
    lat2, lon2 = math.radians(coord2[0]), math.radians(coord2[1])

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon/2)**2
    c = 2 * math.asin(math.sqrt(a))

    # Earth radius in miles
    r = 3958.8
    return c * r


def generate_checkpoints_along_route(geometry: List[List[float]], interval_miles: float) -> List[Dict]:
    """
    Generate checkpoint positions along a route at specified mile intervals.
    geometry: List of [lon, lat] coordinates (GeoJSON format)
    Returns list of checkpoints with lat, lon, miles_from_start
    """
    if not geometry or len(geometry) < 2:
        return []

    # Convert to (lat, lon) tuples
    coords = [(pt[1], pt[0]) for pt in geometry]

    # Calculate cumulative distances
    segments = []
    cumulative = 0.0
    for i in range(len(coords) - 1):
        dist = haversine_distance(coords[i], coords[i+1])
        segments.append({
            'start': coords[i],
            'end': coords[i+1],
            'distance': dist,
            'cumulative_start': cumulative,
            'cumulative_end': cumulative + dist,
        })
        cumulative += dist

    total_distance = cumulative
    checkpoints = []

    # Generate checkpoints at each interval
    interval_count = int(total_distance / interval_miles)
    for i in range(1, interval_count + 1):
        target_miles = i * interval_miles

        # Find segment containing this checkpoint
        for seg in segments:
            if seg['cumulative_start'] <= target_miles <= seg['cumulative_end']:
                fraction = (target_miles - seg['cumulative_start']) / seg['distance'] if seg['distance'] > 0 else 0
                lat, lon = interpolate_coords(seg['start'], seg['end'], fraction)
                checkpoints.append({
                    'latitude': lat,
                    'longitude': lon,
                    'miles_from_start': target_miles,
                })
                break

    return checkpoints


class RoutingService:
    """Service for getting routes from OpenRouteService (heigit.org) or fallback."""

    def __init__(self):
        self.api_key = getattr(settings, 'ORS_API_KEY', '')
        # Correct heigit.org ORS routing endpoint
        self.base_url = 'https://api.heigit.org/openrouteservice/v2/directions/driving-hgv'

    def get_routes(self, origin: str, destination: str, departure_time: datetime) -> List[Dict]:
        """
        Get 3 route alternatives from routing API.
        Returns list of routes with geometry, distance, duration.
        """
        # Geocode origin and destination
        origin_coords = self._geocode(origin)
        dest_coords = self._geocode(destination)

        if not origin_coords or not dest_coords:
            return self._get_mock_routes(origin, destination)

        if not self.api_key:
            return self._get_mock_routes(origin, destination)

        api_routes = []
        try:
            # Request multiple alternatives
            params = {
                'api_key': self.api_key,
                'start': f"{origin_coords[1]},{origin_coords[0]}",  # lon,lat
                'end': f"{dest_coords[1]},{dest_coords[0]}",
                'alternative_routes': '{"target_count": 3, "weight_factor": 1.5, "share_factor": 0.6}',
                'preference': 'recommended',
                'units': 'mi',
            }

            response = requests.get(self.base_url, params=params, timeout=30)
            if response.status_code == 200:
                data = response.json()
                api_routes = self._parse_ors_response(data)
            else:
                print(f"Routing API error: {response.status_code} - {response.text[:200]}")
        except Exception as e:
            print(f"Routing API error: {e}")

        # If API returns fewer than 3 routes, supplement with mock routes
        if len(api_routes) >= 3:
            return api_routes[:3]

        # Get existing route names to avoid duplicates
        existing_names = [r['name'] for r in api_routes]

        # Get mock routes to supplement
        mock_routes = self._get_mock_routes(origin, destination, existing_names)

        # Combine: use API routes first, then mock routes
        # Ensure we don't duplicate the first route
        combined = list(api_routes)
        for mock_route in mock_routes:
            if len(combined) >= 3:
                break
            # Check if this mock route is too similar to existing ones
            is_duplicate = False
            for existing in combined:
                dist_diff = abs(existing['distance_miles'] - mock_route['distance_miles'])
                if dist_diff < 5:  # Within 5 miles
                    is_duplicate = True
                    break
            if not is_duplicate:
                combined.append(mock_route)

        return combined[:3]

    def _geocode(self, location: str) -> Optional[Tuple[float, float]]:
        """Geocode a location string to (lat, lon) using Nominatim (OSM)."""
        # heigit.org ORS doesn't provide geocoding - use Nominatim directly
        try:
            url = 'https://nominatim.openstreetmap.org/search'
            params = {'q': location, 'format': 'json', 'limit': 1}
            headers = {'User-Agent': 'TruckRoutingApp/1.0'}
            resp = requests.get(url, params=params, headers=headers, timeout=10)
            if resp.status_code == 200:
                data = resp.json()
                if data:
                    return (float(data[0]['lat']), float(data[0]['lon']))
        except Exception as e:
            print(f"Nominatim geocoding error: {e}")

        return None

    def _parse_ors_response(self, data: Dict) -> List[Dict]:
        """Parse ORS response into standardized route format.
        heigit.org returns GeoJSON FeatureCollection with features array.
        """
        routes = []

        # Handle new heigit.org GeoJSON format
        if 'features' in data:
            for i, feature in enumerate(data.get('features', [])):
                geometry = feature['geometry']['coordinates']  # [lon, lat]
                # Get properties from feature
                props = feature.get('properties', {})
                summary = props.get('summary', {})
                distance = summary.get('distance', 0) / 1609.34  # meters to miles
                duration = summary.get('duration', 0) / 3600  # seconds to hours

                routes.append({
                    'name': ['Fastest', 'Balanced', 'Safest'][i] if i < 3 else f'Route {i+1}',
                    'geometry': geometry,
                    'distance_miles': round(distance, 1),
                    'duration_hours': round(duration, 2),
                })
        # Handle legacy ORS format (routes array)
        elif 'routes' in data:
            for i, route in enumerate(data.get('routes', [])):
                geometry = route['geometry']['coordinates']  # [lon, lat]
                distance = route['summary']['distance'] / 1609.34  # meters to miles
                duration = route['summary']['duration'] / 3600  # seconds to hours

                routes.append({
                    'name': ['Fastest', 'Balanced', 'Safest'][i] if i < 3 else f'Route {i+1}',
                    'geometry': geometry,
                    'distance_miles': round(distance, 1),
                    'duration_hours': round(duration, 2),
                })
        return routes[:3]

    def _get_mock_routes(self, origin: str, destination: str, existing_names: List[str] = None) -> List[Dict]:
        """Generate mock routes for development/testing."""
        # Get coordinates for mock routes
        origin_coords = self._geocode(origin) or (40.7128, -74.0060)  # NYC default
        dest_coords = self._geocode(destination) or (34.0522, -118.2437)  # LA default

        # Create 3 slightly different paths
        base_distance = haversine_distance(origin_coords, dest_coords)

        routes = []
        existing_names = existing_names or []

        # Default variations
        variations = [
            {'name': 'Fastest', 'distance_mult': 1.0, 'duration_mult': 1.0},
            {'name': 'Balanced', 'distance_mult': 1.05, 'duration_mult': 1.08},
            {'name': 'Safest', 'distance_mult': 1.15, 'duration_mult': 1.2},
        ]

        # If some names are already used, use alternative names
        alt_names = ['Alternative 1', 'Alternative 2', 'Scenic Route']
        name_idx = 0

        for var in variations:
            # Use alternative name if the default is already taken
            route_name = var['name']
            if route_name in existing_names:
                route_name = alt_names[name_idx] if name_idx < len(alt_names) else f'Route {len(routes)+1}'
                name_idx += 1
            # Create a curved path by adding intermediate points
            mid_lat = (origin_coords[0] + dest_coords[0]) / 2
            mid_lon = (origin_coords[1] + dest_coords[1]) / 2

            # Add some variation to the middle point
            offset = (var['distance_mult'] - 1) * 2
            mid_lat += offset
            mid_lon += offset * 0.5

            geometry = [
                [origin_coords[1], origin_coords[0]],
                [mid_lon, mid_lat],
                [dest_coords[1], dest_coords[0]],
            ]

            distance = base_distance * var['distance_mult']
            duration = (distance / settings.AVG_TRUCK_SPEED_MPH) * var['duration_mult']

            routes.append({
                'name': route_name,
                'geometry': geometry,
                'distance_miles': round(distance, 1),
                'duration_hours': round(duration, 2),
            })

        return routes


class WeatherService:
    """Service for fetching weather data from OpenWeatherMap."""

    def __init__(self):
        self.api_key = getattr(settings, 'OPENWEATHER_API_KEY', '')
        self.base_url = 'https://api.openweathermap.org/data/2.5'

    def get_forecast(self, lat: float, lon: float, hours: int = 48) -> List[Dict]:
        """
        Get hourly weather forecast for a location.
        Returns list of hourly forecasts with wind, rain, snow data.
        """
        if not self.api_key:
            return self._get_mock_forecast(hours)

        try:
            # One Call API 3.0 for hourly forecast
            url = f'{self.base_url}/onecall'
            params = {
                'lat': lat,
                'lon': lon,
                'exclude': 'current,minutely,daily,alerts',
                'units': 'imperial',
                'appid': self.api_key,
            }
            resp = requests.get(url, params=params, timeout=15)
            if resp.status_code == 200:
                data = resp.json()
                return self._parse_owm_response(data, hours)
        except Exception as e:
            print(f"Weather API error: {e}")

        return self._get_mock_forecast(hours)

    def _parse_owm_response(self, data: Dict, hours: int) -> List[Dict]:
        """Parse OpenWeatherMap response."""
        forecasts = []
        for hour_data in data.get('hourly', [])[:hours]:
            dt = datetime.fromtimestamp(hour_data['dt'], tz=timezone.utc)
            wind_speed = hour_data.get('wind_speed', 0) * 2.237  # m/s to mph

            rain = hour_data.get('rain', {}).get('1h', 0) / 25.4  # mm to inches
            snow = hour_data.get('snow', {}).get('1h', 0) / 25.4  # mm to inches

            forecasts.append({
                'datetime': dt,
                'wind_speed_mph': round(wind_speed, 1),
                'rain_in_per_hr': round(rain, 3),
                'snow_in_per_hr': round(snow, 3),
            })
        return forecasts

    def _get_mock_forecast(self, hours: int) -> List[Dict]:
        """Generate mock weather forecast for development."""
        import random
        base_time = datetime.now(timezone.utc)
        forecasts = []

        for h in range(hours):
            dt = base_time + timedelta(hours=h)
            # Simulate varying conditions
            wind = max(0, random.gauss(15, 8))
            rain = max(0, random.gauss(0.05, 0.1))
            snow = max(0, random.gauss(0, 0.05))

            forecasts.append({
                'datetime': dt,
                'wind_speed_mph': round(wind, 1),
                'rain_in_per_hr': round(rain, 3),
                'snow_in_per_hr': round(snow, 3),
            })

        return forecasts

    def get_forecast_along_corridor(self, checkpoints: List[Dict], departure_time: datetime) -> Dict:
        """
        Get weather forecast for all checkpoints along a route.
        Returns dict keyed by (lat, lon) with hourly forecasts.
        """
        corridor_weather = {}

        for cp in checkpoints:
            key = f"{cp['latitude']:.4f},{cp['longitude']:.4f}"
            if key not in corridor_weather:
                forecasts = self.get_forecast(cp['latitude'], cp['longitude'], 48)
                corridor_weather[key] = forecasts

        return corridor_weather


def calculate_route_risk(route: Dict, checkpoints: List[Dict], corridor_weather: Dict,
                         load_weight_lbs: int, departure_time: datetime) -> Dict:
    """
    Calculate risk for all checkpoints on a route.
    Returns enriched checkpoints with risk levels and route summary.
    """
    enriched_checkpoints = []
    route_severe_miles = 0
    route_high_miles = 0
    route_moderate_miles = 0
    route_low_miles = 0
    route_no_travel_miles = 0
    risk_scores = []

    # Ensure departure_time is timezone-aware (UTC)
    if departure_time.tzinfo is None:
        departure_time = departure_time.replace(tzinfo=timezone.utc)

    for i, cp in enumerate(checkpoints):
        key = f"{cp['latitude']:.4f},{cp['longitude']:.4f}"
        forecasts = corridor_weather.get(key, [])

        # Calculate ETA at this checkpoint
        hours_from_start = cp['miles_from_start'] / settings.AVG_TRUCK_SPEED_MPH
        eta = departure_time + timedelta(hours=hours_from_start)

        # Find forecast closest to ETA
        forecast = None
        min_diff = float('inf')
        for fc in forecasts:
            fc_dt = fc['datetime']
            # Ensure forecast datetime is timezone-aware
            if fc_dt.tzinfo is None:
                fc_dt = fc_dt.replace(tzinfo=timezone.utc)
            diff = abs((fc_dt - eta).total_seconds())
            if diff < min_diff:
                min_diff = diff
                forecast = fc

        if not forecast and forecasts:
            forecast = forecasts[0]

        if forecast:
            wind = forecast['wind_speed_mph']
            rain = forecast['rain_in_per_hr']
            snow = forecast['snow_in_per_hr']
        else:
            wind = rain = snow = 0

        # Classify risks
        wind_risk = get_wind_risk(wind)
        rain_risk = get_rain_risk(rain)
        snow_risk = get_snow_risk(snow)
        overall_risk = get_overall_risk(wind_risk, rain_risk, snow_risk)

        # Apply load rules
        load_adjusted_risk = apply_load_rules(wind, load_weight_lbs, overall_risk)

        # Calculate segment distance (to next checkpoint or end)
        if i < len(checkpoints) - 1:
            segment_miles = checkpoints[i+1]['miles_from_start'] - cp['miles_from_start']
        else:
            segment_miles = route['distance_miles'] - cp['miles_from_start']
        segment_miles = max(0, segment_miles)

        # Accumulate miles by risk level
        risk_level = load_adjusted_risk
        if risk_level == 'NO_TRAVEL':
            route_no_travel_miles += segment_miles
        elif risk_level == 'SEVERE':
            route_severe_miles += segment_miles
        elif risk_level == 'HIGH':
            route_high_miles += segment_miles
        elif risk_level == 'MODERATE':
            route_moderate_miles += segment_miles
        else:
            route_low_miles += segment_miles

        risk_scores.append(RISK_SCORES[risk_level])

        enriched_checkpoints.append({
            'sequence': i + 1,
            'latitude': cp['latitude'],
            'longitude': cp['longitude'],
            'miles_from_start': round(cp['miles_from_start'], 1),
            'eta': eta.isoformat(),
            'wind_speed_mph': wind,
            'rain_in_per_hr': rain,
            'snow_in_per_hr': snow,
            'wind_risk': wind_risk,
            'rain_risk': rain_risk,
            'snow_risk': snow_risk,
            'overall_risk': overall_risk,
            'load_adjusted_risk': load_adjusted_risk,
            'segment_miles': round(segment_miles, 1),
        })

    avg_risk = sum(risk_scores) / len(risk_scores) if risk_scores else 0

    return {
        'checkpoints': enriched_checkpoints,
        'severe_miles': round(route_severe_miles, 1),
        'high_miles': round(route_high_miles, 1),
        'moderate_miles': round(route_moderate_miles, 1),
        'low_miles': round(route_low_miles, 1),
        'no_travel_miles': round(route_no_travel_miles, 1),
        'avg_risk_score': round(avg_risk, 2),
    }


def rank_routes(routes: List[Dict]) -> List[Dict]:
    """
    Rank routes based on recommendation priority:
    1. Fewest Severe miles
    2. Fewest High miles
    3. Lowest average risk
    4. Shortest travel times
    """
    def sort_key(route):
        return (
            route['severe_miles'],
            route['high_miles'],
            route['avg_risk_score'],
            route['duration_hours'],
        )

    sorted_routes = sorted(routes, key=sort_key)
    for i, route in enumerate(sorted_routes):
        route['is_recommended'] = (i == 0)
        route['rank'] = i + 1
    return sorted_routes