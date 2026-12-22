import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, RefreshCw } from 'lucide-react'
import { api, type FxRatesResponse } from '../../services/api'
import { useDashboardStore } from '../../store/dashboard.store'
import ConvertModal from './modals/ConvertModal'

const FX_OPTIONS = [
  { code: 'USD', label: 'USD', symbol: '$' },
  { code: 'NGN', label: 'NGN', symbol: '₦' },
  { code: 'GBP', label: 'GBP', symbol: '£' },
  { code: 'EUR', label: 'EUR', symbol: '€' },
  { code: 'USDT', label: 'USDT', symbol: '₮' },
  { code: 'USDC', label: 'USDC', symbol: '◎' },
] as const

type FxCode = (typeof FX_OPTIONS)[number]['code']

const FALLBACK_USD_RATES: Record<FxCode, number> = {
  USD: 1,
  NGN: 1500,
  GBP: 0.79,
  EUR: 0.92,
  USDT: 1,
  USDC: 1,
}

function isFxCode(val: string): val is FxCode {
  return (
    val === 'USD' ||
    val === 'NGN' ||
    val === 'GBP' ||
    val === 'EUR' ||
    val === 'USDT' ||
    val === 'USDC'
  )
}

function formatFxInputAmount(val: number, cur: FxCode): string {
  if (!Number.isFinite(val) || val <= 0) return cur === 'NGN' ? '10000' : '100'
  if (cur === 'NGN') return String(Math.round(val))
  return Number(val.toFixed(2)).toString()
}

function formatFxInputAmount(val: number, cur: FxCode): string {
  if (!Number.isFinite(val) || val <= 0) return cur === 'NGN' ? '10000' : '100'
  if (cur === 'NGN') return String(Math.round(val))
  return Number(val.toFixed(2)).toString()
}

