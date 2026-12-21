import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import AppRoutes from './routes/AppRoutes'

const HANGAUT_API_WARMUP_URL =
  import.meta.env.VITE_HANGAUT_API_URL || 'https://hangaut-locationapi.onrender.com'

function App() {
  useEffect(() => {
    const url = String(HANGAUT_API_WARMUP_URL).trim().replace(/\/+$/, '')
    if (!url) return
    let lastPingAt = Date.now()
    const ping = () => {
      fetch(`${url}/`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {})
    }
    ping()
    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastPingAt > 10 * 60 * 1000
      ) {
        lastPingAt = Date.now()
        ping()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  return <RouterProvider router={AppRoutes} />
}

export default App