import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import AppRoutes from './routes/AppRoutes'

const HANGAUT_API_WARMUP_URL =
  import.meta.env.VITE_HANGAUT_API_URL || 'https://hangaut-locationapi.onrender.com'
const PEDXO_API_WARMUP_URL =
  import.meta.env.VITE_API_URL || 'https://pedxo-pay-702a.onrender.com'

function App() {
  useEffect(() => {
    const urls = Array.from(
      new Set(
        [HANGAUT_API_WARMUP_URL, PEDXO_API_WARMUP_URL]
          .map((u) => String(u || '').trim().replace(/\/+$/, ''))
          .filter(Boolean),
      ),
    )
    if (urls.length === 0) return

    let lastPingAt = Date.now()
    const pingServers = () => {
      for (const url of urls) {
        fetch(`${url}/`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {})
      }
    }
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