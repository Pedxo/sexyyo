import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Terminal,
  Webhook,
  X,
} from 'lucide-react'
import {
  api,
  type ApiDeveloperCheckoutSession,
  type ApiDeveloperMerchant,
  type ApiDeveloperWebhookLog,
} from '../../services/api'

type TabId = 'keys' | 'quickstart' | 'sessions' | 'webhooks'

export default function DevelopersPage() {
  const [merchants, setMerchants] = useState<ApiDeveloperMerchant[]>([])
  const [selectedSlug, setSelectedSlug] = useState<string>('')
  const [activeTab, setActiveTab] = useState<TabId>('keys')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  // One-time revealed credentials after registration or rotation
  const [revealedCredentials, setRevealedCredentials] = useState<{
    slug: string
    api_key?: string
    webhook_secret?: string
  } | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)

  // Register modal state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newWebhookUrl, setNewWebhookUrl] = useState('')
  const [newOriginsText, setNewOriginsText] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Edit settings state
  const [editName, setEditName] = useState('')
  const [editWebhookUrl, setEditWebhookUrl] = useState('')
  const [editOriginsText, setEditOriginsText] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [rotatingKeys, setRotatingKeys] = useState(false)
  const [confirmRotate, setConfirmRotate] = useState(false)

  // Sessions & webhooks state
  const [sessions, setSessions] = useState<ApiDeveloperCheckoutSession[]>([])
  const [webhooks, setWebhooks] = useState<ApiDeveloperWebhookLog[]>([])
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [refundingId, setRefundingId] = useState<string | null>(null)

  const selectedMerchant =
    merchants.find((m) => m.slug === selectedSlug) || merchants[0] || null

  const loadMerchants = async (preferredSlug?: string) => {
    setLoading(true)
    setError(null)
    try {
      const list = await api.getDeveloperMerchants()
      setMerchants(Array.isArray(list) ? list : [])
      if (preferredSlug) {
        setSelectedSlug(preferredSlug)
      } else if (list.length > 0 && !list.some((m) => m.slug === selectedSlug)) {
        setSelectedSlug(list[0].slug)
      }
    } catch (err: any) {
      setError(err?.message || 'Could not load merchant applications.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMerchants()
  }, [])

  useEffect(() => {
    if (!selectedMerchant) return
    setEditName(selectedMerchant.name)
    setEditWebhookUrl(selectedMerchant.webhook_url)
    setEditOriginsText((selectedMerchant.return_origins || []).join(', '))
    setConfirmRotate(false)
  }, [selectedMerchant?.slug])

  const loadMerchantActivity = async (slug: string) => {
    setLoadingDetails(true)
    try {
      const [sessList, hookList] = await Promise.all([
        api.getDeveloperMerchantSessions(slug),
        api.getDeveloperMerchantWebhooks(slug),
      ])
      setSessions(Array.isArray(sessList) ? sessList : [])
      setWebhooks(Array.isArray(hookList) ? hookList : [])
    } catch {
      setSessions([])
      setWebhooks([])
    } finally {
      setLoadingDetails(false)
    }
  }

  useEffect(() => {
    if (selectedMerchant && (activeTab === 'sessions' || activeTab === 'webhooks')) {
      loadMerchantActivity(selectedMerchant.slug)
    }
  }, [selectedMerchant?.slug, activeTab])

  const handleCopy = (id: string, value: string) => {
    navigator.clipboard.writeText(value)
    setCopiedField(id)
    setTimeout(() => setCopiedField(null), 2000)
  }

  const parseOriginsInput = (raw: string) =>
    raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)

  const handleCreateMerchant = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    const origins = parseOriginsInput(newOriginsText)
    if (origins.length === 0) {
      setCreateError('Enter at least one allowed return origin (e.g. https://mystore.com).')
      return
    }
    setCreating(true)
    try {
      const res = await api.registerDeveloperMerchant({
        name: newName.trim(),
        slug: newSlug.trim() || undefined,
        webhook_url: newWebhookUrl.trim(),
        return_origins: origins,
      })
      setRevealedCredentials({
        slug: res.merchant.slug,
        api_key: res.credentials.api_key,
        webhook_secret: res.credentials.webhook_secret,
      })
      setShowCreateModal(false)
      setNewName('')
      setNewSlug('')
      setNewWebhookUrl('')
      setNewOriginsText('')
      await loadMerchants(res.merchant.slug)
      setActiveTab('keys')
      setStatusMessage(`Registered "${res.merchant.name}" (${res.merchant.slug}). Copy your API keys now!`)
    } catch (err: any) {
      setCreateError(err?.message || 'Could not register merchant application.')
    } finally {
      setCreating(false)
    }
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedMerchant) return
    setSavingSettings(true)
    setError(null)
    setStatusMessage(null)
    try {
      const updated = await api.updateDeveloperMerchant(selectedMerchant.slug, {
        name: editName.trim(),
        webhook_url: editWebhookUrl.trim(),
        return_origins: parseOriginsInput(editOriginsText),
      })
      setMerchants((prev) =>
        prev.map((m) => (m.slug === updated.slug ? updated : m))
      )
      setStatusMessage('Merchant webhook & return URLs updated.')
    } catch (err: any) {
      setError(err?.message || 'Failed to update merchant settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  const handleRotateKeys = async () => {
    if (!selectedMerchant) return
    setRotatingKeys(true)
    setError(null)
    setStatusMessage(null)
    try {
      const rotated = await api.rotateDeveloperMerchantKeys(selectedMerchant.slug, {
        rotate_api_key: true,
        rotate_webhook_secret: true,
      })
      setRevealedCredentials(rotated)
      setConfirmRotate(false)
      await loadMerchants(selectedMerchant.slug)
      setStatusMessage('Rotated API key and webhook secret. Update your server environment variables.')
    } catch (err: any) {
      setError(err?.message || 'Failed to rotate keys.')
    } finally {
      setRotatingKeys(false)
    }
  }

  const handleRefund = async (sessionId: string) => {
    if (!selectedMerchant) return
    setRefundingId(sessionId)
    setError(null)
    try {
      await api.refundDeveloperMerchantSession(selectedMerchant.slug, sessionId)
      await loadMerchantActivity(selectedMerchant.slug)
      await loadMerchants(selectedMerchant.slug)
      setStatusMessage(`Refunded checkout session ${sessionId.slice(0, 8)}...`)
    } catch (err: any) {
      setError(err?.message || 'Refund failed.')
    } finally {
      setRefundingId(null)
    }
  }

  const serverSnippet = `import { PedxoPay } from "pedxo-pay";

export const pedxo = new PedxoPay({
  merchantKey: process.env.PEDXO_MERCHANT_SECRET_KEY!,
  webhookSecret: process.env.PEDXO_WEBHOOK_SECRET!,
});

// 1. Create checkout when customer clicks "Pay with Pedxo"
const session = await pedxo.checkout.createSession({
  merchant_order_id: \`order_\${order.id}\`,
  usd_amount_minor: 5000, // $50.00 in USD cents
  description: "VIP Event Ticket - Client: Ada Okafor",
  items: [{ name: "VIP Ticket", quantity: 1 }],
  expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  success_url: "${selectedMerchant?.return_origins?.[0] || 'https://mystore.com'}/pay/return?result=success",
  cancel_url: "${selectedMerchant?.return_origins?.[0] || 'https://mystore.com'}/pay/return?result=cancelled",
});

// 2. Verify webhook on ${selectedMerchant?.webhook_url || 'https://api.mystore.com/webhooks/pedxo'}
const event = pedxo.webhooks.parseEvent(
  req.rawBody,
  req.headers["pedxo-signature"] as string,
);`

  const browserSnippet = `import { redirectToCheckout, pollCheckoutStatus } from "pedxo-pay/browser";

// Redirect buyer to Pedxo Wallet checkout
redirectToCheckout(data.checkout_url);

// On your return page, poll your backend until confirmed
const result = await pollCheckoutStatus({
  fetchStatus: () => fetch(\`/api/orders/\${orderId}/status\`).then((r) => r.json()),
});`

  return (
    <div className="dashboard-page min-h-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#080C09]">
            Developers & Merchants
          </h1>
          <p className="mt-1 text-xs text-[#6E736E]">
            Accept Pedxo Wallet payments in your store or marketplace with `npm install pedxo-pay` — no local setup required.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError(null)
            setShowCreateModal(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#1CA045] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#005F21] transition"
        >
          <Plus size={14} />
          <span>Register Business</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-[#E8F7ED] px-4 py-3 text-xs text-[#080C09] flex items-center gap-2">
          <ShieldCheck size={15} className="shrink-0 text-[#1CA045]" />
          <span className="font-medium">{statusMessage}</span>
        </div>
      )}

      {/* One-time secret key reveal banner */}
      {revealedCredentials && (
        <div className="rounded-[28px] border-2 border-[#1CA045] bg-[#E8F7ED]/60 p-5 md:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#1CA045]">
                Save Your Secret Keys Now
              </p>
              <h3 className="text-base font-bold text-[#080C09] mt-0.5">
                API credentials for `{revealedCredentials.slug}`
              </h3>
              <p className="text-xs text-[#6E736E] mt-0.5">
                For your security, the secret API key is shown only once. Copy both values into your backend environment variables (`.env` / Render).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRevealedCredentials(null)}
              className="rounded-full p-1 text-[#6E736E] hover:bg-white"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {revealedCredentials.api_key && (
              <div className="rounded-2xl border border-[#E2E6E2] bg-white p-3.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                  PEDXO_MERCHANT_SECRET_KEY
                </span>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <code className="font-mono text-xs font-semibold text-[#080C09] truncate">
                    {revealedCredentials.api_key}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy('api_key', revealedCredentials.api_key!)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E2] px-2.5 py-1 text-[11px] font-semibold text-[#080C09] hover:border-[#1CA045] shrink-0"
                  >
                    {copiedField === 'api_key' ? (
                      <>
                        <Check size={12} className="text-[#1CA045]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {revealedCredentials.webhook_secret && (
              <div className="rounded-2xl border border-[#E2E6E2] bg-white p-3.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                  PEDXO_WEBHOOK_SECRET
                </span>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <code className="font-mono text-xs font-semibold text-[#080C09] truncate">
                    {revealedCredentials.webhook_secret}
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('webhook_secret', revealedCredentials.webhook_secret!)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E2] px-2.5 py-1 text-[11px] font-semibold text-[#080C09] hover:border-[#1CA045] shrink-0"
                  >
                    {copiedField === 'webhook_secret' ? (
                      <>
                        <Check size={12} className="text-[#1CA045]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-10 text-center text-xs text-[#6E736E]">
          Loading developer portal...
        </div>
      ) : !selectedMerchant ? (
        /* Empty Onboarding State */
        <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-8 md:p-10 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F7ED] text-[#1CA045]">
            <Code2 size={28} />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-lg font-bold text-[#080C09]">
              Start Accepting Pedxo Pay in Minutes
            </h2>
            <p className="text-xs text-[#6E736E]">
              Register your business to generate your live Merchant Secret Key &amp; Webhook Secret, install{' '}
              <code className="font-mono font-semibold text-[#080C09]">npm install pedxo-pay</code>, and receive multi-currency payments straight into your Pedxo Wallet.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#1CA045] px-6 py-3 text-xs font-semibold text-white hover:bg-[#005F21] transition"
          >
            <Plus size={15} />
            <span>Register Your First Business</span>
          </button>
        </div>
      ) : (
        <>
          {/* Merchant App Switcher */}
          {merchants.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {merchants.map((m) => (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => setSelectedSlug(m.slug)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition ${
                    m.slug === selectedMerchant.slug
                      ? 'border-[#1CA045] bg-[#E8F7ED] text-[#1CA045]'
                      : 'border-[#E2E6E2] bg-white text-[#6E736E] hover:text-[#080C09]'
                  }`}
                >
                  {m.name} ({m.slug})
                </button>
              ))}
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-[24px] border border-[#E2E6E2] bg-white p-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                Total Checkouts
              </span>
              <p className="mt-1 text-2xl font-bold text-[#080C09]">
                {selectedMerchant.stats.total_sessions}
              </p>
              <p className="text-[11px] text-[#6E736E] mt-0.5">
                Slug: <code className="font-mono font-semibold">{selectedMerchant.slug}</code>
              </p>
            </div>

            <div className="rounded-[24px] border border-[#E2E6E2] bg-white p-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                Paid Checkouts
              </span>
              <p className="mt-1 text-2xl font-bold text-[#1CA045]">
                {selectedMerchant.stats.paid_sessions}
              </p>
              <p className="text-[11px] text-[#6E736E] mt-0.5">
                Settled instantly to your Pedxo wallets
              </p>
            </div>

            <div className="rounded-[24px] border border-[#E2E6E2] bg-white p-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                Settled Volume (USD Equiv.)
              </span>
              <p className="mt-1 text-2xl font-bold text-[#080C09]">
                $
                {(selectedMerchant.stats.total_paid_usd_minor / 100).toLocaleString(
                  'en-US',
                  { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                )}
              </p>
              <p className="text-[11px] text-[#6E736E] mt-0.5">
                Multi-currency: USD, NGN, GBP, EUR, USDT, USDC
              </p>
            </div>
          </div>

          {/* Portal Tabs */}
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 space-y-6">
            <div className="flex flex-wrap items-center gap-2 border-b border-[#F0F2F0] pb-4">
              {(
                [
                  { id: 'keys', label: 'API Keys & Settings', icon: KeyRound },
                  { id: 'quickstart', label: 'Quickstart (pedxo-pay)', icon: Terminal },
                  { id: 'sessions', label: 'Checkouts', icon: Code2 },
                  { id: 'webhooks', label: 'Webhooks', icon: Webhook },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
                      activeTab === tab.id
                        ? 'bg-[#080C09] text-white'
                        : 'bg-[#FAFBF9] text-[#6E736E] hover:text-[#080C09]'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {activeTab === 'keys' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                      Merchant Secret Key
                    </span>
                    <p className="mt-1 font-mono text-xs font-semibold text-[#080C09]">
                      {selectedMerchant.api_key_prefix} (hashed &amp; hidden)
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                      Webhook Signing Secret
                    </span>
                    <p className="mt-1 font-mono text-xs font-semibold text-[#080C09]">
                      {selectedMerchant.webhook_secret_preview}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Webhook URL (Optional — you can add this later)
                    </label>
                    <input
                      type="url"
                      value={editWebhookUrl}
                      onChange={(e) => setEditWebhookUrl(e.target.value)}
                      placeholder="https://api.mystore.com/webhooks/pedxo"
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-mono text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    />
                    <p className="mt-1 text-[11px] text-[#6E736E]">
                      Only needed if you want Pedxo to automatically notify your backend server when a payment completes. You can leave this blank for now and verify payments via redirect or API.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#080C09] mb-1">
                      Allowed Return Origins (comma-separated)
                    </label>
                    <input
                      type="text"
                      required
                      value={editOriginsText}
                      onChange={(e) => setEditOriginsText(e.target.value)}
                      placeholder="https://mystore.com, https://app.mystore.com"
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-mono text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    />
                    <p className="mt-1 text-[11px] text-[#6E736E]">
                      Your website URL(s) where customers are sent back after paying (e.g., https://mystore.com).
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="rounded-full bg-[#1CA045] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50 transition"
                    >
                      {savingSettings ? 'Saving...' : 'Save Settings'}
                    </button>

                    {!confirmRotate ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRotate(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
                      >
                        <RotateCcw size={13} />
                        <span>Rotate API Keys</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-rose-700 font-semibold">
                          Invalidate old keys?
                        </span>
                        <button
                          type="button"
                          disabled={rotatingKeys}
                          onClick={handleRotateKeys}
                          className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {rotatingKeys ? 'Rotating...' : 'Confirm Rotate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRotate(false)}
                          className="rounded-full border border-[#E2E6E2] px-3 py-2 text-xs font-semibold text-[#6E736E]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              </div>
            )}

            {activeTab === 'quickstart' && (
              <div className="space-y-5">
                <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#080C09]">1. Install the official npm SDK</p>
                    <code className="mt-1 block font-mono text-xs text-[#1CA045] font-semibold">
                      npm install pedxo-pay
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('npm', 'npm install pedxo-pay')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E2] bg-white px-3 py-1.5 text-xs font-semibold text-[#080C09]"
                  >
                    {copiedField === 'npm' ? <Check size={12} className="text-[#1CA045]" /> : <Copy size={12} />}
                    <span>{copiedField === 'npm' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#080C09]">
                      2. Backend: Create checkout session &amp; verify webhook
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy('server', serverSnippet)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1CA045] hover:underline"
                    >
                      {copiedField === 'server' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedField === 'server' ? 'Copied' : 'Copy snippet'}</span>
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-2xl bg-[#080C09] p-4 text-[11px] leading-relaxed text-[#E8F7ED] font-mono">
                    {serverSnippet}
                  </pre>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#080C09]">
                      3. Frontend: Redirect to Pedxo Wallet &amp; poll return page
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy('browser', browserSnippet)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1CA045] hover:underline"
                    >
                      {copiedField === 'browser' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedField === 'browser' ? 'Copied' : 'Copy snippet'}</span>
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-2xl bg-[#080C09] p-4 text-[11px] leading-relaxed text-[#E8F7ED] font-mono">
                    {browserSnippet}
                  </pre>
                </div>
              </div>
            )}

            {activeTab === 'sessions' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#6E736E]">
                    Recent checkout sessions for `{selectedMerchant.slug}`
                  </p>
                  <button
                    type="button"
                    onClick={() => loadMerchantActivity(selectedMerchant.slug)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1CA045] hover:underline"
                  >
                    <RefreshCw size={12} />
                    <span>Refresh</span>
                  </button>
                </div>

                {loadingDetails ? (
                  <p className="py-8 text-center text-xs text-[#6E736E]">Loading sessions...</p>
                ) : sessions.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6E736E]">
                    No checkout sessions created yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#F0F2F0] text-[10px] uppercase tracking-wider text-[#8A8F8A]">
                          <th className="py-2.5 pr-3">Order ID</th>
                          <th className="py-2.5 px-3">Description</th>
                          <th className="py-2.5 px-3">USD Amount</th>
                          <th className="py-2.5 px-3">Paid With</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 pl-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F2F0]">
                        {sessions.map((s) => (
                          <tr key={s.id}>
                            <td className="py-3 pr-3 font-mono font-semibold text-[#080C09]">
                              {s.merchant_order_id}
                            </td>
                            <td className="py-3 px-3 text-[#6E736E] max-w-[220px] truncate">
                              {s.description}
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#080C09]">
                              ${(s.usd_amount_minor / 100).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-[#6E736E]">
                              {s.paid_currency && s.paid_amount_minor != null
                                ? `${(s.paid_amount_minor / 100).toFixed(2)} ${s.paid_currency}`
                                : '—'}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  s.status === 'paid'
                                    ? 'bg-[#E8F7ED] text-[#1CA045]'
                                    : s.status === 'refunded'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-[#FAFBF9] text-[#6E736E]'
                                }`}
                              >
                                {s.status}
                              </span>
                            </td>
                            <td className="py-3 pl-3 text-right">
                              {s.status === 'paid' ? (
                                <button
                                  type="button"
                                  disabled={refundingId === s.id}
                                  onClick={() => handleRefund(s.id)}
                                  className="rounded-full border border-rose-200 px-3 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                >
                                  {refundingId === s.id ? 'Refunding...' : 'Refund'}
                                </button>
                              ) : (
                                <span className="text-[11px] text-[#8A8F8A]">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'webhooks' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-1.5">
                  <p className="text-xs font-semibold text-[#080C09]">
                    What is a Webhook?
                  </p>
                  <p className="text-xs text-[#6E736E] leading-relaxed">
                    A webhook is an optional URL on your backend server where Pedxo sends an automatic HTTPS POST notification whenever a customer finishes paying. If your site only redirects customers back to a thank-you page or checks payment status via the SDK, you don&apos;t need a webhook URL yet.
                  </p>
                </div>

                {!selectedMerchant.webhook_url ? (
                  <div className="rounded-xl border border-dashed border-[#E2E6E2] bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#080C09]">
                        No Webhook URL configured
                      </p>
                      <p className="text-xs text-[#6E736E] mt-0.5">
                        Add a webhook URL in API Keys &amp; Settings whenever you&apos;re ready to receive automatic server-to-server payment notifications.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('keys')}
                      className="shrink-0 rounded-full bg-[#080C09] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2420]"
                    >
                      Add Webhook URL
                    </button>
                  </div>
                ) : (
                  <>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#6E736E]">
                    Webhook deliveries to `{selectedMerchant.webhook_url}`
                  </p>
                  <button
                    type="button"
                    onClick={() => loadMerchantActivity(selectedMerchant.slug)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1CA045] hover:underline"
                  >
                    <RefreshCw size={12} />
                    <span>Refresh</span>
                  </button>
                </div>

                {loadingDetails ? (
                  <p className="py-8 text-center text-xs text-[#6E736E]">Loading webhooks...</p>
                ) : webhooks.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6E736E]">
                    No webhook events dispatched yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#F0F2F0] text-[10px] uppercase tracking-wider text-[#8A8F8A]">
                          <th className="py-2.5 pr-3">Event Type</th>
                          <th className="py-2.5 px-3">Session ID</th>
                          <th className="py-2.5 px-3">Attempts</th>
                          <th className="py-2.5 pl-3 text-right">Delivery Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F2F0]">
                        {webhooks.map((w) => (
                          <tr key={w.id}>
                            <td className="py-3 pr-3 font-mono font-semibold text-[#080C09]">
                              {w.type}
                            </td>
                            <td className="py-3 px-3 font-mono text-[#6E736E]">
                              {w.session_id || '—'}
                            </td>
                            <td className="py-3 px-3 text-[#6E736E]">{w.attempts}</td>
                            <td className="py-3 pl-3 text-right">
                              <span
                                className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  w.delivered
                                    ? 'bg-[#E8F7ED] text-[#1CA045]'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {w.delivered ? 'Delivered' : 'Retrying'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Register Business Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false)
          }}
        >
          <div className="relative w-full max-w-md rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="absolute right-5 top-5 rounded-full p-1.5 text-[#8A8F8A] hover:bg-[#F0F2F0]"
            >
              <X size={18} />
            </button>

            <h3 className="text-lg font-bold text-[#080C09]">Register Merchant App</h3>
            <p className="mt-1 text-xs text-[#6E736E]">
              Payments settle directly into your verified Pedxo Pay wallets.
            </p>

            {createError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateMerchant} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Business / App Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acme Marketplace"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Slug (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. acme-marketplace"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-mono text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Webhook URL (Optional — you can add this later)
                </label>
                <input
                  type="url"
                  placeholder="https://api.acmestore.com/webhooks/pedxo"
                  value={newWebhookUrl}
                  onChange={(e) => setNewWebhookUrl(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-mono text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-[#6E736E]">
                  Optional: a URL on your backend server that receives automatic notifications when a customer pays. Leave blank if you only want to redirect customers back to your site.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Allowed Return Origins (comma-separated)
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://acmestore.com"
                  value={newOriginsText}
                  onChange={(e) => setNewOriginsText(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-mono text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                />
                <p className="mt-1 text-[11px] text-[#6E736E]">
                  Your website URL(s) where customers are sent back after paying (e.g., https://acmestore.com).
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 rounded-full border border-[#E2E6E2] py-2.5 text-xs font-semibold text-[#080C09] hover:bg-[#F5F6F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 rounded-full bg-[#1CA045] py-2.5 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create & Get Keys'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
