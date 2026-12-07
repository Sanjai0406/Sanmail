import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Clock, FileText, Italic, Link2, List,
  ListOrdered, Loader2, Paperclip, Redo2, Send, Sparkles, Trash2, Underline, Undo2, X,
  ChevronDown, FileSignature, Eye, CheckCheck, AlertCircle, Wand2,
} from 'lucide-react'
import type { Attachment, Recipient } from '../types'
import { useApp } from '../state/store'
import { bytes } from '../lib/format'
import { generateEmail, rewrite, type GenerateInput, type RewriteMode } from '../lib/ai'
import { clsx } from './clsx'
import { Switch } from './ui'
import RecipientField from './RecipientField'
import { ahead, DAY, HOUR } from '../lib/dates'

export interface ComposerState {
  mode: 'new' | 'reply' | 'forward' | 'draft'
  emailId?: string
  threadId?: string
  inReplyTo?: string
  to: Recipient[]
  cc: Recipient[]
  bcc: Recipient[]
  subject: string
  body: string
  attachments: Attachment[]
  trackOpens: boolean
  requestReceipt: boolean
  importance: 'normal' | 'high' | 'low'
  scheduledAt?: string
}

interface Props {
  state: ComposerState
  onClose: () => void
  onSent: (id: string) => void
}

const MAX_FILE = 15 * 1024 * 1024

