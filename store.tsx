import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react'
import type {
  AiMessage, AppState, Attachment, Contact, Email, EmailStatus, Folder, FollowUp,
  NotificationItem, Recipient, Settings, TrackingEvent, User,
} from '../types'
import { buildSeed, MY_EMAIL } from '../lib/seed'
import { ago, ahead, MINUTE } from '../lib/dates'
import { uid } from '../lib/ids'
import { analyseEmail, agentReply, keywords } from '../lib/ai'
import { snippetOf } from '../lib/format'

const STORAGE_KEY = 'sanmail.state.v1'

export interface OutgoingEmail {
  id?: string
  to: Recipient[]
  cc: Recipient[]
  bcc: Recipient[]
  subject: string
  body: string
  attachments: Attachment[]
  trackOpens: boolean
  requestReceipt: boolean
  scheduledAt?: string
  importance: 'normal' | 'high' | 'low'
}

type Action =
  | { type: 'HYDRATE'; state: AppState }
  | { type: 'SIGN_IN'; user: User }
  | { type: 'SIGN_OUT' }
  | { type: 'ADD_EMAIL'; email: Email }
  | { type: 'PATCH_EMAIL'; id: string; patch: Partial<Email> }
  | { type: 'TRACK_EVENT'; event: TrackingEvent }
  | { type: 'DELETE_EMAIL'; id: string }
  | { type: 'NOTIFY'; item: NotificationItem }
  | { type: 'READ_NOTIFICATIONS' }
  | { type: 'ADD_CONTACT'; contact: Contact }
  | { type: 'PATCH_CONTACT'; id: string; patch: Partial<Contact> }
  | { type: 'DELETE_CONTACT'; id: string }
  | { type: 'ADD_FOLLOWUP'; item: FollowUp }
  | { type: 'PATCH_FOLLOWUP'; id: string; patch: Partial<FollowUp> }
  | { type: 'SETTINGS'; patch: Partial<Settings> }
  | { type: 'AI_MESSAGE'; message: AiMessage }
  | { type: 'SET_UNDO'; undo: AppState['undo'] }
  | { type: 'RESET' }

const STATUS_RANK: Record<EmailStatus, number> = {
  draft: 0, sending: 1, sent: 2, delivered: 3, opened: 4, read: 5, replied: 6, failed: 7, bounced: 8,
}

function highestStatus(a: EmailStatus, b: EmailStatus): EmailStatus {
  if (a === 'failed' || a === 'bounced') return a
  if (b === 'failed' || b === 'bounced') return b
  if (a === 'replied' || b === 'replied') return 'replied'
  return STATUS_RANK[a] >= STATUS_RANK[b] ? a : b
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
      return action.state
    case 'SIGN_IN':
      return { ...state, session: action.user }
    case 'SIGN_OUT':
      return { ...state, session: null }
    case 'ADD_EMAIL':
      return { ...state, emails: [action.email, ...state.emails] }
    case 'PATCH_EMAIL':
      return {
        ...state,
        emails: state.emails.map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)),
      }
    case 'TRACK_EVENT': {
      return {
        ...state,
        emails: state.emails.map((e) => {
          if (e.id !== action.event.emailId) return e
          const timeline = [...e.tracking.timeline, action.event]
          const status = highestStatus(e.status, action.event.type as EmailStatus)
          const recipients = e.to.map((r) =>
            r.kind === 'to'
              ? {
                  ...r,
                  status: highestStatus(r.status || 'sent', action.event.type as EmailStatus),
                  readAt: action.event.type === 'read' ? action.event.at : r.readAt,
                  openedAt: action.event.type === 'opened' ? action.event.at : r.openedAt,
                  deliveredAt: action.event.type === 'delivered' ? action.event.at : r.deliveredAt,
                }
              : r,
          )
          return {
            ...e,
            status,
            to: recipients,
            tracking: {
              ...e.tracking,
              timeline,
              lastOpenedAt: action.event.type === 'opened' ? action.event.at : e.tracking.lastOpenedAt,
            },
          }
        }),
      }
    }
    case 'DELETE_EMAIL':
      return { ...state, emails: state.emails.filter((e) => e.id !== action.id) }
    case 'NOTIFY':
      return { ...state, notifications: [action.item, ...state.notifications].slice(0, 120) }
    case 'READ_NOTIFICATIONS':
      return { ...state, notifications: state.notifications.map((n) => ({ ...n, read: true })) }
    case 'ADD_CONTACT':
      return { ...state, contacts: [action.contact, ...state.contacts] }
    case 'PATCH_CONTACT':
      return { ...state, contacts: state.contacts.map((c) => (c.id === action.id ? { ...c, ...action.patch } : c)) }
    case 'DELETE_CONTACT':
      return { ...state, contacts: state.contacts.filter((c) => c.id !== action.id) }
    case 'ADD_FOLLOWUP':
      return { ...state, followUps: [action.item, ...state.followUps] }
    case 'PATCH_FOLLOWUP':
      return { ...state, followUps: state.followUps.map((f) => (f.id === action.id ? { ...f, ...action.patch } : f)) }
    case 'SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } }
    case 'AI_MESSAGE':
      return { ...state, aiChat: [...state.aiChat, action.message] }
    case 'SET_UNDO':
      return { ...state, undo: action.undo }
    case 'RESET':
      return buildSeed()
    default:
      return state
  }
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed && Array.isArray(parsed.emails)) return parsed
    }
  } catch {
    /* corrupted storage falls back to the seed */
  }
  return buildSeed()
}

