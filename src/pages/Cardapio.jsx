import { motion } from 'framer-motion'
import { Printer, Copy, MessageCircle } from 'lucide-react'
import { useStore } from '../store'
import { Btn, PageHead, Empty, Card } from '../components/ui'
import { brl, recipeCost, waLink } from '../utils'

export default function Cardapio() {
  const { state, notify } = useStore()
  const { categories, recipes, ingredients, settings } = state
  const forSale = recipes.filter((r) => !r.isBase)
  const groups = [
    ...categories.map((c) => ({ c, items: forSale.filter((r) => r.categoryId === c.id) })),
    { c: { id: 'sem', name: 'Outros', emoji: '🍯' }, items: forSale.filter((r) => !categories.some((c) => c.id === r.categoryId)) },
  ].filter((g) => g.items.length)

  const text = [
    `🐝 *Cardápio — ${settings.businessName}* 🍯`,
    ...groups.flatMap((g) => ['', `*${g.c.emoji} ${g.c.name}*`, ...g.items.map((r) => `• ${r.name} — ${brl(recipeCost(r, ingredients, settings, recipes).price)}`)]),
    '',
    'Faça sua encomenda! 💛',
  ].join('\n')

  return (
    <>
      <PageHead title="Cardápio" emoji="📖" subtitle="Gerado automaticamente com seus doces e preços. Imprima ou envie aos clientes.">
        <Btn variant="ghost" icon={Copy} onClick={() => { navigator.clipboard?.writeText(text); notify('Cardápio copiado!') }}>Copiar texto</Btn>
        <Btn variant="ghost" icon={MessageCircle} onClick={() => window.open(waLink('', text), '_blank')}>WhatsApp</Btn>
        <Btn icon={Printer} onClick={() => window.print()}>Imprimir / PDF</Btn>
      </PageHead>
      {groups.length === 0 ? <Card><Empty title="Cardápio vazio" text="Cadastre doces para montar seu cardápio." /></Card> : (
        <motion.div className="menu-sheet" initial={{ opacity: 0, y: 30, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
          <motion.img className="logo" src="./logo.jpg" alt={settings.businessName} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.2 }} />
          <p className="muted" style={{ textAlign: 'center', margin: 0, fontWeight: 700 }}>Feito à mão, com muito carinho 💛</p>
          {groups.map((g, gi) => (
            <motion.div key={g.c.id} className="menu-cat" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + gi * 0.1 }}>
              <h2><span>{g.c.emoji}</span>{g.c.name}</h2>
              {g.items.map((r) => (
                <div key={r.id} className="menu-item">
                  <span>{r.emoji} {r.name}</span>
                  <span className="dots" />
                  <span className="p">{brl(recipeCost(r, ingredients, settings, recipes).price)}</span>
                </div>
              ))}
            </motion.div>
          ))}
          {settings.whatsapp && <p style={{ textAlign: 'center', marginTop: 30, fontWeight: 800 }}>📲 Encomendas: {settings.whatsapp}</p>}
        </motion.div>
      )}
    </>
  )
}
