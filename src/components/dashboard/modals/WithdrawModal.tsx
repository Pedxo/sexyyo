import { useState, useEffect, useRef, useMemo } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Lock,
  X,
  Building2,
  Coins,
  Clock,
  ChevronDown,
  Search,
} from 'lucide-react'
import { api, type ApiAccount, type NigerianBank } from '../../../services/api'
import { useDashboardStore } from '../../../store/dashboard.store'

interface WithdrawModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const DEFAULT_NIGERIAN_BANKS: NigerianBank[] = [
  { name: '9mobile 9Payment Service Bank', code: '120001', slug: '9psb' },
  { name: 'Access Bank', code: '044', slug: 'access-bank' },
  { name: 'Access Bank (Diamond)', code: '063', slug: 'access-bank-diamond' },
  { name: 'ALAT by WEMA', code: '035A', slug: 'alat-by-wema' },
  { name: 'Carbon', code: '565', slug: 'carbon' },
  { name: 'Citibank Nigeria', code: '023', slug: 'citibank-nigeria' },
  { name: 'Ecobank Nigeria', code: '050', slug: 'ecobank-nigeria' },
  { name: 'Eyowo', code: '50126', slug: 'eyowo' },
  { name: 'FairMoney Microfinance Bank', code: '51318', slug: 'fairmoney-mfb' },
  { name: 'Fidelity Bank', code: '070', slug: 'fidelity-bank' },
  { name: 'First Bank of Nigeria', code: '011', slug: 'first-bank-of-nigeria' },
  { name: 'First City Monument Bank (FCMB)', code: '214', slug: 'fcmb' },
  { name: 'Globus Bank', code: '00103', slug: 'globus-bank' },
  { name: 'Guaranty Trust Bank (GTBank)', code: '058', slug: 'guaranty-trust-bank' },
  { name: 'Heritage Bank', code: '030', slug: 'heritage-bank' },
  { name: 'HopePSB', code: '120002', slug: 'hope-psb' },
  { name: 'Jaiz Bank', code: '301', slug: 'jaiz-bank' },
  { name: 'Keystone Bank', code: '082', slug: 'keystone-bank' },
  { name: 'Kuda Bank', code: '50211', slug: 'kuda-bank' },
  { name: 'Lotus Bank', code: '303', slug: 'lotus-bank' },
  { name: 'Mint Microfinance Bank', code: '50304', slug: 'mint-mfb' },
  { name: 'MoMo Payment Service Bank', code: '120003', slug: 'momo-psb' },
  { name: 'Moniepoint Microfinance Bank', code: '50515', slug: 'moniepoint-mfb' },
  { name: 'OPay Digital Services (OPay)', code: '999992', slug: 'paycom' },
  { name: 'Optimus Bank', code: '107', slug: 'optimus-bank' },
  { name: 'PalmPay', code: '999991', slug: 'palmpay' },
  { name: 'Parallex Bank', code: '104', slug: 'parallex-bank' },
  { name: 'Polaris Bank', code: '076', slug: 'polaris-bank' },
  { name: 'PremiumTrust Bank', code: '105', slug: 'premiumtrust-bank' },
  { name: 'Providus Bank', code: '101', slug: 'providus-bank' },
  { name: 'Rubies Microfinance Bank', code: '125', slug: 'rubies-mfb' },
  { name: 'Signature Bank', code: '106', slug: 'signature-bank' },
  { name: 'Sparkle Microfinance Bank', code: '51310', slug: 'sparkle-mfb' },
  { name: 'Stanbic IBTC Bank', code: '221', slug: 'stanbic-ibtc-bank' },
  { name: 'Standard Chartered Bank', code: '068', slug: 'standard-chartered-bank' },
  { name: 'Sterling Bank', code: '232', slug: 'sterling-bank' },
  { name: 'SunTrust Bank', code: '100', slug: 'suntrust-bank' },
  { name: 'TAJ Bank', code: '302', slug: 'taj-bank' },
  { name: 'Titan Trust Bank', code: '102', slug: 'titan-trust-bank' },
  { name: 'Union Bank of Nigeria', code: '032', slug: 'union-bank-of-nigeria' },
  { name: 'United Bank For Africa (UBA)', code: '033', slug: 'united-bank-for-africa' },
  { name: 'Unity Bank', code: '215', slug: 'unity-bank' },
  { name: 'VFD Microfinance Bank', code: '566', slug: 'vfd' },
  { name: 'Wema Bank', code: '035', slug: 'wema-bank' },
  { name: 'Zenith Bank', code: '057', slug: 'zenith-bank' },
]

