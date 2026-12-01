import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Ban,
  CheckCircle2,
  LogOut,
  PlusCircle,
  RefreshCw,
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

          {tab === 'users' && (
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
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Narration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono">{t.payment_ref}</td>
                    <td className="px-4 py-3 font-mono">{t.account_number}</td>
                    <td className="px-4 py-3 font-semibold">{t.type}</td>
                    <td className="px-4 py-3 font-bold">
                      {Number(t.amount).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-3">{t.status}</td>
                    <td className="px-4 py-3 text-gray-600">{t.narration}</td>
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
    </div>
  )
}
