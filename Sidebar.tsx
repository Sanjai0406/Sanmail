import {
  Archive, Clock, FileText, Inbox, Mail, PenLine, Send, Settings as SettingsIcon,
  ShieldAlert, Sparkles, Star, Trash2, Users, Flag, Radar, Workflow, CircleDot,
} from 'lucide-react'
import type { ViewKey } from '../App'
import { clsx } from './clsx'
import { Logo } from './Logo'
import { useApp } from '../state/store'

export type MailboxKey =
  | 'inbox' | 'starred' | 'important' | 'snoozed' | 'sent' | 'drafts'
  | 'archive' | 'spam' | 'trash' | 'priority'

interface Props {
  box: MailboxKey
  view: ViewKey
  summary: { inbox: number; unread: number; starred: number; important: number; snoozed: number; sent: number; drafts: number; archive: number; spam: number; trash: number; notifications: number; followUps: number }
  onCompose: () => void
  onOpenMailbox: (key: MailboxKey) => void
  onOpenView: (view: ViewKey) => void
}

const MAILBOXES: { key: MailboxKey; label: string; icon: typeof Inbox }[] = [
  { key: 'inbox', label: 'Inbox', icon: Inbox },
  { key: 'priority', label: 'Priority', icon: CircleDot },
  { key: 'starred', label: 'Starred', icon: Star },
  { key: 'important', label: 'Important', icon: Flag },
  { key: 'snoozed', label: 'Snoozed', icon: Clock },
  { key: 'sent', label: 'Sent', icon: Send },
  { key: 'drafts', label: 'Drafts', icon: FileText },
  { key: 'archive', label: 'Archived', icon: Archive },
  { key: 'spam', label: 'Spam', icon: ShieldAlert },
  { key: 'trash', label: 'Trash', icon: Trash2 },
]

export default function Sidebar({ box, view, summary, onCompose, onOpenMailbox, onOpenView }: Props) {
  const { state } = useApp()
  const count = (key: MailboxKey): number | undefined => {
    const map: Record<MailboxKey, number> = {
      inbox: summary.unread, priority: 0, starred: summary.starred, important: summary.important,
      snoozed: summary.snoozed, sent: 0, drafts: summary.drafts, archive: 0, spam: summary.spam, trash: 0,
    }
    return map[key] || undefined
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-2 pb-4">
        <Logo size={30} withText />
        <span className="rounded-md bg-navy-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-navy-500 dark:bg-white/10 dark:text-navy-300">
          {state.integration.mode}
        </span>
      </div>

      <button onClick={onCompose} className="mb-4 flex items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 hover:shadow-md active:scale-[.99]">
        <PenLine size={16} /> Compose
      </button>

      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-0.5">
        {MAILBOXES.map(({ key, label, icon: Icon }) => {
          const active = view === 'mail' && box === key
          const c = count(key)
          return (
            <button key={key} onClick={() => onOpenMailbox(key)} className={clsx('nav-item', active && 'nav-item-active')}>
              <Icon size={17} className={clsx(active ? 'text-brand-600 dark:text-brand-300' : 'text-navy-400')} />
              <span className="flex-1 text-left">{label}</span>
              {c ? (
                <span className={clsx('rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold', active ? 'bg-brand-600 text-white' : 'bg-navy-200/70 text-navy-600 dark:bg-white/10 dark:text-navy-300')}>
                  {c}
                </span>
              ) : null}
            </button>
          )
        })}

        <div className="px-3 pb-1 pt-4"><span className="section-title">Intelligence</span></div>

        <button onClick={() => onOpenView('ai')} className={clsx('nav-item', view === 'ai' && 'nav-item-active')}>
          <Sparkles size={17} className="text-violet-500" />
          <span className="flex-1 text-left">SAN AI</span>
          <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">AI</span>
        </button>
        <button onClick={() => onOpenView('tracking')} className={clsx('nav-item', view === 'tracking' && 'nav-item-active')}>
          <Radar size={17} className="text-brand-500" />
          <span className="flex-1 text-left">Tracking</span>
        </button>
        <button onClick={() => onOpenView('followups')} className={clsx('nav-item', view === 'followups' && 'nav-item-active')}>
          <Workflow size={17} className="text-amber-500" />
          <span className="flex-1 text-left">Follow-ups</span>
          {summary.followUps > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">{summary.followUps}</span>
          )}
        </button>
        <button onClick={() => onOpenView('contacts')} className={clsx('nav-item', view === 'contacts' && 'nav-item-active')}>
          <Users size={17} className="text-navy-400" />
          <span className="flex-1 text-left">Contacts</span>
        </button>
        <button onClick={() => onOpenView('settings')} className={clsx('nav-item', view === 'settings' && 'nav-item-active')}>
          <SettingsIcon size={17} className="text-navy-400" />
          <span className="flex-1 text-left">Settings</span>
        </button>
      </nav>

      <div className="mt-3 rounded-2xl bg-gradient-to-br from-navy-900 to-navy-800 p-3.5 text-white dark:from-brand-600/20 dark:to-navy-900">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-200">
          <Mail size={12} /> {state.accounts.find((a) => a.isPrimary)?.address}
        </div>
        <p className="mt-1 text-[11px] leading-snug text-navy-300">
          {state.integration.mode === 'demo'
            ? 'Demo mode — local data, simulated delivery. Add keys in Settings to go live.'
            : 'Live mode — connected to your sending and AI providers.'}
        </p>
      </div>
    </div>
  )
}
