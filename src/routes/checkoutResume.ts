export const CHECKOUT_RESUME_KEY = 'pedxo:checkout-session'

const CHECKOUT_SESSION_UUID_RE =
  /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i

function getStorage(): Storage | null {
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage
    }
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage
    }
  } catch {
    return null
  }
  return null
}

/**
 * Extracts and validates `?session=<uuid>` from a query string.
 * Returns `/checkout?session=<uuid>` or `null` if missing/invalid.
 */
export function checkoutDestination(search: string): string | null {
  const params = new URLSearchParams(search)
  const session = params.get('session')?.trim() ?? ''
  if (!CHECKOUT_SESSION_UUID_RE.test(session)) {
    return null
  }
  return `/checkout?session=${encodeURIComponent(session)}`
}

/**
 * Open-redirect-safe validator for `?next=` parameters.
 * Only permits relative `/checkout?session=<uuid>` destinations.
 */
export function resolveCheckoutNext(
  nextParam: string | null | undefined,
): string | null {
  if (!nextParam) return null
  const trimmed = nextParam.trim()
  if (
    !trimmed.startsWith('/checkout?') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\')
  ) {
    return null
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost' || parsed.pathname !== '/checkout') {
      return null
    }
    return checkoutDestination(parsed.search)
  } catch {
    return null
  }
}

export function saveCheckoutResume(dest: string | null | undefined): void {
  const valid = resolveCheckoutNext(dest)
  if (!valid) return
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(CHECKOUT_RESUME_KEY, valid)
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function readCheckoutResume(): string | null {
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(CHECKOUT_RESUME_KEY)
    return resolveCheckoutNext(raw)
  } catch {
    return null
  }
}

export function clearCheckoutResume(): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(CHECKOUT_RESUME_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function resolvePostAuthDestination(
  search: string,
  fallback = '/dashboard',
): string {
  const nextParam = new URLSearchParams(search).get('next')
  return resolveCheckoutNext(nextParam) ?? readCheckoutResume() ?? fallback
}

export function withCheckoutNext(
  path: string,
  nextDest: string | null | undefined,
): string {
  const valid = resolveCheckoutNext(nextDest)
  if (!valid) return path
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}next=${encodeURIComponent(valid)}`
}
