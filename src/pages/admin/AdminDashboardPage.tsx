import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  LogOut,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  Receipt,
} from 'lucide-react'
import { adminApi, type AdminProfile } from '../../services/api'
import Logo from '../../components/ui/Logo'

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const [admin, setAdmin] = useState<AdminProfile | null>(null)
  const [tab, setTab] = useState<'users' | 'transactions'>('users')
  const [search, setSearch] = useState('')
  const [users, setUsers] = useState<any[]>([])
  const [transactions, setTransactions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')

  const [topUpTarget, setTopUpTarget] = useState<{
    account_number: string
    currency: string
    email: string
  } | null>(null)
  const [topUpAmount, setTopUpAmount] = useState('')
  const [topUpNarration, setTopUpNarration] = useState('')
  const [submittingTopUp, setSubmittingTopUp] = useState(false)

  // 2-step Refund Modal State
  const [refundTarget, setRefundTarget] = useState<{
    mode: 'transaction' | 'manual'
    transactionId?: number
    paymentRef?: string
    fromName?: string
    fromAccount: string
    toName?: string
    toAccount: string
    currency: string
    amount: string
  } | null>(null)
  const [refundReason, setRefundReason] = useState('')
  const [refundStep, setRefundStep] = useState<'REVIEW' | 'CONFIRM'>('REVIEW')
  const [refundReconfirmed, setRefundReconfirmed] = useState(false)
  const [refundError, setRefundError] = useState('')
  const [submittingRefund, setSubmittingRefund] = useState(false)

  const loadData = async (q = search) => {
    setError('')
    try {
      const [meRes, usersRes, trxRes] = await Promise.all([
        adminApi.getMe(),
        adminApi.listUsers(q, 50, 0),
        adminApi.listTransactions(50, 0),
      ])
      setAdmin(meRes.admin)
      setUsers(usersRes.items || [])
      setTransactions(trxRes.items || [])
    } catch (err: any) {
      if (!adminApi.getToken()) {
        navigate('/admin/login', { replace: true })
        return
      }
      setError(err?.message || 'Failed to load admin data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!adminApi.getToken()) {
      navigate('/admin/login', { replace: true })
      return
    }
    loadData('')
  }, [])

  const handleToggleUserRestriction = async (u: any) => {
    const nextRestricted = !u.is_restricted
    let reason = ''
    if (nextRestricted) {
      reason =
        window.prompt(
          `Reason for restricting ${u.email}:`,
          'Restricted by administrator'
        ) || 'Restricted by administrator'
    }
    try {
      await adminApi.restrictUser(u.id, nextRestricted, reason)
      setStatusMessage(
        nextRestricted
          ? `Restricted user ${u.email}.`
          : `Unrestricted user ${u.email}.`
      )
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Failed to update user restriction.')
    }
  }

  const handleToggleWalletRestriction = async (wallet: any, email: string) => {
    const nextRestricted = !wallet.is_restricted
    let reason = ''
    if (nextRestricted) {
      reason =
        window.prompt(
          `Reason for restricting ${email}'s ${wallet.currency} wallet:`,
          `${wallet.currency} wallet restricted by administrator`
        ) || `${wallet.currency} wallet restricted by administrator`
    }
    try {
      await adminApi.restrictWallet(wallet.id, nextRestricted, reason)
      setStatusMessage(
        nextRestricted
          ? `Restricted ${wallet.currency} wallet (${wallet.account_number}).`
          : `Unrestricted ${wallet.currency} wallet (${wallet.account_number}).`
      )
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Failed to update wallet restriction.')
    }
  }

  const handleTopUpSubmit = async () => {
    if (!topUpTarget) return
    const amount = parseFloat(topUpAmount)
    if (!amount || amount <= 0) {
      setError('Enter a valid positive top-up amount.')
      return
    }
    setSubmittingTopUp(true)
    setError('')
    try {
      await adminApi.topUpWallet({
        account_number: topUpTarget.account_number,
        currency: topUpTarget.currency,
        amount,
        narration: topUpNarration.trim() || undefined,
      })
      setStatusMessage(
        `Credited ${amount} ${topUpTarget.currency} to ${topUpTarget.email}.`
      )
      setTopUpTarget(null)
      setTopUpAmount('')
      setTopUpNarration('')
      loadData()
    } catch (err: any) {
      setError(err?.message || 'Top-up failed.')
    } finally {
      setSubmittingTopUp(false)
    }
  }

  const handleLogout = () => {
    adminApi.logout()
    navigate('/admin/login', { replace: true })
  }

  const openTransactionRefund = (t: any) => {
    setRefundError('')
    setRefundReason('')
    setRefundStep('REVIEW')
    setRefundReconfirmed(false)
    setRefundTarget({
      mode: 'transaction',
      transactionId: t.id,
      paymentRef: t.payment_ref,
      fromName: t.recipient_name || 'Refunding User',
      fromAccount: t.recipient_accountNumber || t.account_number || '',
      toName: t.initiator_name || 'Fundee Recipient',
      toAccount: t.initiator_accountNumber || '',
      currency: t.currency || 'USD',
      amount: String(Math.abs(Number(t.amount || 0))),
    })
  }

  const openManualRefund = () => {
    setRefundError('')
    setRefundReason('')
    setRefundStep('REVIEW')
    setRefundReconfirmed(false)
    setRefundTarget({
      mode: 'manual',
      fromAccount: '',
      toAccount: '',
      currency: 'NGN',
      amount: '',
    })
  }

  const handleRefundExecute = async () => {
    if (!refundTarget || !refundReconfirmed) return
    setRefundError('')
    setSubmittingRefund(true)
    try {
      let res: any
      if (refundTarget.mode === 'transaction' && refundTarget.transactionId) {
        res = await adminApi.refundTransaction(refundTarget.transactionId, {
          confirmed: true,
          reason: refundReason.trim() || undefined,
        })
      } else {
        const amt = parseFloat(refundTarget.amount)
        if (!amt || amt <= 0) {
          setRefundError('Enter a valid positive refund amount.')
          setSubmittingRefund(false)
          return
        }
        res = await adminApi.directRefund({
          from_account_number: refundTarget.fromAccount.trim(),
          to_account_number: refundTarget.toAccount.trim(),
          currency: refundTarget.currency,
          amount: amt,
          confirmed: true,
          reason: refundReason.trim() || undefined,
        })
      }
      setStatusMessage(res?.message || 'Refund executed successfully.')
      setRefundTarget(null)
      loadData()
    } catch (err: any) {
      setRefundError(err?.message || 'Refund failed.')
    } finally {
      setSubmittingRefund(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F9F7] flex items-center justify-center text-sm text-gray-600">
        Verifying admin session...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#080C09]">
      <header className="border-b border-[#E2E6E2] bg-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="rounded-full bg-[#080C09] px-3 py-1 text-[11px] font-semibold text-white">
            Admin Console
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-600">
            Signed in as <strong>{admin?.email}</strong> ({admin?.role})
          </span>
          <button
            onClick={() => loadData()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6E2] px-3 py-1.5 text-xs font-medium hover:bg-gray-50"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut size={13} />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {statusMessage && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage('')} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="underline">
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'users'
                  ? 'bg-[#080C09] text-white'
                  : 'bg-white border border-[#E2E6E2] text-gray-700'
              }`}
            >
              <Users size={14} />
              Users & Wallets ({users.length})
            </button>
            <button
              onClick={() => setTab('transactions')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'transactions'
                  ? 'bg-[#080C09] text-white'
                  : 'bg-white border border-[#E2E6E2] text-gray-700'
              }`}
            >
              <Receipt size={14} />
              Transactions ({transactions.length})
            </button>
          </div>

          {tab === 'users' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                loadData(search)
              }}
              className="flex items-center gap-2"
            >
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search email or name..."
                  className="rounded-full border border-[#E2E6E2] bg-white pl-9 pr-4 py-2 text-xs focus:border-[#080C09] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17873a]"
              >
                Search
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={openManualRefund}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#080C09] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
            >
              <RotateCcw size={13} />
              Issue Refund
            </button>
          )}
        </div>

        {tab === 'users' ? (
          <div className="space-y-4">
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-[#E2E6E2] bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold">
                        {u.first_name} {u.last_name}
                      </h3>
                      {u.is_restricted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                          <ShieldAlert size={11} /> Restricted
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 size={11} /> Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      ID #{u.id} · {u.email}
                    </p>
                    {u.is_restricted && u.restriction_reason && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        Reason: {u.restriction_reason}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => handleToggleUserRestriction(u)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                      u.is_restricted
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-rose-600 text-white hover:bg-rose-700'
                    }`}
                  >
                    <Ban size={13} />
                    {u.is_restricted ? 'Unrestrict User' : 'Restrict User'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(u.accounts || []).map((acc: any) => (
                    <div
                      key={acc.id}
                      className={`rounded-xl border p-3 text-xs space-y-2 ${
                        acc.is_restricted
                          ? 'border-rose-200 bg-rose-50/60'
                          : 'border-[#E2E6E2] bg-[#FAFBF9]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{acc.currency}</span>
                        <span className="font-mono text-[11px] text-gray-500">
                          {acc.account_number}
                        </span>
                      </div>
                      <p className="text-base font-extrabold">
                        {Number(acc.balance || 0).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        {acc.currency}
                      </p>
                      {acc.is_restricted && acc.restriction_reason && (
                        <p className="text-[10px] text-rose-700">
                          {acc.restriction_reason}
                        </p>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          disabled={acc.is_restricted || u.is_restricted}
                          onClick={() =>
                            setTopUpTarget({
                              account_number: acc.account_number,
                              currency: acc.currency,
                              email: u.email,
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#1CA045] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#17873a] disabled:opacity-40"
                        >
                          <PlusCircle size={12} />
                          Top Up
                        </button>
                        <button
                          onClick={() => handleToggleWalletRestriction(acc, u.email)}
                          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border ${
                            acc.is_restricted
                              ? 'border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                              : 'border-rose-300 bg-white text-rose-700 hover:bg-rose-50'
                          }`}
                        >
                          {acc.is_restricted ? 'Unrestrict' : 'Restrict'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E6E2] bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E6E2] bg-[#FAFBF9] text-[11px] uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">From → To</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Narration</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono">{t.payment_ref}</td>
                    <td className="px-4 py-3 text-[11px] text-gray-600">
                      <div>{t.initiator_name || t.account_number}</div>
                      <div className="text-gray-400">→ {t.recipient_name || t.account_number}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{t.type}</td>
                    <td className="px-4 py-3 font-bold">
                      {Number(t.amount).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                      })}{' '}
                      <span className="text-[10px] font-semibold text-gray-500">
                        {t.currency || ''}
                      </span>
                    </td>
                    <td className="px-4 py-3">{t.status}</td>
                    <td className="px-4 py-3 text-gray-600 max-w-[220px] truncate">{t.narration}</td>
                    <td className="px-4 py-3 text-right">
                      {t.already_refunded ? (
                        <span className="inline-block rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
                          Refunded
                        </span>
                      ) : t.is_refundable ? (
                        <button
                          type="button"
                          onClick={() => openTransactionRefund(t)}
                          className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <RotateCcw size={11} />
                          Refund
                        </button>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {topUpTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold">
              Top Up {topUpTarget.currency} Wallet
            </h3>
            <p className="text-xs text-gray-500">
              {topUpTarget.email} · Account {topUpTarget.account_number}
            </p>
            <input
              type="number"
              step="0.01"
              value={topUpAmount}
              onChange={(e) => setTopUpAmount(e.target.value)}
              placeholder="Amount (e.g. 500)"
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
            />
            <input
              type="text"
              value={topUpNarration}
              onChange={(e) => setTopUpNarration(e.target.value)}
              placeholder="Narration (optional)"
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
            />
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setTopUpTarget(null)}
                className="flex-1 rounded-full border border-gray-200 py-2.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                disabled={submittingTopUp}
                onClick={handleTopUpSubmit}
                className="flex-1 rounded-full bg-[#1CA045] py-2.5 text-xs font-semibold text-white hover:bg-[#17873a] disabled:opacity-50"
              >
                {submittingTopUp ? 'Crediting...' : 'Credit Wallet'}
              </button>
            </div>
          </div>
        </div>
      )}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {refundStep === 'REVIEW'
                  ? 'Review Refund Details'
                  : 'Reconfirm Refund Execution'}
              </h3>
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-bold text-gray-600">
                Step {refundStep === 'REVIEW' ? '1' : '2'} of 2
              </span>
            </div>

            {refundError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800">
                {refundError}
              </div>
            )}

            {refundStep === 'REVIEW' ? (
              <div className="space-y-3 text-xs">
                {refundTarget.mode === 'transaction' ? (
                  <div className="rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] p-3.5 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Original Ref</span>
                      <span className="font-mono font-semibold">{refundTarget.paymentRef}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Debit (Refunding User)</span>
                      <span className="font-semibold text-rose-700">
                        {refundTarget.fromName} ({refundTarget.fromAccount})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Credit (Fundee Recipient)</span>
                      <span className="font-semibold text-emerald-700">
                        {refundTarget.toName} ({refundTarget.toAccount})
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 pt-2">
                      <span className="text-gray-500">Refund Amount</span>
                      <span className="text-sm font-extrabold">
                        {Number(refundTarget.amount).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                        })}{' '}
                        {refundTarget.currency}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Debit Wallet Account Number (Refunding User)
                      </label>
                      <input
                        type="text"
                        value={refundTarget.fromAccount}
                        onChange={(e) =>
                          setRefundTarget({ ...refundTarget, fromAccount: e.target.value })
                        }
                        placeholder="10-digit account number to debit"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-xs focus:border-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 mb-1">
                        Credit Wallet Account Number (Fundee Recipient)
                      </label>
                      <input
                        type="text"
                        value={refundTarget.toAccount}
                        onChange={(e) =>
                          setRefundTarget({ ...refundTarget, toAccount: e.target.value })
                        }
                        placeholder="10-digit account number to credit"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-xs focus:border-black focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Currency</label>
                        <select
                          value={refundTarget.currency}
                          onChange={(e) =>
                            setRefundTarget({ ...refundTarget, currency: e.target.value })
                          }
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold focus:border-black focus:outline-none"
                        >
                          <option value="NGN">NGN</option>
                          <option value="USD">USD</option>
                          <option value="GBP">GBP</option>
                          <option value="EUR">EUR</option>
                          <option value="USDT">USDT</option>
                          <option value="USDC">USDC</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-gray-700 mb-1">Amount</label>
                        <input
                          type="number"
                          step="0.01"
                          value={refundTarget.amount}
                          onChange={(e) =>
                            setRefundTarget({ ...refundTarget, amount: e.target.value })
                          }
                          placeholder="0.00"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs focus:border-black focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Refund Reason (optional)
                  </label>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="e.g. Booking cancelled / customer dispute"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs focus:border-black focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRefundTarget(null)}
                    className="flex-1 rounded-full border border-gray-200 py-2.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRefundError('')
                      if (
                        !refundTarget.fromAccount.trim() ||
                        !refundTarget.toAccount.trim() ||
                        !parseFloat(refundTarget.amount)
                      ) {
                        setRefundError('Please enter both account numbers and a valid amount.')
                        return
                      }
                      setRefundReconfirmed(false)
                      setRefundStep('CONFIRM')
                    }}
                    className="flex-1 rounded-full bg-[#080C09] py-2.5 text-xs font-semibold text-white hover:bg-black"
                  >
                    Continue to Reconfirm
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                    <span>Please reconfirm before moving funds</span>
                  </div>
                  <p>
                    <strong>Debit (Refunding User):</strong>{' '}
                    {refundTarget.fromName || refundTarget.fromAccount} ({refundTarget.fromAccount})
                  </p>
                  <p>
                    <strong>Credit (Fundee Recipient):</strong>{' '}
                    {refundTarget.toName || refundTarget.toAccount} ({refundTarget.toAccount})
                  </p>
                  <p>
                    <strong>Amount:</strong>{' '}
                    {Number(refundTarget.amount).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                    })}{' '}
                    {refundTarget.currency}
                  </p>
                  <p className="text-[11px] text-amber-800 pt-1">
                    If the refunding user does not have at least this amount available, the refund will be blocked automatically.
                  </p>
                </div>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={refundReconfirmed}
                    onChange={(e) => setRefundReconfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#1CA045] focus:ring-[#1CA045]"
                  />
                  <span className="font-semibold text-gray-800">
                    I reconfirm that I want to execute this refund now.
                  </span>
                </label>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRefundError('')
                      setRefundStep('REVIEW')
                    }}
                    className="flex-1 rounded-full border border-gray-200 py-2.5 text-xs font-semibold"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={!refundReconfirmed || submittingRefund}
                    onClick={handleRefundExecute}
                    className="flex-1 rounded-full bg-rose-600 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
                  >
                    {submittingRefund ? 'Processing...' : 'Confirm & Execute Refund'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
