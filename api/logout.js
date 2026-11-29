import { cookieHeader, SESSION_COOKIE } from '../lib/auth.js'

export function GET() {
  return new Response(null, { status: 303, headers: { location: '/entrar', 'set-cookie': cookieHeader(SESSION_COOKIE, '', 0), 'cache-control': 'no-store' } })
}
