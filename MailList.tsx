import { useMemo, useState } from 'react'
import {
  Archive, Check, ChevronDown, Inbox as InboxIcon, MailOpen, Paperclip, Pin, Search,
  Sparkles, Star, Trash2, X, AlertCircle, ArrowUpDown,
} from 'lucide-react'
import { useApp } from '../state/store'
import type { Email } from '../types'
import type { MailboxKey } from './Sidebar'
import { Avatar, EmptyState, Segmented } from './ui'
import { StatusTicks } from './StatusTicks'
import { clsx } from './clsx'
import { formatListDate, relative } from '../lib/dates'
import { naturalLanguageSearch } from '../lib/ai'

interface Props {
  box: MailboxKey
  query: string
  selectedId: string | null
  onSelect: (email: Email) => void
  onCompose: () => void
}

const TITLES: Record<MailboxKey, string> = {
  inbox: 'Inbox', priority: 'Priority inbox', starred: 'Starred', important: 'Important',
  snoozed: 'Snoozed', sent: 'Sent', drafts: 'Drafts', archive: 'Archived',
  spam: 'Spam', trash: 'Trash',
}

export default function MailList({ box, query, selectedId, onSelect, onCompose }: Props) {
  const { state, toggleStar, archive, trash, setRead } = useApp()
  const [tab, setTab] = useState<'primary' | 'promotions' | 'social' | 'updates'>('primary')
  const [selection, setSelection] = useState<string[]>([])
  const [sort, setSort] = useState<'date' | 'priority'>('date')
  const myEmail = state.session?.email || ''

  const inBox = useMemo(() => {
    const all = state.emails
    switch (box) {
      case 'inbox': return all.filter((e) => e.folder === 'inbox' && e.tab === tab)
      case 'priority': return all.filter((e) => e.folder === 'inbox' && (e.isImportant || e.ai?.urgent || (e.ai?.priorityScore ?? 0) >= 40))
      case 'starred': return all.filter((e) => e.isStarred && e.folder !== 'trash')
      case 'important': return all.filter((e) => e.isImportant && e.folder !== 'trash')
      case 'snoozed': return all.filter((e) => e.folder === 'snoozed')
      case 'sent': return all.filter((e) => e.folder === 'sent' && e.direction === 'outbound')
      case 'drafts': return all.filter((e) => e.folder === 'drafts')
      case 'archive': return all.filter((e) => e.folder === 'archive')
      case 'spam': return all.filter((e) => e.folder === 'spam')
      case 'trash': return all.filter((e) => e.folder === 'trash')
      default: return all
    }
  }, [state.emails, box, tab])

  // Search always looks across the whole mailbox (except trash) so a query is never
  // silently limited to whichever folder happens to be open.
  const nlResult = useMemo(() => {
    if (!query.trim()) return null
    const pool = state.emails.filter((e) => e.folder !== 'trash')
    const looksNatural = query.trim().split(/\s+/).length >= 2 || /[:"]/.test(query)
    if (looksNatural) return naturalLanguageSearch(query, pool, myEmail)
    return null
  }, [query, state.emails, myEmail])

  const emails = useMemo(() => {
    let list = nlResult ? nlResult.emails : inBox
    if (query.trim() && !nlResult) {
      const q = query.toLowerCase()
      list = state.emails.filter((e) => e.folder !== 'trash').filter((e) =>
        `${e.subject} ${e.from.email} ${e.from.name || ''} ${e.snippet} ${e.to.map((t) => t.email).join(' ')}`.toLowerCase().includes(q),
      )
    }
    const sorted = [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
      if (sort === 'priority') return (b.ai?.priorityScore ?? 0) - (a.ai?.priorityScore ?? 0)
      return +new Date(b.createdAt) - +new Date(a.createdAt)
    })
    return sorted
  }, [nlResult, inBox, query, sort, state.emails])

  const allSelected = emails.length > 0 && selection.length === emails.length

  const bulk = (fn: (id: string) => void) => {
    selection.forEach(fn)
    setSelection([])
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-navy-900">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3">
        <div className="flex items-baseline gap-2">
          <h1 className="text-[15px] font-semibold text-navy-900 dark:text-white">{query.trim() ? 'Search results' : TITLES[box]}</h1>
          <span className="text-xs text-navy-400">{emails.length}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSort(sort === 'date' ? 'priority' : 'date')}
            className="btn-ghost !px-2 !py-1 text-[11px]"
            title="Toggle sort"
          >
            <ArrowUpDown size={13} /> {sort === 'date' ? 'Newest' : 'Priority'}
          </button>
          <button className="btn-ghost !px-2 !py-1" aria-label="More"><ChevronDown size={14} /></button>
        </div>
      </div>

      {box === 'inbox' && !query && (
        <div className="px-3 pb-2">
          <Segmented
            value={tab}
            onChange={(v) => setTab(v)}
            options={[
              { value: 'primary', label: 'Primary' },
              { value: 'promotions', label: 'Promotions' },
              { value: 'social', label: 'Social' },
              { value: 'updates', label: 'Updates' },
            ]}
          />
        </div>
      )}

      {nlResult && (
        <div className="mx-3 mb-2 rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2 dark:border-violet-500/20 dark:bg-violet-500/10">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
            <Sparkles size={12} /> SAN AI search
          </p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-violet-900/80 dark:text-violet-200/80">{nlResult.explanation}</p>
          {nlResult.interpreted.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {nlResult.interpreted.map((i) => (
                <span key={i.label + i.value} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-violet-700 ring-1 ring-violet-200 dark:bg-navy-900 dark:text-violet-300 dark:ring-violet-500/20">
                  {i.label}: {i.value}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {selection.length > 0 && (
        <div className="mx-3 mb-2 flex items-center gap-1 rounded-xl bg-navy-900 px-2 py-1.5 text-white dark:bg-brand-600">
          <span className="px-1.5 text-[11px] font-semibold">{selection.length} selected</span>
          <div className="ml-auto flex items-center gap-0.5">
            <button onClick={() => bulk((id) => setRead(id, true))} className="rounded-lg p-1.5 hover:bg-white/10" title="Mark read"><MailOpen size={14} /></button>
            <button onClick={() => bulk(archive)} className="rounded-lg p-1.5 hover:bg-white/10" title="Archive"><Archive size={14} /></button>
            <button onClick={() => bulk(trash)} className="rounded-lg p-1.5 hover:bg-white/10" title="Delete"><Trash2 size={14} /></button>
            <button onClick={() => setSelection([])} className="rounded-lg p-1.5 hover:bg-white/10" title="Clear"><X size={14} /></button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {emails.length === 0 ? (
          <EmptyState
            icon={query ? <Search size={20} /> : <InboxIcon size={20} />}
            title={query ? 'No messages match' : 'Nothing here'}
            body={query ? 'Try fewer words, or clear the search box.' : box === 'drafts' ? 'Drafts save automatically while you compose.' : 'This mailbox is empty.'}
            action={!query && <button onClick={onCompose} className="btn-primary mt-1">Compose</button>}
          />
        ) : (
          <ul>
            {emails.map((e) => {
              const unread = !e.isRead
              const isSent = e.direction === 'outbound'
              return (
                <li key={e.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(e)}
                    onKeyDown={(ev) => { if (ev.key === 'Enter') onSelect(e) }}
                    className={clsx(
                      'group relative flex cursor-pointer gap-3 border-b border-navy-50 px-3 py-2.5 transition dark:border-white/5',
                      selectedId === e.id ? 'bg-brand-50/80 dark:bg-brand-500/10' : 'hover:bg-navy-50/70 dark:hover:bg-white/5',
                      unread && selectedId !== e.id && 'bg-white dark:bg-navy-900',
                    )}
                  >
                    {unread && <span className="absolute left-0 top-0 h-full w-[3px] bg-brand-500" />}

                    <button
                      onClick={(ev) => { ev.stopPropagation(); toggleStar(e.id) }}
                      className="mt-1 shrink-0 self-start p-0.5 text-navy-300 transition hover:text-amber-400"
                      aria-label={e.isStarred ? 'Unstar' : 'Star'}
                    >
                      <Star size={14} className={e.isStarred ? 'fill-amber-400 text-amber-400' : ''} />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Avatar name={isSent ? e.to[0]?.name || 'You' : e.from.name} email={isSent ? e.to[0]?.email : e.from.email} size="sm" />
                        <span className={clsx('min-w-0 flex-1 truncate text-[13px]', unread ? 'font-semibold text-navy-900 dark:text-white' : 'font-medium text-navy-700 dark:text-navy-200')}>
                          {isSent ? `To: ${e.to.map((t) => t.name || t.email).join(', ') || '(no recipient)'}` : e.from.name || e.from.email}
                        </span>
                        {e.isPinned && <Pin size={11} className="shrink-0 text-brand-500" />}
                        <span className={clsx('shrink-0 text-[10.5px]', unread ? 'font-semibold text-brand-600 dark:text-brand-400' : 'text-navy-400')}>
                          {formatListDate(e.createdAt)}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 pl-[42px]">
                        <span className={clsx('min-w-0 flex-1 truncate text-[12.5px]', unread ? 'font-semibold text-navy-800 dark:text-navy-100' : 'text-navy-600 dark:text-navy-300')}>
                          {e.subject}
                        </span>
                        {e.attachments.length > 0 && <Paperclip size={11} className="shrink-0 text-navy-400" />}
                      </div>

                      <p className="mt-0.5 truncate pl-[42px] text-[11.5px] leading-snug text-navy-400 dark:text-navy-500">{e.snippet}</p>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 pl-[42px]">
                        {isSent && <StatusTicks status={e.status} showLabel />}
                        {e.labels.slice(0, 2).map((l) => (
                          <span key={l} className="rounded bg-navy-100 px-1.5 py-0.5 text-[9.5px] font-medium text-navy-600 dark:bg-white/10 dark:text-navy-300">{l}</span>
                        ))}
                        {e.ai?.urgent && <span className="flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><AlertCircle size={9} />Urgent</span>}
                        {e.attachments.length > 0 && <span className="text-[9.5px] text-navy-400">{e.attachments.length} attachment{e.attachments.length > 1 ? 's' : ''}</span>}
                      </div>
                    </div>

                    <button
                      onClick={(ev) => { ev.stopPropagation(); setSelection((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id])) }}
                      className={clsx(
                        'mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition',
                        selection.includes(e.id)
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-navy-200 bg-white opacity-0 group-hover:opacity-100 dark:border-white/20 dark:bg-navy-900',
                      )}
                      aria-label="Select"
                    >
                      {selection.includes(e.id) && <Check size={10} />}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-navy-100 px-3 py-1.5 text-[10.5px] text-navy-400 dark:border-white/5">
        <button
          onClick={() => setSelection(allSelected ? [] : emails.map((e) => e.id))}
          className="rounded px-1.5 py-1 hover:bg-navy-100/60 dark:hover:bg-white/5"
        >
          {allSelected ? 'Clear selection' : 'Select all'}
        </button>
        <span className="hidden sm:block">Updated {relative(new Date().toISOString())}</span>
      </div>
    </div>
  )
}
