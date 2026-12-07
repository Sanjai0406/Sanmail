import type { HandlerResponse } from '@netlify/functions'

export const json = (statusCode: number, body: unknown): HandlerResponse => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
})

export const fail = (statusCode: number, error: string, hint?: string) =>
  json(statusCode, { ok: false, error, ...(hint ? { hint } : {}) })

export function requireEnv(keys: string[]): string[] {
  return keys.filter((k) => !process.env[k])
}

/** Bearer token from the Supabase session, or null. */
export function bearer(event: { headers: Record<string, string | undefined> }): string | null {
  const header = event.headers.authorization || event.headers.Authorization
  if (!header?.startsWith('Bearer ')) return null
  return header.slice(7)
}

/** Resolve the caller's user id from a Supabase access token. */
export async function currentUser(token: string | null): Promise<{ id: string; email?: string } | null> {
  if (!token) return null
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  })
  if (!res.ok) return null
  const user = (await res.json()) as { id: string; email?: string }
  return user
}
