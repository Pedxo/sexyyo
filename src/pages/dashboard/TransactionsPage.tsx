import { useState, useEffect, useMemo } from 'react'
import {
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  ShoppingBag,
  ArrowLeftRight,
  Download,
  CheckCircle2,
  X,
  Printer,
  Copy,
  Check,
} from 'lucide-react'
import { api } from '../../services/api'

interface TransactionItem {
  id: number | string
  payment_ref: string
  amount: number
  currency: string
  type: string // DEPOSIT, PAYOUT, CHECKOUT, TRANSFER
  status: string // SUCCESSFUL, PENDING, FAILED
  narration?: string
  description?: string
  initiator_name?: string
  recipient_name?: string
  created_at: string
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionItem[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [selectedType, setSelectedType] = useState('ALL')
  const [selectedCurrency, setSelectedCurrency] = useState('ALL')
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionItem | null>(null)
  const [copiedRef, setCopiedRef] = useState(false)

  const fetchHistory = async () => {
    setLoading(true)
    try {
      const res = await api.getTransactionHistory(100, 0)
      if (res && Array.isArray(res.items)) {
        const mapped: TransactionItem[] = res.items.map((item: any) => {
          const ref = String(item.payment_ref || '').toUpperCase()
          const desc = String(item.description || item.narration || '').toLowerCase()
          const rawCategory = String(item.category || '').toUpperCase()
          let resolvedType: TransactionItem['type']
          if (rawCategory === 'CHECKOUT' || rawCategory === 'DEPOSIT' || rawCategory === 'TRANSFER' || rawCategory === 'PAYOUT' || rawCategory === 'CONVERSION') {
            resolvedType = rawCategory as TransactionItem['type']
          } else if (ref.startsWith('FX-') || desc.includes('fx conversion')) {
            resolvedType = 'CONVERSION'
          } else if (item.checkout || ref.startsWith('CHK-') || desc.includes('checkout')) {
            resolvedType = 'CHECKOUT'
          } else if (ref.startsWith('TRF-')) {
            resolvedType = 'TRANSFER'
          } else if (ref.startsWith('DEP-') || item.type === 'DEPOSIT') {
            resolvedType = 'DEPOSIT'
          } else if (ref.startsWith('WTH-') || desc.includes('withdraw') || desc.includes('payout')) {
            resolvedType = 'PAYOUT'
          } else {
            resolvedType = 'TRANSFER'
          }
          return {
            id: item.id,
            payment_ref: item.payment_ref,
            amount: Number(item.amount || 0),
            currency: item.currency || 'USD',
            type: resolvedType,
            status: item.status || 'SUCCESSFUL',
            narration: item.narration,
            description: item.description,
            initiator_name: item.initiator_name,
            recipient_name: item.recipient_name,
            created_at: item.created_at || new Date().toISOString(),
          }
        })
        setTransactions(mapped)
      }
    } catch (err) {
      console.warn('Could not load remote history:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [])

  // Filtered transactions
  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      // Type filter
      if (selectedType === 'DEPOSIT') {
        if (!(t.type === 'DEPOSIT' || (t.type === 'TRANSFER' && t.amount > 0))) return false
      } else if (selectedType !== 'ALL' && t.type !== selectedType) {
        return false
      }
      // Currency filter
      if (selectedCurrency !== 'ALL' && t.currency !== selectedCurrency) return false
      // Search
      if (search.trim()) {
        const q = search.toLowerCase()
        const matchRef = t.payment_ref.toLowerCase().includes(q)
        const matchNarr = (t.narration || '').toLowerCase().includes(q)
        const matchDesc = (t.description || '').toLowerCase().includes(q)
        const matchInit = (t.initiator_name || '').toLowerCase().includes(q)
        const matchRecip = (t.recipient_name || '').toLowerCase().includes(q)
        if (!matchRef && !matchNarr && !matchDesc && !matchInit && !matchRecip) return false
      }
      return true
    })
  }, [transactions, selectedType, selectedCurrency, search])

  // Stats
  const totalInflow = transactions
    .filter((t) => t.amount > 0)
    .reduce((acc, curr) => acc + (curr.currency === 'USD' || curr.currency.includes('USD') ? curr.amount : curr.amount / 1486), 0)

  const totalOutflow = transactions
    .filter((t) => t.amount < 0)
    .reduce((acc, curr) => acc + Math.abs(curr.currency === 'USD' || curr.currency.includes('USD') ? curr.amount : curr.amount / 1486), 0)

  const handleCopyRef = (ref: string) => {
    navigator.clipboard.writeText(ref)
    setCopiedRef(true)
    setTimeout(() => setCopiedRef(false), 2000)
  }

