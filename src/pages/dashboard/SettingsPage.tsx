import { useEffect, useMemo, useState } from 'react'
import {
  Lock,
  Fingerprint,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Mail,
  Phone,
  Copy,
  Check,
  ChevronDown,
  Search,
} from 'lucide-react'
import { getCountryDataList, getEmojiFlag, type TCountryCode } from 'countries-list'
import { api, type ApiUser, type CountryOption } from '../../services/api'
import { useDashboardStore } from '../../store/dashboard.store'
import { validateStrongPin } from '../../utils/credentialValidation'

const PHONE_LENGTH_HINTS: Record<string, { min: number; max: number }> = {
  NG: { min: 10, max: 10 },
  US: { min: 10, max: 10 },
  CA: { min: 10, max: 10 },
  GB: { min: 10, max: 10 },
  GH: { min: 9, max: 9 },
  KE: { min: 9, max: 9 },
  ZA: { min: 9, max: 9 },
  IN: { min: 10, max: 10 },
  FR: { min: 9, max: 9 },
  DE: { min: 7, max: 11 },
  AU: { min: 9, max: 9 },
  AE: { min: 9, max: 9 },
}

const FALLBACK_COUNTRY_LIST: CountryOption[] = getCountryDataList()
  .filter((c) => Array.isArray(c.phone) && c.phone.length > 0)
  .map((c) => {
    const code = c.iso2.toUpperCase()
    const hint = PHONE_LENGTH_HINTS[code]
    return {
      code,
      name: c.name,
      dialCode: `+${c.phone[0]}`,
      minLength: hint?.min ?? 6,
      maxLength: hint?.max ?? 12,
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name))

function safeFlagEmoji(code: string): string {
  try {
    return getEmojiFlag(code.toUpperCase() as TCountryCode) || '🌍'
  } catch {
    return '🌍'
  }
}

function splitPhoneNumber(
  raw: string | null | undefined,
  countries: CountryOption[],
): { countryCode: string; national: string } {
  const cleaned = (raw || '').trim().replace(/[\s\-().]/g, '')
  if (!cleaned) {
    return { countryCode: 'NG', national: '' }
  }
  if (cleaned.startsWith('+')) {
    const byDialLength = [...countries].sort(
      (a, b) => b.dialCode.length - a.dialCode.length,
    )
    const match = byDialLength.find((c) => cleaned.startsWith(c.dialCode))
    if (match) {
      return {
        countryCode: match.code,
        national: cleaned.slice(match.dialCode.length).replace(/\D/g, ''),
      }
    }
  }
  return {
    countryCode: 'NG',
    national: cleaned.replace(/\D/g, ''),
  }
}

function formatDisplayDob(iso?: string | null): string {
  if (!iso) return 'Not set'
  const parsed = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'security' | 'profile' | 'preferences'>('security')
  const [profile, setProfile] = useState<ApiUser | null>(null)
  const selectedCurrency = useDashboardStore((state) => state.selectedCurrency)
  const setSelectedCurrency = useDashboardStore((state) => state.setSelectedCurrency)
  const fetchDashboardData = useDashboardStore((state) => state.fetchDashboardData)

  // Profile & KYC state
  const [countriesList, setCountriesList] = useState<CountryOption[]>(FALLBACK_COUNTRY_LIST)
  const [editingSection, setEditingSection] = useState<'personal' | 'address' | 'contact' | null>(null)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [residentialAddress, setResidentialAddress] = useState('')
  const [countryOfResidence, setCountryOfResidence] = useState('')
  const [countrySearch, setCountrySearch] = useState('')
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false)
  const [phoneCountryCode, setPhoneCountryCode] = useState('NG')
  const [phoneNational, setPhoneNational] = useState('')
  const [copiedSupport, setCopiedSupport] = useState<'email' | 'phone' | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)

  const syncProfileForm = (u: ApiUser, countries = countriesList) => {
    setFirstName(u.first_name || '')
    setLastName(u.last_name || '')
    setDateOfBirth(u.date_of_birth || '')
    setResidentialAddress(u.residential_address || '')
    setCountryOfResidence(u.country_of_residence || '')
    setCountrySearch('')
    setCountryDropdownOpen(false)
    const split = splitPhoneNumber(u.phone_number, countries)
    setPhoneCountryCode(split.countryCode)
    setPhoneNational(split.national)
  }

  useEffect(() => {
    let active = true
    api
      .getCountries()
      .then((res) => {
        if (active && Array.isArray(res?.countries) && res.countries.length > 0) {
          setCountriesList(res.countries)
        }
      })
      .catch(() => {})

    api
      .getMe()
      .then((res) => {
        if (active && res?.user) {
          setProfile(res.user)
          syncProfileForm(res.user)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase()
    if (!q) return countriesList
    return countriesList.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.includes(q),
    )
  }, [countriesList, countrySearch])

  const selectedPhoneCountry = useMemo(
    () =>
      countriesList.find((c) => c.code === phoneCountryCode) ||
      countriesList.find((c) => c.code === 'NG') ||
      countriesList[0],
    [countriesList, phoneCountryCode],
  )

  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || profile?.email?.split('@')[0] || 'Pedxo User'
  const initials = (() => {
    const f = profile?.first_name?.[0] || ''
    const l = profile?.last_name?.[0] || ''
    if (f || l) return `${f}${l}`.toUpperCase()
    return (profile?.email?.[0] || 'U').toUpperCase()
  })()

  // Security States
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [pinSuccess, setPinSuccess] = useState<string | null>(null)
  const [pinError, setPinError] = useState<string | null>(null)
  const [savingPin, setSavingPin] = useState(false)

  const [biometricsEnabled, setBiometricsEnabled] = useState(true)
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true)

  const handleSaveProfileSection = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileError(null)
    setProfileSuccess(null)

    let payload: Parameters<typeof api.updateProfile>[0] = {}

    if (editingSection === 'personal') {
      payload = {
        first_name: firstName.trim() || undefined,
        last_name: lastName.trim() || undefined,
        date_of_birth: dateOfBirth.trim(),
      }
    } else if (editingSection === 'address') {
      const cleanAddress = residentialAddress.trim()
      const cleanCountry = countryOfResidence.trim()
      if (cleanAddress.length < 5) {
        setProfileError('Please enter a valid residential address (at least 5 characters).')
        return
      }
      const matchedCountry = countriesList.find(
        (c) => c.name.toLowerCase() === cleanCountry.toLowerCase(),
      )
      if (!matchedCountry) {
        setProfileError('Please select a valid country of residence from the list.')
        return
      }
      payload = {
        residential_address: cleanAddress,
        country_of_residence: matchedCountry.name,
      }
    } else if (editingSection === 'contact') {
      const rawDigits = phoneNational.replace(/\D/g, '')
      if (!rawDigits) {
        setProfileError('Please enter your phone number.')
        return
      }
      const minLen = selectedPhoneCountry?.minLength ?? 6
      const maxLen = selectedPhoneCountry?.maxLength ?? 12
      const normalizedNational =
        rawDigits.startsWith('0') && rawDigits.length > minLen
          ? rawDigits.slice(1)
          : rawDigits
      if (normalizedNational.length < minLen || normalizedNational.length > maxLen) {
        const expected = minLen === maxLen ? `${minLen}` : `${minLen}-${maxLen}`
        setProfileError(
          `Invalid phone number for ${selectedPhoneCountry?.name || 'selected country'} (${selectedPhoneCountry?.dialCode || ''}). Enter ${expected} digits.`,
        )
        return
      }
      const fullE164 = `${selectedPhoneCountry?.dialCode || '+234'}${normalizedNational}`
      if (!/^\+[1-9]\d{6,14}$/.test(fullE164)) {
        setProfileError('Please enter a valid international phone number.')
        return
      }
      payload = {
        phone_number: fullE164,
      }
    }

    setSavingProfile(true)
    try {
      const res = await api.updateProfile(payload)
      if (res?.user) {
        setProfile(res.user)
        syncProfileForm(res.user)
      }
      setEditingSection(null)
      setProfileSuccess(
        res?.user?.kyc_completed
          ? 'Profile & KYC details saved and verified.'
          : 'Profile details updated.',
      )
      fetchDashboardData()
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to save profile details.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleCopySupport = async (type: 'email' | 'phone', value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedSupport(type)
      setTimeout(() => setCopiedSupport((prev) => (prev === type ? null : prev)), 2000)
    } catch {
      // Clipboard API unavailable
    }
  }

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault()
    setPinError(null)
    setPinSuccess(null)

    if (!profile || typeof profile.has_pin !== 'boolean') {
      setPinError('Account details are unavailable. Please reload the page.')
      return
    }
    if (profile.has_pin && !/^\d{4,6}$/.test(currentPin)) {
      setPinError('Enter your current transaction PIN.')
      return
    }

    const pinValidationError = validateStrongPin(newPin)
    if (pinValidationError) {
      setPinError(pinValidationError)
      return
    }

    if (newPin !== confirmPin) {
      setPinError('PIN confirmation does not match.')
      return
    }

    setSavingPin(true)
    try {
      await api.setPin(newPin, profile.has_pin ? currentPin : undefined)
      setProfile({ ...profile, has_pin: true })
      setPinSuccess('Your 6-digit transaction PIN has been updated successfully.')
      setCurrentPin('')
      setNewPin('')
      setConfirmPin('')
    } catch (err: unknown) {
      setPinError(err instanceof Error ? err.message : 'Failed to update PIN.')
    } finally {
      setSavingPin(false)
    }
  }

  return (
    <div className="dashboard-page min-h-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#080C09]">
          Settings & Security
        </h1>
        <p className="mt-1 text-xs text-[#6E736E]">
          Manage your transaction PIN, multi-currency settings, biometrics, and profile preferences.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex rounded-full bg-white border border-[#E2E6E2] p-1 w-fit">
        {[
          { id: 'security', label: 'Security & PIN' },
          { id: 'profile', label: 'Profile & KYC' },
          { id: 'preferences', label: 'Preferences' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-[#080C09] text-white shadow-sm'
                : 'text-[#6E736E] hover:text-[#080C09]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Change PIN Card */}
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F]">
            <div className="flex items-center gap-2.5 text-[#080C09] mb-1">
              <Lock size={18} className="text-[#1CA045]" />
              <h2 className="text-base font-bold">6-Digit Transaction PIN</h2>
            </div>
            <p className="text-xs text-[#6E736E] max-w-xl mb-6">
              Your transaction PIN authorizes all checkouts, internal transfers, and withdrawals.
            </p>

            {pinSuccess && (
              <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{pinSuccess}</span>
              </div>
            )}

            {pinError && (
              <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            <form onSubmit={handleUpdatePin} className="max-w-md space-y-4">
              {profile?.has_pin && (
                <div>
                  <label htmlFor="current-pin" className="block text-xs font-semibold text-[#080C09] mb-1">
                    Current Transaction PIN
                  </label>
                  <input
                    id="current-pin"
                    type="password"
                    minLength={4}
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-center text-lg font-mono tracking-widest text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  New 6-Digit PIN
                </label>
                <input
                  type="password"
                  maxLength={6}
                  inputMode="numeric"
                  required
                  placeholder="••••••"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-center text-lg font-mono tracking-widest text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#080C09] mb-1">
                  Confirm New PIN
                </label>
                <input
                  type="password"
                  maxLength={6}
                  inputMode="numeric"
                  required
                  placeholder="••••••"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-center text-lg font-mono tracking-widest text-[#080C09] outline-none transition focus:border-[#1CA045] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingPin}
                className="rounded-full bg-[#1CA045] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#005F21] transition"
              >
                {savingPin ? 'Updating PIN...' : 'Save New PIN'}
              </button>
            </form>
          </div>

          {/* Biometrics & 2FA Card */}
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8F7ED] text-[#1CA045]">
                  <Fingerprint size={20} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#080C09]">Biometric Checkout</h4>
                  <p className="text-[11px] text-[#6E736E]">
                    Allow FaceID or fingerprint authorization on supported mobile and desktop browsers.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setBiometricsEnabled(!biometricsEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                  biometricsEnabled ? 'bg-[#1CA045]' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                    biometricsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="border-t border-[#F0F2F0] pt-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Smartphone size={20} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#080C09]">Two-Factor Authentication (2FA)</h4>
                  <p className="text-[11px] text-[#6E736E]">
                    Require an authenticator app code for new device logins and large payouts.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                  twoFactorEnabled ? 'bg-[#1CA045]' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                    twoFactorEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-5">
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#141A15] text-lg font-bold text-white">
                  {initials}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#080C09]">{fullName}</h3>
                  <p className="text-xs text-[#6E736E]">{profile?.email || '—'}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F7ED] px-2.5 py-0.5 text-[10px] font-bold text-[#1CA045]">
                      <ShieldCheck size={11} />
                      <span>{profile?.email_verified ? 'Email Verified' : 'Standard Account'}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        profile?.kyc_completed
                          ? 'bg-[#E8F7ED] text-[#1CA045]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      <CheckCircle2 size={11} />
                      <span>{profile?.kyc_completed ? 'KYC Completed' : 'KYC Incomplete'}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {profileSuccess && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {profileError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                <span>{profileError}</span>
              </div>
            )}

            <div className="border-t border-[#F0F2F0] pt-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                <span className="text-[#8A8F8A]">Customer ID</span>
                <p className="mt-1 font-mono font-bold text-[#080C09]">
                  {profile?.id ? `PDX-${profile.id}` : '—'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                <span className="text-[#8A8F8A]">Transaction PIN</span>
                <p className="mt-1 font-bold text-[#080C09]">
                  {profile?.has_pin ? 'Configured' : 'Not set'}
                </p>
              </div>
            </div>
          </div>

          {/* PERSONAL DETAILS */}
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                Personal Details
              </h4>
              {editingSection !== 'personal' && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileError(null)
                    setProfileSuccess(null)
                    setEditingSection('personal')
                  }}
                  className="text-xs font-semibold text-[#1CA045] hover:underline"
                >
                  Edit
                </button>
              )}
            </div>

            {editingSection === 'personal' ? (
              <form onSubmit={handleSaveProfileSection} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[#080C09] mb-1">First name</label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#080C09] mb-1">Last name</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#080C09] mb-1">Date of birth</label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    className="w-full max-w-xs rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-full bg-[#1CA045] px-5 py-2 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (profile) syncProfileForm(profile)
                      setEditingSection(null)
                    }}
                    className="rounded-full border border-[#E2E6E2] px-4 py-2 text-xs font-semibold text-[#6E736E]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-3 text-xs">
                <div>
                  <span className="text-[#8A8F8A]">Full name</span>
                  <p className="mt-0.5 font-semibold text-[#080C09]">{fullName}</p>
                </div>
                <div>
                  <span className="text-[#8A8F8A]">Date of birth</span>
                  <p className="mt-0.5 font-semibold text-[#080C09]">
                    {formatDisplayDob(profile?.date_of_birth)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* RESIDENTIAL ADDRESS */}
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                Residential Address
              </h4>
              {editingSection !== 'address' && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileError(null)
                    setProfileSuccess(null)
                    setEditingSection('address')
                  }}
                  className="text-xs font-semibold text-[#1CA045] hover:underline"
                >
                  Edit
                </button>
              )}
            </div>

            {editingSection === 'address' ? (
              <form onSubmit={handleSaveProfileSection} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-[#080C09] mb-1">Address</label>
                  <input
                    type="text"
                    minLength={5}
                    placeholder="e.g. 123 Main Street, Lekki, Lagos"
                    value={residentialAddress}
                    onChange={(e) => setResidentialAddress(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                  />
                  <p className="mt-1 text-[11px] text-[#8A8F8A]">
                    Enter your full street address (at least 5 characters).
                  </p>
                </div>
                <div className="relative max-w-sm">
                  <label className="block font-semibold text-[#080C09] mb-1">
                    Country of residence
                  </label>
                  <button
                    type="button"
                    onClick={() => setCountryDropdownOpen((open) => !open)}
                    className="flex w-full items-center justify-between rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-left text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                  >
                    <span className="truncate font-medium">
                      {(() => {
                        const selected = countriesList.find(
                          (c) => c.name.toLowerCase() === countryOfResidence.trim().toLowerCase(),
                        )
                        return selected
                          ? `${safeFlagEmoji(selected.code)} ${selected.name}`
                          : 'Select country of residence'
                      })()}
                    </span>
                    <ChevronDown size={15} className="text-[#8A8F8A] shrink-0" />
                  </button>

                  {countryDropdownOpen && (
                    <div className="absolute left-0 right-0 z-20 mt-1.5 rounded-2xl border border-[#E2E6E2] bg-white shadow-lg overflow-hidden">
                      <div className="flex items-center gap-2 border-b border-[#F0F2F0] px-3 py-2">
                        <Search size={14} className="text-[#8A8F8A] shrink-0" />
                        <input
                          type="text"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder="Search country..."
                          className="w-full bg-transparent text-xs text-[#080C09] outline-none"
                          autoFocus
                        />
                      </div>
                      <div className="max-h-52 overflow-y-auto py-1">
                        {filteredCountries.length === 0 ? (
                          <p className="px-3 py-2 text-[11px] text-[#8A8F8A]">No matching country</p>
                        ) : (
                          filteredCountries.map((country) => (
                            <button
                              key={country.code}
                              type="button"
                              onClick={() => {
                                setCountryOfResidence(country.name)
                                setCountryDropdownOpen(false)
                                setCountrySearch('')
                              }}
                              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-[#FAFBF9] ${
                                countryOfResidence.toLowerCase() === country.name.toLowerCase()
                                  ? 'bg-[#E8F7ED] font-semibold text-[#1CA045]'
                                  : 'text-[#080C09]'
                              }`}
                            >
                              <span>{safeFlagEmoji(country.code)}</span>
                              <span className="truncate">{country.name}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-full bg-[#1CA045] px-5 py-2 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (profile) syncProfileForm(profile)
                      setEditingSection(null)
                    }}
                    className="rounded-full border border-[#E2E6E2] px-4 py-2 text-xs font-semibold text-[#6E736E]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-3 text-xs">
                <div>
                  <span className="text-[#8A8F8A]">Address</span>
                  <p className="mt-0.5 font-semibold text-[#080C09]">
                    {profile?.residential_address || 'Not set'}
                  </p>
                </div>
                <div>
                  <span className="text-[#8A8F8A]">Country of residence</span>
                  <p className="mt-0.5 font-semibold text-[#080C09]">
                    {profile?.country_of_residence || 'Not set'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* CONTACT DETAILS */}
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#8A8F8A]">
                Contact Details
              </h4>
              {editingSection !== 'contact' && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileError(null)
                    setProfileSuccess(null)
                    setEditingSection('contact')
                  }}
                  className="text-xs font-semibold text-[#1CA045] hover:underline"
                >
                  Edit
                </button>
              )}
            </div>

            {editingSection === 'contact' ? (
              <form onSubmit={handleSaveProfileSection} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-[#080C09] mb-1">Email address</label>
                  <input
                    type="email"
                    disabled
                    value={profile?.email || ''}
                    className="w-full rounded-xl border border-[#E2E6E2] bg-gray-100 px-4 py-2.5 text-[#6E736E] cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#080C09] mb-1">Phone number</label>
                  <div className="flex flex-col sm:flex-row gap-2 max-w-md">
                    <select
                      aria-label="Country calling code"
                      value={phoneCountryCode}
                      onChange={(e) => setPhoneCountryCode(e.target.value)}
                      className="sm:w-44 rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-3 py-2.5 text-xs font-semibold text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    >
                      {countriesList.map((country) => (
                        <option key={country.code} value={country.code}>
                          {safeFlagEmoji(country.code)} {country.code} ({country.dialCode})
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={(selectedPhoneCountry?.maxLength ?? 12) + 1}
                      placeholder={
                        phoneCountryCode === 'NG' ? '8026234068' : 'Enter phone digits'
                      }
                      value={phoneNational}
                      onChange={(e) =>
                        setPhoneNational(e.target.value.replace(/\D/g, ''))
                      }
                      className="flex-1 rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-[#080C09] outline-none focus:border-[#1CA045] focus:bg-white"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#8A8F8A]">
                    {selectedPhoneCountry
                      ? `Expected ${
                          selectedPhoneCountry.minLength === selectedPhoneCountry.maxLength
                            ? selectedPhoneCountry.minLength
                            : `${selectedPhoneCountry.minLength}-${selectedPhoneCountry.maxLength}`
                        } digits for ${selectedPhoneCountry.name} (${selectedPhoneCountry.dialCode}).`
                      : 'Select your country code and enter digits only.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-full bg-[#1CA045] px-5 py-2 text-xs font-semibold text-white hover:bg-[#005F21] disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (profile) syncProfileForm(profile)
                      setEditingSection(null)
                    }}
                    className="rounded-full border border-[#E2E6E2] px-4 py-2 text-xs font-semibold text-[#6E736E]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4 space-y-3 text-xs">
                <div>
                  <span className="text-[#8A8F8A]">Email address</span>
                  <p className="mt-0.5 font-semibold text-[#080C09]">{profile?.email || '—'}</p>
                </div>
                <div>
                  <span className="text-[#8A8F8A]">Phone number</span>
                  <p className="mt-0.5 font-semibold text-[#080C09]">
                    {profile?.phone_number || 'Not set'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'preferences' && (
        <div className="space-y-5">
          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-6">
            <div>
              <h3 className="text-base font-bold text-[#080C09] mb-1">Default Payment Wallet</h3>
              <p className="text-xs text-[#6E736E] mb-4">
                Select your primary wallet for your dashboard balance, FX converter, and one-click checkout quotes.
              </p>
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as any)}
                className="w-full max-w-xs rounded-xl border border-[#E2E6E2] bg-[#FAFBF9] px-4 py-2.5 text-xs font-semibold text-[#080C09] outline-none"
              >
                <option value="NGN">🇳🇬 Nigerian Naira (NGN)</option>
                <option value="USD">🇺🇸 US Dollar (USD)</option>
                <option value="GBP">🇬🇧 British Pound (GBP)</option>
                <option value="EUR">🇪🇺 Euro (EUR)</option>
                <option value="USDT">🪙 Tether (USDT)</option>
                <option value="USDC">🪙 USD Coin (USDC)</option>
              </select>
            </div>
          </div>

          <div className="rounded-[28px] border border-[#E2E6E2] bg-white p-6 md:p-8 shadow-[0px_8px_24px_-8px_#080C091F] space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#080C09] mb-1">Customer Support</h3>
              <p className="text-xs text-[#6E736E]">
                Need help with your wallet, transfers, or verification? Reach out to PedxoPay support anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7ED] text-[#1CA045]">
                    <Mail size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[#8A8F8A]">Support Email</span>
                    <a
                      href="mailto:developer@pedxo.com"
                      className="mt-0.5 block break-all font-semibold text-[#080C09] hover:text-[#1CA045] hover:underline"
                    >
                      developer@pedxo.com
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopySupport('email', 'developer@pedxo.com')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#080C09] hover:bg-[#FAFBF9] shrink-0"
                >
                  {copiedSupport === 'email' ? (
                    <>
                      <Check size={12} className="text-[#1CA045]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} className="text-[#6E736E]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7ED] text-[#1CA045]">
                    <Phone size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[#8A8F8A]">Contact Phone</span>
                    <a
                      href="tel:+2349035364620"
                      className="mt-0.5 block break-all font-semibold text-[#080C09] hover:text-[#1CA045] hover:underline"
                    >
                      +2349035364620
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopySupport('phone', '+2349035364620')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6E2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#080C09] hover:bg-[#FAFBF9] shrink-0"
                >
                  {copiedSupport === 'phone' ? (
                    <>
                      <Check size={12} className="text-[#1CA045]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} className="text-[#6E736E]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
