import { createContext, useContext, useEffect, useMemo, useReducer, useState, useCallback, useRef } from 'react'
import { createSync, clearMeta } from './sync'
import { emptyState, sampleState, DEFAULT_SETTINGS } from './seed'

const KEY = 'te-gusta-doceria:v1'
const Ctx = createContext(null)

function reducer(state, action) {
  switch (action.type) {
    case 'upsert': {
      const list = state[action.col] || []
      const exists = list.some((x) => x.id === action.item.id)
      return {
        ...state,
        [action.col]: exists
          ? list.map((x) => (x.id === action.item.id ? { ...x, ...action.item } : x))
          : [action.item, ...list],
      }
    }
    case 'remove':
      return { ...state, [action.col]: state[action.col].filter((x) => x.id !== action.id) }
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.data } }
    case 'replace':
    case 'remote':
      return { samplesCleared: true, ...normalize(action.state) }
    case 'batch':
      return action.ops.reduce(reducer, state)
    default:
      return state
  }
}

function normalize(s) {
  const base = emptyState()
  return { ...base, ...s, settings: { ...DEFAULT_SETTINGS, ...(s?.settings || {}) } }
}

// IDs fixos usados pelos dados de exemplo (os cadastros reais usam IDs aleatórios)
const SAMPLE_ORDER_IDS = new Set(['o1', 'o2', 'o3', 'o4', 'o5'])
const isSample = {
  categories: (x) => x.id.startsWith('c-'),
  ingredients: (x) => x.id.startsWith('i-') || x.id.startsWith('e-'),
  recipes: (x) => x.id.startsWith('r-'),
  clients: (x) => x.id.startsWith('cl-'),
}

/** Remove os dados de exemplo, preservando o que foi cadastrado de verdade
 *  (e qualquer exemplo que um cadastro real esteja usando). */
export function stripSamples(s) {
  const orders = s.orders.filter((o) => !SAMPLE_ORDER_IDS.has(o.id))
  const transactions = s.transactions.filter((t) => !t.id.startsWith('t-') && !SAMPLE_ORDER_IDS.has(t.orderId))
  const clients = s.clients.filter((c) => !isSample.clients(c) || orders.some((o) => o.clientId === c.id))
  const recipes = s.recipes.filter((r) => !isSample.recipes(r) || orders.some((o) => o.items.some((i) => i.recipeId === r.id)))
  const categories = s.categories.filter((c) => !isSample.categories(c) || recipes.some((r) => r.categoryId === c.id))
  const ingredients = s.ingredients.filter((i) => !isSample.ingredients(i) || recipes.some((r) => r.items.some((it) => it.ingredientId === i.id)))
  const settings = Number(s.settings?.monthlyGoal) === 6000 ? { ...s.settings, monthlyGoal: 0 } : s.settings
  return { ...s, settings, orders, transactions, clients, recipes, categories, ingredients }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const data = normalize(JSON.parse(raw))
      if (!data.samplesCleared) return { ...stripSamples(data), samplesCleared: true }
      return data
    }
  } catch {}
  return { ...emptyState(), samplesCleared: true }
}

export function StoreProvider({ children }) {
  const [state, rawDispatch] = useReducer(reducer, null, load)
  const [toast, setToast] = useState(null)
  const [sync, setSync] = useState({ status: import.meta.env.PROD ? 'saving' : 'local', accountName: '', lastSync: null })
  const stateRef = useRef(state)
  const syncRef = useRef(null)
  stateRef.current = state

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

  // Sincronização com a conta na nuvem (só no site publicado)
  useEffect(() => {
    if (!import.meta.env.PROD) return
    const engine = createSync({
      getState: () => stateRef.current,
      applyRemote: (data) => {
        const next = { samplesCleared: true, ...normalize(data) }
        stateRef.current = next
        rawDispatch({ type: 'remote', state: next })
      },
      onStatus: (s) => setSync((prev) => ({ ...prev, ...s, lastSync: s.lastSync || prev.lastSync })),
      onUnauthorized: () => window.location.replace('/entrar'),
    })
    syncRef.current = engine
    return () => engine.stop()
  }, [])

  // Toda alteração feita aqui é registrada para ser enviada à nuvem
  const dispatch = useCallback((action) => {
    rawDispatch(action)
    // aplica já no ref para o envio pegar o estado novo
    stateRef.current = reducer(stateRef.current, action)
    syncRef.current?.localChange(action)
  }, [])

  const notify = useCallback((msg) => {
    setToast({ msg, id: Date.now() })
    setTimeout(() => setToast((t) => (t && Date.now() - t.id >= 2400 ? null : t)), 2500)
  }, [])

  const api = useMemo(
    () => ({
      upsert: (col, item) => dispatch({ type: 'upsert', col, item }),
      remove: (col, id) => dispatch({ type: 'remove', col, id }),
      setSettings: (data) => dispatch({ type: 'settings', data }),
      replace: (s) => dispatch({ type: 'replace', state: s }),
      batch: (ops) => dispatch({ type: 'batch', ops }),
      op: {
        upsert: (col, item) => ({ type: 'upsert', col, item }),
        remove: (col, id) => ({ type: 'remove', col, id }),
      },
      notify,
      /** Envia o que falta e apaga os dados deste aparelho (eles ficam salvos na conta) */
      async logout() {
        try { await syncRef.current?.flush() } catch {}
        syncRef.current?.stop()
        localStorage.removeItem(KEY)
        clearMeta()
      },
    }),
    [notify, dispatch]
  )

  return <Ctx.Provider value={{ state, ...api, toast, sync }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
export { sampleState, emptyState }
