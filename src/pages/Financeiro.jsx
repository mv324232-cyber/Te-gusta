import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, PiggyBank, Percent, Download } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Modal, Field, NumInput, Badge, PageHead, Empty, Stat, Tabs, ProgressBar } from '../components/ui'
import { uid, brl, pct, today, monthKey, monthLabel, shiftMonth, fmtDate, EXPENSE_CATS, INCOME_CATS, download } from '../utils'

function TxForm({ initial, onClose }) {
  const { upsert, notify } = useStore()
  const [f, setF] = useState(initial?.id ? initial : { id: uid(), type: initial?.type || 'out', amount: '', date: today(), category: initial?.type === 'in' ? INCOME_CATS[0] : EXPENSE_CATS[0], description: '' })
  const cats = f.type === 'in' ? INCOME_CATS : EXPENSE_CATS
  const save = () => {
    if (!(Number(f.amount) > 0)) return notify('Informe o valor')
    upsert('transactions', { ...f, amount: Number(f.amount) })
    notify('Lançamento salvo!')
    onClose()
  }
  return (
    <Modal open onClose={onClose} width={500} title={initial?.id ? 'Editar lançamento' : 'Novo lançamento'} icon={f.type === 'in' ? '💰' : '💸'}
      footer={<><Btn variant="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={save}>Salvar</Btn></>}>
      <div className="mb">
        <Tabs id="txtype" value={f.type} onChange={(type) => setF({ ...f, type, category: (type === 'in' ? INCOME_CATS : EXPENSE_CATS)[0] })} options={[{ value: 'in', label: '💰 Entrada' }, { value: 'out', label: '💸 Saída' }]} />
      </div>
      <div className="form-grid">
        <Field label="Valor (R$)"><NumInput autoFocus value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
        <Field label="Data"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Categoria" style={{ gridColumn: '1 / -1' }}>
          <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Descrição" style={{ gridColumn: '1 / -1' }}><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ex.: Conta de luz de março" /></Field>
      </div>
    </Modal>
  )
}

export default function Financeiro() {
  const { state, remove, notify } = useStore()
  const { transactions } = state
  const [month, setMonth] = useState(monthKey(today()))
  const [type, setType] = useState('all')
  const [editing, setEditing] = useState(null)

  const inMonth = useMemo(() => transactions.filter((t) => monthKey(t.date) === month).sort((a, b) => b.date.localeCompare(a.date)), [transactions, month])
  const income = inMonth.filter((t) => t.type === 'in').reduce((s, t) => s + Number(t.amount), 0)
  const expense = inMonth.filter((t) => t.type === 'out').reduce((s, t) => s + Number(t.amount), 0)
  const balance = income - expense
  const prev = transactions.filter((t) => monthKey(t.date) === shiftMonth(month, -1))
  const prevIncome = prev.filter((t) => t.type === 'in').reduce((s, t) => s + Number(t.amount), 0)
  const growth = prevIncome > 0 ? ((income - prevIncome) / prevIncome) * 100 : null

  const byCat = (tp) => {
    const m = {}
    inMonth.filter((t) => t.type === tp).forEach((t) => { m[t.category] = (m[t.category] || 0) + Number(t.amount) })
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }
  const outCats = byCat('out')
  const inCats = byCat('in')
  const list = inMonth.filter((t) => type === 'all' || t.type === type)

  // fluxo de caixa acumulado no mês
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()
  let acc = 0
  const flow = Array.from({ length: days }, (_, i) => {
    const d = `${month}-${String(i + 1).padStart(2, '0')}`
    inMonth.filter((t) => t.date === d).forEach((t) => { acc += t.type === 'in' ? Number(t.amount) : -Number(t.amount) })
    return acc
  })
  const fMax = Math.max(1, ...flow.map(Math.abs))
  const W = 600, H = 120
  const pts = flow.map((v, i) => `${(i / Math.max(1, days - 1)) * W},${H / 2 - (v / fMax) * (H / 2 - 8)}`).join(' ')

  const exportCsv = () => {
    const rows = [['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor'], ...inMonth.map((t) => [fmtDate(t.date), t.type === 'in' ? 'Entrada' : 'Saída', t.category, t.description, String(t.amount).replace('.', ',')])]
    download(`financeiro-${month}.csv`, '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv')
  }

  return (
    <>
      <PageHead title="Financeiro" emoji="💰" subtitle="Entradas, saídas e o lucro real da sua confeitaria.">
        <Btn variant="ghost" icon={Download} onClick={exportCsv}>CSV</Btn>
        <Btn variant="ghost" icon={TrendingDown} onClick={() => setEditing({ type: 'out' })}>Nova saída</Btn>
        <Btn icon={Plus} onClick={() => setEditing({ type: 'in' })}>Nova entrada</Btn>
      </PageHead>

      <div className="row mb" style={{ gap: 6 }}>
        <IconBtn icon={ChevronLeft} title="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))} />
        <AnimatePresence mode="wait">
          <motion.h2 key={month} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} style={{ textTransform: 'capitalize', minWidth: 200, textAlign: 'center' }}>{monthLabel(month)}</motion.h2>
        </AnimatePresence>
        <IconBtn icon={ChevronRight} title="Próximo mês" onClick={() => setMonth(shiftMonth(month, 1))} />
        {month !== monthKey(today()) && <Btn size="sm" variant="ghost" onClick={() => setMonth(monthKey(today()))}>Hoje</Btn>}
      </div>

      <div className="grid g4">
        <Stat i={0} icon={TrendingUp} tone="green" label="Entradas" value={income} format={brl} sub={growth == null ? '—' : `${growth >= 0 ? '▲' : '▼'} ${pct(Math.abs(growth))} vs mês anterior`} />
        <Stat i={1} icon={TrendingDown} tone="red" label="Saídas" value={expense} format={brl} />
        <Stat i={2} icon={PiggyBank} label="Saldo / lucro" value={balance} format={brl} />
        <Stat i={3} icon={Percent} tone="blue" label="Margem líquida" value={income > 0 ? (balance / income) * 100 : 0} format={(v) => pct(v)} />
      </div>

      <div className="grid g2 mt">
        <Card i={4}>
          <h3>📈 Fluxo de caixa do mês</h3>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="140" preserveAspectRatio="none">
            <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--line)" strokeDasharray="5 5" strokeWidth="2" />
            <motion.polyline key={month} points={pts} fill="none" stroke="var(--honey-dark)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: 'easeInOut' }} vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="row between tiny muted"><span>dia 1</span><span>saldo acumulado: <b className={acc >= 0 ? 'green' : 'red'}>{brl(acc)}</b></span><span>dia {days}</span></div>
        </Card>
        <Card i={5}>
          <h3>🍰 Para onde vai o dinheiro</h3>
          {outCats.length === 0 && <p className="muted">Sem saídas neste mês.</p>}
          {outCats.map(([c, v]) => (
            <div key={c} style={{ marginBottom: 10 }}>
              <div className="row between small"><b>{c}</b><span>{brl(v)} · {pct((v / expense) * 100)}</span></div>
              <ProgressBar value={v} max={expense} tone="low" />
            </div>
          ))}
          {inCats.length > 0 && <div className="section-title">De onde vem</div>}
          {inCats.map(([c, v]) => (
            <div key={c} style={{ marginBottom: 10 }}>
              <div className="row between small"><b>{c}</b><span>{brl(v)} · {pct((v / income) * 100)}</span></div>
              <ProgressBar value={v} max={income} tone="ok" />
            </div>
          ))}
        </Card>
      </div>

      <Card i={6} className="mt">
        <div className="row between wrap mb">
          <h3 style={{ margin: 0 }}>Lançamentos</h3>
          <Tabs id="ftype" value={type} onChange={setType} options={[{ value: 'all', label: 'Todos' }, { value: 'in', label: 'Entradas' }, { value: 'out', label: 'Saídas' }]} />
        </div>
        {list.length === 0 ? <Empty title="Sem lançamentos" text="Registre entradas e saídas para acompanhar seu lucro." /> : (
          <div className="table-wrap">
            <table className="rtable">
              <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th className="right">Valor</th><th></th></tr></thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {list.map((t, i) => (
                    <motion.tr key={t.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: Math.min(i * 0.02, 0.3) } }} exit={{ opacity: 0, x: -20 }}>
                      <td className="small" data-label="Data">{fmtDate(t.date)}</td>
                      <td className="full">{t.description || '—'} {t.orderId && <Badge tone="blue">encomenda</Badge>}</td>
                      <td data-label="Categoria"><Badge tone={t.type === 'in' ? 'green' : 'red'}>{t.category}</Badge></td>
                      <td data-label="Valor" className={`right bold ${t.type === 'in' ? 'green' : 'red'}`}>{t.type === 'in' ? '+' : '−'} {brl(t.amount)}</td>
                      <td className="right acts" style={{ whiteSpace: 'nowrap' }}>
                        <IconBtn icon={Pencil} title="Editar" onClick={() => setEditing(t)} />
                        <IconBtn icon={Trash2} danger title="Excluir" onClick={() => { if (confirm('Excluir lançamento?')) { remove('transactions', t.id); notify('Lançamento excluído') } }} />
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <TxForm initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
