import { createContext, useContext, useEffect, useMemo, useReducer, useState, useCallback } from 'react'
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
      return normalize(action.state)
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

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return normalize(JSON.parse(raw))
  } catch {}
  return sampleState()
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, load)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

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
    }),
    [notify]
  )

  return <Ctx.Provider value={{ state, ...api, toast }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
export { sampleState, emptyState }
