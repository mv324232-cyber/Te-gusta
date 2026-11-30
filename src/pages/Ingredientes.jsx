import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, Search, ShoppingCart, Package, Egg, AlertTriangle, Coins } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Modal, Field, NumInput, Badge, ProgressBar, PageHead, Empty, Chips, Stat } from '../components/ui'
import { uid, brl, brlFine, fmtQty, baseOf, costPerBase, toBase, UNITS, today } from '../utils'

const blank = () => ({ id: uid(), name: '', type: 'ingrediente', packUnit: 'g', packQty: '', packPrice: '', stock: 0, minStock: 0, supplier: '' })

export function IngredientForm({ open, onClose, initial }) {
  const { upsert, notify } = useStore()
  const [f, setF] = useState(initial || blank())
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))
  const base = baseOf(f.packUnit)
  const unitCost = costPerBase(f)
  const save = () => {
    if (!f.name.trim()) return notify('Dê um nome ao ingrediente')
    if (!(Number(f.packQty) > 0)) return notify('Informe quanto vem na embalagem (ex.: 395 g)')
    if (!(Number(f.packPrice) > 0)) return notify('Informe o preço pago pela embalagem')
    upsert('ingredients', { ...f, name: f.name.trim() })
    notify('Ingrediente salvo!')
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title={initial?.name ? 'Editar ingrediente' : 'Novo ingrediente'} icon={f.type === 'embalagem' ? '📦' : '🥚'}
      footer={<><Btn variant="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={save}>Salvar</Btn></>}>
      <div className="form-grid">
        <Field label="Nome" style={{ gridColumn: '1 / -1' }}>
          <input className="input" autoFocus value={f.name} onChange={set('name')} placeholder="Ex.: Leite condensado" />
        </Field>
        <Field label="Tipo">
          <select className="input" value={f.type} onChange={set('type')}>
            <option value="ingrediente">Ingrediente</option>
            <option value="embalagem">Embalagem / descartável</option>
          </select>
        </Field>
        <Field label="Fornecedor"><input className="input" value={f.supplier} onChange={set('supplier')} placeholder="Opcional" /></Field>
      </div>
      <div className="section-title"><Coins size={15} /> Como você compra</div>
      <div className="form-grid">
        <Field label="Qtd. na embalagem" hint="obrigatório"><NumInput value={f.packQty} onChange={set('packQty')} placeholder="Ex.: 395" /></Field>
        <Field label="Unidade">
          <select className="input" value={f.packUnit} onChange={set('packUnit')}>
            {Object.entries(UNITS).map(([k, u]) => <option key={k} value={k}>{u.label}</option>)}
          </select>
        </Field>
        <Field label="Preço pago (R$)" hint="obrigatório"><NumInput value={f.packPrice} onChange={set('packPrice')} placeholder="Ex.: 7,49" /></Field>
      </div>
      <motion.div key={unitCost} initial={{ scale: 0.96, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="card" style={{ marginTop: 14, background: 'var(--honey-mist)', boxShadow: 'none', padding: 12 }}>
        {!(unitCost > 0) ? <span className="red bold">⚠️ Preencha a quantidade da embalagem e o preço para calcular o custo.</span> : <>
        💡 Custo por <b>{base === 'un' ? 'unidade' : `1 ${base}`}</b>: <b>{brlFine(unitCost)}</b>
        {base !== 'un' && <> · por {base === 'g' ? 'kg' : 'litro'}: <b>{brl(unitCost * 1000)}</b></>}</>}
      </motion.div>
      <div className="section-title"><Package size={15} /> Estoque</div>
      <div className="form-grid">
        <Field label="Estoque atual" hint={base}><NumInput value={f.stock} onChange={set('stock')} /></Field>
        <Field label="Estoque mínimo" hint={base}><NumInput value={f.minStock} onChange={set('minStock')} /></Field>
      </div>
      <p className="small muted">O estoque é controlado em <b>{base}</b>. Ex.: 2 latas de 395 g = 790 g.</p>
    </Modal>
  )
}

export function PurchaseModal({ ing, onClose, suggestedPacks = 1 }) {
  const { batch, op, notify } = useStore()
  const [packs, setPacks] = useState(suggestedPacks)
  const [total, setTotal] = useState(+(suggestedPacks * (Number(ing.packPrice) || 0)).toFixed(2))
  const [date, setDate] = useState(today())
  const [registerExpense, setRegisterExpense] = useState(true)
  const base = baseOf(ing.packUnit)
  const added = toBase(ing.packQty, ing.packUnit) * (Number(packs) || 0)
  const save = () => {
    if (!(packs > 0)) return notify('Informe a quantidade comprada')
    const ops = [op.upsert('ingredients', { id: ing.id, stock: (Number(ing.stock) || 0) + added, packPrice: total > 0 ? +(total / packs).toFixed(2) : ing.packPrice })]
    if (registerExpense && total > 0) {
      ops.push(op.upsert('transactions', { id: uid(), type: 'out', amount: Number(total), date, category: ing.type === 'embalagem' ? 'Embalagens' : 'Ingredientes', description: `Compra: ${packs}x ${ing.name}` }))
    }
    batch(ops)
    notify(`Estoque de ${ing.name} atualizado!`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Registrar compra`} icon="🛒" width={480}
      footer={<><Btn variant="ghost" onClick={onClose}>Cancelar</Btn><Btn variant="green" onClick={save}>Confirmar compra</Btn></>}>
      <p style={{ marginTop: 0 }}><b>{ing.name}</b> — embalagem de {ing.packQty} {UNITS[ing.packUnit]?.label}</p>
      <div className="form-grid">
        <Field label="Embalagens compradas"><NumInput value={packs} onChange={(v) => { setPacks(v); setTotal(+((Number(v) || 0) * (Number(ing.packPrice) || 0)).toFixed(2)) }} /></Field>
        <Field label="Valor total pago (R$)"><NumInput value={total} onChange={setTotal} /></Field>
        <Field label="Data"><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <div className="card mt" style={{ background: 'var(--green-pale)', boxShadow: 'none', padding: 12, borderColor: 'transparent' }}>
        Entra no estoque: <b>+{fmtQty(added, base)}</b> → novo estoque <b>{fmtQty((Number(ing.stock) || 0) + added, base)}</b>
        {packs > 0 && total > 0 && <> · novo preço da embalagem: <b>{brl(total / packs)}</b></>}
      </div>
      <label className="toggle mt"><input type="checkbox" checked={registerExpense} onChange={(e) => setRegisterExpense(e.target.checked)} /> Lançar como despesa no financeiro</label>
    </Modal>
  )
}

export default function Ingredientes() {
  const { state, remove, notify } = useStore()
  const { ingredients, recipes } = state
  const [q, setQ] = useState('')
  const [type, setType] = useState('todos')
  const [editing, setEditing] = useState(null)
  const [buying, setBuying] = useState(null)

  const list = useMemo(() => ingredients
    .filter((i) => type === 'todos' || (type === 'baixo' ? Number(i.stock) <= Number(i.minStock) : i.type === type))
    .filter((i) => i.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name)), [ingredients, q, type])

  const stockValue = ingredients.reduce((s, i) => s + costPerBase(i) * (Number(i.stock) || 0), 0)
  const low = ingredients.filter((i) => Number(i.stock) <= Number(i.minStock)).length
  const incomplete = ingredients.filter((i) => !(costPerBase(i) > 0))

  const del = (ing) => {
    const used = recipes.filter((r) => r.items?.some((it) => it.ingredientId === ing.id))
    if (used.length) return notify(`Usado em: ${used.map((r) => r.name).join(', ')}. Remova das receitas antes.`)
    if (confirm(`Excluir "${ing.name}"?`)) { remove('ingredients', ing.id); notify('Ingrediente excluído') }
  }

  return (
    <>
      <PageHead title="Ingredientes & Estoque" emoji="🥚" subtitle="Cadastre o preço de cada ingrediente e embalagem — o custo das receitas é calculado sozinho.">
        <Btn icon={Plus} onClick={() => setEditing({})}>Novo ingrediente</Btn>
      </PageHead>

      <div className="grid g4 mb">
        <Stat i={0} icon={Egg} label="Itens cadastrados" value={ingredients.length} format={(v) => Math.round(v)} sub={`${ingredients.filter((i) => i.type === 'embalagem').length} embalagens`} />
        <Stat i={1} icon={Coins} tone="green" label="Valor em estoque" value={stockValue} format={brl} sub="pelo último preço pago" />
        <Stat i={2} icon={AlertTriangle} tone="red" label="Estoque baixo" value={low} format={(v) => Math.round(v)} sub="abaixo do mínimo" />
      </div>

      {incomplete.length > 0 && (
        <Card i={1} className="mb" style={{ borderColor: 'var(--red)', background: 'var(--red-pale)' }}>
          <b className="red">⚠️ {incomplete.length} ingrediente(s) sem quantidade ou preço — o custo das receitas que usam eles fica errado (R$ 0,00):</b>
          <div className="chips mt">{incomplete.map((i) => <Btn key={i.id} size="sm" variant="ghost" onClick={() => setEditing(i)}>{i.name}</Btn>)}</div>
        </Card>
      )}
      <Card i={1}>
        <div className="row between wrap mb">
          <div className="chips-wrap" style={{ minWidth: 0, maxWidth: '100%' }}><Chips scroll id="ing-type" value={type} onChange={setType} options={[
            { value: 'todos', label: 'Todos' }, { value: 'ingrediente', label: '🥚 Ingredientes' }, { value: 'embalagem', label: '📦 Embalagens' }, { value: 'baixo', label: `⚠️ Estoque baixo (${low})` },
          ]} /></div>
          <div className="search"><Search size={17} /><input className="input" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {list.length === 0 ? (
          <Empty title="Nada por aqui" text="Cadastre seus ingredientes com o preço que você paga." action={<Btn icon={Plus} onClick={() => setEditing({})}>Cadastrar</Btn>} />
        ) : (
          <div className="table-wrap">
            <table className="rtable">
              <thead><tr><th>Ingrediente</th><th>Embalagem</th><th>Custo unitário</th><th style={{ minWidth: 180 }}>Estoque</th><th></th></tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {list.map((ing, i) => {
                    const base = baseOf(ing.packUnit)
                    const isLow = Number(ing.stock) <= Number(ing.minStock)
                    return (
                      <motion.tr key={ing.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i * 0.025, 0.4) } }} exit={{ opacity: 0, x: -30 }}>
                        <td className="full">
                          <div className="bold">{ing.type === 'embalagem' ? '📦' : '🥚'} {ing.name}</div>
                          {ing.supplier && <div className="tiny muted">{ing.supplier}</div>}
                        </td>
                        <td className="small" data-label="Embalagem">{costPerBase(ing) > 0 ? <>{ing.packQty} {UNITS[ing.packUnit]?.label} por <b>{brl(ing.packPrice)}</b></> : <button className="btn sm danger" onClick={() => setEditing(ing)}>⚠️ Falta {!(Number(ing.packQty) > 0) ? 'a quantidade' : 'o preço'} — corrigir</button>}</td>
                        <td className="small" data-label="Custo unitário"><b>{brlFine(costPerBase(ing))}</b> / {base}{base !== 'un' && <div className="tiny muted">{brl(costPerBase(ing) * 1000)} / {base === 'g' ? 'kg' : 'L'}</div>}</td>
                        <td className="full" data-label="Estoque">
                          <div className="row between small" style={{ marginBottom: 5 }}>
                            <b>{fmtQty(ing.stock, base)}</b>
                            {isLow ? <Badge tone="red">Repor</Badge> : <span className="tiny muted">mín. {fmtQty(ing.minStock, base)}</span>}
                          </div>
                          <ProgressBar value={Number(ing.stock)} max={Math.max(Number(ing.minStock) * 3, Number(ing.stock), 1)} tone={isLow ? 'low' : 'ok'} />
                        </td>
                        <td className="right acts" style={{ whiteSpace: 'nowrap' }}>
                          <IconBtn icon={ShoppingCart} title="Registrar compra" onClick={() => setBuying(ing)} />
                          <IconBtn icon={Pencil} title="Editar" onClick={() => setEditing(ing)} />
                          <IconBtn icon={Trash2} title="Excluir" danger onClick={() => del(ing)} />
                        </td>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && <IngredientForm open onClose={() => setEditing(null)} initial={editing.id ? editing : null} />}
      {buying && <PurchaseModal ing={buying} onClose={() => setBuying(null)} />}
    </>
  )
}
