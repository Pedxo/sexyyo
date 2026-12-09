import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Fingerprint,
  Lock,
  Mail,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react'
import Logo from '../../components/ui/Logo'
import DepositModal from '../../components/dashboard/modals/DepositModal'
import WithdrawModal from '../../components/dashboard/modals/WithdrawModal'
import {
  api,
  type ApiAccount,
  type ApiError,
  type ApiUser,
  type CheckoutSession,
} from '../../services/api'
import {
  checkoutDestination,
  clearCheckoutResume,
  withCheckoutNext,
} from '../../routes/checkoutResume'
import { validateStrongPin } from '../../utils/credentialValidation'
import {
  compareBalanceAndQuote,
  formatCountdown,
  formatMinorAmount,
  getCurrencyMeta,
  getEffectiveSessionStatus,
  getSecondsRemaining,
  getUserInitials,
  isSafeReturnUrl,
  pickQuote,
} from './checkoutUtils'

interface ReceiptState {
  orderId: string
  merchant: string
  description: string
  amountMinor: number
  currency: string
  reference: string
  remainingBalanceMinor: number | null
  paidAt: string
  successUrl: string
}

export default function CheckoutPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const sessionId = searchParams.get('session')?.trim() || ''
  const currentCheckoutDest = checkoutDestination(
    sessionId ? `?session=${encodeURIComponent(sessionId)}` : '',
  )

  const [session, setSession] = useState<CheckoutSession | null>(null)
  const [user, setUser] = useState<ApiUser | null>(null)
  const [wallets, setWallets] = useState<ApiAccount[]>([])
  const [fetchingSession, setFetchingSession] = useState(Boolean(sessionId))
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState('USD')
  const [activeView, setActiveView] = useState<
    'AUTHORIZE' | 'CURRENCY_SELECTOR' | 'RECEIPT'
  >('AUTHORIZE')

  // 6-digit payment PIN
  const [pinDigits, setPinDigits] = useState(['', '', '', '', '', ''])
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Inline PIN creation for accounts with !user.has_pin
  const [newPin, setNewPin] = useState('')
  const [confirmNewPin, setConfirmNewPin] = useState('')
  const [settingPin, setSettingPin] = useState(false)
  const [pinSetupError, setPinSetupError] = useState<string | null>(null)

  const [loading, setLoading] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successReceipt, setSuccessReceipt] = useState<ReceiptState | null>(null)

  // Live countdown clock
  const [nowMs, setNowMs] = useState(() => Date.now())

  // Modals
  const [showDepositModal, setShowDepositModal] = useState(false)
  const [showWithdrawModal, setShowWithdrawModal] = useState(false)
  const [showForgotPinHelp, setShowForgotPinHelp] = useState(false)

  const redirectTimerRef = useRef<number | null>(null)
  const expirySyncTriggeredRef = useRef(false)

  const scheduleExternalRedirect = useCallback((url: string, delayMs = 900) => {
    if (!isSafeReturnUrl(url)) return
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current)
    }
    redirectTimerRef.current = window.setTimeout(() => {
      window.location.assign(url)
    }, delayMs)
  }, [])

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  const applyLoadedCheckout = useCallback(
    (
      sessionData: CheckoutSession,
      meData: { user: ApiUser; accounts: ApiAccount[] },
    ) => {
      setSession(sessionData)
      setUser(meData.user)
      const nextWallets =
        Array.isArray(sessionData.balances) && sessionData.balances.length > 0
          ? sessionData.balances
          : Array.isArray(meData.accounts)
            ? meData.accounts
            : []
      setWallets(nextWallets)
      setLoadError(null)
      expirySyncTriggeredRef.current = false

      setSelectedCurrencyCode((current) => {
        const picked = pickQuote(sessionData.quotes ?? [], current)
        return picked?.currency ?? current
      })

      const effective = getEffectiveSessionStatus(sessionData)
      if (effective === 'paid') {
        clearCheckoutResume()
        const paidCurrency = sessionData.paid_currency || 'USD'
        const paidQuote = pickQuote(sessionData.quotes ?? [], paidCurrency)
        const paidAmountMinor =
          sessionData.paid_amount_minor ??
          paidQuote?.amount_minor ??
          sessionData.usd_amount_minor
        const paidAccount = nextWallets.find(
          (w) => w.currency.toUpperCase() === paidCurrency.toUpperCase(),
        )
        const remainingMinor = paidAccount
          ? compareBalanceAndQuote(paidAccount, {
              currency: paidCurrency,
              rate: 1,
              amount_minor: 0,
            }).balanceMinor
          : null

        setSuccessReceipt({
          orderId: sessionData.merchant_order_id,
          merchant: sessionData.merchant || sessionData.merchant_slug,
          description: sessionData.description,
          amountMinor: paidAmountMinor,
          currency: paidCurrency,
          reference: sessionData.payment_reference || 'Settled',
          remainingBalanceMinor: remainingMinor,
          paidAt: sessionData.paid_at || new Date().toISOString(),
          successUrl: sessionData.success_url,
        })
        setActiveView('RECEIPT')
        scheduleExternalRedirect(sessionData.success_url, 1200)
      } else if (effective !== 'pending') {
        clearCheckoutResume()
      }
    },
    [scheduleExternalRedirect],
  )

  const refreshCheckout = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!sessionId) return
      if (!options?.silent) {
        setFetchingSession(true)
      }
      setLoadError(null)
      try {
        const [sessionData, meData] = await Promise.all([
          api.getCheckoutSession(sessionId),
          api.getMe(),
        ])
        applyLoadedCheckout(sessionData, meData)
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load checkout session.'
        setLoadError(message)
      } finally {
        setFetchingSession(false)
      }
    },
    [sessionId, applyLoadedCheckout],
  )

  useEffect(() => {
    if (!sessionId) return
    let cancelled = false

    Promise.all([api.getCheckoutSession(sessionId), api.getMe()])
      .then(([sessionData, meData]) => {
        if (!cancelled) {
          applyLoadedCheckout(sessionData, meData)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Unable to load checkout session.',
          )
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFetchingSession(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [sessionId, applyLoadedCheckout])

  // Live 1s countdown while pending
  useEffect(() => {
    if (!session || session.status !== 'pending') return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [session])

  const effectiveStatus = session
    ? getEffectiveSessionStatus(session, nowMs)
    : null
  const secondsRemaining = session
    ? getSecondsRemaining(session.expires_at, nowMs)
    : 0

  useEffect(() => {
    if (
      session &&
      session.status === 'pending' &&
      effectiveStatus === 'expired' &&
      !expirySyncTriggeredRef.current
    ) {
      expirySyncTriggeredRef.current = true
      clearCheckoutResume()
      api
        .getCheckoutSession(session.id)
        .then((latest) => {
          setSession((prev) => (prev ? { ...prev, ...latest } : latest))
        })
        .catch(() => {})
    }
  }, [session, effectiveStatus])

  const quotes = session?.quotes ?? []
  const selectedQuote = pickQuote(quotes, selectedCurrencyCode)
  const activeCurrencyCode = selectedQuote?.currency ?? selectedCurrencyCode
  const selectedCurrencyMeta = getCurrencyMeta(activeCurrencyCode)

  const activeAccount = wallets.find(
    (w) => w.currency.toUpperCase() === activeCurrencyCode.toUpperCase(),
  )
  const balanceStatus = compareBalanceAndQuote(activeAccount, selectedQuote)
  const hasValidQuote = Boolean(selectedQuote) && balanceStatus.hasValidQuote
  const isInsufficient = hasValidQuote && balanceStatus.isInsufficient
  const isAccountRestricted = Boolean(user?.is_restricted)
  const isWalletRestricted = balanceStatus.isRestricted
  const isRestricted = isAccountRestricted || isWalletRestricted

  const userInitials = getUserInitials(user)
  const merchantName =
    session?.merchant || session?.merchant_slug || 'Merchant'

  const handlePinChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return
    const newDigits = [...pinDigits]
    newDigits[index] = value.slice(-1)
    setPinDigits(newDigits)
    setError(null)

    if (value && index < 5) {
      pinInputRefs.current[index + 1]?.focus()
    }
  }

  const handlePinKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus()
    }
  }

  const fullPin = pinDigits.join('')

  const handleInlineCreatePin = async (e: React.FormEvent) => {
    e.preventDefault()
    setPinSetupError(null)

    const validationError = validateStrongPin(newPin.trim())
    if (validationError) {
      setPinSetupError(validationError)
      return
    }
    if (newPin.trim() !== confirmNewPin.trim()) {
      setPinSetupError('Transaction PINs do not match.')
      return
    }

    setSettingPin(true)
    try {
      await api.setPin(newPin.trim())
      setUser((prev) => (prev ? { ...prev, has_pin: true } : prev))
      setNewPin('')
      setConfirmNewPin('')
      setPinSetupError(null)
    } catch (err: unknown) {
      setPinSetupError(
        err instanceof Error
          ? err.message
          : 'Failed to create transaction PIN.',
      )
    } finally {
      setSettingPin(false)
    }
  }

  const handleAuthorizePayment = async () => {
    if (
      !session ||
      !selectedQuote ||
      !hasValidQuote ||
      loading ||
      cancelling ||
      fetchingSession ||
      effectiveStatus !== 'pending' ||
      !user?.email_verified ||
      !user?.has_pin ||
      isRestricted ||
      isInsufficient
    ) {
      return
    }

    setError(null)
    if (!/^\d{4,6}$/.test(fullPin)) {
      setError('Please enter your 4 to 6-digit transaction PIN.')
      return
    }

    setLoading(true)
    try {
      const paid = await api.payCheckoutSession(
        session.id,
        selectedQuote.currency,
        fullPin,
      )
      clearCheckoutResume()

      const paidCurrency = paid.paid_currency || selectedQuote.currency
      const paidAmountMinor = paid.paid_amount_minor ?? selectedQuote.amount_minor
      const remainingMinor = Math.max(
        0,
        balanceStatus.balanceMinor - paidAmountMinor,
      )
      const targetSuccessUrl = paid.success_url || session.success_url

      setSession((prev) => (prev ? { ...prev, ...paid } : paid))
      setSuccessReceipt({
        orderId: paid.merchant_order_id || session.merchant_order_id,
        merchant: merchantName,
        description: paid.description || session.description,
        amountMinor: paidAmountMinor,
        currency: paidCurrency,
        reference: paid.payment_reference || 'Settled',
        remainingBalanceMinor: remainingMinor,
        paidAt: paid.paid_at || new Date().toISOString(),
        successUrl: targetSuccessUrl,
      })
      setActiveView('RECEIPT')
      scheduleExternalRedirect(targetSuccessUrl, 800)
    } catch (err: unknown) {
      const apiErr = err as ApiError
      const message =
        err instanceof Error
          ? err.message
          : 'Payment failed. Please verify your balance and PIN.'
      setError(message)

      if (message.toLowerCase().includes('pin')) {
        setPinDigits(['', '', '', '', '', ''])
        window.setTimeout(() => {
          pinInputRefs.current[0]?.focus()
        }, 0)
      }

      if (
        apiErr?.status === 409 ||
        apiErr?.data?.error === 'INSUFFICIENT_FUNDS' ||
        message.toLowerCase().includes('no longer payable') ||
        message.toLowerCase().includes('insufficient')
      ) {
        refreshCheckout({ silent: true })
      }
    } finally {
      setLoading(false)
    }
  }

  const handleCancelPayment = async () => {
    if (!session || cancelling || loading) return
    setCancelling(true)
    setError(null)

    try {
      const cancelled = await api.cancelCheckoutSession(session.id)
      clearCheckoutResume()
      const targetCancelUrl = cancelled.cancel_url || session.cancel_url
      if (isSafeReturnUrl(targetCancelUrl)) {
        window.location.assign(targetCancelUrl)
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (err: unknown) {
      try {
        const latest = await api.getCheckoutSession(session.id)
        const latestStatus = getEffectiveSessionStatus(latest)
        if (latestStatus === 'paid') {
          clearCheckoutResume()
          if (isSafeReturnUrl(latest.success_url)) {
            window.location.assign(latest.success_url)
            return
          }
          await refreshCheckout({ silent: true })
          setCancelling(false)
          return
        }
        if (latestStatus === 'cancelled' || latestStatus === 'expired') {
          clearCheckoutResume()
          const targetCancelUrl = latest.cancel_url || session.cancel_url
          if (isSafeReturnUrl(targetCancelUrl)) {
            window.location.assign(targetCancelUrl)
            return
          }
          navigate('/dashboard', { replace: true })
          return
        }
      } catch {
        // Fall through to showing error message
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel checkout session. Please try again.',
      )
      setCancelling(false)
    }
  }

  const canPay =
    Boolean(session) &&
    hasValidQuote &&
    effectiveStatus === 'pending' &&
    Boolean(user?.email_verified) &&
    Boolean(user?.has_pin) &&
    !isRestricted &&
    !isInsufficient &&
    !loading &&
    !cancelling &&
    !fetchingSession

  return (
    <div className="min-h-screen bg-[#F5F6F3] font-inter-tight text-[#141A15] flex flex-col justify-between">
      {/* 1. Global Navigation Bar matching Figma Top Bar */}
      <header className="border-b border-[#E1E4DE] bg-white px-4 md:px-8 py-3.5 sticky top-0 z-30 shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to="/dashboard"
              onClick={clearCheckoutResume}
              className="flex items-center gap-2"
            >
              <Logo />
            </Link>

            <nav className="hidden md:flex items-center gap-5 text-[13px] font-medium text-[#6E736E]">
              <Link
                to="/dashboard"
                onClick={clearCheckoutResume}
                className="hover:text-[#080C09] transition"
              >
                Dashboard
              </Link>
              <Link
                to="/dashboard/transactions"
                onClick={clearCheckoutResume}
                className="hover:text-[#080C09] transition"
              >
                Transactions
              </Link>
              <Link
                to="/dashboard/wallets"
                onClick={clearCheckoutResume}
                className="hover:text-[#080C09] transition"
              >
                Wallets
              </Link>
              <Link
                to="/dashboard/payouts"
                onClick={clearCheckoutResume}
                className="hover:text-[#080C09] transition"
              >
                Payouts
              </Link>
              <Link
                to="/dashboard/settings"
                onClick={clearCheckoutResume}
                className="hover:text-[#080C09] transition"
              >
                Settings
              </Link>
            </nav>
          </div>

          <div className="hidden lg:block text-xs text-[#8A8F8A] max-w-sm truncate text-center">
            Fund once. Pay for everything Pedxo from a single multi-currency balance.
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowDepositModal(true)}
              className="hidden sm:inline-flex items-center rounded-full bg-[#1CA045] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#005F21] transition"
            >
              Add money
            </button>
            <button
              type="button"
              onClick={() => setShowWithdrawModal(true)}
              className="hidden sm:inline-flex items-center rounded-full border border-[#E2E6E2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
            >
              Withdraw
            </button>

            {/* User Avatar */}
            <div
              title={user?.email || 'Pedxo account'}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141A15] text-[11px] font-bold text-white shadow-sm"
            >
              {userInitials}
            </div>
          </div>
        </div>
      </header>

      {/* 2. Main Page Container */}
      <main className="flex-1 px-4 py-8 md:py-12 flex justify-center">
        <div className="w-full max-w-5xl">
          {/* Header Title Section */}
          <div className="mb-8">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#1CA045]">
              <ShieldCheck size={16} />
              <span>Pedxo checkout</span>
            </div>
            <h1 className="mt-1 text-2xl md:text-3xl font-bold tracking-tight text-[#080C09]">
              Pay for Pedxo goods & services
            </h1>
            <p className="mt-1 text-xs md:text-sm text-[#6E736E] max-w-2xl leading-relaxed">
              Settle any Pedxo order straight from your wallet balance — one currency, one PIN, instant fulfilment.
            </p>
          </div>

          {!sessionId ? (
            /* Missing ?session= Empty State */
            <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-8 md:p-10 shadow-[0px_8px_24px_-8px_#080C091F] max-w-xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FAFBF9] border border-[#E2E6E2] text-[#6E736E] mb-4">
                <AlertCircle size={24} />
              </div>
              <h2 className="text-xl font-bold text-[#080C09]">
                No checkout session specified
              </h2>
              <p className="mt-2 text-xs md:text-sm text-[#6E736E] leading-relaxed">
                Open checkout from a supported merchant or return to your Pedxo dashboard to manage your wallets and transactions.
              </p>
              <div className="mt-6">
                <Link
                  to="/dashboard"
                  onClick={clearCheckoutResume}
                  className="inline-flex items-center gap-2 rounded-full bg-[#080C09] px-6 py-3 text-xs font-semibold text-white hover:bg-black transition"
                >
                  <span>Go to dashboard</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          ) : fetchingSession && !session ? (
            /* Initial Loading Skeleton */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 rounded-[28px] border border-[#E2E6E2] bg-white p-8 shadow-[0px_8px_24px_-8px_#080C091F] flex flex-col items-center justify-center min-h-[320px]">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1CA045] border-t-transparent" />
                <p className="mt-3 text-xs font-medium text-[#6E736E]">
                  Loading checkout session...
                </p>
              </div>
              <div className="lg:col-span-5 rounded-[28px] border border-[#E2E6E2] bg-white p-8 shadow-[0px_8px_24px_-8px_#080C091F] min-h-[240px] animate-pulse">
                <div className="h-4 w-28 rounded bg-[#F0F2F0]" />
                <div className="mt-6 space-y-3">
                  <div className="h-3 w-full rounded bg-[#F0F2F0]" />
                  <div className="h-3 w-3/4 rounded bg-[#F0F2F0]" />
                  <div className="h-8 w-full rounded-xl bg-[#F0F2F0] mt-4" />
                </div>
              </div>
            </div>
          ) : loadError && !session ? (
            /* Session Load Error */
            <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-8 md:p-10 shadow-[0px_8px_24px_-8px_#080C091F] max-w-xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 mb-4">
                <AlertCircle size={24} />
              </div>
              <h2 className="text-xl font-bold text-[#080C09]">
                Unable to load checkout session
              </h2>
              <p className="mt-2 text-xs md:text-sm text-rose-700 leading-relaxed">
                {loadError}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => refreshCheckout()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#080C09] px-5 py-2.5 text-xs font-semibold text-white hover:bg-black transition"
                >
                  Try again
                </button>
                <Link
                  to="/dashboard"
                  onClick={clearCheckoutResume}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E2E6E2] bg-white px-5 py-2.5 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
                >
                  Go to dashboard
                </Link>
              </div>
            </div>
          ) : session ? (
            /* 3. Two-Column Layout */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT COLUMN: Payment Authorisation / Currency Switcher / Receipt / Non-Paid */}
              <div className="lg:col-span-7 space-y-6">
                {activeView === 'RECEIPT' && successReceipt ? (
                  /* Mode C: Receipt */
                  <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F]">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045] mb-4">
                      <CheckCircle2 size={36} />
                    </div>
                    <h2 className="text-center text-xl md:text-2xl font-bold text-[#080C09]">
                      Payment Complete & Settled
                    </h2>
                    <p className="mt-1 text-center text-xs text-[#6E736E]">
                      Your payment to {successReceipt.merchant} has been verified and settled instantly.
                      {isSafeReturnUrl(successReceipt.successUrl)
                        ? ` Redirecting you back to ${successReceipt.merchant}...`
                        : ''}
                    </p>

                    <div className="my-6 divide-y divide-[#F0F2F0] rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 text-xs space-y-2.5">
                      <div className="flex justify-between py-1">
                        <span className="text-[#8A8F8A]">Order ID</span>
                        <span className="font-semibold text-[#080C09]">
                          {successReceipt.orderId}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#8A8F8A]">Description</span>
                        <span className="font-semibold text-[#080C09] text-right max-w-[60%]">
                          {successReceipt.description}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#8A8F8A]">Merchant</span>
                        <span className="font-semibold text-[#080C09]">
                          {successReceipt.merchant}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#8A8F8A]">Amount Paid</span>
                        <span className="font-bold text-[#080C09]">
                          {formatMinorAmount(
                            successReceipt.amountMinor,
                            successReceipt.currency,
                          )}{' '}
                          {successReceipt.currency}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-[#8A8F8A]">Payment Reference</span>
                        <span className="font-mono text-[11px] font-semibold text-[#080C09]">
                          {successReceipt.reference}
                        </span>
                      </div>
                      {successReceipt.remainingBalanceMinor !== null && (
                        <div className="flex justify-between py-1">
                          <span className="text-[#8A8F8A]">
                            Remaining Balance
                          </span>
                          <span className="font-semibold text-[#1CA045]">
                            {formatMinorAmount(
                              successReceipt.remainingBalanceMinor,
                              successReceipt.currency,
                            )}{' '}
                            {successReceipt.currency}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#E2E6E2] bg-white py-3 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
                      >
                        <Printer size={15} />
                        <span>Print receipt</span>
                      </button>
                      {isSafeReturnUrl(successReceipt.successUrl) ? (
                        <a
                          href={successReceipt.successUrl}
                          onClick={clearCheckoutResume}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#080C09] py-3 text-xs font-semibold text-white hover:bg-black transition"
                        >
                          <span>Return to {successReceipt.merchant}</span>
                          <ArrowRight size={15} />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            clearCheckoutResume()
                            navigate('/dashboard')
                          }}
                          className="flex-1 inline-flex items-center justify-center rounded-full bg-[#080C09] py-3 text-xs font-semibold text-white hover:bg-black transition"
                        >
                          Go to dashboard
                        </button>
                      )}
                    </div>
                  </div>
                ) : effectiveStatus && effectiveStatus !== 'pending' ? (
                  /* Non-Paid Terminal Status (expired | cancelled | refunded) */
                  <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F]">
                    <div
                      className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full mb-4 ${
                        effectiveStatus === 'expired'
                          ? 'bg-amber-50 text-amber-600'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {effectiveStatus === 'expired' ? (
                        <Clock size={32} />
                      ) : (
                        <XCircle size={32} />
                      )}
                    </div>

                    <h2 className="text-center text-xl md:text-2xl font-bold text-[#080C09]">
                      {effectiveStatus === 'expired'
                        ? 'Checkout session expired'
                        : effectiveStatus === 'refunded'
                          ? 'Payment refunded'
                          : 'Checkout cancelled'}
                    </h2>

                    <p className="mt-2 text-center text-xs md:text-sm text-[#6E736E] max-w-md mx-auto leading-relaxed">
                      {effectiveStatus === 'expired'
                        ? `This checkout session for ${merchantName} (Order #${session.merchant_order_id}) has expired. No funds were debited.`
                        : effectiveStatus === 'refunded'
                          ? `This payment for ${merchantName} (Order #${session.merchant_order_id}) has been refunded.`
                          : `This checkout session for ${merchantName} (Order #${session.merchant_order_id}) was cancelled. No funds were debited.`}
                    </p>

                    <div className="mt-6 flex flex-col sm:flex-row gap-3">
                      {isSafeReturnUrl(session.cancel_url) && (
                        <a
                          href={session.cancel_url}
                          onClick={clearCheckoutResume}
                          className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#080C09] py-3 text-xs font-semibold text-white hover:bg-black transition"
                        >
                          <span>Return to {merchantName}</span>
                          <ArrowRight size={15} />
                        </a>
                      )}
                      <Link
                        to="/dashboard"
                        onClick={clearCheckoutResume}
                        className="flex-1 inline-flex items-center justify-center rounded-full border border-[#E2E6E2] bg-white py-3 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
                      >
                        Go to dashboard
                      </Link>
                    </div>
                  </div>
                ) : activeView === 'CURRENCY_SELECTOR' ? (
                  /* Mode B: Currency Switcher matching Figma 68:3460 */
                  <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F]">
                    <div className="flex items-center justify-between border-b border-[#F0F2F0] pb-4">
                      <div>
                        <h3 className="text-base font-bold text-[#080C09]">
                          Select the wallet currency to pay from
                        </h3>
                        <p className="mt-1 text-xs text-[#6E736E] max-w-lg">
                          Pedxo Pay debits a single currency per payment using the locked checkout quote below.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveView('AUTHORIZE')}
                        className="rounded-full border border-[#E2E6E2] px-3 py-1 text-xs font-medium text-[#6E736E] hover:text-[#080C09]"
                      >
                        Close
                      </button>
                    </div>

                    <div className="mt-5 space-y-3">
                      {quotes.map((quote) => {
                        const meta = getCurrencyMeta(quote.currency)
                        const isSelected =
                          quote.currency.toUpperCase() ===
                          activeCurrencyCode.toUpperCase()
                        const walletAcc = wallets.find(
                          (w) =>
                            w.currency.toUpperCase() ===
                            quote.currency.toUpperCase(),
                        )
                        const cmp = compareBalanceAndQuote(walletAcc, quote)

                        return (
                          <button
                            type="button"
                            key={quote.currency}
                            disabled={cmp.isRestricted}
                            onClick={() => {
                              if (!cmp.isRestricted) {
                                setSelectedCurrencyCode(quote.currency)
                                setError(null)
                                setActiveView('AUTHORIZE')
                              }
                            }}
                            className={`w-full text-left rounded-2xl border p-4 transition ${
                              cmp.isRestricted
                                ? 'opacity-60 cursor-not-allowed bg-gray-50 border-gray-200'
                                : isSelected
                                  ? 'border-[#1CA045] bg-[#F7FCF8] shadow-sm ring-1 ring-[#1CA045] cursor-pointer'
                                  : 'border-[#E2E6E2] bg-white hover:border-[#1CA045]/50 hover:bg-[#FAFBF9] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <span className="text-2xl">{meta.flag}</span>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm text-[#080C09]">
                                      {meta.code}
                                    </span>
                                    {cmp.isRestricted ? (
                                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-rose-100 text-rose-700">
                                        {walletAcc?.restriction_reason ||
                                          'Wallet restricted'}
                                      </span>
                                    ) : meta.recommended ? (
                                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-[#E8F7ED] text-[#1CA045]">
                                        Recommended
                                      </span>
                                    ) : quote.rate !== 1 ? (
                                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-gray-100 text-gray-600">
                                        FX applies
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="text-xs text-[#6E736E] mt-0.5">
                                    {formatMinorAmount(
                                      cmp.balanceMinor,
                                      meta.code,
                                    )}{' '}
                                    available · {meta.name}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right">
                                <span className="font-bold text-sm text-[#080C09]">
                                  {formatMinorAmount(
                                    quote.amount_minor,
                                    meta.code,
                                  )}
                                </span>
                                <p
                                  className={`text-[11px] font-medium mt-0.5 ${
                                    cmp.isInsufficient
                                      ? 'text-rose-600'
                                      : 'text-[#1CA045]'
                                  }`}
                                >
                                  {cmp.isInsufficient
                                    ? `Short ${formatMinorAmount(cmp.shortfallMinor, meta.code)}`
                                    : `${formatMinorAmount(cmp.remainingMinor, meta.code)} left`}
                                </p>
                              </div>
                            </div>

                            {quote.rate !== 1 && !cmp.isRestricted && (
                              <div className="mt-2 text-[10px] text-[#8A8F8A] border-t border-[#F0F2F0] pt-2">
                                Locked rate: 1 USD = {quote.rate} {meta.code}
                              </div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  /* Mode A: Authorise Payment matching Figma 68:3260 / 68:4023 / 68:4222 */
                  <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F]">
                    <div className="border-b border-[#F0F2F0] pb-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#6E736E]">
                        Authorise payment
                      </p>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#080C09]">
                          {selectedQuote
                            ? formatMinorAmount(
                                selectedQuote.amount_minor,
                                activeCurrencyCode,
                              )
                            : formatMinorAmount(
                                session.usd_amount_minor,
                                'USD',
                              )}
                        </span>
                        <span className="text-sm font-semibold text-[#6E736E]">
                          {activeCurrencyCode}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#6E736E]">
                        to {merchantName} · Order #{session.merchant_order_id}
                      </p>

                      {/* Badges */}
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFBF9] border border-[#E2E6E2] px-3 py-1 text-xs font-medium text-[#080C09]">
                          <span>{selectedCurrencyMeta.flag}</span>
                          <span>{selectedCurrencyMeta.code} wallet</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F7ED] border border-[#B2E3C0] px-3 py-1 text-xs font-semibold text-[#1CA045]">
                          <Fingerprint size={13} />
                          <span>Biometrics available</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAFBF9] border border-[#E2E6E2] px-3 py-1 text-xs font-medium text-[#6E736E]">
                          <Clock size={13} />
                          <span>Expires in {formatCountdown(secondsRemaining)}</span>
                        </span>
                      </div>
                    </div>

                    {/* Gate 1: Unverified Email */}
                    {user && !user.email_verified && (
                      <div className="my-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                        <div className="flex items-start gap-3">
                          <Mail
                            size={18}
                            className="shrink-0 text-amber-600 mt-0.5"
                          />
                          <div>
                            <p className="font-bold">
                              Verify your email before paying
                            </p>
                            <p className="mt-0.5 text-amber-700 leading-relaxed">
                              Your Pedxo email ({user.email}) must be verified before you can authorize wallet payments.
                            </p>
                            <Link
                              to={withCheckoutNext(
                                '/otp-verify-email',
                                currentCheckoutDest,
                              )}
                              state={{
                                email: user.email,
                                next: currentCheckoutDest ?? undefined,
                              }}
                              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005F21] transition"
                            >
                              <span>Verify email to pay</span>
                              <ArrowRight size={14} />
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gate 2: No Transaction PIN Set */}
                    {user && user.email_verified && !user.has_pin && (
                      <div className="my-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-3">
                        <div className="flex items-start gap-3">
                          <Lock
                            size={18}
                            className="shrink-0 text-amber-600 mt-0.5"
                          />
                          <div>
                            <p className="font-bold">
                              Create a 6-digit transaction PIN to pay
                            </p>
                            <p className="mt-0.5 text-amber-700 leading-relaxed">
                              Your account does not have a transaction PIN yet. Set one right here or open the PIN setup flow to continue checkout.
                            </p>
                          </div>
                        </div>

                        {pinSetupError && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 font-medium">
                            {pinSetupError}
                          </div>
                        )}

                        <form
                          onSubmit={handleInlineCreatePin}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                        >
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="New 6-digit PIN"
                            value={newPin}
                            onChange={(e) =>
                              setNewPin(e.target.value.replace(/\D/g, ''))
                            }
                            className="rounded-xl border border-[#E2E6E2] bg-white px-3.5 py-2.5 text-xs font-semibold tracking-widest text-[#080C09] outline-none focus:border-[#1CA045]"
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="Confirm 6-digit PIN"
                            value={confirmNewPin}
                            onChange={(e) =>
                              setConfirmNewPin(e.target.value.replace(/\D/g, ''))
                            }
                            className="rounded-xl border border-[#E2E6E2] bg-white px-3.5 py-2.5 text-xs font-semibold tracking-widest text-[#080C09] outline-none focus:border-[#1CA045]"
                          />
                          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                            <button
                              type="submit"
                              disabled={settingPin}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005F21] transition disabled:opacity-60"
                            >
                              {settingPin
                                ? 'Saving PIN...'
                                : 'Save 6-digit PIN'}
                            </button>
                            <Link
                              to={withCheckoutNext(
                                '/create-transaction-pin',
                                currentCheckoutDest,
                              )}
                              state={{
                                next: currentCheckoutDest ?? undefined,
                              }}
                              className="text-xs font-semibold text-amber-900 underline hover:text-black"
                            >
                              Set up PIN on dedicated page
                            </Link>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Gate 3: Restricted Account or Wallet Callout */}
                    {isRestricted && (
                      <div className="my-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
                        <div className="flex items-start gap-3">
                          <ShieldAlert
                            size={18}
                            className="shrink-0 text-rose-600 mt-0.5"
                          />
                          <div>
                            <p className="font-bold">
                              {isAccountRestricted
                                ? 'Account Restricted'
                                : `${activeCurrencyCode} Wallet Restricted`}
                            </p>
                            <p className="mt-0.5 text-rose-700 leading-relaxed">
                              {isAccountRestricted
                                ? user?.restriction_reason ||
                                  'Your Pedxo account is currently restricted and cannot authorize payments.'
                                : activeAccount?.restriction_reason ||
                                  'This wallet is currently restricted and cannot be used for payments.'}
                            </p>
                            {!isAccountRestricted &&
                              isWalletRestricted &&
                              quotes.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveView('CURRENCY_SELECTOR')
                                  }
                                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#080C09] px-4 py-2 text-xs font-semibold text-white hover:bg-black transition"
                                >
                                  Choose another wallet
                                </button>
                              )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gate 3b: Empty or Invalid Payment Quotes */}
                    {!isRestricted && !hasValidQuote && (
                      <div className="my-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                        <div className="flex items-start gap-3">
                          <AlertCircle
                            size={18}
                            className="shrink-0 text-amber-600 mt-0.5"
                          />
                          <div>
                            <p className="font-bold">
                              Payment currencies unavailable
                            </p>
                            <p className="mt-0.5 text-amber-700 leading-relaxed">
                              This checkout session does not currently have an active payment quote. Refresh the session or cancel to return to {merchantName}.
                            </p>
                            <button
                              type="button"
                              onClick={() => refreshCheckout()}
                              className="mt-3 inline-flex items-center rounded-full bg-[#080C09] px-4 py-2 text-xs font-semibold text-white hover:bg-black transition"
                            >
                              Refresh session
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gate 4: Insufficient Funds Callout */}
                    {!isRestricted && isInsufficient && (
                      <div className="my-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                        <div className="flex items-start gap-3">
                          <AlertCircle
                            size={18}
                            className="shrink-0 text-amber-600 mt-0.5"
                          />
                          <div>
                            <p className="font-bold">
                              Insufficient {activeCurrencyCode} Balance
                            </p>
                            <p className="mt-0.5 text-amber-700 leading-relaxed">
                              You need{' '}
                              {formatMinorAmount(
                                balanceStatus.shortfallMinor,
                                activeCurrencyCode,
                              )}{' '}
                              more to complete this payment.
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setShowDepositModal(true)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005F21] transition"
                              >
                                <Wallet size={14} />
                                <span>
                                  Fund {activeCurrencyCode} wallet now
                                </span>
                              </button>
                              {quotes.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveView('CURRENCY_SELECTOR')
                                  }
                                  className="inline-flex items-center rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/50 transition"
                                >
                                  Choose another wallet
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Genuine Error Banner */}
                    {error && (
                      <div className="my-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                        <div className="flex items-start gap-2.5">
                          <AlertCircle
                            size={17}
                            className="shrink-0 text-rose-600 mt-0.5"
                          />
                          <p className="font-bold">{error}</p>
                        </div>
                      </div>
                    )}

                    {/* 4 to 6-Digit PIN Entry */}
                    {user?.email_verified &&
                      user?.has_pin &&
                      hasValidQuote &&
                      !isRestricted &&
                      !isInsufficient && (
                        <div className="my-6 space-y-3">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-[#080C09] flex items-center gap-1.5">
                              <Lock size={13} />
                              <span>Enter 4 to 6-digit transaction PIN</span>
                            </label>
                            <span className="text-[11px] text-[#8A8F8A]">
                              Secured with end-to-end encryption
                            </span>
                          </div>

                          <div className="flex justify-between gap-2 max-w-sm">
                            {pinDigits.map((digit, i) => (
                              <input
                                key={i}
                                ref={(el) => {
                                  pinInputRefs.current[i] = el
                                }}
                                type="password"
                                inputMode="numeric"
                                maxLength={1}
                                aria-label={`Transaction PIN digit ${i + 1}`}
                                value={digit}
                                onChange={(e) =>
                                  handlePinChange(i, e.target.value)
                                }
                                onKeyDown={(e) => handlePinKeyDown(i, e)}
                                className="h-12 w-12 rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] text-center text-lg font-bold text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white focus:ring-2 focus:ring-[#1CA045]/20"
                              />
                            ))}
                          </div>
                          <p className="text-[11px] text-[#8A8F8A]">
                            Supports 6-digit PINs and legacy 4–5 digit PINs.
                          </p>
                        </div>
                      )}

                    {/* Actions */}
                    <div className="space-y-3 pt-2">
                      <button
                        type="button"
                        disabled={!canPay}
                        onClick={handleAuthorizePayment}
                        className={`flex w-full items-center justify-center gap-2 rounded-full py-4 text-sm font-semibold text-white transition ${
                          !canPay
                            ? 'bg-gray-300 cursor-not-allowed'
                            : 'bg-[#080C09] hover:bg-black active:scale-[0.99] shadow-md'
                        }`}
                      >
                        {loading ? (
                          'Authorising payment...'
                        ) : (
                          <>
                            <span>
                              Pay{' '}
                              {selectedQuote
                                ? formatMinorAmount(
                                    selectedQuote.amount_minor,
                                    activeCurrencyCode,
                                  )
                                : formatMinorAmount(
                                    session.usd_amount_minor,
                                    'USD',
                                  )}
                            </span>
                            <ArrowRight size={16} />
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between text-xs pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setShowForgotPinHelp((prev) => !prev)
                          }
                          className="font-medium text-[#6E736E] hover:text-[#080C09] transition"
                        >
                          Forgot PIN?
                        </button>
                        <button
                          type="button"
                          disabled={cancelling || loading}
                          onClick={handleCancelPayment}
                          className="font-medium text-[#8A8F8A] hover:text-[#080C09] transition disabled:opacity-50"
                        >
                          {cancelling ? 'Cancelling...' : 'Cancel payment'}
                        </button>
                      </div>

                      {showForgotPinHelp && (
                        <div className="mt-3 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 text-xs text-[#6E736E] space-y-2.5">
                          <p className="font-bold text-[#080C09]">
                            Update or recover your transaction PIN
                          </p>
                          <p className="leading-relaxed">
                            Your transaction PIN is separate from your Pedxo login password. If you know your current PIN, you can update it in Security Settings. If you have forgotten your current PIN, contact Pedxo support for identity verification.
                          </p>
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Link
                              to="/dashboard/settings?tab=security"
                              onClick={clearCheckoutResume}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#080C09] px-4 py-2 text-xs font-semibold text-white hover:bg-black transition"
                            >
                              <span>Open Security Settings</span>
                              <ArrowRight size={13} />
                            </Link>
                            <button
                              type="button"
                              onClick={() => setShowForgotPinHelp(false)}
                              className="text-xs font-medium text-[#6E736E] hover:text-[#080C09]"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Order Breakdown + Security Notice */}
              <div className="lg:col-span-5 space-y-6">
                {/* Order Summary & Amount Due Card */}
                <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F]">
                  <div className="flex items-center justify-between border-b border-[#F0F2F0] pb-4">
                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-wider text-[#6E736E]">
                        Amount due
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-[#080C09]">
                        {merchantName}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#FAFBF9] border border-[#E2E6E2] px-2.5 py-0.5 text-xs font-semibold text-[#080C09]">
                      {activeCurrencyCode}
                    </span>
                  </div>

                  <div className="my-5 divide-y divide-[#F0F2F0] text-xs space-y-3">
                    <div className="flex justify-between gap-4 pt-1">
                      <span className="text-[#6E736E]">Order</span>
                      <span className="font-semibold text-[#080C09] text-right">
                        #{session.merchant_order_id}
                      </span>
                    </div>

                    <div className="flex justify-between gap-4 pt-3">
                      <span className="text-[#6E736E]">Description</span>
                      <span className="font-semibold text-[#080C09] text-right max-w-[65%]">
                        {session.description}
                      </span>
                    </div>

                    {Array.isArray(session.items) && session.items.length > 0 && (
                      <div className="pt-3 space-y-1.5">
                        <p className="text-[#6E736E] font-medium">Items</p>
                        {session.items.map((item, idx) => (
                          <div
                            key={`${item.name}-${idx}`}
                            className="flex justify-between text-[#080C09]"
                          >
                            <span>
                              {item.quantity} × {item.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-between pt-3">
                      <span className="text-[#6E736E]">Base USD amount</span>
                      <span className="font-semibold text-[#080C09]">
                        {formatMinorAmount(session.usd_amount_minor, 'USD')}
                      </span>
                    </div>

                    {selectedQuote && selectedQuote.rate !== 1 && (
                      <div className="flex justify-between pt-3">
                        <span className="text-[#6E736E]">Locked FX rate</span>
                        <span className="font-semibold text-[#1CA045]">
                          1 USD = {selectedQuote.rate} {selectedQuote.currency}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between pt-3 text-sm font-bold text-[#080C09]">
                      <span>Total due</span>
                      <span>
                        {selectedQuote
                          ? formatMinorAmount(
                              selectedQuote.amount_minor,
                              activeCurrencyCode,
                            )
                          : formatMinorAmount(session.usd_amount_minor, 'USD')}
                      </span>
                    </div>
                  </div>

                  {/* Pedxo Wallet Selector Box */}
                  <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                    <p className="text-[11px] font-semibold text-[#8A8F8A] uppercase tracking-wider">
                      Pedxo Wallet
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">
                          {selectedCurrencyMeta.flag}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-[#080C09]">
                            {selectedCurrencyMeta.code} ·{' '}
                            {formatMinorAmount(
                              balanceStatus.balanceMinor,
                              selectedCurrencyMeta.code,
                            )}{' '}
                            available
                          </p>
                          <p className="text-[10px] text-[#6E736E]">
                            {selectedCurrencyMeta.name}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={
                          quotes.length === 0 || effectiveStatus !== 'pending'
                        }
                        onClick={() => setActiveView('CURRENCY_SELECTOR')}
                        className="rounded-full border border-[#E2E6E2] bg-white px-3 py-1 text-xs font-semibold text-[#1CA045] hover:bg-[#E8F7ED] transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Change
                      </button>
                    </div>
                  </div>
                </div>

                {/* How this payment is secured Card (Figma 5 bullets) */}
                <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 shadow-[0px_8px_24px_-8px_#080C091F]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#080C09] flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#1CA045]" />
                    <span>How this payment is secured</span>
                  </h4>

                  <ul className="mt-4 space-y-3 text-xs text-[#6E736E] leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#1CA045] shrink-0" />
                      <span>
                        Balance is checked and reserved before authorisation.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#1CA045] shrink-0" />
                      <span>
                        Every debit needs your 4 to 6-digit transaction PIN or biometrics.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#1CA045] shrink-0" />
                      <span>
                        Duplicate invoice payments are blocked automatically.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#1CA045] shrink-0" />
                      <span>
                        {merchantName} is notified the instant funds clear, so fulfilment starts immediately.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#1CA045] shrink-0" />
                      <span>
                        A receipt is generated for every completed payment.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {/* 4. Global Footer */}
      <footer className="border-t border-[#E1E4DE] bg-white px-4 md:px-8 py-5 text-center text-xs text-[#8A8F8A]">
        © 2026 Pedxo Technologies Limited. All rights reserved. Pedxo Pay is licensed and regulated.
      </footer>

      {/* Deposit & Withdraw Modals */}
      <DepositModal
        isOpen={showDepositModal}
        onClose={() => {
          setShowDepositModal(false)
          refreshCheckout({ silent: true })
        }}
      />
      <WithdrawModal
        isOpen={showWithdrawModal}
        onClose={() => {
          setShowWithdrawModal(false)
          refreshCheckout({ silent: true })
        }}
      />
    </div>
  )
}
