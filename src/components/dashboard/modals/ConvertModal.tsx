import { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
  AlertCircle,
  Lock,
  Clock,
  RefreshCw,
  X,
} from 'lucide-react'
import { api, type ApiAccount, type FxQuoteResponse, type FxRatesResponse } from '../../../services/api'
import { useDashboardStore } from '../../../store/dashboard.store'

interface ConvertModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  initialFromCurrency?: string
  initialToCurrency?: string
  initialAmount?: string
}

const FX_WALLETS = [
  { code: 'USD', name: 'US Dollar', symbol: '$', flag: '🇺🇸' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', flag: '🇳🇬' },
  { code: 'GBP', name: 'British Pound', symbol: '£', flag: '🇬🇧' },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺' },
  { code: 'USDT', name: 'Tether (USDT)', symbol: '₮', flag: '🪙' },
  { code: 'USDC', name: 'USD Coin (USDC)', symbol: '◎', flag: '🪙' },
] as const

type FxCode = (typeof FX_WALLETS)[number]['code']

function isFxCode(val?: string): val is FxCode {
  return (
    val === 'USD' ||
    val === 'NGN' ||
    val === 'GBP' ||
    val === 'EUR' ||
    val === 'USDT' ||
    val === 'USDC'
  )
}

export default function ConvertModal({
  isOpen,
  onClose,
  onSuccess,
  initialFromCurrency,
  initialToCurrency,
  initialAmount,
}: ConvertModalProps) {
  const selectedDashboardCurrency = useDashboardStore((state) => state.selectedCurrency)
  const fetchDashboardData = useDashboardStore((state) => state.fetchDashboardData)

  const [fromCurrency, setFromCurrency] = useState<FxCode>('USD')
  const [toCurrency, setToCurrency] = useState<FxCode>('NGN')
  const [amount, setAmount] = useState('')
  const [step, setStep] = useState<'FORM' | 'PIN' | 'SUCCESS'>('FORM')

  const [wallets, setWallets] = useState<ApiAccount[]>([])
  const [ratesData, setRatesData] = useState<FxRatesResponse | null>(null)
  const [quote, setQuote] = useState<FxQuoteResponse | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(300)

  const [pinDigits, setPinDigits] = useState(['', '', '', '', '', ''])
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<any | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const nextFrom: FxCode = isFxCode(initialFromCurrency)
      ? initialFromCurrency
      : isFxCode(selectedDashboardCurrency)
      ? selectedDashboardCurrency
      : 'USD'
    const nextTo: FxCode =
      isFxCode(initialToCurrency) && initialToCurrency !== nextFrom
        ? initialToCurrency
        : nextFrom === 'NGN'
        ? 'USD'
        : 'NGN'

    setFromCurrency(nextFrom)
    setToCurrency(nextTo)
    setAmount(initialAmount || '')
    setStep('FORM')
    setQuote(null)
    setPinDigits(['', '', '', '', '', ''])
    setError(null)

    api.getBalances()
      .then((data) => {
        if (Array.isArray(data)) setWallets(data)
      })
      .catch(() => {})
    api.getFxRates()
      .then((res) => setRatesData(res))
      .catch(() => {})
  }, [isOpen, initialFromCurrency, initialToCurrency, initialAmount, selectedDashboardCurrency])

  useEffect(() => {
    if (!isOpen || step !== 'PIN' || !quote) return
    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(quote.expires_at).getTime() - Date.now()) / 1000),
      )
      setSecondsLeft(remaining)
    }
    updateTimer()
    const timer = setInterval(updateTimer, 1000)
    return () => clearInterval(timer)
  }, [isOpen, step, quote])

  if (!isOpen) return null

  const fromWalletMeta = FX_WALLETS.find((w) => w.code === fromCurrency) || FX_WALLETS[0]
  const toWalletMeta = FX_WALLETS.find((w) => w.code === toCurrency) || FX_WALLETS[1]
  const fromAccount = wallets.find((w) => w.currency.toUpperCase() === fromCurrency)
  const availableBalance =
    fromAccount?.withdrawable_balance !== undefined
      ? Number(fromAccount.withdrawable_balance)
      : Number(fromAccount?.balance || 0)

  const liveRate = ratesData?.conversion_rates?.[fromCurrency]?.[toCurrency] ?? null
  const numAmount = parseFloat(amount)
  const estimatedReceive =
    liveRate && !isNaN(numAmount) && numAmount > 0 ? numAmount * liveRate : 0

  const handleSwapCurrencies = () => {
    const prevFrom = fromCurrency
    setFromCurrency(toCurrency)
    setToCurrency(prevFrom)
    setError(null)
  }

  const handleFromCurrencyChange = (nextFrom: FxCode) => {
    setFromCurrency(nextFrom)
    if (nextFrom === toCurrency) {
      setToCurrency(nextFrom === 'NGN' ? 'USD' : 'NGN')
    }
    setError(null)
  }

  const handleToCurrencyChange = (nextTo: FxCode) => {
    setToCurrency(nextTo)
    if (nextTo === fromCurrency) {
      setFromCurrency(nextTo === 'NGN' ? 'USD' : 'NGN')
    }
    setError(null)
  }

  const handleLockQuote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setError(null)
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid amount to convert.')
      return
    }
    if (numAmount > availableBalance) {
      setError(
        `Insufficient ${fromCurrency} balance. Available: ${fromWalletMeta.symbol}${availableBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      )
      return
    }
    setLoading(true)
    try {
      const q = await api.createFxQuote({
        from_currency: fromCurrency,
        to_currency: toCurrency,
        amount: numAmount,
      })
      setQuote(q)
      setSecondsLeft(q.valid_for_seconds || 300)
      setStep('PIN')
    } catch (err: any) {
      setError(err?.message || 'Could not lock conversion rate. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handlePinChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return
    const next = [...pinDigits]
    next[index] = val.slice(-1)
    setPinDigits(next)
    setError(null)
    if (val && index < 5) {
      pinInputRefs.current[index + 1]?.focus()
    }
  }

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus()
    }
  }

  const handleConfirmConversion = async () => {
    if (!quote) return
    if (secondsLeft <= 0) {
      setError('This 5-minute rate has expired. Please refresh to lock a new rate.')
      return
    }
    const pin = pinDigits.join('')
    if (pin.length < 4) {
      setError('Please enter your transaction PIN.')
      return
    }
    setError(null)
    setLoading(true)
    try {
      const res = await api.executeFxConversion({
        quote_id: quote.quote_id,
        pin,
      })
      setReceipt(res)
      setStep('SUCCESS')
      fetchDashboardData()
      onSuccess?.()
    } catch (err: any) {
      setError(err?.message || 'Conversion failed. Please check your PIN and balance.')
    } finally {
      setLoading(false)
    }
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m}:${s < 10 ? '0' : ''}${s}`
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-lg rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-1.5 text-[#8A8F8A] hover:bg-[#F0F2F0] hover:text-[#080C09] transition"
        >
          <X size={18} />
        </button>

        {step === 'SUCCESS' && receipt ? (
          <div className="text-center">
            <p className="text-base font-bold text-[#1CA045] mb-3">
              Conversion Successful
            </p>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045] mb-4">
              <CheckCircle2 size={36} />
            </div>
            <h3 className="text-xl font-bold text-[#080C09]">
              +{Number(receipt.to_amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
              {receipt.to_currency}
            </h3>
            <p className="mt-1 text-xs text-[#6E736E]">
              Converted from {Number(receipt.from_amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
              {receipt.from_currency}
            </p>

            <div className="my-6 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 text-xs text-left divide-y divide-[#F0F2F0] space-y-2">
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Reference</span>
                <span className="font-mono font-semibold text-[#080C09]">{receipt.reference}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Rate Applied</span>
                <span className="font-semibold text-[#080C09]">
                  1 {receipt.from_currency} = {Number(receipt.rate).toFixed(4)} {receipt.to_currency}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">New {receipt.from_currency} Balance</span>
                <span className="font-semibold text-[#080C09]">
                  {Number(receipt.new_from_balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                  {receipt.from_currency}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">New {receipt.to_currency} Balance</span>
                <span className="font-semibold text-[#1CA045]">
                  {Number(receipt.new_to_balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                  {receipt.to_currency}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full bg-[#080C09] py-3 text-xs font-semibold text-white hover:bg-black transition"
            >
              Done
            </button>
          </div>
        ) : step === 'PIN' && quote ? (
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-bold text-[#080C09]">Confirm Conversion</h3>
              <p className="mt-1 text-xs text-[#6E736E]">
                Your exchange rate is locked for 5 minutes while you authorize.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6E736E]">You send</span>
                <span className="font-bold text-[#080C09]">
                  {quote.from_amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                  {quote.from_currency}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6E736E]">You receive</span>
                <span className="text-sm font-extrabold text-[#1CA045]">
                  {quote.to_amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                  {quote.to_currency}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#E2E6E2] pt-2">
                <span className="text-[#6E736E]">Locked Rate</span>
                <span className="font-mono font-semibold text-[#080C09]">
                  1 {quote.from_currency} = {quote.rate} {quote.to_currency}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[#6E736E]">
                  <Clock size={12} />
                  <span>Rate lock timer</span>
                </span>
                <span
                  className={`font-mono font-bold ${
                    secondsLeft <= 30 ? 'text-rose-600' : 'text-[#1CA045]'
                  }`}
                >
                  {secondsLeft > 0 ? formatTimer(secondsLeft) : 'Expired'}
                </span>
              </div>
            </div>

            {secondsLeft <= 0 && (
              <button
                type="button"
                onClick={() => handleLockQuote()}
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1CA045] bg-[#E8F7ED] py-2.5 text-xs font-semibold text-[#1CA045] hover:bg-[#1CA045] hover:text-white transition"
              >
                <RefreshCw size={13} />
                <span>Refresh 5-Minute Rate</span>
              </button>
            )}

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#080C09] mb-2">
                <Lock size={13} className="text-[#1CA045]" />
                <span>Enter Transaction PIN</span>
              </label>
              <div className="grid grid-cols-6 gap-2">
                {pinDigits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      pinInputRefs.current[i] = el
                    }}
                    type="password"
                    inputMode="numeric"
                    maxLength={1}
                    value={d}
                    onChange={(e) => handlePinChange(i, e.target.value)}
                    onKeyDown={(e) => handlePinKeyDown(i, e)}
                    className="h-12 rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] text-center text-lg font-bold text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                  />
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep('FORM')
                  setError(null)
                }}
                className="flex-1 rounded-full border border-[#E2E6E2] py-3 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3]"
              >
                Back
              </button>
              <button
                type="button"
                disabled={loading || secondsLeft <= 0}
                onClick={handleConfirmConversion}
                className="flex-1 rounded-full bg-[#1CA045] py-3 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50 transition"
              >
                {loading ? 'Converting...' : 'Confirm Conversion'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLockQuote} className="space-y-5">
            <div>
              <h3 className="text-lg font-bold text-[#080C09]">Convert Currency</h3>
              <p className="mt-1 text-xs text-[#6E736E]">
                Swap between USD, NGN, GBP, EUR, USDT, and USDC instantly at live international rates.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#6E736E]">From</span>
                  <span className="text-[#6E736E]">
                    Available:{' '}
                    <strong className="text-[#080C09]">
                      {fromWalletMeta.symbol}
                      {availableBalance.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={fromCurrency}
                    onChange={(e) => handleFromCurrencyChange(e.target.value as FxCode)}
                    className="rounded-xl border border-[#E2E6E2] bg-white px-3 py-2.5 text-xs font-bold text-[#080C09] outline-none"
                  >
                    {FX_WALLETS.map((w) => (
                      <option key={w.code} value={w.code}>
                        {w.flag} {w.code}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value)
                      setError(null)
                    }}
                    className="flex-1 rounded-xl border border-[#E2E6E2] bg-white px-4 py-2.5 text-right text-base font-bold text-[#080C09] outline-none focus:border-[#1CA045]"
                  />
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-1">
                  {[0.25, 0.5, 1].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setAmount((availableBalance * pct).toFixed(2))}
                      className="rounded-full border border-[#E2E6E2] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#6E736E] hover:border-[#1CA045] hover:text-[#1CA045]"
                    >
                      {pct === 1 ? 'MAX' : `${pct * 100}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-center -my-1.5 relative z-10">
                <button
                  type="button"
                  onClick={handleSwapCurrencies}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E6E2] bg-white text-[#080C09] shadow-sm hover:border-[#1CA045] hover:text-[#1CA045] transition"
                  title="Swap currencies"
                >
                  <ArrowLeftRight size={15} />
                </button>
              </div>

              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#6E736E]">To</span>
                  {liveRate && (
                    <span className="text-[11px] font-mono text-[#6E736E]">
                      1 {fromCurrency} ≈ {liveRate.toFixed(4)} {toCurrency}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={toCurrency}
                    onChange={(e) => handleToCurrencyChange(e.target.value as FxCode)}
                    className="rounded-xl border border-[#E2E6E2] bg-white px-3 py-2.5 text-xs font-bold text-[#080C09] outline-none"
                  >
                    {FX_WALLETS.map((w) => (
                      <option key={w.code} value={w.code}>
                        {w.flag} {w.code}
                      </option>
                    ))}
                  </select>
                  <div className="flex-1 rounded-xl border border-[#E2E6E2] bg-white px-4 py-2.5 text-right text-base font-bold text-[#1CA045]">
                    {toWalletMeta.symbol}
                    {estimatedReceive.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1CA045] py-3 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50 transition"
            >
              <span>{loading ? 'Locking Rate...' : 'Lock 5-Min Rate & Continue'}</span>
              <ArrowRight size={14} />
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