export default function FxConverterCard() {
  const selectedCurrency = useDashboardStore((state) => state.selectedCurrency)
  const balances = useDashboardStore((state) => state.balances)

  const targetFrom: FxCode = isFxCode(selectedCurrency) ? selectedCurrency : 'USD'

  const [fromCurrency, setFromCurrency] = useState<FxCode>(targetFrom)
  const [toCurrency, setToCurrency] = useState<FxCode>(
    targetFrom === 'NGN' ? 'USD' : 'NGN',
  )
  const [amount, setAmount] = useState<string>(() => {
    const initialBal = balances.find((b) => b.currency === targetFrom)?.balance ?? 0
    return formatFxInputAmount(initialBal, targetFrom)
  })
  const [rates, setRates] = useState<FxRatesResponse | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const prevFromRef = useRef<FxCode>(targetFrom)
  const userEditedRef = useRef(false)
  const lastSelectedCurrencyRef = useRef<string>(selectedCurrency)

  // Keep FX converter source currency, symbol, and amount synced when user changes default currency
  useEffect(() => {
    if (lastSelectedCurrencyRef.current === selectedCurrency) return
    lastSelectedCurrencyRef.current = selectedCurrency
    userEditedRef.current = false
    setFromCurrency(targetFrom)
    if (toCurrency === targetFrom) {
      setToCurrency(targetFrom === 'NGN' ? 'USD' : 'NGN')
    }

    const walletBal = balances.find((b) => b.currency === targetFrom)?.balance ?? 0
    if (walletBal > 0) {
      setAmount(formatFxInputAmount(walletBal, targetFrom))
    } else {
      const usdRates = rates?.usd_rates ?? FALLBACK_USD_RATES
      const prevFrom = prevFromRef.current
      const parsedPrev = parseFloat(amount)
      const baseAmt = Number.isFinite(parsedPrev) && parsedPrev > 0 ? parsedPrev : 100
      const convertedAmount =
        (baseAmt / (usdRates[prevFrom] || 1)) * (usdRates[targetFrom] || 1)
      setAmount(formatFxInputAmount(convertedAmount, targetFrom))
    }

    prevFromRef.current = targetFrom
  }, [selectedCurrency, targetFrom, balances, rates, toCurrency, amount])

  // Update amount when balances hydrate after mount unless user has manually edited it
  useEffect(() => {
    if (userEditedRef.current) return
    const walletBal = balances.find((b) => b.currency === targetFrom)?.balance ?? 0
    if (walletBal > 0) {
      setAmount(formatFxInputAmount(walletBal, targetFrom))
    }
  }, [balances, targetFrom])

  const loadRates = async () => {
    setRefreshing(true)
    try {
      const res = await api.getFxRates()
      setRates(res)
    } catch {
      // Ignore transient errors
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadRates()
  }, [])

  const rate = rates?.conversion_rates?.[fromCurrency]?.[toCurrency] ?? null
  const numAmount = parseFloat(amount)
  const converted = rate && !isNaN(numAmount) && numAmount > 0 ? numAmount * rate : 0
  const fromMeta = FX_OPTIONS.find((o) => o.code === fromCurrency) || FX_OPTIONS[0]
  const toMeta = FX_OPTIONS.find((o) => o.code === toCurrency) || FX_OPTIONS[1]
  const fromAvailable = balances.find((b) => b.currency === fromCurrency)?.balance ?? 0

  return (
    <>
      <section className="mt-6 rounded-[28px] border border-[#E2E5E2] bg-white p-6 shadow-[0px_8px_24px_-8px_#080C091F]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.025em] text-[#080C09]">
              Currency Converter
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6E736E]">
              Convert between USD, NGN, GBP, EUR, USDT &amp; USDC with a 5-minute locked rate.
            </p>
          </div>
          <button
            type="button"
            onClick={loadRates}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6E2] px-3 py-1.5 text-[11px] font-semibold text-[#080C09] hover:bg-[#FAFBF9] disabled:opacity-50"
          >
            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
            <span>Live Rates</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#6E736E]">
              <span>
                Available:{' '}
                <strong className="text-[#080C09]">
                  {fromMeta.symbol}
                  {fromAvailable.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </span>
              {fromAvailable > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    userEditedRef.current = false
                    setAmount(formatFxInputAmount(fromAvailable, fromCurrency))
                  }}
                  className="rounded-full border border-[#E2E6E2] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1CA045] hover:border-[#1CA045]"
                >
                  MAX
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={fromCurrency}
                onChange={(e) => {
                  const next = e.target.value as FxCode
                  setFromCurrency(next)
                  prevFromRef.current = next
                  if (next === toCurrency) setToCurrency(next === 'NGN' ? 'USD' : 'NGN')
                }}
                className="rounded-lg border border-[#E2E6E2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#080C09] outline-none"
              >
                {FX_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.code}
                  </option>
                ))}
              </select>
              <div className="flex flex-1 items-center justify-end gap-1">
                <span className="text-sm font-bold text-[#6E736E]">{fromMeta.symbol}</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => {
                    userEditedRef.current = true
                    setAmount(e.target.value)
                  }}
                  className="w-full bg-transparent text-right text-base font-bold text-[#080C09] outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const prev = fromCurrency
              setFromCurrency(toCurrency)
              setToCurrency(prev)
            }}
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E6E2] bg-white text-[#080C09] hover:border-[#1CA045] hover:text-[#1CA045] transition"
            title="Swap currencies"
          >
            <ArrowLeftRight size={14} />
          </button>

          <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-3">
            <div className="flex items-center justify-between gap-2">
              <select
                value={toCurrency}
                onChange={(e) => {
                  const next = e.target.value as FxCode
                  setToCurrency(next)
                  if (next === fromCurrency) setFromCurrency(next === 'NGN' ? 'USD' : 'NGN')
                }}
                className="rounded-lg border border-[#E2E6E2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#080C09] outline-none"
              >
                {FX_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.code}
                  </option>
                ))}
              </select>
              <span className="text-right text-base font-bold text-[#1CA045] truncate">
                {toMeta.symbol}
                {converted.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] font-mono text-[#6E736E]">
            {rate
              ? `1 ${fromCurrency} = ${rate.toFixed(4)} ${toCurrency}`
              : 'Loading international rate...'}
          </span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="rounded-full bg-[#1CA045] px-5 py-2 text-xs font-semibold text-white hover:bg-[#005F21] transition"
          >
            Convert Now
          </button>
        </div>
      </section>

      <ConvertModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialFromCurrency={fromCurrency}
        initialToCurrency={toCurrency}
        initialAmount={amount}
      />
    </>
  )
}
