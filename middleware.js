// Bloqueia o app para quem não entrou com um código válido.
import { next } from '@vercel/functions'
import { verifyToken, readCookie, loadCodes, codeStatus, SESSION_COOKIE } from './lib/auth.js'

export const config = {
  // Tudo, exceto: login, painel admin, API e arquivos públicos (ícones, manifesto)
  matcher: ['/((?!api/|entrar|admin|logo\\.jpg|icon-|apple-touch-icon|manifest\\.webmanifest|sw\\.js|favicon).*)'],
}

export default async function middleware(request) {
  const url = new URL(request.url)
  const session = await verifyToken(readCookie(request, SESSION_COOKIE))
  const isPage = (request.headers.get('accept') || '').includes('text/html')

  const deny = () => isPage
    ? Response.redirect(new URL('/entrar', url), 302)
    : new Response('Não autorizado', { status: 401 })

  if (!session?.c) return deny()

  // Ao abrir o app, confere se o código ainda está ativo (permite desativar o acesso)
  if (isPage) {
    try {
      const { codes } = await loadCodes()
      const code = codes.find((c) => c.id === session.c)
      if (!code || codeStatus(code) !== 'ativo') return deny()
    } catch (e) {
      console.error('Falha ao conferir código', e)
    }
  }
  return next({ headers: { 'cache-control': 'private, no-store' } })
}
