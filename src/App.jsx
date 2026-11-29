import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  LayoutDashboard, ClipboardList, CakeSlice, Tags, Egg, ShoppingBasket, Wallet, Users, BookOpen, Settings, Menu, X, MoreHorizontal, LogOut, Cloud, CloudOff, RefreshCw,
} from 'lucide-react'
import { useStore } from './store'
import { clearOfflineCopy } from './session'
import { Toast, FlyingBee } from './components/ui'
import Dashboard from './pages/Dashboard'
import Pedidos from './pages/Pedidos'
import Doces from './pages/Doces'
import Categorias from './pages/Categorias'
import Ingredientes from './pages/Ingredientes'
import Compras from './pages/Compras'
import Financeiro from './pages/Financeiro'
import Clientes from './pages/Clientes'
import Cardapio from './pages/Cardapio'
import Config from './pages/Config'

const PAGES = [
  { id: 'painel', label: 'Painel', icon: LayoutDashboard, el: Dashboard },
  { id: 'encomendas', label: 'Encomendas', icon: ClipboardList, el: Pedidos },
  { id: 'doces', label: 'Doces & Receitas', icon: CakeSlice, el: Doces },
  { id: 'categorias', label: 'Categorias', icon: Tags, el: Categorias },
  { id: 'ingredientes', label: 'Ingredientes & Estoque', icon: Egg, el: Ingredientes },
  { id: 'compras', label: 'Lista de compras', icon: ShoppingBasket, el: Compras },
  { id: 'financeiro', label: 'Financeiro', icon: Wallet, el: Financeiro },
  { id: 'clientes', label: 'Clientes', icon: Users, el: Clientes },
  { id: 'cardapio', label: 'Cardápio', icon: BookOpen, el: Cardapio },
  { id: 'config', label: 'Configurações', icon: Settings, el: Config },
]

const BOTTOM = ['painel', 'encomendas', 'doces', 'financeiro']

function readHash() {
  const [page, q] = window.location.hash.replace('#/', '').split('?')
  const params = Object.fromEntries(new URLSearchParams(q || ''))
  return { page: PAGES.some((p) => p.id === page) ? page : 'painel', params }
}

const SYNC_LABEL = {
  synced: { text: 'Sincronizado', icon: Cloud, color: 'var(--green)' },
  saving: { text: 'Salvando...', icon: RefreshCw, color: 'var(--honey-deep)' },
  offline: { text: 'Sem internet · salvo no aparelho', icon: CloudOff, color: 'var(--ink-soft)' },
  error: { text: 'Erro ao sincronizar', icon: CloudOff, color: 'var(--red)' },
  local: { text: 'Modo local', icon: CloudOff, color: 'var(--ink-soft)' },
}

function SyncBadge({ sync }) {
  const s = SYNC_LABEL[sync.status] || SYNC_LABEL.saving
  return (
    <div className="sync-badge" title={sync.lastSync ? `Última sincronização: ${sync.lastSync.toLocaleTimeString('pt-BR')}` : ''}>
      {sync.accountName && <div className="acc">👤 {sync.accountName}</div>}
      <div className="st" style={{ color: s.color }}>
        <motion.span animate={sync.status === 'saving' ? { rotate: 360 } : { rotate: 0 }} transition={sync.status === 'saving' ? { repeat: Infinity, duration: 1, ease: 'linear' } : {}} style={{ display: 'inline-flex' }}>
          <s.icon size={14} />
        </motion.span>
        {s.text}
      </div>
    </div>
  )
}

function SyncDot({ sync }) {
  const s = SYNC_LABEL[sync.status] || SYNC_LABEL.saving
  return (
    <span title={s.text} style={{ width: 36, display: 'inline-flex', justifyContent: 'center', color: s.color }}>
      <motion.span animate={sync.status === 'saving' ? { rotate: 360 } : { rotate: 0 }} transition={sync.status === 'saving' ? { repeat: Infinity, duration: 1, ease: 'linear' } : {}} style={{ display: 'inline-flex' }}>
        <s.icon size={20} />
      </motion.span>
    </span>
  )
}

