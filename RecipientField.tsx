import { useMemo, useRef, useState } from 'react'
import { AlertCircle, Check, Plus, X } from 'lucide-react'
import type { Contact, Recipient } from '../types'
import { useApp } from '../state/store'
import { isValidEmail, suggestDomainFix } from '../lib/format'
import { clsx } from './clsx'
import { Avatar } from './ui'

interface Props {
  label: string
  value: Recipient[]
  onChange: (next: Recipient[]) => void
  kind: 'to' | 'cc' | 'bcc'
  autoFocus?: boolean
}

export default function RecipientField({ label, value, onChange, kind, autoFocus }: Props) {
  const { state } = useApp()
  const [input, setInput] = useState('')
  const [focused, setFocused] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const allRecipients = [...value]

  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase()
    if (!q) return []
    const fromContacts = state.contacts
      .filter((c) => `${c.name} ${c.email} ${c.org || ''}`.toLowerCase().includes(q))
      .map((c) => ({ email: c.email, name: c.name, org: c.org, count: c.interactionCount }))
    const seen = new Set(fromContacts.map((c) => c.email))
    const fromMail = state.emails
      .flatMap((e) => [e.from, ...e.to])
      .filter((p) => p.email && !seen.has(p.email) && `${p.name || ''} ${p.email}`.toLowerCase().includes(q))
      .reduce<{ email: string; name?: string; org?: string; count: number }[]>((acc, p) => {
        if (acc.some((a) => a.email === p.email)) return acc
        acc.push({ email: p.email, name: p.name, count: 1 })
        return acc
      }, [])
    return [...fromContacts, ...fromMail].slice(0, 6)
  }, [input, state.contacts, state.emails])

  const addRecipient = (email: string, name?: string) => {
    const clean = email.trim().replace(/,$/, '')
    if (!clean) return
    if (!isValidEmail(clean)) {
      setHint(`"${clean}" is not a valid email address.`)
      return
    }
    if (allRecipients.some((r) => r.email.toLowerCase() === clean.toLowerCase())) {
      setHint(`${clean} is already added — duplicates are skipped.`)
      setInput('')
      return
    }
    const onSanmail = clean.toLowerCase().endsWith('@sanmail.app')
    onChange([...value, { email: clean, name, kind, onSanmail }])
    setInput('')
    setHint(null)
  }

  const remove = (email: string) => onChange(value.filter((r) => r.email !== email))

  const commitInput = () => {
    if (!input.trim()) return
    const parts = input.split(/[,;]/).map((p) => p.trim()).filter(Boolean)
    parts.forEach((p) => addRecipient(p))
  }

  const fix = input.includes('@') ? suggestDomainFix(input.trim()) : null

  return (
    <div className="relative border-b border-navy-100 px-4 py-2 dark:border-white/5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-9 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-navy-400">{label}</span>
        {value.map((r) => (
          <span key={r.email} className="inline-flex items-center gap-1.5 rounded-full bg-navy-100 py-0.5 pl-0.5 pr-1.5 text-[11.5px] text-navy-700 dark:bg-white/10 dark:text-navy-100">
            <Avatar name={r.name} email={r.email} size="xs" className="!h-5 !w-5 !text-[8px]" />
            {r.name || r.email}
            {r.onSanmail && <span title="SANMAIL user — confirmed read receipts available"><Check size={10} className="text-brand-500" /></span>}
            <button onClick={() => remove(r.email)} className="rounded-full p-0.5 text-navy-400 hover:bg-navy-200 hover:text-navy-700 dark:hover:bg-white/10" aria-label={`Remove ${r.email}`}>
              <X size={10} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          value={input}
          autoFocus={autoFocus}
          onChange={(e) => { setInput(e.target.value); setHint(null) }}
          onFocus={() => setFocused(true)}
          onBlur={() => { window.setTimeout(() => setFocused(false), 150); commitInput() }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Tab' || e.key === ',' || e.key === ';') {
              if (input.trim()) { e.preventDefault(); commitInput() }
            }
            if (e.key === 'Backspace' && !input && value.length) remove(value[value.length - 1].email)
          }}
          placeholder={value.length ? '' : 'name@company.com'}
          className="min-w-[160px] flex-1 bg-transparent py-0.5 text-[12.5px] outline-none placeholder:text-navy-400"
          aria-label={label}
        />
      </div>

      {hint && (
        <p className="mt-1 flex items-center gap-1 pl-10 text-[10.5px] text-rose-600"><AlertCircle size={10} /> {hint}</p>
      )}

      {fix && !hint && (
        <button
          onClick={() => { setInput(fix); addRecipient(fix) }}
          className="mt-1 ml-10 flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10.5px] font-medium text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-200"
        >
          <AlertCircle size={10} /> Did you mean {fix}?
        </button>
      )}

      {focused && suggestions.length > 0 && (
        <ul className="absolute left-4 right-4 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-navy-100 bg-white p-1 shadow-pop dark:border-white/10 dark:bg-navy-800">
          {suggestions.map((s) => (
            <li key={s.email}>
              <button
                onMouseDown={(e) => { e.preventDefault(); addRecipient(s.email, s.name) }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-navy-50 dark:hover:bg-white/5"
              >
                <Avatar name={s.name} email={s.email} size="xs" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium text-navy-800 dark:text-navy-100">{s.name || s.email}</span>
                  <span className="block truncate text-[10.5px] text-navy-400">{s.email}{s.org ? ` · ${s.org}` : ''}</span>
                </span>
                <Plus size={12} className="text-navy-300" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
