// Sincroniza os dados do app com a conta na nuvem.
// Todos os códigos vinculados à mesma conta compartilham estes dados.
export const COLS = ['categories', 'ingredients', 'recipes', 'orders', 'clients', 'transactions']
const META_KEY = 'te-gusta-sync:v1'
const PULL_EVERY = 15000
const PUSH_DELAY = 1200

const blankMeta = () => ({ accountId: null, accountName: '', version: 0, touched: [], removed: [], settingsTouched: false, force: false })

export function loadMeta() {
  try { return { ...blankMeta(), ...JSON.parse(localStorage.getItem(META_KEY) || '{}') } } catch { return blankMeta() }
}
const saveMeta = (m) => localStorage.setItem(META_KEY, JSON.stringify(m))
export const clearMeta = () => localStorage.removeItem(META_KEY)

export const hasContent = (s) => COLS.some((c) => (s?.[c] || []).length > 0)
const isDirty = (m) => m.touched.length > 0 || m.removed.length > 0 || m.settingsTouched || m.force
const toPayload = (s) => { const { samplesCleared, ...rest } = s; return rest }

/** Registra o que mudou localmente, para mesclar sem perder edições de outros aparelhos */
export function trackLocal(action, meta) {
  const add = (arr, key) => (arr.includes(key) ? arr : [...arr, key])
  const walk = (a) => {
    if (a.type === 'upsert') { meta.touched = add(meta.touched, `${a.col}:${a.item.id}`); meta.removed = meta.removed.filter((k) => k !== `${a.col}:${a.item.id}`) }
    else if (a.type === 'remove') { meta.removed = add(meta.removed, `${a.col}:${a.id}`); meta.touched = meta.touched.filter((k) => k !== `${a.col}:${a.id}`) }
    else if (a.type === 'settings') meta.settingsTouched = true
    else if (a.type === 'replace') { meta.force = true; meta.touched = []; meta.removed = [] }
    else if (a.type === 'batch') a.ops.forEach(walk)
  }
  walk(action)
  saveMeta(meta)
}

/** Mescla: parte da nuvem e aplica por cima só o que foi alterado neste aparelho */
export function merge(server, local, meta) {
  const touched = new Set(meta.touched), removed = new Set(meta.removed)
  const out = { ...server, settings: meta.settingsTouched ? { ...(server.settings || {}), ...(local.settings || {}) } : server.settings }
  for (const c of COLS) {
    const localMap = new Map((local[c] || []).map((x) => [x.id, x]))
    const list = (server[c] || []).filter((x) => !removed.has(`${c}:${x.id}`)).map((x) => (touched.has(`${c}:${x.id}`) && localMap.has(x.id) ? localMap.get(x.id) : x))
    const serverIds = new Set(list.map((x) => x.id))
    const added = (local[c] || []).filter((x) => touched.has(`${c}:${x.id}`) && !serverIds.has(x.id))
    out[c] = [...added, ...list]
  }
  return out
}

function backupLocal(state) {
  try { localStorage.setItem(`te-gusta-backup-${new Date().toISOString().slice(0, 19)}`, JSON.stringify(state)) } catch {}
}

export function createSync({ getState, applyRemote, onStatus, onUnauthorized }) {
  let meta = loadMeta()
  let pushTimer = null, pushing = false, pulling = false, stopped = false
  const status = (s) => onStatus({ status: s, accountName: meta.accountName, lastSync: s === 'synced' ? new Date() : undefined })

  async function request(method, body, v = meta.accountId ? meta.version : -1) {
    const url = method === 'GET' ? `/api/data?v=${v}` : '/api/data'
    const res = await fetch(url, { method, cache: 'no-store', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
    if (res.status === 401) { onUnauthorized(); throw new Error('unauthorized') }
    return { status: res.status, data: await res.json().catch(() => ({})) }
  }

  async function pull() {
    if (pulling || pushing || stopped) return
    pulling = true
    try {
      let { data: r } = await request('GET')
      if (!r.ok) return
      if (r.accountId !== meta.accountId && r.unchanged) ({ data: r } = await request('GET', null, -1))
      const local = getState()

      if (r.accountId !== meta.accountId) {
        // Primeira vez neste aparelho com esta conta
        const firstSyncEver = !meta.accountId
        if (!r.data) {
          meta = { ...blankMeta(), accountId: r.accountId, accountName: r.accountName, version: r.version }
          if (firstSyncEver && hasContent(local)) meta.force = true // leva os dados deste aparelho para a conta vazia
          else if (hasContent(local)) { backupLocal(local); applyRemote({}) }
        } else {
          if (hasContent(local)) backupLocal(local)
          applyRemote(r.data)
          meta = { ...blankMeta(), accountId: r.accountId, accountName: r.accountName, version: r.version }
        }
        saveMeta(meta)
      } else {
        meta.accountName = r.accountName
        if (!r.unchanged) {
          if (isDirty(meta) && !meta.force) applyRemote(merge(r.data || {}, local, meta))
          else if (!meta.force) applyRemote(r.data || {})
          meta.version = r.version
          saveMeta(meta)
        }
      }
      if (isDirty(meta)) schedulePush(0)
      else status('synced')
    } catch (e) {
      if (e.message !== 'unauthorized') status('offline')
    } finally {
      pulling = false
    }
  }

  async function push(attempt = 0) {
    if (pushing || stopped || !meta.accountId) return
    pushing = true
    status('saving')
    const sent = { touched: [...meta.touched], removed: [...meta.removed], settings: meta.settingsTouched }
    try {
      const { status: code, data: r } = await request('PUT', { baseVersion: meta.version, data: toPayload(getState()) })
      if (code === 200 && r.ok) {
        meta.version = r.version
        meta.touched = meta.touched.filter((k) => !sent.touched.includes(k))
        meta.removed = meta.removed.filter((k) => !sent.removed.includes(k))
        if (sent.settings) meta.settingsTouched = false
        meta.force = false
        saveMeta(meta)
        pushing = false
        if (isDirty(meta)) return schedulePush()
        return status('synced')
      }
      if (code === 409 && attempt < 4) {
        // Outro aparelho salvou antes: mescla e tenta de novo
        if (!meta.force) applyRemote(merge(r.data || {}, getState(), meta))
        meta.version = r.version
        saveMeta(meta)
        pushing = false
        return push(attempt + 1)
      }
      status('error')
    } catch (e) {
      if (e.message !== 'unauthorized') status('offline')
    }
    pushing = false
  }

  function schedulePush(delay = PUSH_DELAY) {
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => push(), delay)
  }

  function localChange(action) {
    trackLocal(action, meta)
    if (meta.accountId) { status('saving'); schedulePush() }
  }

  const onVisible = () => document.visibilityState === 'visible' && pull()
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('online', pull)
  const interval = setInterval(() => document.visibilityState === 'visible' && pull(), PULL_EVERY)
  pull()

  return {
    localChange,
    pull,
    /** Envia o que falta antes de sair */
    async flush() { clearTimeout(pushTimer); if (isDirty(meta)) await push() },
    stop() { stopped = true; clearInterval(interval); clearTimeout(pushTimer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', pull) },
  }
}
