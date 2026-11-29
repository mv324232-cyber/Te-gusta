import { addDays, today, shiftMonth, monthKey } from './utils'

export const DEFAULT_SETTINGS = {
  businessName: 'Te Gusta Doceria',
  ownerName: '',
  whatsapp: '',
  laborHour: 20,
  overheadPct: 10,
  marginPct: 100,
  monthlyGoal: 6000,
}

export function emptyState() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    categories: [],
    ingredients: [],
    recipes: [],
    orders: [],
    clients: [],
    transactions: [],
  }
}

const ing = (id, name, type, packUnit, packQty, packPrice, stock, minStock, supplier = '') => ({
  id, name, type, packUnit, packQty, packPrice, stock, minStock, supplier,
})
const line = (ingredientId, qty, unit) => ({ id: Math.random().toString(36).slice(2, 9), ingredientId, qty, unit })

export function sampleState() {
  const t = today()
  const s = emptyState()

  s.categories = [
    { id: 'c-brig', name: 'Brigadeiros', emoji: '🍫', color: '#f9cf8f', description: 'Tradicionais e gourmet' },
    { id: 'c-bolo', name: 'Bolos', emoji: '🎂', color: '#f4b6a6', description: 'Bolos de pote, caseiros e de festa' },
    { id: 'c-bomb', name: 'Bombons & Trufas', emoji: '🍬', color: '#e2cdf2', description: '' },
    { id: 'c-festa', name: 'Doces de festa', emoji: '🎉', color: '#c9e4c5', description: 'Beijinho, cajuzinho e afins' },
    { id: 'c-torta', name: 'Tortas', emoji: '🥧', color: '#bcd8f0', description: '' },
  ]

  s.ingredients = [
    ing('i-lc', 'Leite condensado', 'ingrediente', 'g', 395, 7.49, 3950, 1185, 'Atacadão'),
    ing('i-cr', 'Creme de leite', 'ingrediente', 'g', 200, 3.99, 1600, 600, 'Atacadão'),
    ing('i-cp', 'Chocolate em pó 50%', 'ingrediente', 'kg', 1, 42.9, 650, 300, 'Casa do Confeiteiro'),
    ing('i-mt', 'Manteiga sem sal', 'ingrediente', 'g', 200, 12.9, 180, 200, 'Mercado'),
    ing('i-gr', 'Granulado de chocolate', 'ingrediente', 'kg', 1, 24.9, 900, 300, 'Casa do Confeiteiro'),
    ing('i-ac', 'Açúcar refinado', 'ingrediente', 'kg', 1, 5.49, 3000, 1000, 'Mercado'),
    ing('i-fa', 'Farinha de trigo', 'ingrediente', 'kg', 1, 5.99, 2500, 1000, 'Mercado'),
    ing('i-ov', 'Ovos', 'ingrediente', 'dz', 1, 13.9, 18, 12, 'Feira'),
    ing('i-le', 'Leite integral', 'ingrediente', 'L', 1, 5.49, 2000, 1000, 'Mercado'),
    ing('i-co', 'Coco ralado', 'ingrediente', 'g', 100, 4.99, 150, 200, 'Mercado'),
    ing('i-mo', 'Morango', 'ingrediente', 'g', 250, 9.9, 500, 250, 'Feira'),
    ing('i-ch', 'Chocolate ao leite (barra)', 'ingrediente', 'kg', 1, 54.9, 1800, 1000, 'Casa do Confeiteiro'),
    ing('i-ni', 'Leite em pó', 'ingrediente', 'g', 380, 21.9, 760, 380, 'Mercado'),
    ing('e-fm', 'Forminha nº 4', 'embalagem', 'un', 100, 6.9, 420, 150, 'Casa do Confeiteiro'),
    ing('e-cx', 'Caixa para 4 doces', 'embalagem', 'un', 10, 12, 35, 20, 'Embalagens & Cia'),
    ing('e-pt', 'Pote 250 ml com tampa', 'embalagem', 'un', 25, 22.5, 40, 25, 'Embalagens & Cia'),
    ing('e-tr', 'Papel chumbo para trufa', 'embalagem', 'un', 100, 8.5, 30, 50, 'Casa do Confeiteiro'),
  ]

  s.recipes = [
    {
      id: 'r-brig', name: 'Brigadeiro tradicional', categoryId: 'c-brig', emoji: '🍫',
      items: [line('i-lc', 395, 'g'), line('i-cr', 100, 'g'), line('i-cp', 30, 'g'), line('i-mt', 15, 'g'), line('i-gr', 80, 'g'), line('e-fm', 30, 'un')],
      yield: 30, yieldLabel: 'unidades', prepMinutes: 60, overheadPct: 10, marginPct: 120, extraCost: 0, price: 2.5,
      notes: '1. Em fogo baixo, misture o leite condensado, o chocolate e a manteiga.\n2. Mexa até desgrudar do fundo da panela (ponto de enrolar).\n3. Acrescente o creme de leite, misture e deixe esfriar.\n4. Enrole, passe no granulado e coloque nas forminhas.',
    },
    {
      id: 'r-ninho', name: 'Brigadeiro de Ninho', categoryId: 'c-brig', emoji: '🥛',
      items: [line('i-lc', 395, 'g'), line('i-ni', 60, 'g'), line('i-cr', 100, 'g'), line('i-mt', 15, 'g'), line('e-fm', 28, 'un')],
      yield: 28, yieldLabel: 'unidades', prepMinutes: 60, overheadPct: 10, marginPct: 130, extraCost: 0, price: 3,
      notes: 'Cozinhe tudo em fogo baixo até o ponto de enrolar. Passe no leite em pó ao enrolar.',
    },
    {
      id: 'r-beij', name: 'Beijinho', categoryId: 'c-festa', emoji: '🥥',
      items: [line('i-lc', 395, 'g'), line('i-co', 100, 'g'), line('i-mt', 15, 'g'), line('e-fm', 30, 'un')],
      yield: 30, yieldLabel: 'unidades', prepMinutes: 50, overheadPct: 10, marginPct: 120, extraCost: 0, price: 2.5,
      notes: 'Cozinhe o leite condensado com metade do coco e a manteiga. Enrole e passe no restante do coco.',
    },
    {
      id: 'r-pote', name: 'Bolo de pote de chocolate', categoryId: 'c-bolo', emoji: '🍰',
      items: [line('i-fa', 200, 'g'), line('i-ac', 200, 'g'), line('i-ov', 3, 'un'), line('i-le', 240, 'ml'), line('i-cp', 60, 'g'), line('i-lc', 395, 'g'), line('i-cr', 200, 'g'), line('e-pt', 10, 'un')],
      yield: 10, yieldLabel: 'potes', prepMinutes: 90, overheadPct: 12, marginPct: 110, extraCost: 0, price: 12,
      notes: 'Asse a massa, faça o brigadeiro mole com leite condensado e creme de leite e monte em camadas nos potes.',
    },
    {
      id: 'r-trufa', name: 'Trufa de morango', categoryId: 'c-bomb', emoji: '🍓',
      items: [line('i-ch', 500, 'g'), line('i-cr', 200, 'g'), line('i-mo', 250, 'g'), line('e-tr', 25, 'un')],
      yield: 25, yieldLabel: 'unidades', prepMinutes: 80, overheadPct: 10, marginPct: 100, extraCost: 0, price: 4.5,
      notes: 'Faça a ganache, recheie a casquinha com morango e feche com chocolate. Embale no papel chumbo.',
    },
  ]

  s.clients = [
    { id: 'cl-ana', name: 'Ana Souza', phone: '(11) 98888-1234', birthday: `2000-${t.slice(5, 7)}-18`, address: 'Rua das Flores, 120', notes: 'Prefere brigadeiro mais molinho' },
    { id: 'cl-bru', name: 'Bruno Lima', phone: '(11) 97777-5678', birthday: '1992-03-02', address: '', notes: '' },
    { id: 'cl-car', name: 'Carla Mendes', phone: '(11) 96666-9012', birthday: '1988-09-21', address: 'Av. Brasil, 900 - ap 52', notes: 'Festas infantis' },
    { id: 'cl-dan', name: 'Daniela Rocha', phone: '(11) 95555-3456', birthday: '1995-12-11', address: '', notes: '' },
  ]

  const oi = (recipeId, qty, unitPrice) => ({ id: Math.random().toString(36).slice(2, 9), recipeId, qty, unitPrice })
  s.orders = [
    { id: 'o1', clientId: 'cl-car', date: addDays(t, 2), time: '15:00', status: 'confirmado', items: [oi('r-brig', 100, 2.5), oi('r-beij', 50, 2.5), oi('r-trufa', 30, 4.5)], deliveryFee: 15, discount: 0, deposit: 150, paid: false, notes: 'Festa de 5 anos — tema abelhinha 🐝', finalized: false, createdAt: addDays(t, -5) },
    { id: 'o2', clientId: 'cl-ana', date: addDays(t, 1), time: '10:00', status: 'producao', items: [oi('r-pote', 12, 12)], deliveryFee: 0, discount: 4, deposit: 0, paid: true, notes: '', finalized: false, createdAt: addDays(t, -3) },
    { id: 'o3', clientId: 'cl-bru', date: addDays(t, 6), time: '18:30', status: 'orcamento', items: [oi('r-ninho', 60, 3), oi('r-brig', 60, 2.5)], deliveryFee: 10, discount: 0, deposit: 0, paid: false, notes: 'Aguardando confirmação', finalized: false, createdAt: addDays(t, -1) },
    { id: 'o4', clientId: 'cl-dan', date: t, time: '14:00', status: 'pronto', items: [oi('r-trufa', 20, 4.5)], deliveryFee: 0, discount: 0, deposit: 45, paid: false, notes: '', finalized: false, createdAt: addDays(t, -4) },
    { id: 'o5', clientId: 'cl-ana', date: addDays(t, -9), time: '16:00', status: 'entregue', items: [oi('r-brig', 50, 2.5), oi('r-beij', 50, 2.5)], deliveryFee: 10, discount: 0, deposit: 0, paid: true, notes: '', finalized: true, createdAt: addDays(t, -15) },
  ]

  // Lançamentos dos últimos 6 meses para o painel ter vida
  const cm = monthKey(t)
  const tx = []
  let seed = 7
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (let m = 5; m >= 0; m--) {
    const key = shiftMonth(cm, -m)
    const maxDay = m === 0 ? Number(t.slice(8, 10)) : 27
    const d = (n) => `${key}-${String(Math.min(maxDay, Math.max(1, n))).padStart(2, '0')}`
    const base = 2600 + (5 - m) * 380
    tx.push({ id: `t-in1-${m}`, type: 'in', amount: Math.round(base * (0.55 + rnd() * 0.2)), date: d(8), category: 'Encomendas', description: 'Encomendas da quinzena' })
    tx.push({ id: `t-in2-${m}`, type: 'in', amount: Math.round(base * (0.35 + rnd() * 0.2)), date: d(22), category: 'Vendas avulsas', description: 'Vendas na vitrine' })
    tx.push({ id: `t-o1-${m}`, type: 'out', amount: Math.round(base * (0.22 + rnd() * 0.08)), date: d(5), category: 'Ingredientes', description: 'Compra do mês' })
    tx.push({ id: `t-o2-${m}`, type: 'out', amount: Math.round(base * (0.06 + rnd() * 0.04)), date: d(6), category: 'Embalagens', description: 'Forminhas, caixas e potes' })
    tx.push({ id: `t-o3-${m}`, type: 'out', amount: 180 + Math.round(rnd() * 60), date: d(10), category: 'Energia / Gás / Água', description: 'Contas da cozinha' })
    tx.push({ id: `t-o4-${m}`, type: 'out', amount: 120, date: d(15), category: 'Marketing', description: 'Impulsionamento Instagram' })
  }
  tx.push({ id: 't-o5', type: 'in', amount: 260, date: addDays(t, -9) < `${cm}-01` ? `${cm}-01` : addDays(t, -9), category: 'Encomendas', description: 'Encomenda — Ana Souza', orderId: 'o5' })
  s.transactions = tx.sort((a, b) => b.date.localeCompare(a.date))
  return s
}
