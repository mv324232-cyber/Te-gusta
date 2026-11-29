import { verifyToken, readCookie, checkSession, cookieHeader, json, SESSION_COOKIE } from '../lib/auth.js'

// O app consulta esta rota ao abrir e periodicamente para saber se o código ainda vale.
export async function GET(request) {
  const session = await verifyToken(readCookie(request, SESSION_COOKIE))
  const deny = () => json({ ok: false }, 401, { 'set-cookie': cookieHeader(SESSION_COOKIE, '', 0) })
  if (!session?.c) return deny()
  try {
    const r = await checkSession(session.c)
    if (!r.ok) return deny()
    return json({ ok: true, accountId: r.accountId, accountName: r.accountName, label: r.label })
  } catch (e) {
    console.error('Falha ao conferir código', e)
    return json({ ok: true, unchecked: true }) // não derruba quem tem sessão válida se o banco falhar
  }
}
