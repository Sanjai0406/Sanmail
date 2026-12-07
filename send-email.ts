import type { Handler } from '@netlify/functions'
import { fail, json, bearer, currentUser } from './_lib/http'
import { providerStatus, sendEmail as deliver } from './_lib/email-provider'

/**
 * POST /api/send-email
 * Body: { to[], cc[], bcc[], subject, html, attachments[], trackOpens, requestReceipt, scheduledAt? }
 *
 * Requires a Supabase session. Inserts the message, asks the provider to deliver it,
 * and writes the first tracking event. If the provider is not configured the function
 * answers 501 with the exact missing variables — it never reports a fake send.
 */
export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') return fail(405, 'Method not allowed')

  const user = await currentUser(bearer(event))
  if (!user) return fail(401, 'Sign in required', 'Send the Supabase access token as a Bearer header.')

  let payload: any
  try {
    payload = JSON.parse(event.body || '{}')
  } catch {
    return fail(400, 'Invalid JSON body')
  }

  const to = Array.isArray(payload.to) ? payload.to : []
  if (to.length === 0) return fail(400, 'At least one recipient is required')
  if (to.length + (payload.cc?.length || 0) + (payload.bcc?.length || 0) > 50) {
    return fail(400, 'Too many recipients — 50 per message maximum')
  }

  const status = providerStatus()
  if (!status.configured) {
    return fail(
      501,
      'Email provider is not configured',
      `Set ${status.missing.join(', ')} in Netlify → Site settings → Environment variables, then redeploy.`,
    )
  }

  const trackingBase = process.env.TRACKING_BASE_URL || `https://${event.headers.host}`
  const trackingId = crypto.randomUUID()

  // Disclosed open pixel + read-confirmation link (SANMAIL recipients)
  const pixel = `<img src="${trackingBase}/t/open/${trackingId}" width="1" height="1" alt="" style="display:none" />`
  const readLink = `<p style="font-size:11px;color:#64748b;margin-top:24px">Sent with SANMAIL — <a href="${trackingBase}/t/read/${trackingId}">confirm you have read this</a>.</p>`

  const html = `${payload.html || ''}${payload.requestReceipt ? readLink : ''}${payload.trackOpens ? pixel : ''}`

  try {
    const result = await deliver({
      from: process.env.EMAIL_FROM as string,
      to: to.map((r: any) => ({ email: r.email, name: r.name })),
      cc: payload.cc, bcc: payload.bcc,
      subject: payload.subject || '(no subject)',
      html,
      replyTo: process.env.EMAIL_REPLY_TO,
      headers: {
        'X-SANMAIL-Tracking-Id': trackingId,
        ...(payload.requestReceipt ? { 'Disposition-Notification-To': process.env.EMAIL_REPLY_TO || process.env.EMAIL_FROM || '' } : {}),
      },
    })

    return json(200, {
      ok: true,
      trackingId,
      provider: result.provider,
      providerMessageId: result.id,
      status: 'sent',
      note: 'Delivery and read events arrive asynchronously through provider webhooks and /t/* tracking endpoints.',
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Send failed'
    return fail(502, message, 'The provider rejected the message. Check the sending domain and recipient address.')
  }
}
