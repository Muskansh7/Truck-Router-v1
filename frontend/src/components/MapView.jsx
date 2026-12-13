import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { Loader } from '@googlemaps/js-api-loader'
import { CloudSun, CloudRain, CloudSnow, Wind, Layers, X, AlertCircle, RefreshCw, MapPin, Maximize2, ExternalLink } from 'lucide-react'
import './MapView.css'

let mapsLoaded = false
let loaderPromise = null

// Generate static map URL as fallback (using multiple providers for reliability)
function generateStaticMapUrl(routes, selectedRouteId, width = 800, height = 500) {
  const route = routes.find(r => r.id === selectedRouteId) || routes[0]
  if (!route?.geometry?.coordinates) return null

  const coords = route.geometry.coordinates
  if (coords.length < 2) return null

  // Get bounds
  let minLat = coords[0][1], maxLat = coords[0][1]
  let minLon = coords[0][0], maxLon = coords[0][0]
  coords.forEach(([lon, lat]) => {
    minLat = Math.min(minLat, lat)
    maxLat = Math.max(maxLat, lat)
    minLon = Math.min(minLon, lon)
    maxLon = Math.max(maxLon, lon)
  })

  const centerLat = (minLat + maxLat) / 2
  const centerLon = (minLon + maxLon) / 2

  // Build path for static map (lat,lon format)
  const path = coords.map(([lon, lat]) => `${lat},${lon}`).join('|')
  const startLat = coords[0][1], startLon = coords[0][0]
  const endLat = coords[coords.length-1][1], endLon = coords[coords.length-1][0]

  // Calculate zoom level based on distance
  const latDiff = maxLat - minLat
  const lonDiff = maxLon - minLon
  const maxDiff = Math.max(latDiff, lonDiff)
  let zoom = 5
  if (maxDiff < 0.5) zoom = 8
  else if (maxDiff < 1) zoom = 7
  else if (maxDiff < 2) zoom = 6

  // Use multiple static map providers as fallbacks
  // 1. OpenStreetMap.de (primary) - reliable, no key needed
  const osmUrl = `https://staticmap.openstreetmap.de/staticmap.php?center=${centerLat},${centerLon}&zoom=${zoom}&size=${width}x${height}&markers=${startLat},${startLon},green-pushpin|${endLat},${endLon},red-pushpin&path=weight:5|color:0x1e40af|${path}`

  // 2. Alternative: OSM staticmap with different tile server
  const osmAltUrl = `https://staticmap.openstreetmap.fr/staticmap.php?center=${centerLat},${centerLon}&zoom=${zoom}&size=${width}x${height}&markers=${startLat},${startLon},green-pushpin|${endLat},${endLon},red-pushpin&path=weight:5|color:0x1e40af|${path}`

  // Return primary, caller can handle fallback
  return { primary: osmUrl, fallback: osmAltUrl }
}

