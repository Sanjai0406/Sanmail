import type { Handler } from '@netlify/functions'

/**
 * Tracking endpoints — the plumbing behind the tick states.
 *
 *   GET /t/open/:id   1×1 pixel  → records an ESTIMATED open
 *   GET /t/click/:id  link       → records a click, redirects
 *   GET /t/read/:id   page       → records a CONFIRMED read (SANMAIL recipient)
 *
 * A pixel load is never recorded as a read. Only /t/read, an explicit SANMAIL
 * read confirmation, or a provider read-receipt webhook sets confidence=confirmed.
 */
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

async function record(id: string, type: 'opened' | 'clicked' | 'read', req: { headers: Record<string, string | undefined>; queryStringParameters: Record<string, string> | null }) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return

  await fetch(`${url}/rest/v1/email_tracking_events`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({
      tracking_id: id,
      event_type: type,
      confidence: type === 'read' ? 'confirmed' : 'estimated',
      source: type === 'read' ? 'sanmail' : 'pixel',
      user_agent: req.headers['user-agent'] || null,
      ip_hash: null,
      target_url: req.queryStringParameters?.url || null,
      occurred_at: new Date().toISOString(),
    }),
  }).catch(() => undefined)
}

export const handler: Handler = async (event) => {
  const kind = event.queryStringParameters?.kind
  const id = event.queryStringParameters?.id
  if (!id) return { statusCode: 400, body: 'missing id' }

  if (kind === 'click') {
    await record(id, 'clicked', event)
    const target = event.queryStringParameters?.url || '/'
    return { statusCode: 302, headers: { Location: target }, body: '' }
  }

  if (kind === 'read') {
    await record(id, 'read', event)
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      body: `<!doctype html><html><head><meta charset="utf-8"><title>Read confirmed</title>
      <meta name="viewport" content="width=device-width,initial-scale=1"></head>
      <body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f4f6fb;margin:0">
      <div style="background:#fff;padding:32px 28px;border-radius:20px;box-shadow:0 8px 30px rgba(16,24,40,.08);text-align:center;max-width:360px">
      <div style="font-size:28px">✓✓</div>
      <h1 style="font-size:17px;margin:12px 0 6px;color:#0f172a">Read confirmed</h1>
      <p style="font-size:13px;color:#475569;margin:0">The sender now sees blue double ticks. Thank you.</p>
      </div></body></html>`,
    }
  }

  await record(id, 'opened', event)
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store, no-cache, must-revalidate', 'Content-Length': String(PIXEL.length) },
    body: PIXEL.toString('base64'),
    isBase64Encoded: true,
  }
}
