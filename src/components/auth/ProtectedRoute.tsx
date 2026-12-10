import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { api } from '../../services/api'
import {
  checkoutDestination,
  clearCheckoutResume,
  readCheckoutResume,
  saveCheckoutResume,
  withCheckoutNext,
} from '../../routes/checkoutResume'

export default function ProtectedRoute() {
  const location = useLocation()
  const navigate = useNavigate()
  const token = api.getToken()
  const [validated, setValidated] = useState<{
    token: string
    valid: boolean
  } | null>(null)
  const [dashboardResume] = useState<string | null>(() =>
    location.pathname === '/dashboard' ? readCheckoutResume() : null,
  )

  const checkout =
    location.pathname === '/checkout'
      ? checkoutDestination(location.search)
      : null

  useEffect(() => {
    if (!token) {
      return
    }

    let cancelled = false
    api
      .getMe()
      .then(() => {
        if (!cancelled) setValidated({ token, valid: true })
      })
      .catch(() => {
        api.logout()
        if (!cancelled) setValidated({ token, valid: false })
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const isChecking = Boolean(token) && validated?.token !== token
  const isInvalid = !token || (validated?.token === token && !validated.valid)
  const isValid =
    Boolean(token) && validated?.token === token && validated.valid

  useEffect(() => {
    if (isInvalid && checkout) {
      saveCheckoutResume(checkout)
    } else if (isValid && location.pathname === '/checkout') {
      clearCheckoutResume()
    }
  }, [isInvalid, isValid, checkout, location.pathname])

  useEffect(() => {
    if (isValid && location.pathname === '/dashboard' && dashboardResume) {
      clearCheckoutResume()
      navigate(dashboardResume, { replace: true })
    }
  }, [isValid, location.pathname, dashboardResume, navigate])

  if (isInvalid) {
    return (
      <Navigate
        to={checkout ? withCheckoutNext('/sign-in', checkout) : '/sign-in'}
        replace
      />
    )
  }

  if (
    isChecking ||
    (isValid && location.pathname === '/dashboard' && dashboardResume)
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FDFEFC]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1CA045] border-t-transparent" />
      </div>
    )
  }

  return <Outlet />
}
