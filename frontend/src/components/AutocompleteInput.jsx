import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { MapPin, X, Globe, Loader2 } from 'lucide-react'
import { routeApi } from '../lib/api'
import { getLocalCities } from '../data/majorCities'
import './AutocompleteInput.css'

export function AutocompleteInput({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  required = false,
  disabled = false,
  autoFocus = false,
}) {
  const [networkSuggestions, setNetworkSuggestions] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [isLoading, setIsLoading] = useState(false)
  const inputRef = useRef(null)
  const dropdownRef = useRef(null)
  const debounceRef = useRef(null)

  // Get local results instantly (no debounce needed)
  const localSuggestions = useMemo(() => {
    return getLocalCities(value)
  }, [value])

  // Merge local (prioritized) + network results
  const suggestions = useMemo(() => {
    const local = localSuggestions
    const network = networkSuggestions.filter(
      n => !local.some(l => l.display_name === n.display_name)
    )
    return [...local, ...network].slice(0, 8)
  }, [localSuggestions, networkSuggestions])

  const fetchNetworkSuggestions = useCallback(async (query) => {
    if (!query || query.length < 2) {
      setNetworkSuggestions([])
      return
    }

    setIsLoading(true)
    try {
      const response = await routeApi.searchLocations(query, 5)
      setNetworkSuggestions(response.data.results || [])
    } catch (err) {
      console.error('Location search error:', err)
      setNetworkSuggestions([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  const handleInputChange = (e) => {
    const newValue = e.target.value
    onChange(e)

    // Open dropdown immediately while typing (if there's input)
    if (newValue.length >= 1) {
      setIsOpen(true)
    } else {
      setIsOpen(false)
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      fetchNetworkSuggestions(newValue)
    }, 200)
  }

  const selectSuggestion = (suggestion) => {
    onChange({ target: { name, value: suggestion.display_name } })
    setIsOpen(false)
    setHighlightedIndex(-1)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setHighlightedIndex(prev => Math.min(prev + 1, suggestions.length - 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setHighlightedIndex(prev => Math.max(prev - 1, -1))
        break
      case 'Enter':
        if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
          e.preventDefault()
          selectSuggestion(suggestions[highlightedIndex])
        }
        break
      case 'Escape':
        setIsOpen(false)
        setHighlightedIndex(-1)
        break
      case 'Tab':
        if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
          e.preventDefault()
          selectSuggestion(suggestions[highlightedIndex])
        } else {
          setIsOpen(false)
        }
        break
    }
  }

  const handleFocus = () => {
    if (value.length >= 1) {
      setIsOpen(true)
    }
  }

  const handleBlur = (e) => {
    // Delay to allow click on suggestion
    setTimeout(() => {
      setIsOpen(false)
      setHighlightedIndex(-1)
      onBlur?.(e)
    }, 200)
  }

  const clearValue = (e) => {
    e.stopPropagation()
    onChange({ target: { name, value: '' } })
    setIsOpen(false)
    inputRef.current?.focus()
  }

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus()
    }
  }, [autoFocus])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
        setHighlightedIndex(-1)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [])

  return (
    <div className="autocomplete-wrapper" ref={dropdownRef}>
      <label htmlFor={name} className="form-label">
        <MapPin className="form-label-icon" size={16} />
        {label}
        {required && <span className="required-indicator" aria-hidden="true" />}
      </label>
      <div className="autocomplete-input-container">
        <input
          ref={inputRef}
          type="text"
          id={name}
          name={name}
          className={`form-input autocomplete-input ${error ? 'error' : ''}`}
          value={value}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          required={required}
          disabled={disabled}
          aria-autocomplete="list"
          aria-controls={`${name}-suggestions`}
          aria-expanded={isOpen && suggestions.length > 0}
        />
        {value && (
          <button
            type="button"
            className="autocomplete-clear"
            onClick={clearValue}
            aria-label="Clear input"
          >
            <X size={16} />
          </button>
        )}
        {isLoading && (
          <div className="autocomplete-loading" aria-hidden="true">
            <Loader2 size={16} className="spinner" />
          </div>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul
          id={`${name}-suggestions`}
          className="autocomplete-dropdown"
          role="listbox"
          aria-label="Location suggestions"
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={`${suggestion.latitude},${suggestion.longitude}`}
              className={`autocomplete-suggestion ${index === highlightedIndex ? 'highlighted' : ''}`}
              role="option"
              aria-selected={index === highlightedIndex}
              onClick={() => selectSuggestion(suggestion)}
              onMouseEnter={() => setHighlightedIndex(index)}
            >
              <MapPin className="suggestion-icon" size={16} />
              <span className="suggestion-text">{suggestion.display_name}</span>
              {suggestion.source === 'local' && (
                <span className="suggestion-badge local" title="Instant (local data)" aria-label="Local result">
                  <span className="bolt" aria-hidden="true">⚡</span>
                </span>
              )}
              {suggestion.source !== 'local' && (
                <Globe className="suggestion-badge network" size={12} title="From map search" aria-label="Network result" />
              )}
            </li>
          ))}
        </ul>
      )}

      {error && <span className="form-error"><span className="error-dot" aria-hidden="true" />{error}</span>}
    </div>
  )
}