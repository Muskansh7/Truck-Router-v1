import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Truck, Calendar, Clock, Weight, ArrowRight, Loader2, AlertCircle, MapPin, Info, Shield, CloudSun, ChevronDown } from 'lucide-react'
import { routeApi } from '../lib/api'
import { format } from 'date-fns'
import { AutocompleteInput } from '../components/AutocompleteInput'
import './RoutePlanner.css'

const RISK_THRESHOLDS = {
  wind: [
    { max: 25, label: 'Low', class: 'low' },
    { max: 35, label: 'Moderate', class: 'moderate' },
    { max: 45, label: 'High', class: 'high' },
    { max: 55, label: 'Severe', class: 'severe' },
    { max: Infinity, label: 'No Travel', class: 'no-travel' },
  ],
  rain: [
    { max: 0.10, label: 'Low', class: 'low' },
    { max: 0.25, label: 'Moderate', class: 'moderate' },
    { max: 0.50, label: 'High', class: 'high' },
    { max: 1.00, label: 'Severe', class: 'severe' },
    { max: Infinity, label: 'No Travel', class: 'no-travel' },
  ],
  snow: [
    { max: 0.5, label: 'Low', class: 'low' },
    { max: 1.0, label: 'Moderate', class: 'moderate' },
    { max: 2.0, label: 'High', class: 'high' },
    { max: 3.0, label: 'Severe', class: 'severe' },
    { max: Infinity, label: 'No Travel', class: 'no-travel' },
  ],
}

const LOAD_RULES = [
  '≥55 mph wind → No Travel (any load)',
  '45-54 mph wind + >30,000 lbs → No Travel',
  '35-44 mph wind + >40,000 lbs → Severe',
]

const ROUTE_PRIORITY = [
  'Fewest Severe miles',
  'Fewest High miles',
  'Lowest average risk',
  'Shortest travel time',
]

