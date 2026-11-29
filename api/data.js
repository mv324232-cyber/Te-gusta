import { verifyToken, readCookie, rpc, json, SESSION_COOKIE } from '../lib/auth.js'

// Dados da conta (receitas, estoque, encomendas...). Todos os códigos da mesma conta compartilham.
async function codeId(request) {
  const s = await verifyToken(readCookie(request, SESSION_COOKIE))
  return s?.c || null
}

export async function GET(request) {
  const id = await codeId(request)
  if (!id) return json({ ok: false }, 401)
  const known = Number(new URL(request.url).searchParams.get('v'))
  const r = await rpc('tg_data_get', { p_code_id: id, p_known_version: Number.isFinite(known) ? known : -1 })
  if (!r.ok) return json({ ok: false }, 401)
  return json(r)
}

export async function PUT(request) {
  const id = await codeId(request)
  if (!id) return json({ ok: false }, 401)
  let body = {}
  try { body = await request.json() } catch {}
  if (typeof body.baseVersion !== 'number' || !body.data || typeof body.data !== 'object') return json({ ok: false, error: 'Dados inválidos' }, 400)
  if (JSON.stringify(body.data).length > 4_000_000) return json({ ok: false, error: 'Dados grandes demais' }, 413)
  const r = await rpc('tg_data_put', { p_code_id: id, p_base_version: body.baseVersion, p_data: body.data })
  if (r.conflict) return json(r, 409)
  if (!r.ok) return json({ ok: false }, 401)
  return json(r)
}
