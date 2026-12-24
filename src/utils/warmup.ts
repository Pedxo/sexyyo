export const HANGAUT_API_BASE_URL = (
  import.meta.env.VITE_HANGAUT_API_URL || 'https://hangaut-locationapi.onrender.com'
)
  .trim()
  .replace(/\/+$/, '')

export const PEDXO_API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://pedxo-pay-702a.onrender.com'
)
  .trim()
  .replace(/\/+$/, '')

const WARMUP_THROTTLE_MS = 3 * 60 * 1000
let lastHangautPingAt = 0
let lastPedxoPingAt = 0

function pingHangautEndpoints() {
  if (!HANGAUT_API_BASE_URL) return
  const urls = [
    `${HANGAUT_API_BASE_URL}/property/grouped-by-location`,
    `${HANGAUT_API_BASE_URL}/parties/grouped-by-location`,
  ]
  for (const url of urls) {
    fetch(url, { cache: 'no-store', keepalive: true }).catch(() => {
      // Retry once after 10s in case Render is still booting
      window.setTimeout(() => {
        fetch(url, { cache: 'no-store', keepalive: true }).catch(() => {})
      }, 10_000)
    })
  }
}

export function warmHangautServer(force = false) {
  if (typeof window === 'undefined') return
  const now = Date.now()
  if (!force && now - lastHangautPingAt < WARMUP_THROTTLE_MS) return
  lastHangautPingAt = now
  pingHangautEndpoints()
}

export function warmPedxoServer(force = false) {
  if (typeof window === 'undefined' || !PEDXO_API_BASE_URL) return
  const now = Date.now()
  if (!force && now - lastPedxoPingAt < WARMUP_THROTTLE_MS) return
  lastPedxoPingAt = now
  fetch(`${PEDXO_API_BASE_URL}/sexyyo/transaction/warmup`, {
    cache: 'no-store',
    keepalive: true,
  }).catch(() => {})
}
