import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ShoppingCart, Copy, MessageCircle, ShoppingBasket, ClipboardList, Coins } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Badge, PageHead, Empty, Stat } from '../components/ui'
import { PurchaseModal } from './Ingredientes'
import { brl, fmtQty, baseOf, toBase, recipeNeeds, waLink, today, UNITS } from '../utils'

export default function Compras({ go }) {
  const { state, notify } = useStore()
  const { orders, recipes, ingredients, settings } = state
  const [includeMin, setIncludeMin] = useState(true)
  const [includeQuotes, setIncludeQuotes] = useState(false)
  const [buying, setBuying] = useState(null)

  const activeStatuses = ['confirmado', 'producao', ...(includeQuotes ? ['orcamento'] : [])]
  const active = orders.filter((o) => activeStatuses.includes(o.status) && o.date >= today())

  const rows = useMemo(() => {
    const needs = {}
    for (const o of active) for (const it of o.items) {
      const r = recipes.find((x) => x.id === it.recipeId)
      if (!r) continue
      for (const [id, q] of Object.entries(recipeNeeds(r, it.qty, recipes, ingredients))) needs[id] = (needs[id] || 0) + q
    }
    return ingredients.map((ing) => {
      const need = needs[ing.id] || 0
      const stock = Number(ing.stock) || 0
      const target = need + (includeMin ? Number(ing.minStock) || 0 : 0)
      const toBuy = Math.max(0, target - stock)
      const packSize = toBase(ing.packQty, ing.packUnit) || 1
      const packs = Math.ceil(toBuy / packSize)
      return { ing, need, stock, toBuy, packs, cost: packs * (Number(ing.packPrice) || 0) }
    }).filter((r) => r.toBuy > 0).sort((a, b) => b.cost - a.cost)
  }, [active, recipes, ingredients, includeMin])

  const total = rows.reduce((s, r) => s + r.cost, 0)
  const text = [`🛒 *Lista de compras — ${settings.businessName}*`, '', ...rows.map((r) => `☐ ${r.packs}x ${r.ing.name} (${r.ing.packQty} ${UNITS[r.ing.packUnit]?.label}) ≈ ${brl(r.cost)}`), '', `Total estimado: ${brl(total)}`].join('\n')

  return (
    <>
      <PageHead title="Lista de compras" emoji="🛒" subtitle="Calculada a partir das encomendas confirmadas, do estoque atual e do estoque mínimo.">
        <Btn variant="ghost" icon={Copy} onClick={() => { navigator.clipboard?.writeText(text); notify('Lista copiada!') }}>Copiar</Btn>
        <Btn icon={MessageCircle} onClick={() => window.open(waLink(settings.whatsapp, text), '_blank')}>Enviar no WhatsApp</Btn>
      </PageHead>

      <div className="grid g4 mb">
        <Stat i={0} icon={ClipboardList} tone="blue" label="Encomendas consideradas" value={active.length} format={(v) => Math.round(v)} sub="a partir de hoje" />
        <Stat i={1} icon={ShoppingBasket} label="Itens a comprar" value={rows.length} format={(v) => Math.round(v)} />
        <Stat i={2} icon={Coins} tone="red" label="Custo estimado" value={total} format={brl} sub="pelo último preço pago" />
      </div>

      <Card i={2}>
        <div className="row wrap mb" style={{ gap: 20 }}>
          <label className="toggle"><input type="checkbox" checked={includeMin} onChange={(e) => setIncludeMin(e.target.checked)} /> Repor até o estoque mínimo</label>
          <label className="toggle"><input type="checkbox" checked={includeQuotes} onChange={(e) => setIncludeQuotes(e.target.checked)} /> Incluir orçamentos ainda não confirmados</label>
        </div>
        {rows.length === 0 ? (
          <Empty title="Nada para comprar 🎉" text="Seu estoque cobre todas as encomendas confirmadas." action={<Btn variant="ghost" onClick={() => go('encomendas')}>Ver encomendas</Btn>} />
        ) : (
          <div className="table-wrap">
            <table className="rtable">
              <thead><tr><th>Item</th><th>Para encomendas</th><th>Em estoque</th><th>Faltam</th><th>Comprar</th><th className="right">Custo</th><th></th></tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const base = baseOf(r.ing.packUnit)
                  return (
                    <motion.tr key={r.ing.id} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                      <td className="bold full">{r.ing.type === 'embalagem' ? '📦' : '🥚'} {r.ing.name}</td>
                      <td data-label="Para encomendas">{r.need > 0 ? fmtQty(r.need, base) : <span className="muted">—</span>}</td>
                      <td data-label="Em estoque">{fmtQty(r.stock, base)}</td>
                      <td data-label="Faltam"><Badge tone="red">{fmtQty(r.toBuy, base)}</Badge></td>
                      <td data-label="Comprar"><b>{r.packs}x</b> <span className="small muted">{r.ing.packQty} {UNITS[r.ing.packUnit]?.label}</span></td>
                      <td className="right bold" data-label="Custo">{brl(r.cost)}</td>
                      <td className="right acts"><IconBtn icon={ShoppingCart} title="Registrar compra" onClick={() => setBuying(r)} /></td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {buying && <PurchaseModal ing={buying.ing} suggestedPacks={buying.packs} onClose={() => setBuying(null)} />}
    </>
  )
}
