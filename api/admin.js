import {
  rpc, saveAdmin, checkAdminPassword, adminVersion, hashPassword,
  signToken, verifyToken, readCookie, cookieHeader, json, sleep, ADMIN_COOKIE, ADMIN_HOURS,
} from '../lib/auth.js'

async function isAdmin(request) {
  const t = await verifyToken(readCookie(request, ADMIN_COOKIE))
  if (!t || !t.admin) return false
  return t.v === (await adminVersion()) // trocar a senha encerra as outras sessões
}

const list = () => rpc('tg_admin_list')
const uuidOrNull = (v) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null)

export async function GET(request) {
  if (!(await isAdmin(request))) return json({ ok: false, error: 'Não autorizado' }, 401)
  return json({ ok: true, ...(await list()) })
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
  if (action === 'logout') return json({ ok: true }, 200, { 'set-cookie': cookieHeader(ADMIN_COOKIE, '', 0) })

  if (!(await isAdmin(request))) return json({ ok: false, error: 'Sessão expirada. Entre novamente.' }, 401)

  try {
    if (action === 'create') {
      const code = await rpc('tg_admin_create_code', {
        p_label: String(body.label || '').slice(0, 80), p_days: Number(body.days) || 0,
        p_account_id: uuidOrNull(body.accountId), p_account_name: String(body.accountName || '').slice(0, 80) || null,
      })
      return json({ ok: true, code, ...(await list()) })
    }
    if (['toggle', 'rename', 'extend', 'move', 'delete'].includes(action)) {
      await rpc('tg_admin_code', {
        p_action: action, p_id: uuidOrNull(body.id), p_label: body.label == null ? null : String(body.label).slice(0, 80),
        p_days: Number(body.days) || 0, p_account_id: uuidOrNull(body.accountId),
      })
      return json({ ok: true, ...(await list()) })
    }
    if (action === 'renameAccount' || action === 'deleteAccount') {
      await rpc('tg_admin_account', { p_action: action === 'renameAccount' ? 'rename' : 'delete', p_id: uuidOrNull(body.accountId), p_name: String(body.name || '').slice(0, 80) })
      return json({ ok: true, ...(await list()) })
    }
    if (action === 'password') {
      const pw = String(body.newPassword || '')
      if (pw.length < 8) return json({ ok: false, error: 'A nova senha precisa ter pelo menos 8 caracteres.' }, 400)
      const { ok } = await checkAdminPassword(body.currentPassword)
      if (!ok) { await sleep(900); return json({ ok: false, error: 'Senha atual incorreta.' }, 401) }
      const version = (await adminVersion()) + 1
      await saveAdmin({ ...(await hashPassword(pw)), version, updatedAt: new Date().toISOString() })
      const maxAge = ADMIN_HOURS * 3600
      const token = await signToken({ admin: true, v: version, e: Date.now() + maxAge * 1000 })
      return json({ ok: true }, 200, { 'set-cookie': cookieHeader(ADMIN_COOKIE, token, maxAge) })
    }
  } catch (e) {
    console.error(e)
    return json({ ok: false, error: /conta não encontrada/.test(e.message) ? 'Conta não encontrada.' : 'Erro ao salvar. Tente de novo.' }, 500)
  }
  return json({ ok: false, error: 'Ação desconhecida.' }, 400)
}
