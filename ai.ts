/**
 * SAN AI — local intelligence engine.
 *
 * This module is the deterministic, offline brain that runs in demo mode and as
 * the fallback when no AI provider key is configured. `complete()` in
 * lib/provider.ts routes the same tasks to OpenAI/Gemini server-side when a key
 * exists, so every feature works identically in both modes.
 */
import type { AiMeta, Email } from '../types'
import { htmlToText, snippetOf } from './format'

const STOP = new Set(
  ('a an the and or but if then so of to in on at for with from by as is are was were be been being this that these those it its ' +
    'i you he she we they me my your our their not no yes do does did have has had will would can could should may might must ' +
    'about into over under than too very just also more most some any all').split(' '),
)

export function keywords(text: string, limit = 12): string[] {
  const counts = new Map<string, number>()
  for (const raw of text.toLowerCase().match(/[a-z][a-z'+-]{2,}/g) || []) {
    if (STOP.has(raw)) continue
    counts.set(raw, (counts.get(raw) || 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([w]) => w)
}

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 24)
}

const DATE_RE =
  /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tomorrow|next week|next month|end of (?:day|week|month)|eod|eow)\b[^.\n]{0,40}/gi

const ACTION_RE =
  /\b(please|kindly|can you|could you|need you to|you must|you should|make sure|send me|share|review|confirm|approve|sign|submit|prepare|update|reply|let me know|get back)\b/i

const QUESTION_RE = /[^.?!]*\?/g

export function analyseEmail(email: Email): AiMeta {
  const text = `${email.subject}. ${htmlToText(email.body)}`
  const sents = sentences(text)
  const deadlines = [...new Set((text.match(DATE_RE) || []).map((s) => s.trim()))].slice(0, 5)
  const questions = [...new Set((text.match(QUESTION_RE) || []).map((s) => s.trim()))]
    .filter((q) => q.length > 12)
    .slice(0, 4)
  const actionItems = sents.filter((s) => ACTION_RE.test(s)).slice(0, 5)

  const urgencyHits = (
    text.match(/\b(urgent|asap|immediately|today|deadline|overdue|critical|action required|final notice)\b/gi) || []
  ).length
  const questionHits = questions.length
  const priorityScore = Math.min(
    100,
    Math.round(urgencyHits * 18 + questionHits * 8 + (email.attachments.length ? 6 : 0) + (email.isImportant ? 15 : 0)),
  )

  const summary =
    sents.length === 0
      ? snippetOf(email.body, 180)
      : sents
          .slice(0, 2)
          .join(' ')
          .slice(0, 320)

  const negative = /\b(issue|problem|delay|failed|error|disappointed|escalate|refund)\b/i.test(text)
  const positive = /\b(thanks|thank you|great|excellent|happy|pleased|congratulations|approved)\b/i.test(text)

  return {
    summary,
    actionItems,
    deadlines,
    questions,
    urgent: urgencyHits > 0 || priorityScore >= 60,
    priorityScore,
    sentiment: negative ? 'negative' : positive ? 'positive' : 'neutral',
  }
}

export interface ReplyOption {
  label: string
  body: string
}

export function suggestReplies(email: Email, userName: string): ReplyOption[] {
  const first = (userName || 'there').split(' ')[0]
  const text = htmlToText(email.body)
  const senderFirst = (email.from.name || email.from.email).split(/[\s@]/)[0]
  const asks = (text.match(QUESTION_RE) || []).map((q) => q.trim()).slice(0, 2)
  const meeting = /\b(meet|call|discuss|schedule|slot|calendar|zoom|teams)\b/i.test(text)
  const offer = /\b(offer|role|position|candidate|interview)\b/i.test(text)
  const invoice = /\b(invoice|payment|amount|billing|quote)\b/i.test(text)

  const options: ReplyOption[] = []

  options.push({
    label: 'Quick reply',
    body: `Hi ${senderFirst},\n\nThanks for your email — noted, and I'll come back to you shortly.\n\nBest,\n${first}`,
  })

  options.push({
    label: 'Professional reply',
    body:
      `Hi ${senderFirst},\n\nThank you for reaching out about ${email.subject.toLowerCase()}.\n\n` +
      (asks.length
        ? `On your questions:\n${asks.map((q) => `• ${q} — I'll confirm the details and revert by tomorrow.`).join('\n')}\n\n`
        : `I've reviewed the details you shared and will follow up with a full response by tomorrow.\n\n`) +
      `If anything is time-sensitive, feel free to call me directly.\n\nBest regards,\n${first}`,
  })

  if (meeting) {
    options.push({
      label: 'Meeting confirmation',
      body: `Hi ${senderFirst},\n\nThat works for me. I'm available tomorrow between 10:00 and 12:00, or Thursday afternoon.\n\nPlease send an invite for whichever slot suits you and I'll accept it.\n\nBest,\n${first}`,
    })
  }

  if (offer) {
    options.push({
      label: 'Interview confirmation',
      body: `Hi ${senderFirst},\n\nThank you for the invitation — I'm glad to confirm my availability for the interview.\n\nI'm free on the proposed slot and will join 5 minutes early. Please share the meeting link or location.\n\nLooking forward to speaking with the team.\n\nBest regards,\n${first}`,
    })
  }

  if (invoice) {
    options.push({
      label: 'Request for clarification',
      body: `Hi ${senderFirst},\n\nThanks for sending this across. Before I process it, could you confirm:\n\n1. The exact amount and currency\n2. The payment reference to quote\n3. The expected settlement date\n\nOnce I have these I'll action it right away.\n\nBest,\n${first}`,
    })
  }

  options.push({
    label: 'Polite decline',
    body: `Hi ${senderFirst},\n\nThank you for thinking of me. Unfortunately I won't be able to take this on at the moment, as my current commitments don't leave room to do it justice.\n\nI'd be glad to help if the timeline shifts, or to point you to someone who can.\n\nBest regards,\n${first}`,
  })

  options.push({
    label: 'Detailed reply',
    body:
      `Hi ${senderFirst},\n\nThanks for the detailed note — I've gone through it carefully.\n\n` +
      `Where things stand:\n• I've reviewed the points you raised and they're reasonable.\n• The items that need a decision are the timeline and the owner for each step.\n• Nothing here blocks us from starting this week.\n\n` +
      `Proposed next step: I'll send a short summary with owners and dates by end of day tomorrow, and we can adjust from there.\n\nBest regards,\n${first}`,
  })

  return options
}

export interface GenerateInput {
  intent: string
  tone: 'professional' | 'casual' | 'formal' | 'friendly' | 'persuasive'
  recipientName?: string
  senderName: string
  points?: string
  length: 'short' | 'medium' | 'long'
}

const TONE_OPEN: Record<GenerateInput['tone'], string> = {
  professional: 'I hope this message finds you well.',
  casual: 'Hope you are doing well!',
  formal: 'I trust this message finds you well.',
  friendly: 'Hope your week is going well!',
  persuasive: 'I wanted to reach out about something I think is worth your time.',
}

const TONE_CLOSE: Record<GenerateInput['tone'], string> = {
  professional: 'Please let me know if you need anything further.',
  casual: 'Let me know what you think!',
  formal: 'I look forward to your response at your earliest convenience.',
  friendly: 'Happy to jump on a quick call if that is easier.',
  persuasive: 'I would welcome 15 minutes to walk you through it.',
}

export function generateEmail(input: GenerateInput): { subject: string; body: string } {
  const first = (input.senderName || 'SANMAIL user').split(' ')[0]
  const to = input.recipientName?.split(' ')[0] || 'there'
  const points = (input.points || '').trim()
  const bullets = points
    .split(/\n|;|\.\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const intent = input.intent.trim() || 'follow up on our conversation'

  const subjectBase =
    intent.length > 70 ? `${intent.slice(0, 67)}…` : intent.charAt(0).toUpperCase() + intent.slice(1)
  const subject = /^(re:|subject:)/i.test(subjectBase) ? subjectBase : subjectBase

  const detail =
    bullets.length > 0
      ? `\n\n${bullets.map((b) => `• ${b}`).join('\n')}\n`
      : '\n\n'

  const medium =
    `Hi ${to},\n\n${TONE_OPEN[input.tone]}\n\n` +
    `I'm writing regarding ${intent.replace(/^to\s+/i, '')}.` +
    detail +
    `\n${TONE_CLOSE[input.tone]}\n\nBest regards,\n${first}`

  const short =
    `Hi ${to},\n\n${TONE_OPEN[input.tone]} Writing about ${intent.replace(/^to\s+/i, '')}.` +
    (bullets.length ? ` ${bullets[0]}.` : '') +
    `\n\n${TONE_CLOSE[input.tone]}\n\nBest,\n${first}`

  const long =
    `Hi ${to},\n\n${TONE_OPEN[input.tone]}\n\n` +
    `I'm writing regarding ${intent.replace(/^to\s+/i, '')}. I wanted to set out the full context so nothing is left unclear.\n` +
    detail +
    `\nWhere things stand from my side:\n` +
    `• The background is covered above and there are no open blockers.\n` +
    `• The next step is the one described, and I'm ready to move as soon as you confirm.\n` +
    `• If a different sequence works better for you, I'm happy to adjust.\n\n` +
    `${TONE_CLOSE[input.tone]}\n\nBest regards,\n${first}`

  return { subject, body: input.length === 'short' ? short : input.length === 'long' ? long : medium }
}

export type RewriteMode = 'professional' | 'shorter' | 'longer' | 'grammar' | 'friendly' | 'assertive'

export function rewrite(text: string, mode: RewriteMode): string {
  const clean = text.replace(/\s+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim()
  switch (mode) {
    case 'shorter': {
      const parts = clean.split(/\n{2,}/).filter(Boolean)
      const kept = parts.length > 2 ? [parts[0], parts[parts.length - 1]] : parts
      return kept
        .map((p) =>
          sentences(p)
            .slice(0, 2)
            .join(' ') || p,
        )
        .join('\n\n')
    }
    case 'longer':
      return `${clean}\n\nTo add a little context: this is something I'd like to close out this week, and I'm happy to adjust the approach if that makes it easier on your side. Do let me know if you'd prefer a short call instead of email.`
    case 'grammar': {
      return clean
        .replace(/\s+([,.!?;:])/g, '$1')
        .replace(/([,.!?;:])(?=[A-Za-z])/g, '$1 ')
        .replace(/\bi\b/g, 'I')
        .replace(/\bdont\b/gi, "don't")
        .replace(/\bcant\b/gi, "can't")
        .replace(/\bwont\b/gi, "won't")
        .replace(/\bim\b/gi, "I'm")
        .replace(/\bplease do the needful\b/gi, 'please take the necessary action')
        .replace(/\bkindly revert\b/gi, 'please reply')
    }
    case 'friendly':
      return `Hi,\n\n${clean.replace(/^Hi[^\n]*\n+/i, '')}\n\nThanks so much — really appreciate you taking a look!\n\nCheers`
    case 'assertive':
      return `${clean}\n\nTo be clear on timing: I need a decision by end of day tomorrow so we can keep to the agreed schedule. If I don't hear back, I'll proceed with the default option.`
    case 'professional':
    default:
      return `Hello,\n\n${clean
        .replace(/^hi[^\n]*\n+/i, '')
        .replace(/\bthanks\b/gi, 'Thank you')
        .replace(/\bcheers\b/gi, 'Best regards')
        .replace(/\bok\b/gi, 'understood')}\n\nI look forward to your response.\n\nBest regards`
  }
}

export interface SearchResult {
  emails: Email[]
  explanation: string
  interpreted: { label: string; value: string }[]
}

/** Natural-language search over the user's own mailbox (demo mode). */
export function naturalLanguageSearch(query: string, emails: Email[], myEmail: string): SearchResult {
  const q = query.toLowerCase().trim()
  const interpreted: { label: string; value: string }[] = []
  let pool = emails.slice()
  const textOf = (e: Email) => `${e.subject} ${e.from.email} ${e.from.name || ''} ${htmlToText(e.body)} ${e.labels.join(' ')} ${e.aiCategory}`.toLowerCase()
  const stems = (k: string) => {
    const out = new Set([k])
    for (const suffix of ['s', 'es', 'ing', 'ed', 'er', 'ers']) {
      if (k.length > suffix.length + 2 && k.endsWith(suffix)) out.add(k.slice(0, -suffix.length))
    }
    return [...out]
  }
  const hasKeyword = (text: string, k: string) => stems(k).some((stem) => text.includes(stem))

  const fromMatch = q.match(/from\s+([a-z0-9._%+-]+(?:@[a-z0-9.-]+)?)/)
  if (fromMatch) {
    // "from X" filters on the sender only — an address, a name, or a domain.
    const token = fromMatch[1]
    const narrowed = pool.filter(
      (e) =>
        e.from.email.toLowerCase().includes(token) ||
        (e.from.name || '').toLowerCase().includes(token),
    )
    if (narrowed.length > 0) {
      pool = narrowed
      interpreted.push({ label: 'From', value: fromMatch[1] })
    }
    // If nothing is from that sender the token simply becomes a topic keyword below,
    // so the search never returns zero just because the sender is unknown.
  }

  if (/\bunread\b/.test(q)) {
    pool = pool.filter((e) => !e.isRead)
    interpreted.push({ label: 'Status', value: 'unread' })
  }
  if (/\bstarred\b/.test(q)) {
    pool = pool.filter((e) => e.isStarred)
    interpreted.push({ label: 'Flag', value: 'starred' })
  }
  if (/\b(haven'?t|have not|no|not)\s+(replied|responded|got a reply|received a reply)/.test(q) || /\bawaiting\b/.test(q)) {
    pool = pool.filter((e) => e.direction === 'outbound' && e.status !== 'replied')
    interpreted.push({ label: 'Filter', value: 'awaiting reply' })
  }
  if (/\b(i sent|sent emails|outgoing)\b/.test(q)) {
    pool = pool.filter((e) => e.direction === 'outbound')
    interpreted.push({ label: 'Folder', value: 'sent' })
  }
  if (/\b(received|inbox|incoming)\b/.test(q)) {
    pool = pool.filter((e) => e.direction === 'inbound')
    interpreted.push({ label: 'Folder', value: 'inbox' })
  }

  const attachMatch = q.match(/\b(pdf|docx?|xlsx?|pptx?|png|jpe?g|zip|csv|txt)\b/)
  if (attachMatch) {
    const ext = attachMatch[1]
    pool = pool.filter((e) => e.attachments.some((a) => a.name.toLowerCase().endsWith(ext)))
    interpreted.push({ label: 'Attachment', value: ext.toUpperCase() })
  } else if (/\battach/.test(q)) {
    pool = pool.filter((e) => e.attachments.length > 0)
    interpreted.push({ label: 'Attachment', value: 'any' })
  }

  const timeMatch = q.match(/\b(last|this|past)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month|year)\b/)
  if (timeMatch) {
    const span = timeMatch[1] === 'past' ? 7 : 8
    const days = timeMatch[2].match(/monday|tuesday|wednesday|thursday|friday|saturday|sunday/)
    if (days) {
      const target = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(days[0])
      const d = new Date()
      const delta = (d.getDay() - target + 7) % 7 || 7
      d.setDate(d.getDate() - delta)
      const start = new Date(d); start.setHours(0, 0, 0, 0)
      const end = new Date(d); end.setHours(23, 59, 59, 999)
      pool = pool.filter((e) => {
        const t = new Date(e.createdAt).getTime()
        return t >= start.getTime() && t <= end.getTime()
      })
      interpreted.push({ label: 'Date', value: `${timeMatch[1]} ${days[0]}` })
    } else {
      const cutoff = Date.now() - span * 24 * 3600 * 1000
      pool = pool.filter((e) => new Date(e.createdAt).getTime() >= cutoff)
      interpreted.push({ label: 'Date', value: `${timeMatch[1]} ${timeMatch[2]}` })
    }
  }
  if (/\btoday\b/.test(q)) {
    pool = pool.filter((e) => new Date(e.createdAt).toDateString() === new Date().toDateString())
    interpreted.push({ label: 'Date', value: 'today' })
  }

  const CONTROL = new Set([
    'unread', 'read', 'replied', 'reply', 'responded', 'sent', 'received', 'inbox', 'starred',
    'important', 'attachment', 'attachments', 'pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpeg', 'zip',
    'csv', 'txt', 'today', 'yesterday', 'week', 'month', 'year', 'monday', 'tuesday', 'wednesday',
    'thursday', 'friday', 'saturday', 'sunday', 'last', 'this', 'past', 'find', 'show', 'get', 'list',
    'email', 'emails', 'message', 'messages', 'mail', 'any', 'all', 'mine', 'my',
  ])
  const topical = keywords(q, 8).filter((k) => !CONTROL.has(k)).slice(0, 6)
  const scored = pool
    .map((e) => {
      const text = textOf(e)
      const hits = topical.filter((k) => hasKeyword(text, k))
      return { e, score: hits.length * 10 + (e.isImportant ? 2 : 0) + (e.ai?.urgent ? 3 : 0) }
    })
    .filter((x) => (topical.length === 0 ? true : x.score > 0))
    .sort((a, b) => b.score - a.score || +new Date(b.e.createdAt) - +new Date(a.e.createdAt))

  if (topical.length) interpreted.push({ label: 'Keywords', value: topical.join(', ') })

  const explanation =
    scored.length === 0
      ? `No messages match "${query}". Try a broader phrase, or clear the filters.`
      : `Found ${scored.length} message${scored.length === 1 ? '' : 's'} for "${query}"` +
        (interpreted.length ? ` — matched on ${interpreted.map((i) => `${i.label.toLowerCase()}: ${i.value}`).join(', ')}.` : '.')

  return { emails: scored.map((s) => s.e), explanation, interpreted }
}

/** Conversational agent replies, grounded in the user's mailbox. */
export function agentReply(
  question: string,
  emails: Email[],
  userName: string,
  myEmail: string,
): { answer: string; actions: { label: string; kind: string; payload?: string }[] } {
  const q = question.toLowerCase()
  const inbox = emails.filter((e) => e.folder === 'inbox')
  const unread = inbox.filter((e) => !e.isRead)
  const awaiting = emails.filter((e) => e.direction === 'outbound' && e.folder === 'sent' && e.status !== 'replied')
  const urgent = inbox.filter((e) => e.ai?.urgent && !e.isRead)

  if (/summar|brief|catch me up|overview|digest/.test(q)) {
    const top = unread.slice(0, 4)
    return {
      answer:
        `Here's your inbox right now, ${userName.split(' ')[0]}.\n\n` +
        `• ${unread.length} unread across ${inbox.length} inbox messages.\n` +
        `• ${urgent.length} look urgent (deadlines or direct asks).\n` +
        `• ${awaiting.length} sent emails are still waiting on a reply.\n\n` +
        (top.length
          ? `Worth opening first:\n${top
              .map((e) => `• ${e.from.name || e.from.email} — ${e.subject}`)
              .join('\n')}`
          : 'Nothing unread — inbox is clear.'),
      actions: [
        { label: 'Open priority inbox', kind: 'view', payload: 'priority' },
        { label: 'Review follow-ups', kind: 'view', payload: 'followups' },
      ],
    }
  }

  if (/attention|priority|urgent|today|important/.test(q)) {
    const list = (urgent.length ? urgent : unread).slice(0, 5)
    return {
      answer:
        list.length === 0
          ? 'Nothing needs your attention right now. Every inbox message is read and no deadlines are pending.'
          : `These need your attention today:\n\n${list
              .map((e, i) => `${i + 1}. ${e.from.name || e.from.email} — "${e.subject}" (${e.ai?.priorityScore ?? 40}/100 priority)`)
              .join('\n')}\n\n${list[0]?.ai?.deadlines?.length ? `Earliest deadline: ${list[0].ai.deadlines[0]}.` : ''}`,
      actions: [{ label: 'Open tracking', kind: 'view', payload: 'tracking' }],
    }
  }

  if (/follow.?up|pending|no reply|waiting/.test(q)) {
    return {
      answer:
        awaiting.length === 0
          ? 'Every email you sent has been answered. Nothing is waiting.'
          : `${awaiting.length} sent emails have no reply yet:\n\n${awaiting
              .slice(0, 6)
              .map((e) => `• ${e.to[0]?.email} — "${e.subject}" (${e.status})`)
              .join('\n')}\n\nI can draft follow-ups for these; they stay as drafts until you approve.`,
      actions: [{ label: 'Open Follow-up Center', kind: 'view', payload: 'followups' }],
    }
  }

  if (/reply|respond|draft/.test(q)) {
    const target = unread[0] || inbox[0]
    if (!target) return { answer: 'There is no message to reply to yet.', actions: [] }
    const opts = suggestReplies(target, userName)
    return {
      answer: `Here's a suggested reply to "${target.subject}" from ${target.from.name || target.from.email}:\n\n${opts[1].body}`,
      actions: [{ label: `Reply to ${target.from.name || target.from.email}`, kind: 'reply', payload: target.id }],
    }
  }

  if (/search|find/.test(q)) {
    const res = naturalLanguageSearch(question, emails, myEmail)
    return {
      answer: res.explanation,
      actions: res.emails.slice(0, 3).map((e) => ({ label: e.subject, kind: 'open', payload: e.id })),
    }
  }

  return {
    answer:
      `I can summarise your inbox, flag what needs attention, find messages in plain English, ` +
      `draft or rewrite replies, and chase unanswered email.\n\nTry: "What needs my attention today?", ` +
      `"Which emails haven't been answered?", or "Find emails with PDF attachments".\n\n` +
      `Right now: ${unread.length} unread, ${awaiting.length} awaiting reply.`,
    actions: [
      { label: 'Summarise inbox', kind: 'ask', payload: 'Summarise my inbox' },
      { label: 'What needs attention today?', kind: 'ask', payload: 'What needs my attention today?' },
    ],
  }
}
