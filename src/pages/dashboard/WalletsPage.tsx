import { useState, useEffect } from 'react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  Copy,
  Check,
  QrCode,
  X,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import DepositModal from '../../components/dashboard/modals/DepositModal'
import TransferModal from '../../components/dashboard/modals/TransferModal'
import ConvertModal from '../../components/dashboard/modals/ConvertModal'
import WithdrawModal from '../../components/dashboard/modals/WithdrawModal'
import { api, type ApiAccount } from '../../services/api'
import { useDashboardStore } from '../../store/dashboard.store'
import { buildPedxoTransferQrValue } from '../../utils/pedxoQr'

interface WalletCardData {
  currency: string
  name: string
  symbol: string
  flag: string
  isCrypto?: boolean
  accountHolder?: string
  accountNumber: string
  bankName: string
  details: [string, string][]
}

const CLEAR_JUNCTION_DETAILS: [string, string][] = [
  ['IBAN', 'GB92CLJU04130742498509'],
  ['Sort code', '041307'],
  ['Swift code', 'CLJUGB21XXX'],
  ['Bank address', '4th Floor Imperial House, 15 Kingsway, London, United Kingdom, WC2B 6UN'],
]

const WALLETS_DATA: WalletCardData[] = [
  {
    currency: 'NGN',
    name: 'Nigerian Naira Wallet',
    symbol: '₦',
    flag: '🇳🇬',
    accountHolder: 'Victor Chukwuma',
    accountNumber: '6994897832',
    bankName: 'Moniepoint Microfinance',
    details: [],
  },
  {
    currency: 'USD',
    name: 'US Dollar Wallet',
    symbol: '$',
    flag: '🇺🇸',
    accountHolder: 'Victor Chukwuma',
    accountNumber: '216328641937',
    bankName: 'Lead Bank',
    details: [
      ['ACH / Wire routing', '101019644'],
      ['Bank address', '1801 Main St., Kansas City, MO 64108'],
    ],
  },
  {
    currency: 'GBP',
    name: 'British Pound Wallet',
    symbol: '£',
    flag: '🇬🇧',
    accountHolder: 'Victor Chukwuma',
    accountNumber: '42498509',
    bankName: 'Clear Junction Limited',
    details: CLEAR_JUNCTION_DETAILS,
  },
  {
    currency: 'EUR',
    name: 'Euro Wallet',
    symbol: '€',
    flag: '🇪🇺',
    accountHolder: 'Victor Chukwuma',
    accountNumber: '42498509',
    bankName: 'Clear Junction Limited',
    details: CLEAR_JUNCTION_DETAILS,
  },
  {
    currency: 'USDT',
    name: 'Tether Stablecoin',
    symbol: '₮',
    flag: '🪙',
    isCrypto: true,
    accountNumber: '0x8890F58360f9958B1bA63205690001a91353c5bf',
    bankName: 'BEP20 / TRC20',
    details: [
      ['BEP20', '0x8890F58360f9958B1bA63205690001a91353c5bf'],
      ['TRC20', 'TVh9hnUCs4XLg6aJ5R2k9A6mqT1JYAEmco'],
    ],
  },
  {
    currency: 'USDC',
    name: 'USD Coin Stablecoin',
    symbol: '◎',
    flag: '🪙',
    isCrypto: true,
    accountNumber: '0xE2705e201A70C1f2aa1F655591d5E210898b2748',
    bankName: 'BEP20 / Solana',
    details: [
      ['BEP20', '0xE2705e201A70C1f2aa1F655591d5E210898b2748'],
      ['Solana', '4KB2srmHu2neAA6QxvAjb5wbHdU5NAVUo2VfuAB8gn4d'],
    ],
  },
]

