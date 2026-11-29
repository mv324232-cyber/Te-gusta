import {
  loadCodes, saveCodes, saveAdmin, newCode, codeStatus, checkAdminPassword, adminVersion, hashPassword,
  signToken, verifyToken, readCookie, cookieHeader, json, sleep, ADMIN_COOKIE, ADMIN_HOURS,
} from '../lib/auth.js'

async function isAdmin(request) {
  const t = await verifyToken(readCookie(request, ADMIN_COOKIE))
  if (!t || !t.admin) return false
  return t.v === (await adminVersion()) // trocar a senha encerra as outras sessões
}

const view = (c) => ({ ...c, status: codeStatus(c) })

export async function GET(request) {
  if (!(await isAdmin(request))) return json({ ok: false, error: 'Não autorizado' }, 401)
  const data = await loadCodes()
  return json({ ok: true, codes: data.codes.map(view) })
}

export async function POST(request) {
  let body = {}
  try { body = await request.json() } catch {}
  const action = body.action

  if (action === 'login') {
    const { ok, version } = await checkAdminPassword(body.password)
    if (!ok) { await sleep(900); return json({ ok: false, error: 'Senha incorreta.' }, 401) }
    const maxAge = ADMIN_HOURS * 3600
    const token = await signToken({ admin: true, v: version, e: Date.now() + maxAge * 1000 })
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(ADMIN_COOKIE, token, maxAge) })
  }
  if (action === 'logout') {
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(ADMIN_COOKIE, '', 0) })
  }

  if (!(await isAdmin(request))) return json({ ok: false, error: 'Sessão expirada. Entre novamente.' }, 401)
  const data = await loadCodes()

  if (action === 'create') {
    const label = String(body.label || '').trim().slice(0, 80)
    const days = Number(body.days) || 0
    let code
    do { code = newCode() } while (data.codes.some((c) => c.code === code))
    const item = {
      id: crypto.randomUUID(), code, label, active: true, createdAt: new Date().toISOString(),
      expiresAt: days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null, lastUsedAt: null, uses: 0,
    }
    data.codes.unshift(item)
    await saveCodes(data)
    return json({ ok: true, code: view(item) })
  }

  const item = data.codes.find((c) => c.id === body.id)
  if (['toggle', 'delete', 'rename', 'extend'].includes(action) && !item) return json({ ok: false, error: 'Código não encontrado.' }, 404)

  if (action === 'toggle') item.active = !item.active
  else if (action === 'rename') item.label = String(body.label || '').trim().slice(0, 80)
  else if (action === 'extend') {
    const days = Number(body.days) || 0
    item.expiresAt = days > 0 ? new Date(Date.now() + days * 86400000).toISOString() : null
  } else if (action === 'delete') data.codes = data.codes.filter((c) => c.id !== body.id)
  else if (action === 'password') {
    const pw = String(body.newPassword || '')
    if (pw.length < 8) return json({ ok: false, error: 'A nova senha precisa ter pelo menos 8 caracteres.' }, 400)
    const { ok } = await checkAdminPassword(body.currentPassword)
    if (!ok) { await sleep(900); return json({ ok: false, error: 'Senha atual incorreta.' }, 401) }
    const version = (await adminVersion()) + 1
    await saveAdmin({ ...(await hashPassword(pw)), version, updatedAt: new Date().toISOString() })
    const maxAge = ADMIN_HOURS * 3600
    const token = await signToken({ admin: true, v: version, e: Date.now() + maxAge * 1000 })
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(ADMIN_COOKIE, token, maxAge) })
  } else return json({ ok: false, error: 'Ação desconhecida.' }, 400)

  await saveCodes(data)
  return json({ ok: true, codes: data.codes.map(view) })
}
