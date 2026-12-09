import { useEffect } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import CreateAccountPage from '../pages/auth/CreateAccountPage'
import GetStartedPage from '../pages/auth/GetStartedPage'
import {
  readCheckoutResume,
  resolveCheckoutNext,
  saveCheckoutResume,
  withCheckoutNext,
} from './checkoutResume'

export function GetStartedWrapper() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryNext = resolveCheckoutNext(
    new URLSearchParams(location.search).get('next'),
  )
  const nextDest = queryNext ?? readCheckoutResume()

  useEffect(() => {
    if (queryNext) {
      saveCheckoutResume(queryNext)
    }
  }, [queryNext])

  return (
    <GetStartedPage
      onCreateAccount={() =>
        navigate(withCheckoutNext('/create-account', nextDest))
      }
    />
  )
}

export function CreateAccountWrapper() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryNext = resolveCheckoutNext(
    new URLSearchParams(location.search).get('next'),
  )
  const nextDest = queryNext ?? readCheckoutResume()

  useEffect(() => {
    if (queryNext) {
      saveCheckoutResume(queryNext)
    }
  }, [queryNext])

  return (
    <CreateAccountPage
      onBack={() => navigate(withCheckoutNext('/get-started', nextDest))}
      onSignIn={() => navigate(withCheckoutNext('/sign-in', nextDest))}
    />
  )
}

export function SignUpRedirect() {
  const location = useLocation()
  const queryNext = resolveCheckoutNext(
    new URLSearchParams(location.search).get('next'),
  )
  return (
    <Navigate
      to={withCheckoutNext('/create-account', queryNext)}
      replace
    />
  )
}
