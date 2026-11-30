import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, ArrowRight } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Modal, Field, PageHead, Empty, Badge } from '../components/ui'
import { uid, EMOJIS, CAT_COLORS, recipeCost, brl, pct } from '../utils'

export function CategoryForm({ initial, onClose }) {
  const { upsert, notify } = useStore()
  const [f, setF] = useState(initial || { id: uid(), name: '', emoji: '🍫', color: CAT_COLORS[0], description: '' })
  const save = () => {
    if (!f.name.trim()) return notify('Dê um nome à categoria')
    upsert('categories', { ...f, name: f.name.trim() })
    notify('Categoria salva!')
    onClose(f)
  }
  return (
    <Modal open onClose={() => onClose()} title={initial ? 'Editar categoria' : 'Nova categoria'} icon={f.emoji}
      footer={<><Btn variant="ghost" onClick={() => onClose()}>Cancelar</Btn><Btn onClick={save}>Salvar</Btn></>}>
      <motion.div layout className="row mb" style={{ gap: 16 }}>
        <motion.div key={f.emoji + f.color} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} className="emoji-tile" style={{ background: f.color, width: 72, height: 72, fontSize: 40 }}>{f.emoji}</motion.div>
        <div style={{ flex: 1 }}>
          <Field label="Nome da categoria"><input className="input" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex.: Brigadeiros gourmet" /></Field>
        </div>
      </motion.div>
      <Field label="Descrição"><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Opcional" /></Field>
      <div className="section-title">Ícone</div>
      <div className="emoji-grid">
        {EMOJIS.map((e) => <motion.button type="button" whileTap={{ scale: 0.8 }} whileHover={{ scale: 1.12 }} key={e} className={f.emoji === e ? 'sel' : ''} onClick={() => setF({ ...f, emoji: e })}>{e}</motion.button>)}
      </div>
      <div className="section-title">Cor</div>
      <div className="row wrap">
        {CAT_COLORS.map((c) => <motion.div whileTap={{ scale: 0.8 }} key={c} className={`color-dot ${f.color === c ? 'sel' : ''}`} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}
      </div>
    </Modal>
  )
}

export default function Categorias({ go }) {
  const { state, remove, batch, op, notify } = useStore()
  const { categories, recipes, ingredients, settings } = state
  const [editing, setEditing] = useState(null)

  const del = (c) => {
    const used = recipes.filter((r) => r.categoryId === c.id)
    const msg = used.length ? `Excluir "${c.name}"? ${used.length} doce(s) ficarão sem categoria.` : `Excluir "${c.name}"?`
    if (!confirm(msg)) return
    batch([...used.map((r) => op.upsert('recipes', { id: r.id, categoryId: '' })), op.remove('categories', c.id)])
    notify('Categoria excluída')
  }

  return (
    <>
      <PageHead title="Categorias de doces" emoji="🏷️" subtitle="Organize seu cardápio: brigadeiros, bolos, tortas, bombons...">
        <Btn icon={Plus} onClick={() => setEditing({})}>Nova categoria</Btn>
      </PageHead>
      {categories.length === 0 ? (
        <Card><Empty title="Nenhuma categoria ainda" text="Crie categorias para organizar seus doces." action={<Btn icon={Plus} onClick={() => setEditing({})}>Criar categoria</Btn>} /></Card>
      ) : (
        <motion.div layout className="grid g3">
          <AnimatePresence>
            {categories.map((c, i) => {
              const items = recipes.filter((r) => r.categoryId === c.id)
              const costs = items.map((r) => recipeCost(r, ingredients, settings, recipes))
              const avgMargin = costs.length ? costs.reduce((s, x) => s + x.realMargin, 0) / costs.length : 0
              const minP = costs.length ? Math.min(...costs.map((x) => x.price)) : 0
              const maxP = costs.length ? Math.max(...costs.map((x) => x.price)) : 0
              return (
                <Card key={c.id} i={i} hover layout exit={{ opacity: 0, scale: 0.9 }} style={{ position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', right: -30, top: -30, width: 130, height: 130, borderRadius: 999, background: c.color, opacity: 0.35 }} />
                  <div className="row" style={{ position: 'relative' }}>
                    <motion.div className="emoji-tile" style={{ background: c.color }} whileHover={{ rotate: [0, -12, 12, 0], transition: { duration: 0.5 } }}>{c.emoji}</motion.div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 style={{ margin: 0 }}>{c.name}</h3>
                      <div className="small muted">{c.description || `${items.length} doce${items.length === 1 ? '' : 's'}`}</div>
                    </div>
                  </div>
                  <div className="kv mt">
                    <div><small>Doces</small><b>{items.length}</b></div>
                    <div><small>Margem média</small><b>{items.length ? pct(avgMargin) : '—'}</b></div>
                    <div style={{ gridColumn: '1 / -1' }}><small>Faixa de preço</small><b>{items.length ? `${brl(minP)} – ${brl(maxP)}` : '—'}</b></div>
                  </div>
                  <div className="chips mt" style={{ gap: 6 }}>
                    {items.slice(0, 4).map((r) => <Badge key={r.id} tone="gray">{r.emoji} {r.name}</Badge>)}
                    {items.length > 4 && <Badge tone="gray">+{items.length - 4}</Badge>}
                  </div>
                  <div className="row between mt">
                    <Btn size="sm" variant="ghost" onClick={() => go('doces', { cat: c.id })}>Ver doces <ArrowRight size={14} /></Btn>
                    <div>
                      <IconBtn icon={Pencil} title="Editar" onClick={() => setEditing(c)} />
                      <IconBtn icon={Trash2} title="Excluir" danger onClick={() => del(c)} />
                    </div>
                  </div>
                </Card>
              )
            })}
          </AnimatePresence>
        </motion.div>
      )}
      {editing && <CategoryForm initial={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </>
  )
}
