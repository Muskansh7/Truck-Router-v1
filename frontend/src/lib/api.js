import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000, // 60 seconds for route calculation
})

// Request interceptor for auth if needed
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized
      localStorage.removeItem('auth_token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export const routeApi = {
  calculate: (data) => api.post('/calculate/', data),
  history: () => api.get('/history/'),
  detail: (requestId) => api.get(`/detail/${requestId}/`),
  heatmap: (params) => api.get('/heatmap/', { params }),
  searchLocations: (query, limit = 5) => api.get('/search/', { params: { q: query, limit } }),
}

export default api