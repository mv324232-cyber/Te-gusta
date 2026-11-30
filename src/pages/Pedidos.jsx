import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, MessageCircle, ChevronRight, Calendar, Search } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Modal, Field, NumInput, Badge, PageHead, Empty, Tabs } from '../components/ui'
import { uid, brl, today, relDay, fmtDate, orderTotals, recipeNeeds, ORDER_STATUS, STATUS_FLOW, waLink } from '../utils'

/** Ao entregar: baixa ingredientes do estoque e lança a receita no financeiro */
export function finalizeOps(order, state, op) {
  const { recipes, ingredients, settings, clients } = state
  const needs = {}
  for (const it of order.items) {
    const r = recipes.find((x) => x.id === it.recipeId)
    if (!r) continue
    for (const [id, q] of Object.entries(recipeNeeds(r, it.qty, recipes, ingredients))) needs[id] = (needs[id] || 0) + q
  }
  const ops = Object.entries(needs).map(([id, q]) => {
    const ing = ingredients.find((i) => i.id === id)
    return ing && op.upsert('ingredients', { id, stock: Math.max(0, +((Number(ing.stock) || 0) - q).toFixed(2)) })
  }).filter(Boolean)
  const t = orderTotals(order, recipes, ingredients, settings)
  const client = clients.find((c) => c.id === order.clientId)
  ops.push(op.upsert('transactions', { id: uid(), type: 'in', amount: +t.total.toFixed(2), date: today(), category: 'Encomendas', description: `Encomenda — ${client?.name || order.clientName || 'cliente avulso'}`, orderId: order.id }))
  ops.push(op.upsert('orders', { id: order.id, status: 'entregue', finalized: true, paid: true }))
  return ops
}