export function MapView({
  routes,
  selectedRouteId,
  onRouteSelect,
  showHeatmap,
  heatmapHour,
  onHeatmapToggle,
  onHeatmapHourChange,
  compact = false,
}) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const polylinesRef = useRef({})
  const heatmapLayerRef = useRef(null)
  const markersRef = useRef({})
  const [mapError, setMapError] = useState(null)
  const [mapLoading, setMapLoading] = useState(true)
  const [useStaticMap, setUseStaticMap] = useState(false)
  const [bounds, setBounds] = useState(null)

  // Initialize Google Maps
  useEffect(() => {
    if (!window.google?.maps) {
      if (!loaderPromise) {
        const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
        console.log('[MapView] Loading Google Maps with API key:', apiKey ? `${apiKey.slice(0,10)}...` : 'MISSING')
        if (!apiKey) {
          setMapError('Google Maps API key not configured. Add VITE_GOOGLE_MAPS_API_KEY to .env')
          setMapLoading(false)
          setUseStaticMap(true)
          return
        }
        loaderPromise = new Loader({
          apiKey,
          version: 'weekly',
          libraries: ['geometry', 'visualization'],
        }).load()
      }

      loaderPromise
        .then(() => {
          console.log('[MapView] Google Maps loaded successfully')
          mapsLoaded = true
          setMapLoading(false)
          initializeMap()
        })
        .catch((err) => {
          console.error('[MapView] Failed to load Google Maps:', err)
          setMapLoading(false)
          setUseStaticMap(true)
          const origin = window.location.origin
          if (err.message?.includes('RefererNotAllowedMapError')) {
            setMapError(`API key referrer restriction: Add ${origin}/* to allowed referrers in Google Cloud Console`)
          } else if (err.message?.includes('ApiNotActivatedMapError')) {
            setMapError('Maps JavaScript API not enabled. Enable it in Google Cloud Console > APIs & Services')
          } else if (err.message?.includes('InvalidKeyMapError')) {
            setMapError('Invalid API key. Check VITE_GOOGLE_MAPS_API_KEY in .env')
          } else if (err.message?.includes('QuotaExceeded')) {
            setMapError('API quota exceeded. Check billing in Google Cloud Console')
          } else {
            setMapError(`Failed to load map: ${err.message}. Showing static map fallback.`)
          }
        })
    } else {
      console.log('[MapView] Google Maps already loaded')
      mapsLoaded = true
      setMapLoading(false)
      initializeMap()
    }

    return () => {}
  }, [])

  // Retry handler
  const handleRetry = useCallback(() => {
    setMapError(null)
    setMapLoading(true)
    setUseStaticMap(false)
    loaderPromise = null
    mapsLoaded = false
    window.location.reload()
  }, [])

  // Initialize the Google Map instance
  const initializeMap = useCallback(() => {
    if (!mapRef.current || mapInstanceRef.current || !window.google?.maps) return

    const map = new window.google.maps.Map(mapRef.current, {
      center: { lat: 39.8283, lng: -98.5795 },
      zoom: 4,
      mapTypeId: 'roadmap',
      styles: [
        { featureType: 'poi', stylers: [{ visibility: 'off' }] },
        { featureType: 'transit', stylers: [{ visibility: 'off' }] },
      ],
      gestureHandling: 'cooperative',
      fullscreenControl: false,
      streetViewControl: false,
      mapTypeControl: false,
    })

    mapInstanceRef.current = map
    fitMapToRoutes()
  }, [routes])

  const fitMapToRoutes = useCallback(() => {
    const map = mapInstanceRef.current
    if (!map || !routes.length) return

    const bounds = new window.google.maps.LatLngBounds()
    let hasCoordinates = false

    routes.forEach(route => {
      if (route.geometry?.coordinates) {
        route.geometry.coordinates.forEach(([lng, lat]) => {
          bounds.extend(new window.google.maps.LatLng(lat, lng))
          hasCoordinates = true
        })
      }
    })

    if (hasCoordinates) {
      map.fitBounds(bounds, { top: 80, right: 80, bottom: 80, left: 80 })
      window.google.maps.event.addListenerOnce(map, 'idle', () => {
        if (map.getZoom() > 10) map.setZoom(10)
      })
    }
  }, [routes])

  // Update routes on map when data changes
  useEffect(() => {
    if (!mapInstanceRef.current || !mapsLoaded || useStaticMap) return
    renderRoutes()
  }, [routes, selectedRouteId, showHeatmap, heatmapHour])

  const renderRoutes = useCallback(() => {
    const map = mapInstanceRef.current
    if (!map) return

    Object.values(polylinesRef.current).forEach(poly => poly.setMap(null))
    polylinesRef.current = {}

    if (heatmapLayerRef.current) {
      heatmapLayerRef.current.setMap(null)
      heatmapLayerRef.current = null
    }

    Object.values(markersRef.current).forEach(marker => marker.setMap(null))
    markersRef.current = {}

    if (showHeatmap && selectedRouteId) {
      renderHeatmap()
    } else {
      routes.forEach(route => {
        const polyline = createRoutePolyline(route)
        if (polyline) {
          polylinesRef.current[route.id] = polyline
          polyline.setMap(map)
          polyline.addListener('click', () => {
            onRouteSelect(route.id)
          })
        }

        if (route.id === selectedRouteId) {
          addRouteMarkers(route)
        }
      })
    }
  }, [routes, selectedRouteId, showHeatmap, heatmapHour, onRouteSelect])

  // Build risk legend data for the selected route
  const legendItems = useMemo(() => {
    const route = routes.find(r => r.id === selectedRouteId) || routes[0]
    if (!route) return []

    const items = []
    if (route.no_travel_miles > 0) items.push({ label: `No Travel: ${route.no_travel_miles} mi`, color: '#dc2626' })
    if (route.severe_miles > 0) items.push({ label: `Severe: ${route.severe_miles} mi`, color: '#ea580c' })
    if (route.high_miles > 0) items.push({ label: `High: ${route.high_miles} mi`, color: '#d97706' })
    if (route.moderate_miles > 0) items.push({ label: `Moderate: ${route.moderate_miles} mi`, color: '#0284c7' })
    if (route.low_miles > 0) items.push({ label: `Low: ${route.low_miles} mi`, color: '#059669' })
    return items
  }, [routes, selectedRouteId])

  const createRoutePolyline = (route) => {
    if (!route.geometry?.coordinates) return null

    const path = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }))
    const isSelected = route.id === selectedRouteId
    const isRecommended = route.is_recommended

    let strokeColor = '#1e40af'
    if (route.no_travel_miles > 0) strokeColor = '#dc2626'
    else if (route.severe_miles > 0) strokeColor = '#ea580c'
    else if (route.high_miles > 0) strokeColor = '#d97706'
    else if (route.is_recommended) strokeColor = '#059669'

    return new window.google.maps.Polyline({
      path,
      geodesic: true,
      strokeColor,
      strokeOpacity: isSelected ? 1 : 0.7,
      strokeWeight: isSelected ? 6 : 4,
      icons: isSelected ? [{
        icon: {
          path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
          scale: 3,
          strokeColor: '#fff',
          strokeWeight: 2,
        },
        offset: '100%',
        repeat: '50px',
      }] : [],
      zIndex: isSelected ? 10 : (isRecommended ? 5 : 1),
    })
  }

  const addRouteMarkers = (route) => {
    if (!route.geometry?.coordinates) return

    const coords = route.geometry.coordinates
    const start = coords[0]
    const end = coords[coords.length - 1]

    const startMarker = new window.google.maps.Marker({
      position: { lat: start[1], lng: start[0] },
      map: mapInstanceRef.current,
      title: 'Origin',
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: '#059669',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
      zIndex: 20,
    })

    const endMarker = new window.google.maps.Marker({
      position: { lat: end[1], lng: end[0] },
      map: mapInstanceRef.current,
      title: 'Destination',
      icon: {
        path: window.google.maps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: '#dc2626',
        fillOpacity: 1,
        strokeColor: '#fff',
        strokeWeight: 2,
      },
      zIndex: 20,
    })

    markersRef.current[`${route.id}-start`] = startMarker
    markersRef.current[`${route.id}-end`] = endMarker

    if (route.checkpoints) {
      route.checkpoints.forEach((cp, i) => {
        if (i % 3 === 0) {
          const marker = new window.google.maps.Marker({
            position: { lat: cp.latitude, lng: cp.longitude },
            map: mapInstanceRef.current,
            title: `Checkpoint ${cp.sequence}: ${cp.miles_from_start} mi`,
            icon: {
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 6,
              fillColor: getRiskColor(cp.load_adjusted_risk),
              fillOpacity: 0.8,
              strokeColor: '#fff',
              strokeWeight: 1.5,
            },
            zIndex: 15,
          })
          markersRef.current[`${route.id}-cp-${i}`] = marker
        }
      })
    }
  }

  const renderHeatmap = useCallback(() => {
    const map = mapInstanceRef.current
    const route = routes.find(r => r.id === selectedRouteId)
    if (!map || !route?.checkpoints) return

    const heatmapData = route.checkpoints
      .filter((_, i) => i % 2 === 0)
      .map(cp => {
        const weight = getRiskWeight(cp.load_adjusted_risk)
        return new window.google.maps.LatLng(cp.latitude, cp.longitude)
      })

    if (window.google.maps.visualization) {
      heatmapLayerRef.current = new window.google.maps.visualization.HeatmapLayer({
        data: heatmapData,
        map,
        radius: 30,
        opacity: 0.7,
        gradient: [
          'rgba(5, 150, 105, 0)',
          'rgba(5, 150, 105, 0.5)',
          'rgba(2, 132, 199, 0.7)',
          'rgba(217, 119, 6, 0.8)',
          'rgba(234, 88, 12, 0.9)',
          'rgba(220, 38, 38, 1)',
        ],
      })
    }
  }, [routes, selectedRouteId])

  const getRiskColor = (risk) => {
    const colors = {
      LOW: '#059669',
      MODERATE: '#0284c7',
      HIGH: '#d97706',
      SEVERE: '#ea580c',
      NO_TRAVEL: '#dc2626',
    }
    return colors[risk] || '#1e40af'
  }

  const getRiskWeight = (risk) => {
    const weights = {
      LOW: 0.2,
      MODERATE: 0.4,
      HIGH: 0.6,
      SEVERE: 0.8,
      NO_TRAVEL: 1.0,
    }
    return weights[risk] || 0.2
  }

  // Static map fallback
  const staticMapUrls = generateStaticMapUrl(routes, selectedRouteId)
  const [staticMapSrc, setStaticMapSrc] = useState(staticMapUrls?.primary || '')

  // Handle fallback on error
  const handleStaticMapError = useCallback(() => {
    if (staticMapSrc === staticMapUrls?.primary && staticMapUrls?.fallback) {
      setStaticMapSrc(staticMapUrls.fallback)
    } else {
      setStaticMapFailed(true)
    }
  }, [staticMapSrc, staticMapUrls])

  if (mapError && !useStaticMap) {
    return (
      <div className="map-container map-error">
        <div className="map-error-content">
          <AlertCircle size={48} />
          <h3>Map Unavailable</h3>
          <p>{mapError}</p>
          <p className="map-error-hint">Check browser console (F12) for detailed error</p>
          <button className="btn btn-secondary" onClick={handleRetry}>
            <RefreshCw size={16} /> Retry Google Maps
          </button>
          <button className="btn btn-primary" onClick={() => setUseStaticMap(true)}>
            <MapPin size={16} /> Use Static Map
          </button>
        </div>
      </div>
    )
  }

  if (mapLoading) {
    return (
      <div className="map-container map-loading">
        <div className="map-loading-content">
          <div className="spinner" />
          <p>Loading Google Maps...</p>
        </div>
      </div>
    )
  }

  if (useStaticMap || !window.google?.maps) {
    const [staticMapFailed, setStaticMapFailed] = useState(false)

    if (staticMapFailed || !staticMapSrc) {
      return (
        <div className="map-container map-static">
          <div className="map-error-content">
            <AlertCircle size={48} />
            <h3>Static Map Unavailable</h3>
            <p>Could not load map preview from OpenStreetMap</p>
            <p className="map-error-hint">Try opening in Google Maps for full interactive view</p>
            <div className="static-map-fallback-actions">
              <button className="btn btn-secondary" onClick={handleRetry}>
                <RefreshCw size={16} /> Retry Google Maps
              </button>
              <a
                href={`https://www.google.com/maps/dir/${routes.map(r => r.geometry?.coordinates?.[0]?.join(',')).filter(Boolean).join('/')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <ExternalLink size={16} /> Open in Google Maps
              </a>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="map-container map-static">
        <img
          src={staticMapSrc}
          alt="Route map preview"
          className="static-map-image"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          onError={handleStaticMapError}
        />
        <div className="static-map-overlay">
          <p className="static-map-notice">Showing static map preview (OpenStreetMap)</p>
          <p className="static-map-hint">Configure Google Maps API for interactive map with heatmap</p>
          <div className="static-map-fallback-actions">
            <button className="btn btn-secondary" onClick={handleRetry}>
              <RefreshCw size={16} /> Retry Google Maps
            </button>
            <a
              href={`https://www.google.com/maps/dir/${routes.map(r => r.geometry?.coordinates?.[0]?.join(',')).filter(Boolean).join('/')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <ExternalLink size={16} /> Open in Google Maps
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="map-panel">
      {!compact && (
        <div className="map-header">
          <div className="map-header-title">
            <h3>Route Map</h3>
            <span className="route-count">{routes.length} route{routes.length > 1 ? 's' : ''}</span>
          </div>
          <div className="map-controls">
            <button
              className={`map-control-btn ${showHeatmap ? 'active' : ''}`}
              onClick={() => onHeatmapToggle(!showHeatmap)}
              title={showHeatmap ? 'Hide Heatmap' : 'Show Weather Heatmap'}
            >
              <Layers size={18} className="icon" />
              <span>Heatmap</span>
            </button>
            <a
              href={`https://www.google.com/maps/dir/${routes.map(r => r.geometry?.coordinates?.[0]?.join(',')).filter(Boolean).join('/')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="map-control-btn map-external-link"
              title="Open in Google Maps"
            >
              <ExternalLink size={18} className="icon" />
              <span>Open in Google Maps</span>
            </a>
          </div>
        </div>
      )}
      <div className="map-container" ref={mapRef} />
      {!showHeatmap && legendItems.length > 0 && (
        <div className={`map-legend ${compact ? 'compact' : ''}`}>
          <div className="map-legend-title">Risk Legend</div>
          <div className="map-legend-items">
            {legendItems.map((item, i) => (
              <div key={i} className="map-legend-item">
                <div className="legend-color" style={{ backgroundColor: item.color }} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {showHeatmap && !compact && (
        <div className="heatmap-slider-container">
          <div className="heatmap-slider-label">
            <span>Forecast Hour: {heatmapHour}h</span>
            <span className="current-hour">{heatmapHour === 0 ? 'Now' : `${heatmapHour}h ahead`}</span>
          </div>
          <input
            type="range"
            min="0"
            max="47"
            value={heatmapHour}
            onChange={(e) => onHeatmapHourChange(parseInt(e.target.value, 10))}
            className="heatmap-slider"
            aria-label="Forecast hour slider"
          />
        </div>
      )}
    </div>
  )
}