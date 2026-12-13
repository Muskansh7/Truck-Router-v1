# Truck Router - Weather-Aware Route Planning

A professional truck routing application that calculates optimal routes with real-time weather risk assessment. Built for truckers and fleet managers who need to plan safe, efficient trips.

## Features

- **Smart Route Calculation** - 3 route alternatives (Fastest, Balanced, Safest) using OpenRouteService HGV profiles
- **Weather Risk Assessment** - Real-time weather data from OpenWeatherMap with wind/rain/snow risk classification
- **Load-Aware Risk Rules** - Adjusts risk based on cargo weight (FMCSA-aligned thresholds)
- **Interactive Map** - Google Maps with route visualization, risk heatmap, and static OSM fallback
- **Autocomplete Search** - Instant local city search (100+ major US metros) + network fallback
- **Route History** - Expandable cards with map previews and quick access to past analyses
- **Dark/Light Theme** - System-aware with persistence
- **Professional UI** - Uber/Ola inspired design with spring animations

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Django 4.2 + Django REST Framework |
| **Frontend** | React 18 + Vite + React Router |
| **Routing** | OpenRouteService (heigit.org) - HGV truck profiles |
| **Weather** | OpenWeatherMap One Call API 3.0 |
| **Geocoding** | Serper (Google Search) + Nominatim fallback |
| **Maps** | Google Maps JS API + OpenStreetMap static fallback |
| **Deployment** | Render (backend) + Vercel (frontend) |

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- API keys: OpenRouteService, OpenWeatherMap, Serper, Google Maps

### Local Development

```bash
# Backend
cd backend
pip install -r requirements.txt
cp .env.example .env  # Add your API keys
python manage.py runserver 8000

# Frontend (new terminal)
cd frontend
npm install
cp .env.example .env  # Add Google Maps API key
npm run dev
```

Visit `http://localhost:5173` for the app, `http://localhost:8000/api/` for API.

### Environment Variables

**Backend (.env):**
```env
ORS_API_KEY=your_heigit_ors_key
OPENWEATHER_API_KEY=your_openweather_key
SERPER_API_KEY=your_serper_key
GOOGLE_MAPS_API_KEY=your_google_maps_key
DJANGO_SECRET_KEY=your_secret
DEBUG=True
```

**Frontend (.env):**
```env
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_key
VITE_API_URL=http://localhost:8000/api  # or production URL
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/calculate/` | Calculate routes with weather risk |
| GET | `/api/search/?q=chi` | Autocomplete locations |
| GET | `/api/history/` | List recent route requests |
| GET | `/api/detail/<uuid>/` | Get full route analysis |
| GET | `/api/heatmap/?origin=...&destination=...` | Weather heatmap data |
| GET | `/api/health/` | Health check |

## Risk Calculation

Based on FMCSA guidelines and industry standards:

| Condition | Low | Moderate | High | Severe | No Travel |
|-----------|-----|----------|------|--------|-----------|
| **Wind** | <25 mph | 25-35 | 35-45 | 45-55 | ≥55 |
| **Rain** | <0.10 in/hr | 0.10-0.25 | 0.25-0.50 | 0.50-1.00 | ≥1.00 |
| **Snow** | <0.5 in/hr | 0.5-1.0 | 1.0-2.0 | 2.0-3.0 | ≥3.0 |

**Load Adjustments:**
- Wind ≥55 mph → No Travel (any load)
- Wind 45-54 mph + Load >30,000 lbs → No Travel
- Wind 35-44 mph + Load >40,000 lbs → Severe

**Route Ranking Priority:**
1. Fewest Severe miles
2. Fewest High miles
3. Lowest average risk score
4. Shortest travel time

## Deployment

### Backend → Render
1. Connect GitHub repo to Render
2. Use `render.yaml` for auto-configuration
3. Add environment variables in Render dashboard

### Frontend → Vercel
1. Import project in Vercel
2. Set `VITE_API_URL` to Render backend URL
3. Add `VITE_GOOGLE_MAPS_API_KEY`
4. Configure Google Maps referrer for Vercel domain

## Project Structure

```
truck-routing/
├── backend/
│   ├── truck_routing/       # Django settings
│   ├── routing/             # API views, services, models
│   ├── requirements.txt
│   └── manage.py
├── frontend/
│   ├── src/
│   │   ├── components/      # AutocompleteInput, MapView, etc.
│   │   ├── pages/           # RoutePlanner, RouteResults, History
│   │   ├── context/         # ThemeContext
│   │   └── lib/             # API client
│   ├── package.json
│   └── vite.config.js
├── render.yaml              # Render deployment config
└── README.md
```

## License

MIT License - feel free to use for personal or commercial projects.