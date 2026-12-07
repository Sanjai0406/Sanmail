import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Undo2, X } from 'lucide-react'
import { useApp } from './state/store'
import type { Email, Folder } from './types'
import Sidebar, { type MailboxKey } from './components/Sidebar'
import TopBar from './components/TopBar'
import MobileNav from './components/MobileNav'
import MailList from './components/MailList'
import Reader from './components/Reader'
import Composer, { type ComposerState } from './components/Composer'
import NotificationsPanel from './components/NotificationsPanel'
import AuthView from './views/AuthView'
import TrackingView from './views/TrackingView'
import FollowUpView from './views/FollowUpView'
import ContactsView from './views/ContactsView'
import SettingsView from './views/SettingsView'
import AiWorkspaceView from './views/AiWorkspaceView'

export type ViewKey = 'mail' | 'tracking' | 'followups' | 'contacts' | 'settings' | 'ai'

export default function App() {
  const { state } = useApp()
  if (!state.session) return <AuthView />
  return <Workspace />
}

function Workspace() {
  const { state, summary, undoLastSend, clearUndo } = useApp()
  const [view, setView] = useState<ViewKey>('mail')
  const [box, setBox] = useState<MailboxKey>('inbox')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [compose, setCompose] = useState<ComposerState | null>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [mobilePane, setMobilePane] = useState<'list' | 'reader'>('list')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  const openMailbox = useCallback((key: MailboxKey) => {
    setView('mail')
    setBox(key)
    setSelectedId(null)
    setMobilePane('list')
    setSidebarOpen(false)
  }, [])

  const openEmail = useCallback((email: Email) => {
    setSelectedId(email.id)
    setMobilePane('reader')
    setView('mail')
  }, [])

  const replyTo = useCallback((email: Email) => {
    const first = email.direction === 'inbound' ? email.from.email : email.to[0]?.email || ''
    const name = email.direction === 'inbound' ? email.from.name : email.to[0]?.name
    setCompose({
      mode: 'reply',
      emailId: undefined,
      to: [{ email: first, name, kind: 'to', onSanmail: email.peerSanmail }],
      cc: [],
      bcc: [],
      subject: email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`,
      body: `<p><br/></p><p style="color:#64748b;font-size:12px">— On ${new Date(email.createdAt).toLocaleString()}, ${email.from.name || email.from.email} wrote: —</p><blockquote style="border-left:2px solid #cbd5e1;padding-left:10px;color:#64748b">${email.body}</blockquote>`,
      attachments: [],
      trackOpens: state.settings.openTrackingDefault,
      requestReceipt: state.settings.readReceiptDefault,
      importance: 'normal',
      inReplyTo: email.id,
      threadId: email.threadId,
    })
  }, [state.settings.openTrackingDefault, state.settings.readReceiptDefault])

  const replyWith = useCallback((email: Email, body: string) => {
    const first = email.direction === 'inbound' ? email.from.email : email.to[0]?.email || ''
    const name = email.direction === 'inbound' ? email.from.name : email.to[0]?.name
    const signature = state.signatures.find((s) => s.id === state.settings.signatureId)
    const html = body.split('\n\n').map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`).join('')
    setCompose({
      mode: 'reply',
      to: [{ email: first, name, kind: 'to', onSanmail: email.peerSanmail }],
      cc: [], bcc: [],
      subject: email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`,
      body: html + (signature ? `<p><br/></p><p>${signature.html}</p>` : ''),
      attachments: [],
      trackOpens: state.settings.openTrackingDefault,
      requestReceipt: state.settings.readReceiptDefault,
      importance: 'normal',
      inReplyTo: email.id,
      threadId: email.threadId,
    })
  }, [state.settings.openTrackingDefault, state.settings.readReceiptDefault, state.signatures, state.settings.signatureId])

  const forward = useCallback((email: Email) => {
    setCompose({
      mode: 'forward',
      to: [], cc: [], bcc: [],
      subject: email.subject.startsWith('Fwd:') ? email.subject : `Fwd: ${email.subject}`,
      body: `<p><br/></p><p style="color:#64748b;font-size:12px">---------- Forwarded message ----------<br/>From: ${email.from.name || email.from.email} &lt;${email.from.email}&gt;<br/>Date: ${new Date(email.createdAt).toLocaleString()}<br/>Subject: ${email.subject}</p><blockquote style="border-left:2px solid #cbd5e1;padding-left:10px;color:#64748b">${email.body}</blockquote>`,
      attachments: email.attachments,
      trackOpens: state.settings.openTrackingDefault,
      requestReceipt: state.settings.readReceiptDefault,
      importance: 'normal',
      threadId: email.threadId,
    })
  }, [state.settings.openTrackingDefault, state.settings.readReceiptDefault])

  const editDraft = useCallback((email: Email) => {
    setCompose({
      mode: 'draft',
      emailId: email.id,
      to: email.to, cc: [], bcc: [],
      subject: email.subject,
      body: email.body,
      attachments: email.attachments,
      trackOpens: email.tracking.enabled,
      requestReceipt: email.tracking.readReceiptRequested,
      importance: email.isImportant ? 'high' : 'normal',
      scheduledAt: email.scheduledAt,
    })
  }, [])

  const newCompose = useCallback(() => {
    setCompose({
      mode: 'new', to: [], cc: [], bcc: [], subject: '', body: '',
      attachments: [], trackOpens: state.settings.openTrackingDefault,
      requestReceipt: state.settings.readReceiptDefault, importance: 'normal',
    })
  }, [state.settings.openTrackingDefault, state.settings.readReceiptDefault])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = /INPUT|TEXTAREA|SELECT/.test(target.tagName) || target.isContentEditable
      if (e.key === 'Escape') { setCompose(null); setNotifOpen(false); return }
      if (typing) return
      if (e.key === 'c') { e.preventDefault(); newCompose() }
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      if (e.key === 'g') {
        const handler = (ev: KeyboardEvent) => {
          if (ev.key === 'i') openMailbox('inbox')
          if (ev.key === 's') openMailbox('sent')
          if (ev.key === 't') setView('tracking')
          if (ev.key === 'f') setView('followups')
          window.removeEventListener('keydown', handler)
        }
        window.addEventListener('keydown', handler, { once: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [newCompose, openMailbox])

  const selected = useMemo(() => state.emails.find((e) => e.id === selectedId) || null, [state.emails, selectedId])

  const showUndo = state.undo && state.undo.until > Date.now()

  return (
    <div className="flex h-full overflow-hidden bg-[#f4f6fb] dark:bg-navy-950">
      {/* Sidebar — desktop */}
      <div className="hidden w-[248px] shrink-0 flex-col border-r border-navy-100 bg-[#f8fafd] px-3 py-4 dark:border-white/5 dark:bg-navy-950 lg:flex">
        <Sidebar
          box={box}
          view={view}
          summary={summary}
          onCompose={newCompose}
          onOpenMailbox={openMailbox}
          onOpenView={(v) => { setView(v); setMobilePane('list'); setSelectedId(null) }}
        />
      </div>

      {/* Sidebar — mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/40 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <div className="relative h-full w-[280px] animate-slide-up bg-[#f8fafd] p-3 dark:bg-navy-950">
            <Sidebar
              box={box}
              view={view}
              summary={summary}
              onCompose={() => { newCompose(); setSidebarOpen(false) }}
              onOpenMailbox={openMailbox}
              onOpenView={(v) => { setView(v); setSelectedId(null); setSidebarOpen(false) }}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          ref={searchRef}
          query={query}
          onQuery={setQuery}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenNotifications={() => setNotifOpen(true)}
          onCompose={newCompose}
          unread={summary.notifications}
          view={view}
        />

        <main className="flex min-h-0 flex-1">
          {view === 'mail' && (
            <div className="flex min-h-0 w-full">
              <div className={`${mobilePane === 'reader' ? 'hidden' : 'flex'} w-full min-w-0 flex-col border-r border-navy-100 dark:border-white/5 md:flex md:w-[380px] md:shrink-0 xl:w-[404px]`}>
                <MailList
                  box={box}
                  query={query}
                  selectedId={selectedId}
                  onSelect={openEmail}
                  onCompose={newCompose}
                />
              </div>
              <div className={`${mobilePane === 'reader' ? 'flex' : 'hidden'} min-w-0 flex-1 md:flex`}>
                <Reader
                  key={selected?.id || 'empty'}
                  email={selected}
                  onBack={() => { setMobilePane('list'); }}
                  onReply={replyTo}
                  onReplyWith={replyWith}
                  onForward={forward}
                  onEditDraft={editDraft}
                  onComposeWith={newCompose}
                />
              </div>
            </div>
          )}

          {view === 'tracking' && <TrackingView onOpenEmail={(id) => { setSelectedId(id); setView('mail'); setBox('sent'); setMobilePane('reader') }} />}
          {view === 'followups' && <FollowUpView onOpenEmail={(id) => { setSelectedId(id); setView('mail'); setBox('sent'); setMobilePane('reader') }} onCompose={setCompose} />}
          {view === 'contacts' && <ContactsView onComposeTo={(email, name) => setCompose({ mode: 'new', to: [{ email, name, kind: 'to' }], cc: [], bcc: [], subject: '', body: '', attachments: [], trackOpens: state.settings.openTrackingDefault, requestReceipt: state.settings.readReceiptDefault, importance: 'normal' })} />}
          {view === 'settings' && <SettingsView />}
          {view === 'ai' && <AiWorkspaceView onCompose={setCompose} onOpenEmail={(id) => { setSelectedId(id); setView('mail'); setMobilePane('reader') }} />}
        </main>

        <MobileNav
          view={view}
          onView={(v) => { setView(v); setSelectedId(null); setMobilePane('list') }}
          onCompose={newCompose}
          onMenu={() => setSidebarOpen(true)}
          unread={summary.unread}
          hideFab={view === 'mail' && mobilePane === 'reader'}
        />
      </div>

      {notifOpen && <NotificationsPanel onClose={() => setNotifOpen(false)} onOpenEmail={(id) => { setSelectedId(id); setView('mail'); setBox('inbox'); setMobilePane('reader'); setNotifOpen(false) }} />}

      {compose && (
        <Composer
          state={compose}
          onClose={() => setCompose(null)}
          onSent={(id) => { setCompose(null); setSelectedId(id); setView('mail'); setBox('sent'); setMobilePane('reader') }}
        />
      )}

      {showUndo && (
        <div className="fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-2xl bg-navy-900 px-4 py-3 text-sm text-white shadow-pop md:bottom-6">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>Message sent</span>
          <button onClick={undoLastSend} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/20">
            <Undo2 size={13} /> Undo
          </button>
          <button onClick={clearUndo} aria-label="Dismiss" className="text-white/60 hover:text-white"><X size={14} /></button>
        </div>
      )}
    </div>
  )
}
