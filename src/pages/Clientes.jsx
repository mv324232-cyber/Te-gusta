import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, Search, MessageCircle, Gift, Phone } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Modal, Field, Badge, PageHead, Empty } from '../components/ui'
import { uid, brl, initials, waLink, orderTotals, today, fmtDate } from '../utils'

function ClientForm({ initial, onClose }) {
  const { upsert, notify } = useStore()
  const [f, setF] = useState(initial || { id: uid(), name: '', phone: '', birthday: '', address: '', notes: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = () => {
    if (!f.name.trim()) return notify('Informe o nome')
    upsert('clients', { ...f, name: f.name.trim() })
    notify('Cliente salvo!')
    onClose()
  }
  return (
    <Modal open onClose={onClose} width={520} title={initial ? 'Editar cliente' : 'Novo cliente'} icon="👤"
      footer={<><Btn variant="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={save}>Salvar</Btn></>}>
      <div className="form-grid">
        <Field label="Nome" style={{ gridColumn: '1 / -1' }}><input className="input" autoFocus value={f.name} onChange={set('name')} /></Field>
        <Field label="WhatsApp"><input className="input" value={f.phone} onChange={set('phone')} placeholder="(11) 99999-9999" /></Field>
        <Field label="Aniversário"><input type="date" className="input" value={f.birthday} onChange={set('birthday')} /></Field>
        <Field label="Endereço" style={{ gridColumn: '1 / -1' }}><input className="input" value={f.address} onChange={set('address')} /></Field>
        <Field label="Observações" style={{ gridColumn: '1 / -1' }}><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} placeholder="Preferências, alergias..." /></Field>
      </div>
    </Modal>
  )
}

export default function Clientes() {
  const { state, remove, notify } = useStore()
  const { clients, orders, recipes, ingredients, settings } = state
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const month = today().slice(5, 7)

  const list = clients
    .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || (c.phone || '').includes(q))
    .map((c) => {
      const os = orders.filter((o) => o.clientId === c.id && o.status !== 'cancelado')
      const spent = os.filter((o) => o.status === 'entregue').reduce((s, o) => s + orderTotals(o, recipes, ingredients, settings).total, 0)
      const last = os.map((o) => o.date).sort().pop()
      return { c, count: os.length, spent, last }
    })
    .sort((a, b) => b.spent - a.spent || a.c.name.localeCompare(b.c.name))

  const del = (c) => {
    if (orders.some((o) => o.clientId === c.id)) return notify('Cliente possui encomendas — exclua-as antes.')
    if (confirm(`Excluir ${c.name}?`)) { remove('clients', c.id); notify('Cliente excluído') }
  }

  return (
    <>
      <PageHead title="Clientes" emoji="💛" subtitle="Histórico de encomendas, aniversários e contato rápido pelo WhatsApp.">
        <div className="search"><Search size={17} /><input className="input" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Btn icon={Plus} onClick={() => setEditing({})}>Novo cliente</Btn>
      </PageHead>
      {list.length === 0 ? <Card><Empty title="Nenhum cliente" text="Cadastre seus clientes ou eles serão criados ao registrar encomendas." /></Card> : (
        <motion.div layout className="grid g3">
          <AnimatePresence>
            {list.map(({ c, count, spent, last }, i) => {
              const bday = c.birthday && c.birthday.slice(5, 7) === month
              return (
                <Card key={c.id} i={i} hover layout exit={{ opacity: 0, scale: 0.9 }}>
                  <div className="row">
                    <motion.div className="avatar" style={{ width: 50, height: 50, fontSize: 19 }} whileHover={{ rotate: 360, transition: { duration: 0.6 } }}>{initials(c.name)}</motion.div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 style={{ margin: 0, fontSize: 17 }}>{c.name}</h3>
                      <div className="small muted"><Phone size={12} style={{ verticalAlign: -1 }} /> {c.phone || 'sem telefone'}</div>
                    </div>
                    {bday && <motion.div animate={{ rotate: [0, -12, 12, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}><Badge tone="purple"><Gift size={12} /> {c.birthday.slice(8, 10)}/{month}</Badge></motion.div>}
                  </div>
                  <div className="kv mt">
                    <div><small>Encomendas</small><b>{count}</b></div>
                    <div><small>Total gasto</small><b>{brl(spent)}</b></div>
                  </div>
                  {c.notes && <p className="small muted" style={{ marginBottom: 0 }}>💬 {c.notes}</p>}
                  <div className="row between mt">
                    <span className="tiny muted">{last ? `Última: ${fmtDate(last)}` : 'Sem encomendas'}</span>
                    <div>
                      {c.phone && <IconBtn icon={MessageCircle} title="WhatsApp" onClick={() => window.open(waLink(c.phone, bday ? `Feliz aniversário, ${c.name.split(' ')[0]}! 🎂🐝 Que tal comemorar com um docinho da ${settings.businessName}?` : `Olá, ${c.name.split(' ')[0]}! 🐝`), '_blank')} />}
                      <IconBtn icon={Pencil} title="Editar" onClick={() => setEditing(c)} />
                      <IconBtn icon={Trash2} danger title="Excluir" onClick={() => del(c)} />
                    </div>
                  </div>
                </Card>
              )
            })}
          </AnimatePresence>
        </motion.div>
      )}
      {editing && <ClientForm initial={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </>
  )
}