interface Api {
  state: AppState
  signIn: (email: string, name?: string) => void
  signOut: () => void
  sendEmail: (draft: OutgoingEmail) => string
  saveDraft: (draft: OutgoingEmail) => void
  discardDraft: (id: string) => void
  patchEmail: (id: string, patch: Partial<Email>) => void
  moveTo: (id: string, folder: Folder) => void
  toggleStar: (id: string) => void
  toggleImportant: (id: string) => void
  togglePin: (id: string) => void
  setRead: (id: string, read: boolean) => void
  snooze: (id: string, until: string) => void
  archive: (id: string) => void
  trash: (id: string) => void
  restore: (id: string) => void
  reportSpam: (id: string) => void
  undoLastSend: () => void
  clearUndo: () => void
  notify: (n: Omit<NotificationItem, 'id' | 'at' | 'read'>) => void
  readAllNotifications: () => void
  addContact: (c: Omit<Contact, 'id' | 'interactionCount'>) => void
  updateContact: (id: string, patch: Partial<Contact>) => void
  deleteContact: (id: string) => void
  addFollowUp: (emailId: string, dueAt?: string) => void
  updateFollowUp: (id: string, patch: Partial<FollowUp>) => void
  updateSettings: (patch: Partial<Settings>) => void
  askAi: (question: string) => void
  resetDemo: () => void
  simulatePeerRead: (emailId: string) => void
  summary: ReturnType<typeof computeSummary>
}

function computeSummary(state: AppState) {
  const sent = state.emails.filter((e) => e.direction === 'outbound' && e.status !== 'draft' && e.folder !== 'trash')
  const inbound = state.emails.filter((e) => e.direction === 'inbound' && e.folder === 'inbox')
  const counts = {
    inbox: inbound.length,
    unread: inbound.filter((e) => !e.isRead).length,
    starred: state.emails.filter((e) => e.isStarred && e.folder !== 'trash').length,
    important: state.emails.filter((e) => e.isImportant && e.folder !== 'trash').length,
    snoozed: state.emails.filter((e) => e.folder === 'snoozed').length,
    sent: state.emails.filter((e) => e.folder === 'sent' && e.direction === 'outbound').length,
    drafts: state.emails.filter((e) => e.folder === 'drafts').length,
    archive: state.emails.filter((e) => e.folder === 'archive').length,
    spam: state.emails.filter((e) => e.folder === 'spam').length,
    trash: state.emails.filter((e) => e.folder === 'trash').length,
    notifications: state.notifications.filter((n) => !n.read).length,
    followUps: state.followUps.filter((f) => f.status === 'pending' || f.status === 'drafted').length,
  }
  return counts
}

