import type { ApiAccount, ApiUser, CheckoutQuote, CheckoutSession } from '../../services/api.ts'

export interface CurrencyMeta {
  code: string
  name: string
  flag: string
  symbol: string
  isCrypto?: boolean
  recommended?: boolean
}

export const CURRENCY_META: Record<string, CurrencyMeta> = {
  NGN: {
    code: 'NGN',
    name: 'Nigerian Naira',
    flag: '🇳🇬',
    symbol: '₦',
  },
  USD: {
    code: 'USD',
    name: 'US Dollar',
    flag: '🇺🇸',
    symbol: '$',
    recommended: true,
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    flag: '🇬🇧',
    symbol: '£',
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    flag: '🇪🇺',
    symbol: '€',
  },
  USDT: {
    code: 'USDT',
    name: 'Tether',
    flag: '🪙',
    symbol: '₮',
    isCrypto: true,
  },
  USDC: {
    code: 'USDC',
    name: 'USD Coin',
    flag: '🪙',
    symbol: '◎',
    isCrypto: true,
  },
}

export function getCurrencyMeta(code: string): CurrencyMeta {
  const upper = code.trim().toUpperCase()
  return (
    CURRENCY_META[upper] ?? {
      code: upper,
      name: upper,
      flag: '💳',
      symbol: `${upper} `,
    }
  )
}

function scaleDecimalBy100(valueStr: string): number {
  const match = valueStr.match(
    /^([+-]?)(?:(\d+(?:\.\d+)?)|(\.\d+))(?:[eE]([+-]?\d+))?$/,
  )
  if (!match) return Number.NaN
  const sign = match[1] ?? ''
  const mantissa = match[2] ?? match[3] ?? ''
  const exp = (match[4] ? Number.parseInt(match[4], 10) : 0) + 2
  return Number(`${sign}${mantissa}e${exp}`)
}

export function majorToMinor(major: number | string | null | undefined): number {
  if (major === null || major === undefined) return 0
  let num: number
  let canonicalStr: string
  if (typeof major === 'string') {
    const trimmed = major.trim()
    if (!trimmed) return 0
    const normalized = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(
      trimmed,
    )
      ? trimmed.replace(/,/g, '')
      : trimmed
    num = Number(normalized)
    canonicalStr = normalized
  } else {
    num = Number(major)
    canonicalStr = String(num)
  }
  if (!Number.isFinite(num)) return 0
  const scaled = scaleDecimalBy100(canonicalStr)
  const effective = Number.isFinite(scaled) ? scaled : num * 100
  const rounded = Math.round(Math.abs(effective))
  if (rounded === 0) return 0
  return effective < 0 ? -rounded : rounded
}

export function minorToMajor(minor: number | null | undefined): number {
  const num = Number(minor ?? 0)
  if (!Number.isFinite(num)) return 0
  return num / 100
}

export function formatMinorAmount(
  minor: number,
  currencyCode: string,
  includeSymbol = true,
): string {
  const numeric = Number.isFinite(minor) ? minor : 0
  const isNegative = numeric < 0
  const formatted = minorToMajor(Math.abs(numeric)).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const prefix = isNegative ? '-' : ''
  if (!includeSymbol) return `${prefix}${formatted}`
  return `${prefix}${getCurrencyMeta(currencyCode).symbol}${formatted}`
}

export interface BalanceComparison {
  balanceMinor: number
  requiredMinor: number
  remainingMinor: number
  shortfallMinor: number
  isRestricted: boolean
  isInsufficient: boolean
  hasValidQuote: boolean
}

export function compareBalanceAndQuote(
  account: ApiAccount | undefined,
  quote: CheckoutQuote | null | undefined,
): BalanceComparison {
  const balanceMinor = majorToMinor(account?.balance)
  const rawRequired = quote?.amount_minor
  const hasValidQuote =
    quote != null &&
    typeof rawRequired === 'number' &&
    Number.isFinite(rawRequired) &&
    rawRequired >= 0
  const requiredMinor = hasValidQuote ? Math.round(rawRequired) : 0
  const remainingMinor = balanceMinor - requiredMinor
  return {
    balanceMinor,
    requiredMinor,
    remainingMinor,
    shortfallMinor: Math.max(0, requiredMinor - balanceMinor),
    isRestricted: Boolean(account?.is_restricted),
    isInsufficient: remainingMinor < 0,
    hasValidQuote,
  }
}

export function pickQuote(
  quotes: CheckoutQuote[],
  preferredCode?: string,
): CheckoutQuote | null {
  if (!Array.isArray(quotes) || quotes.length === 0) return null
  const normalizedPreferred = preferredCode?.trim().toUpperCase()
  if (normalizedPreferred) {
    const match = quotes.find(
      (q) => q.currency.trim().toUpperCase() === normalizedPreferred,
    )
    if (match) return match
  }
  const usd = quotes.find((q) => q.currency.trim().toUpperCase() === 'USD')
  return usd ?? quotes[0]
}

export function getSecondsRemaining(
  expiresAt: string,
  nowMs = Date.now(),
): number {
  const expiryMs = new Date(expiresAt).getTime()
  if (!Number.isFinite(expiryMs)) return 0
  return Math.max(0, Math.ceil((expiryMs - nowMs) / 1000))
}

export function formatCountdown(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return '00:00'
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(clamped / 3600)
  const minutes = Math.floor((clamped % 3600) / 60)
  const seconds = clamped % 60
  const mm = String(minutes).padStart(2, '0')
  const ss = String(seconds).padStart(2, '0')
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`
  }
  return `${mm}:${ss}`
}

export function getEffectiveSessionStatus(
  session: CheckoutSession,
  nowMs = Date.now(),
): CheckoutSession['status'] {
  if (session.status === 'pending') {
    const expiryMs = new Date(session.expires_at).getTime()
    if (!Number.isFinite(expiryMs) || expiryMs <= nowMs) {
      return 'expired'
    }
  }
  return session.status
}

export function getUserInitials(user: ApiUser | null | undefined): string {
  const first = user?.first_name?.trim()?.[0] ?? ''
  const last = user?.last_name?.trim()?.[0] ?? ''
  if (first || last) return `${first}${last}`.toUpperCase()
  const emailChar = user?.email?.trim()?.[0]
  return emailChar ? emailChar.toUpperCase() : 'U'
}

export function isSafeReturnUrl(url: string | null | undefined): url is string {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}
