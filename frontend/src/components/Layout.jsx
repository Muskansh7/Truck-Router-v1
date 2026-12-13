import { Outlet, Link, useLocation } from 'react-router-dom'
import { Truck, History as HistoryIcon, MapPin, Settings, Sun, Moon, Menu, X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useState } from 'react'
import './Layout.css'

export function Layout() {
  const location = useLocation()
  const { theme, toggleTheme } = useTheme()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navItems = [
    { path: '/', label: 'Plan Route', icon: MapPin },
    { path: '/history', label: 'History', icon: HistoryIcon },
  ]

  return (
    <div className="layout">
      <header className="layout-header">
        <div className="layout-header-left">
          <button
            className="layout-hamburger"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="layout-header-brand">
            <div className="layout-header-icon-wrapper">
              <Truck size={24} />
            </div>
            <span className="layout-header-title">Weather-Aware Routing</span>
          </div>
        </div>

        <nav className={`layout-header-nav ${mobileMenuOpen ? 'open' : ''}`}>
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`layout-header-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {isActive && <span className="nav-indicator" />}
              </Link>
            )
          })}
        </nav>

        <div className="layout-header-actions">
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            title={`Current: ${theme} mode. Click to toggle.`}
          >
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
          </button>
        </div>
      </header>

      <main className="layout-main">
        <Outlet />
      </main>

      {mobileMenuOpen && (
        <div
          className="layout-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  )
}