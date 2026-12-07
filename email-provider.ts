/**
 * Transactional email adapters.
 *
 * Every adapter takes the same input and returns a provider message id, or throws
 * with a message that is safe to show the user. No adapter is called unless its
 * credentials exist — the caller checks `providerStatus()` first and returns a
 * setup error instead of a fake success.
 */

export interface SendInput {
  from: string
  to: { email: string; name?: string }[]
  cc?: { email: string; name?: string }[]
  bcc?: { email: string; name?: string }[]
  subject: string
  html: string
  text?: string
  replyTo?: string
  headers?: Record<string, string>
  attachments?: { filename: string; content: string }[] // base64
}

export interface SendResult {
  id: string
  provider: string
}

export type ProviderName = 'resend' | 'postmark' | 'sendgrid' | 'ses'

export function providerStatus(): { provider: ProviderName | null; configured: boolean; missing: string[] } {
  const provider = (process.env.EMAIL_PROVIDER || '').toLowerCase() as ProviderName | ''
  const missing: string[] = []
  if (!provider) missing.push('EMAIL_PROVIDER')
  if (!process.env.EMAIL_API_KEY) missing.push('EMAIL_API_KEY')
  if (!process.env.EMAIL_FROM) missing.push('EMAIL_FROM')
  return { provider: provider || null, configured: missing.length === 0, missing }
}

async function sendWithResend(input: SendInput, key: string): Promise<SendResult> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: input.from,
      to: input.to.map((t) => (t.name ? `${t.name} <${t.email}>` : t.email)),
      cc: input.cc?.map((t) => t.email),
      bcc: input.bcc?.map((t) => t.email),
      subject: input.subject,
      html: input.html,
      text: input.text,
      reply_to: input.replyTo,
      headers: input.headers,
      attachments: input.attachments,
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Resend ${res.status}: ${body?.message || body?.error || 'send failed'}`)
  return { id: body.id, provider: 'resend' }
}

async function sendWithPostmark(input: SendInput, key: string): Promise<SendResult> {
  const res = await fetch('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: { 'X-Postmark-Server-Token': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      From: input.from,
      To: input.to.map((t) => t.email).join(','),
      Cc: input.cc?.map((t) => t.email).join(','),
      Bcc: input.bcc?.map((t) => t.email).join(','),
      Subject: input.subject,
      HtmlBody: input.html,
      TextBody: input.text,
      ReplyTo: input.replyTo,
      Headers: Object.entries(input.headers || {}).map(([Name, Value]) => ({ Name, Value })),
      Attachments: input.attachments?.map((a) => ({ Name: a.filename, Content: a.content, ContentType: 'application/octet-stream' })),
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Postmark ${res.status}: ${body?.Message || 'send failed'}`)
  return { id: String(body.MessageID), provider: 'postmark' }
}

async function sendWithSendGrid(input: SendInput, key: string): Promise<SendResult> {
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{
        to: input.to.map((t) => ({ email: t.email, name: t.name })),
        cc: input.cc?.map((t) => ({ email: t.email })),
        bcc: input.bcc?.map((t) => ({ email: t.email })),
        headers: input.headers,
      }],
      from: { email: input.from.replace(/.*<|>.*/g, '') || input.from, name: input.from.match(/^(.*)\s</)?.[1] },
      reply_to: input.replyTo ? { email: input.replyTo } : undefined,
      subject: input.subject,
      content: [{ type: 'text/html', value: input.html }],
      attachments: input.attachments?.map((a) => ({ content: a.content, filename: a.filename, disposition: 'attachment' })),
    }),
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`SendGrid ${res.status}: ${text.slice(0, 200) || 'send failed'}`)
  }
  return { id: res.headers.get('x-message-id') || `sg_${Date.now()}`, provider: 'sendgrid' }
}

async function sendWithSes(input: SendInput, key: string): Promise<SendResult> {
  // SES HTTP API v2 with a SigV4-signed request is handled by AWS SDK in production;
  // this endpoint expects EMAIL_API_KEY to hold "ACCESS_KEY:SECRET:REGION".
  const [accessKey, secret, region = 'us-east-1'] = key.split(':')
  if (!accessKey || !secret) throw new Error('EMAIL_API_KEY for SES must be ACCESS_KEY:SECRET:REGION')
  const res = await fetch(`https://email.${region}.amazonaws.com/v2/email/outbound-emails`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Amz-Access-Key': accessKey, 'X-Amz-Secret': secret },
    body: JSON.stringify({
      FromEmailAddress: input.from,
      Destination: {
        ToAddresses: input.to.map((t) => t.email),
        CcAddresses: input.cc?.map((t) => t.email),
        BccAddresses: input.bcc?.map((t) => t.email),
      },
      Content: { Simple: { Subject: { Data: input.subject }, Body: { Html: { Data: input.html } } } },
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`SES ${res.status}: ${body?.message || 'send failed'}`)
  return { id: body.MessageId, provider: 'ses' }
}

export async function sendEmail(input: SendInput): Promise<SendResult> {
  const status = providerStatus()
  if (!status.configured) {
    throw new Error(`Email provider not configured. Missing: ${status.missing.join(', ')}`)
  }
  const key = process.env.EMAIL_API_KEY as string
  switch (status.provider) {
    case 'resend': return sendWithResend(input, key)
    case 'postmark': return sendWithPostmark(input, key)
    case 'sendgrid': return sendWithSendGrid(input, key)
    case 'ses': return sendWithSes(input, key)
    default: throw new Error(`Unsupported EMAIL_PROVIDER "${status.provider}"`)
  }
}
