import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Printer, Copy, MessageCircle, Pencil, Check, Plus, EyeOff } from 'lucide-react'
import { useStore } from '../store'
import { Btn, PageHead, Empty, Card, Badge, Switch } from '../components/ui'
import { CategoryForm } from './Categorias'
import { brl, recipeCost, waLink } from '../utils'

const SEM = { id: 'sem', name: 'Sem categoria', emoji: '🍯' }

export default function Cardapio({ go }) {
  const { state, notify, upsert, batch, op } = useStore()
  const { categories, recipes, ingredients, settings } = state
  const [editing, setEditing] = useState(false)
  const [newCatFor, setNewCatFor] = useState(null) // id do doce que vai receber a categoria nova ('' = nenhum)

  const forSale = recipes.filter((r) => !r.isBase)
  const visible = forSale.filter((r) => !r.hidden)
  const hidden = forSale.filter((r) => r.hidden)
  const catOf = (r) => (categories.some((c) => c.id === r.categoryId) ? r.categoryId : 'sem')
  const price = (r) => recipeCost(r, ingredients, settings, recipes).price
  const byName = (a, b) => a.name.localeCompare(b.name)

  // Cardápio para o cliente: só os doces ativos, separados por categoria
  const groups = [...categories, { ...SEM, name: 'Outros' }]
    .map((c) => ({ c, items: visible.filter((r) => catOf(r) === c.id).sort(byName) }))
    .filter((g) => g.items.length)

  const text = [
    `🐝 *Cardápio — ${settings.businessName}* 🍯`,
    ...groups.flatMap((g) => ['', `*${g.c.emoji} ${g.c.name}*`, ...g.items.map((r) => `• ${r.name} — ${brl(price(r))}`)]),
    '',
    'Faça sua encomenda! 💛',
  ].join('\n')

  const toggle = (r) => {
    upsert('recipes', { id: r.id, hidden: !r.hidden })
    notify(r.hidden ? `${r.name} voltou ao cardápio` : `${r.name} saiu do cardápio`)
  }
  const setCategory = (r, categoryId) => {
    if (categoryId === '__new') return setNewCatFor(r.id)
    upsert('recipes', { id: r.id, categoryId: categoryId === 'sem' ? '' : categoryId })
  }
  const setAll = (list, hide) => batch(list.map((r) => op.upsert('recipes', { id: r.id, hidden: hide })))

  const catSelect = (r) => (
    <select className="input menu-cat-select" value={catOf(r)} onChange={(e) => setCategory(r, e.target.value)} aria-label={`Categoria de ${r.name}`}>
      <option value="sem">🍯 Sem categoria</option>
      {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
      <option value="__new">➕ Nova categoria…</option>
    </select>
  )

  const editRow = (r) => (
    <motion.div key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className={`menu-edit-row ${r.hidden ? 'off' : ''}`}>
      <div className="menu-edit-name">
        <span className="em">{r.emoji || '🍬'}</span>
        <div style={{ minWidth: 0 }}>
          <div className="bold nm">{r.name}</div>
          <div className="small muted">{brl(price(r))}</div>
        </div>
      </div>
      {catSelect(r)}
      <Switch checked={!r.hidden} onChange={() => toggle(r)} label={r.hidden ? 'Fora' : 'No cardápio'} />
    </motion.div>
  )

  return (
    <>
      <PageHead title="Cardápio" emoji="📖" subtitle={editing ? 'Escolha o que aparece para os clientes e a categoria de cada doce.' : 'Seus doces e preços, separados por categoria. Imprima ou envie aos clientes.'}>
        {editing ? (
          <Btn icon={Check} onClick={() => setEditing(false)}>Pronto</Btn>
        ) : (
          <>
            <Btn variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>Editar cardápio</Btn>
            <Btn variant="ghost" icon={Copy} onClick={() => { navigator.clipboard?.writeText(text); notify('Cardápio copiado!') }}>Copiar texto</Btn>
            <Btn variant="ghost" icon={MessageCircle} onClick={() => window.open(waLink('', text), '_blank')}>WhatsApp</Btn>
            <Btn icon={Printer} onClick={() => window.print()}>Imprimir / PDF</Btn>
          </>
        )}
      </PageHead>

      {forSale.length === 0 ? (
        <Card><Empty title="Cardápio vazio" text="Cadastre doces para montar seu cardápio." action={<Btn icon={Plus} onClick={() => go?.('doces')}>Cadastrar doce</Btn>} /></Card>
      ) : editing ? (
        <>
          <Card className="mb">
            <div className="row between wrap">
              <div className="small muted bold">{visible.length} no cardápio · {hidden.length} fora</div>
              <div className="actions">
                <Btn size="sm" variant="ghost" icon={Plus} onClick={() => setNewCatFor('')}>Nova categoria</Btn>
                {hidden.length > 0 && <Btn size="sm" variant="ghost" onClick={() => setAll(hidden, false)}>Mostrar todos</Btn>}
              </div>
            </div>
          </Card>
          {[...categories, SEM].map((c) => {
            const items = visible.filter((r) => catOf(r) === c.id).sort(byName)
            if (!items.length && c.id === 'sem') return null
            return (
              <Card key={c.id} className="mb">
                <h3 style={{ marginBottom: 8 }}>{c.emoji} {c.name} <span className="small muted">· {items.length}</span></h3>
                {items.length === 0 && <p className="small muted" style={{ margin: 0 }}>Nenhum doce nesta categoria. Escolha a categoria de um doce para colocá-lo aqui.</p>}
                <AnimatePresence initial={false}>{items.map(editRow)}</AnimatePresence>
              </Card>
            )
          })}
          <Card className="mb" style={{ background: '#f6f1e6' }}>
            <h3 style={{ marginBottom: 4 }}><EyeOff size={18} /> Fora do cardápio <span className="small muted">· {hidden.length}</span></h3>
            <p className="small muted" style={{ marginTop: 0 }}>Não aparecem para os clientes, mas continuam com receita, custo e preço — e podem ser usados em encomendas.</p>
            {hidden.length === 0 && <p className="small muted" style={{ margin: 0 }}>Tudo está no cardápio. Desligue a chave de um doce para tirá-lo.</p>}
            <AnimatePresence initial={false}>{[...hidden].sort(byName).map(editRow)}</AnimatePresence>
          </Card>
        </>
      ) : groups.length === 0 ? (
        <Card><Empty title="Nenhum doce no cardápio" text="Todos os doces estão fora do cardápio." action={<Btn icon={Pencil} onClick={() => setEditing(true)}>Editar cardápio</Btn>} /></Card>
      ) : (
        <>
          {categories.length === 0 && (
            <Card className="mb no-print" style={{ background: 'var(--honey-mist)' }}>
              <div className="row between wrap">
                <span className="small bold">💡 Separe o cardápio por categorias (brigadeiros, chocotones, sobremesas…).</span>
                <Btn size="sm" icon={Pencil} onClick={() => setEditing(true)}>Organizar</Btn>
              </div>
            </Card>
          )}
          {hidden.length > 0 && <p className="small muted no-print" style={{ textAlign: 'center' }}><Badge tone="gray">{hidden.length} doce(s) fora do cardápio</Badge></p>}
          <motion.div className="menu-sheet" initial={{ opacity: 0, y: 30, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
            <motion.img className="logo" src="./logo.jpg" alt={settings.businessName} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.2 }} />
            <p className="muted" style={{ textAlign: 'center', margin: 0, fontWeight: 700 }}>Feito à mão, com muito carinho 💛</p>
            {groups.map((g, gi) => (
              <motion.div key={g.c.id} className="menu-cat" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + gi * 0.1 }}>
                {(groups.length > 1 || g.c.id !== 'sem') && <h2><span>{g.c.emoji}</span>{g.c.name}</h2>}
                {g.items.map((r) => (
                  <div key={r.id} className="menu-item">
                    <span>{r.emoji} {r.name}</span>
                    <span className="dots" />
                    <span className="p">{brl(price(r))}</span>
                  </div>
                ))}
              </motion.div>
            ))}
            {settings.whatsapp && <p style={{ textAlign: 'center', marginTop: 30, fontWeight: 800 }}>📲 Encomendas: {settings.whatsapp}</p>}
          </motion.div>
        </>
      )}

      {newCatFor !== null && (
        <CategoryForm onClose={(cat) => {
          if (cat?.id && newCatFor) upsert('recipes', { id: newCatFor, categoryId: cat.id })
          setNewCatFor(null)
        }} />
      )}
    </>
  )
}
