// Service worker: guarda o app para abrir mais rápido e funcionar sem internet
// para quem já entrou com código. Login, painel e API nunca passam pelo cache.
const CACHE = 'te-gusta-v3'
const BYPASS = /^\/(api\/|entrar|admin)/

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (e) => {
  // Apaga as cópias de versões anteriores (inclusive as feitas antes do acesso por código)
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin === location.origin && BYPASS.test(url.pathname)) return

  if (req.mode === 'navigate') {
    // Rede primeiro: o servidor confere o código toda vez que o app é aberto.
    e.respondWith(
      fetch(req).then((res) => {
        const path = new URL(res.url).pathname
        if (res.redirected && path.startsWith('/entrar')) {
          caches.delete(CACHE) // sem código válido: remove a cópia offline
        } else if (res.ok && !BYPASS.test(path)) {
          const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/', copy))
        }
        return res
      }).catch(() => caches.match('/'))
    )
    return
  }

  if (url.origin === location.origin || url.host.includes('fonts.g')) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) }
        return res
      }))
    )
  }
})
