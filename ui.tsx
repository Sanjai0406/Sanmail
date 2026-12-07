import React from 'react'
import { clsx } from './clsx'
import { colorFor, initials } from '../lib/format'

export function Avatar({
  name, email, size = 'md', className,
}: { name?: string; email?: string; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }) {
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-[11px]',
    md: 'h-10 w-10 text-xs',
    lg: 'h-12 w-12 text-sm',
  }
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white/70 dark:ring-navy-900',
        sizes[size],
        colorFor(name || email || '?'),
        className,
      )}
      aria-hidden="true"
    >
      {initials(name, email)}
    </span>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'blue' | 'green' | 'amber' | 'rose' | 'violet' }) {
  const tones = {
    neutral: 'bg-navy-100 text-navy-600 dark:bg-white/10 dark:text-navy-200',
    blue: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    violet: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  }
  return <span className={clsx('chip', tones[tone])}>{children}</span>
}

export function Modal({ open, onClose, children, title, wide }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string; wide?: boolean }) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className={clsx('relative w-full animate-slide-up rounded-t-3xl bg-white shadow-pop dark:bg-navy-900 sm:rounded-3xl', wide ? 'max-w-4xl' : 'max-w-lg')}>
        {children}
      </div>
    </div>
  )
}

export function EmptyState({ icon, title, body, action }: { icon: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-100 text-navy-400 dark:bg-white/5 dark:text-navy-400">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-navy-800 dark:text-navy-100">{title}</h3>
      {body && <p className="max-w-sm text-sm text-navy-500 dark:text-navy-400">{body}</p>}
      {action}
    </div>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition',
        checked ? 'bg-brand-600' : 'bg-navy-200 dark:bg-white/15',
      )}
    >
      <span className={clsx('inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition', checked ? 'translate-x-6' : 'translate-x-1')} style={{ height: 18, width: 18 }} />
    </button>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-xl bg-navy-100/80 p-1 dark:bg-white/5">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'rounded-lg px-3 py-1.5 text-xs font-medium transition',
            value === o.value ? 'bg-white text-navy-900 shadow-sm dark:bg-navy-800 dark:text-white' : 'text-navy-500 hover:text-navy-800 dark:text-navy-400 dark:hover:text-navy-100',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
