import type {
  AppState, Attachment, Contact, Email, EmailStatus, FollowUp, NotificationItem,
  Recipient, Settings, Signature, Template, TrackingEvent,
} from '../types'
import { ago, ahead, DAY, HOUR, MINUTE } from './dates'
import { analyseEmail } from './ai'
import { snippetOf } from './format'
import { uid } from './ids'

export const ME = { email: 'sanjai@sanmail.app', name: 'Sanjai Subramanian' }
const MY_EMAIL = 'sanjai@sanmail.app'

function ev(emailId: string, type: TrackingEvent['type'], at: string, confidence: TrackingEvent['confidence'], source: TrackingEvent['source'], detail?: string): TrackingEvent {
  return { id: uid('ev'), emailId, type, at, confidence, source, detail }
}

interface SeedInput {
  id: string
  direction: 'inbound' | 'outbound'
  from: { email: string; name?: string }
  to: Recipient[]
  subject: string
  body: string
  at: string
  folder?: Email['folder']
  status?: EmailStatus
  isRead?: boolean
  isStarred?: boolean
  isImportant?: boolean
  isPinned?: boolean
  tab?: Email['tab']
  aiCategory?: Email['aiCategory']
  labels?: string[]
  attachments?: Attachment[]
  threadId?: string
  tracking?: Partial<Email['tracking']>
  peerSanmail?: boolean
  scheduledAt?: string
  snoozedUntil?: string
  ai?: Email['ai']
}

const att = (name: string, size: number, type: string): Attachment => ({ id: uid('att'), name, size, type })

function mk(i: SeedInput): Email {
  const email: Email = {
    id: i.id,
    threadId: i.threadId || i.id,
    direction: i.direction,
    from: i.from,
    to: i.to,
    subject: i.subject,
    body: i.body,
    snippet: snippetOf(i.body),
    createdAt: i.at,
    folder: i.folder || (i.direction === 'inbound' ? 'inbox' : 'sent'),
    status: i.status || (i.direction === 'inbound' ? 'delivered' : 'sent'),
    isRead: i.isRead ?? i.direction === 'outbound',
    isStarred: i.isStarred || false,
    isImportant: i.isImportant || false,
    isPinned: i.isPinned || false,
    tab: i.tab || 'primary',
    aiCategory: i.aiCategory || 'work',
    labels: i.labels || [],
    attachments: i.attachments || [],
    tracking: {
      enabled: i.direction === 'outbound' ? i.tracking?.enabled ?? true : false,
      readReceiptRequested: i.tracking?.readReceiptRequested ?? true,
      timeline: i.tracking?.timeline || [],
      lastOpenedAt: i.tracking?.lastOpenedAt,
    },
    ai: i.ai,
    scheduledAt: i.scheduledAt,
    snoozedUntil: i.snoozedUntil,
    peerSanmail: i.peerSanmail ?? false,
    accountId: 'acc_primary',
  }
  if (!email.ai && i.direction === 'inbound') email.ai = analyseEmail(email)
  return email
}

