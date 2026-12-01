import { useEffect, useState } from 'react'
import DepositModal from '../../components/dashboard/modals/DepositModal'
import TransferModal from '../../components/dashboard/modals/TransferModal'
import { dashboardCurrencies, type CurrencyCode } from '../../constants/currencies'
import { api, type ApiAccount } from '../../services/api'
import { useDashboardStore } from '../../store/dashboard.store'

export default function WalletsPage() {
  const [wallets, setWallets] = useState<ApiAccount[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showDepositModal, setShowDepositModal] = useState(false)
  const [showTransferModal, setShowTransferModal] = useState(false)
  const setSelectedCurrency = useDashboardStore((state) => state.setSelectedCurrency)

  const loadBalances = async () => {
    try {
      setWallets(await api.getBalances())
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load wallet balances.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    api.getBalances().then((accounts) => {
      if (active) setWallets(accounts)
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Unable to load wallet balances.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  return (
    <div className="dashboard-page mx-auto max-w-7xl space-y-6 px-4 py-5 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold">My Wallets & Accounts</h1>
        <p className="mt-1 text-sm text-gray-600">Your available Pedxo wallet credits.</p>
      </div>
      {loading && <p role="status">Loading balances…</p>}
      {error && <div role="alert"><p>{error}</p><button className="underline" onClick={() => { setLoading(true); void loadBalances() }}>Try again</button></div>}
      {!loading && !error && <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {dashboardCurrencies.map((currency) => {
          const account = wallets.find((wallet) => wallet.currency === currency)
          return <div key={currency} className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 shadow-sm">
            <h2 className="font-bold">{currency} wallet</h2>
            {account ? <>
              <p className="mt-4 text-xs text-gray-500">Available balance</p>
              <p className="mt-1 text-2xl font-bold">{account.symbol}{Number(account.balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <p className="mt-4 text-xs text-gray-600">Pedxo wallet number: {account.account_number}</p>
              <p className="mt-1 text-xs text-gray-500">For transfers between Pedxo users only; this is not a bank account or deposit address.</p>
              <div className="mt-5 flex gap-2">
                <button onClick={() => { setSelectedCurrency(currency as CurrencyCode); setShowDepositModal(true) }} className="rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white">Fund</button>
                <button onClick={() => { setSelectedCurrency(currency as CurrencyCode); setShowTransferModal(true) }} className="rounded-full border px-4 py-2 text-xs font-semibold">Transfer</button>
              </div>
            </> : <p className="mt-4 text-sm text-gray-600">Wallet unavailable. Contact Pedxo support.</p>}
          </div>
        })}
      </div>}
      <DepositModal isOpen={showDepositModal} onClose={() => setShowDepositModal(false)} />
      <TransferModal isOpen={showTransferModal} onClose={() => { setShowTransferModal(false); setLoading(true); void loadBalances() }} />
    </div>
  )
}
