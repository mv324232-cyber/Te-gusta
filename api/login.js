import { rpc, migrateFromBlob, normalizeCode, signToken, cookieHeader, json, sleep, SESSION_COOKIE, SESSION_DAYS } from '../lib/auth.js'

const MSG = { invalido: 'Código inválido.', desativado: 'Este código foi desativado.', expirado: 'Este código expirou.' }

export async function POST(request) {
  let body = {}
  try { body = await request.json() } catch {}
  const code = normalizeCode(body.code)
  let r = await rpc('tg_login', { p_code: code })
  if (!r.ok && r.status === 'invalido' && r.migrated === false) { await migrateFromBlob(); r = await rpc('tg_login', { p_code: code }) }
  if (!r.ok) {
    await sleep(800) // dificulta tentativas em sequência
    return json({ ok: false, error: MSG[r.status] || 'Não foi possível entrar.' }, 401)
  }
  const maxAge = SESSION_DAYS * 86400
  const exp = Date.now() + maxAge * 1000
  const token = await signToken({ c: r.codeId, e: r.expiresAt ? Math.min(exp, new Date(r.expiresAt).getTime()) : exp })
  return json({ ok: true, label: r.label, accountName: r.accountName }, 200, { 'set-cookie': cookieHeader(SESSION_COOKIE, token, maxAge) })
}
