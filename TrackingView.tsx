import { useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowUpRight, CheckCheck, ChevronDown, Eye, MailCheck, Radar,
  Reply, Send, Timer, Users, Sparkles,
} from 'lucide-react'
import { useApp } from '../state/store'
import { trackingStats, recipientStats } from '../lib/analytics'
import { durationShort, formatFull, relative } from '../lib/dates'
import { StatusTicks, TickLegend } from '../components/StatusTicks'
import TrackingTimeline from '../components/TrackingTimeline'
import { Avatar, Badge } from '../components/ui'
import { clsx } from '../components/clsx'
import { naturalLanguageSearch } from '../lib/ai'

export default function TrackingView({ onOpenEmail }: { onOpenEmail: (id: string) => void }) {
  const { state, simulatePeerRead } = useApp()
  const stats = useMemo(() => trackingStats(state.emails), [state.emails])
  const recipients = useMemo(() => recipientStats(state.emails), [state.emails])
  const sent = useMemo(
    () => state.emails.filter((e) => e.direction === 'outbound' && e.status !== 'draft').sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [state.emails],
  )
  const [expanded, setExpanded] = useState<string | null>(sent[0]?.id ?? null)
  const [filter, setFilter] = useState<'all' | 'read' | 'awaiting' | 'failed'>('all')

  const filtered = sent.filter((e) => {
    if (filter === 'read') return e.tracking.timeline.some((t) => t.type === 'read')
    if (filter === 'awaiting') return !['replied', 'failed', 'bounced'].includes(e.status)
    if (filter === 'failed') return e.status === 'failed' || e.status === 'bounced'
    return true
  })

  const cards = [
    { label: 'Emails sent', value: stats.totalSent, icon: Send, tone: 'text-navy-600', bg: 'bg-navy-100 dark:bg-white/10' },
    { label: 'Delivered', value: stats.delivered, icon: MailCheck, tone: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-500/15', sub: `${stats.deliveryRate}% of sends` },
    { label: 'Estimated opens', value: stats.estimatedOpens, icon: Eye, tone: 'text-violet-600', bg: 'bg-violet-50 dark:bg-violet-500/15', sub: 'pixel — not confirmed' },
    { label: 'Confirmed reads', value: stats.confirmedReads, icon: CheckCheck, tone: 'text-brand-600', bg: 'bg-brand-50 dark:bg-brand-500/15', sub: 'blue ticks' },
    { label: 'Replies', value: stats.replies, icon: Reply, tone: 'text-brand-600', bg: 'bg-brand-50 dark:bg-brand-500/15', sub: `${stats.replyRate}% reply rate` },
    { label: 'Awaiting reply', value: stats.awaiting, icon: Timer, tone: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-500/15' },
    { label: 'Failures', value: stats.failures, icon: AlertTriangle, tone: 'text-rose-600', bg: 'bg-rose-50 dark:bg-rose-500/15' },
    { label: 'Avg response', value: durationShort(stats.avgResponseMs), icon: Timer, tone: 'text-navy-600', bg: 'bg-navy-100 dark:bg-white/10' },
  ]

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#f4f6fb] dark:bg-navy-950">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-navy-900 dark:text-white">
              <Radar size={20} className="text-brand-600" /> Tracking dashboard
            </h1>
            <p className="mt-1 text-[12.5px] text-navy-500 dark:text-navy-400">
              Every event, per recipient. Blue ticks mean a confirmed read — estimated opens are labelled as such.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={state.integration.mode === 'demo' ? 'amber' : 'green'}>
              {state.integration.mode === 'demo' ? 'Demo data' : 'Live events'}
            </Badge>
            {stats.lastOpenedAt && <span className="text-[11px] text-navy-400">Last open {relative(stats.lastOpenedAt)}</span>}
          </div>
        </header>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="card p-3.5">
              <div className="flex items-center justify-between">
                <span className={clsx('flex h-8 w-8 items-center justify-center rounded-xl', c.bg)}><c.icon size={15} className={c.tone} /></span>
              </div>
              <p className="mt-2 text-[22px] font-semibold leading-none text-navy-900 dark:text-white">{c.value}</p>
              <p className="mt-1 text-[11px] font-medium text-navy-500 dark:text-navy-400">{c.label}</p>
              {c.sub && <p className="text-[10px] text-navy-400">{c.sub}</p>}
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          {/* Sent list */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-100 px-4 py-3 dark:border-white/5">
              <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Sent messages &amp; timelines</h2>
              <div className="flex gap-1">
                {(['all', 'read', 'awaiting', 'failed'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={clsx('rounded-lg px-2 py-1 text-[10.5px] font-medium capitalize transition', filter === f ? 'bg-navy-900 text-white dark:bg-brand-600' : 'text-navy-500 hover:bg-navy-100 dark:hover:bg-white/5')}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <ul className="divide-y divide-navy-50 dark:divide-white/5">
              {filtered.length === 0 && <li className="px-4 py-8 text-center text-[12px] text-navy-400">No messages in this view.</li>}
              {filtered.map((e) => (
                <li key={e.id}>
                  <button onClick={() => setExpanded(expanded === e.id ? null : e.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-navy-50/60 dark:hover:bg-white/5">
                    <Avatar name={e.to[0]?.name} email={e.to[0]?.email} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-navy-900 dark:text-white">{e.subject}</span>
                        <StatusTicks status={e.status} />
                        <ChevronDown size={13} className={clsx('text-navy-300 transition', expanded === e.id && 'rotate-180')} />
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-navy-400">
                        to {e.to.map((t) => t.email).join(', ')} · {relative(e.createdAt)}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        {e.tracking.timeline.some((t) => t.type === 'read') && <Badge tone="blue">blue ticks</Badge>}
                        {e.tracking.timeline.some((t) => t.type === 'opened') && <Badge tone="violet">estimated open</Badge>}
                        {!e.peerSanmail && <Badge tone="amber">external</Badge>}
                        {e.status === 'failed' || e.status === 'bounced' ? <Badge tone="rose">failure</Badge> : null}
                      </span>
                    </span>
                  </button>
                  {expanded === e.id && (
                    <div className="border-t border-navy-50 bg-navy-50/40 px-4 py-3 dark:border-white/5 dark:bg-white/[0.02]">
                      <TrackingTimeline events={e.tracking.timeline} />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button onClick={() => onOpenEmail(e.id)} className="btn-outline !py-1 text-[11px]">Open message <ArrowUpRight size={12} /></button>
                        {state.integration.mode === 'demo' && e.peerSanmail && (
                          <button onClick={() => simulatePeerRead(e.id)} className="btn-ghost !py-1 text-[11px]"><CheckCheck size={12} /> Simulate confirmed read</button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <div className="space-y-4">
            <section className="card p-4">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-navy-900 dark:text-white"><Users size={14} className="text-brand-600" /> Recipient-wise tracking</h2>
              <ul className="mt-2.5 space-y-1.5">
                {recipients.slice(0, 7).map((r) => (
                  <li key={r.email} className="flex items-center gap-2 rounded-xl bg-navy-50/70 px-2.5 py-2 dark:bg-white/5">
                    <Avatar name={r.name} email={r.email} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-navy-800 dark:text-navy-100">{r.name || r.email}</span>
                      <span className="block truncate text-[10px] text-navy-400">{r.sent} sent · {r.reads} read · {r.opens} open</span>
                    </span>
                    {r.confirmed ? <CheckCheck size={13} className="text-brand-500" /> : <Eye size={13} className="text-violet-400" />}
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-4">
              <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-navy-900 dark:text-white"><Sparkles size={14} className="text-violet-500" /> Indicator legend</h2>
              <div className="mt-2.5"><TickLegend /></div>
            </section>

            <section className="card p-4">
              <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Delivery health</h2>
              <div className="mt-2.5 space-y-2.5">
                {[
                  { label: 'Delivery rate', value: stats.deliveryRate, tone: 'bg-emerald-500' },
                  { label: 'Confirmed read rate', value: stats.readRate, tone: 'bg-brand-500' },
                  { label: 'Reply rate', value: stats.replyRate, tone: 'bg-violet-500' },
                ].map((b) => (
                  <div key={b.label}>
                    <div className="flex justify-between text-[10.5px] text-navy-500 dark:text-navy-400"><span>{b.label}</span><span className="font-semibold text-navy-800 dark:text-navy-100">{b.value}%</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-navy-100 dark:bg-white/10">
                      <div className={clsx('h-full rounded-full', b.tone)} style={{ width: `${b.value}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-snug text-navy-400">
                Reads are only counted from confirmed recipient events (SANMAIL read confirmation or a provider read receipt). Pixel loads never count as reads.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
