import { AlertTriangle, CheckCheck, Check, Clock, Eye, MailCheck, MailOpen, Reply, Send } from 'lucide-react'
import type { TrackingEvent } from '../types'
import { formatFull, relative } from '../lib/dates'
import { clsx } from './clsx'

const ICON: Record<TrackingEvent['type'], typeof Send> = {
  sent: Send, delivered: MailCheck, opened: Eye, read: CheckCheck,
  replied: Reply, failed: AlertTriangle, bounced: AlertTriangle, clicked: MailOpen,
}

const LABEL: Record<TrackingEvent['type'], string> = {
  sent: 'Sent', delivered: 'Delivered', opened: 'Opened', read: 'Read — blue ticks',
  replied: 'Replied', failed: 'Delivery failed', bounced: 'Bounced', clicked: 'Link clicked',
}

const TONE: Record<TrackingEvent['type'], string> = {
  sent: 'bg-navy-100 text-navy-500 dark:bg-white/10 dark:text-navy-300',
  delivered: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  opened: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300',
  read: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
  replied: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200',
  failed: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  bounced: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
  clicked: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
}

export default function TrackingTimeline({ events, dense }: { events: TrackingEvent[]; dense?: boolean }) {
  if (events.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-navy-50 px-3 py-2.5 text-[11.5px] text-navy-500 dark:bg-white/5 dark:text-navy-400">
        <Clock size={13} /> No tracking events yet.
      </div>
    )
  }
  return (
    <ol className="relative space-y-3">
      <span className="absolute left-[13px] top-2 bottom-2 w-px bg-navy-100 dark:bg-white/10" aria-hidden="true" />
      {events.map((e, i) => {
        const Icon = ICON[e.type] || Check
        return (
          <li key={e.id || i} className="relative flex gap-3">
            <span className={clsx('relative z-10 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full ring-4 ring-white dark:ring-navy-900', TONE[e.type])}>
              <Icon size={13} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-[12.5px] font-semibold text-navy-800 dark:text-navy-100">{LABEL[e.type]}</p>
                {e.type === 'opened' && (
                  <span className={clsx('chip text-[9.5px]', e.confidence === 'confirmed' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300')}>
                    {e.confidence === 'confirmed' ? 'confirmed' : 'estimated'}
                  </span>
                )}
                {e.type === 'read' && <span className="chip bg-brand-50 text-[9.5px] text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">confirmed</span>}
              </div>
              <p className="text-[10.5px] text-navy-400">{formatFull(e.at)} · {relative(e.at)}</p>
              {!dense && e.detail && <p className="mt-0.5 text-[11px] leading-snug text-navy-500 dark:text-navy-400">{e.detail}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
