import { useEffect, useMemo, useState } from 'react'
import {
  Archive, ArrowLeft, ArrowRight, CheckCheck, ChevronDown, Clock, Download, Eye, Flag,
  Forward, Info, Mail, MailOpen, Paperclip, Pin, Printer, Reply, ReplyAll, ShieldAlert,
  Sparkles, Star, Trash2, Undo2, Workflow, AlertTriangle, Send, CircleUser, FileText,
} from 'lucide-react'
import type { Email } from '../types'
import { useApp } from '../state/store'
import { Avatar, Badge, EmptyState } from './ui'
import { StatusTicks, TickLegend } from './StatusTicks'
import TrackingTimeline from './TrackingTimeline'
import { clsx } from './clsx'
import { formatFull, relative, ahead, DAY, HOUR } from '../lib/dates'
import { bytes } from '../lib/format'
import { analyseEmail, suggestReplies } from '../lib/ai'

interface Props {
  email: Email | null
  onBack: () => void
  onReply: (email: Email) => void
  onReplyWith?: (email: Email, body: string) => void
  onForward: (email: Email) => void
  onEditDraft: (email: Email) => void
  onComposeWith: () => void
}

type RailTab = 'tracking' | 'ai' | 'details'

export default function Reader({ email, onBack, onReply, onReplyWith, onForward, onEditDraft, onComposeWith }: Props) {
  const { state, toggleStar, toggleImportant, togglePin, archive, trash, reportSpam, restore, setRead, snooze, addFollowUp, simulatePeerRead } = useApp()
  const [railTab, setRailTab] = useState<RailTab>(email?.direction === 'inbound' ? 'ai' : 'tracking')
  const [showDetails, setShowDetails] = useState(false)
  const [snoozeOpen, setSnoozeOpen] = useState(false)

  useEffect(() => {
    if (email && !email.isRead && email.direction === 'inbound') {
      const t = window.setTimeout(() => setRead(email.id, true), 900)
      return () => window.clearTimeout(t)
    }
  }, [email, setRead])

  const thread = useMemo(() => {
    if (!email) return []
    return state.emails.filter((e) => e.threadId === email.threadId).sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
  }, [email, state.emails])

  const contact = useMemo(() => email && state.contacts.find((c) => c.email === email.from.email), [email, state.contacts])

  const ai = useMemo(() => (email ? email.ai || analyseEmail(email) : null), [email])
  const replies = useMemo(() => (email ? suggestReplies(email, state.session?.name || 'Sanjai') : []), [email, state.session?.name])

  if (!email) {
    return (
      <div className="flex h-full flex-col bg-white dark:bg-navy-900">
        <EmptyState
          icon={<Mail size={22} />}
          title="Select a message"
          body="Choose an email to read it, see its delivery timeline, and get AI help. Press C to compose, / to search."
          action={<button onClick={onComposeWith} className="btn-primary mt-1">Compose</button>}
        />
      </div>
    )
  }

  const isOutbound = email.direction === 'outbound'
  const recipientLabel = email.to.map((t) => t.name || t.email).join(', ')
  const isExternal = !email.peerSanmail

  return (
    <div className="flex h-full min-h-0 flex-1 bg-white dark:bg-navy-900">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex shrink-0 items-center gap-0.5 border-b border-navy-100 px-2 py-1.5 dark:border-white/5">
          <button onClick={onBack} className="btn-ghost !px-2 md:hidden" aria-label="Back"><ArrowLeft size={16} /></button>
          <button onClick={() => archive(email.id)} className="btn-ghost !px-2" title="Archive"><Archive size={15} /></button>
          <button onClick={() => reportSpam(email.id)} className="btn-ghost !px-2" title="Report spam"><ShieldAlert size={15} /></button>
          <button onClick={() => trash(email.id)} className="btn-ghost !px-2" title="Delete"><Trash2 size={15} /></button>
          <span className="mx-1 h-5 w-px bg-navy-100 dark:bg-white/10" />
          <button onClick={() => setRead(email.id, !email.isRead)} className="btn-ghost !px-2" title={email.isRead ? 'Mark unread' : 'Mark read'}>
            {email.isRead ? <Mail size={15} /> : <MailOpen size={15} />}
          </button>
          <div className="relative">
            <button onClick={() => setSnoozeOpen((v) => !v)} className="btn-ghost !px-2" title="Snooze"><Clock size={15} /></button>
            {snoozeOpen && (
              <div className="absolute left-0 top-full z-20 mt-1 w-44 rounded-xl border border-navy-100 bg-white p-1 shadow-pop dark:border-white/10 dark:bg-navy-800">
                {[
                  { label: 'In 3 hours', ms: 3 * HOUR },
                  { label: 'Tomorrow morning', ms: DAY },
                  { label: 'This weekend', ms: 3 * DAY },
                  { label: 'Next week', ms: 7 * DAY },
                ].map((o) => (
                  <button key={o.label} onClick={() => { snooze(email.id, ahead(o.ms)); setSnoozeOpen(false) }} className="block w-full rounded-lg px-2 py-1.5 text-left text-[12px] text-navy-700 hover:bg-navy-50 dark:text-navy-200 dark:hover:bg-white/5">
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button onClick={() => window.print()} className="btn-ghost !px-2" title="Print"><Printer size={15} /></button>
          <button onClick={() => togglePin(email.id)} className={clsx('btn-ghost !px-2', email.isPinned && 'text-brand-600')} title="Pin conversation"><Pin size={15} /></button>
          <div className="ml-auto flex items-center gap-0.5">
            <button onClick={() => toggleImportant(email.id)} className={clsx('btn-ghost !px-2', email.isImportant && 'text-amber-500')} title="Mark important"><Flag size={15} /></button>
            <button onClick={() => toggleStar(email.id)} className="btn-ghost !px-2" title="Star">
              <Star size={15} className={email.isStarred ? 'fill-amber-400 text-amber-400' : ''} />
            </button>
            <button onClick={() => setRailTab(railTab === 'ai' ? 'tracking' : 'ai')} className="btn-ghost !px-2 xl:hidden" title="SAN AI"><Sparkles size={15} className="text-violet-500" /></button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Subject */}
          <div className="px-4 pb-2 pt-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              {email.labels.map((l) => <Badge key={l} tone="blue">{l}</Badge>)}
              {email.ai?.urgent && <Badge tone="rose"><AlertTriangle size={10} /> Urgent</Badge>}
              {email.scheduledAt && <Badge tone="amber"><Clock size={10} /> Scheduled {relative(email.scheduledAt)}</Badge>}
            </div>
            <h1 className="mt-1.5 text-[19px] font-semibold leading-snug text-navy-900 dark:text-white">{email.subject}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-navy-500 dark:text-navy-400">
              <span>{formatFull(email.createdAt)}</span>
              {isOutbound && (
                <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2 py-0.5 dark:bg-white/5">
                  <StatusTicks status={email.status} showLabel />
                </span>
              )}
              {isOutbound && email.tracking.enabled && isExternal && (
                <span className="text-[10.5px] text-amber-600 dark:text-amber-400">External tracking — opens are estimates</span>
              )}
            </div>
          </div>

          {/* Thread messages */}
          <div className="space-y-3 px-4 pb-4 sm:px-6">
            {thread.map((m) => (
              <article key={m.id} className="rounded-2xl border border-navy-100 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.03)] dark:border-white/5 dark:bg-navy-900">
                <div className="flex items-start gap-3">
                  <Avatar name={m.from.name} email={m.from.email} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <p className="text-[13px] font-semibold text-navy-900 dark:text-white">{m.from.name || m.from.email}</p>
                      <p className="truncate text-[11px] text-navy-400">{m.from.email}</p>
                    </div>
                    <button onClick={() => setShowDetails((v) => !v)} className="mt-0.5 flex items-center gap-1 text-[11px] text-navy-500 hover:text-brand-600 dark:text-navy-400">
                      to {m.to.map((t) => t.name || t.email).join(', ')}
                      {m.to.some((t) => t.kind === 'cc') && ''}
                      <ChevronDown size={11} />
                    </button>
                    {showDetails && (
                      <div className="mt-1.5 rounded-lg bg-navy-50 px-2.5 py-1.5 text-[10.5px] leading-relaxed text-navy-500 dark:bg-white/5 dark:text-navy-400">
                        <p>From: {m.from.name} &lt;{m.from.email}&gt;</p>
                        <p>To: {m.to.filter((t) => t.kind === 'to').map((t) => t.email).join(', ') || '—'}</p>
                        <p>Reply-to: {m.from.email}</p>
                        <p>Message-ID: &lt;{m.id}@sanmail.app&gt;</p>
                        <p>SPF: pass · DKIM: pass · DMARC: pass</p>
                      </div>
                    )}
                    <div className="mail-body mt-2" dangerouslySetInnerHTML={{ __html: m.body }} />
                    {m.attachments.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.attachments.map((a) => (
                          <a
                            key={a.id}
                            href={a.url || '#'}
                            download={a.name}
                            onClick={(e) => { if (!a.url) e.preventDefault() }}
                            className="group flex items-center gap-2 rounded-xl border border-navy-100 bg-navy-50/60 px-2.5 py-2 transition hover:border-brand-300 hover:bg-brand-50/60 dark:border-white/10 dark:bg-white/5"
                          >
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm dark:bg-navy-800">
                              <FileText size={14} />
                            </span>
                            <span className="min-w-0">
                              <span className="block max-w-[180px] truncate text-[11.5px] font-medium text-navy-800 dark:text-navy-100">{a.name}</span>
                              <span className="block text-[10px] text-navy-400">{bytes(a.size)}</span>
                            </span>
                            <Download size={12} className="text-navy-300 group-hover:text-brand-500" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Action bar */}
          <div className="sticky bottom-0 border-t border-navy-100 bg-white/95 px-4 py-3 backdrop-blur dark:border-white/5 dark:bg-navy-900/95 sm:px-6">
            {email.folder === 'drafts' ? (
              <button onClick={() => onEditDraft(email)} className="btn-primary"><Send size={14} /> Continue editing</button>
            ) : email.folder === 'trash' ? (
              <button onClick={() => restore(email.id)} className="btn-outline"><Undo2 size={14} /> Restore</button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button onClick={() => onReply(email)} className="btn-primary"><Reply size={14} /> Reply</button>
                <button onClick={() => onReply(email)} className="btn-outline"><ReplyAll size={14} /> Reply all</button>
                <button onClick={() => onForward(email)} className="btn-outline"><Forward size={14} /> Forward</button>
                {isOutbound && email.status !== 'replied' && (
                  <button onClick={() => addFollowUp(email.id)} className="btn-ghost text-xs"><Workflow size={14} /> Add follow-up</button>
                )}
                {email.status === 'failed' || email.status === 'bounced' ? (
                  <button onClick={() => onReply(email)} className="btn-ghost text-xs"><ArrowRight size={14} /> Resend</button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right rail */}
      <aside className="hidden w-[336px] shrink-0 flex-col border-l border-navy-100 bg-[#fbfcfe] dark:border-white/5 dark:bg-navy-950/40 xl:flex">
        <div className="flex shrink-0 gap-1 border-b border-navy-100 p-2 dark:border-white/5">
          {([
            { key: 'tracking', label: 'Tracking', icon: Eye },
            { key: 'ai', label: 'SAN AI', icon: Sparkles },
            { key: 'details', label: 'Details', icon: Info },
          ] as const).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setRailTab(key)}
              className={clsx('flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11.5px] font-medium transition',
                railTab === key ? 'bg-white text-navy-900 shadow-sm ring-1 ring-navy-100 dark:bg-navy-800 dark:text-white dark:ring-white/10' : 'text-navy-500 hover:text-navy-800 dark:text-navy-400')}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {railTab === 'tracking' && (
            <div className="space-y-4">
              <section>
                <h3 className="section-title mb-2">Status</h3>
                <div className="flex items-center gap-2 rounded-xl bg-white p-3 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
                  {isOutbound ? <StatusTicks status={email.status} showLabel /> : <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"><Mail size={13} /> Received in your inbox</span>}
                  {isOutbound && isExternal && email.status === 'opened' && (
                    <span className="ml-auto rounded bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">estimated</span>
                  )}
                </div>
              </section>

              {isOutbound && (
                <section>
                  <h3 className="section-title mb-2">Recipients</h3>
                  <ul className="space-y-1.5">
                    {email.to.map((r) => (
                      <li key={r.email} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
                        <Avatar name={r.name} email={r.email} size="xs" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11.5px] font-medium text-navy-800 dark:text-navy-100">{r.name || r.email}</span>
                          <span className="block truncate text-[10px] text-navy-400">
                            {r.onSanmail ? 'SANMAIL — confirmed reads' : 'External — estimated only'}
                          </span>
                        </span>
                        <StatusTicks status={r.status || email.status} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section>
                <h3 className="section-title mb-2">Event timeline</h3>
                <div className="rounded-xl bg-white p-3 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
                  {isOutbound ? (
                    <TrackingTimeline events={email.tracking.timeline} />
                  ) : (
                    <p className="text-[11.5px] leading-snug text-navy-500 dark:text-navy-400">
                      Tracking applies to messages you send. This one was delivered to your inbox — no sender tracking is attached.
                    </p>
                  )}
                </div>
              </section>

              {state.integration.mode === 'demo' && isOutbound && email.peerSanmail && (
                <button onClick={() => simulatePeerRead(email.id)} className="btn-outline w-full text-[11.5px]">
                  <CheckCheck size={13} /> Simulate recipient read (demo)
                </button>
              )}

              <section>
                <h3 className="section-title mb-2">What the indicators mean</h3>
                <div className="rounded-xl bg-white p-3 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
                  <TickLegend compact />
                </div>
              </section>
            </div>
          )}

          {railTab === 'ai' && ai && (
            <div className="space-y-4">
              <section className="rounded-xl bg-gradient-to-br from-violet-50 to-white p-3 ring-1 ring-violet-100 dark:from-violet-500/10 dark:to-transparent dark:ring-violet-500/20">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300"><Sparkles size={12} /> Summary</h3>
                <p className="mt-1.5 text-[12px] leading-relaxed text-navy-700 dark:text-navy-200">{ai.summary}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="chip bg-white text-[9.5px] text-navy-600 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/10">Priority {ai.priorityScore}/100</span>
                  <span className={clsx('chip text-[9.5px]', ai.sentiment === 'negative' ? 'bg-rose-50 text-rose-700' : ai.sentiment === 'positive' ? 'bg-emerald-50 text-emerald-700' : 'bg-navy-100 text-navy-600')}>{ai.sentiment}</span>
                </div>
              </section>

              {ai.deadlines && ai.deadlines.length > 0 && (
                <section>
                  <h3 className="section-title mb-2">Dates &amp; deadlines</h3>
                  <ul className="space-y-1">
                    {ai.deadlines.map((d) => (
                      <li key={d} className="flex items-start gap-1.5 text-[11.5px] text-navy-700 dark:text-navy-200"><Clock size={11} className="mt-0.5 text-amber-500" /> {d}</li>
                    ))}
                  </ul>
                </section>
              )}

              {ai.actionItems && ai.actionItems.length > 0 && (
                <section>
                  <h3 className="section-title mb-2">Action items</h3>
                  <ul className="space-y-1.5">
                    {ai.actionItems.map((a, i) => (
                      <li key={i} className="flex items-start gap-1.5 rounded-lg bg-white px-2 py-1.5 text-[11.5px] leading-snug text-navy-700 ring-1 ring-navy-100 dark:bg-navy-900 dark:text-navy-200 dark:ring-white/5">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" /> {a}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {ai.questions && ai.questions.length > 0 && (
                <section>
                  <h3 className="section-title mb-2">Questions asked</h3>
                  <ul className="space-y-1">
                    {ai.questions.map((q, i) => <li key={i} className="text-[11.5px] text-navy-600 dark:text-navy-300">— {q}</li>)}
                  </ul>
                </section>
              )}

              <section>
                <h3 className="section-title mb-2">Suggested replies</h3>
                <div className="space-y-1.5">
                  {replies.slice(0, 4).map((r) => (
                    <button
                      key={r.label}
                      onClick={() => (onReplyWith ? onReplyWith(email, r.body) : onReply(email))}
                      className="w-full rounded-xl border border-navy-100 bg-white px-2.5 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-white/5 dark:bg-navy-900 dark:hover:border-brand-500/40"
                    >
                      <span className="block text-[11.5px] font-semibold text-navy-800 dark:text-navy-100">{r.label}</span>
                      <span className="mt-0.5 line-clamp-2 block text-[10.5px] leading-snug text-navy-500 dark:text-navy-400">{r.body.replace(/\n+/g, ' ').slice(0, 110)}…</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {railTab === 'details' && (
            <div className="space-y-4">
              <section className="rounded-xl bg-white p-3 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
                <div className="flex items-center gap-2.5">
                  <Avatar name={contact?.name || email.from.name} email={email.from.email} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-navy-900 dark:text-white">{contact?.name || email.from.name || email.from.email}</p>
                    <p className="truncate text-[11px] text-navy-500">{contact?.title || 'Contact'}{contact?.org ? ` · ${contact.org}` : ''}</p>
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 text-[11.5px]">
                  <div className="flex gap-2"><dt className="w-16 shrink-0 text-navy-400">Email</dt><dd className="truncate text-navy-700 dark:text-navy-200">{email.from.email}</dd></div>
                  {contact?.phone && <div className="flex gap-2"><dt className="w-16 shrink-0 text-navy-400">Phone</dt><dd className="text-navy-700 dark:text-navy-200">{contact.phone}</dd></div>}
                  <div className="flex gap-2"><dt className="w-16 shrink-0 text-navy-400">Emails</dt><dd className="text-navy-700 dark:text-navy-200">{contact?.interactionCount || 1} exchanged</dd></div>
                  <div className="flex gap-2"><dt className="w-16 shrink-0 text-navy-400">On SANMAIL</dt><dd className="text-navy-700 dark:text-navy-200">{email.peerSanmail ? 'Yes — confirmed reads' : 'No — estimated only'}</dd></div>
                </dl>
                {contact?.notes && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[10.5px] leading-snug text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{contact.notes}</p>}
              </section>

              <section>
                <h3 className="section-title mb-2">Related conversations</h3>
                <ul className="space-y-1.5">
                  {state.emails
                    .filter((e) => e.threadId !== email.threadId && (e.from.email === email.from.email || e.to.some((t) => t.email === email.from.email)))
                    .slice(0, 4)
                    .map((e) => (
                      <li key={e.id} className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-navy-100 dark:bg-navy-900 dark:ring-white/5">
                        <p className="truncate text-[11.5px] font-medium text-navy-800 dark:text-navy-100">{e.subject}</p>
                        <p className="text-[10px] text-navy-400">{relative(e.createdAt)}</p>
                      </li>
                    ))}
                  {state.emails.filter((e) => e.threadId !== email.threadId && e.from.email === email.from.email).length === 0 && (
                    <li className="text-[11px] text-navy-400">No other conversations with this sender.</li>
                  )}
                </ul>
              </section>

              <section className="rounded-xl border border-navy-100 p-3 text-[10.5px] leading-relaxed text-navy-500 dark:border-white/10 dark:text-navy-400">
                <p className="flex items-center gap-1 font-semibold text-navy-700 dark:text-navy-200"><CircleUser size={11} /> Privacy</p>
                <p className="mt-1">Open tracking was {email.tracking.enabled ? 'enabled' : 'disabled'} for this message. Read receipts are {email.tracking.readReceiptRequested ? 'requested' : 'not requested'}. Only confirmed recipient events turn ticks blue.</p>
              </section>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
