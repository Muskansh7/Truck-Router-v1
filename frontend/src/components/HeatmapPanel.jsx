import { useState, useEffect } from 'react'
import { CloudSun, CloudRain, CloudSnow, Wind, ChevronRight, ChevronDown, Play, Pause } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import './HeatmapPanel.css'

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

export function HeatmapPanel({ visible, route, request, hour, onHourChange, maxHours = 48 }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [expandedCheckpoint, setExpandedCheckpoint] = useState(null)
  const [forecastData, setForecastData] = useState(null)

  // In a real app, this would fetch from the heatmap API endpoint
  // For now, we'll use the route's checkpoint data to simulate
  useEffect(() => {
    if (!visible || !route) return

    // Simulate fetching forecast data for the corridor
    // In production, this would call: routeApi.heatmap({ origin, destination, departure_time, hours: 48 })
    generateMockForecastData(route)
  }, [visible, route, hour])

  const generateMockForecastData = (route) => {
    // Generate mock hourly forecasts for each checkpoint
    const checkpoints = route.checkpoints || []
    const departureTime = parseISO(request?.departure_time || new Date().toISOString())

    const data = checkpoints.map((cp, cpIndex) => {
      const hourly = []
      for (let h = 0; h < maxHours; h++) {
        const forecastTime = new Date(departureTime.getTime() + (cp.miles_from_start / 55 + h) * 3600000)

        // Simulate varying weather
        const baseWind = 10 + Math.sin(cpIndex * 0.5 + h * 0.1) * 15
        const baseRain = Math.max(0, Math.sin(cpIndex * 0.3 + h * 0.15) * 0.3)
        const baseSnow = Math.max(0, Math.sin(cpIndex * 0.7 + h * 0.05) * 0.5)

        const wind = Math.max(0, baseWind + (Math.random() - 0.5) * 10)
        const rain = Math.max(0, baseRain + (Math.random() - 0.5) * 0.2)
        const snow = Math.max(0, baseSnow + (Math.random() - 0.5) * 0.3)

        // Determine risk
        const windRisk = getWindRisk(wind)
        const rainRisk = getRainRisk(rain)
        const snowRisk = getSnowRisk(snow)
        let overallRisk = getOverallRisk(windRisk, rainRisk, snowRisk)
        overallRisk = applyLoadRules(wind, request?.load_weight_lbs || 0, overallRisk)

        hourly.push({
          hour: h,
          time: forecastTime,
          wind: Math.round(wind * 10) / 10,
          rain: Math.round(rain * 100) / 100,
          snow: Math.round(snow * 100) / 100,
          risk: overallRisk,
          riskScore: getRiskScore(overallRisk),
        })
      }
      return {
        ...cp,
        hourly,
      }
    })

    setForecastData(data)
  }

  // Animation loop
  useEffect(() => {
    if (!isPlaying) return

    const interval = setInterval(() => {
      onHourChange((prev) => (prev + 1) % maxHours)
    }, 500)

    return () => clearInterval(interval)
  }, [isPlaying, maxHours, onHourChange])

  const getRiskAtHour = (checkpoint, targetHour) => {
    if (!forecastData) return null
    const cpData = forecastData.find(c => c.sequence === checkpoint.sequence)
    if (!cpData) return null
    return cpData.hourly[targetHour] || cpData.hourly[0]
  }

  if (!visible) return null

  return (
    <div className="card heatmap-panel animate-slide-in">
      <div className="card-header">
        <div className="heatmap-header">
          <h3>
            <CloudSun size={18} />
            Weather Heatmap
          </h3>
          <div className="heatmap-playback">
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => setIsPlaying(!isPlaying)}
              disabled={!forecastData}
            >
              {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => onHourChange(0)}
              disabled={!forecastData}
            >
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
        <div className="heatmap-hour-display">
          Hour <strong>{hour}</strong> of {maxHours - 1}
          {forecastData && (
            <span className="heatmap-time">
              {format(forecastData[0]?.hourly?.[hour]?.time || new Date(), 'MMM d, h:mm a')}
            </span>
          )}
        </div>
      </div>

      <div className="card-body">
        {forecastData ? (
          <div className="heatmap-content">
            <div className="heatmap-corridor">
              {forecastData.map((cp, i) => (
                <HeatmapCheckpointRow
                  key={i}
                  checkpoint={cp}
                  hour={hour}
                  isExpanded={expandedCheckpoint === cp.sequence}
                  onToggle={() => setExpandedCheckpoint(expandedCheckpoint === cp.sequence ? null : cp.sequence)}
                  getRiskAtHour={getRiskAtHour}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="heatmap-loading">
            <div className="spinner" style={{width: 24, height: 24}} />
            <p>Loading forecast data...</p>
          </div>
        )}
      </div>
    </div>
  )
}

function HeatmapCheckpointRow({ checkpoint, hour, isExpanded, onToggle, getRiskAtHour }) {
  const riskData = getRiskAtHour(checkpoint, hour)
  const riskLevel = riskData?.risk || 'LOW'
  const riskColor = RISK_COLORS[riskLevel] || RISK_COLORS.LOW
  const riskLabel = RISK_LABELS[riskLevel] || 'Low'

  return (
    <div className="heatmap-row">
      <div className="heatmap-row-main" onClick={onToggle}>
        <div className="checkpoint-marker">
          <span className="checkpoint-number">{checkpoint.sequence}</span>
          <div
            className="checkpoint-risk-dot"
            style={{ backgroundColor: riskColor }}
          />
        </div>
        <div className="checkpoint-info">
          <div className="checkpoint-location">
            {checkpoint.latitude.toFixed(3)}, {checkpoint.longitude.toFixed(3)}
          </div>
          <div className="checkpoint-meta">
            <span>Mile {checkpoint.miles_from_start}</span>
            <span>•</span>
            <span className={`risk-badge ${riskLevel.toLowerCase()}`}>{riskLabel}</span>
          </div>
        </div>
        <div className="checkpoint-weather" style={{ borderLeftColor: riskColor }}>
          {riskData && (
            <>
              <WeatherMetric icon={Wind} value={riskData.wind} unit="mph" />
              <WeatherMetric icon={CloudRain} value={riskData.rain.toFixed(2)} unit="in/hr" />
              <WeatherMetric icon={CloudSnow} value={riskData.snow.toFixed(2)} unit="in/hr" />
            </>
          )}
        </div>
        <ChevronRight className={`expand-icon ${isExpanded ? 'expanded' : ''}`} size={16} />
      </div>

      {isExpanded && riskData && (
        <div className="heatmap-row-expanded">
          <div className="expanded-detail">
            <h5>Hourly Forecast for Checkpoint {checkpoint.sequence}</h5>
            <div className="hourly-forecast-grid">
              {riskData.hourly?.slice(0, 24).map((h, idx) => (
                <div key={idx} className={`hourly-slot ${h.risk.toLowerCase()}`}>
                  <span className="hourly-time">{format(h.time, 'h a')}</span>
                  <span className="hourly-risk" style={{backgroundColor: RISK_COLORS[h.risk]}}>
                    {RISK_LABELS[h.risk]}
                  </span>
                  <div className="hourly-weather">
                    <WeatherMetric icon={Wind} value={h.wind} unit="mph" compact />
                    <WeatherMetric icon={CloudRain} value={h.rain.toFixed(2)} unit="in/hr" compact />
                    <WeatherMetric icon={CloudSnow} value={h.snow.toFixed(2)} unit="in/hr" compact />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function WeatherMetric({ icon: Icon, value, unit, compact }) {
  if (value === 0 && compact) return null
  return (
    <div className={`weather-metric ${compact ? 'compact' : ''}`}>
      <Icon size={compact ? 10 : 12} />
      <span>{value}</span>
      {!compact && <span className="weather-unit">{unit}</span>}
    </div>
  )
}

// Risk calculation functions (duplicated from backend for frontend display)
function getWindRisk(wind) {
  if (wind >= 55) return 'NO_TRAVEL'
  if (wind >= 45) return 'SEVERE'
  if (wind >= 35) return 'HIGH'
  if (wind >= 25) return 'MODERATE'
  return 'LOW'
}

function getRainRisk(rain) {
  if (rain > 1.00) return 'NO_TRAVEL'
  if (rain >= 0.50) return 'SEVERE'
  if (rain >= 0.25) return 'HIGH'
  if (rain >= 0.10) return 'MODERATE'
  return 'LOW'
}

function getSnowRisk(snow) {
  if (snow > 3.0) return 'NO_TRAVEL'
  if (snow >= 2.0) return 'SEVERE'
  if (snow >= 1.0) return 'HIGH'
  if (snow >= 0.5) return 'MODERATE'
  return 'LOW'
}

function getOverallRisk(windRisk, rainRisk, snowRisk) {
  const scores = { LOW: 1, MODERATE: 2, HIGH: 3, SEVERE: 4, NO_TRAVEL: 5 }
  return [windRisk, rainRisk, snowRisk].reduce((max, r) =>
    scores[r] > scores[max] ? r : max
  )
}

function applyLoadRules(wind, loadWeight, baseRisk) {
  if (wind >= 55) return 'NO_TRAVEL'
  if (wind >= 45 && loadWeight > 30000) return 'NO_TRAVEL'
  if (wind >= 35 && loadWeight > 40000) return 'SEVERE'
  return baseRisk
}

function getRiskScore(risk) {
  const scores = { LOW: 1, MODERATE: 2, HIGH: 3, SEVERE: 4, NO_TRAVEL: 5 }
  return scores[risk] || 1
}