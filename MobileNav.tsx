import { Inbox, PenLine, Radar, Sparkles, Users, Menu } from 'lucide-react'
import type { ViewKey } from '../App'
import { clsx } from './clsx'

export default function MobileNav({
  view, onView, onCompose, onMenu, unread, hideFab,
}: { view: ViewKey; onView: (v: ViewKey) => void; onCompose: () => void; onMenu: () => void; unread: number; hideFab?: boolean }) {
  const items: { key: ViewKey | 'menu'; label: string; icon: typeof Inbox; badge?: number }[] = [
    { key: 'mail', label: 'Inbox', icon: Inbox, badge: unread },
    { key: 'tracking', label: 'Tracking', icon: Radar },
    { key: 'ai', label: 'SAN AI', icon: Sparkles },
    { key: 'contacts', label: 'Contacts', icon: Users },
    { key: 'menu', label: 'More', icon: Menu },
  ]
  return (
    <nav className="relative flex shrink-0 items-center justify-around border-t border-navy-100 bg-white/95 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur dark:border-white/5 dark:bg-navy-900/95 md:hidden">
      {items.map(({ key, label, icon: Icon, badge }) => (
        <button
          key={key}
          onClick={() => (key === 'menu' ? onMenu() : onView(key as ViewKey))}
          className={clsx('relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium', view === key ? 'text-brand-600 dark:text-brand-400' : 'text-navy-500 dark:text-navy-400')}
        >
          <Icon size={19} />
          {label}
          {badge ? <span className="absolute right-1/4 top-1 rounded-full bg-rose-500 px-1 text-[8.5px] font-bold text-white">{badge}</span> : null}
        </button>
      ))}
      {!hideFab && (
        <button onClick={onCompose} className="absolute -top-6 right-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-pop" aria-label="Compose">
          <PenLine size={20} />
        </button>
      )}
    </nav>
  )
}
