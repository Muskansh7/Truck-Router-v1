import { Wind, CloudRain, CloudSnow, AlertTriangle, Circle } from 'lucide-react'
import './RiskLegend.css'

const RISK_LEVELS = [
  { key: 'LOW', label: 'Low', color: '#059669', bg: '#d1fae5', description: 'Safe conditions' },
  { key: 'MODERATE', label: 'Moderate', color: '#0284c7', bg: '#e0f2fe', description: 'Caution advised' },
  { key: 'HIGH', label: 'High', color: '#d97706', bg: '#fef3c7', description: 'Reduced speed recommended' },
  { key: 'SEVERE', label: 'Severe', color: '#ea580c', bg: '#ffedd5', description: 'Consider alternate route' },
  { key: 'NO_TRAVEL', label: 'No Travel', color: '#dc2626', bg: '#fee2e2', description: 'Unsafe for truck travel' },
]

const WEATHER_TYPES = [
  { key: 'wind', label: 'Wind', icon: Wind, unit: 'mph', thresholds: [25, 35, 45, 55] },
  { key: 'rain', label: 'Rain', icon: CloudRain, unit: 'in/hr', thresholds: [0.10, 0.25, 0.50, 1.00] },
  { key: 'snow', label: 'Snow', icon: CloudSnow, unit: 'in/hr', thresholds: [0.5, 1.0, 2.0, 3.0] },
]

export function RiskLegend() {
  return (
    <div className="card risk-legend">
      <div className="card-header">
        <h3>Risk Legend</h3>
      </div>
      <div className="card-body">
        <div className="legend-section">
          <h4>Overall Risk Levels</h4>
          <div className="legend-grid">
            {RISK_LEVELS.map((level) => (
              <div key={level.key} className="legend-item">
                <div
                  className="legend-color"
                  style={{ backgroundColor: level.color }}
                />
                <div className="legend-info">
                  <span className="legend-label">{level.label}</span>
                  <span className="legend-desc">{level.description}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="legend-divider" />

        <div className="legend-section">
          <h4>Weather Thresholds</h4>
          <div className="threshold-table">
            <table>
              <thead>
                <tr>
                  <th>Condition</th>
                  <th>Low</th>
                  <th>Moderate</th>
                  <th>High</th>
                  <th>Severe</th>
                  <th>No Travel</th>
                </tr>
              </thead>
              <tbody>
                {WEATHER_TYPES.map((type) => {
                  const Icon = type.icon
                  const t = type.thresholds
                  return (
                    <tr key={type.key}>
                      <td>
                        <Icon size={16} />
                        <span>{type.label}</span>
                      </td>
                      <td><span className="threshold-cell low">&lt; {t[0]}</span></td>
                      <td><span className="threshold-cell moderate">{t[0]}–{t[1]}</span></td>
                      <td><span className="threshold-cell high">{t[1]}–{t[2]}</span></td>
                      <td><span className="threshold-cell severe">{t[2]}–{t[3]}</span></td>
                      <td><span className="threshold-cell no-travel">&gt; {t[3]}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="legend-divider" />

        <div className="legend-section">
          <h4>Load Adjustment Rules</h4>
          <ul className="load-rules">
            <li>
              <AlertTriangle size={14} />
              <span><strong>Wind ≥ 55 mph:</strong> No Travel for any load weight</span>
            </li>
            <li>
              <AlertTriangle size={14} />
              <span><strong>Wind 45–54 mph + Load &gt; 30,000 lbs:</strong> No Travel</span>
            </li>
            <li>
              <AlertTriangle size={14} />
              <span><strong>Wind 35–44 mph + Load &gt; 40,000 lbs:</strong> Escalates to Severe</span>
            </li>
          </ul>
        </div>

        <div className="legend-divider" />

        <div className="legend-section">
          <h4>Route Ranking Priority</h4>
          <ol className="priority-rules">
            <li><strong>Fewest Severe miles</strong> — Minimize exposure to severe conditions</li>
            <li><strong>Fewest High miles</strong> — Reduce high-risk segments</li>
            <li><strong>Lowest average risk</strong> — Overall safety score</li>
            <li><strong>Shortest travel time</strong> — Efficiency after safety</li>
          </ol>
        </div>
      </div>
    </div>
  )
}