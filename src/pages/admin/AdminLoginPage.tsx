import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Lock, ShieldCheck, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { adminApi } from '../../services/api'
import Logo from '../../components/ui/Logo'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your admin email and password.')
      return
    }
    setLoading(true)
    try {
      await adminApi.login(email.trim().toLowerCase(), password)
      navigate('/admin', { replace: true })
    } catch (err: any) {
      setError(err?.message || 'Invalid admin credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#080C09] text-white flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111713] p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <Logo />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck size={13} />
            Admin Portal
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight">Administrator Sign In</h1>
        <p className="mt-1 text-xs text-gray-400">
          Isolated operator authentication — separate from customer wallet accounts.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              Admin Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@pedxo.com"
              className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-white/15 bg-black/40 px-4 py-3 pr-11 text-sm text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-3 text-gray-400 hover:text-white"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-full bg-[#1CA045] py-3.5 text-sm font-semibold text-white hover:bg-[#17873a] disabled:opacity-60 transition"
          >
            <Lock size={15} />
            <span>{loading ? 'Authenticating...' : 'Sign in to Admin'}</span>
            <ArrowRight size={15} />
          </button>
        </form>
      </div>
    </main>
  )
}
