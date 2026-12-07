import { AlertTriangle, Clock, Eye, PenLine, Reply } from 'lucide-react'
import type { EmailStatus } from '../types'
import { clsx } from './clsx'

/** WhatsApp-style single/double tick glyphs. */
export function Ticks({ double, blue, className }: { double?: boolean; blue?: boolean; className?: string }) {
  const color = blue ? 'text-brand-500 dark:text-brand-400' : 'text-navy-400 dark:text-navy-500'
  return (
    <span className={clsx('inline-flex items-center', color, className)} aria-hidden="true">
      <svg width="16" height="12" viewBox="0 0 16 12" fill="none" className={blue ? 'drop-shadow-[0_0_4px_rgba(59,130,246,0.35)]' : ''}>
        <path d="M1.5 6.6 4.4 9.5 10.6 3.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        {double && (
          <path d="M6.2 6.6 9.1 9.5 15.3 3.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </svg>
    </span>
  )
}

const LABEL: Record<EmailStatus, string> = {
  draft: 'Draft',
  sending: 'Sending',
  sent: 'Sent',
  delivered: 'Delivered',
  opened: 'Opened (estimated)',
  read: 'Read',
  replied: 'Replied',
  failed: 'Failed',
  bounced: 'Bounced',
}

export function statusTone(status: EmailStatus): string {
  switch (status) {
    case 'read':
    case 'replied':
      return 'text-brand-600 dark:text-brand-300'
    case 'delivered':
      return 'text-navy-500 dark:text-navy-400'
    case 'failed':
    case 'bounced':
      return 'text-rose-600 dark:text-rose-400'
    case 'opened':
      return 'text-violet-600 dark:text-violet-300'
    default:
      return 'text-navy-400 dark:text-navy-500'
  }
}

export function StatusTicks({
  status, showLabel = false, className, title,
}: { status: EmailStatus; showLabel?: boolean; className?: string; title?: string }) {
  const label = title || LABEL[status]
  const icon = (() => {
    switch (status) {
      case 'draft':
        return <PenLine size={13} className="text-navy-400" />
      case 'sending':
        return <Clock size={13} className="text-amber-500" />
      case 'sent':
        return <Ticks className="animate-tick-pop" />
      case 'delivered':
        return <Ticks double className="animate-tick-pop" />
      case 'opened':
        return <Eye size={14} className="text-violet-500" />
      case 'read':
        return <Ticks double blue className="animate-tick-pop" />
      case 'replied':
        return (
          <span className="inline-flex items-center gap-0.5">
            <Ticks double blue className="animate-tick-pop" />
            <Reply size={11} className="text-brand-500" />
          </span>
        )
      case 'failed':
      case 'bounced':
        return <AlertTriangle size={13} className="text-rose-500" />
      default:
        return null
    }
  })()

  return (
    <span
      className={clsx('inline-flex items-center gap-1', showLabel ? statusTone(status) : '', className)}
      title={label}
      aria-label={label}
    >
      {icon}
      {showLabel && <span className="text-[11px] font-medium">{label}</span>}
    </span>
  )
}

/** Explicit legend explaining what each indicator means — used in tracking views. */
export function TickLegend({ compact }: { compact?: boolean }) {
  const rows: { icon: React.ReactNode; title: string; body: string }[] = [
    { icon: <Ticks />, title: 'Sent', body: 'Accepted by the sending service.' },
    { icon: <Ticks double />, title: 'Delivered', body: 'Recipient server confirmed receipt.' },
    { icon: <Eye size={15} className="text-violet-500" />, title: 'Opened (estimated)', body: 'A tracking pixel loaded. Not proof of reading.' },
    { icon: <Ticks double blue />, title: 'Read — blue ticks', body: 'Recipient confirmed reading on SANMAIL, or returned a read receipt.' },
    { icon: <AlertTriangle size={15} className="text-rose-500" />, title: 'Failed / bounced', body: 'Rejected or returned by the recipient server.' },
    { icon: <Clock size={15} className="text-amber-500" />, title: 'Waiting', body: 'No recipient activity recorded yet.' },
  ]
  return (
    <ul className={clsx('space-y-2.5', compact && 'space-y-1.5')}>
      {rows.map((r) => (
        <li key={r.title} className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-8 shrink-0 items-center justify-center rounded-md bg-navy-50 dark:bg-white/5">{r.icon}</span>
          <div>
            <p className="text-xs font-semibold text-navy-800 dark:text-navy-100">{r.title}</p>
            <p className="text-[11.5px] leading-snug text-navy-500 dark:text-navy-400">{r.body}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
