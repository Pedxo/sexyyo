export const CHECKOUT_RESUME_KEY = 'pedxo:checkout-session'

export function checkoutDestination(search: string) {
  const session = new URLSearchParams(search).get('session')
  return session && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(session)
    ? `/checkout?session=${encodeURIComponent(session)}`
    : null
}
