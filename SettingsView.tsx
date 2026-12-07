import { useState } from 'react'
import {
  Bell, CheckCheck, ChevronDown, Database, Download, Eye, KeyRound, Palette, RefreshCw,
  Settings as Cog, Shield, Sparkles, Trash2, User, Workflow, Plug, AlertCircle, Check, X,
} from 'lucide-react'
import { useApp } from '../state/store'
import { Switch } from '../components/ui'
import { clsx } from '../components/clsx'
import { BUILD } from '../lib/build'
import { bytes } from '../lib/format'

type Tab = 'account' | 'tracking' | 'notifications' | 'productivity' | 'integrations' | 'data'

const TABS: { key: Tab; label: string; icon: typeof User }[] = [
  { key: 'account', label: 'Account', icon: User },
  { key: 'tracking', label: 'Tracking & receipts', icon: Eye },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'productivity', label: 'Productivity', icon: Workflow },
  { key: 'integrations', label: 'Integrations', icon: Plug },
  { key: 'data', label: 'Data & privacy', icon: Shield },
]

export default function SettingsView() {
  const { state, updateSettings, resetDemo } = useApp()
  const [tab, setTab] = useState<Tab>('account')
  const [confirmReset, setConfirmReset] = useState(false)
  const s = state.settings

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ emails: state.emails, contacts: state.contacts, settings: state.settings }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'sanmail-export.json'; a.click()
    URL.revokeObjectURL(url)
  }

  const integrations = [
    { key: 'Supabase (database, auth, storage, realtime)', status: state.integration.supabase, env: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'], note: 'Run supabase/schema.sql, then set these in Netlify → Environment.' },
    { key: `Email sending — ${state.integration.emailProviderName}`, status: state.integration.emailProvider, env: ['EMAIL_PROVIDER', 'EMAIL_API_KEY', 'EMAIL_FROM'], note: 'Verify your sending domain (SPF, DKIM, DMARC) before the first send.' },
    { key: `AI provider — ${state.integration.aiProviderName}`, status: state.integration.aiProvider, env: ['AI_PROVIDER', 'AI_API_KEY', 'AI_MODEL'], note: 'Server-side only. The key is never sent to the browser.' },
    { key: 'Inbound email webhook', status: state.integration.inboundWebhook, env: ['INBOUND_WEBHOOK_SECRET'], note: 'Point your provider\'s inbound route at /.netlify/functions/inbound-email.' },
    { key: 'Attachment storage', status: state.integration.storage, env: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'], note: 'Private bucket with per-user policies; signed URLs only.' },
  ] as const

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#f4f6fb] dark:bg-navy-950">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <header>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-navy-900 dark:text-white"><Cog size={20} className="text-navy-500" /> Settings</h1>
          <p className="mt-1 text-[12.5px] text-navy-500 dark:text-navy-400">Tracking defaults, notifications, integrations and privacy.</p>
        </header>

        <div className="mt-4 flex gap-1 overflow-x-auto pb-1">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={clsx('flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-medium transition',
                tab === key ? 'bg-white text-navy-900 shadow-sm ring-1 ring-navy-100 dark:bg-navy-800 dark:text-white dark:ring-white/10' : 'text-navy-500 hover:bg-white/60 dark:text-navy-400 dark:hover:bg-white/5')}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        <div className="mt-3 space-y-3">
          {tab === 'account' && (
            <>
              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Profile</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">Name</label><input defaultValue={state.session?.name} className="input" /></div>
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">Email</label><input defaultValue={state.session?.email} className="input" readOnly /></div>
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">Time zone</label><input defaultValue={s.workingHours.timezone} className="input" readOnly /></div>
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">Language</label>
                    <select value={s.language} onChange={(e) => updateSettings({ language: e.target.value })} className="input">
                      <option value="en">English</option><option value="hi">हिन्दी</option><option value="ta">தமிழ்</option><option value="te">తెలుగు</option>
                    </select>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Palette size={14} className="text-navy-400" />
                  <span className="text-[11.5px] text-navy-600 dark:text-navy-300">Appearance</span>
                  <div className="ml-auto flex gap-1">
                    {(['light', 'dark'] as const).map((t) => (
                      <button key={t} onClick={() => updateSettings({ theme: t })} className={clsx('rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize', s.theme === t ? 'bg-navy-900 text-white dark:bg-brand-600' : 'bg-navy-100 text-navy-600 dark:bg-white/10 dark:text-navy-300')}>{t}</button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Connected accounts</h2>
                <ul className="mt-2.5 space-y-2">
                  {state.accounts.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-xl bg-navy-50/70 px-3 py-2 dark:bg-white/5">
                      <span className={clsx('flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-bold', a.status === 'connected' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}>
                        {a.label.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-medium text-navy-800 dark:text-navy-100">{a.address}</p>
                        <p className="text-[10.5px] text-navy-400">{a.provider.toUpperCase()} · {a.status === 'connected' ? 'connected' : 'needs OAuth setup'}</p>
                      </div>
                      {a.status === 'connected' ? <Check size={14} className="text-emerald-500" /> : <AlertCircle size={14} className="text-amber-500" />}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10.5px] leading-snug text-navy-400">Adding a Gmail or Microsoft 365 mailbox requires OAuth client credentials; until then that account stays in “needs setup” rather than pretending to be connected.</p>
              </section>
            </>
          )}

          {tab === 'tracking' && (
            <>
              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Defaults for new email</h2>
                <div className="mt-3 space-y-3">
                  <Row label="Request read receipt" hint="SANMAIL recipients confirm explicitly. External recipients may ignore it.">
                    <Switch checked={s.readReceiptDefault} onChange={(v) => updateSettings({ readReceiptDefault: v })} label="Request read receipt" />
                  </Row>
                  <Row label="Open tracking (disclosed)" hint="Adds a tracking pixel. Opens are shown as estimated, never as a read.">
                    <Switch checked={s.openTrackingDefault} onChange={(v) => updateSettings({ openTrackingDefault: v })} label="Open tracking" />
                  </Row>
                  <Row label="Undo send window" hint="Seconds to cancel a message after sending.">
                    <select value={s.undoSeconds} onChange={(e) => updateSettings({ undoSeconds: Number(e.target.value) })} className="input !w-auto !py-1 !text-[11.5px]">
                      {[0, 5, 8, 10, 15, 30].map((n) => <option key={n} value={n}>{n ? `${n}s` : 'Off'}</option>)}
                    </select>
                  </Row>
                </div>
              </section>

              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Receiving read receipts</h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-navy-500 dark:text-navy-400">
                  When someone asks for a read receipt on an email you open, decide whether SANMAIL sends it automatically.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(['auto', 'ask', 'never'] as const).map((v) => (
                    <button key={v} onClick={() => updateSettings({ autoReadReceipts: v })} className={clsx('rounded-xl px-3 py-2 text-[11.5px] font-medium capitalize ring-1 transition', s.autoReadReceipts === v ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-navy-600 ring-navy-200 dark:bg-navy-900 dark:text-navy-300 dark:ring-white/10')}>
                      {v === 'auto' ? 'Send automatically' : v === 'ask' ? 'Ask me each time' : 'Never send'}
                    </button>
                  ))}
                </div>
                <div className="mt-3 rounded-xl bg-navy-50 p-3 dark:bg-white/5">
                  <p className="text-[11px] font-semibold text-navy-700 dark:text-navy-200">How blue ticks are earned</p>
                  <ul className="mt-1 space-y-1 text-[10.5px] leading-snug text-navy-500 dark:text-navy-400">
                    <li>• SANMAIL → SANMAIL: the recipient confirms reading, the sender sees blue double ticks instantly.</li>
                    <li>• External recipients: a standard read-receipt request is sent; a returned receipt turns ticks blue.</li>
                    <li>• A tracking-pixel load is shown as an estimated open with an eye icon — never as a read.</li>
                  </ul>
                </div>
              </section>
            </>
          )}

          {tab === 'notifications' && (
            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Notify me about</h2>
              <div className="mt-3 space-y-3">
                {([
                  ['incoming', 'New incoming email'],
                  ['delivered', 'Delivery confirmation'],
                  ['opened', 'Estimated opens'],
                  ['read', 'Confirmed reads (blue ticks)'],
                  ['replies', 'New replies'],
                  ['followUps', 'Follow-up reminders'],
                  ['aiSummary', 'SAN AI daily summary'],
                ] as const).map(([key, label]) => (
                  <Row key={key} label={label}>
                    <Switch checked={s.notifications[key]} onChange={(v) => updateSettings({ notifications: { ...s.notifications, [key]: v } })} label={label} />
                  </Row>
                ))}
                <Row label="Do not disturb" hint="Silences all notifications until you turn it off.">
                  <Switch checked={s.notifications.dnd} onChange={(v) => updateSettings({ notifications: { ...s.notifications, dnd: v } })} label="Do not disturb" />
                </Row>
              </div>
              <p className="mt-3 text-[10.5px] text-navy-400">Browser push notifications require the Push API permission and a service worker — available once deployed over HTTPS.</p>
            </section>
          )}

          {tab === 'productivity' && (
            <>
              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Working hours</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">Start</label><input type="time" value={s.workingHours.start} onChange={(e) => updateSettings({ workingHours: { ...s.workingHours, start: e.target.value } })} className="input" /></div>
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">End</label><input type="time" value={s.workingHours.end} onChange={(e) => updateSettings({ workingHours: { ...s.workingHours, end: e.target.value } })} className="input" /></div>
                  <div><label className="mb-1 block text-[11px] font-medium text-navy-500">Time zone</label><input value={s.workingHours.timezone} onChange={(e) => updateSettings({ workingHours: { ...s.workingHours, timezone: e.target.value } })} className="input" /></div>
                </div>
              </section>

              <section className="card p-4">
                <Row label="Out-of-office auto-reply" hint="Replies once per sender while enabled.">
                  <Switch checked={s.outOfOffice.enabled} onChange={(v) => updateSettings({ outOfOffice: { ...s.outOfOffice, enabled: v } })} label="Out of office" />
                </Row>
                {s.outOfOffice.enabled && (
                  <textarea
                    value={s.outOfOffice.message}
                    onChange={(e) => updateSettings({ outOfOffice: { ...s.outOfOffice, message: e.target.value } })}
                    rows={3}
                    placeholder="I'm away until Monday and will reply when I'm back."
                    className="input mt-2 resize-none"
                  />
                )}
              </section>

              <section className="card p-4">
                <Row label="Simulate peer activity (demo only)" hint="Makes SANMAIL-to-SANMAIL recipients confirm reads and reply, so the blue-tick flow is visible end to end.">
                  <Switch checked={s.simulatePeers} onChange={(v) => updateSettings({ simulatePeers: v })} label="Simulate peer activity" />
                </Row>
              </section>

              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Templates &amp; signatures</h2>
                <ul className="mt-2 space-y-1.5">
                  {state.templates.map((t) => (
                    <li key={t.id} className="flex items-center gap-2 rounded-lg bg-navy-50/70 px-2.5 py-1.5 text-[11.5px] dark:bg-white/5">
                      <Sparkles size={11} className="text-violet-500" />
                      <span className="font-medium text-navy-800 dark:text-navy-100">{t.name}</span>
                      <span className="ml-auto text-[10px] text-navy-400">{t.category}</span>
                    </li>
                  ))}
                  {state.signatures.map((sig) => (
                    <li key={sig.id} className="flex items-center gap-2 rounded-lg bg-navy-50/70 px-2.5 py-1.5 text-[11.5px] dark:bg-white/5">
                      <KeyRound size={11} className="text-navy-400" />
                      <span className="font-medium text-navy-800 dark:text-navy-100">{sig.name} signature</span>
                      {sig.id === s.signatureId && <span className="ml-auto rounded bg-brand-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">default</span>}
                      {sig.id !== s.signatureId && <button onClick={() => updateSettings({ signatureId: sig.id })} className="ml-auto text-[10px] text-brand-600 hover:underline">Use</button>}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {tab === 'integrations' && (
            <>
              <section className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3 dark:border-white/5">
                  <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Service status</h2>
                  <span className={clsx('chip', state.integration.mode === 'demo' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300')}>
                    {state.integration.mode === 'demo' ? 'Demo mode' : 'Live mode'}
                  </span>
                </div>
                <ul className="divide-y divide-navy-50 dark:divide-white/5">
                  {integrations.map((i) => (
                    <li key={i.key} className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={clsx('h-2 w-2 rounded-full', i.status === 'configured' ? 'bg-emerald-500' : 'bg-navy-300 dark:bg-navy-600')} />
                        <p className="text-[12.5px] font-medium text-navy-800 dark:text-navy-100">{i.key}</p>
                        <span className={clsx('ml-auto chip text-[9.5px]', i.status === 'configured' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-navy-100 text-navy-500 dark:bg-white/10 dark:text-navy-300')}>
                          {i.status === 'configured' ? 'Configured' : 'Not configured'}
                        </span>
                      </div>
                      <p className="mt-1 text-[10.5px] leading-snug text-navy-500 dark:text-navy-400">{i.note}</p>
                      <p className="mt-1 font-mono text-[10px] text-navy-400">{i.env.join(' · ')}</p>
                    </li>
                  ))}
                </ul>
              </section>
              <div className="rounded-2xl border border-navy-200 bg-white p-4 dark:border-white/10 dark:bg-navy-900">
                <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-navy-900 dark:text-white"><Database size={13} /> Going live checklist</h3>
                <ol className="mt-2 space-y-1.5 text-[11px] leading-snug text-navy-600 dark:text-navy-300">
                  <li>1. Create a Supabase project and run <code className="rounded bg-navy-100 px-1 dark:bg-white/10">supabase/schema.sql</code> — tables, indexes and row-level security.</li>
                  <li>2. Add a sending domain in Resend/Postmark/SES and publish SPF, DKIM and DMARC records.</li>
                  <li>3. Set <code className="rounded bg-navy-100 px-1 dark:bg-white/10">EMAIL_PROVIDER</code>, <code className="rounded bg-navy-100 px-1 dark:bg-white/10">EMAIL_API_KEY</code> and <code className="rounded bg-navy-100 px-1 dark:bg-white/10">EMAIL_FROM</code> in Netlify environment variables.</li>
                  <li>4. Point the provider's inbound route at <code className="rounded bg-navy-100 px-1 dark:bg-white/10">/.netlify/functions/inbound-email</code> and set the webhook secret.</li>
                  <li>5. Add an AI key (<code className="rounded bg-navy-100 px-1 dark:bg-white/10">AI_PROVIDER</code>, <code className="rounded bg-navy-100 px-1 dark:bg-white/10">AI_API_KEY</code>) — calls happen server-side only.</li>
                  <li>6. Deploy, then confirm the status chips above turn green. Until they do, the app stays honest: nothing claims to have sent or received.</li>
                </ol>
              </div>
            </>
          )}

          {tab === 'data' && (
            <>
              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Your data</h2>
                <p className="mt-1 text-[11.5px] leading-relaxed text-navy-500 dark:text-navy-400">
                  In demo mode everything lives in this browser's local storage — nothing leaves your device. With Supabase configured, every table is protected by row-level security scoped to your user id.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={exportData} className="btn-outline text-xs"><Download size={13} /> Export my data</button>
                  <button onClick={() => setConfirmReset(true)} className="btn-outline text-xs text-rose-600"><RefreshCw size={13} /> Reset demo data</button>
                </div>
                <p className="mt-2 text-[10.5px] text-navy-400">
                  Local storage used: {bytes(JSON.stringify(state).length)}
                </p>
              </section>

              <section className="card p-4">
                <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Privacy controls</h2>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-snug text-navy-600 dark:text-navy-300">
                  <li>• Tracking consent: recipients can disable read receipts; senders then see “tracking unavailable”.</li>
                  <li>• Account isolation: a user can only ever read their own messages (RLS policy <code className="rounded bg-navy-100 px-1 dark:bg-white/10">owner_id = auth.uid()</code>).</li>
                  <li>• Audit log records sends, reads, deletions and settings changes.</li>
                  <li>• Account deletion removes messages, attachments and tracking events permanently.</li>
                </ul>
              </section>
            </>
          )}
        </div>

        <p className="mt-5 pb-2 text-center text-[10px] text-navy-400">
          SANMAIL {BUILD.version} · build {BUILD.time} · {state.integration.mode} mode
        </p>
      </div>

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-pop dark:bg-navy-900">
            <h3 className="text-sm font-semibold text-navy-900 dark:text-white">Reset demo data?</h3>
            <p className="mt-1.5 text-[12px] leading-relaxed text-navy-600 dark:text-navy-300">Every message, contact and setting you changed returns to the seeded demo state. This cannot be undone.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setConfirmReset(false)} className="btn-ghost text-xs"><X size={13} /> Cancel</button>
              <button onClick={() => { resetDemo(); setConfirmReset(false) }} className="btn-danger text-xs"><Trash2 size={13} /> Reset</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-navy-800 dark:text-navy-100">{label}</p>
        {hint && <p className="mt-0.5 text-[10.5px] leading-snug text-navy-500 dark:text-navy-400">{hint}</p>}
      </div>
      <div className="shrink-0 pt-0.5">{children}</div>
    </div>
  )
}
