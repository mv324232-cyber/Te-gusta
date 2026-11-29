// Confere com o servidor se o código de acesso ainda é válido.
// Sem código (ou código desativado/expirado) → apaga a cópia offline e vai para /entrar.
const CHECK_EVERY = 5 * 60 * 1000

export async function clearOfflineCopy() {
  try {
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
  } catch {}
}

async function check() {
  let res
  try {
    res = await fetch('/api/session', { cache: 'no-store', credentials: 'same-origin' })
  } catch {
    return // sem internet: mantém quem já entrou
  }
  if (res.status === 401) {
    await clearOfflineCopy()
    window.location.replace('/entrar')
  }
}

export function startSessionGuard() {
  if (!import.meta.env.PROD) return
  check()
  setInterval(check, CHECK_EVERY)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
  window.addEventListener('online', check)
}

export function startUpdater() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  let reloading = false
  const hadController = !!navigator.serviceWorker.controller
  // Quando uma versão nova assume, recarrega para o usuário já ficar com ela
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return
    reloading = true
    window.location.reload()
  })
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
    const update = () => reg.update().catch(() => {})
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && update())
    setInterval(update, 30 * 60 * 1000)
  }).catch(() => {})
}
