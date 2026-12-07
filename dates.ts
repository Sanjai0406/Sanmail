export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

export const now = () => new Date()
export const iso = (d: Date) => d.toISOString()
export const ago = (ms: number) => iso(new Date(Date.now() - ms))
export const ahead = (ms: number) => iso(new Date(Date.now() + ms))

export function formatListDate(value: string): string {
  const d = new Date(value)
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  if (sameDay) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const yest = new Date(Date.now() - DAY)
  if (d.toDateString() === yest.toDateString()) return 'Yesterday'
  if (today.getTime() - d.getTime() < 6 * DAY)
    return d.toLocaleDateString([], { weekday: 'short' })
  return d.toLocaleDateString([], { day: '2-digit', month: 'short' })
}

export function formatFull(value: string): string {
  return new Date(value).toLocaleString([], {
    day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

export function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function relative(value: string): string {
  const diff = Date.now() - new Date(value).getTime()
  const abs = Math.abs(diff)
  const suffix = diff >= 0 ? 'ago' : 'from now'
  if (abs < MINUTE) return 'just now'
  if (abs < HOUR) return `${Math.round(abs / MINUTE)}m ${suffix}`
  if (abs < DAY) return `${Math.round(abs / HOUR)}h ${suffix}`
  if (abs < 7 * DAY) return `${Math.round(abs / DAY)}d ${suffix}`
  return new Date(value).toLocaleDateString([], { day: '2-digit', month: 'short' })
}

export function durationShort(ms: number): string {
  if (!isFinite(ms) || ms <= 0) return '—'
  const m = Math.round(ms / MINUTE)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rem = m % 60
  if (h < 24) return rem ? `${h}h ${rem}m` : `${h}h`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}
