import type { Handler } from '@netlify/functions'
import { fail, json, bearer, currentUser } from './_lib/http'

/**
 * POST /api/ai
 * Body: { task: 'generate' | 'reply' | 'summarise' | 'rewrite' | 'search', input: {...}, context?: string }
 *
 * The provider key stays on the server. If no key is configured the function
 * answers 501 so the client falls back to its local engine — it never invents
 * a model response and never leaks a key to the browser.
 */
const SYSTEM = `You are SAN AI, the assistant inside SANMAIL, an email client.
Write in the user's voice, concise and specific. Never invent facts, names, dates or
commitments that are not in the context. Never claim an email was sent or read.
Return only the requested content.`

async function callOpenAI(prompt: string, model: string): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.AI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }],
      temperature: 0.4,
    }),
  })
  const body: any = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${body?.error?.message || 'request failed'}`)
  return body.choices?.[0]?.message?.content || ''
}

async function callGemini(prompt: string, model: string): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.AI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      }),
    },
  )
  const body: any = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${body?.error?.message || 'request failed'}`)
  return body.candidates?.[0]?.content?.parts?.[0]?.text || ''
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') return fail(405, 'Method not allowed')

  const user = await currentUser(bearer(event))
  if (!user) return fail(401, 'Sign in required')

  const provider = (process.env.AI_PROVIDER || '').toLowerCase()
  if (!provider || !process.env.AI_API_KEY) {
    return fail(501, 'AI provider is not configured', 'Set AI_PROVIDER and AI_API_KEY, then redeploy. The client falls back to its local engine meanwhile.')
  }

  let payload: any
  try {
    payload = JSON.parse(event.body || '{}')
  } catch {
    return fail(400, 'Invalid JSON body')
  }

  const { task, input, context } = payload
  if (!task) return fail(400, 'task is required')
  if (context && String(context).length > 20000) return fail(413, 'Context too large — send one thread at a time')

  const prompts: Record<string, string> = {
    generate: `Write an email.\nIntent: ${input?.intent}\nTone: ${input?.tone}\nLength: ${input?.length}\nRecipient: ${input?.recipientName || 'unknown'}\nSender: ${input?.senderName}\nKey points: ${input?.points || 'none'}\nReturn JSON: {"subject":"...","body":"..."}`,
    reply: `Suggest a reply to this email.\nFrom: ${input?.from}\nSubject: ${input?.subject}\nBody:\n${input?.body}\nReturn JSON: {"options":[{"label":"Professional","body":"..."}]} with 3 options.`,
    summarise: `Summarise this thread in 2 sentences, then list action items, deadlines and questions as JSON {"summary":"","actionItems":[],"deadlines":[],"questions":[]}.\n\n${context || input?.body}`,
    rewrite: `Rewrite the following email to be ${input?.mode}. Keep every fact.\n\n${input?.text}`,
    search: `Convert this natural-language email query into JSON filters {"from":"","subject":"","unread":false,"hasAttachment":"","after":"","before":"","keywords":[]}.\nQuery: ${input?.query}`,
  }

  const prompt = prompts[task]
  if (!prompt) return fail(400, `Unknown task "${task}"`)

  const model = process.env.AI_MODEL || (provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini')
  try {
    const text = provider === 'gemini' ? await callGemini(prompt, model) : await callOpenAI(prompt, model)
    return json(200, { ok: true, provider, model, text })
  } catch (err) {
    return fail(502, err instanceof Error ? err.message : 'AI request failed', 'Check the provider account, quota and model name.')
  }
}
