import { useState, useEffect } from 'react'
import {
  Plus,
  ArrowUpRight,
  ShieldCheck,
  Trash2,
  UserCheck,
  Send,
  AlertCircle,
} from 'lucide-react'
import WithdrawModal from '../../components/dashboard/modals/WithdrawModal'
import TransferModal from '../../components/dashboard/modals/TransferModal'
import { api, type ApiBeneficiary } from '../../services/api'

export default function PayoutsPage() {
  const [beneficiaries, setBeneficiaries] = useState<ApiBeneficiary[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [showWithdrawModal, setShowWithdrawModal] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [quickTransfer, setQuickTransfer] = useState<{ currency: string; recipient: string } | null>(null)

  // New Pedxo beneficiary state
  const [recipientQuery, setRecipientQuery] = useState('')
  const [newCurrency, setNewCurrency] = useState('NGN')
  const [nickname, setNickname] = useState('')
  const [resolving, setResolving] = useState(false)
  const [resolvedName, setResolvedName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadBeneficiaries = async () => {
    setLoadingList(true)
    try {
      const list = await api.getBeneficiaries()
      setBeneficiaries(Array.isArray(list) ? list : [])
    } catch {
      setBeneficiaries([])
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => {
    loadBeneficiaries()
  }, [])

  useEffect(() => {
    const q = recipientQuery.trim()
    if (!showAddModal || q.length < 4) {
      setResolvedName(null)
      return
    }
    const timer = setTimeout(async () => {
      setResolving(true)
      try {
        const res = await api.lookupRecipient(q, newCurrency)
        setResolvedName(res?.name || null)
      } catch {
        setResolvedName(null)
      } finally {
        setResolving(false)
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [recipientQuery, newCurrency, showAddModal])

  const handleAddBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!recipientQuery.trim()) return
    setFormError(null)
    setSaving(true)
    try {
      await api.saveBeneficiary({
        recipient_query: recipientQuery.trim(),
        currency: newCurrency,
        nickname: nickname.trim() || undefined,
      })
      setRecipientQuery('')
      setNickname('')
      setResolvedName(null)
      setShowAddModal(false)
      await loadBeneficiaries()
    } catch (err: any) {
      setFormError(err?.message || 'Could not find a verified Pedxo Pay user for that account.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await api.deleteBeneficiary(id)
      setBeneficiaries((prev) => prev.filter((b) => b.id !== id))
    } catch {}
  }

  return (
    <div className="dashboard-page min-h-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#080C09]">
            Payouts & Beneficiaries
          </h1>
          <p className="mt-1 text-xs text-[#6E736E]">
            Manage outgoing withdrawal destinations, bank accounts, and crypto rails.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6E2] bg-white px-4 py-2 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
          >
            <Plus size={14} />
            <span>Add Beneficiary</span>
          </button>
          <button
            onClick={() => setShowWithdrawModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#005F21] transition"
          >
            <ArrowUpRight size={14} />
            <span>Withdraw Money</span>
          </button>
        </div>
      </div>

      {/* Payout Security & Quota Card */}
      <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 shadow-[0px_8px_24px_-8px_#080C091F]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-[#F0F2F0]">
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
              Payout Status
            </span>
            <p className="text-xl font-bold text-[#080C09]">Active</p>
            <p className="text-[11px] text-[#1CA045] font-semibold">Subject to available wallet balance</p>
          </div>

          <div className="space-y-1 md:pl-6 pt-4 md:pt-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
              Settlement Speed
            </span>
            <p className="text-xl font-bold text-[#080C09]">5 – 15 Minutes</p>
            <p className="text-[11px] text-[#6E736E]">Automated clearing via Lead Bank / Providus</p>
          </div>

          <div className="space-y-1 md:pl-6 pt-4 md:pt-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
              Security Tier
            </span>
            <p className="text-xl font-bold text-[#1CA045] flex items-center gap-1.5">
              <ShieldCheck size={20} />
              <span>Tier 2 Verified</span>
            </p>
            <p className="text-[11px] text-[#6E736E]">PIN & Biometric multi-factor protected</p>
          </div>
        </div>
      </div>

      {/* Beneficiaries List */}
      <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 shadow-[0px_8px_24px_-8px_#080C091F]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#080C09]">Saved Pedxo Beneficiaries</h2>
          <span className="text-xs text-[#6E736E]">{beneficiaries.length} saved</span>
        </div>

        {loadingList ? (
          <p className="text-xs text-[#6E736E] py-6 text-center">Loading saved beneficiaries...</p>
        ) : beneficiaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E2E6E2] bg-[#FAFBF9] p-8 text-center">
            <p className="text-xs font-semibold text-[#080C09]">No saved Pedxo beneficiaries yet</p>
            <p className="mt-1 text-[11px] text-[#6E736E]">
              Save another Pedxo Pay user&apos;s account number or email for one-tap transfers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {beneficiaries.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 flex flex-col justify-between hover:border-[#1CA045]/60 transition"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045]">
                        <UserCheck size={15} />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-[#080C09]">
                          {b.nickname || b.recipient_name}
                        </h4>
                        <p className="text-[10px] text-[#6E736E]">
                          {b.nickname ? b.recipient_name : b.recipient_email || 'Pedxo Pay Wallet'}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white border border-[#E2E6E2] px-2 py-0.5 text-[10px] font-bold text-[#080C09]">
                      {b.currency}
                    </span>
                  </div>

                  <div className="mt-4 border-t border-[#E2E6E2]/50 pt-2 font-mono text-xs font-semibold text-[#080C09]">
                    {b.recipient_account_number}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between pt-2 border-t border-[#E2E6E2]/50 text-xs">
                  <button
                    onClick={() =>
                      setQuickTransfer({
                        currency: b.currency,
                        recipient: b.recipient_account_number,
                      })
                    }
                    className="inline-flex items-center gap-1 font-semibold text-[#1CA045] hover:underline"
                  >
                    <Send size={12} />
                    <span>Quick Transfer</span>
                  </button>
                  <button
                    onClick={() => handleDelete(b.id)}
                    className="text-[#8A8F8A] hover:text-rose-600 transition p-1"
                    title="Remove beneficiary"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Beneficiary Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false)
          }}
        >
          <div className="relative w-full max-w-md rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-2xl">
            <h3 className="text-lg font-bold text-[#080C09] mb-1">Save Pedxo Beneficiary</h3>
            <p className="text-xs text-[#6E736E] mb-5">
              Save another Pedxo Pay user&apos;s wallet account for instant zero-fee transfers.
            </p>

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleAddBeneficiary} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Wallet Currency
                </label>
                <select
                  value={newCurrency}
                  onChange={(e) => setNewCurrency(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs font-semibold text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                >
                  <option value="NGN">NGN (₦)</option>
                  <option value="USD">USD ($)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="USDT">USDT (₮)</option>
                  <option value="USDC">USDC (◎)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Pedxo Account Number or Email
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter 10-digit Pedxo account or email"
                  value={recipientQuery}
                  onChange={(e) => setRecipientQuery(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs font-mono text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                />
                {resolving && (
                  <p className="mt-1 text-[11px] text-[#6E736E]">Looking up Pedxo user...</p>
                )}
                {!resolving && resolvedName && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[#E8F7ED] px-2.5 py-1 text-[11px] font-semibold text-[#1CA045]">
                    <UserCheck size={12} />
                    <span>{resolvedName}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Nickname (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Alex Operations"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 rounded-full border border-[#E2E6E2] py-2.5 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-full bg-[#1CA045] py-2.5 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Beneficiary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      <WithdrawModal
        isOpen={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
      />

      {/* Quick Transfer Modal */}
      <TransferModal
        isOpen={Boolean(quickTransfer)}
        initialCurrency={quickTransfer?.currency}
        initialRecipient={quickTransfer?.recipient}
        onClose={() => setQuickTransfer(null)}
      />
    </div>
  )
}
