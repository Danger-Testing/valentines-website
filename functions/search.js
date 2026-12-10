export function queryOf(input) {
  const query = typeof input?.query === 'string' ? input.query.trim() : ''
  if (query.length < 2 || query.length > 100) throw new Response(null, { status: 422 })
  return query
}

export function requireUser(ctx) {
  if (!ctx.authenticated) throw new Response(null, { status: 401 })
}

export function secret(ctx, name) {
  if (!ctx.env[name]) throw new Response(null, { status: 503 })
  return ctx.env[name]
}

export async function json(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(6000) })
  if (!response.ok) throw new Response(null, { status: response.status === 429 ? 429 : 502 })
  return response.json()
}