const contacts: Contact[] = [
  { id: 'c1', name: 'Priya Raghavan', email: 'priya.raghavan@zohocorp.com', org: 'Zoho Corporation', title: 'Talent Acquisition Lead', groups: ['Recruitment', 'Work'], favorite: true, interactionCount: 9, lastContactedAt: ago(2 * HOUR), notes: 'Handles the platform engineering hiring loop. Prefers replies before 11am.' },
  { id: 'c2', name: 'Arjun Mehta', email: 'arjun.mehta@aspirelabs.io', org: 'Aspire Labs', title: 'Head of Product', groups: ['Clients'], favorite: true, interactionCount: 14, lastContactedAt: ago(1 * DAY), notes: 'Decision maker on the Q1 proposal.' },
  { id: 'c3', name: 'Ravi Kumar', email: 'ravi.kumar@sanmail.app', org: 'SANMAIL', title: 'Backend Engineer', groups: ['Team'], favorite: true, interactionCount: 22, lastContactedAt: ago(40 * MINUTE), notes: 'Owns the inbound webhook pipeline.' },
  { id: 'c4', name: 'Sneha Iyer', email: 'sneha.iyer@sanmail.app', org: 'SANMAIL', title: 'Product Designer', groups: ['Team'], favorite: false, interactionCount: 11, lastContactedAt: ago(3 * HOUR) },
  { id: 'c5', name: 'Nithya Balan', email: 'nithya@talentbridge.in', org: 'TalentBridge', title: 'Senior Recruiter', groups: ['Recruitment'], favorite: false, interactionCount: 5, lastContactedAt: ago(2 * DAY) },
  { id: 'c6', name: 'Vikram Shah', email: 'vikram.shah@northwind.co', org: 'Northwind Co', title: 'Procurement Manager', groups: ['Clients'], favorite: false, interactionCount: 3, lastContactedAt: ago(6 * DAY) },
  { id: 'c7', name: 'Meera Krishnan', email: 'meera.k@iitm.ac.in', org: 'IIT Madras', title: 'Associate Professor', groups: ['Education'], favorite: false, interactionCount: 2, lastContactedAt: ago(9 * DAY) },
  { id: 'c8', name: 'Deepak Rao', email: 'deepak.rao@outlook.com', org: 'Freelance', title: 'Copywriter', groups: ['Vendors'], favorite: false, interactionCount: 6, lastContactedAt: ago(4 * DAY) },
  { id: 'c9', name: 'Anita Desai', email: 'anita@blueorbit.studio', org: 'Blue Orbit Studio', title: 'Founder', groups: ['Clients', 'Design'], favorite: false, interactionCount: 4, lastContactedAt: ago(11 * DAY) },
  { id: 'c10', name: 'Support Team', email: 'support@sanmail.app', org: 'SANMAIL', title: 'Customer Support', groups: ['Support'], favorite: false, interactionCount: 1 },
]

const templates: Template[] = [
  { id: 't1', name: 'Interview follow-up', category: 'Recruitment', subject: 'Following up on our interview — {{role}}', body: 'Hi {{name}},\n\nThank you for taking the time to speak with me on {{date}}. I enjoyed learning about the team and the roadmap.\n\nI remain very interested in the role and would be glad to share any additional details.\n\nBest regards,\nSanjai' },
  { id: 't2', name: 'Client proposal cover', category: 'Sales', subject: 'Proposal — {{project}}', body: 'Hi {{name}},\n\nAttached is the proposal for {{project}}, covering scope, timeline and commercials.\n\nHappy to walk you through it on a short call this week.\n\nBest,\nSanjai' },
  { id: 't3', name: 'Payment reminder', category: 'Finance', subject: 'Gentle reminder — invoice {{number}}', body: 'Hi {{name}},\n\nA quick reminder that invoice {{number}} for {{amount}} was due on {{date}}.\n\nCould you confirm the expected payment date?\n\nThanks,\nSanjai' },
  { id: 't4', name: 'Meeting request', category: 'General', subject: '15 minutes to align on {{topic}}', body: 'Hi {{name}},\n\nWould 15 minutes this week work to align on {{topic}}? I am free Tuesday and Thursday afternoons.\n\nBest,\nSanjai' },
  { id: 't5', name: 'Thank you note', category: 'General', subject: 'Thank you, {{name}}', body: 'Hi {{name}},\n\nThank you for your help with {{topic}} — it made a real difference.\n\nBest regards,\nSanjai' },
]

const signatures: Signature[] = [
  { id: 's1', name: 'Work', isDefault: true, html: '<p><strong>Sanjai Subramanian</strong><br/>Product Engineer · SANMAIL<br/><a href="mailto:sanjai@sanmail.app">sanjai@sanmail.app</a></p>' },
  { id: 's2', name: 'Short', isDefault: false, html: '<p>— Sanjai</p>' },
]

const settings: Settings = {
  theme: 'light',
  autoReadReceipts: 'auto',
  openTrackingDefault: true,
  readReceiptDefault: true,
  signatureId: 's1',
  undoSeconds: 8,
  workingHours: { start: '09:30', end: '18:30', timezone: 'Asia/Kolkata' },
  outOfOffice: { enabled: false, message: '' },
  notifications: {
    incoming: true, delivered: true, opened: true, read: true,
    replies: true, followUps: true, aiSummary: true, dnd: false,
  },
  simulatePeers: true,
  language: 'en',
  density: 'comfortable',
}

