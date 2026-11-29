import { verifyToken, readCookie, loadCodes, codeStatus, cookieHeader, json, SESSION_COOKIE } from '../lib/auth.js'

// O app consulta esta rota ao abrir e periodicamente para saber se o código ainda vale.
export async function GET(request) {
  const session = await verifyToken(readCookie(request, SESSION_COOKIE))
  const deny = () => json({ ok: false }, 401, { 'set-cookie': cookieHeader(SESSION_COOKIE, '', 0) })
  if (!session?.c) return deny()
  try {
    const { codes } = await loadCodes()
    const code = codes.find((c) => c.id === session.c)
    if (!code || codeStatus(code) !== 'ativo') return deny()
    return json({ ok: true, label: code.label || '' })
  } catch (e) {
    console.error('Falha ao conferir código', e)
    return json({ ok: true, unchecked: true }) // não derruba quem tem sessão válida se o armazenamento falhar
  }
}
