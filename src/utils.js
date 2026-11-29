export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)

export const brl = (v) =>
  (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Valores pequenos (custo por grama) precisam de mais casas decimais */
export const brlFine = (v) => {
  const n = Number(v) || 0
  const digits = Math.abs(n) > 0 && Math.abs(n) < 0.1 ? 4 : 2
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export const num = (v, d = 2) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: d })
export const pct = (v) => `${num(v, 1)}%`

// ---------- Unidades ----------
// Estoque e receitas trabalham na "unidade base" (g, ml ou un)
export const UNITS = {
  kg: { base: 'g', f: 1000, label: 'kg' },
  g: { base: 'g', f: 1, label: 'g' },
  L: { base: 'ml', f: 1000, label: 'L' },
  ml: { base: 'ml', f: 1, label: 'ml' },
  un: { base: 'un', f: 1, label: 'un' },
  dz: { base: 'un', f: 12, label: 'dúzia' },
}
export const baseOf = (u) => UNITS[u]?.base || 'un'
export const compatibleUnits = (base) => Object.keys(UNITS).filter((u) => UNITS[u].base === base)
export const toBase = (qty, unit) => (Number(qty) || 0) * (UNITS[unit]?.f || 1)

export const fmtQty = (qty, base) => {
  const q = Number(qty) || 0
  if (base === 'g' && Math.abs(q) >= 1000) return `${num(q / 1000, 2)} kg`
  if (base === 'ml' && Math.abs(q) >= 1000) return `${num(q / 1000, 2)} L`
  return `${num(q, 1)} ${base}`
}

/** custo de 1 unidade base (1 g, 1 ml ou 1 un) */
export const costPerBase = (ing) => {
  const q = toBase(ing.packQty, ing.packUnit)
  return q > 0 ? (Number(ing.packPrice) || 0) / q : 0
}

// ---------- Cálculo de receita / ficha técnica ----------
export function recipeCost(recipe, ingredients, settings) {
  const map = Object.fromEntries(ingredients.map((i) => [i.id, i]))
  const lines = (recipe.items || []).map((it) => {
    const ing = map[it.ingredientId]
    if (!ing) return { ...it, cost: 0, missing: true }
    return { ...it, ing, cost: costPerBase(ing) * toBase(it.qty, it.unit) }
  })
  const ingredientsCost = lines.filter((l) => l.ing && l.ing.type !== 'embalagem').reduce((s, l) => s + l.cost, 0)
  const packagingCost = lines.filter((l) => l.ing && l.ing.type === 'embalagem').reduce((s, l) => s + l.cost, 0)
  const materials = ingredientsCost + packagingCost
  const laborCost = ((Number(recipe.prepMinutes) || 0) / 60) * (Number(settings.laborHour) || 0)
  const overheadPct = recipe.overheadPct ?? settings.overheadPct
  const overheadCost = materials * ((Number(overheadPct) || 0) / 100)
  const extraCost = Number(recipe.extraCost) || 0
  const total = materials + laborCost + overheadCost + extraCost
  const yieldQty = Math.max(1, Number(recipe.yield) || 1)
  const unitCost = total / yieldQty
  const marginPct = Number(recipe.marginPct ?? settings.marginPct) || 0
  const suggested = unitCost * (1 + marginPct / 100)
  const price = Number(recipe.price) > 0 ? Number(recipe.price) : suggested
  const unitProfit = price - unitCost
  const realMargin = price > 0 ? (unitProfit / price) * 100 : 0
  const markup = unitCost > 0 ? (price / unitCost - 1) * 100 : 0
  return {
    lines, ingredientsCost, packagingCost, laborCost, overheadCost, extraCost, total,
    yieldQty, unitCost, suggested, price, unitProfit, realMargin, markup,
    batchRevenue: price * yieldQty, batchProfit: unitProfit * yieldQty,
  }
}

/** Ingredientes necessários (em unidade base) para produzir `qty` unidades da receita */
export function recipeNeeds(recipe, qty) {
  const factor = (Number(qty) || 0) / Math.max(1, Number(recipe.yield) || 1)
  const out = {}
  for (const it of recipe.items || []) {
    out[it.ingredientId] = (out[it.ingredientId] || 0) + toBase(it.qty, it.unit) * factor
  }
  return out
}

export function orderTotals(order, recipes, ingredients, settings) {
  const subtotal = (order.items || []).reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unitPrice) || 0), 0)
  const total = Math.max(0, subtotal + (Number(order.deliveryFee) || 0) - (Number(order.discount) || 0))
  let cost = 0
  for (const it of order.items || []) {
    const r = recipes.find((x) => x.id === it.recipeId)
    if (r) cost += recipeCost(r, ingredients, settings).unitCost * (Number(it.qty) || 0)
  }
  const paid = order.paid ? total : Math.min(total, Number(order.deposit) || 0)
  return { subtotal, total, cost, profit: total - cost, paid, due: total - paid }
}

// ---------- Datas ----------
const pad = (n) => String(n).padStart(2, '0')
export const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => isoDate(new Date())
export const addDays = (iso, n) => {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return isoDate(d)
}
export const parseISO = (iso) => {
  const [y, m, d] = (iso || today()).split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const fmtDate = (iso) => (iso ? parseISO(iso).toLocaleDateString('pt-BR') : '—')
export const monthKey = (iso) => (iso || '').slice(0, 7)
export const monthLabel = (key, opts = { month: 'long', year: 'numeric' }) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', opts)
}
export const shiftMonth = (key, n) => {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
export const relDay = (iso) => {
  const diff = Math.round((parseISO(iso) - parseISO(today())) / 86400000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  if (diff > 1 && diff < 7) return parseISO(iso).toLocaleDateString('pt-BR', { weekday: 'long' })
  return fmtDate(iso)
}

export const initials = (name = '') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?'

export const waLink = (phone, text) => {
  let digits = (phone || '').replace(/\D/g, '')
  if (digits && digits.length <= 11) digits = '55' + digits
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export const download = (filename, content, type = 'application/json') => {
  const blob = new Blob([content], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// ---------- Constantes ----------
export const ORDER_STATUS = {
  orcamento: { label: 'Orçamento', tone: 'gray', color: '#b4a989' },
  confirmado: { label: 'Confirmado', tone: 'blue', color: '#4f8fc0' },
  producao: { label: 'Em produção', tone: 'purple', color: '#9a6cc4' },
  pronto: { label: 'Pronto', tone: '', color: '#e9b824' },
  entregue: { label: 'Entregue', tone: 'green', color: '#4fa463' },
  cancelado: { label: 'Cancelado', tone: 'red', color: '#d9634c' },
}
export const STATUS_FLOW = ['orcamento', 'confirmado', 'producao', 'pronto', 'entregue']

export const EXPENSE_CATS = ['Ingredientes', 'Embalagens', 'Aluguel', 'Energia / Gás / Água', 'Equipamentos', 'Marketing', 'Transporte', 'Salários / Pró-labore', 'Impostos / Taxas', 'Outros']
export const INCOME_CATS = ['Encomendas', 'Vendas avulsas', 'Eventos', 'Outros']

export const EMOJIS = ['🍫', '🎂', '🍰', '🧁', '🍬', '🍭', '🍮', '🍩', '🍪', '🥧', '🍓', '🥥', '🍯', '🐝', '🎉', '💝', '🌰', '🍋', '🍒', '🥜', '🍦', '🧇', '🥐', '🍑']
export const CAT_COLORS = ['#f7dc6f', '#f4b6a6', '#c9e4c5', '#bcd8f0', '#e2cdf2', '#f9cf8f', '#f2c4d8', '#d8cbb2']
