import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CURRENCY_META,
  compareBalanceAndQuote,
  formatCountdown,
  formatMinorAmount,
  getEffectiveSessionStatus,
  getSecondsRemaining,
  getUserInitials,
  isSafeReturnUrl,
  majorToMinor,
  minorToMajor,
  pickQuote,
} from '../src/pages/checkout/checkoutUtils.ts'
import { api, type ApiAccount, type CheckoutSession } from '../src/services/api.ts'
import { CHECKOUT_RESUME_KEY } from '../src/routes/checkoutResume.ts'

const SESSION_UUID = '550e8400-e29b-41d4-a716-446655440000'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.get(key) ?? null
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

test('minor/major currency unit conversions match pedxo-pay contract', () => {
  assert.equal(majorToMinor(1.99), 199)
  assert.equal(majorToMinor(19.99), 1999)
  assert.equal(majorToMinor(0.1 + 0.2), 30)
  assert.equal(majorToMinor(1.005), 101)
  assert.equal(majorToMinor(35.855), 3586)
  assert.equal(majorToMinor('1000.005'), 100001)
  assert.equal(majorToMinor('1,000.00'), 100000)
  assert.equal(majorToMinor('4000.55'), 400055)
  assert.equal(majorToMinor(-1.005), -101)
  assert.equal(majorToMinor(0), 0)
  assert.equal(majorToMinor(''), 0)
  assert.equal(majorToMinor(Number.NaN), 0)
  assert.equal(majorToMinor(Number.POSITIVE_INFINITY), 0)

  assert.equal(minorToMajor(199), 1.99)
  assert.equal(minorToMajor(298462), 2984.62)

  assert.equal(formatMinorAmount(199, 'USD'), '$1.99')
  assert.equal(formatMinorAmount(-500, 'USD'), '-$5.00')
  assert.equal(formatMinorAmount(-500, 'NGN'), '-₦5.00')
  assert.equal(formatMinorAmount(-500, 'USD', false), '-5.00')
  assert.equal(formatMinorAmount(Number.NaN, 'USD'), '$0.00')
  assert.equal(formatMinorAmount(298462, 'NGN'), '₦2,984.62')
  assert.equal(formatMinorAmount(163, 'GBP'), '£1.63')
  assert.equal(formatMinorAmount(199, 'USDT'), '₮1.99')
  assert.equal(formatMinorAmount(199, 'USDC'), '◎1.99')
  assert.equal(CURRENCY_META.EUR, undefined)
})

test('compareBalanceAndQuote converts major account balance to minor units before comparison', () => {
  const usdAcc: ApiAccount = {
    id: 1,
    account_number: '1000000001',
    account_name: 'Alice USD',
    currency: 'USD',
    symbol: '$',
    balance: 1.99,
    is_restricted: false,
  }
  const exactCmp = compareBalanceAndQuote(usdAcc, {
    currency: 'USD',
    rate: 1,
    amount_minor: 199,
  })
  assert.equal(exactCmp.balanceMinor, 199)
  assert.equal(exactCmp.remainingMinor, 0)
  assert.equal(exactCmp.isInsufficient, false)
  assert.equal(exactCmp.isRestricted, false)

  const ngnAcc: ApiAccount = {
    id: 2,
    account_number: '1000000002',
    account_name: 'Alice NGN',
    currency: 'NGN',
    symbol: '₦',
    balance: 2500,
    is_restricted: true,
    restriction_reason: 'Compliance review',
  }
  const shortCmp = compareBalanceAndQuote(ngnAcc, {
    currency: 'NGN',
    rate: 1499.81,
    amount_minor: 298462,
  })
  assert.equal(shortCmp.balanceMinor, 250000)
  assert.equal(shortCmp.isInsufficient, true)
  assert.equal(shortCmp.shortfallMinor, 48462)
  assert.equal(shortCmp.isRestricted, true)
  assert.equal(shortCmp.hasValidQuote, true)

  for (const invalidMinor of [Number.NaN, Number.POSITIVE_INFINITY, -100]) {
    const invalidCmp = compareBalanceAndQuote(usdAcc, {
      currency: 'USD',
      rate: 1,
      amount_minor: invalidMinor,
    })
    assert.equal(invalidCmp.hasValidQuote, false)
    assert.equal(invalidCmp.requiredMinor, 0)
    assert.equal(invalidCmp.remainingMinor, 199)
    assert.equal(invalidCmp.shortfallMinor, 0)
    assert.equal(invalidCmp.isInsufficient, false)
  }

  assert.equal(compareBalanceAndQuote(usdAcc, null).hasValidQuote, false)
})

