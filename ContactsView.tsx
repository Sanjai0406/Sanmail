import { useMemo, useRef, useState } from 'react'
import { Download, Mail, Pencil, Plus, Search, Trash2, Upload, Users, X, AlertCircle } from 'lucide-react'
import { useApp } from '../state/store'
import type { Contact } from '../types'
import { Avatar, EmptyState, Modal } from '../components/ui'
import { clsx } from '../components/clsx'
import { relative } from '../lib/dates'

const EMPTY: Omit<Contact, 'id' | 'interactionCount'> = {
  name: '', email: '', org: '', title: '', phone: '', notes: '', groups: [], favorite: false,
}

export default function ContactsView({ onComposeTo }: { onComposeTo: (email: string, name?: string) => void }) {
  const { state, addContact, updateContact, deleteContact } = useApp()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('All')
  const [editing, setEditing] = useState<Contact | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<Omit<Contact, 'id' | 'interactionCount'>>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const groups = useMemo(() => ['All', ...new Set(state.contacts.flatMap((c) => c.groups))], [state.contacts])

  const duplicates = useMemo(() => {
    const seen = new Map<string, number>()
    state.contacts.forEach((c) => seen.set(c.email.toLowerCase(), (seen.get(c.email.toLowerCase()) || 0) + 1))
    return [...seen.entries()].filter(([, n]) => n > 1).map(([email]) => email)
  }, [state.contacts])

  const filtered = state.contacts.filter((c) => {
    const matchQ = `${c.name} ${c.email} ${c.org || ''} ${c.title || ''}`.toLowerCase().includes(query.toLowerCase())
    const matchG = group === 'All' || c.groups.includes(group)
    return matchQ && matchG
  })

  const openEdit = (c: Contact) => {
    setEditing(c)
    setForm({ name: c.name, email: c.email, org: c.org, title: c.title, phone: c.phone, notes: c.notes, groups: c.groups, favorite: c.favorite })
    setError(null)
  }

  const save = () => {
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email)) {
      setError('A name and a valid email address are required.')
      return
    }
    if (state.contacts.some((c) => c.email.toLowerCase() === form.email.toLowerCase() && c.id !== editing?.id)) {
      setError('Another contact already uses this email address.')
      return
    }
    if (editing) updateContact(editing.id, form)
    else addContact(form)
    setEditing(null); setCreating(false); setForm(EMPTY); setError(null)
  }

  const exportCsv = () => {
    const rows = [['Name', 'Email', 'Organisation', 'Title', 'Phone', 'Groups', 'Notes']]
    state.contacts.forEach((c) => rows.push([c.name, c.email, c.org || '', c.title || '', c.phone || '', c.groups.join('|'), (c.notes || '').replace(/\n/g, ' ')]))
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'sanmail-contacts.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const importCsv = async (file: File) => {
    const text = await file.text()
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1)
    let added = 0
    lines.forEach((line) => {
      const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"').trim()) || []
      const [name, email, org, title, phone, groups] = cells
      if (email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && !state.contacts.some((c) => c.email === email)) {
        addContact({ name: name || email.split('@')[0], email, org, title, phone, groups: groups ? groups.split('|') : [], notes: '', favorite: false })
        added += 1
      }
    })
    setError(added ? null : 'No new contacts found in that file.')
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#f4f6fb] dark:bg-navy-950">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-navy-900 dark:text-white"><Users size={20} className="text-brand-600" /> Contacts</h1>
            <p className="mt-1 text-[12.5px] text-navy-500 dark:text-navy-400">{state.contacts.length} people · {groups.length - 1} groups</p>
          </div>
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
            <button onClick={() => fileRef.current?.click()} className="btn-outline text-xs"><Upload size={13} /> Import</button>
            <button onClick={exportCsv} className="btn-outline text-xs"><Download size={13} /> Export</button>
            <button onClick={() => { setCreating(true); setForm(EMPTY); setError(null) }} className="btn-primary text-xs"><Plus size={13} /> New contact</button>
          </div>
        </header>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, company" className="input !pl-9" />
          </div>
          <div className="flex flex-wrap gap-1">
            {groups.map((g) => (
              <button key={g} onClick={() => setGroup(g)} className={clsx('rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition', group === g ? 'bg-navy-900 text-white dark:bg-brand-600' : 'bg-white text-navy-600 ring-1 ring-navy-200 dark:bg-navy-900 dark:text-navy-300 dark:ring-white/10')}>{g}</button>
            ))}
          </div>
        </div>

        {duplicates.length > 0 && (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle size={12} /> Possible duplicates: {duplicates.join(', ')}
          </p>
        )}

        {filtered.length === 0 ? (
          <EmptyState icon={<Users size={20} />} title="No contacts" body="Add a contact, or import a CSV exported from Gmail or Outlook." />
        ) : (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {filtered.map((c) => (
              <div key={c.id} className="card group flex items-start gap-3 p-3.5">
                <Avatar name={c.name} email={c.email} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-navy-900 dark:text-white">{c.name}</p>
                  <p className="truncate text-[11px] text-navy-500 dark:text-navy-400">{c.title ? `${c.title} · ` : ''}{c.org || '—'}</p>
                  <p className="mt-0.5 truncate text-[11px] text-brand-600 dark:text-brand-400">{c.email}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {c.groups.map((g) => <span key={g} className="rounded bg-navy-100 px-1.5 py-0.5 text-[9.5px] font-medium text-navy-600 dark:bg-white/10 dark:text-navy-300">{g}</span>)}
                    <span className="text-[9.5px] text-navy-400">{c.interactionCount} emails{c.lastContactedAt ? ` · ${relative(c.lastContactedAt)}` : ''}</span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1 opacity-0 transition group-hover:opacity-100">
                  <button onClick={() => onComposeTo(c.email, c.name)} className="rounded-lg p-1.5 text-navy-400 hover:bg-brand-50 hover:text-brand-600" title="Email"><Mail size={13} /></button>
                  <button onClick={() => openEdit(c)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 hover:text-navy-700" title="Edit"><Pencil size={13} /></button>
                  <button onClick={() => deleteContact(c.id)} className="rounded-lg p-1.5 text-navy-400 hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={creating || Boolean(editing)} onClose={() => { setCreating(false); setEditing(null) }} title="Contact">
        <div className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-navy-900 dark:text-white">{editing ? 'Edit contact' : 'New contact'}</h3>
            <button onClick={() => { setCreating(false); setEditing(null) }} className="text-navy-400 hover:text-navy-700"><X size={16} /></button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { key: 'name', label: 'Full name', placeholder: 'Priya Raghavan' },
              { key: 'email', label: 'Email', placeholder: 'priya@company.com' },
              { key: 'org', label: 'Organisation', placeholder: 'Zoho Corporation' },
              { key: 'title', label: 'Job title', placeholder: 'Talent Acquisition Lead' },
              { key: 'phone', label: 'Phone', placeholder: '+91 98765 43210' },
              { key: 'groups', label: 'Groups (comma separated)', placeholder: 'Work, Recruitment' },
            ].map((f) => (
              <div key={f.key} className={f.key === 'name' || f.key === 'email' ? 'sm:col-span-2' : ''}>
                <label className="mb-1 block text-[11px] font-medium text-navy-500">{f.label}</label>
                <input
                  value={f.key === 'groups' ? form.groups.join(', ') : String((form as Record<string, unknown>)[f.key] || '')}
                  onChange={(e) => setForm({ ...form, [f.key]: f.key === 'groups' ? e.target.value.split(',').map((s) => s.trim()).filter(Boolean) : e.target.value })}
                  className="input" placeholder={f.placeholder}
                />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-navy-500">Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="input resize-none" placeholder="Anything worth remembering before you write to them" />
            </div>
          </div>
          {error && <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => { setCreating(false); setEditing(null) }} className="btn-ghost text-xs">Cancel</button>
            <button onClick={save} className="btn-primary text-xs">{editing ? 'Save changes' : 'Add contact'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