function mergeNigerianBanks(liveBanks: NigerianBank[]): NigerianBank[] {
  const byKey = new Map<string, NigerianBank>()
  for (const bank of [...liveBanks, ...DEFAULT_NIGERIAN_BANKS]) {
    const code = String(bank.code || '').trim()
    const name = String(bank.name || '').trim()
    if (!name) continue
    const key = code || name.toLowerCase()
    if (!byKey.has(key)) {
      byKey.set(key, {
        name,
        code,
        slug: String(bank.slug || '').trim(),
      })
    }
  }
  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name))
}

const BANKS_BY_CURRENCY: Record<string, string[]> = {
  USD: [
    'JPMorgan Chase',
    'Bank of America',
    'Wells Fargo',
    'Citibank',
    'Capital One',
    'U.S. Bank',
    'PNC Bank',
    'TD Bank',
    'Truist Bank',
    'Charles Schwab Bank',
    'Mercury (Choice Financial / Evolve)',
    'Relay Financial',
    'Lead Bank (ACH / Fedwire)',
    'Wise US',
    'Payoneer',
  ],
  GBP: [
    'Barclays Bank',
    'HSBC UK',
    'Lloyds Bank',
    'NatWest',
    'Santander UK',
    'Monzo Bank',
    'Starling Bank',
    'Revolut UK',
    'Halifax',
    'Royal Bank of Scotland (RBS)',
    'Nationwide Building Society',
    'Metro Bank',
    'TSB Bank',
    'Wise UK',
    'Clear Junction Limited',
  ],
  EUR: [
    'Deutsche Bank',
    'BNP Paribas',
    'Santander',
    'ING Bank',
    'N26',
    'Revolut EU',
    'Wise Europe',
    'Société Générale',
    'Crédit Agricole',
    'UniCredit',
    'Intesa Sanpaolo',
    'ABN AMRO',
    'Rabobank',
    'BBVA',
    'Commerzbank',
    'bunq',
  ],
}

const CRYPTO_NETWORKS = [
  { id: 'solana', name: 'Solana (SPL)', fee: '0.0005 SOL (~$0.08)', time: '~5 seconds' },
  { id: 'ethereum', name: 'Ethereum (ERC-20)', fee: '0.0012 ETH (~$3.50)', time: '~2 minutes' },
  { id: 'polygon', name: 'Polygon (PoS)', fee: '0.01 POL (~$0.01)', time: '~15 seconds' },
]