test('pickQuote, countdown, effective status, user initials, and return URL safety', () => {
  const quotes = [
    { currency: 'NGN', rate: 1500, amount_minor: 150000 },
    { currency: 'USD', rate: 1, amount_minor: 100 },
    { currency: 'GBP', rate: 0.8, amount_minor: 80 },
  ]
  assert.equal(pickQuote(quotes)?.currency, 'USD')
  assert.equal(pickQuote(quotes, 'GBP')?.currency, 'GBP')
  assert.equal(pickQuote(quotes, ' gbp ')?.currency, 'GBP')
  assert.equal(pickQuote(quotes, '   ')?.currency, 'USD')
  assert.equal(pickQuote(quotes, 'EUR')?.currency, 'USD')
  assert.equal(pickQuote([]), null)

  const now = Date.UTC(2026, 11, 7, 12, 0, 0)
  const future = new Date(now + 125_000).toISOString()
  const past = new Date(now - 5_000).toISOString()

  assert.equal(getSecondsRemaining(future, now), 125)
  assert.equal(formatCountdown(125), '02:05')
  assert.equal(formatCountdown(3665), '01:01:05')
  assert.equal(formatCountdown(Number.NaN), '00:00')
  assert.equal(formatCountdown(Number.POSITIVE_INFINITY), '00:00')
  assert.equal(formatCountdown(Number.NEGATIVE_INFINITY), '00:00')
  assert.equal(formatCountdown(-10), '00:00')
  assert.equal(getSecondsRemaining(past, now), 0)

  const baseSession: CheckoutSession = {
    id: SESSION_UUID,
    merchant_slug: 'hangaut',
    merchant: 'Hangaut',
    merchant_order_id: 'ORD-1',
    usd_amount_minor: 100,
    description: 'VIP Party Ticket',
    items: [{ name: 'VIP Ticket', quantity: 1 }],
    quotes,
    status: 'pending',
    expires_at: past,
    success_url: 'http://localhost:5173/pay/return?result=success',
    cancel_url: 'http://localhost:5173/pay/return?result=cancelled',
    payment_reference: null,
  }

  assert.equal(getEffectiveSessionStatus(baseSession, now), 'expired')
  assert.equal(
    getEffectiveSessionStatus({ ...baseSession, expires_at: future }, now),
    'pending',
  )
  assert.equal(
    getEffectiveSessionStatus({ ...baseSession, status: 'paid' }, now),
    'paid',
  )

  assert.equal(
    getUserInitials({ id: 1, email: 'ada@example.com', first_name: 'Ada', last_name: 'Lovelace', has_pin: true }),
    'AL',
  )
  assert.equal(
    getUserInitials({ id: 1, email: 'ada@example.com', has_pin: false }),
    'A',
  )

  assert.equal(isSafeReturnUrl('https://hangaut.pedxo.com/pay/return'), true)
  assert.equal(isSafeReturnUrl('http://localhost:5173/pay/return'), true)
  assert.equal(isSafeReturnUrl('javascript:alert(1)'), false)
  assert.equal(isSafeReturnUrl('/relative/path'), false)
})

