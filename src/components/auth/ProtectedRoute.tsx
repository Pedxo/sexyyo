import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import { api } from '../../services/api'

export default function ProtectedRoute() {
  const token = api.getToken()
  const [status, setStatus] = useState<'checking' | 'valid' | 'invalid'>(
    token ? 'checking' : 'invalid',
  )

  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      return
    }

    let cancelled = false
    api
      .getMe()
      .then(() => {
        if (!cancelled) setStatus('valid')
      })
      .catch(() => {
        api.logout()
        if (!cancelled) setStatus('invalid')
      })

    return () => {
      cancelled = true
    }
  }, [token])

  if (!token || status === 'invalid') {
    return <Navigate to="/sign-in" replace />
  }

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDFEFC]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1CA045] border-t-transparent" />
      </div>
    )
  }

  return <Outlet />
}
