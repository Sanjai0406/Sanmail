import type { Email, EmailStatus, TrackingEvent } from '../types'
import { durationShort } from './dates'

export interface TrackingStats {
  totalSent: number
  delivered: number
  estimatedOpens: number
  confirmedReads: number
  replies: number
  awaiting: number
  failures: number
  avgResponseMs: number
  lastOpenedAt?: string
  deliveryRate: number
  readRate: number
  replyRate: number
}

export function trackingStats(emails: Email[]): TrackingStats {
  const sent = emails.filter((e) => e.direction === 'outbound' && e.status !== 'draft' && e.folder !== 'trash')
  const delivered = sent.filter((e) => ['delivered', 'opened', 'read', 'replied'].includes(e.status)).length
  const estimatedOpens = sent.filter((e) => e.tracking.timeline.some((t) => t.type === 'opened')).length
  const confirmedReads = sent.filter((e) => e.tracking.timeline.some((t) => t.type === 'read')).length
  const replies = sent.filter((e) => e.status === 'replied').length
  const failures = sent.filter((e) => e.status === 'failed' || e.status === 'bounced').length
  const awaiting = sent.filter((e) => !['replied', 'failed', 'bounced'].includes(e.status)).length

  const responseTimes = sent
    .filter((e) => e.status === 'replied')
    .map((e) => {
      const sentAt = new Date(e.createdAt).getTime()
      const replyAt = e.tracking.timeline.find((t) => t.type === 'replied')?.at
      return replyAt ? new Date(replyAt).getTime() - sentAt : NaN
    })
    .filter((n) => Number.isFinite(n) && n > 0)

  const opens = sent
    .flatMap((e) => e.tracking.timeline)
    .filter((t) => t.type === 'opened')
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))

  return {
    totalSent: sent.length,
    delivered,
    estimatedOpens,
    confirmedReads,
    replies,
    awaiting,
    failures,
    avgResponseMs: responseTimes.length ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : NaN,
    lastOpenedAt: opens[0]?.at,
    deliveryRate: sent.length ? Math.round((delivered / sent.length) * 100) : 0,
    readRate: sent.length ? Math.round((confirmedReads / sent.length) * 100) : 0,
    replyRate: sent.length ? Math.round((replies / sent.length) * 100) : 0,
  }
}

export interface RecipientStat {
  email: string
  name?: string
  sent: number
  reads: number
  opens: number
  replies: number
  lastActivity?: string
  confirmed: boolean
}

export function recipientStats(emails: Email[]): RecipientStat[] {
  const map = new Map<string, RecipientStat>()
  emails
    .filter((e) => e.direction === 'outbound' && e.status !== 'draft')
    .forEach((e) => {
      e.to.forEach((r) => {
        const cur = map.get(r.email) || { email: r.email, name: r.name, sent: 0, reads: 0, opens: 0, replies: 0, confirmed: false }
        cur.sent += 1
        if (e.tracking.timeline.some((t) => t.type === 'read')) cur.reads += 1
        if (e.tracking.timeline.some((t) => t.type === 'opened')) cur.opens += 1
        if (e.status === 'replied') cur.replies += 1
        const last = e.tracking.timeline[e.tracking.timeline.length - 1]?.at
        if (last && (!cur.lastActivity || +new Date(last) > +new Date(cur.lastActivity))) cur.lastActivity = last
        cur.confirmed = cur.reads > 0
        map.set(r.email, cur)
      })
    })
  return [...map.values()].sort((a, b) => b.sent - a.sent)
}

export const STATUS_LABEL: Record<EmailStatus, string> = {
  draft: 'Draft', sending: 'Sending', sent: 'Sent', delivered: 'Delivered', opened: 'Opened',
  read: 'Read', replied: 'Replied', failed: 'Failed', bounced: 'Bounced',
}

export function timelineLabel(t: TrackingEvent): string {
  switch (t.type) {
    case 'sent': return 'Sent'
    case 'delivered': return 'Delivered'
    case 'opened': return t.confidence === 'confirmed' ? 'Opened' : 'Opened (estimated)'
    case 'read': return 'Read — blue ticks'
    case 'replied': return 'Replied'
    case 'failed': return 'Delivery failed'
    case 'bounced': return 'Bounced'
    case 'clicked': return 'Link clicked'
    default: return t.type
  }
}

export { durationShort }
