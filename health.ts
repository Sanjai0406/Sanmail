import type { Handler } from '@netlify/functions'
import { json } from './_lib/http'
import { providerStatus } from './_lib/email-provider'

/**
 * GET /.netlify/functions/health
 * Reports which integrations are configured. Booleans only — never a key value.
 */
export const handler: Handler = async () => {
  const email = providerStatus()
  const aiProvider = (process.env.AI_PROVIDER || '').toLowerCase()
  return json(200, {
    ok: true,
    mode: email.configured && process.env.SUPABASE_URL && aiProvider ? 'live' : 'demo',
    integrations: {
      supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      emailProvider: email.configured,
      emailProviderName: email.provider || 'not set',
      emailMissing: email.missing,
      aiProvider: Boolean(aiProvider && process.env.AI_API_KEY),
      aiProviderName: aiProvider || 'not set',
      inboundWebhook: Boolean(process.env.INBOUND_WEBHOOK_SECRET),
      tracking: Boolean(process.env.TRACKING_BASE_URL),
    },
  })
}