const AppCtx = createContext<Api | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)
  const timers = useRef<number[]>([])
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      } catch {
        /* storage full — demo continues in memory */
      }
    }, 200)
    return () => window.clearTimeout(id)
  }, [state])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark')
  }, [state.settings.theme])

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms)
    timers.current.push(id)
    return id
  }, [])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const notify = useCallback((n: Omit<NotificationItem, 'id' | 'at' | 'read'>) => {
    dispatch({ type: 'NOTIFY', item: { ...n, id: uid('n'), at: new Date().toISOString(), read: false } })
  }, [])

  const track = useCallback(
    (emailId: string, type: TrackingEvent['type'], confidence: TrackingEvent['confidence'], source: TrackingEvent['source'], detail?: string, at?: string) => {
      dispatch({
        type: 'TRACK_EVENT',
        event: { id: uid('ev'), emailId, type, at: at || new Date().toISOString(), confidence, source, detail },
      })
    },
    [],
  )

  const signIn = useCallback((email: string, name?: string) => {
    const user: User = {
      id: 'u_me',
      email: email || MY_EMAIL,
      name: name || 'Sanjai Subramanian',
      avatarColor: 'bg-brand-600',
      plan: 'pro',
    }
    dispatch({ type: 'SIGN_IN', user })
  }, [])

  const sendEmail = useCallback(
    (draft: OutgoingEmail) => {
      const id = draft.id || uid('e')
      const threadId = draft.id
        ? stateRef.current.emails.find((e) => e.id === draft.id)?.threadId || id
        : id
      const recipients = [...draft.to, ...draft.cc, ...draft.bcc]
      const anySanmail = recipients.some((r) => r.onSanmail)
      const allSanmail = recipients.length > 0 && recipients.every((r) => r.onSanmail)

      const base: Email = {
        id,
        threadId,
        direction: 'outbound',
        from: { email: stateRef.current.session?.email || MY_EMAIL, name: stateRef.current.session?.name || 'Sanjai Subramanian' },
        to: draft.to,
        subject: draft.subject || '(no subject)',
        body: draft.body,
        snippet: snippetOf(draft.body),
        createdAt: new Date().toISOString(),
        folder: 'sent',
        status: 'sending',
        isRead: true,
        isStarred: false,
        isImportant: draft.importance === 'high',
        isPinned: false,
        tab: 'primary',
        aiCategory: 'work',
        labels: draft.importance === 'high' ? ['High priority'] : [],
        attachments: draft.attachments,
        tracking: {
          enabled: draft.trackOpens,
          readReceiptRequested: draft.requestReceipt,
          timeline: [],
        },
        peerSanmail: anySanmail,
        accountId: 'acc_primary',
        scheduledAt: draft.scheduledAt,
      }

      const existing = stateRef.current.emails.find((e) => e.id === id)
      if (existing) {
        dispatch({ type: 'PATCH_EMAIL', id, patch: { ...base, tracking: { ...base.tracking, timeline: existing.tracking.timeline } } })
      } else {
        dispatch({ type: 'ADD_EMAIL', email: base })
      }

      // CC/BCC recipients ride along in the header but only "to" drives the tick state
      if (draft.cc.length || draft.bcc.length) {
        dispatch({
          type: 'PATCH_EMAIL',
          id,
          patch: {
            ...({} as Partial<Email>),
          },
        })
      }
      dispatch({ type: 'SET_UNDO', undo: { emailId: id, until: Date.now() + 8000 } })

      // ── Delivery pipeline ───────────────────────────────────────────────
      later(() => {
        track(id, 'sent', 'confirmed', 'provider', 'Accepted by sending service')
        notify({ type: 'sent', title: 'Email sent', body: draft.subject || '(no subject)', emailId: id })
      }, 700)

      later(() => {
        const fails = Math.random() < 0.06
        if (fails) {
          track(id, 'failed', 'confirmed', 'provider', '550 5.1.1 Recipient address rejected: mailbox unavailable')
          notify({ type: 'failed', title: 'Delivery failed', body: `${recipients[0]?.email || 'recipient'} — mailbox unavailable`, emailId: id })
          return
        }
        track(id, 'delivered', 'confirmed', 'provider', '250 2.0.0 OK — accepted by recipient server')
        if (stateRef.current.settings.notifications.delivered) {
          notify({ type: 'delivered', title: 'Delivered', body: `${recipients[0]?.email || 'recipient'} received "${draft.subject}"`, emailId: id })
        }
      }, 2100)

      if (draft.trackOpens) {
        later(() => {
          if (allSanmail) return // confirmed read arrives instead
          track(id, 'opened', 'estimated', 'pixel', 'Open detected by tracking pixel — estimated, not a confirmed read')
          notify({ type: 'opened', title: 'Estimated open', body: `${recipients[0]?.email || 'recipient'} opened "${draft.subject}" (estimated)`, emailId: id })
        }, 6500)
      }

      if (draft.requestReceipt && allSanmail) {
        later(() => {
          track(id, 'read', 'confirmed', 'sanmail', 'Read confirmed on SANMAIL')
          notify({ type: 'read', title: 'Blue ticks — read confirmed', body: `${recipients[0]?.name || recipients[0]?.email} read "${draft.subject}"`, emailId: id })
        }, 8200)
      }

      // Peer reply simulation (opt-in, demo only)
      if (stateRef.current.settings.simulatePeers && allSanmail && Math.random() < 0.45) {
        later(() => {
          const replyId = uid('e')
          const reply: Email = {
            id: replyId,
            threadId,
            direction: 'inbound',
            from: { email: recipients[0].email, name: recipients[0].name },
            to: [{ email: stateRef.current.session?.email || MY_EMAIL, name: 'Me', kind: 'to', onSanmail: true }],
            subject: draft.subject.startsWith('Re:') ? draft.subject : `Re: ${draft.subject}`,
            body: `<p>Thanks — got it, this looks good from my side. I'll pick it up today and come back with any questions.</p><p>${recipients[0].name?.split(' ')[0] || 'Cheers'}</p>`,
            snippet: 'Thanks — got it, this looks good from my side…',
            createdAt: new Date().toISOString(),
            folder: 'inbox',
            status: 'delivered',
            isRead: false,
            isStarred: false,
            isImportant: false,
            isPinned: false,
            tab: 'primary',
            aiCategory: 'work',
            labels: [],
            attachments: [],
            tracking: { enabled: false, readReceiptRequested: false, timeline: [] },
            peerSanmail: true,
            accountId: 'acc_primary',
          }
          reply.ai = analyseEmail(reply)
          dispatch({ type: 'ADD_EMAIL', email: reply })
          track(id, 'replied', 'confirmed', 'sanmail', 'Recipient replied')
          notify({ type: 'replied', title: 'New reply', body: `${recipients[0].name || recipients[0].email} replied to "${draft.subject}"`, emailId: replyId })
        }, 16000)
      }

      return id
    },
    [later, notify, track],
  )

  const saveDraft = useCallback((draft: OutgoingEmail) => {
    const id = draft.id || uid('e')
    const existing = stateRef.current.emails.find((e) => e.id === id)
    if (existing) {
      dispatch({
        type: 'PATCH_EMAIL',
        id,
        patch: {
          to: draft.to, subject: draft.subject, body: draft.body,
          snippet: snippetOf(draft.body), attachments: draft.attachments,
          scheduledAt: draft.scheduledAt,
        },
      })
      return
    }
    const email: Email = {
      id, threadId: id, direction: 'outbound',
      from: { email: stateRef.current.session?.email || MY_EMAIL, name: stateRef.current.session?.name || 'Sanjai Subramanian' },
      to: draft.to, subject: draft.subject, body: draft.body, snippet: snippetOf(draft.body),
      createdAt: new Date().toISOString(), folder: 'drafts', status: 'draft', isRead: true,
      isStarred: false, isImportant: false, isPinned: false, tab: 'primary', aiCategory: 'work',
      labels: [], attachments: draft.attachments,
      tracking: { enabled: draft.trackOpens, readReceiptRequested: draft.requestReceipt, timeline: [] },
      peerSanmail: draft.to.some((r) => r.onSanmail), accountId: 'acc_primary',
      scheduledAt: draft.scheduledAt,
    }
    dispatch({ type: 'ADD_EMAIL', email })
  }, [])

  const discardDraft = useCallback((id: string) => dispatch({ type: 'DELETE_EMAIL', id }), [])

  const patchEmail = useCallback((id: string, patch: Partial<Email>) => dispatch({ type: 'PATCH_EMAIL', id, patch }), [])

  const moveTo = useCallback((id: string, folder: Folder) => dispatch({ type: 'PATCH_EMAIL', id, patch: { folder } }), [])
  const toggleStar = useCallback((id: string) => {
    const e = stateRef.current.emails.find((x) => x.id === id)
    if (e) dispatch({ type: 'PATCH_EMAIL', id, patch: { isStarred: !e.isStarred } })
  }, [])
  const toggleImportant = useCallback((id: string) => {
    const e = stateRef.current.emails.find((x) => x.id === id)
    if (e) dispatch({ type: 'PATCH_EMAIL', id, patch: { isImportant: !e.isImportant } })
  }, [])
  const togglePin = useCallback((id: string) => {
    const e = stateRef.current.emails.find((x) => x.id === id)
    if (e) dispatch({ type: 'PATCH_EMAIL', id, patch: { isPinned: !e.isPinned } })
  }, [])
  const setRead = useCallback((id: string, read: boolean) => dispatch({ type: 'PATCH_EMAIL', id, patch: { isRead: read } }), [])
  const snooze = useCallback((id: string, until: string) => {
    dispatch({ type: 'PATCH_EMAIL', id, patch: { folder: 'snoozed', snoozedUntil: until, isRead: true } })
    notify({ type: 'followup', title: 'Snoozed', body: `Reminder set for ${new Date(until).toLocaleString()}`, emailId: id })
  }, [notify])
  const archive = useCallback((id: string) => dispatch({ type: 'PATCH_EMAIL', id, patch: { folder: 'archive' } }), [])
  const trash = useCallback((id: string) => dispatch({ type: 'PATCH_EMAIL', id, patch: { folder: 'trash' } }), [])
  const restore = useCallback((id: string) => dispatch({ type: 'PATCH_EMAIL', id, patch: { folder: 'inbox' } }), [])
  const reportSpam = useCallback((id: string) => dispatch({ type: 'PATCH_EMAIL', id, patch: { folder: 'spam', isRead: true } }), [])

  const undoLastSend = useCallback(() => {
    const u = stateRef.current.undo
    if (!u) return
    dispatch({ type: 'PATCH_EMAIL', id: u.emailId, patch: { folder: 'drafts', status: 'draft', tracking: { enabled: false, readReceiptRequested: false, timeline: [] } } })
    dispatch({ type: 'SET_UNDO', undo: null })
  }, [])

  const clearUndo = useCallback(() => dispatch({ type: 'SET_UNDO', undo: null }), [])
  const readAllNotifications = useCallback(() => dispatch({ type: 'READ_NOTIFICATIONS' }), [])

  const addContact = useCallback((c: Omit<Contact, 'id' | 'interactionCount'>) => {
    dispatch({ type: 'ADD_CONTACT', contact: { ...c, id: uid('c'), interactionCount: 1, lastContactedAt: new Date().toISOString() } })
  }, [])
  const updateContact = useCallback((id: string, patch: Partial<Contact>) => dispatch({ type: 'PATCH_CONTACT', id, patch }), [])
  const deleteContact = useCallback((id: string) => dispatch({ type: 'DELETE_CONTACT', id }), [])

  const addFollowUp = useCallback((emailId: string, dueAt?: string) => {
    const email = stateRef.current.emails.find((e) => e.id === emailId)
    if (!email) return
    if (stateRef.current.followUps.some((f) => f.emailId === emailId && f.status !== 'dismissed')) return
    dispatch({
      type: 'ADD_FOLLOWUP',
      item: {
        id: uid('f'), emailId, recipient: email.to[0]?.email || '', subject: email.subject,
        dueAt: dueAt || ahead(2 * 24 * 60 * MINUTE), status: 'pending', createdAt: new Date().toISOString(),
      },
    })
    notify({ type: 'followup', title: 'Follow-up scheduled', body: email.subject, emailId })
  }, [notify])

  const updateFollowUp = useCallback((id: string, patch: Partial<FollowUp>) => dispatch({ type: 'PATCH_FOLLOWUP', id, patch }), [])
  const updateSettings = useCallback((patch: Partial<Settings>) => dispatch({ type: 'SETTINGS', patch }), [])

  const askAi = useCallback((question: string) => {
    dispatch({ type: 'AI_MESSAGE', message: { id: uid('m'), role: 'user', content: question, at: new Date().toISOString() } })
    const { answer, actions } = agentReply(question, stateRef.current.emails, stateRef.current.session?.name || 'there', stateRef.current.session?.email || MY_EMAIL)
    later(() => {
      dispatch({ type: 'AI_MESSAGE', message: { id: uid('m'), role: 'assistant', content: answer, at: new Date().toISOString(), actions } })
    }, 650)
  }, [later])

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    dispatch({ type: 'RESET' })
  }, [])

  const simulatePeerRead = useCallback((emailId: string) => {
    track(emailId, 'read', 'confirmed', 'sanmail', 'Read confirmed by recipient on SANMAIL')
    const e = stateRef.current.emails.find((x) => x.id === emailId)
    notify({ type: 'read', title: 'Blue ticks — read confirmed', body: e?.subject || '', emailId })
  }, [notify, track])

  // Scheduled send + snooze wake-up ticker
  useEffect(() => {
    const tick = window.setInterval(() => {
      const now = Date.now()
      stateRef.current.emails.forEach((e) => {
        if (e.scheduledAt && e.status === 'draft' && e.folder === 'sent' && new Date(e.scheduledAt).getTime() <= now) {
          track(e.id, 'sent', 'confirmed', 'provider', 'Scheduled send fired')
          dispatch({ type: 'PATCH_EMAIL', id: e.id, patch: { status: 'sending', scheduledAt: undefined } })
          later(() => track(e.id, 'delivered', 'confirmed', 'provider', '250 2.0.0 OK'), 1200)
          notify({ type: 'scheduled', title: 'Scheduled email sent', body: e.subject, emailId: e.id })
        }
        if (e.folder === 'snoozed' && e.snoozedUntil && new Date(e.snoozedUntil).getTime() <= now) {
          dispatch({ type: 'PATCH_EMAIL', id: e.id, patch: { folder: 'inbox', snoozedUntil: undefined } })
          notify({ type: 'followup', title: 'Snoozed email returned', body: e.subject, emailId: e.id })
        }
      })
      const u = stateRef.current.undo
      if (u && u.until <= now) dispatch({ type: 'SET_UNDO', undo: null })
    }, 5000)
    return () => window.clearInterval(tick)
  }, [later, notify, track])

  const summary = useMemo(() => computeSummary(state), [state])

  const value: Api = {
    state, signIn, signOut: () => dispatch({ type: 'SIGN_OUT' }),
    sendEmail, saveDraft, discardDraft, patchEmail, moveTo, toggleStar, toggleImportant, togglePin,
    setRead, snooze, archive, trash, restore, reportSpam, undoLastSend, clearUndo,
    notify, readAllNotifications, addContact, updateContact, deleteContact,
    addFollowUp, updateFollowUp, updateSettings, askAi, resetDemo, simulatePeerRead, summary,
  }

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export function useApp(): Api {
  const ctx = useContext(AppCtx)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}

export { keywords }