export default function Composer({ state: initial, onClose, onSent }: Props) {
  const { state, sendEmail, saveDraft, discardDraft, notify } = useApp()
  const [to, setTo] = useState<Recipient[]>(initial.to)
  const [cc, setCc] = useState<Recipient[]>(initial.cc)
  const [bcc, setBcc] = useState<Recipient[]>(initial.bcc)
  const [showCc, setShowCc] = useState(initial.cc.length > 0)
  const [showBcc, setShowBcc] = useState(initial.bcc.length > 0)
  const [subject, setSubject] = useState(initial.subject)
  const [attachments, setAttachments] = useState<Attachment[]>(initial.attachments)
  const [trackOpens, setTrackOpens] = useState(initial.trackOpens)
  const [requestReceipt, setRequestReceipt] = useState(initial.requestReceipt)
  const [importance, setImportance] = useState(initial.importance)
  const [scheduledAt, setScheduledAt] = useState(initial.scheduledAt || '')
  const [showSchedule, setShowSchedule] = useState(Boolean(initial.scheduledAt))
  const [sending, setSending] = useState(false)
  const [draftId, setDraftId] = useState<string | undefined>(initial.emailId)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiIntent, setAiIntent] = useState('')
  const [aiTone, setAiTone] = useState<GenerateInput['tone']>('professional')
  const [aiLength, setAiLength] = useState<GenerateInput['length']>('medium')
  const [aiBusy, setAiBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const initialized = useRef(false)
  const caretPlaced = useRef(false)

  useEffect(() => {
    if (initialized.current || !bodyRef.current) return
    const signature = state.signatures.find((s) => s.id === state.settings.signatureId)
    const signatureHtml = signature ? `<p><br/></p><p>${signature.html}</p>` : ''
    bodyRef.current.innerHTML = '<p><br/></p>' + (initial.body || '') + (initial.mode === 'new' ? signatureHtml : '')
    initialized.current = true
  }, [initial, state.signatures, state.settings.signatureId])

  const bodyHtml = () => bodyRef.current?.innerHTML || ''

  /** First focus lands the caret at the top of the message, above the signature. */
  const placeCaretAtTop = () => {
    if (caretPlaced.current || !bodyRef.current) return
    const first = bodyRef.current.firstChild as HTMLElement | null
    if (!first) return
    const range = document.createRange()
    range.setStart(first, 0)
    range.collapse(true)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    caretPlaced.current = true
  }

  // Draft auto-save
  useEffect(() => {
    if (sending) return
    const id = window.setTimeout(() => {
      const html = bodyHtml()
      if (!subject.trim() && !html.replace(/<[^>]+>/g, '').trim() && to.length === 0) return
      saveDraft({
        id: draftId,
        to, cc, bcc, subject, body: html, attachments,
        trackOpens, requestReceipt, scheduledAt: scheduledAt || undefined,
        importance,
      })
      if (!draftId) setDraftId(undefined)
      setSavedAt(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
    }, 2500)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, cc, bcc, subject, attachments, trackOpens, requestReceipt, scheduledAt, importance])

  const exec = (command: string, value?: string) => {
    bodyRef.current?.focus()
    document.execCommand(command, false, value)
  }

  const addFiles = async (files: FileList | null) => {
    if (!files) return
    const next: Attachment[] = []
    for (const f of Array.from(files)) {
      if (f.size > MAX_FILE) {
        notify({ type: 'failed', title: 'Attachment too large', body: `${f.name} is ${bytes(f.size)} — the limit is 15 MB.` })
        continue
      }
      const url = await new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.readAsDataURL(f)
      })
      next.push({ id: `${f.name}-${f.size}-${Date.now()}`, name: f.name, size: f.size, type: f.type || 'application/octet-stream', url })
    }
    setAttachments((a) => [...a, ...next])
  }

  const insertLink = () => {
    const url = window.prompt('Link URL', 'https://')
    if (url) exec('createLink', url)
  }

  const runAi = async () => {
    if (!aiIntent.trim()) return
    setAiBusy(true)
    await new Promise((r) => setTimeout(r, 550))
    const first = to[0]?.name || to[0]?.email?.split('@')[0]
    const out = generateEmail({
      intent: aiIntent,
      tone: aiTone,
      length: aiLength,
      recipientName: first,
      senderName: state.session?.name || 'Sanjai Subramanian',
    })
    if (!subject.trim()) setSubject(out.subject)
    const html = out.body
      .split('\n\n')
      .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
      .join('')
    if (bodyRef.current) {
      const signature = state.signatures.find((s) => s.id === state.settings.signatureId)
      bodyRef.current.innerHTML = html + (signature ? `<p><br/></p><p>${signature.html}</p>` : '')
    }
    setAiBusy(false)
    setAiOpen(false)
    setAiIntent('')
  }

  const applyRewrite = (mode: RewriteMode) => {
    if (!bodyRef.current) return
    const text = bodyRef.current.innerText
    const next = rewrite(text, mode)
    bodyRef.current.innerText = next
  }

  const doSend = async (schedule?: boolean) => {
    setError(null)
    const all = [...to, ...cc, ...bcc]
    if (all.length === 0) { setError('Add at least one recipient.'); return }
    if (schedule && !scheduledAt) { setError('Pick a date and time to schedule.'); return }
    if (schedule && new Date(scheduledAt).getTime() < Date.now()) { setError('The scheduled time is in the past.'); return }

    setSending(true)
    const id = draftId || undefined
    if (schedule) {
      saveDraft({
        id, to, cc, bcc, subject, body: bodyHtml(), attachments,
        trackOpens, requestReceipt, scheduledAt, importance,
      })
      notify({ type: 'scheduled', title: 'Email scheduled', body: `${subject || '(no subject)'} · ${new Date(scheduledAt).toLocaleString()}` })
      setSending(false)
      onClose()
      return
    }
    await new Promise((r) => setTimeout(r, 700))
    const sentId = sendEmail({
      id, to, cc, bcc, subject, body: bodyHtml(), attachments,
      trackOpens, requestReceipt, importance,
    })
    setSending(false)
    onSent(sentId)
  }

  const recipients = [...to, ...cc, ...bcc]
  const externalOnly = recipients.length > 0 && recipients.every((r) => !r.onSanmail)
  const anySanmail = recipients.some((r) => r.onSanmail)

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/30 backdrop-blur-[2px] sm:items-center sm:p-6">
      <div className="absolute inset-0" onClick={() => { onClose() }} aria-hidden="true" />
      <div className="relative flex h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-pop dark:bg-navy-900 sm:h-[82vh] sm:max-w-3xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3 dark:border-white/5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-navy-900 dark:text-white">
              {initial.mode === 'reply' ? 'Reply' : initial.mode === 'forward' ? 'Forward' : initial.mode === 'draft' ? 'Edit draft' : 'New message'}
            </h2>
            {savedAt && <span className="text-[10.5px] text-navy-400">Draft saved {savedAt}</span>}
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setAiOpen((v) => !v)} className={clsx('btn-ghost !px-2 !py-1.5 text-xs', aiOpen && 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300')}>
              <Sparkles size={14} /> Write with SAN AI
            </button>
            <button onClick={onClose} className="btn-ghost !px-2" aria-label="Close composer"><X size={16} /></button>
          </div>
        </div>

        {/* AI panel */}
        {aiOpen && (
          <div className="border-b border-violet-100 bg-violet-50/60 px-4 py-3 dark:border-violet-500/20 dark:bg-violet-500/10">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={aiIntent}
                onChange={(e) => setAiIntent(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') runAi() }}
                placeholder="What is this email about? e.g. follow up on the interview, ask for the revised SOW"
                className="input flex-1 !py-1.5 !text-[12.5px]"
              />
              <select value={aiTone} onChange={(e) => setAiTone(e.target.value as GenerateInput['tone'])} className="input !w-auto !py-1.5 !text-[12px]">
                <option value="professional">Professional</option>
                <option value="casual">Casual</option>
                <option value="formal">Formal</option>
                <option value="friendly">Friendly</option>
                <option value="persuasive">Persuasive</option>
              </select>
              <select value={aiLength} onChange={(e) => setAiLength(e.target.value as GenerateInput['length'])} className="input !w-auto !py-1.5 !text-[12px]">
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="long">Long</option>
              </select>
              <button onClick={runAi} disabled={aiBusy || !aiIntent.trim()} className="btn-primary !py-1.5 !text-xs">
                {aiBusy ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />} Generate
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-medium text-violet-700 dark:text-violet-300">Rewrite body:</span>
              {(['professional', 'shorter', 'longer', 'grammar', 'friendly'] as RewriteMode[]).map((m) => (
                <button key={m} onClick={() => applyRewrite(m)} className="rounded-lg bg-white px-2 py-1 text-[10.5px] font-medium capitalize text-violet-700 ring-1 ring-violet-200 hover:bg-violet-100 dark:bg-navy-900 dark:text-violet-300 dark:ring-violet-500/20">
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Fields */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex items-center border-b border-navy-100 pr-3 dark:border-white/5">
            <div className="flex-1"><RecipientField label="To" value={to} onChange={setTo} kind="to" autoFocus /></div>
            <div className="flex gap-1 pb-1">
              <button onClick={() => setShowCc((v) => !v)} className="rounded px-1.5 py-0.5 text-[10.5px] font-medium text-navy-400 hover:bg-navy-100 dark:hover:bg-white/5">Cc</button>
              <button onClick={() => setShowBcc((v) => !v)} className="rounded px-1.5 py-0.5 text-[10.5px] font-medium text-navy-400 hover:bg-navy-100 dark:hover:bg-white/5">Bcc</button>
            </div>
          </div>
          {showCc && <RecipientField label="Cc" value={cc} onChange={setCc} kind="cc" />}
          {showBcc && <RecipientField label="Bcc" value={bcc} onChange={setBcc} kind="bcc" />}

          <div className="flex items-center border-b border-navy-100 px-4 dark:border-white/5">
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="flex-1 bg-transparent py-2.5 text-[13.5px] font-medium outline-none placeholder:text-navy-400"
              aria-label="Subject"
            />
            <div className="relative">
              <button onClick={() => setTemplatesOpen((v) => !v)} className="btn-ghost !px-2 !py-1 text-[11px]"><FileText size={13} /> Templates <ChevronDown size={11} /></button>
              {templatesOpen && (
                <ul className="absolute right-0 top-full z-20 mt-1 w-64 rounded-xl border border-navy-100 bg-white p-1 shadow-pop dark:border-white/10 dark:bg-navy-800">
                  {state.templates.map((t) => (
                    <li key={t.id}>
                      <button
                        onClick={() => {
                          setSubject(t.subject)
                          if (bodyRef.current) bodyRef.current.innerHTML = t.body.split('\n\n').map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`).join('')
                          setTemplatesOpen(false)
                        }}
                        className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-navy-50 dark:hover:bg-white/5"
                      >
                        <span className="block text-[12px] font-medium text-navy-800 dark:text-navy-100">{t.name}</span>
                        <span className="block truncate text-[10.5px] text-navy-400">{t.category} · {t.subject}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-0.5 border-b border-navy-100 px-3 py-1.5 dark:border-white/5">
            {[
              { icon: Bold, cmd: 'bold', label: 'Bold' },
              { icon: Italic, cmd: 'italic', label: 'Italic' },
              { icon: Underline, cmd: 'underline', label: 'Underline' },
            ].map(({ icon: Icon, cmd, label }) => (
              <button key={cmd} onMouseDown={(e) => { e.preventDefault(); exec(cmd) }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title={label} aria-label={label}><Icon size={14} /></button>
            ))}
            <span className="mx-1 h-4 w-px bg-navy-200 dark:bg-white/10" />
            <button onMouseDown={(e) => { e.preventDefault(); exec('insertUnorderedList') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Bulleted list"><List size={14} /></button>
            <button onMouseDown={(e) => { e.preventDefault(); exec('insertOrderedList') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Numbered list"><ListOrdered size={14} /></button>
            <button onMouseDown={(e) => { e.preventDefault(); insertLink() }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Insert link"><Link2 size={14} /></button>
            <span className="mx-1 h-4 w-px bg-navy-200 dark:bg-white/10" />
            <button onMouseDown={(e) => { e.preventDefault(); exec('justifyLeft') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Align left"><AlignLeft size={14} /></button>
            <button onMouseDown={(e) => { e.preventDefault(); exec('justifyCenter') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Align centre"><AlignCenter size={14} /></button>
            <button onMouseDown={(e) => { e.preventDefault(); exec('justifyRight') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Align right"><AlignRight size={14} /></button>
            <span className="mx-1 h-4 w-px bg-navy-200 dark:bg-white/10" />
            <button onMouseDown={(e) => { e.preventDefault(); exec('undo') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Undo"><Undo2 size={14} /></button>
            <button onMouseDown={(e) => { e.preventDefault(); exec('redo') }} className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Redo"><Redo2 size={14} /></button>
            <button onClick={() => fileRef.current?.click()} className="ml-auto rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Attach file"><Paperclip size={14} /></button>
            <button
              onClick={() => {
                const sig = state.signatures.find((s) => s.id === state.settings.signatureId)
                if (sig && bodyRef.current) bodyRef.current.innerHTML += `<p><br/></p><p>${sig.html}</p>`
              }}
              className="rounded-md p-1.5 text-navy-500 hover:bg-navy-100 dark:hover:bg-white/10" title="Insert signature"
            >
              <FileSignature size={14} />
            </button>
          </div>

          <div
            ref={bodyRef}
            onMouseDown={(e) => {
              if (caretPlaced.current) return
              e.preventDefault()
              bodyRef.current?.focus()
              placeCaretAtTop()
            }}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Message body"
            data-placeholder="Write your message…"
            className="compose-area mail-body min-h-[220px] px-4 py-3 outline-none"
          />

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-4 pb-3">
              {attachments.map((a) => (
                <span key={a.id} className="flex items-center gap-2 rounded-xl border border-navy-100 bg-navy-50/60 px-2.5 py-1.5 text-[11.5px] dark:border-white/10 dark:bg-white/5">
                  <Paperclip size={12} className="text-navy-400" />
                  <span className="max-w-[160px] truncate text-navy-700 dark:text-navy-200">{a.name}</span>
                  <span className="text-[10px] text-navy-400">{bytes(a.size)}</span>
                  <button onClick={() => setAttachments((x) => x.filter((y) => y.id !== a.id))} className="text-navy-400 hover:text-rose-500" aria-label={`Remove ${a.name}`}><X size={11} /></button>
                </span>
              ))}
            </div>
          )}
          <input ref={fileRef} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        </div>

        {/* Tracking options */}
        <div className="border-t border-navy-100 bg-navy-50/50 px-4 py-2.5 dark:border-white/5 dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="flex items-center gap-2 text-[11.5px] text-navy-600 dark:text-navy-300">
              <Switch checked={requestReceipt} onChange={setRequestReceipt} label="Request read receipt" />
              <CheckCheck size={12} className="text-brand-500" /> Read receipt
            </label>
            <label className="flex items-center gap-2 text-[11.5px] text-navy-600 dark:text-navy-300">
              <Switch checked={trackOpens} onChange={setTrackOpens} label="Track opens" />
              <Eye size={12} className="text-violet-500" /> Open tracking
            </label>
            <select value={importance} onChange={(e) => setImportance(e.target.value as ComposerState['importance'])} className="rounded-lg border border-navy-200 bg-white px-2 py-1 text-[11px] dark:border-white/10 dark:bg-navy-900" aria-label="Importance">
              <option value="normal">Normal</option>
              <option value="high">High importance</option>
              <option value="low">Low importance</option>
            </select>
            <button onClick={() => setShowSchedule((v) => !v)} className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-navy-500 hover:text-brand-600">
              <Clock size={12} /> Schedule
            </button>
          </div>

          {showSchedule && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="datetime-local"
                value={scheduledAt ? new Date(new Date(scheduledAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                onChange={(e) => setScheduledAt(new Date(e.target.value).toISOString())}
                className="input !w-auto !py-1 !text-[11.5px]"
              />
              {[
                { label: 'In 1 hour', ms: HOUR },
                { label: 'Tomorrow 9 AM', ms: DAY },
                { label: 'Next Monday', ms: 3 * DAY },
              ].map((p) => (
                <button key={p.label} onClick={() => setScheduledAt(ahead(p.ms))} className="rounded-lg bg-white px-2 py-1 text-[10.5px] font-medium text-navy-600 ring-1 ring-navy-200 dark:bg-navy-900 dark:ring-white/10">
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {externalOnly && (trackOpens || requestReceipt) && (
            <p className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-snug text-amber-700 dark:text-amber-300">
              <AlertCircle size={11} className="mt-0.5 shrink-0" />
              <span>
                These recipients are not on SANMAIL. Opens will be shown as <strong>estimated</strong> (tracking pixel) and blue ticks only appear if their provider returns a read receipt. We never claim a confirmed read from a pixel alone.
              </span>
            </p>
          )}
          {anySanmail && requestReceipt && (
            <p className="mt-2 flex items-start gap-1.5 text-[10.5px] leading-snug text-brand-700 dark:text-brand-300">
              <CheckCheck size={11} className="mt-0.5 shrink-0" />
              <span>SANMAIL recipients will confirm the read explicitly — that is what turns the ticks blue.</span>
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 border-t border-navy-100 px-4 py-3 dark:border-white/5">
          {error && <span className="flex items-center gap-1 text-[11px] text-rose-600"><AlertCircle size={12} /> {error}</span>}
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => { if (draftId) discardDraft(draftId); onClose() }}
              className="btn-ghost !px-2 text-xs"
              title="Discard draft"
            >
              <Trash2 size={14} />
            </button>
            <button onClick={() => doSend(true)} disabled={sending || !scheduledAt} className="btn-outline text-xs">
              <Clock size={13} /> Schedule
            </button>
            <button onClick={() => doSend(false)} disabled={sending} className="btn-primary min-w-[92px]">
              {sending ? <><Loader2 size={14} className="animate-spin" /> Sending</> : <><Send size={14} /> Send</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
