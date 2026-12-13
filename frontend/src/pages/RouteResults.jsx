import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronUp, MapPin, Clock, AlertTriangle, CloudSun, CloudRain, CloudSnow, Wind, Loader2, RotateCcw, Info, Maximize2, X, Layers, Expand, PanelRight } from 'lucide-react'
import { routeApi } from '../lib/api'
import { format, parseISO } from 'date-fns'
import { MapView } from '../components/MapView'
import { RiskLegend } from '../components/RiskLegend'
import { HeatmapPanel } from '../components/HeatmapPanel'
import './RouteResults.css'

const RISK_COLORS = {
  LOW: '#059669',
  MODERATE: '#0284c7',
  HIGH: '#d97706',
  SEVERE: '#ea580c',
  NO_TRAVEL: '#dc2626',
}

const RISK_LABELS = {
  LOW: 'Low',
  MODERATE: 'Moderate',
  HIGH: 'High',
  SEVERE: 'Severe',
  NO_TRAVEL: 'No Travel',
}

const WEATHER_ICONS = {
  wind: Wind,
  rain: CloudRain,
  snow: CloudSnow,
}

export function RouteResults() {
  const { requestId } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedRouteId, setSelectedRouteId] = useState(null)
  const [showHeatmap, setShowHeatmap] = useState(false)
  const [heatmapHour, setHeatmapHour] = useState(0)
  const [detailsPanelOpen, setDetailsPanelOpen] = useState(true)
  const mapRef = useRef(null)
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024

  useEffect(() => {
    fetchRouteDetail()
  }, [requestId])

  const fetchRouteDetail = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await routeApi.detail(requestId)
      setData(response.data)
      if (response.data.routes.length > 0) {
        const recommended = response.data.routes.find(r => r.is_recommended)
        setSelectedRouteId(recommended?.id || response.data.routes[0].id)
      }
    } catch (err) {
      console.error('Failed to fetch route detail:', err)
      setError(err.response?.data?.error || 'Failed to load route details')
    } finally {
      setLoading(false)
    }
  }

  const selectedRoute = data?.routes?.find(r => r.id === selectedRouteId)

  if (loading) {
    return (
      <div className="route-results loading">
        <div className="loading-content">
          <Loader2 className="spinner" size={32} />
          <p>Loading route analysis...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="route-results error">
        <div className="error-content">
          <AlertTriangle size={48} />
          <h2>Unable to Load Results</h2>
          <p>{error}</p>
          <button className="btn btn-primary" onClick={fetchRouteDetail}>
            <RotateCcw size={18} /> Retry
          </button>
          <Link to="/" className="btn btn-secondary" style={{marginTop: 'var(--space-3)'}}>
            <ArrowLeft size={18} /> New Search
          </Link>
        </div>
      </div>
    )
  }

  if (!data) {
    return null
  }

  const routes = data.routes || []
  const request = data.request || data
  const origin = request?.origin || data.origin
  const destination = request?.destination || data.destination
  const departureTime = request?.departure_time || data.departure_time
  const loadWeight = request?.load_weight_lbs || data.load_weight_lbs

  return (
    <div className="route-results">
      {/* Map Panel - Left Side */}
      <div className="route-map-panel">
        <MapView
          ref={mapRef}
          routes={routes}
          selectedRouteId={selectedRouteId}
          onRouteSelect={setSelectedRouteId}
          showHeatmap={showHeatmap}
          heatmapHour={heatmapHour}
          onHeatmapToggle={setShowHeatmap}
          onHeatmapHourChange={setHeatmapHour}
        />

        {/* Floating Header Overlay */}
        <div className="map-floating-header">
          <Link to="/" className="btn btn-ghost btn-back-floating" aria-label="Back to planner">
            <ArrowLeft size={18} />
            <span>Back</span>
          </Link>
          <div className="map-floating-title">
            <h1>{origin} → {destination}</h1>
            <p className="route-meta">
              <span><Clock size={14} />{format(parseISO(departureTime), 'MMM d, yyyy h:mm a')}</span>
              <span><MapPin size={14} />{loadWeight.toLocaleString()} lbs</span>
            </p>
          </div>
          <div className="map-floating-actions">
            <button
              className={`btn btn-ghost ${showHeatmap ? 'active' : ''}`}
              onClick={() => setShowHeatmap(!showHeatmap)}
              title={showHeatmap ? 'Hide Heatmap' : 'Show Weather Heatmap'}
            >
              <Layers size={18} />
            </button>
            <a
              href={`https://www.google.com/maps/dir/${routes.map(r => r.geometry?.coordinates?.[0]?.join(',')).filter(Boolean).join('/')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost"
              title="Open in Google Maps"
            >
              <Maximize2 size={18} />
            </a>
          </div>
        </div>

        {/* Route Tabs Overlay */}
        <div className="map-floating-tabs">
          {routes.map((route) => (
            <button
              key={route.id}
              className={`map-route-tab ${route.id === selectedRouteId ? 'active' : ''} ${route.is_recommended ? 'recommended' : ''}`}
              onClick={() => setSelectedRouteId(route.id)}
            >
              <span className="map-route-tab-name">{route.name}</span>
              {route.is_recommended && <span className="map-route-tab-badge">Recommended</span>}
              <span className="map-route-tab-stats">
                {route.severe_miles > 0 && (
                  <span className="stat stat-severe" title={`${route.severe_miles} mi Severe`}>
                    <span className="stat-dot severe"></span>{route.severe_miles}
                  </span>
                )}
                {route.high_miles > 0 && (
                  <span className="stat stat-high" title={`${route.high_miles} mi High`}>
                    <span className="stat-dot high"></span>{route.high_miles}
                  </span>
                )}
                {route.moderate_miles > 0 && (
                  <span className="stat stat-moderate" title={`${route.moderate_miles} mi Moderate`}>
                    <span className="stat-dot moderate"></span>{route.moderate_miles}
                  </span>
                )}
                <span className="stat stat-time" title={`${route.duration_hours.toFixed(1)} hrs`}>
                  <Clock size={12} />{route.duration_hours.toFixed(1)}h
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Details Panel - Right Side (Collapsible on Desktop, Sheet on Mobile) */}
      <aside className={`route-details-panel ${detailsPanelOpen ? 'open' : 'collapsed'} ${isMobile ? 'mobile' : ''}`} role="complementary" aria-label="Route details">
        {/* Panel Handle / Toggle */}
        <button
          className="details-panel-toggle"
          onClick={() => setDetailsPanelOpen(!detailsPanelOpen)}
          aria-label={detailsPanelOpen ? 'Collapse details' : 'Expand details'}
          aria-expanded={detailsPanelOpen}
        >
          {isMobile ? (
            <ChevronUp size={24} className={detailsPanelOpen ? 'rotated' : ''} />
          ) : (
            <PanelRight size={24} className={detailsPanelOpen ? 'rotated' : ''} />
          )}
        </button>

        <div className="details-panel-content">
          {/* Panel Header */}
          <div className="details-panel-header">
            <h2>Route Details</h2>
            <div className="details-panel-actions">
              {isMobile && (
                <button className="btn btn-ghost btn-sm" onClick={() => setDetailsPanelOpen(false)} aria-label="Close panel">
                  <X size={18} />
                </button>
              )}
            </div>
          </div>

          {selectedRoute && (
            <div className="route-detail-content">
              <RouteSummaryCard route={selectedRoute} />
              <RouteCheckpoints route={selectedRoute} />
              <RiskLegend route={selectedRoute} />
              <HeatmapPanel
                visible={showHeatmap}
                route={selectedRoute}
                request={request}
                hour={heatmapHour}
                onHourChange={setHeatmapHour}
                maxHours={48}
              />
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Overlay when panel open */}
      {isMobile && detailsPanelOpen && (
        <div className="details-panel-overlay" onClick={() => setDetailsPanelOpen(false)} aria-hidden="true" />
      )}
    </div>
  )
}

function RouteSummaryCard({ route }) {
  return (
    <div className="card route-summary-card animate-fade-in">
      <div className="card-header">
        <div className="route-summary-header">
          <h3>{route.name} Route</h3>
          {route.is_recommended && <span className="badge badge-low">Recommended</span>}
        </div>
        <p className="route-summary-desc">
          {route.distance_miles} mi • {route.duration_hours.toFixed(1)} hrs • Avg Risk: {route.avg_risk_score.toFixed(1)}
        </p>
      </div>
      <div className="card-body">
        <div className="risk-breakdown">
          <div className="risk-bar-container">
            <div className="risk-bar">
              {route.no_travel_miles > 0 && (
                <div className="risk-bar-segment no-travel" style={{width: `${(route.no_travel_miles / route.distance_miles) * 100}%`}} />
              )}
              {route.severe_miles > 0 && (
                <div className="risk-bar-segment severe" style={{width: `${(route.severe_miles / route.distance_miles) * 100}%`}} />
              )}
              {route.high_miles > 0 && (
                <div className="risk-bar-segment high" style={{width: `${(route.high_miles / route.distance_miles) * 100}%`}} />
              )}
              {route.moderate_miles > 0 && (
                <div className="risk-bar-segment moderate" style={{width: `${(route.moderate_miles / route.distance_miles) * 100}%`}} />
              )}
              {route.low_miles > 0 && (
                <div className="risk-bar-segment low" style={{width: `${(route.low_miles / route.distance_miles) * 100}%`}} />
              )}
            </div>
            <div className="risk-bar-labels">
              {route.no_travel_miles > 0 && <span className="label no-travel">No Travel: {route.no_travel_miles} mi</span>}
              {route.severe_miles > 0 && <span className="label severe">Severe: {route.severe_miles} mi</span>}
              {route.high_miles > 0 && <span className="label high">High: {route.high_miles} mi</span>}
              {route.moderate_miles > 0 && <span className="label moderate">Moderate: {route.moderate_miles} mi</span>}
              {route.low_miles > 0 && <span className="label low">Low: {route.low_miles} mi</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function RouteCheckpoints({ route }) {
  if (!route.checkpoints || route.checkpoints.length === 0) {
    return null
  }

  return (
    <div className="card route-checkpoints-card animate-fade-in">
      <div className="card-header">
        <h3>Checkpoints ({route.checkpoints.length})</h3>
      </div>
      <div className="card-body" style={{padding: 0, maxHeight: '400px', overflow: 'auto'}}>
        <table className="checkpoints-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Location</th>
              <th>Miles</th>
              <th>ETA</th>
              <th>Wind</th>
              <th>Rain</th>
              <th>Snow</th>
              <th>Risk</th>
            </tr>
          </thead>
          <tbody>
            {route.checkpoints.map((cp, i) => (
              <tr key={i}>
                <td>{cp.sequence}</td>
                <td>
                  {cp.latitude.toFixed(4)}, {cp.longitude.toFixed(4)}
                </td>
                <td>{cp.miles_from_start} mi</td>
                <td>{format(parseISO(cp.eta), 'MMM d, h:mm a')}</td>
                <td>{cp.wind_speed_mph.toFixed(1)} mph</td>
                <td>{cp.rain_in_per_hr.toFixed(2)} in/hr</td>
                <td>{cp.snow_in_per_hr.toFixed(2)} in/hr</td>
                <td>
                  <span className={`badge badge-${cp.load_adjusted_risk.toLowerCase()}`}>
                    {RISK_LABELS[cp.load_adjusted_risk]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}