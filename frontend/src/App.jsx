import { Routes, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import { RoutePlanner } from './pages/RoutePlanner'
import { RouteResults } from './pages/RouteResults'
import { History } from './pages/History'
import { ThemeProvider } from './context/ThemeContext'

function App() {
  return (
    <ThemeProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<RoutePlanner />} />
          <Route path="results/:requestId" element={<RouteResults />} />
          <Route path="history" element={<History />} />
        </Route>
      </Routes>
    </ThemeProvider>
  )
}

export default App