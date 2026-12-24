import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import AppRoutes from './routes/AppRoutes'
import { warmHangautServer, warmPedxoServer } from './utils/warmup'

function App() {
  useEffect(() => {
    const pingServers = (force = false) => {
      warmHangautServer(force)
      warmPedxoServer(force)
    }

    let lastPingAt = Date.now()
    pingServers(true)

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastPingAt > 4 * 60 * 1000
      ) {
        lastPingAt = Date.now()
        pingServers(true)
      }
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastPingAt = Date.now()
        pingServers(true)
      }
    }, 4 * 60 * 1000)

    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.clearInterval(intervalId)
    }
  }, [])

  return <RouterProvider router={AppRoutes} />
}

export default App