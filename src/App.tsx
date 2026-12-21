import { useEffect } from 'react'
import { RouterProvider } from 'react-router'
import AppRoutes from './routes/AppRoutes'

const HANGAUT_API_WARMUP_URL =
  import.meta.env.VITE_HANGAUT_API_URL || 'https://hangaut-locationapi.onrender.com'

function App() {
  useEffect(() => {
    const url = String(HANGAUT_API_WARMUP_URL).trim().replace(/\/+$/, '')
    if (!url) return
    fetch(`${url}/`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {})
  }, [])

  return <RouterProvider router={AppRoutes} />
}

export default App