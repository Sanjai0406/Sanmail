import { forwardRef } from 'react'
import { Bell, Menu, Moon, Search, SlidersHorizontal, Sun, Plus, LogOut, ChevronDown } from 'lucide-react'
import { useApp } from '../state/store'
import { Avatar } from './ui'
import type { ViewKey } from '../App'

interface Props {
  query: string
  onQuery: (q: string) => void
  onOpenSidebar: () => void
  onOpenNotifications: () => void
  onCompose: () => void
  unread: number
  view: ViewKey
}

const TITLES: Record<ViewKey, string> = {
  mail: 'Mailbox', tracking: 'Tracking dashboard', followups: 'Follow-up center',
  contacts: 'Contacts', settings: 'Settings', ai: 'SAN AI',
}

const TopBar = forwardRef<HTMLInputElement, Props>(function TopBar(
  { query, onQuery, onOpenSidebar, onOpenNotifications, onCompose, unread, view }, ref,
) {
  const { state, updateSettings, signOut } = useApp()
  const dark = state.settings.theme === 'dark'

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-navy-100 bg-white/80 px-3 backdrop-blur dark:border-white/5 dark:bg-navy-900/60 sm:px-4">
      <button onClick={onOpenSidebar} className="btn-ghost lg:hidden" aria-label="Open menu"><Menu size={18} /></button>

      <div className="relative min-w-0 flex-1 max-w-2xl">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
        <input
          ref={ref}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder='Search mail — try "unread from recruiters" or "has:pdf"'
          aria-label="Search mail"
          className="w-full rounded-xl border border-navy-100 bg-navy-50/70 py-2.5 pl-9 pr-16 text-sm text-navy-800 outline-none transition placeholder:text-navy-400 focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/15 dark:border-white/5 dark:bg-white/5 dark:text-navy-100 dark:focus:bg-navy-900"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-navy-200 px-1.5 py-0.5 text-[10px] font-medium text-navy-400 dark:border-white/10 sm:block">/</kbd>
      </div>

      <button onClick={onCompose} className="btn-primary !px-3 md:hidden" aria-label="Compose"><Plus size={16} /></button>

      <div className="ml-auto flex items-center gap-1">
        <button className="btn-ghost hidden sm:inline-flex" aria-label="Filters" title="Advanced filters">
          <SlidersHorizontal size={17} />
        </button>
        <button onClick={() => updateSettings({ theme: dark ? 'light' : 'dark' })} className="btn-ghost hidden sm:inline-flex" aria-label="Toggle theme">
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <button onClick={onOpenNotifications} className="btn-ghost relative" aria-label="Notifications">
          <Bell size={17} />
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white">{unread}</span>
          )}
        </button>

        <div className="group relative ml-1">
          <button className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-navy-100/70 dark:hover:bg-white/5" aria-label="Account menu">
            <Avatar name={state.session?.name} email={state.session?.email} size="sm" />
            <ChevronDown size={14} className="hidden text-navy-400 sm:block" />
          </button>
          <div className="invisible absolute right-0 top-full z-30 w-60 rounded-2xl border border-navy-100 bg-white p-2 opacity-0 shadow-pop transition group-hover:visible group-hover:opacity-100 dark:border-white/10 dark:bg-navy-900">
            <div className="px-2 py-2">
              <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">{state.session?.name}</p>
              <p className="truncate text-xs text-navy-500">{state.session?.email}</p>
              <span className="mt-1.5 inline-flex rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                {state.session?.plan} plan
              </span>
            </div>
            <button onClick={signOut} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-navy-600 hover:bg-navy-50 dark:text-navy-200 dark:hover:bg-white/5">
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </header>
  )
})

export default TopBar
