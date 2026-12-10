import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CHECKOUT_RESUME_KEY,
  checkoutDestination,
  clearCheckoutResume,
  readCheckoutResume,
  resolveCheckoutNext,
  resolvePostAuthDestination,
  saveCheckoutResume,
  withCheckoutNext,
} from '../src/routes/checkoutResume.ts'

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000'
const VALID_DEST = `/checkout?session=${VALID_UUID}`

function installMockSessionStorage() {
  const store = new Map<string, string>()
  const mockStorage: Storage = {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  })
  return store
}

test('checkoutDestination extracts and validates UUID session query', () => {
  assert.equal(checkoutDestination(`?session=${VALID_UUID}`), VALID_DEST)
  assert.equal(
    checkoutDestination(`?foo=bar&session=${VALID_UUID.toUpperCase()}`),
    `/checkout?session=${VALID_UUID.toUpperCase()}`,
  )
  assert.equal(checkoutDestination('?session=not-a-uuid'), null)
  assert.equal(checkoutDestination('?session='), null)
  assert.equal(checkoutDestination(''), null)
})

test('resolveCheckoutNext rejects open redirects and non-checkout destinations', () => {
  assert.equal(resolveCheckoutNext(VALID_DEST), VALID_DEST)
  assert.equal(resolveCheckoutNext(`  ${VALID_DEST}  `), VALID_DEST)

  const malicious = [
    'https://evil.com/checkout?session=' + VALID_UUID,
    'http://localhost/checkout?session=' + VALID_UUID,
    '//evil.com/checkout?session=' + VALID_UUID,
    '/\\evil.com/checkout?session=' + VALID_UUID,
    '/dashboard',
    '/checkout',
    '/checkout?session=1234',
    'javascript:alert(1)',
    null,
    undefined,
    '',
  ]

  for (const candidate of malicious) {
    assert.equal(
      resolveCheckoutNext(candidate),
      null,
      `Expected rejection for ${String(candidate)}`,
    )
  }
})

test('sessionStorage save, read, clear lifecycle validates stored values', () => {
  const store = installMockSessionStorage()

  saveCheckoutResume('https://evil.com')
  assert.equal(store.size, 0)

  saveCheckoutResume(VALID_DEST)
  assert.equal(store.get(CHECKOUT_RESUME_KEY), VALID_DEST)
  assert.equal(readCheckoutResume(), VALID_DEST)

  // Tampered storage value should be rejected on read
  store.set(CHECKOUT_RESUME_KEY, '//evil.com')
  assert.equal(readCheckoutResume(), null)

  saveCheckoutResume(VALID_DEST)
  assert.equal(readCheckoutResume(), VALID_DEST)
  clearCheckoutResume()
  assert.equal(readCheckoutResume(), null)
})

test('resolvePostAuthDestination prioritizes valid ?next= over stored resume and falls back safely', () => {
  const store = installMockSessionStorage()
  const otherUuid = '11111111-2222-3333-4444-555555555555'
  const otherDest = `/checkout?session=${otherUuid}`

  saveCheckoutResume(VALID_DEST)

  // Valid ?next= overrides stored resume
  assert.equal(
    resolvePostAuthDestination(`?next=${encodeURIComponent(otherDest)}`),
    otherDest,
  )

  // Malicious ?next= falls back to stored resume, not evil URL
  assert.equal(
    resolvePostAuthDestination(`?next=${encodeURIComponent('https://evil.com')}`),
    VALID_DEST,
  )

  // Clearing resume falls back to /dashboard
  store.clear()
  assert.equal(resolvePostAuthDestination(''), '/dashboard')
  assert.equal(
    resolvePostAuthDestination(`?next=${encodeURIComponent('//evil.com')}`),
    '/dashboard',
  )
})

test('withCheckoutNext appends encoded ?next= only for valid checkout targets', () => {
  assert.equal(
    withCheckoutNext('/sign-in', VALID_DEST),
    `/sign-in?next=${encodeURIComponent(VALID_DEST)}`,
  )
  assert.equal(
    withCheckoutNext('/dashboard/settings?tab=security', VALID_DEST),
    `/dashboard/settings?tab=security&next=${encodeURIComponent(VALID_DEST)}`,
  )
  assert.equal(withCheckoutNext('/sign-in', 'https://evil.com'), '/sign-in')
  assert.equal(withCheckoutNext('/sign-in', null), '/sign-in')
})
