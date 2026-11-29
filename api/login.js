import { loadCodes, saveCodes, normalizeCode, codeStatus, signToken, cookieHeader, json, sleep, SESSION_COOKIE, SESSION_DAYS } from '../lib/auth.js'

export async function POST(request) {
  let body = {}
  try { body = await request.json() } catch {}
  const code = normalizeCode(body.code)
  const data = await loadCodes()
  const found = data.codes.find((c) => c.code === code)
  const status = found ? codeStatus(found) : 'invalido'
  if (status !== 'ativo') {
    await sleep(800) // dificulta tentativas em sequência
    const msg = { invalido: 'Código inválido.', desativado: 'Este código foi desativado.', expirado: 'Este código expirou.' }[status]
    return json({ ok: false, error: msg }, 401)
  }
  found.lastUsedAt = new Date().toISOString()
  found.uses = (found.uses || 0) + 1
  await saveCodes(data)
  const maxAge = SESSION_DAYS * 86400
  const exp = Date.now() + maxAge * 1000
  const token = await signToken({ c: found.id, e: found.expiresAt ? Math.min(exp, new Date(found.expiresAt).getTime()) : exp })
  return json({ ok: true, label: found.label }, 200, { 'set-cookie': cookieHeader(SESSION_COOKIE, token, maxAge) })
}