export default function App() {
  const { state, toast, sync, logout } = useStore()
  const [route, setRoute] = useState(readHash)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onHash = () => setRoute(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (page, params = {}) => {
    const q = new URLSearchParams(params).toString()
    window.location.hash = `#/${page}${q ? `?${q}` : ''}`
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const lowStock = state.ingredients.filter((i) => Number(i.stock) <= Number(i.minStock)).length
  const openOrders = state.orders.filter((o) => !['entregue', 'cancelado'].includes(o.status)).length
  const counts = { ingredientes: lowStock, encomendas: openOrders }
  const Page = PAGES.find((p) => p.id === route.page).el

  return (
    <div className="app">
      <div className="topbar">
        <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Abrir menu"><Menu /></button>
        <div className="row" style={{ gap: 8 }}>
          <img src="./logo.jpg" alt="" />
          <b style={{ fontFamily: 'var(--font-title)', color: 'var(--honey-dark)', fontSize: 20 }}>{state.settings.businessName}</b>
        </div>
        <SyncDot sync={sync} />
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div className="overlay" style={{ zIndex: 25, padding: 0 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenuOpen(false)} />
        )}
      </AnimatePresence>

      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <motion.img src="./logo.jpg" alt="Logo" whileHover={{ rotate: -6, scale: 1.06 }} />
          <div>
            <div className="name">{state.settings.businessName.replace(/ doceria$/i, '')}</div>
            <div className="tag">DOCERIA</div>
          </div>
          {menuOpen && <button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={() => setMenuOpen(false)}><X /></button>}
        </div>
        {PAGES.map((p, i) => (
          <motion.button
            key={p.id}
            className={`nav-btn ${route.page === p.id ? 'active' : ''}`}
            onClick={() => go(p.id)}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.03 * i }}
            whileHover={{ x: 4 }}
          >
            {route.page === p.id && <motion.div layoutId="nav-pill" className="pill" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}
            <p.icon size={19} strokeWidth={2.4} />
            <span>{p.label}</span>
            {counts[p.id] > 0 && <span className="count">{counts[p.id]}</span>}
          </motion.button>
        ))}
        <button className="nav-btn" onClick={async () => { if (!confirm('Sair do app? Seus dados ficam salvos na conta, e você vai precisar do código para entrar de novo.')) return; await logout(); await clearOfflineCopy(); window.location.href = '/api/logout' }}>
          <LogOut size={19} strokeWidth={2.4} />
          <span>Sair</span>
        </button>
        <SyncBadge sync={sync} />
        <div className="sidebar-foot">
          <FlyingBee size={46} />
          <span>Doce gestão, lucro de verdade 🍯</span>
        </div>
      </aside>

      <main className="main">
        <motion.div
          key={route.page + JSON.stringify(route.params)}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Page go={go} params={route.params} />
        </motion.div>
      </main>
      <nav className="bottom-nav" aria-label="Navegação principal">
        {[...BOTTOM.map((id) => PAGES.find((p) => p.id === id)), { id: '__menu', label: 'Mais', icon: MoreHorizontal }].map((p) => {
          const active = p.id === '__menu' ? !BOTTOM.includes(route.page) : route.page === p.id
          const dot = p.id === '__menu' ? counts.ingredientes > 0 : counts[p.id] > 0
          return (
            <motion.button key={p.id} whileTap={{ scale: 0.88 }} className={active ? 'active' : ''} onClick={() => (p.id === '__menu' ? setMenuOpen(true) : go(p.id))}>
              {active && <motion.div layoutId="bn-bg" className="bn-bg" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <p.icon size={21} strokeWidth={2.4} />
              <span>{p.id === 'doces' ? 'Doces' : p.label}</span>
              {dot && <span className="dot" />}
            </motion.button>
          )
        })}
      </nav>
      <Toast toast={toast} />
    </div>
  )
}
