// SANMAIL — core domain model

export type Folder = 'inbox' | 'sent' | 'drafts' | 'archive' | 'spam' | 'trash' | 'snoozed'

export type EmailStatus =
  | 'draft'
  | 'sending'
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'read'
  | 'replied'
  | 'failed'
  | 'bounced'

export type InboxTab = 'primary' | 'promotions' | 'social' | 'updates'

export type AiCategory =
  | 'work'
  | 'personal'
  | 'recruitment'
  | 'finance'
  | 'shopping'
  | 'travel'
  | 'education'
  | 'support'
  | 'notifications'
  | 'important'
  | 'urgent'

export type TrackingEventType =
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'read'
  | 'replied'
  | 'failed'
  | 'bounced'
  | 'clicked'

export type Confidence = 'confirmed' | 'estimated' | 'none'

export interface TrackingEvent {
  id: string
  emailId: string
  type: TrackingEventType
  at: string
  confidence: Confidence
  source: 'sanmail' | 'provider' | 'pixel' | 'manual'
  detail?: string
}

export interface Attachment {
  id: string
  name: string
  size: number
  type: string
  /** data URL in demo mode; storage path when Supabase Storage is configured */
  url?: string
}

export interface Recipient {
  email: string
  name?: string
  kind: 'to' | 'cc' | 'bcc'
  /** true when the address belongs to another SANMAIL account (confirmed read receipts possible) */
  onSanmail?: boolean
  status?: EmailStatus
  readAt?: string
  deliveredAt?: string
  openedAt?: string
}

export interface AiMeta {
  summary?: string
  actionItems?: string[]
  deadlines?: string[]
  questions?: string[]
  urgent?: boolean
  priorityScore?: number
  sentiment?: 'positive' | 'neutral' | 'negative'
}

export interface Email {
  id: string
  threadId: string
  direction: 'inbound' | 'outbound'
  from: { email: string; name?: string }
  to: Recipient[]
  subject: string
  body: string
  snippet: string
  createdAt: string
  folder: Folder
  status: EmailStatus
  isRead: boolean
  isStarred: boolean
  isImportant: boolean
  isPinned: boolean
  tab: InboxTab
  aiCategory: AiCategory
  labels: string[]
  attachments: Attachment[]
  tracking: {
    enabled: boolean
    readReceiptRequested: boolean
    timeline: TrackingEvent[]
    lastOpenedAt?: string
  }
  ai?: AiMeta
  scheduledAt?: string
  snoozedUntil?: string
  repliedTo?: string
  /** true when the message came from / goes to another SANMAIL mailbox */
  peerSanmail: boolean
  accountId: string
}

export interface Contact {
  id: string
  name: string
  email: string
  org?: string
  title?: string
  phone?: string
  notes?: string
  groups: string[]
  favorite: boolean
  lastContactedAt?: string
  interactionCount: number
}

export interface NotificationItem {
  id: string
  type:
    | 'incoming'
    | 'sent'
    | 'delivered'
    | 'opened'
    | 'read'
    | 'replied'
    | 'failed'
    | 'bounce'
    | 'scheduled'
    | 'followup'
    | 'ai-summary'
  title: string
  body: string
  at: string
  read: boolean
  emailId?: string
}

export interface FollowUp {
  id: string
  emailId: string
  recipient: string
  subject: string
  dueAt: string
  status: 'pending' | 'drafted' | 'sent' | 'dismissed' | 'answered'
  createdAt: string
  note?: string
}

export interface Template {
  id: string
  name: string
  category: string
  subject: string
  body: string
}

export interface Signature {
  id: string
  name: string
  html: string
  isDefault: boolean
}

export interface EmailAccount {
  id: string
  address: string
  label: string
  provider: 'sanmail' | 'gmail' | 'microsoft' | 'smtp'
  status: 'connected' | 'needs_setup' | 'error'
  isPrimary: boolean
}

export interface Settings {
  theme: 'light' | 'dark'
  autoReadReceipts: 'auto' | 'ask' | 'never'
  openTrackingDefault: boolean
  readReceiptDefault: boolean
  signatureId: string
  undoSeconds: number
  workingHours: { start: string; end: string; timezone: string }
  outOfOffice: { enabled: boolean; message: string }
  notifications: {
    incoming: boolean
    delivered: boolean
    opened: boolean
    read: boolean
    replies: boolean
    followUps: boolean
    aiSummary: boolean
    dnd: boolean
  }
  simulatePeers: boolean
  language: string
  density: 'comfortable' | 'compact'
}

export interface IntegrationStatus {
  supabase: 'configured' | 'not_configured'
  emailProvider: 'configured' | 'not_configured'
  emailProviderName: string
  aiProvider: 'configured' | 'not_configured'
  aiProviderName: string
  inboundWebhook: 'configured' | 'not_configured'
  storage: 'configured' | 'not_configured'
  mode: 'demo' | 'live'
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  at: string
  actions?: { label: string; kind: string; payload?: string }[]
}

export interface User {
  id: string
  name: string
  email: string
  avatarColor: string
  plan: 'free' | 'pro'
}

export interface AppState {
  session: User | null
  emails: Email[]
  contacts: Contact[]
  notifications: NotificationItem[]
  followUps: FollowUp[]
  templates: Template[]
  signatures: Signature[]
  accounts: EmailAccount[]
  settings: Settings
  integration: IntegrationStatus
  aiChat: AiMessage[]
  undo: { emailId: string; until: number } | null
}
