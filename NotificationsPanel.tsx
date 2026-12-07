import { Bell, CheckCheck, X } from 'lucide-react'
import { useApp } from '../state/store'
import { relative } from '../lib/dates'
import { clsx } from './clsx'
import { EmptyState } from './ui'

const TONE: Record<string, string> = {
  read: 'bg-brand-500', delivered: 'bg-navy-400', opened: 'bg-violet-500',
  incoming: 'bg-emerald-500', replied: 'bg-brand-600', failed: 'bg-rose-500',
  bounce: 'bg-rose-500', sent: 'bg-emerald-500', scheduled: 'bg-amber-500',
  followup: 'bg-amber-500', 'ai-summary': 'bg-violet-600',
}

export default function NotificationsPanel({ onClose, onOpenEmail }: { onClose: () => void; onOpenEmail: (id: string) => void }) {
  const { state, readAllNotifications } = useApp()
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-navy-950/30 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[380px] flex-col border-l border-navy-100 bg-white shadow-pop dark:border-white/10 dark:bg-navy-900">
        <div className="flex items-center justify-between border-b border-navy-100 px-4 py-4 dark:border-white/5">
          <div className="flex items-center gap-2">
            <Bell size={16} className="text-brand-600" />
            <h2 className="text-sm font-semibold text-navy-900 dark:text-white">Notifications</h2>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={readAllNotifications} className="btn-ghost !px-2 !py-1 text-xs"><CheckCheck size={14} /> Mark all read</button>
            <button onClick={onClose} className="btn-ghost !px-2" aria-label="Close"><X size={16} /></button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {state.notifications.length === 0 ? (
            <EmptyState icon={<Bell size={20} />} title="No notifications" body="Delivery, open and read events will appear here." />
          ) : (
            <ul className="divide-y divide-navy-50 dark:divide-white/5">
              {state.notifications.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => n.emailId && onOpenEmail(n.emailId)}
                    className={clsx('flex w-full gap-3 px-4 py-3 text-left transition hover:bg-navy-50/70 dark:hover:bg-white/5', !n.read && 'bg-brand-50/40 dark:bg-brand-500/5')}
                  >
                    <span className={clsx('mt-1.5 h-2 w-2 shrink-0 rounded-full', TONE[n.type] || 'bg-navy-300')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-navy-900 dark:text-navy-100">{n.title}</span>
                      <span className="mt-0.5 block text-xs leading-snug text-navy-500 dark:text-navy-400">{n.body}</span>
                      <span className="mt-1 block text-[10.5px] text-navy-400">{relative(n.at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  )
}