export function RoutePlanner() {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    origin: '',
    destination: '',
    departure_date: format(new Date(), 'yyyy-MM-dd'),
    departure_time: format(new Date(), 'HH:mm'),
    load_weight_lbs: '',
  })
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [showInfo, setShowInfo] = useState(false)

  const validateForm = useCallback(() => {
    const newErrors = {}
    if (!formData.origin.trim()) newErrors.origin = 'Origin is required'
    if (!formData.destination.trim()) newErrors.destination = 'Destination is required'
    if (!formData.departure_date) newErrors.departure_date = 'Date is required'
    if (!formData.departure_time) newErrors.departure_time = 'Time is required'
    const weight = parseInt(formData.load_weight_lbs, 10)
    if (isNaN(weight) || weight < 0) newErrors.load_weight_lbs = 'Valid weight required'
    if (weight > 80000) newErrors.load_weight_lbs = 'Maximum weight is 80,000 lbs'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }, [formData])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError(null)

    if (!validateForm()) return

    setIsLoading(true)
    try {
      const departureTime = `${formData.departure_date}T${formData.departure_time}:00`
      const response = await routeApi.calculate({
        origin: formData.origin.trim(),
        destination: formData.destination.trim(),
        departure_time: departureTime,
        load_weight_lbs: parseInt(formData.load_weight_lbs, 10),
      })
      navigate(`/results/${response.data.request_id}`)
    } catch (error) {
      console.error('Route calculation error:', error)
      setSubmitError(error.response?.data?.error || 'Failed to calculate routes. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const now = new Date()
  const minDate = format(now, 'yyyy-MM-dd')
  const maxDate = format(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd')

  return (
    <div className="route-planner">
      <div className="route-planner-bg" aria-hidden="true">
        <div className="bg-shape shape-1" />
        <div className="bg-shape shape-2" />
        <div className="bg-shape shape-3" />
      </div>

      <div className="route-planner-container">
        <div className="route-planner-header">
          <div className="header-icon">
            <Truck size={32} />
          </div>
          <h1>Plan Your Route</h1>
          <p>Enter trip details to get weather-aware route recommendations</p>
        </div>

        <form onSubmit={handleSubmit} className="route-planner-form card" noValidate>
          {submitError && (
            <div className="alert alert-error animate-slide-up">
              <AlertCircle size={18} />
              <span>{submitError}</span>
            </div>
          )}

          <fieldset className="form-section">
            <legend className="section-legend">
              <MapPin size={18} />
              Trip Details
            </legend>

            <div className="form-grid">
              <div className="form-group">
                <AutocompleteInput
                  label="Origin"
                  name="origin"
                  value={formData.origin}
                  onChange={handleChange}
                  onBlur={() => { if (errors.origin) setErrors(prev => ({ ...prev, origin: '' })) }}
                  error={errors.origin}
                  placeholder="e.g., Chicago, IL"
                  required
                  autoFocus
                />
              </div>

              <div className="form-group swap-indicator" aria-hidden="true">
                <ArrowRight size={20} />
              </div>

              <div className="form-group">
                <AutocompleteInput
                  label="Destination"
                  name="destination"
                  value={formData.destination}
                  onChange={handleChange}
                  onBlur={() => { if (errors.destination) setErrors(prev => ({ ...prev, destination: '' })) }}
                  error={errors.destination}
                  placeholder="e.g., Dallas, TX"
                  required
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend className="section-legend">
              <Calendar size={18} />
              Departure
            </legend>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="departure_date" className="form-label">
                  <Calendar className="form-label-icon" size={16} />
                  Date
                </label>
                <input
                  type="date"
                  id="departure_date"
                  name="departure_date"
                  className={`form-input ${errors.departure_date ? 'error' : ''}`}
                  value={formData.departure_date}
                  onChange={handleChange}
                  min={minDate}
                  max={maxDate}
                  required
                />
                {errors.departure_date && <span className="form-error"><AlertCircle size={12} />{errors.departure_date}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="departure_time" className="form-label">
                  <Clock className="form-label-icon" size={16} />
                  Time (Local)
                </label>
                <input
                  type="time"
                  id="departure_time"
                  name="departure_time"
                  className={`form-input ${errors.departure_time ? 'error' : ''}`}
                  value={formData.departure_time}
                  onChange={handleChange}
                  required
                />
                {errors.departure_time && <span className="form-error"><AlertCircle size={12} />{errors.departure_time}</span>}
              </div>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend className="section-legend">
              <Weight size={18} />
              Load Information
            </legend>

            <div className="form-group">
              <label htmlFor="load_weight_lbs" className="form-label">
                <Weight className="form-label-icon" size={16} />
                Load Weight (lbs)
              </label>
              <input
                type="number"
                id="load_weight_lbs"
                name="load_weight_lbs"
                className={`form-input ${errors.load_weight_lbs ? 'error' : ''}`}
                value={formData.load_weight_lbs}
                onChange={handleChange}
                placeholder="e.g., 40000"
                min="0"
                max="80000"
                step="1000"
                required
              />
              {errors.load_weight_lbs && <span className="form-error"><AlertCircle size={12} />{errors.load_weight_lbs}</span>}
              <span className="form-hint">Maximum 80,000 lbs. Affects wind risk assessment.</span>
            </div>
          </fieldset>

          <button type="submit" className="btn btn-primary btn-lg btn-full submit-btn" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="spinner" size={20} />
                Calculating Routes...
              </>
            ) : (
              <>
                <Shield size={20} />
                Calculate Routes
                <ArrowRight size={20} />
              </>
            )}
          </button>
        </form>

        <div className="route-planner-info">
          <button
            type="button"
            className="info-toggle"
            onClick={() => setShowInfo(!showInfo)}
            aria-expanded={showInfo}
          >
            <Info size={18} />
            <span>Risk Assessment Guide</span>
            <ChevronDown size={18} className={showInfo ? 'expanded' : ''} />
          </button>

          {showInfo && (
            <div className="info-panel card animate-slide-up">
              <div className="info-grid">
                <div className="info-card">
                  <div className="info-card-header">
                    <div className="icon-circle icon-circle-info">
                      <CloudSun size={18} />
                    </div>
                    <h4>Weather Thresholds</h4>
                  </div>
                  <div className="threshold-list">
                    {['wind', 'rain', 'snow'].map((type) => (
                      <div key={type} className="threshold-item">
                        <div className="threshold-header">
                          <strong>{type.charAt(0).toUpperCase() + type.slice(1)}</strong>
                          <span className="threshold-unit">
                            {type === 'wind' ? 'mph' : 'in/hr'}
                          </span>
                        </div>
                        <div className="threshold-bars">
                          {RISK_THRESHOLDS[type].map((t, i) => (
                            <span
                              key={i}
                              className={`threshold-bar ${t.class}`}
                              title={`${t.label}: ${type === 'wind' ? `<${t.max} mph` : `<${t.max} in/hr`}`}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="info-card">
                  <div className="info-card-header">
                    <div className="icon-circle icon-circle-warning">
                      <Weight size={18} />
                    </div>
                    <h4>Load Rules</h4>
                  </div>
                  <ul className="rules-list">
                    {LOAD_RULES.map((rule, i) => (
                      <li key={i}>{rule}</li>
                    ))}
                  </ul>
                </div>

                <div className="info-card">
                  <div className="info-card-header">
                    <div className="icon-circle icon-circle-success">
                      <Shield size={18} />
                    </div>
                    <h4>Route Ranking Priority</h4>
                  </div>
                  <ol className="priority-list">
                    {ROUTE_PRIORITY.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}