import { useMemo } from 'react'
import { AlarmClock, ArrowUpRight, Check, Clock, Sparkles, Workflow, X, Send } from 'lucide-react'
import { useApp } from '../state/store'
import { formatFull, relative } from '../lib/dates'
import { Badge } from '../components/ui'
import { clsx } from '../components/clsx'
import { StatusTicks } from '../components/StatusTicks'
import type { ComposerState } from '../components/Composer'
import type { Recipient } from '../types'

export default function FollowUpView({
  onOpenEmail, onCompose,
}: { onOpenEmail: (id: string) => void; onCompose: (s: ComposerState) => void }) {
  const { state, updateFollowUp } = useApp()

  const items = useMemo(
    () => [...state.followUps].sort((a, b) => +new Date(a.dueAt) - +new Date(b.dueAt)),
    [state.followUps],
  )

  const draftFollowUp = (emailId: string, recipient: string, subject: string) => {
    const email = state.emails.find((e) => e.id === emailId)
    const days = email ? Math.max(1, Math.round((Date.now() - +new Date(email.createdAt)) / 86400000)) : 2
    const to: Recipient[] = [{ email: recipient, name: email?.to[0]?.name, kind: 'to', onSanmail: email?.peerSanmail }]
    onCompose({
      mode: 'new',
      to, cc: [], bcc: [],
      subject: subject.startsWith('Re:') ? subject : `Re: ${subject}`,
      body: `<p>Hi ${(email?.to[0]?.name || recipient).split(/[\s@]/)[0]},</p><p>I wanted to follow up on my note from ${days} day${days > 1 ? 's' : ''} ago about "${subject}". I know things get busy — is there anything you need from me to move this forward?</p><p>If a short call would be easier, I'm happy to find a slot this week.</p><p>Best regards,<br/>${state.session?.name || 'Sanjai'}</p>`,
      attachments: [], trackOpens: true, requestReceipt: true, importance: 'normal',
    })
    updateFollowUp(items.find((f) => f.emailId === emailId)?.id || '', { status: 'drafted' })
  }

  const overdue = items.filter((i) => (i.status === 'pending' || i.status === 'drafted') && new Date(i.dueAt).getTime() < Date.now())
  const upcoming = items.filter((i) => (i.status === 'pending' || i.status === 'drafted') && new Date(i.dueAt).getTime() >= Date.now())
  const closed = items.filter((i) => i.status === 'sent' || i.status === 'dismissed' || i.status === 'answered')

  const Row = ({ item }: { item: typeof items[number] }) => {
    const email = state.emails.find((e) => e.id === item.emailId)
    const isOverdue = (item.status === 'pending' || item.status === 'drafted') && new Date(item.dueAt).getTime() < Date.now()
    return (
      <li className="flex flex-wrap items-start gap-3 px-4 py-3">
        <span className={clsx('mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl', isOverdue ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15' : 'bg-amber-50 text-amber-600 dark:bg-amber-500/15')}>
          {isOverdue ? <AlarmClock size={15} /> : <Clock size={15} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-navy-900 dark:text-white">{item.subject}</p>
            {email && <StatusTicks status={email.status} />}
            {isOverdue && <Badge tone="rose">overdue</Badge>}
            {item.status === 'drafted' && <Badge tone="violet">draft ready</Badge>}
            {item.status === 'sent' && <Badge tone="green">follow-up sent</Badge>}
            {item.status === 'dismissed' && <Badge tone="neutral">dismissed</Badge>}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-navy-500 dark:text-navy-400">to {item.recipient} · due {formatFull(item.dueAt)} ({relative(item.dueAt)})</p>
          {item.note && <p className="mt-1 rounded-lg bg-violet-50 px-2 py-1 text-[10.5px] leading-snug text-violet-800 dark:bg-violet-500/10 dark:text-violet-200"><Sparkles size={9} className="mr-1 inline" />{item.note}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button onClick={() => draftFollowUp(item.emailId, item.recipient, item.subject)} className="btn-outline !py-1 text-[10.5px]"><Sparkles size={11} /> Draft follow-up</button>
            <button onClick={() => onOpenEmail(item.emailId)} className="btn-ghost !py-1 text-[10.5px]"><ArrowUpRight size={11} /> Open thread</button>
            <button onClick={() => updateFollowUp(item.id, { status: 'sent' })} className="btn-ghost !py-1 text-[10.5px]"><Check size={11} /> Mark done</button>
            <button onClick={() => updateFollowUp(item.id, { status: 'dismissed' })} className="btn-ghost !py-1 text-[10.5px]"><X size={11} /> Dismiss</button>
          </div>
        </div>
      </li>
    )
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#f4f6fb] dark:bg-navy-950">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <header>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-navy-900 dark:text-white"><Workflow size={20} className="text-amber-500" /> Follow-up center</h1>
          <p className="mt-1 text-[12.5px] text-navy-500 dark:text-navy-400">
            SAN AI tracks every sent email that has not been answered. Follow-ups are prepared as drafts — nothing is sent without your approval.
          </p>
        </header>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            { label: 'Overdue', value: overdue.length, tone: 'text-rose-600' },
            { label: 'Upcoming', value: upcoming.length, tone: 'text-amber-600' },
            { label: 'Closed', value: closed.length, tone: 'text-emerald-600' },
          ].map((s) => (
            <div key={s.label} className="card p-3">
              <p className={clsx('text-xl font-semibold', s.tone)}>{s.value}</p>
              <p className="text-[11px] text-navy-500 dark:text-navy-400">{s.label}</p>
            </div>
          ))}
        </div>

        <section className="card mt-4 overflow-hidden">
          <div className="border-b border-navy-100 px-4 py-3 dark:border-white/5">
            <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Needs a nudge</h2>
          </div>
          <ul className="divide-y divide-navy-50 dark:divide-white/5">
            {[...overdue, ...upcoming].length === 0 && (
              <li className="px-4 py-10 text-center text-[12px] text-navy-400">Nothing pending — every email has been answered.</li>
            )}
            {[...overdue, ...upcoming].map((i) => <Row key={i.id} item={i} />)}
          </ul>
        </section>

        {closed.length > 0 && (
          <section className="card mt-4 overflow-hidden">
            <div className="border-b border-navy-100 px-4 py-3 dark:border-white/5">
              <h2 className="text-[13px] font-semibold text-navy-900 dark:text-white">Closed</h2>
            </div>
            <ul className="divide-y divide-navy-50 dark:divide-white/5">
              {closed.map((i) => <Row key={i.id} item={i} />)}
            </ul>
          </section>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] leading-snug text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
          <Send size={13} className="mt-0.5 shrink-0" />
          Automatic follow-ups are off by default. When enabled in Settings, SAN AI prepares the draft at the scheduled time and waits for your approval before sending.
        </div>
      </div>
    </div>
  )
}
