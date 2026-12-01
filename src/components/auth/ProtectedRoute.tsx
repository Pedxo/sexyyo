import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { api } from '../../services/api'
import { CHECKOUT_RESUME_KEY, checkoutDestination } from '../../routes/checkoutResume'

export default function ProtectedRoute() {
  const location = useLocation()
  const checkout = location.pathname === '/checkout' ? checkoutDestination(location.search) : null
  const token = api.getToken()
  const [status, setStatus] = useState<'checking' | 'valid' | 'invalid'>(
    token ? 'checking' : 'invalid',
  )

  useEffect(() => {
    if (!token) return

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

  useEffect(() => {
    if (checkout) sessionStorage.setItem(CHECKOUT_RESUME_KEY, checkout)
  }, [checkout])

  if (!token || status === 'invalid') {
    return <Navigate to={checkout ? `/sign-in?next=${encodeURIComponent(checkout)}` : '/sign-in'} replace />
  }

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDFEFC]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1CA045] border-t-transparent" />
      </div>
    )
  }

  const stored = sessionStorage.getItem(CHECKOUT_RESUME_KEY)
  const resume = stored?.startsWith('/checkout?') ? checkoutDestination(stored.slice('/checkout'.length)) : null
  if (location.pathname === '/dashboard' && resume) return <Navigate to={resume} replace />
  return <Outlet />
}
