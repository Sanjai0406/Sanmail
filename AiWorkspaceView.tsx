import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Loader2, Send, Sparkles, Bot, User as UserIcon, ShieldCheck } from 'lucide-react'
import { useApp } from '../state/store'
import { clsx } from '../components/clsx'
import { trackingStats } from '../lib/analytics'
import { relative } from '../lib/dates'
import type { ComposerState } from '../components/Composer'

const PROMPTS = [
  'Summarise my inbox',
  'What needs my attention today?',
  'Which emails have no reply?',
  'Draft a professional response to this conversation',
  'Find emails with PDF attachments',
  'Find emails from recruiters',
]

export default function AiWorkspaceView({
  onOpenEmail, onCompose,
}: { onOpenEmail: (id: string) => void; onCompose: (s: ComposerState) => void }) {
  const { state, askAi } = useApp()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const stats = trackingStats(state.emails)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [state.aiChat.length, busy])

  const send = async (text: string) => {
    if (!text.trim()) return
    setBusy(true)
    askAi(text)
    setInput('')
    window.setTimeout(() => setBusy(false), 800)
  }

  const runAction = (kind: string, payload?: string) => {
    if (kind === 'ask' && payload) send(payload)
    else if (kind === 'view' && payload === 'followups') send('Which emails have no reply?')
    else if (kind === 'view' && payload === 'tracking') send('What needs my attention today?')
    else if (kind === 'view' && payload === 'priority') send('What needs my attention today?')
    else if ((kind === 'open' || kind === 'reply') && payload) onOpenEmail(payload)
  }

  return (
    <div className="flex min-h-0 flex-1 bg-[#f4f6fb] dark:bg-navy-950">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-col px-4 py-5 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-navy-900 dark:text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-brand-600 text-white"><Sparkles size={16} /></span>
              SAN AI
            </h1>
            <p className="mt-1 text-[12.5px] text-navy-500 dark:text-navy-400">Your email agent — grounded in your own mailbox, never acting without approval.</p>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[10.5px] font-medium text-navy-500 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/10">
            <ShieldCheck size={11} className="text-emerald-500" /> No send / delete without approval
          </div>
        </header>

        <div className="mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_268px]">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              {state.aiChat.map((m) => (
                <div key={m.id} className={clsx('flex gap-2.5', m.role === 'user' && 'flex-row-reverse')}>
                  <span className={clsx('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', m.role === 'assistant' ? 'bg-gradient-to-br from-violet-500 to-brand-600 text-white' : 'bg-navy-100 text-navy-600 dark:bg-white/10 dark:text-navy-200')}>
                    {m.role === 'assistant' ? <Bot size={14} /> : <UserIcon size={14} />}
                  </span>
                  <div className={clsx('max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed', m.role === 'assistant' ? 'bg-navy-50 text-navy-800 dark:bg-white/5 dark:text-navy-100' : 'bg-brand-600 text-white')}>
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.actions && m.actions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.actions.map((a, i) => (
                          <button key={i} onClick={() => runAction(a.kind, a.payload)} className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10.5px] font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 dark:bg-navy-800 dark:text-brand-300 dark:ring-brand-500/30">
                            {a.label} <ArrowUpRight size={10} />
                          </button>
                        ))}
                      </div>
                    )}
                    <p className={clsx('mt-1 text-[9.5px]', m.role === 'assistant' ? 'text-navy-400' : 'text-white/60')}>{relative(m.at)}</p>
                  </div>
                </div>
              ))}
              {busy && (
                <div className="flex items-center gap-2 text-[11.5px] text-navy-400"><Loader2 size={13} className="animate-spin" /> SAN AI is reading your mailbox…</div>
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-navy-100 p-3 dark:border-white/5">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {PROMPTS.slice(0, 4).map((p) => (
                  <button key={p} onClick={() => send(p)} className="rounded-full bg-navy-50 px-2.5 py-1 text-[10.5px] font-medium text-navy-600 hover:bg-brand-50 hover:text-brand-700 dark:bg-white/5 dark:text-navy-300">{p}</button>
                ))}
              </div>
              <div className="flex items-end gap-2">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
                  rows={1}
                  placeholder="Ask SAN AI about your email…"
                  className="input max-h-32 flex-1 resize-none"
                />
                <button onClick={() => send(input)} disabled={!input.trim()} className="btn-primary !px-3 !py-2.5" aria-label="Send"><Send size={15} /></button>
              </div>
            </div>
          </div>

          <aside className="space-y-3">
            <div className="card p-3.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-navy-400">Today at a glance</h3>
              <ul className="mt-2 space-y-1.5 text-[11.5px]">
                <li className="flex justify-between"><span className="text-navy-500 dark:text-navy-400">Unread</span><span className="font-semibold text-navy-900 dark:text-white">{state.emails.filter((e) => e.folder === 'inbox' && !e.isRead).length}</span></li>
                <li className="flex justify-between"><span className="text-navy-500 dark:text-navy-400">Awaiting reply</span><span className="font-semibold text-navy-900 dark:text-white">{stats.awaiting}</span></li>
                <li className="flex justify-between"><span className="text-navy-500 dark:text-navy-400">Confirmed reads</span><span className="font-semibold text-brand-600">{stats.confirmedReads}</span></li>
                <li className="flex justify-between"><span className="text-navy-500 dark:text-navy-400">Failures</span><span className="font-semibold text-rose-600">{stats.failures}</span></li>
              </ul>
            </div>
            <div className="card p-3.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-navy-400">Quick actions</h3>
              <div className="mt-2 space-y-1.5">
                {PROMPTS.slice(3).map((p) => (
                  <button key={p} onClick={() => send(p)} className="block w-full rounded-lg bg-navy-50 px-2.5 py-1.5 text-left text-[11px] text-navy-700 hover:bg-brand-50 hover:text-brand-700 dark:bg-white/5 dark:text-navy-200">{p}</button>
                ))}
                <button
                  onClick={() => onCompose({ mode: 'new', to: [], cc: [], bcc: [], subject: '', body: '', attachments: [], trackOpens: true, requestReceipt: true, importance: 'normal' })}
                  className="block w-full rounded-lg bg-violet-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-violet-700 hover:bg-violet-100 dark:bg-violet-500/10 dark:text-violet-300"
                >
                  Write a new email with SAN AI
                </button>
              </div>
            </div>
            <p className="px-1 text-[10px] leading-snug text-navy-400">
              Demo mode uses the built-in local engine. Configure an AI provider key in Settings to route these same tasks to a hosted model.
            </p>
          </aside>
        </div>
      </div>
    </div>
  )
}
