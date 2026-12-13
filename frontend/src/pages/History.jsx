import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO, formatDistanceToNow } from 'date-fns'
import { Truck, Clock, MapPin, Weight, ChevronRight, Loader2, RotateCcw, Trash2, X, Map, Maximize2, ChevronDown } from 'lucide-react'
import { routeApi } from '../lib/api'
import { MapView } from '../components/MapView'
import './History.css'

export function History() {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [routeDetails, setRouteDetails] = useState({})
  const [animatingId, setAnimatingId] = useState(null)

  useEffect(() => {
    fetchHistory()
  }, [])

  const fetchHistory = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await routeApi.history()
      setHistory(response.data.history || [])
    } catch (err) {
      console.error('Failed to fetch history:', err)
      setError(err.response?.data?.error || 'Failed to load history')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (requestId) => {
    if (!window.confirm('Delete this route analysis?')) return
    setDeletingId(requestId)
    try {
      // Note: DELETE endpoint not implemented in backend yet
      // For now, just remove from local state
      setHistory(prev => prev.filter(item => item.id !== requestId))
    } catch (err) {
      console.error('Failed to delete:', err)
      alert('Failed to delete')
    } finally {
      setDeletingId(null)
    }
  }

  const handleExpand = async (item) => {
    if (expandedId === item.id) {
      setAnimatingId(item.id)
      setTimeout(() => {
        setExpandedId(null)
        setAnimatingId(null)
      }, 200)
      return
    }

    setAnimatingId(item.id)

    // If we already have the details, just expand
    if (routeDetails[item.id]) {
      setExpandedId(item.id)
      setTimeout(() => setAnimatingId(null), 200)
      return
    }

    // Fetch route details
    try {
      const response = await routeApi.detail(item.id)
      setRouteDetails(prev => ({ ...prev, [item.id]: response.data }))
      setExpandedId(item.id)
    } catch (err) {
      console.error('Failed to fetch route detail:', err)
      // Still expand but show error in map
      setExpandedId(item.id)
    } finally {
      setTimeout(() => setAnimatingId(null), 200)
    }
  }

  if (loading) {
    return (
      <div className="history-page loading">
        <div className="loading-content">
          <Loader2 className="spinner" size={32} />
          <p>Loading history...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="history-page error">
        <div className="error-content">
          <X size={48} />
          <h2>Unable to Load History</h2>
          <p>{error}</p>
          <button className="btn btn-primary" onClick={fetchHistory}>
            <RotateCcw size={18} /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="history-page">
      <div className="history-header">
        <div className="history-header-content">
          <div className="history-header-icon">
            <Truck size={28} />
          </div>
          <div>
            <h1>Route History</h1>
            <p>{history.length} recent route analys{history.length === 1 ? 'is' : 'es'}</p>
          </div>
        </div>
        <Link to="/" className="btn btn-primary btn-new-search">
          <MapPin size={18} /> New Search
        </Link>
      </div>

      {history.length === 0 ? (
        <div className="history-empty animate-fade-in">
          <div className="empty-icon">
            <Truck size={64} />
          </div>
          <h2>No Route History Yet</h2>
          <p>Plan your first route to see it here</p>
          <Link to="/" className="btn btn-primary btn-lg">
            <MapPin size={20} /> Plan a Route
          </Link>
        </div>
      ) : (
        <div className="history-list">
          {history.map((item, index) => {
            const details = routeDetails[item.id]
            const routes = details?.routes || []
            const isExpanded = expandedId === item.id
            const isAnimating = animatingId === item.id
            const recommendedRoute = routes.find(r => r.is_recommended) || routes[0]

            return (
              <article
                key={item.id}
                className={`history-item ${isExpanded ? 'expanded' : ''} ${isAnimating ? 'animating' : ''}`}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <Link to={`/results/${item.id}`} className="history-item-link">
                  <div className="history-item-main">
                    <div className="history-item-route">
                      <div className="history-item-locations">
                        <span className="history-location origin">
                          <MapPin size={14} /> {item.origin}
                        </span>
                        <ChevronRight size={16} />
                        <span className="history-location destination">
                          <MapPin size={14} /> {item.destination}
                        </span>
                      </div>
                      <div className="history-item-meta">
                        <span className="meta-item">
                          <Clock size={14} />
                          {format(parseISO(item.departure_time), 'MMM d, yyyy h:mm a')}
                        </span>
                        <span className="meta-item">
                          <Weight size={14} />
                          {item.load_weight_lbs.toLocaleString()} lbs
                        </span>
                        <span className="meta-item routes-count">
                          {item.routes_count} routes
                        </span>
                      </div>
                    </div>
                    <div className="history-item-time">
                      {formatDistanceToNow(parseISO(item.created_at), { addSuffix: true })}
                    </div>
                  </div>
                </Link>
                <div className="history-item-actions">
                  <button
                    className="history-item-expand"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      handleExpand(item)
                    }}
                    title={isExpanded ? 'Collapse' : 'Expand map preview'}
                    aria-expanded={isExpanded}
                  >
                    <ChevronDown size={18} className={isExpanded ? 'expanded' : ''} />
                  </button>
                  <button
                    className="history-item-delete"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      handleDelete(item.id)
                    }}
                    disabled={deletingId === item.id}
                    title="Delete"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="spinner" size={16} />
                    ) : (
                      <Trash2 size={18} />
                    )}
                  </button>
                </div>

                <div className="history-item-expanded-wrapper">
                  {isExpanded && (
                    <div className="history-item-expanded animate-slide-up">
                      {routes.length > 0 ? (
                        <>
                          <div className="history-expanded-routes">
                            {routes.map((route) => (
                              <button
                                key={route.id}
                                className={`history-route-tab ${route.id === recommendedRoute?.id ? 'active' : ''} ${route.is_recommended ? 'recommended' : ''}`}
                                onClick={(e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                }}
                              >
                                <span className="history-route-name">{route.name}</span>
                                {route.is_recommended && <span className="history-route-badge">Recommended</span>}
                                <span className="history-route-stats">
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
                                  <span className="stat stat-time">
                                    <Clock size={12} />{route.duration_hours.toFixed(1)}h
                                  </span>
                                </span>
                              </button>
                            ))}
                          </div>
                          <div className="history-map-preview">
                            <MapView
                              routes={routes}
                              selectedRouteId={recommendedRoute?.id || routes[0]?.id}
                              onRouteSelect={() => {}}
                              showHeatmap={false}
                              heatmapHour={0}
                              onHeatmapToggle={() => {}}
                              onHeatmapHourChange={() => {}}
                              compact
                            />
                          </div>
                          <Link to={`/results/${item.id}`} className="btn btn-primary btn-full history-view-full">
                            <Maximize2 size={16} /> View Full Analysis
                          </Link>
                        </>
                      ) : (
                        <div className="history-expanded-loading">
                          <Loader2 className="spinner" size={24} />
                          <p>Loading route details...</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}