test('ApiService checkout session endpoints and 401 checkout redirect preservation', async () => {
  const local = createMemoryStorage()
  const session = createMemoryStorage()
  const replacedUrls: string[] = []
  const fetchCalls: Array<{ url: string; init?: RequestInit }> = []

  Object.defineProperty(globalThis, 'localStorage', {
    value: local,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: session,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: {
        pathname: '/checkout',
        search: `?session=${SESSION_UUID}`,
        replace(url: string) {
          replacedUrls.push(url)
        },
      },
      sessionStorage: session,
    },
    configurable: true,
    writable: true,
  })

  api.setToken('jwt-token-123')

  const mockSession: CheckoutSession = {
    id: SESSION_UUID,
    merchant_slug: 'hangaut',
    merchant: 'Hangaut',
    merchant_order_id: 'BOOK-99',
    usd_amount_minor: 2500,
    description: '2x General Admission',
    items: [{ name: 'General Admission', quantity: 2 }],
    quotes: [{ currency: 'USD', rate: 1, amount_minor: 2500 }],
    balances: [
      {
        id: 1,
        account_number: '12345',
        account_name: 'Test USD',
        currency: 'USD',
        symbol: '$',
        balance: 50,
      },
    ],
    status: 'pending',
    expires_at: new Date(Date.now() + 600_000).toISOString(),
    success_url: 'http://localhost:5173/pay/return?result=success',
    cancel_url: 'http://localhost:5173/pay/return?result=cancelled',
    payment_reference: null,
  }

  let nextStatus = 200
  let nextPayload: unknown = mockSession

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    fetchCalls.push({ url: String(input), init })
    return {
      ok: nextStatus >= 200 && nextStatus < 300,
      status: nextStatus,
      async json() {
        return nextPayload
      },
    } as Response
  }) as typeof fetch

  // 1. GET session
  const fetched = await api.getCheckoutSession(SESSION_UUID)
  assert.equal(fetched.merchant, 'Hangaut')
  assert.equal(fetched.balances?.[0]?.balance, 50)
  assert.ok(fetchCalls[0]?.url.endsWith(`/sexyyo/checkout/sessions/${SESSION_UUID}`))
  assert.equal(
    (fetchCalls[0]?.init?.headers as Record<string, string>)['Authorization'],
    'Bearer jwt-token-123',
  )

  // 2. POST pay
  nextPayload = {
    ...mockSession,
    status: 'paid',
    paid_currency: 'USD',
    paid_amount_minor: 2500,
    payment_reference: 'PAY-REF-1',
  }
  const paid = await api.payCheckoutSession(SESSION_UUID, 'USD', '482910')
  assert.equal(paid.status, 'paid')
  assert.ok(fetchCalls[1]?.url.endsWith(`/sexyyo/checkout/sessions/${SESSION_UUID}/pay`))
  assert.equal(fetchCalls[1]?.init?.method, 'POST')
  assert.equal(
    fetchCalls[1]?.init?.body,
    JSON.stringify({ currency: 'USD', pin: '482910' }),
  )

  // 3. POST cancel
  nextPayload = { ...mockSession, status: 'cancelled' }
  const cancelled = await api.cancelCheckoutSession(SESSION_UUID)
  assert.equal(cancelled.status, 'cancelled')
  assert.ok(fetchCalls[2]?.url.endsWith(`/sexyyo/checkout/sessions/${SESSION_UUID}/cancel`))
  assert.equal(fetchCalls[2]?.init?.method, 'POST')

  // 4. 401 on /checkout preserves ?session=<uuid> and saves resume key
  nextStatus = 401
  nextPayload = { message: 'Session expired' }
  await assert.rejects(() => api.getCheckoutSession(SESSION_UUID), /Session expired/)
  assert.equal(api.getToken(), null)
  assert.equal(session.getItem(CHECKOUT_RESUME_KEY), `/checkout?session=${SESSION_UUID}`)
  assert.equal(
    replacedUrls[0],
    `/sign-in?next=${encodeURIComponent(`/checkout?session=${SESSION_UUID}`)}`,
  )

  // 5. 401 on /confirm-pin, /otp-verify-email, /create-transaction-pin preserves ?next= / resume key
  const expectedCheckoutDest = `/checkout?session=${SESSION_UUID}`
  const expectedSignInUrl = `/sign-in?next=${encodeURIComponent(expectedCheckoutDest)}`

  api.setToken('jwt-token-456')
  session.clear()
  Object.assign(
    (globalThis as unknown as { window: { location: { pathname: string; search: string } } }).window.location,
    {
      pathname: '/confirm-pin',
      search: `?next=${encodeURIComponent(expectedCheckoutDest)}`,
    },
  )
  await assert.rejects(() => api.setPin('482910'), /Session expired/)
  assert.equal(api.getToken(), null)
  assert.equal(session.getItem(CHECKOUT_RESUME_KEY), expectedCheckoutDest)
  assert.equal(replacedUrls[1], expectedSignInUrl)

  api.setToken('jwt-token-789')
  Object.assign(
    (globalThis as unknown as { window: { location: { pathname: string; search: string } } }).window.location,
    {
      pathname: '/otp-verify-email',
      search: `?next=${encodeURIComponent(expectedCheckoutDest)}`,
    },
  )
  await assert.rejects(() => api.getMe(), /Session expired/)
  assert.equal(api.getToken(), null)
  assert.equal(replacedUrls[2], expectedSignInUrl)

  // Falls back to stored resume key if ?next= is absent on /create-transaction-pin
  api.setToken('jwt-token-000')
  Object.assign(
    (globalThis as unknown as { window: { location: { pathname: string; search: string } } }).window.location,
    {
      pathname: '/create-transaction-pin',
      search: '',
    },
  )
  await assert.rejects(() => api.getMe(), /Session expired/)
  assert.equal(replacedUrls[3], expectedSignInUrl)
})
