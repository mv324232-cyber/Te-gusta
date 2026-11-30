import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown, PiggyBank, ClipboardList, AlertTriangle, Clock, ArrowRight, Sparkles } from 'lucide-react'
import { useStore } from '../store'
import { Card, Stat, Badge, ProgressBar, FlyingBee, Hex, Btn } from '../components/ui'
import { brl, monthKey, today, shiftMonth, monthLabel, relDay, recipeCost, orderTotals, ORDER_STATUS, fmtQty, baseOf, pct } from '../utils'

export default function Dashboard({ go }) {
  const { state } = useStore()
  const { transactions, orders, ingredients, recipes, clients, settings, categories } = state
  const cm = monthKey(today())
  const inMonth = transactions.filter((t) => monthKey(t.date) === cm)
  const income = inMonth.filter((t) => t.type === 'in').reduce((s, t) => s + Number(t.amount), 0)
  const expense = inMonth.filter((t) => t.type === 'out').reduce((s, t) => s + Number(t.amount), 0)
  const profit = income - expense
  const open = orders.filter((o) => !['entregue', 'cancelado'].includes(o.status))
  const openValue = open.reduce((s, o) => s + orderTotals(o, recipes, ingredients, settings).total, 0)

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(cm, i - 5))
  const series = months.map((m) => {
    const list = transactions.filter((t) => monthKey(t.date) === m)
    return {
      m,
      in: list.filter((t) => t.type === 'in').reduce((s, t) => s + Number(t.amount), 0),
      out: list.filter((t) => t.type === 'out').reduce((s, t) => s + Number(t.amount), 0),
    }
  })
  const maxV = Math.max(1, ...series.flatMap((s) => [s.in, s.out]))

  const upcoming = [...open].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 5)
  const low = ingredients.filter((i) => Number(i.stock) <= Number(i.minStock))
  const ranked = recipes
    .filter((r) => !r.isBase)
    .map((r) => ({ r, c: recipeCost(r, ingredients, settings, recipes) }))
    .sort((a, b) => b.c.realMargin - a.c.realMargin)
    .slice(0, 5)
  const goal = Number(settings.monthlyGoal) || 0
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <>
      <motion.div className="hero" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
        {[{ s: 70, l: '58%', t: '-20px', d: 0 }, { s: 46, l: '70%', t: '70%', d: 1 }, { s: 34, l: '48%', t: '62%', d: 2 }].map((h, i) => (
          <motion.div key={i} className="hex-float" style={{ left: h.l, top: h.t }} animate={{ y: [0, -12, 0], rotate: [0, 30, 0] }} transition={{ duration: 6 + i, repeat: Infinity, delay: h.d }}>
            <Hex size={h.s} />
          </motion.div>
        ))}
        <div style={{ position: 'relative', maxWidth: 560 }}>
          <h1>{hello}{settings.ownerName ? `, ${settings.ownerName}` : ''}! 🍯</h1>
          <p>
            Você tem <b>{open.length}</b> encomenda{open.length === 1 ? '' : 's'} em aberto ({brl(openValue)})
            {low.length > 0 && <> e <b>{low.length}</b> ingrediente{low.length === 1 ? '' : 's'} com estoque baixo</>}.
          </p>
          {goal > 0 && (
            <div style={{ marginTop: 14, maxWidth: 420 }}>
              <div className="row between small bold"><span>Meta do mês: {brl(goal)}</span><span>{pct((income / goal) * 100)}</span></div>
              <div className="bar" style={{ background: 'rgba(255,255,255,.45)', marginTop: 6, height: 12 }}>
                <motion.div style={{ background: 'var(--ink)' }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (income / goal) * 100)}%` }} transition={{ duration: 1.2, delay: 0.3 }} />
              </div>
            </div>
          )}
        </div>
        <div className="hero-bee"><FlyingBee size={120} /></div>
      </motion.div>

      <div className="grid g4">
        <Stat i={0} icon={TrendingUp} tone="green" label="Faturamento do mês" value={income} format={brl} sub={monthLabel(cm)} />
        <Stat i={1} icon={TrendingDown} tone="red" label="Despesas do mês" value={expense} format={brl} sub={`${inMonth.filter((t) => t.type === 'out').length} lançamentos`} />
        <Stat i={2} icon={PiggyBank} label="Lucro do mês" value={profit} format={brl} sub={income > 0 ? `Margem de ${pct((profit / income) * 100)}` : '—'} />
        <Stat i={3} icon={ClipboardList} tone="blue" label="Encomendas abertas" value={open.length} format={(v) => Math.round(v)} sub={`${clients.length} clientes cadastrados`} />
      </div>

      <div className="grid g2 mt">
        <Card i={4}>
          <div className="row between wrap mb">
            <h3 style={{ margin: 0 }}>📊 Entradas x Saídas</h3>
            <div className="legend"><span><i style={{ background: 'var(--honey)' }} />Entradas</span><span><i style={{ background: 'var(--red)' }} />Saídas</span></div>
          </div>
          <div className="chart">
            {series.map((s, i) => (
              <div className="col" key={s.m} title={`${monthLabel(s.m)}\nEntradas: ${brl(s.in)}\nSaídas: ${brl(s.out)}`}>
                <div className="bars">
                  <motion.div className="b in" initial={{ height: 0 }} animate={{ height: `${(s.in / maxV) * 100}%` }} transition={{ delay: 0.1 + i * 0.07, type: 'spring', stiffness: 120, damping: 16 }} />
                  <motion.div className="b out" initial={{ height: 0 }} animate={{ height: `${(s.out / maxV) * 100}%` }} transition={{ delay: 0.15 + i * 0.07, type: 'spring', stiffness: 120, damping: 16 }} />
                </div>
                <div className="lbl">{monthLabel(s.m, { month: 'short' }).replace('.', '')}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card i={5}>
          <div className="row between mb">
            <h3 style={{ margin: 0 }}><Clock size={18} /> Próximas entregas</h3>
            <Btn variant="ghost" size="sm" onClick={() => go('encomendas')}>Ver todas <ArrowRight size={14} /></Btn>
          </div>
          {upcoming.length === 0 && <p className="muted">Nenhuma encomenda em aberto. Hora de divulgar! 📣</p>}
          <div className="list">
            {upcoming.map((o, i) => {
              const c = clients.find((x) => x.id === o.clientId)
              const st = ORDER_STATUS[o.status]
              return (
                <motion.div key={o.id} className="list-item" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.06 }}>
                  <div className="avatar" style={{ background: st.color + '33', color: st.color }}>{(c?.name || o.clientName || '?')[0]}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="bold">{c?.name || o.clientName || 'Cliente avulso'}</div>
                    <div className="small muted" style={{ textTransform: 'capitalize' }}>{relDay(o.date)} {o.time && `às ${o.time}`}</div>
                  </div>
                  <div className="right">
                    <div className="bold">{brl(orderTotals(o, recipes, ingredients, settings).total)}</div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </Card>

        <Card i={6}>
          <div className="row between mb">
            <h3 style={{ margin: 0 }}><AlertTriangle size={18} color="var(--red)" /> Estoque baixo</h3>
            <Btn variant="ghost" size="sm" onClick={() => go('compras')}>Lista de compras <ArrowRight size={14} /></Btn>
          </div>
          {low.length === 0 && <p className="muted">Tudo abastecido! 🐝✨</p>}
          <div className="list">
            {low.slice(0, 6).map((ing) => {
              const base = baseOf(ing.packUnit)
              return (
                <div key={ing.id} className="list-item" style={{ display: 'block' }}>
                  <div className="row between small"><b>{ing.name}</b><span className="muted">{fmtQty(ing.stock, base)} / mín. {fmtQty(ing.minStock, base)}</span></div>
                  <div style={{ marginTop: 6 }}><ProgressBar value={Number(ing.stock)} max={Number(ing.minStock) * 2 || 1} tone="low" /></div>
                </div>
              )
            })}
          </div>
        </Card>

        <Card i={7}>
          <div className="row between mb">
            <h3 style={{ margin: 0 }}><Sparkles size={18} /> Doces mais lucrativos</h3>
            <Btn variant="ghost" size="sm" onClick={() => go('doces')}>Receitas <ArrowRight size={14} /></Btn>
          </div>
          {ranked.length === 0 && <p className="muted">Cadastre suas receitas para ver a margem de cada doce.</p>}
          <div className="list">
            {ranked.map(({ r, c }, i) => {
              const cat = categories.find((x) => x.id === r.categoryId)
              return (
                <div key={r.id} className="list-item">
                  <div className="emoji-tile" style={{ background: (cat?.color || '#f7dc6f') + '88', width: 42, height: 42, fontSize: 22 }}>{r.emoji || cat?.emoji || '🍬'}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="bold">{i + 1}. {r.name}</div>
                    <div className="small muted">custa {brl(c.unitCost)} · vende {brl(c.price)}</div>
                  </div>
                  <Badge tone={c.realMargin >= 40 ? 'green' : c.realMargin >= 20 ? '' : 'red'}>{pct(c.realMargin)}</Badge>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    </>
  )
}