export default function WithdrawModal({ isOpen, onClose, onSuccess }: WithdrawModalProps) {
  const selectedDashboardCurrency = useDashboardStore((state) => state.selectedCurrency)
  const fetchDashboardData = useDashboardStore((state) => state.fetchDashboardData)

  const [method, setMethod] = useState<'bank' | 'crypto'>('bank')
  const [currency, setCurrency] = useState('NGN')
  const [bankName, setBankName] = useState('')
  const [bankCode, setBankCode] = useState('')
  const [nigerianBanks, setNigerianBanks] = useState<NigerianBank[]>(DEFAULT_NIGERIAN_BANKS)
  const [bankSearch, setBankSearch] = useState('')
  const [bankDropdownOpen, setBankDropdownOpen] = useState(false)

  const [accountNumber, setAccountNumber] = useState('')
  const [accountName, setAccountName] = useState('')
  const [routingNumber, setRoutingNumber] = useState('')

  const [cryptoNetwork, setCryptoNetwork] = useState('solana')
  const [cryptoAddress, setCryptoAddress] = useState('')
  const [amount, setAmount] = useState('')

  const [step, setStep] = useState<'FORM' | 'PIN' | 'SUCCESS'>('FORM')
  const [pinDigits, setPinDigits] = useState(['', '', '', '', '', ''])
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receipt, setReceipt] = useState<any | null>(null)
  const [wallets, setWallets] = useState<ApiAccount[]>([])

  // Reset and sync initial currency & load balances + Nigerian banks on open
  useEffect(() => {
    if (!isOpen) return
    const isCryptoDash =
      selectedDashboardCurrency === 'USDT' || selectedDashboardCurrency === 'USDC'
    setMethod(isCryptoDash ? 'crypto' : 'bank')
    setCurrency(selectedDashboardCurrency || 'NGN')
    setStep('FORM')
    setError(null)
    setAccountName('')
    setAccountNumber('')
    setRoutingNumber('')
    setAmount('')
    setPinDigits(['', '', '', '', '', ''])
    setBankDropdownOpen(false)
    setBankSearch('')

    api.getBalances()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setWallets(data)
      })
      .catch(() => {})

    api.getNigerianBanks()
      .then((res) => {
        if (Array.isArray(res?.banks) && res.banks.length > 0) {
          setNigerianBanks(mergeNigerianBanks(res.banks))
        }
      })
      .catch(() => {})
  }, [isOpen, selectedDashboardCurrency])

  // Keep method & currency aligned when user toggles tabs or source wallet
  useEffect(() => {
    if (method === 'crypto') {
      if (currency !== 'USDT' && currency !== 'USDC') {
        setCurrency('USDT')
      }
      return
    }
    if (currency === 'USDT' || currency === 'USDC') {
      setCurrency('NGN')
      return
    }
    if (currency === 'NGN') {
      if (nigerianBanks.length > 0 && !nigerianBanks.some((b) => b.code === bankCode)) {
        const defaultBank =
          nigerianBanks.find((b) => b.code === '058') || nigerianBanks[0]
        setBankName(defaultBank.name)
        setBankCode(defaultBank.code)
      }
    } else {
      const banks = BANKS_BY_CURRENCY[currency] || BANKS_BY_CURRENCY.USD
      setBankCode('')
      setBankName((prev) => (prev && banks.includes(prev) ? prev : banks[0]))
    }
  }, [method, currency, nigerianBanks, bankCode])

  const filteredNgBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase()
    if (!q) return nigerianBanks
    return nigerianBanks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q),
    )
  }, [nigerianBanks, bankSearch])

  const intlBanks = useMemo(
    () => BANKS_BY_CURRENCY[currency] || BANKS_BY_CURRENCY.USD,
    [currency],
  )

  const filteredIntlBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase()
    if (!q) return intlBanks
    return intlBanks.filter((b) => b.toLowerCase().includes(q))
  }, [intlBanks, bankSearch])

  if (!isOpen) return null

  const activeAccount = wallets.find((w) => w.currency.toUpperCase() === currency.toUpperCase())
  const totalBalance = activeAccount ? Number(activeAccount.balance || 0) : 0
  const availableBalance =
    activeAccount?.withdrawable_balance !== undefined
      ? Number(activeAccount.withdrawable_balance)
      : totalBalance

  const handlePercentageClick = (pct: number) => {
    setAmount((availableBalance * pct).toFixed(2))
  }

  const handlePinChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return
    const newDigits = [...pinDigits]
    newDigits[index] = val.slice(-1)
    setPinDigits(newDigits)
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

  const handleContinueToPin = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) {
      setError('Please enter a valid withdrawal amount.')
      return
    }
    if (num > availableBalance) {
      setError(`Insufficient balance. Maximum available: ${availableBalance.toFixed(2)} ${currency}`)
      return
    }

    if (method === 'bank') {
      if (currency === 'NGN') {
        if (!bankCode || !bankName) {
          setError('Please select your destination Nigerian bank.')
          return
        }
        if (!/^\d{10}$/.test(accountNumber.trim())) {
          setError('Please enter a valid 10-digit Nigerian account number.')
          return
        }
        if (!accountName.trim()) {
          setError('Please enter the account holder name.')
          return
        }
      } else {
        if (!bankName.trim()) {
          setError('Please select or enter your destination bank name.')
          return
        }
        if (accountNumber.trim().length < 6) {
          setError('Please enter a valid bank account number or IBAN.')
          return
        }
        if ((currency === 'USD' || currency === 'GBP') && !routingNumber.trim()) {
          setError(
            currency === 'USD'
              ? 'Please enter your bank routing number.'
              : 'Please enter your UK sort code.',
          )
          return
        }
        if (!accountName.trim()) {
          setError('Please enter the account holder name.')
          return
        }
      }
    } else {
      if (!cryptoAddress.trim()) {
        setError('Please enter your destination crypto wallet address.')
        return
      }
    }

    setStep('PIN')
  }

  const handleExecuteWithdrawal = async () => {
    setError(null)
    setLoading(true)

    const num = parseFloat(amount)
    const fullPin = pinDigits.join('')
    if (fullPin.length < 4) {
      setError('Please enter your transaction PIN.')
      setLoading(false)
      return
    }

    try {
      const res = await api.withdraw({
        currency,
        amount: num,
        destination_type: method,
        destination_account: method === 'bank' ? accountNumber.trim() : cryptoAddress.trim(),
        bank_name: method === 'bank' ? bankName.trim() : undefined,
        bank_code: method === 'bank' && bankCode ? bankCode : undefined,
        account_name:
          method === 'bank' && accountName.trim()
            ? accountName.trim()
            : undefined,
        routing_number:
          method === 'bank' && currency !== 'NGN' && routingNumber.trim()
            ? routingNumber.trim()
            : undefined,
        crypto_network: method === 'crypto' ? cryptoNetwork : undefined,
        narration: `Withdrawal payout to ${method === 'bank' ? bankName : cryptoNetwork}`,
        pin: fullPin,
      })

      setReceipt({
        ...res,
        date: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      })
      setStep('SUCCESS')
      fetchDashboardData()
      onSuccess?.()
    } catch (err: any) {
      setError(err.message || 'Withdrawal failed. Please check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setStep('FORM')
    setAmount('')
    setAccountNumber('')
    setAccountName('')
    setRoutingNumber('')
    setCryptoAddress('')
    setPinDigits(['', '', '', '', '', ''])
    setError(null)
  }

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-lg rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-2xl transition-all">
        <button
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-1.5 text-[#8A8F8A] hover:bg-[#F0F2F0] hover:text-[#080C09] transition"
        >
          <X size={18} />
        </button>

        {step === 'SUCCESS' && receipt ? (
          <div className="text-center">
            <p className="text-base font-bold text-[#1CA045] mb-3">
              Withdrawal Successful
            </p>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045] mb-4">
              <CheckCircle2 size={36} />
            </div>

            <h3 className="text-xl font-bold text-[#080C09]">
              {parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
            </h3>
            <p className="mt-1 text-xs text-[#6E736E]">
              {method === 'bank'
                ? 'Your withdrawal is confirmed and will arrive in your bank account within 1 to 2 business days. A confirmation receipt has been sent to your email.'
                : 'Your payout request has been submitted and our settlement team has been notified.'}
            </p>

            <div className="my-6 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 text-xs text-left divide-y divide-[#F0F2F0] space-y-2.5">
              {(receipt.account_name || accountName) && (
                <div className="flex justify-between py-1">
                  <span className="text-[#8A8F8A]">Account Holder</span>
                  <span className="font-bold text-[#080C09]">
                    {receipt.account_name || accountName}
                  </span>
                </div>
              )}
              {method === 'bank' && (receipt.bank_name || bankName) && (
                <div className="flex justify-between py-1">
                  <span className="text-[#8A8F8A]">Bank</span>
                  <span className="font-semibold text-[#080C09]">
                    {receipt.bank_name || bankName}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">
                  {method === 'bank' ? 'Account Number' : 'Destination'}
                </span>
                <span className="font-mono font-semibold text-[#080C09]">
                  {receipt.destination_account || receipt.destination}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Estimated Delivery</span>
                <span className="font-semibold text-[#1CA045] flex items-center gap-1">
                  <Clock size={13} />
                  <span>{method === 'bank' ? '1–2 business days' : '5–15 minutes'}</span>
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Payout Reference</span>
                <span className="font-mono text-[11px] font-semibold text-[#080C09]">
                  {receipt.reference}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#8A8F8A]">Remaining Balance</span>
                <span className="font-semibold text-[#080C09]">
                  {receipt.new_balance?.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleReset}
                className="flex-1 rounded-full border border-[#E2E6E2] bg-white py-3 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
              >
                New Withdrawal
              </button>
              <button
                onClick={onClose}
                className="flex-1 rounded-full bg-[#080C09] py-3 text-xs font-semibold text-white hover:bg-black transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : step === 'PIN' ? (
          <div>
            <div className="mb-6">
              <h3 className="text-xl font-bold text-[#080C09] flex items-center gap-2">
                <Lock size={18} className="text-[#1CA045]" />
                <span>Authorise Withdrawal</span>
              </h3>
              <p className="mt-1 text-xs text-[#6E736E]">
                Enter your 6-digit transaction PIN to confirm payout of{' '}
                <strong className="text-[#080C09]">
                  {parseFloat(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                </strong>
                {method === 'bank' && accountName ? (
                  <>
                    {' '}to <strong className="text-[#080C09]">{accountName}</strong> ({bankName})
                  </>
                ) : null}
                .
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="my-6">
              <div className="flex justify-between gap-2 max-w-xs mx-auto">
                {pinDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      pinInputRefs.current[i] = el
                    }}
                    type="password"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handlePinChange(i, e.target.value)}
                    onKeyDown={(e) => handlePinKeyDown(i, e)}
                    className="h-12 w-12 rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] text-center text-lg font-bold text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white focus:ring-2 focus:ring-[#1CA045]/20"
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep('FORM')}
                className="flex-1 rounded-full border border-[#E2E6E2] bg-white py-3 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3] transition"
              >
                Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleExecuteWithdrawal}
                className="flex-1 rounded-full bg-[#1CA045] py-3 text-xs font-semibold text-white shadow-sm hover:bg-[#005F21] transition"
              >
                {loading ? 'Authorising...' : 'Confirm Withdrawal'}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-5">
              <h3 className="text-xl font-bold text-[#080C09]">
                Withdraw Funds
              </h3>
              <p className="mt-0.5 text-xs text-[#6E736E]">
                Send money out of your Pedxo wallet to your bank account or external crypto wallet.
              </p>
            </div>

            {/* Method Tabs */}
            <div className="mb-5 flex rounded-full bg-[#FAFBF9] border border-[#E2E6E2] p-1">
              <button
                type="button"
                onClick={() => setMethod('bank')}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition ${
                  method === 'bank'
                    ? 'bg-white text-[#080C09] shadow-sm'
                    : 'text-[#6E736E] hover:text-[#080C09]'
                }`}
              >
                <Building2 size={14} />
                <span>Bank Account</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('crypto')}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition ${
                  method === 'crypto'
                    ? 'bg-white text-[#080C09] shadow-sm'
                    : 'text-[#6E736E] hover:text-[#080C09]'
                }`}
              >
                <Coins size={14} />
                <span>Crypto Wallet</span>
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleContinueToPin} className="space-y-4">
              {/* Currency Selector */}
              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Source Wallet
                </label>
                <div className={`grid gap-2 ${method === 'crypto' ? 'grid-cols-2' : 'grid-cols-4'}`}>
                  {(method === 'crypto' ? ['USDT', 'USDC'] : ['NGN', 'USD', 'GBP', 'EUR']).map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setCurrency(cur)}
                      className={`rounded-xl border py-2 text-center text-xs font-bold transition ${
                        currency === cur
                          ? 'border-[#1CA045] bg-[#E8F7ED] text-[#1CA045] ring-1 ring-[#1CA045]'
                          : 'border-[#E2E6E2] bg-white text-[#6E736E] hover:bg-[#FAFBF9]'
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-[#6E736E]">
                  <span>Available:</span>
                  <span className="font-bold text-[#080C09]">
                    {availableBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                  </span>
                </div>
              </div>

              {method === 'bank' && currency === 'NGN' ? (
                <>
                  {/* 10-digit NUBAN Account Number */}
                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      placeholder="Enter 10-digit NUBAN account number"
                      value={accountNumber}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10)
                        setAccountNumber(digitsOnly)
                        setError(null)
                      }}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-mono font-semibold text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>

                  {/* Searchable Nigerian Bank Dropdown */}
                  <div className="relative">
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Destination Bank
                    </label>
                    <button
                      type="button"
                      onClick={() => setBankDropdownOpen((o) => !o)}
                      className="w-full flex items-center justify-between rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-medium text-[#080C09] outline-none transition hover:border-[#1CA045]"
                    >
                      <span className="truncate">
                        {bankName || 'Select a Nigerian bank'}
                      </span>
                      <ChevronDown size={14} className="text-[#8A8F8A] shrink-0" />
                    </button>

                    {bankDropdownOpen && (
                      <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-[#E2E6E2] bg-white shadow-xl overflow-hidden">
                        <div className="flex items-center gap-2 border-b border-[#F0F2F0] px-3 py-2">
                          <Search size={13} className="text-[#8A8F8A] shrink-0" />
                          <input
                            type="text"
                            autoFocus
                            placeholder={`Search ${nigerianBanks.length} Nigerian banks (e.g. UBA, Fidelity, OPay)...`}
                            value={bankSearch}
                            onChange={(e) => setBankSearch(e.target.value)}
                            className="w-full text-xs text-[#080C09] outline-none"
                          />
                        </div>
                        <div className="max-h-48 overflow-y-auto p-1">
                          {filteredNgBanks.length === 0 ? (
                            <p className="px-3 py-3 text-center text-[11px] text-[#8A8F8A]">
                              No matching Nigerian bank found
                            </p>
                          ) : (
                            filteredNgBanks.map((b) => (
                              <button
                                key={`${b.code}-${b.name}`}
                                type="button"
                                onClick={() => {
                                  setBankName(b.name)
                                  setBankCode(b.code)
                                  setBankDropdownOpen(false)
                                  setBankSearch('')
                                  setError(null)
                                }}
                                className={`w-full text-left rounded-xl px-3 py-2 text-xs transition ${
                                  bankCode === b.code
                                    ? 'bg-[#E8F7ED] font-bold text-[#1CA045]'
                                    : 'text-[#080C09] hover:bg-[#FAFBF9]'
                                }`}
                              >
                                {b.name}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Manual Account Holder Name */}
                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter exact bank account name"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>
                </>
              ) : method === 'bank' ? (
                <>
                  <div className="relative">
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Destination Bank
                    </label>
                    <button
                      type="button"
                      onClick={() => setBankDropdownOpen((o) => !o)}
                      className="w-full flex items-center justify-between rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-medium text-[#080C09] outline-none transition hover:border-[#1CA045]"
                    >
                      <span className="truncate">
                        {bankName || `Select or type ${currency} bank`}
                      </span>
                      <ChevronDown size={14} className="text-[#8A8F8A] shrink-0" />
                    </button>

                    {bankDropdownOpen && (
                      <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-[#E2E6E2] bg-white shadow-xl overflow-hidden">
                        <div className="flex items-center gap-2 border-b border-[#F0F2F0] px-3 py-2">
                          <Search size={13} className="text-[#8A8F8A] shrink-0" />
                          <input
                            type="text"
                            autoFocus
                            placeholder={`Search or type any ${currency} bank name...`}
                            value={bankSearch}
                            onChange={(e) => setBankSearch(e.target.value)}
                            className="w-full text-xs text-[#080C09] outline-none"
                          />
                        </div>
                        <div className="max-h-48 overflow-y-auto p-1">
                          {filteredIntlBanks.map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => {
                                setBankName(b)
                                setBankDropdownOpen(false)
                                setBankSearch('')
                                setError(null)
                              }}
                              className={`w-full text-left rounded-xl px-3 py-2 text-xs transition ${
                                bankName === b
                                  ? 'bg-[#E8F7ED] font-bold text-[#1CA045]'
                                  : 'text-[#080C09] hover:bg-[#FAFBF9]'
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                          {bankSearch.trim() &&
                            !intlBanks.some(
                              (b) => b.toLowerCase() === bankSearch.trim().toLowerCase(),
                            ) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBankName(bankSearch.trim())
                                  setBankDropdownOpen(false)
                                  setBankSearch('')
                                  setError(null)
                                }}
                                className="w-full text-left rounded-xl px-3 py-2 text-xs font-semibold text-[#1CA045] hover:bg-[#E8F7ED]/60 transition"
                              >
                                Use &ldquo;{bankSearch.trim()}&rdquo;
                              </button>
                            )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      {currency === 'EUR' ? 'IBAN' : 'Account Number'}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={
                        currency === 'EUR'
                          ? 'e.g. DE89370400440532013000'
                          : 'Enter bank account number'
                      }
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      {currency === 'USD'
                        ? 'Routing Number (ACH / Wire)'
                        : currency === 'GBP'
                          ? 'Sort Code'
                          : 'BIC / SWIFT Code (optional)'}
                    </label>
                    <input
                      type="text"
                      required={currency === 'USD' || currency === 'GBP'}
                      placeholder={
                        currency === 'USD'
                          ? 'e.g. 101019644'
                          : currency === 'GBP'
                            ? 'e.g. 04-13-07'
                            : 'e.g. DEUTDEFF'
                      }
                      value={routingNumber}
                      onChange={(e) => setRoutingNumber(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Clarissa Adeleke"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Destination Network
                    </label>
                    <div className="space-y-2">
                      {CRYPTO_NETWORKS.map((net) => (
                        <div
                          key={net.id}
                          onClick={() => setCryptoNetwork(net.id)}
                          className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition ${
                            cryptoNetwork === net.id
                              ? 'border-[#1CA045] bg-[#E8F7ED]/50 ring-1 ring-[#1CA045]'
                              : 'border-[#E2E6E2] bg-white hover:bg-[#FAFBF9]'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-[#080C09]">{net.name}</p>
                            <p className="text-[10px] text-[#6E736E]">Fee: {net.fee}</p>
                          </div>
                          <span className="text-[11px] font-medium text-[#1CA045]">{net.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Destination {currency} Wallet Address
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Paste your recipient address"
                      value={cryptoAddress}
                      onChange={(e) => setCryptoAddress(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2 text-xs font-mono text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>
                </>
              )}

              {/* Amount */}
              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Amount to Withdraw
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min="1"
                    required
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] pl-4 pr-16 py-2.5 text-sm font-bold text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                  />
                  <span className="absolute right-3.5 top-3 text-xs font-semibold text-[#8A8F8A]">
                    {currency}
                  </span>
                </div>

                <div className="mt-2 flex gap-2">
                  {[0.25, 0.5, 0.75, 1.0].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePercentageClick(pct)}
                      className="flex-1 rounded-lg border border-[#E2E6E2] bg-[#FAFBF9] py-1 text-[11px] font-semibold text-[#6E736E] hover:border-[#1CA045] hover:text-[#1CA045] transition"
                    >
                      {pct === 1.0 ? 'MAX' : `${pct * 100}%`}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#1CA045] py-3.5 text-xs font-semibold text-white shadow-md hover:bg-[#005F21] active:scale-[0.99] disabled:opacity-50 transition"
              >
                <span>Continue to Authorisation</span>
                <ArrowRight size={15} />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
