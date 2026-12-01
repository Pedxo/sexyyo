import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import Logo from '../../components/ui/Logo'
import { CHECKOUT_RESUME_KEY } from '../../routes/checkoutResume'
import { api, type ApiUser, type CheckoutSession } from '../../services/api'
import { validateStrongPin } from '../../utils/credentialValidation'

const money = (minor: number, currency: string) => `${(minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
const button = 'rounded-lg bg-[#168638] px-4 py-3 font-semibold text-white disabled:opacity-50'

export default function CheckoutPage() {
  const [params] = useSearchParams()
  const id = params.get('session')
  const [session, setSession] = useState<CheckoutSession>()
  const [user, setUser] = useState<ApiUser>()
  const [currency, setCurrency] = useState('USD')
  const [pin, setPin] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    if (id) {
      Promise.all([api.getCheckoutSession(id), api.getMe()]).then(([checkout, profile]) => {
        if (!active) return
        setSession(checkout)
        setUser(profile.user)
        if (checkout.status === 'paid') {
          sessionStorage.removeItem(CHECKOUT_RESUME_KEY)
          window.location.assign(checkout.success_url)
        }
      }).catch((cause: Error) => { if (active) setError(cause.message) })
    }
    return () => { active = false }
  }, [id, revision])

  useEffect(() => {
    if (!session || session.status !== 'pending') return
    const delay = new Date(session.expires_at).getTime() - Date.now()
    if (delay <= 0) return
    const timer = window.setTimeout(() => setRevision((current) => current + 1), delay + 1000)
    return () => window.clearTimeout(timer)
  }, [session])

  const quote = session?.quotes.find((entry) => entry.currency === currency)
  const balance = Math.round(Number(session?.balances?.find((account) => account.currency === currency)?.balance ?? 0) * 100)
  const shortfall = quote ? Math.max(0, quote.amount_minor - balance) : 0

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !session || !user || !quote || shortfall || session.status !== 'pending') return
    setBusy(true)
    setError('')
    try {
      if (!user.has_pin) {
        const pinError = validateStrongPin(pin)
        if (pinError) throw new Error(pinError)
        if (pin !== confirmation) throw new Error('The PINs do not match.')
        await api.setPin(pin)
        setUser({ ...user, has_pin: true })
        setConfirmation('')
      } else {
        const paid = await api.payCheckoutSession(session.id, currency, pin)
        setSession(paid)
        sessionStorage.removeItem(CHECKOUT_RESUME_KEY)
        window.location.assign(paid.success_url)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Checkout could not be completed.')
      if (user.has_pin) setRevision((current) => current + 1)
    } finally {
      setPin('')
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F6F3] px-4 py-10 text-[#141A15]">
      <div className="mx-auto max-w-lg rounded-2xl border border-[#E1E4DE] bg-white p-6 shadow-sm sm:p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">Pedxo Pay checkout</h1>
        {!id && <p className="mt-4">Open checkout from a supported merchant to continue.</p>}
        {id && !session && !error && <p className="mt-4" role="status">Loading your checkout…</p>}
        {session && <section className="mt-5 space-y-4">
          <h2 className="text-lg font-semibold">{session.merchant ?? 'Merchant'} · {session.description}</h2>
          <p>Order {session.merchant_order_id} · {money(session.usd_amount_minor, 'USD')}</p>
          <ul>{session.items.map((item, index) => <li key={`${item.name}-${index}`}>{item.quantity} × {item.name}</li>)}</ul>
          {session.status === 'pending' ? <>
            <p className="text-sm text-gray-600">Quotes are locked until {new Date(session.expires_at).toLocaleString()}.</p>
            <label className="block">Pay from
              <select className="mt-1 block w-full rounded-lg border p-2" value={currency} onChange={(event) => setCurrency(event.target.value)} disabled={busy}>
                {session.quotes.map((entry) => <option key={entry.currency} value={entry.currency}>{money(entry.amount_minor, entry.currency)}</option>)}
              </select>
            </label>
            <p>Available: {money(balance, currency)}</p>
            {shortfall > 0 && <div className="rounded-lg bg-amber-50 p-3">
              <p>You need {money(shortfall, currency)} more. Choose another wallet or contact Pedxo support to have your balance credited.</p>
              <button className="mt-2 underline" onClick={() => setRevision(revision + 1)}>Refresh balances</button>
            </div>}
            {user && !user.email_verified && <Link className="block underline" to="/otp-verify-email" state={{ email: user.email }}>Verify your email to continue</Link>}
            {user?.email_verified && shortfall === 0 && <form onSubmit={submit} className="space-y-3">
              <label className="block">{user.has_pin ? 'Transaction PIN' : 'Create a transaction PIN'}
                <input className="mt-1 block w-full rounded-lg border p-2" type="password" inputMode="numeric" pattern={user.has_pin ? '[0-9]{4,6}' : '[0-9]{6}'} maxLength={6} value={pin} onChange={(event) => setPin(event.target.value)} required />
              </label>
              {!user.has_pin && <label className="block">Confirm PIN
                <input className="mt-1 block w-full rounded-lg border p-2" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
              </label>}
              <button className={button} disabled={busy}>{busy ? 'Processing…' : user.has_pin ? `Pay ${money(quote?.amount_minor ?? 0, currency)}` : 'Save PIN'}</button>
            </form>}
            <a className="block underline" href={session.cancel_url} onClick={() => sessionStorage.removeItem(CHECKOUT_RESUME_KEY)}>Return without paying</a>
          </> : <>
            <p role="status">{session.status === 'paid' ? `Payment complete. Reference: ${session.payment_reference}` : `This checkout is ${session.status}.`}</p>
            <a className="underline" href={session.status === 'paid' ? session.success_url : session.cancel_url} onClick={() => sessionStorage.removeItem(CHECKOUT_RESUME_KEY)}>Return to merchant</a>
          </>}
        </section>}
        {error && <div className="mt-4 text-red-700" role="alert"><p>{error}</p>{id && !session && <button className="mt-2 underline" onClick={() => { setError(''); setRevision((current) => current + 1) }}>Try again</button>}</div>}
      </div>
    </main>
  )
}