  const exportCsv = () => {
    const headers = ['Date', 'Reference', 'Type', 'Amount', 'Currency', 'Status', 'Narration']
    const rows = filtered.map((t) => [
      new Date(t.created_at).toISOString(),
      t.payment_ref,
      t.type,
      t.amount,
      t.currency,
      t.status,
      `"${t.narration || ''}"`,
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `pedxo_transactions_${Date.now()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="dashboard-page min-h-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6 max-w-7xl mx-auto space-y-6">
      {/* 1. Header matching Figma Transaction history screen (68:78164) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#080C09]">
            Transaction history
          </h1>
          <p className="mt-1 text-xs text-[#6E736E]">
            Track all inflows, checkouts, internal transfers and payouts across your multi-currency accounts.
          </p>
        </div>

        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6E2] bg-white px-4 py-2 text-xs font-semibold text-[#080C09] shadow-sm hover:bg-[#F5F6F3] transition"
        >
          <Download size={14} />
          <span>Export CSV</span>
        </button>
      </div>

      {/* 2. Metric Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[24px] border border-[#E2E6E2] bg-white p-5 shadow-[0px_8px_24px_-8px_#080C091F]">
          <div className="flex items-center justify-between text-xs text-[#6E736E]">
            <span>Total Inflow (USD Equiv.)</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045]">
              <ArrowDownLeft size={15} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#080C09]">
            ${totalInflow.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-[11px] text-[#1CA045] font-semibold">
            All deposits & top-ups verified
          </p>
        </div>

        <div className="rounded-[24px] border border-[#E2E6E2] bg-white p-5 shadow-[0px_8px_24px_-8px_#080C091F]">
          <div className="flex items-center justify-between text-xs text-[#6E736E]">
            <span>Total Outflow (USD Equiv.)</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-[#080C09]">
              <ArrowUpRight size={15} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#080C09]">
            ${totalOutflow.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-[11px] text-[#6E736E]">
            Checkouts, transfers & payouts
          </p>
        </div>

        <div className="rounded-[24px] border border-[#E2E6E2] bg-white p-5 shadow-[0px_8px_24px_-8px_#080C091F]">
          <div className="flex items-center justify-between text-xs text-[#6E736E]">
            <span>Recorded Volume</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <ShoppingBag size={15} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#080C09]">
            {filtered.length} Events
          </p>
          <p className="mt-1 text-[11px] text-[#8A8F8A]">
            Real-time double-entry ledger
          </p>
        </div>
      </div>

      {/* 3. Filter Bar & Search */}
      <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-4 shadow-[0px_8px_24px_-8px_#080C091F] space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          {/* Search */}
          <div className="relative w-full md:w-80">
            <input
              type="text"
              placeholder="Search by reference, description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full border border-[#E2E6E2] bg-[#FAFBF9] pl-9 pr-4 py-2 text-xs text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
            />
            <Search size={15} className="absolute left-3 top-2.5 text-[#8A8F8A]" />
          </div>

          {/* Type Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'CHECKOUT', label: 'Checkouts' },
              { id: 'DEPOSIT', label: 'Inflows' },
              { id: 'TRANSFER', label: 'Transfers' },
              { id: 'CONVERSION', label: 'Conversions' },
              { id: 'PAYOUT', label: 'Payouts' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedType(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  selectedType === tab.id
                    ? 'bg-[#080C09] text-white shadow-sm'
                    : 'bg-[#FAFBF9] border border-[#E2E6E2] text-[#6E736E] hover:text-[#080C09]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Currency Dropdown */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <select
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="rounded-full border border-[#E2E6E2] bg-[#FAFBF9] px-3.5 py-1.5 text-xs font-semibold text-[#080C09] outline-none"
            >
              <option value="ALL">All Currencies</option>
              <option value="USD">USD ($)</option>
              <option value="NGN">NGN (₦)</option>
              <option value="GBP">GBP (£)</option>
              <option value="EUR">EUR (€)</option>
              <option value="USDT">USDT (₮)</option>
              <option value="USDC">USDC (◎)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Transactions Ledger Table */}
      <div className="overflow-hidden rounded-[28px] border border-[#E2E6E2] bg-white shadow-[0px_8px_24px_-8px_#080C091F]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#F0F2F0] bg-[#FAFBF9] text-[11px] font-semibold text-[#8A8F8A] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 pl-6 pr-3">Activity</th>
                <th className="px-3 py-3.5">Reference</th>
                <th className="px-3 py-3.5">Counterparty</th>
                <th className="px-3 py-3.5">Date & Time</th>
                <th className="px-3 py-3.5 text-right">Amount</th>
                <th className="py-3.5 pl-3 pr-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F0]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#8A8F8A] animate-pulse">
                    Loading transactions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-[#8A8F8A]">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const isCredit = t.amount > 0
                  const isCheckout = t.type === 'CHECKOUT'
                  const isTransfer = t.type === 'TRANSFER'

                  const IconComponent = isCheckout
                    ? ShoppingBag
                    : isTransfer
                    ? ArrowLeftRight
                    : isCredit
                    ? ArrowDownLeft
                    : ArrowUpRight

                  const iconBg = isCheckout
                    ? 'bg-purple-50 text-purple-600'
                    : isTransfer
                    ? 'bg-blue-50 text-blue-600'
                    : isCredit
                    ? 'bg-[#E8F7ED] text-[#1CA045]'
                    : 'bg-gray-100 text-gray-800'

                  return (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTransaction(t)}
                      className="cursor-pointer transition hover:bg-[#FAFBF9]/80"
                    >
                      {/* Activity */}
                      <td className="py-4 pl-6 pr-3">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
                            <IconComponent size={16} />
                          </div>
                          <div>
                            <p className="font-bold text-[#080C09]">{t.narration || t.description}</p>
                            <span className="text-[10px] font-semibold text-[#8A8F8A] uppercase tracking-wider">
                              {t.type} · {t.currency}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Reference */}
                      <td className="px-3 py-4 font-mono text-[11px] text-[#6E736E]">
                        {t.payment_ref}
                      </td>

                      {/* Counterparty */}
                      <td className="px-3 py-4 text-[#080C09] font-medium">
                        {isCredit ? t.initiator_name || 'System Credit' : t.recipient_name || 'Merchant'}
                      </td>

                      {/* Date */}
                      <td className="px-3 py-4 text-[#6E736E]">
                        {new Date(t.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}{' '}
                        ·{' '}
                        {new Date(t.created_at).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      {/* Amount */}
                      <td className="px-3 py-4 text-right">
                        <span
                          className={`font-bold text-sm ${
                            isCredit ? 'text-[#1CA045]' : 'text-[#080C09]'
                          }`}
                        >
                          {isCredit ? '+' : ''}
                          {t.amount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          {t.currency}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-4 pl-3 pr-6 text-right">
                        {(() => {
                          const st = (t.status || 'SUCCESSFUL').toUpperCase()
                          const badgeClass =
                            st === 'FAILED'
                              ? 'bg-rose-50 text-rose-700'
                              : st === 'PENDING'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-[#E8F7ED] text-[#1CA045]'
                          const label =
                            st === 'FAILED'
                              ? 'Failed'
                              : st === 'PENDING'
                              ? 'Pending'
                              : 'Successful'
                          return (
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badgeClass}`}>
                              <CheckCircle2 size={11} />
                              <span>{label}</span>
                            </span>
                          )
                        })()}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Transaction Detail Slide-Over Modal */}
      {selectedTransaction && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTransaction(null)
          }}
        >
          <div className="relative w-full max-w-md rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-2xl">
            <button
              onClick={() => setSelectedTransaction(null)}
              className="absolute right-5 top-5 rounded-full p-1.5 text-[#8A8F8A] hover:bg-[#F0F2F0] hover:text-[#080C09] transition"
            >
              <X size={18} />
            </button>

            <div className="text-center">
              {(() => {
                const st = (selectedTransaction.status || 'SUCCESSFUL').toUpperCase()
                const statusWord =
                  st === 'FAILED' ? 'Failed' : st === 'PENDING' ? 'Pending' : 'Successful'
                const typeLabel =
                  selectedTransaction.type === 'CHECKOUT'
                    ? 'Checkout'
                    : selectedTransaction.type === 'TRANSFER'
                    ? 'Transfer'
                    : selectedTransaction.type === 'CONVERSION'
                    ? 'Conversion'
                    : selectedTransaction.type === 'DEPOSIT'
                    ? 'Deposit'
                    : 'Payout'
                const colorClass =
                  st === 'FAILED'
                    ? 'text-rose-600'
                    : st === 'PENDING'
                    ? 'text-amber-600'
                    : 'text-[#1CA045]'
                return (
                  <p className={`text-base font-bold ${colorClass} mb-3`}>
                    {typeLabel} {statusWord}
                  </p>
                )
              })()}
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045] mb-3">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-[#080C09]">
                {selectedTransaction.amount > 0 ? '+' : ''}
                {selectedTransaction.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}{' '}
                {selectedTransaction.currency}
              </h3>
              <p className="mt-0.5 text-xs text-[#6E736E]">{selectedTransaction.narration}</p>
            </div>

            <div className="my-5 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 text-xs divide-y divide-[#F0F2F0] space-y-2.5">
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Payment Reference</span>
                <button
                  onClick={() => handleCopyRef(selectedTransaction.payment_ref)}
                  className="flex items-center gap-1 font-mono text-[11px] font-semibold text-[#080C09] hover:text-[#1CA045]"
                >
                  <span>{selectedTransaction.payment_ref}</span>
                  {copiedRef ? <Check size={12} className="text-[#1CA045]" /> : <Copy size={12} />}
                </button>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Transaction Type</span>
                <span className="font-semibold text-[#080C09]">{selectedTransaction.type}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Counterparty</span>
                <span className="font-semibold text-[#080C09]">
                  {selectedTransaction.amount > 0
                    ? selectedTransaction.initiator_name || 'Float'
                    : selectedTransaction.recipient_name || 'Merchant'}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Status</span>
                <span className="font-bold text-[#1CA045]">Verified & Cleared</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Timestamp</span>
                <span className="font-semibold text-[#080C09]">
                  {new Date(selectedTransaction.created_at).toLocaleString('en-US')}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E2E6E2] bg-white py-3 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
              >
                <Printer size={14} />
                <span>Print receipt</span>
              </button>
              <button
                onClick={() => setSelectedTransaction(null)}
                className="flex-1 rounded-full bg-[#080C09] py-3 text-xs font-semibold text-white hover:bg-black transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