export default function WalletsPage() {
  const [wallets, setWallets] = useState<ApiAccount[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Modals
  const [showDepositModal, setShowDepositModal] = useState(false)
  const [showTransferModal, setShowTransferModal] = useState(false)
  const [transferCurrency, setTransferCurrency] = useState<string>('NGN')
  const [showWithdrawModal, setShowWithdrawModal] = useState(false)
  const [convertCurrency, setConvertCurrency] = useState<string | null>(null)
  const [qrWallet, setQrWallet] = useState<{
    currency: string
    symbol: string
    accountNumber: string
    accountName?: string
  } | null>(null)

  const setSelectedCurrency = useDashboardStore((state) => state.setSelectedCurrency)

  const loadBalances = async () => {
    try {
      const data = await api.getBalances()
      if (Array.isArray(data) && data.length > 0) setWallets(data)
    } catch {}
  }

  useEffect(() => {
    loadBalances()
  }, [])

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const openDeposit = (cur: string) => {
    setSelectedCurrency(cur as any)
    setShowDepositModal(true)
  }

  const openTransfer = (cur: string) => {
    setSelectedCurrency(cur as any)
    setTransferCurrency(cur)
    setShowTransferModal(true)
  }

  const openWithdraw = (cur: string) => {
    setSelectedCurrency(cur as any)
    setShowWithdrawModal(true)
  }

  return (
    <div className="dashboard-page min-h-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#080C09]">
            My Wallets & Accounts
          </h1>
          <p className="mt-1 text-xs text-[#6E736E]">
            Direct multi-currency custody accounts, virtual bank details, and crypto rails.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openDeposit('NGN')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1CA045] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#005F21] transition"
          >
            <ArrowDownLeft size={14} />
            <span>Fund Wallet</span>
          </button>
          <button
            onClick={() => openTransfer('NGN')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6E2] bg-white px-4 py-2 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
          >
            <ArrowLeftRight size={14} />
            <span>Transfer</span>
          </button>
        </div>
      </div>

      {/* Grid of 6 Wallets */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {WALLETS_DATA.map((w) => {
          const remoteAccount = wallets.find((a) => a.currency.toUpperCase() === w.currency.toUpperCase())
          const balance = remoteAccount ? Number(remoteAccount.balance || 0) : 0
          const accNum = w.accountNumber
          const isRestricted = Boolean(remoteAccount?.is_restricted)
          const restrictionReason =
            remoteAccount?.restriction_reason || 'This wallet is currently restricted.'

          return (
            <div
              key={w.currency}
              className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 shadow-[0px_8px_24px_-8px_#080C091F] flex flex-col justify-between transition hover:shadow-lg"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{w.flag}</span>
                    <div>
                      <h3 className="text-sm font-bold text-[#080C09]">{w.name}</h3>
                      <p className="text-[11px] text-[#6E736E]">{w.bankName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isRestricted && (
                      <span className="rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        Restricted
                      </span>
                    )}
                    <span className="rounded-full bg-[#FAFBF9] border border-[#E2E6E2] px-2.5 py-0.5 text-[10px] font-bold text-[#080C09]">
                      {w.currency}
                    </span>
                  </div>
                </div>

                {/* Balance */}
                <div className="mt-5 border-y border-[#F0F2F0] py-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#8A8F8A]">
                    Available Balance
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#080C09]">
                    {w.symbol}
                    {balance.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                  {Number(remoteAccount?.locked_balance || 0) > 0 && (
                    <p className="mt-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                      Pending payout release: {w.symbol}
                      {Number(remoteAccount?.locked_balance || 0).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      {remoteAccount?.next_release_at
                        ? ` · Unlocks ${new Date(remoteAccount.next_release_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}`
                        : ''}
                    </p>
                  )}
                </div>

                {/* Account Details Box */}
                {isRestricted ? (
                  <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 space-y-1">
                    <p className="font-bold">Wallet Restricted</p>
                    <p className="text-[11px]">{restrictionReason}</p>
                  </div>
                ) : (
                <div className="mt-4 rounded-xl bg-[#FAFBF9] border border-[#E2E6E2] p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#8A8F8A]">
                      {w.isCrypto ? 'Deposit Address' : 'Account Number'}
                    </span>
                    <button
                      onClick={() => handleCopy(w.currency, accNum)}
                      className="flex items-center gap-1 font-mono font-bold text-[#080C09] hover:text-[#1CA045]"
                    >
                      <span className="truncate max-w-[130px]">{accNum}</span>
                      {copiedId === w.currency ? (
                        <Check size={12} className="text-[#1CA045]" />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </div>
                  {w.accountHolder && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#8A8F8A]">Account holder</span>
                      <span className="font-semibold text-[#080C09]">{w.accountHolder}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#8A8F8A]">Bank name</span>
                    <span className="font-semibold text-[#080C09]">{w.bankName}</span>
                  </div>
                  {w.details.map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3 text-[11px]">
                      <span className="text-[#8A8F8A] shrink-0">{label}</span>
                      <button
                        onClick={() => handleCopy(`${w.currency}-${label}`, value)}
                        className="flex items-center gap-1 min-w-0 font-mono font-semibold text-[#080C09] hover:text-[#1CA045]"
                      >
                        <span className="truncate max-w-[150px]">{value}</span>
                        {copiedId === `${w.currency}-${label}` ? (
                          <Check size={11} className="text-[#1CA045]" />
                        ) : (
                          <Copy size={11} />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
                )}

                {remoteAccount?.account_number && (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-[#1CA045]/20 bg-[#E8F7ED]/60 px-3 py-2 text-[11px]">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-medium text-[#6E736E]">
                        Pedxo Wallet ID (P2P)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`${w.currency}-pedxo`, remoteAccount.account_number)}
                        className="flex items-center gap-1 font-mono font-bold text-[#080C09] hover:text-[#1CA045]"
                      >
                        <span>{remoteAccount.account_number}</span>
                        {copiedId === `${w.currency}-pedxo` ? (
                          <Check size={11} className="text-[#1CA045]" />
                        ) : (
                          <Copy size={11} />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQrWallet({
                          currency: w.currency,
                          symbol: w.symbol,
                          accountNumber: remoteAccount.account_number,
                          accountName: remoteAccount.account_name,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#1CA045]/30 px-2.5 py-1.5 text-[11px] font-semibold text-[#1CA045] hover:bg-[#1CA045] hover:text-white transition shrink-0"
                    >
                      <QrCode size={13} />
                      <span>My QR</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className={`mt-5 grid gap-2 ${w.isCrypto ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                <button
                  disabled={isRestricted}
                  onClick={() => openDeposit(w.currency)}
                  className="rounded-full bg-[#1CA045] py-2 text-center text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Fund
                </button>
                <button
                  disabled={isRestricted}
                  onClick={() => openTransfer(w.currency)}
                  className="rounded-full border border-[#E2E6E2] bg-white py-2 text-center text-xs font-semibold text-[#080C09] hover:bg-[#FAFBF9] disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Send
                </button>
                {!w.isCrypto && (
                  <button
                    disabled={isRestricted}
                    onClick={() => setConvertCurrency(w.currency)}
                    className="rounded-full border border-[#E2E6E2] bg-white py-2 text-center text-xs font-semibold text-[#080C09] hover:bg-[#FAFBF9] disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Convert
                  </button>
                )}
                <button
                  disabled={isRestricted}
                  onClick={() => openWithdraw(w.currency)}
                  className="rounded-full border border-[#E2E6E2] bg-white py-2 text-center text-xs font-semibold text-[#080C09] hover:bg-[#FAFBF9] disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Withdraw
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Modals */}
      <DepositModal
        isOpen={showDepositModal}
        onClose={() => {
          setShowDepositModal(false)
          loadBalances()
        }}
      />
      <TransferModal
        isOpen={showTransferModal}
        initialCurrency={transferCurrency}
        onClose={() => {
          setShowTransferModal(false)
          loadBalances()
        }}
      />
      <WithdrawModal
        isOpen={showWithdrawModal}
        onClose={() => {
          setShowWithdrawModal(false)
          loadBalances()
        }}
      />
      <ConvertModal
        isOpen={Boolean(convertCurrency)}
        initialFromCurrency={convertCurrency || undefined}
        onClose={() => {
          setConvertCurrency(null)
          loadBalances()
        }}
      />

      {qrWallet && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQrWallet(null)
          }}
        >
          <div className="relative w-full max-w-sm rounded-[28px] border border-[#E2E6E2] bg-white p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setQrWallet(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-[#8A8F8A] hover:bg-[#F0F2F0] hover:text-[#080C09]"
            >
              <X size={18} />
            </button>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1CA045]">
              Receive {qrWallet.currency} via Pedxo
            </p>
            <h3 className="mt-1 text-lg font-bold text-[#080C09]">
              {qrWallet.accountName || 'Pedxo Wallet'}
            </h3>
            <p className="mt-0.5 text-xs text-[#6E736E]">
              Another Pedxo Pay user can scan this QR code to transfer {qrWallet.currency} instantly.
            </p>

            <div className="my-5 inline-flex items-center justify-center rounded-2xl border border-[#E2E6E2] bg-white p-4 shadow-sm">
              <QRCodeSVG
                value={buildPedxoTransferQrValue({
                  accountNumber: qrWallet.accountNumber,
                  currency: qrWallet.currency,
                  name: qrWallet.accountName,
                })}
                size={210}
                includeMargin
              />
            </div>

            <div className="rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 flex items-center justify-between text-xs">
              <span className="text-[#6E736E]">Pedxo Account</span>
              <button
                type="button"
                onClick={() => handleCopy('qr-modal-acct', qrWallet.accountNumber)}
                className="flex items-center gap-1.5 font-mono font-bold text-[#080C09] hover:text-[#1CA045]"
              >
                <span>{qrWallet.accountNumber}</span>
                {copiedId === 'qr-modal-acct' ? (
                  <Check size={13} className="text-[#1CA045]" />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
