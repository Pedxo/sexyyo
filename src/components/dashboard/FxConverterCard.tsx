import { useEffect, useState } from 'react'
import { ArrowLeftRight, RefreshCw } from 'lucide-react'
import { api, type FxRatesResponse } from '../../services/api'
import { useDashboardStore } from '../../store/dashboard.store'
import ConvertModal from './modals/ConvertModal'

const FX_OPTIONS = [
  { code: 'USD', label: 'USD', symbol: '$' },
  { code: 'NGN', label: 'NGN', symbol: '₦' },
  { code: 'GBP', label: 'GBP', symbol: '£' },
  { code: 'EUR', label: 'EUR', symbol: '€' },
] as const

type FxCode = (typeof FX_OPTIONS)[number]['code']

function isFxCode(val: string): val is FxCode {
  return val === 'USD' || val === 'NGN' || val === 'GBP' || val === 'EUR'
}

export default function FxConverterCard() {
  const selectedCurrency = useDashboardStore((state) => state.selectedCurrency)
  const balances = useDashboardStore((state) => state.balances)

  const [fromCurrency, setFromCurrency] = useState<FxCode>(
    isFxCode(selectedCurrency) ? selectedCurrency : 'USD',
  )
  const [toCurrency, setToCurrency] = useState<FxCode>(
    selectedCurrency === 'NGN' ? 'USD' : 'NGN',
  )
  const [amount, setAmount] = useState<string>('100')
  const [rates, setRates] = useState<FxRatesResponse | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  // Keep FX converter source currency & default amount synced when user changes default currency
  useEffect(() => {
    if (!isFxCode(selectedCurrency)) return
    setFromCurrency(selectedCurrency)
    if (toCurrency === selectedCurrency) {
      setToCurrency(selectedCurrency === 'NGN' ? 'USD' : 'NGN')
    }
    const walletBal = balances.find((b) => b.currency === selectedCurrency)?.balance ?? 0
    if (walletBal > 0) {
      setAmount(String(Math.min(walletBal, selectedCurrency === 'NGN' ? 50000 : 100)))
    } else {
      setAmount(selectedCurrency === 'NGN' ? '50000' : '100')
    }
  }, [selectedCurrency])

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
  const toMeta = FX_OPTIONS.find((o) => o.code === toCurrency) || FX_OPTIONS[1]

  return (
    <>
      <section className="mt-6 rounded-[28px] border border-[#E2E5E2] bg-white p-6 shadow-[0px_8px_24px_-8px_#080C091F]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.025em] text-[#080C09]">
              Currency Converter
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6E736E]">
              Convert between USD, NGN, GBP &amp; EUR with a 5-minute locked rate.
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
          <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-3">
            <div className="flex items-center justify-between gap-2">
              <select
                value={fromCurrency}
                onChange={(e) => {
                  const next = e.target.value as FxCode
                  setFromCurrency(next)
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
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-transparent text-right text-base font-bold text-[#080C09] outline-none"
              />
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
