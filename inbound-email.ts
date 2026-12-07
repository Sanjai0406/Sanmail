import type { Handler } from '@netlify/functions'
import { fail, json } from './_lib/http'

/**
 * POST /.netlify/functions/inbound-email
 *
 * Point your provider's inbound route here (Resend, Postmark inbound, SendGrid
 * Inbound Parse, or a Cloudflare/Mailgun rule). The shared secret is checked
 * before anything is parsed or stored.
 */
export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') return fail(405, 'Method not allowed')

  const secret = process.env.INBOUND_WEBHOOK_SECRET
  if (!secret) {
    return fail(501, 'Inbound email is not configured', 'Set INBOUND_WEBHOOK_SECRET and route your provider inbound webhook to this function.')
  }
  const provided =
    event.headers['x-sanmail-signature'] ||
    event.headers['x-webhook-secret'] ||
    event.headers.authorization?.replace('Bearer ', '')
  if (provided !== secret) return fail(401, 'Invalid webhook signature')

  let payload: any
  try {
    payload = JSON.parse(event.body || '{}')
  } catch {
    return fail(400, 'Invalid JSON body')
  }

  // Normalise across providers
  const from = payload.from || payload.sender || payload.From
  const to = payload.to || payload.recipient || payload.To
  const subject = payload.subject || payload.Subject || '(no subject)'
  const html = payload.html || payload.HtmlBody || payload.body || ''
  const text = payload.text || payload.TextBody || ''
  const inReplyTo = payload.in_reply_to || payload.InReplyTo || payload.headers?.['In-Reply-To']

  if (!from || !to) return fail(400, 'Missing from/to in inbound payload')

  // With Supabase configured, insert into public.emails and let Realtime push it
  // to the recipient's client. Without it we answer honestly instead of pretending.
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    return fail(501, 'Database not configured', 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to store inbound mail.')
  }

  const ownerLookup = await fetch(`${url}/rest/v1/email_accounts?address=eq.${encodeURIComponent(String(to))}&select=user_id,id`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  const owners = (await ownerLookup.json()) as { user_id: string; id: string }[]
  if (!owners.length) {
    return json(202, { ok: true, accepted: false, reason: 'No SANMAIL mailbox owns this address' })
  }

  const insert = await fetch(`${url}/rest/v1/emails`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      owner_id: owners[0].user_id,
      account_id: owners[0].id,
      direction: 'inbound',
      from_address: String(from).replace(/.*<|>.*/g, '') || String(from),
      subject,
      body_html: html,
      body_text: text,
      in_reply_to: inReplyTo || null,
      received_at: new Date().toISOString(),
    }),
  })

  if (!insert.ok) {
    const detail = await insert.text()
    return fail(502, 'Could not store inbound email', detail.slice(0, 300))
  }

  const [row] = (await insert.json()) as { id: string }[]
  return json(200, { ok: true, emailId: row?.id })
}