const to = (email: string, name?: string, kind: Recipient['kind'] = 'to', onSanmail = false): Recipient => ({ email, name, kind, onSanmail })

function buildEmails(): Email[] {
  const list: Email[] = []

  // ── Inbound ──────────────────────────────────────────────────────────────
  const interview = mk({
    id: 'e_interview',
    direction: 'inbound',
    from: { email: 'priya.raghavan@zohocorp.com', name: 'Priya Raghavan' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Interview invitation — Platform Engineer (L3)',
    body: `<p>Hi Sanjai,</p>
<p>Thank you for applying to the Platform Engineer role. Your profile stood out and the team would like to move ahead to the technical round.</p>
<p>Could you confirm availability for <strong>Thursday, 11 December at 3:00 PM IST</strong>? The session runs for 60 minutes on Google Meet and covers system design plus a short live coding exercise.</p>
<p>Please also confirm that the attached job description matches your understanding of the role, and share your current notice period and expected CTC.</p>
<p>Looking forward to your confirmation.</p>
<p>Warm regards,<br/>Priya Raghavan<br/>Talent Acquisition · Zoho Corporation</p>`,
    at: ago(95 * MINUTE),
    isRead: false,
    isImportant: true,
    isPinned: true,
    aiCategory: 'recruitment',
    labels: ['Recruitment', 'Action needed'],
    attachments: [att('Platform-Engineer-L3-JD.pdf', 284_512, 'application/pdf')],
  })
  list.push(interview)

  const invoice = mk({
    id: 'e_invoice',
    direction: 'inbound',
    from: { email: 'arjun.mehta@aspirelabs.io', name: 'Arjun Mehta' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Invoice INV-2043 — payment status?',
    body: `<p>Hi Sanjai,</p>
<p>Our finance team is asking about invoice INV-2043 for ₹1,85,000, which was due on 30 November. Could you confirm whether it has been raised on your side and when we should expect it?</p>
<p>Also, can you send the revised SOW covering the extra two weeks of QA support? We need it before the quarter closes.</p>
<p>Thanks,<br/>Arjun</p>`,
    at: ago(4 * HOUR),
    isRead: false,
    isImportant: true,
    aiCategory: 'finance',
    labels: ['Finance', 'Client'],
  })
  list.push(invoice)

  const raviThread = 'e_ravi_thread'
  list.push(mk({
    id: 'e_ravi_1',
    threadId: raviThread,
    direction: 'inbound',
    from: { email: 'ravi.kumar@sanmail.app', name: 'Ravi Kumar' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Inbound webhook is dropping read events',
    body: `<p>Hey Sanjai,</p>
<p>Heads up — the inbound webhook dropped about 3% of read-receipt events yesterday between 14:00 and 16:00. I think the queue retry is swallowing the duplicates.</p>
<p>Can you look at the retry logic today? It is blocking the blue-tick rollout for external accounts.</p>
<p>Ravi</p>`,
    at: ago(6 * HOUR),
    isRead: true,
    peerSanmail: true,
    isImportant: true,
    aiCategory: 'work',
    labels: ['Engineering'],
  }))
  list.push(mk({
    id: 'e_ravi_2',
    threadId: raviThread,
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('ravi.kumar@sanmail.app', 'Ravi Kumar', 'to', true)],
    subject: 'Re: Inbound webhook is dropping read events',
    body: `<p>Ravi,</p><p>On it. I'll add an idempotency key on the event id and re-queue the failed batch. Will confirm once the replay finishes.</p><p>Sanjai</p>`,
    at: ago(5 * HOUR),
    status: 'replied',
    peerSanmail: true,
    tracking: { timeline: [ev('e_ravi_2', 'sent', ago(5 * HOUR), 'confirmed', 'sanmail'), ev('e_ravi_2', 'delivered', ago(5 * HOUR + 3000), 'confirmed', 'sanmail'), ev('e_ravi_2', 'read', ago(4.7 * HOUR), 'confirmed', 'sanmail', 'Read on SANMAIL web'), ev('e_ravi_2', 'replied', ago(4.2 * HOUR), 'confirmed', 'sanmail', 'Recipient replied')] },
  }))

  list.push(mk({
    id: 'e_sneha',
    direction: 'inbound',
    from: { email: 'sneha.iyer@sanmail.app', name: 'Sneha Iyer' },
    to: [to(MY_EMAIL, ME.name), to('ravi.kumar@sanmail.app', 'Ravi Kumar', 'cc', true)],
    subject: 'Design review — blue tick states v3',
    body: `<p>Hi Sanjai,</p>
<p>Uploaded the v3 specs for the tick states. Key changes: the "opened" state now uses an eye icon instead of a tick, and confirmed reads animate once on arrival so the change is noticeable without being noisy.</p>
<p>Two things I need from you:</p>
<p>1. Confirm the icon set we ship with (outline vs filled).<br/>2. Tell me whether we can show a per-recipient breakdown in the thread header for multi-recipient sends.</p>
<p>Deck attached. Review by Friday please.</p>
<p>Sneha</p>`,
    at: ago(9 * HOUR),
    isRead: true,
    isStarred: true,
    peerSanmail: true,
    aiCategory: 'work',
    labels: ['Design'],
    attachments: [att('SANMAIL-tick-states-v3.pdf', 1_482_112, 'application/pdf'), att('tick-assets.zip', 3_204_880, 'application/zip')],
  }))

  list.push(mk({
    id: 'e_nithya',
    direction: 'inbound',
    from: { email: 'nithya@talentbridge.in', name: 'Nithya Balan' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Senior Frontend role — ₹42–48 LPA, remote',
    body: `<p>Hi Sanjai,</p>
<p>I came across your work on real-time email tracking and think you would be a strong fit for a Senior Frontend role with a product company in Bengaluru (remote-first).</p>
<p>Compensation is ₹42–48 LPA plus ESOPs. Would you be open to a 20-minute introductory call this week?</p>
<p>Best,<br/>Nithya</p>`,
    at: ago(1 * DAY + 2 * HOUR),
    isRead: false,
    aiCategory: 'recruitment',
    labels: ['Recruitment'],
  }))

  list.push(mk({
    id: 'e_meera',
    direction: 'inbound',
    from: { email: 'meera.k@iitm.ac.in', name: 'Meera Krishnan' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Guest lecture — distributed systems, 18 Dec',
    body: `<p>Dear Sanjai,</p>
<p>We would be delighted to have you speak to our final-year batch on real-time event pipelines on 18 December, 10:00–11:30 AM, at the CS department seminar hall.</p>
<p>Please confirm by 12 December so we can publish the schedule. Travel reimbursement is available.</p>
<p>Kind regards,<br/>Prof. Meera Krishnan</p>`,
    at: ago(1 * DAY + 7 * HOUR),
    isRead: true,
    aiCategory: 'education',
    labels: ['Education'],
  }))

  list.push(mk({
    id: 'e_vikram',
    direction: 'inbound',
    from: { email: 'vikram.shah@northwind.co', name: 'Vikram Shah' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Renewal terms — need your sign-off',
    body: `<p>Sanjai,</p>
<p>Attached are the renewal terms for the annual plan. Pricing is unchanged at ₹9,60,000 with a 3% loyalty credit.</p>
<p>We need a signed copy before 31 December to hold the rate.</p>
<p>Vikram</p>`,
    at: ago(2 * DAY),
    isRead: true,
    isImportant: true,
    aiCategory: 'finance',
    labels: ['Finance', 'Contract'],
    attachments: [att('Northwind-renewal-2026.pdf', 612_400, 'application/pdf')],
  }))

  list.push(mk({
    id: 'e_github',
    direction: 'inbound',
    from: { email: 'notifications@github.com', name: 'GitHub' },
    to: [to(MY_EMAIL, ME.name)],
    subject: '[sanmail/core] PR #482 merged: idempotent tracking events',
    body: `<p>Your pull request #482 "Add idempotency key to tracking events" was merged into <strong>main</strong>.</p><p>2 commits, 4 files changed, 118 additions, 12 deletions.</p>`,
    at: ago(3 * HOUR),
    isRead: true,
    tab: 'updates',
    aiCategory: 'notifications',
    labels: ['Engineering'],
  }))

  list.push(mk({
    id: 'e_linkedin',
    direction: 'inbound',
    from: { email: 'messages-noreply@linkedin.com', name: 'LinkedIn' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'You appeared in 27 searches this week',
    body: `<p>Your profile appeared in 27 searches this week, up 18% from last week. Recruiters from 4 companies viewed your profile.</p>`,
    at: ago(1 * DAY + 5 * HOUR),
    isRead: true,
    tab: 'social',
    aiCategory: 'notifications',
  }))

  list.push(mk({
    id: 'e_amazon',
    direction: 'inbound',
    from: { email: 'deals@amazon.in', name: 'Amazon.in' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Up to 60% off on monitors and desk gear',
    body: `<p>Today's deals on 4K monitors, ergonomic chairs and standing desks. Offer ends midnight.</p>`,
    at: ago(2 * DAY + 3 * HOUR),
    isRead: true,
    tab: 'promotions',
    aiCategory: 'shopping',
  }))

  list.push(mk({
    id: 'e_irctc',
    direction: 'inbound',
    from: { email: 'tickets@irctc.co.in', name: 'IRCTC' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'E-ticket confirmed — 12627 Karnataka Express, 20 Dec',
    body: `<p>Your ticket is confirmed. PNR 4528 9931 04. Coach B3, Seat 42. Boarding at KSR Bengaluru 19:20 on 20 December.</p><p>Carry a valid photo ID.</p>`,
    at: ago(4 * DAY),
    isRead: true,
    tab: 'updates',
    aiCategory: 'travel',
    labels: ['Travel'],
  }))

  list.push(mk({
    id: 'e_support',
    direction: 'inbound',
    from: { email: 'anita@blueorbit.studio', name: 'Anita Desai' },
    to: [to('support@sanmail.app', 'SANMAIL Support')],
    subject: 'Blue ticks not appearing for our team',
    body: `<p>Hello,</p>
<p>We are on the Pro plan and read receipts are enabled for everyone, but our sales team still sees single grey ticks on internal emails. What are we missing?</p>
<p>This is blocking our rollout to 30 people.</p>
<p>Anita</p>`,
    at: ago(5 * HOUR),
    isRead: false,
    isImportant: true,
    aiCategory: 'support',
    labels: ['Support', 'Urgent'],
  }))

  list.push(mk({
    id: 'e_spam',
    direction: 'inbound',
    from: { email: 'security-alert@account-verify-portal.top', name: 'Account Security' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'URGENT: Your mailbox will be suspended in 24 hours',
    body: `<p>Dear user, your mailbox storage is full. Click here to verify your credentials immediately: http://account-verify-portal.top/login?token=8f2a</p><p>Failure to comply will result in permanent suspension.</p>`,
    at: ago(2 * DAY + 9 * HOUR),
    isRead: true,
    folder: 'spam',
    aiCategory: 'notifications',
    labels: ['Phishing'],
  }))

  // ── Outbound ─────────────────────────────────────────────────────────────
  const proposal = mk({
    id: 'e_proposal',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('arjun.mehta@aspirelabs.io', 'Arjun Mehta')],
    subject: 'Q1 platform proposal — Aspire Labs',
    body: `<p>Hi Arjun,</p><p>Attached is the Q1 proposal covering the tracking dashboard, read-receipt pipeline and the AI summary layer.</p><p>Timeline is 8 weeks with a team of three. Happy to walk through it on a call this week.</p><p>Best,<br/>Sanjai</p>`,
    at: ago(3 * DAY),
    status: 'opened',
    tracking: {
      timeline: [
        ev('e_proposal', 'sent', ago(3 * DAY), 'confirmed', 'provider'),
        ev('e_proposal', 'delivered', ago(3 * DAY - 4000), 'confirmed', 'provider'),
        ev('e_proposal', 'opened', ago(2 * DAY + 4 * HOUR), 'estimated', 'pixel', 'Open detected by tracking pixel · Google Mail proxy'),
        ev('e_proposal', 'opened', ago(6 * HOUR), 'estimated', 'pixel', 'Second open detected'),
      ],
      lastOpenedAt: ago(6 * HOUR),
    },
  })
  list.push(proposal)

  list.push(mk({
    id: 'e_followup_priya',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('priya.raghavan@zohocorp.com', 'Priya Raghavan')],
    subject: 'Following up — Platform Engineer application',
    body: `<p>Hi Priya,</p><p>Just following up on my application for the Platform Engineer role. I remain very interested and would be glad to share more detail on my real-time systems work.</p><p>Best,<br/>Sanjai</p>`,
    at: ago(2 * DAY),
    status: 'delivered',
    tracking: {
      timeline: [
        ev('e_followup_priya', 'sent', ago(2 * DAY), 'confirmed', 'provider'),
        ev('e_followup_priya', 'delivered', ago(2 * DAY - 6000), 'confirmed', 'provider', '250 2.0.0 OK'),
      ],
    },
  }))

  list.push(mk({
    id: 'e_ravi_report',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('ravi.kumar@sanmail.app', 'Ravi Kumar', 'to', true)],
    subject: 'Weekly tracking report — 12 sends, 9 reads',
    body: `<p>Ravi,</p><p>Numbers for the week: 12 sends, 9 confirmed reads, 2 estimated opens, 1 bounce. The bounce was the northwind.co address.</p><p>Sanjai</p>`,
    at: ago(2 * DAY + 2 * HOUR),
    status: 'read',
    peerSanmail: true,
    tracking: {
      timeline: [
        ev('e_ravi_report', 'sent', ago(2 * DAY + 2 * HOUR), 'confirmed', 'sanmail'),
        ev('e_ravi_report', 'delivered', ago(2 * DAY + 2 * HOUR - 2000), 'confirmed', 'sanmail'),
        ev('e_ravi_report', 'read', ago(2 * DAY + 1 * HOUR), 'confirmed', 'sanmail', 'Read on SANMAIL iOS'),
      ],
      lastOpenedAt: ago(2 * DAY + 1 * HOUR),
    },
  }))

  list.push(mk({
    id: 'e_failed',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('hr@aspirelab.io', 'Aspire HR')],
    subject: 'Re: onboarding documents',
    body: `<p>Hi,</p><p>Sending the signed onboarding documents as discussed.</p><p>Best,<br/>Sanjai</p>`,
    at: ago(1 * DAY + 6 * HOUR),
    status: 'failed',
    tracking: {
      timeline: [ev('e_failed', 'sent', ago(1 * DAY + 6 * HOUR), 'confirmed', 'provider'), ev('e_failed', 'failed', ago(1 * DAY + 6 * HOUR - 9000), 'confirmed', 'provider', '550 5.1.1 Recipient address rejected: domain not found')],
    },
  }))

  list.push(mk({
    id: 'e_bounce',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('vikram.shah@northwind.co', 'Vikram Shah')],
    subject: 'Signed renewal — Northwind',
    body: `<p>Vikram,</p><p>Signed copy attached. Please confirm receipt.</p><p>Sanjai</p>`,
    at: ago(4 * DAY),
    status: 'bounced',
    tracking: {
      timeline: [ev('e_bounce', 'sent', ago(4 * DAY), 'confirmed', 'provider'), ev('e_bounce', 'bounced', ago(4 * DAY - 30_000), 'confirmed', 'provider', 'Mailbox full — 452 4.2.2 over quota')],
    },
  }))

  list.push(mk({
    id: 'e_sneha_reply',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('sneha.iyer@sanmail.app', 'Sneha Iyer', 'to', true)],
    subject: 'Re: Design review — blue tick states v3',
    body: `<p>Sneha,</p><p>Outline set for now, filled only on confirmed read. Per-recipient breakdown is feasible — I'll expose it in the thread header behind a toggle.</p><p>Sanjai</p>`,
    at: ago(7 * HOUR),
    status: 'replied',
    peerSanmail: true,
    tracking: { timeline: [ev('e_sneha_reply', 'sent', ago(7 * HOUR), 'confirmed', 'sanmail'), ev('e_sneha_reply', 'delivered', ago(7 * HOUR - 1500), 'confirmed', 'sanmail'), ev('e_sneha_reply', 'read', ago(6.6 * HOUR), 'confirmed', 'sanmail', 'Read on SANMAIL Android'), ev('e_sneha_reply', 'replied', ago(6.1 * HOUR), 'confirmed', 'sanmail', 'Recipient replied')] },
  }))

  list.push(mk({
    id: 'e_deepak',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('deepak.rao@outlook.com', 'Deepak Rao', 'to'), to('anita@blueorbit.studio', 'Anita Desai', 'cc')],
    subject: 'Landing page copy — final round',
    body: `<p>Deepak,</p><p>Copy looks good. Two small edits in section 3 and we're done.</p><p>Anita is copied for sign-off.</p><p>Sanjai</p>`,
    at: ago(5 * DAY),
    status: 'opened',
    tracking: { timeline: [ev('e_deepak', 'sent', ago(5 * DAY), 'confirmed', 'provider'), ev('e_deepak', 'delivered', ago(5 * DAY - 5000), 'confirmed', 'provider'), ev('e_deepak', 'opened', ago(4 * DAY), 'estimated', 'pixel', 'Outlook image proxy fetch')], lastOpenedAt: ago(4 * DAY) },
  }))

  list.push(mk({
    id: 'e_draft',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('nithya@talentbridge.in', 'Nithya Balan')],
    subject: 'Re: Senior Frontend role — ₹42–48 LPA, remote',
    body: `<p>Hi Nithya,</p><p>Thanks for reaching out. The role sounds interesting — could you share the company name and the tech stack?</p>`,
    at: ago(3 * HOUR),
    folder: 'drafts',
    status: 'draft',
  }))

  list.push(mk({
    id: 'e_scheduled',
    direction: 'outbound',
    from: { email: MY_EMAIL, name: ME.name },
    to: [to('meera.k@iitm.ac.in', 'Meera Krishnan')],
    subject: 'Confirming the 18 Dec guest lecture',
    body: `<p>Dear Prof. Meera,</p><p>Happy to confirm 18 December, 10:00–11:30 AM. I'll share slides a week in advance.</p><p>Regards,<br/>Sanjai</p>`,
    at: ago(30 * MINUTE),
    folder: 'sent',
    status: 'draft',
    scheduledAt: ahead(2 * DAY),
  }))

  list.push(mk({
    id: 'e_archived',
    direction: 'inbound',
    from: { email: 'no-reply@coursera.org', name: 'Coursera' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Your certificate for "Distributed Systems" is ready',
    body: `<p>Congratulations — you completed the course with distinction. Your certificate is available in your profile.</p>`,
    at: ago(12 * DAY),
    folder: 'archive',
    isRead: true,
    aiCategory: 'education',
  }))

  list.push(mk({
    id: 'e_trash',
    direction: 'inbound',
    from: { email: 'noreply@promo-offers.biz', name: 'Promo Offers' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'You have won a ₹50,000 voucher',
    body: `<p>Claim your voucher now by submitting your bank details.</p>`,
    at: ago(8 * DAY),
    folder: 'trash',
    isRead: true,
    aiCategory: 'notifications',
  }))

  list.push(mk({
    id: 'e_snoozed',
    direction: 'inbound',
    from: { email: 'deepak.rao@outlook.com', name: 'Deepak Rao' },
    to: [to(MY_EMAIL, ME.name)],
    subject: 'Invoice for November copywriting',
    body: `<p>Hi Sanjai,</p><p>Attached is my November invoice for ₹38,000. No rush — whenever accounts is ready.</p><p>Deepak</p>`,
    at: ago(6 * DAY),
    folder: 'snoozed',
    snoozedUntil: ahead(2 * DAY),
    isRead: false,
    aiCategory: 'finance',
  }))

  return list
}

const notifications: NotificationItem[] = [
  { id: 'n1', type: 'read', title: 'Blue ticks — Ravi Kumar read your email', body: '"Weekly tracking report — 12 sends, 9 reads" was read on SANMAIL iOS.', at: ago(2 * DAY + 1 * HOUR), read: false, emailId: 'e_ravi_report' },
  { id: 'n2', type: 'opened', title: 'Estimated open — Arjun Mehta', body: 'Your Q1 proposal was opened again (tracking pixel). Not a confirmed read.', at: ago(6 * HOUR), read: false, emailId: 'e_proposal' },
  { id: 'n3', type: 'incoming', title: 'New email from Priya Raghavan', body: 'Interview invitation — Platform Engineer (L3)', at: ago(95 * MINUTE), read: false, emailId: 'e_interview' },
  { id: 'n4', type: 'failed', title: 'Delivery failed', body: 'hr@aspirelab.io — domain not found (550 5.1.1)', at: ago(1 * DAY + 6 * HOUR), read: true, emailId: 'e_failed' },
  { id: 'n5', type: 'bounce', title: 'Bounced — mailbox full', body: 'vikram.shah@northwind.co returned the message (452 4.2.2)', at: ago(4 * DAY), read: true, emailId: 'e_bounce' },
  { id: 'n6', type: 'ai-summary', title: 'SAN AI daily summary', body: '5 unread, 2 urgent, 3 emails awaiting your reply.', at: ago(9 * HOUR), read: true },
]

const followUps: FollowUp[] = [
  { id: 'f1', emailId: 'e_proposal', recipient: 'arjun.mehta@aspirelabs.io', subject: 'Q1 platform proposal — Aspire Labs', dueAt: ahead(1 * DAY), status: 'pending', createdAt: ago(3 * DAY), note: 'Opened twice but no reply — high intent.' },
  { id: 'f2', emailId: 'e_followup_priya', recipient: 'priya.raghavan@zohocorp.com', subject: 'Following up — Platform Engineer application', dueAt: ahead(3 * HOUR), status: 'pending', createdAt: ago(2 * DAY), note: 'Delivered 2 days ago, no read event.' },
  { id: 'f3', emailId: 'e_deepak', recipient: 'deepak.rao@outlook.com', subject: 'Landing page copy — final round', dueAt: ago(6 * HOUR), status: 'pending', createdAt: ago(5 * DAY), note: 'Overdue — last opened 4 days ago.' },
]

export function buildSeed(): AppState {
  const emails = buildEmails()
  return {
    session: null,
    emails,
    contacts,
    notifications,
    followUps,
    templates,
    signatures,
    accounts: [
      { id: 'acc_primary', address: MY_EMAIL, label: 'SANMAIL', provider: 'sanmail', status: 'connected', isPrimary: true },
      { id: 'acc_gmail', address: 'sanjai.cs@gmail.com', label: 'Gmail', provider: 'gmail', status: 'needs_setup', isPrimary: false },
    ],
    settings,
    integration: {
      supabase: 'not_configured',
      emailProvider: 'not_configured',
      emailProviderName: 'Resend',
      aiProvider: 'not_configured',
      aiProviderName: 'OpenAI',
      inboundWebhook: 'not_configured',
      storage: 'not_configured',
      mode: 'demo',
    },
    aiChat: [
      {
        id: 'ai_welcome',
        role: 'assistant',
        content:
          "I'm SAN AI. I can summarise your inbox, draft or rewrite replies, find messages in plain English, and chase emails that haven't been answered.\n\nI never send, delete or forward anything without your explicit approval.",
        at: ago(10 * MINUTE),
        actions: [
          { label: 'Summarise my inbox', kind: 'ask', payload: 'Summarise my inbox' },
          { label: 'What needs attention today?', kind: 'ask', payload: 'What needs my attention today?' },
          { label: 'Which emails have no reply?', kind: 'ask', payload: 'Which emails have no reply?' },
        ],
      },
    ],
    undo: null,
  }
}

export { MY_EMAIL }
