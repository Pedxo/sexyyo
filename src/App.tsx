import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import AppRoutes from './routes/AppRoutes'

const HANGAUT_API_BASE_URL = (
  import.meta.env.VITE_HANGAUT_API_URL || 'https://hangaut-locationapi.onrender.com'
)
  .trim()
  .replace(/\/+$/, '')
const PEDXO_API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://pedxo-pay-702a.onrender.com'
)
  .trim()
  .replace(/\/+$/, '')

function App() {
  useEffect(() => {
    const pingServers = () => {
      if (HANGAUT_API_BASE_URL) {
        fetch(`${HANGAUT_API_BASE_URL}/property/grouped-by-location`, {
          cache: 'no-store',
        }).catch(() => {})
        fetch(`${HANGAUT_API_BASE_URL}/parties/grouped-by-location`, {
          cache: 'no-store',
        }).catch(() => {})
      }
      if (PEDXO_API_BASE_URL) {
        fetch(`${PEDXO_API_BASE_URL}/sexyyo/transaction/warmup`, {
          cache: 'no-store',
        }).catch(() => {})
      }
    }

    let lastPingAt = Date.now()
    pingServers()

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastPingAt > 10 * 60 * 1000
      ) {
        lastPingAt = Date.now()
        pingServers()
      }
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastPingAt = Date.now()
        pingServers()
      }
    }, 10 * 60 * 1000)

    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.clearInterval(intervalId)
    }
  }, [])

  return <RouterProvider router={AppRoutes} />
}

export default App