function OrderForm({ initial, onClose }) {
  const { state, upsert, batch, op, notify } = useStore()
  const { recipes, clients, ingredients, settings, categories } = state
  const [o, setO] = useState(() => initial || {
    id: uid(), clientId: '', clientName: '', date: today(), time: '', status: 'orcamento', items: [],
    deliveryFee: 0, discount: 0, deposit: 0, paid: false, notes: '', finalized: false, createdAt: today(),
  })
  const set = (k) => (v) => setO((s) => ({ ...s, [k]: v?.target ? (v.target.type === 'checkbox' ? v.target.checked : v.target.value) : v }))
  const t = orderTotals(o, recipes, ingredients, settings)
  const priceOf = (id) => {
    const r = recipes.find((x) => x.id === id)
    return r ? Number(r.price) || 0 : 0
  }
  const addItem = () => {
    if (!recipes.length) return notify('Cadastre doces primeiro')
    const r = recipes.find((x) => !x.isBase)
    if (!r) return notify('Cadastre doces para vender primeiro')
    setO((s) => ({ ...s, items: [...s.items, { id: uid(), recipeId: r.id, qty: r.yield || 1, unitPrice: priceOf(r.id) }] }))
  }
  const setItem = (id, patch) => setO((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))

  const save = () => {
    if (!o.clientId && !o.clientName.trim()) return notify('Escolha ou digite o cliente')
    if (!o.items.length) return notify('Adicione pelo menos um doce')
    const ops = []
    let order = { ...o }
    if (!o.clientId && o.clientName.trim()) {
      const nc = { id: uid(), name: o.clientName.trim(), phone: '', birthday: '', address: '', notes: '' }
      ops.push(op.upsert('clients', nc))
      order = { ...order, clientId: nc.id }
    }
    ops.push(op.upsert('orders', order))
    if (order.status === 'entregue' && !order.finalized) ops.push(...finalizeOps(order, state, op))
    batch(ops)
    notify('Encomenda salva!')
    onClose()
  }

  return (
    <Modal open onClose={onClose} width={820} title={initial ? 'Editar encomenda' : 'Nova encomenda'} icon="📋"
      footer={<><Btn variant="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={save}>Salvar encomenda</Btn></>}>
      <div className="form-grid">
        <Field label="Cliente" style={{ gridColumn: 'span 2' }}>
          <select className="input" value={o.clientId} onChange={set('clientId')}>
            <option value="">— Novo cliente / avulso —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        {!o.clientId && <Field label="Nome do novo cliente" style={{ gridColumn: 'span 2' }}><input className="input" value={o.clientName} onChange={set('clientName')} placeholder="Será cadastrado automaticamente" /></Field>}
        <Field label="Data de entrega"><input type="date" className="input" value={o.date} onChange={set('date')} /></Field>
        <Field label="Horário"><input type="time" className="input" value={o.time} onChange={set('time')} /></Field>
        <Field label="Status">
          <select className="input" value={o.status} onChange={set('status')}>
            {Object.entries(ORDER_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </Field>
      </div>

      <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>🍬 Doces da encomenda</span><Btn size="sm" icon={Plus} onClick={addItem}>Adicionar doce</Btn>
      </div>
      <div className="lines">
        <AnimatePresence initial={false}>
          {o.items.map((it) => (
            <motion.div key={it.id} layout className="line order-line" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
              <select className="input" value={it.recipeId} onChange={(e) => setItem(it.id, { recipeId: e.target.value, unitPrice: priceOf(e.target.value) })}>
                {categories.map((c) => (
                  <optgroup key={c.id} label={`${c.emoji} ${c.name}`}>
                    {recipes.filter((r) => !r.isBase && r.categoryId === c.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </optgroup>
                ))}
                {recipes.filter((r) => !r.isBase && !categories.some((c) => c.id === r.categoryId)).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <NumInput value={it.qty} onChange={(v) => setItem(it.id, { qty: v })} placeholder="Qtd." />
              <NumInput value={it.unitPrice} onChange={(v) => setItem(it.id, { unitPrice: v })} placeholder="R$/un" title="Preço unitário" />
              <div className="cost">{brl((Number(it.qty) || 0) * (Number(it.unitPrice) || 0))}</div>
              <IconBtn icon={Trash2} danger title="Remover" onClick={() => setO((s) => ({ ...s, items: s.items.filter((x) => x.id !== it.id) }))} />
            </motion.div>
          ))}
        </AnimatePresence>
        {!o.items.length && <p className="small muted">Nenhum doce adicionado.</p>}
      </div>

      <div className="form-grid mt">
        <Field label="Taxa de entrega (R$)"><NumInput value={o.deliveryFee} onChange={set('deliveryFee')} /></Field>
        <Field label="Desconto (R$)"><NumInput value={o.discount} onChange={set('discount')} /></Field>
        <Field label="Sinal recebido (R$)"><NumInput value={o.deposit} onChange={set('deposit')} /></Field>
      </div>
      <label className="toggle mt"><input type="checkbox" checked={o.paid} onChange={set('paid')} /> Pagamento total recebido</label>
      <Field label="Observações" style={{ marginTop: 12 }}><textarea className="input" rows={2} value={o.notes} onChange={set('notes')} placeholder="Tema da festa, sabores, endereço..." /></Field>

      <div className="kv mt" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))' }}>
        <div><small>Subtotal</small><b>{brl(t.subtotal)}</b></div>
        <div style={{ background: 'var(--honey-pale)' }}><small>Total</small><b>{brl(t.total)}</b></div>
        <div><small>Custo estimado</small><b>{brl(t.cost)}</b></div>
        <div><small>Lucro estimado</small><b className={t.profit >= 0 ? 'green' : 'red'}>{brl(t.profit)}</b></div>
        <div><small>A receber</small><b className={t.due > 0 ? 'red' : 'green'}>{brl(t.due)}</b></div>
      </div>
      {o.status === 'entregue' && !o.finalized && <p className="small" style={{ color: 'var(--green)' }}>✅ Ao salvar como <b>Entregue</b>, os ingredientes serão baixados do estoque e o valor lançado no financeiro.</p>}
    </Modal>
  )
}

export function orderMessage(o, state) {
  const { recipes, clients, ingredients, settings } = state
  const c = clients.find((x) => x.id === o.clientId)
  const t = orderTotals(o, recipes, ingredients, settings)
  const lines = o.items.map((it) => {
    const r = recipes.find((x) => x.id === it.recipeId)
    return `• ${it.qty}x ${r?.name || 'Doce'} — ${brl(it.qty * it.unitPrice)}`
  })
  return [
    `Olá${c ? `, ${c.name.split(' ')[0]}` : ''}! 🐝`,
    `Segue o resumo da sua encomenda na *${settings.businessName}*:`,
    '',
    ...lines,
    ...(Number(o.deliveryFee) ? [`• Entrega — ${brl(o.deliveryFee)}`] : []),
    ...(Number(o.discount) ? [`• Desconto — -${brl(o.discount)}`] : []),
    '',
    `*Total: ${brl(t.total)}*`,
    ...(t.paid > 0 && t.due > 0 ? [`Sinal recebido: ${brl(t.paid)} · Restante: ${brl(t.due)}`] : []),
    `📅 Entrega: ${fmtDate(o.date)}${o.time ? ` às ${o.time}` : ''}`,
    '',
    'Qualquer dúvida é só chamar! 🍯',
  ].join('\n')
}

export default function Pedidos() {
  const { state, remove, batch, op, upsert, notify } = useStore()
  const { orders, clients, recipes, ingredients, settings } = state
  const [tab, setTab] = useState('abertas')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)

  const filtered = useMemo(() => orders
    .filter((o) => (tab === 'abertas' ? !['entregue', 'cancelado'].includes(o.status) : tab === 'todas' ? true : o.status === tab))
    .filter((o) => {
      const c = clients.find((x) => x.id === o.clientId)
      return (c?.name || o.clientName || '').toLowerCase().includes(q.toLowerCase())
    })
    .sort((a, b) => (tab === 'entregue' || tab === 'todas' ? (b.date).localeCompare(a.date) : (a.date + a.time).localeCompare(b.date + b.time))), [orders, tab, q, clients])

  const groups = filtered.reduce((acc, o) => { (acc[o.date] = acc[o.date] || []).push(o); return acc }, {})

  const advance = (o) => {
    const idx = STATUS_FLOW.indexOf(o.status)
    const next = STATUS_FLOW[idx + 1]
    if (!next) return
    if (next === 'entregue') {
      if (!o.finalized) {
        batch(finalizeOps(o, state, op))
        notify('Entregue! Estoque baixado e valor lançado no financeiro 🎉')
        return
      }
    }
    upsert('orders', { id: o.id, status: next })
    notify(`Status: ${ORDER_STATUS[next].label}`)
  }
  const del = (o) => { if (confirm('Excluir esta encomenda?')) { remove('orders', o.id); notify('Encomenda excluída') } }

  const count = (k) => orders.filter((o) => (k === 'abertas' ? !['entregue', 'cancelado'].includes(o.status) : o.status === k)).length

  return (
    <>
      <PageHead title="Encomendas" emoji="📋" subtitle="Orçamentos, produção e entregas — ao entregar, o estoque e o financeiro são atualizados.">
        <div className="search"><Search size={17} /><input className="input" placeholder="Buscar cliente..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Btn icon={Plus} onClick={() => setEditing({})}>Nova encomenda</Btn>
      </PageHead>
      <div className="mb">
        <Tabs id="otab" value={tab} onChange={setTab} options={[
          { value: 'abertas', label: 'Em aberto', count: count('abertas') },
          ...['orcamento', 'confirmado', 'producao', 'pronto', 'entregue', 'cancelado'].map((k) => ({ value: k, label: ORDER_STATUS[k].label, count: count(k) })),
          { value: 'todas', label: 'Todas' },
        ]} />
      </div>

      {filtered.length === 0 ? (
        <Card><Empty title="Nenhuma encomenda aqui" text="Que tal registrar um novo orçamento?" action={<Btn icon={Plus} onClick={() => setEditing({})}>Nova encomenda</Btn>} /></Card>
      ) : Object.entries(groups).map(([date, list], gi) => (
        <motion.div key={date} className="mb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: gi * 0.05 }}>
          <div className="section-title" style={{ marginTop: 6 }}><Calendar size={15} /> <span style={{ textTransform: 'capitalize' }}>{relDay(date)}</span> <span className="tiny">· {fmtDate(date)}</span></div>
          <motion.div layout className="grid g3">
            <AnimatePresence mode="popLayout">
              {list.map((o, i) => {
                const c = clients.find((x) => x.id === o.clientId)
                const t = orderTotals(o, recipes, ingredients, settings)
                const st = ORDER_STATUS[o.status]
                const next = STATUS_FLOW[STATUS_FLOW.indexOf(o.status) + 1]
                const late = o.date < today() && !['entregue', 'cancelado'].includes(o.status)
                return (
                  <Card key={o.id} i={i} hover layout exit={{ opacity: 0, scale: 0.9 }} className="order-card" style={{ borderTop: `5px solid ${st.color}` }}>
                    <div className="row between">
                      <div className="row" style={{ gap: 10, minWidth: 0 }}>
                        <div className="avatar" style={{ background: st.color + '30', color: st.color }}>{(c?.name || o.clientName || '?')[0]}</div>
                        <div style={{ minWidth: 0 }}>
                          <div className="bold">{c?.name || o.clientName || 'Cliente avulso'}</div>
                          <div className="small muted">{o.time ? `às ${o.time}` : 'sem horário'}{late && <span className="red bold"> · atrasada</span>}</div>
                        </div>
                      </div>
                      <motion.div key={o.status} initial={{ scale: 0.5 }} animate={{ scale: 1 }}><Badge tone={st.tone}>{st.label}</Badge></motion.div>
                    </div>
                    <div className="order-items">
                      {o.items.map((it) => {
                        const r = recipes.find((x) => x.id === it.recipeId)
                        return <div key={it.id}>{r?.emoji} {it.qty}x {r?.name || 'Doce removido'}</div>
                      })}
                    </div>
                    {o.notes && <div className="small" style={{ background: 'var(--honey-mist)', padding: '6px 10px', borderRadius: 10 }}>💬 {o.notes}</div>}
                    <div className="row between">
                      <div>
                        <div style={{ fontFamily: 'var(--font-title)', fontSize: 22, fontWeight: 600 }}>{brl(t.total)}</div>
                        <div className="tiny muted">lucro est. {brl(t.profit)}</div>
                      </div>
                      {t.due > 0 ? <Badge tone="red">Falta {brl(t.due)}</Badge> : <Badge tone="green">Pago ✓</Badge>}
                    </div>
                    <div className="row between" style={{ borderTop: '1.5px dashed var(--line)', paddingTop: 10 }}>
                      <div>
                        <IconBtn icon={MessageCircle} title="Enviar resumo no WhatsApp" onClick={() => window.open(waLink(c?.phone, orderMessage(o, state)), '_blank')} />
                        <IconBtn icon={Pencil} title="Editar" onClick={() => setEditing(o)} />
                        <IconBtn icon={Trash2} danger title="Excluir" onClick={() => del(o)} />
                      </div>
                      {next && o.status !== 'cancelado' && (
                        <Btn size="sm" variant={next === 'entregue' ? 'green' : ''} onClick={() => advance(o)}>
                          {ORDER_STATUS[next].label} <ChevronRight size={14} />
                        </Btn>
                      )}
                    </div>
                  </Card>
                )
              })}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      ))}
      {editing && <OrderForm initial={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </>
  )
}
