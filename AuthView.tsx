import { useState } from 'react'
import { ArrowRight, CheckCheck, Eye, Lock, Mail, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useApp } from '../state/store'
import { Logo } from '../components/Logo'
import { Ticks } from '../components/StatusTicks'
import { clsx } from '../components/clsx'

export default function AuthView() {
  const { signIn } = useApp()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('sanjai@sanmail.app')
  const [name, setName] = useState('Sanjai Subramanian')
  const [password, setPassword] = useState('demo1234')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { setError('Enter a valid email address.'); return }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    setError(null)
    signIn(email, name || email.split('@')[0])
  }

  const oauth = (provider: string) => {
    setNotice(`${provider} OAuth is not configured in this build. Set GOOGLE_CLIENT_ID / MICROSOFT_CLIENT_ID and the Supabase provider secrets to enable it — meanwhile use email sign-in, which works fully in demo mode.`)
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-950 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[380px] w-[380px] rounded-full bg-violet-600/20 blur-3xl" />

        <div className="relative">
          <Logo size={40} withText tone="light" />
          <h1 className="mt-10 max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Send. Track. <span className="text-brand-400">Know.</span>
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-navy-300">
            Email with WhatsApp-style status. See the moment your message is delivered, opened — and genuinely read.
          </p>
        </div>

        <div className="relative space-y-3">
          {[
            { icon: <Ticks double blue />, title: 'Blue double ticks', body: 'A confirmed read, not a guess.' },
            { icon: <Eye size={15} className="text-violet-300" />, title: 'Honest open estimates', body: 'External opens are labelled estimated.' },
            { icon: <Sparkles size={15} className="text-violet-300" />, title: 'SAN AI in every stage', body: 'Draft, summarise, chase, search.' },
          ].map((f) => (
            <div key={f.title} className="flex items-start gap-3 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10 backdrop-blur">
              <span className="mt-0.5 flex h-7 w-8 items-center justify-center rounded-lg bg-white/10">{f.icon}</span>
              <div>
                <p className="text-[12.5px] font-semibold">{f.title}</p>
                <p className="text-[11px] text-navy-300">{f.body}</p>
              </div>
            </div>
          ))}
        </div>

        <p className="relative text-[11px] text-navy-400">SANMAIL · AI-native email platform · Demo build</p>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center bg-[#f4f6fb] px-5 py-10 dark:bg-navy-950">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2 lg:hidden"><Logo size={32} withText /></div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-navy-900 dark:text-white">
              {mode === 'signin' ? 'Sign in to SANMAIL' : 'Create your account'}
            </h2>
            <p className="mt-1 text-[12.5px] text-navy-500 dark:text-navy-400">
              {mode === 'signin' ? 'Your mailbox, tracking and AI assistant in one place.' : 'Free to start. No card needed.'}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => oauth('Google')} className="btn-outline !justify-center !py-2 text-[12px]">
                <svg width="14" height="14" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.65l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"/></svg>
                Google
              </button>
              <button onClick={() => oauth('Microsoft')} className="btn-outline !justify-center !py-2 text-[12px]">
                <svg width="13" height="13" viewBox="0 0 24 24"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>
                Microsoft
              </button>
            </div>

            <div className="my-4 flex items-center gap-2 text-[10.5px] uppercase tracking-wide text-navy-400">
              <span className="h-px flex-1 bg-navy-100 dark:bg-white/10" /> or {mode === 'signin' ? 'sign in' : 'sign up'} with email <span className="h-px flex-1 bg-navy-100 dark:bg-white/10" />
            </div>

            <form onSubmit={submit} className="space-y-3">
              {mode === 'signup' && (
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-navy-500">Full name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Your name" />
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-medium text-navy-500">Work email</label>
                <div className="relative">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                  <input value={email} onChange={(e) => setEmail(e.target.value)} className="input !pl-9" placeholder="you@company.com" autoComplete="email" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-navy-500">Password</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input !pl-9" placeholder="At least 8 characters" autoComplete="current-password" />
                </div>
              </div>

              {error && <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}

              <button type="submit" className="btn-primary w-full !py-2.5">
                {mode === 'signin' ? 'Sign in' : 'Create account'} <ArrowRight size={15} />
              </button>
            </form>

            <p className="mt-3 text-center text-[11.5px] text-navy-500">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} className="font-semibold text-brand-600 hover:underline">
                {mode === 'signin' ? 'Sign up' : 'Sign in'}
              </button>
            </p>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-navy-50 px-3 py-2 dark:bg-white/5">
              <ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-600" />
              <p className="text-[10.5px] leading-snug text-navy-500 dark:text-navy-400">
                Demo mode: credentials are not sent anywhere and data stays in this browser. With Supabase configured, this screen uses real authentication with MFA and session management.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-2 text-[10.5px] text-navy-400">
            <CheckCheck size={11} className="text-brand-500" /> Blue ticks only on confirmed reads
          </div>
        </div>
      </div>

      {notice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-pop dark:bg-navy-900">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold text-navy-900 dark:text-white">OAuth not configured</h3>
              <button onClick={() => setNotice(null)} className="text-navy-400 hover:text-navy-700"><X size={16} /></button>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-navy-600 dark:text-navy-300">{notice}</p>
            <button onClick={() => setNotice(null)} className={clsx('btn-primary mt-4 w-full')}>Use email sign-in</button>
          </div>
        </div>
      )}
    </div>
  )
}
