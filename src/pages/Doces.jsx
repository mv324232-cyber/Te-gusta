import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Search, CopyPlus, Timer, Percent, Layers, Wand2, Package } from 'lucide-react'
import { useStore } from '../store'
import { Card, Btn, IconBtn, Modal, Field, NumInput, Badge, PageHead, Empty, Chips, AnimatedNumber } from '../components/ui'
import { IngredientForm } from './Ingredientes'
import { CategoryForm } from './Categorias'
import { uid, brl, brlFine, pct, recipeCost, recipeNeeds, recipesUsing, autoWeight, baseOf, compatibleUnits, UNITS, SUB_UNITS, EMOJIS, fmtQty, num, costPerBase } from '../utils'

function RecipeEditor({ initial, onClose }) {
  const { state, upsert, remove, notify } = useStore()
  const { ingredients, categories, settings, recipes } = state
  const [r, setR] = useState(() => initial || {
    id: uid(), name: '', categoryId: categories[0]?.id || '', emoji: '🍫', items: [], yield: 30, yieldLabel: 'unidades',
    prepMinutes: 60, overheadPct: settings.overheadPct, marginPct: settings.marginPct, extraCost: 0, price: '', notes: '',
  })
  const [newIng, setNewIng] = useState(false)
  const [fixIng, setFixIng] = useState(null)
  const [newCat, setNewCat] = useState(false)
  const [sim, setSim] = useState('')
  const set = (k) => (v) => setR((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))
  const c = recipeCost(r, ingredients, settings, recipes)
  // recheios possíveis: outras receitas que não usam esta (evita ciclo)
  const blocked = recipesUsing(r.id, recipes)
  const subOpts = recipes.filter((x) => x.id !== r.id && !blocked.has(x.id)).sort((a, b) => (b.isBase ? 1 : 0) - (a.isBase ? 1 : 0) || a.name.localeCompare(b.name))
  const addSub = () => {
    const first = subOpts.find((x) => !r.items.some((it) => it.recipeId === x.id)) || subOpts[0]
    if (!first) return notify('Cadastre primeiro a receita do recheio (ex.: Brigadeiro de chocolate)')
    setR((s) => ({ ...s, items: [...s.items, { id: uid(), recipeId: first.id, qty: '', unit: 'g' }] }))
  }
  const weightAuto = autoWeight(r, ingredients, recipes)

  const addLine = (type) => {
    const first = ingredients.find((i) => i.type === type && !r.items.some((it) => it.ingredientId === i.id)) || ingredients.find((i) => i.type === type)
    if (!first) return notify(type === 'embalagem' ? 'Cadastre uma embalagem primeiro' : 'Cadastre um ingrediente primeiro')
    const base = baseOf(first.packUnit)
    setR((s) => ({ ...s, items: [...s.items, { id: uid(), ingredientId: first.id, qty: '', unit: base }] }))
  }
  const setLine = (id, patch) => setR((s) => ({ ...s, items: s.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }))
  const delLine = (id) => setR((s) => ({ ...s, items: s.items.filter((it) => it.id !== id) }))

  const save = () => {
    if (!r.name.trim()) return notify('Dê um nome ao doce')
    upsert('recipes', { ...r, name: r.name.trim(), items: r.items.filter((it) => Number(it.qty) > 0) })
    notify('Receita salva! 🍯')
    onClose()
  }
  const del = () => {
    if (!confirm(`Excluir "${r.name}"?`)) return
    remove('recipes', r.id)
    notify('Receita excluída')
    onClose()
  }

  const ingOpts = ingredients.filter((i) => i.type !== 'embalagem').sort((a, b) => a.name.localeCompare(b.name))
  const pkgOpts = ingredients.filter((i) => i.type === 'embalagem').sort((a, b) => a.name.localeCompare(b.name))
  const comp = [
    { k: 'Ingredientes e recheios', v: c.ingredientsCost, color: 'var(--honey)' },
    { k: 'Embalagens', v: c.packagingCost, color: '#f4b6a6' },
    { k: 'Mão de obra', v: c.laborCost, color: '#bcd8f0' },
    { k: 'Custos indiretos', v: c.overheadCost, color: '#c9e4c5' },
    { k: 'Extras', v: c.extraCost, color: '#e2cdf2' },
  ]
  const simQty = Number(sim) || 0
  const simNeeds = simQty > 0 ? Object.entries(recipeNeeds(r, simQty, recipes, ingredients)).map(([id, need]) => {
    const ing = ingredients.find((i) => i.id === id)
    return ing && { ing, need }
  }).filter(Boolean) : []

  const renderLines = (type) => r.items
    .filter((it) => !it.recipeId)
    .filter((it) => (ingredients.find((i) => i.id === it.ingredientId)?.type === 'embalagem') === (type === 'embalagem'))
    .map((it) => {
      const ing = ingredients.find((i) => i.id === it.ingredientId)
      const base = baseOf(ing?.packUnit)
      const line = c.lines.find((l) => l.id === it.id)
      const opts = type === 'embalagem' ? pkgOpts : ingOpts
      return (
        <motion.div key={it.id} layout className="line" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20, height: 0 }}>
          <select className="input" value={it.ingredientId} onChange={(e) => {
            const ni = ingredients.find((i) => i.id === e.target.value)
            setLine(it.id, { ingredientId: e.target.value, unit: baseOf(ni?.packUnit) })
          }}>
            {opts.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <NumInput value={it.qty} onChange={(v) => setLine(it.id, { qty: v })} placeholder="Qtd." />
          <select className="input" value={it.unit} onChange={(e) => setLine(it.id, { unit: e.target.value })}>
            {compatibleUnits(base).map((u) => <option key={u} value={u}>{UNITS[u].label}</option>)}
          </select>
          {ing && !(costPerBase(ing) > 0)
            ? <button type="button" className="btn sm danger" style={{ whiteSpace: 'normal', lineHeight: 1.1 }} onClick={() => setFixIng(ing)} title="Este ingrediente está sem quantidade ou preço">⚠️ sem preço</button>
            : <div className="cost">{brl(line?.cost || 0)}</div>}
          <IconBtn icon={Trash2} danger title="Remover" onClick={() => delLine(it.id)} />
        </motion.div>
      )
    })

  const renderSubs = () => r.items.filter((it) => it.recipeId).map((it) => {
    const line = c.lines.find((l) => l.id === it.id)
    const sub = recipes.find((x) => x.id === it.recipeId)
    return (
      <motion.div key={it.id} layout className="line" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20, height: 0 }}>
        <select className="input" value={it.recipeId} onChange={(e) => setLine(it.id, { recipeId: e.target.value })}>
          {subOpts.map((o) => <option key={o.id} value={o.id}>{o.isBase ? '🥣 ' : ''}{o.name}</option>)}
        </select>
        <NumInput value={it.qty} onChange={(v) => setLine(it.id, { qty: v })} placeholder="Qtd." />
        <select className="input" value={it.unit} onChange={(e) => setLine(it.id, { unit: e.target.value })}>
          {Object.entries(SUB_UNITS).map(([k, l]) => <option key={k} value={k}>{k === 'un' && sub ? sub.yieldLabel || l : l}</option>)}
        </select>
        {line?.incomplete
          ? <button type="button" className="btn sm danger" style={{ whiteSpace: 'normal', lineHeight: 1.1 }} onClick={() => notify(`Abra a receita "${sub?.name}" e confira os preços dos ingredientes e o peso total.`)}>⚠️ revisar</button>
          : <div className="cost" title={line ? `${brlFine(line.perGram)} por grama · ${num(line.grams, 0)} g` : ''}>{brl(line?.cost || 0)}</div>}
        <IconBtn icon={Trash2} danger title="Remover" onClick={() => delLine(it.id)} />
      </motion.div>
    )
  })

  return (
    <Modal open onClose={onClose} width={1080} title={initial ? r.name || 'Editar doce' : 'Novo doce'} icon={r.emoji}
      footer={<>
        {initial && <Btn variant="danger" icon={Trash2} onClick={del} style={{ marginRight: 'auto' }}>Excluir</Btn>}
        <Btn variant="ghost" onClick={onClose}>Cancelar</Btn><Btn onClick={save}>Salvar receita</Btn>
      </>}>
      <div className="editor">
        <div>
          <div className="form-grid">
            <Field label="Nome do doce" style={{ gridColumn: '1 / -1' }}><input className="input" autoFocus={!initial} value={r.name} onChange={set('name')} placeholder="Ex.: Brigadeiro de pistache" /></Field>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Categoria</span>
              <div className="row" style={{ gap: 6 }}>
                <select className="input" style={{ flex: 1, minWidth: 0 }} value={r.categoryId} onChange={set('categoryId')} aria-label="Categoria">
                  <option value="">{categories.length ? 'Sem categoria' : 'Nenhuma ainda →'}</option>
                  {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.emoji} {cat.name}</option>)}
                </select>
                <Btn type="button" size="sm" icon={Plus} onClick={() => setNewCat(true)} title="Criar categoria">Nova</Btn>
              </div>
            </div>
          </div>
          <div className="section-title">Ícone</div>
          <div className="emoji-grid">
            {EMOJIS.slice(0, 16).map((e) => <motion.button type="button" whileTap={{ scale: 0.8 }} key={e} className={r.emoji === e ? 'sel' : ''} onClick={() => setR({ ...r, emoji: e })} style={{ width: 36, height: 36, fontSize: 18 }}>{e}</motion.button>)}
          </div>

          <div className="section-title"><Layers size={15} /> Rendimento & tempo</div>
          <div className="form-grid">
            <Field label="Quanto rende"><NumInput value={r.yield} onChange={set('yield')} min="1" /></Field>
            <Field label="Unidade"><input className="input" value={r.yieldLabel} onChange={set('yieldLabel')} placeholder="unidades, fatias, potes..." /></Field>
            <Field label="Peso da receita pronta" hint={`g · ${weightAuto > 0 ? `soma dos ingredientes: ${num(weightAuto, 0)} g` : 'opcional'}`}>
              <NumInput value={r.batchWeight} onChange={set('batchWeight')} placeholder={weightAuto > 0 ? String(Math.round(weightAuto)) : 'Ex.: 650'} />
            </Field>
          </div>
          <label className="toggle mt">
            <input type="checkbox" checked={!!r.isBase} onChange={(e) => setR({ ...r, isBase: e.target.checked })} />
            🥣 É recheio/base — usado dentro de outras receitas (não aparece no cardápio nem nas encomendas)
          </label>
          {!r.isBase && (
            <label className="toggle mt">
              <input type="checkbox" checked={!r.hidden} onChange={(e) => setR({ ...r, hidden: !e.target.checked })} />
              📖 Aparece no cardápio
            </label>
          )}
          {r.isBase && <p className="tiny muted" style={{ marginTop: 6 }}>Informe o <b>peso da receita pronta</b> se ela perde peso no fogo (ex.: brigadeiro). Se deixar em branco, usamos a soma dos ingredientes.</p>}

          <div className="section-title row between" style={{ display: 'flex' }}>
            <span>🥚 Ingredientes <span className="tiny" style={{ textTransform: 'none' }}>(quantidade para a receita inteira)</span></span>
            <span className="row" style={{ gap: 6 }}>
              <Btn size="sm" variant="ghost" onClick={() => setNewIng(true)}>+ cadastrar novo</Btn>
              <Btn size="sm" icon={Plus} onClick={() => addLine('ingrediente')}>Adicionar</Btn>
            </span>
          </div>
          <div className="lines"><AnimatePresence initial={false}>{renderLines('ingrediente')}</AnimatePresence></div>
          {!r.items.some((it) => !it.recipeId && ingredients.find((i) => i.id === it.ingredientId)?.type !== 'embalagem') && <p className="small muted">Adicione os ingredientes com as quantidades usadas.</p>}

          <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>🥣 Recheios e bases <span className="tiny" style={{ textTransform: 'none' }}>(outra receita, só a quantidade usada)</span></span>
            <Btn size="sm" icon={Plus} onClick={addSub}>Adicionar recheio</Btn>
          </div>
          <div className="lines"><AnimatePresence initial={false}>{renderSubs()}</AnimatePresence></div>
          {!r.items.some((it) => it.recipeId) && <p className="small muted">Ex.: no panetone, adicione <b>120 g</b> de "Brigadeiro de chocolate". Entra só o custo dos 120 g, não da receita inteira.</p>}

          <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span><Package size={15} style={{ verticalAlign: -2 }} /> Embalagens</span>
            <Btn size="sm" icon={Plus} onClick={() => addLine('embalagem')}>Adicionar</Btn>
          </div>
          <div className="lines"><AnimatePresence initial={false}>{renderLines('embalagem')}</AnimatePresence></div>

          <div className="section-title">👩‍🍳 Mão de obra</div>
          <div className="form-grid">
            <Field label="Cobrar mão de obra">
              <select className="input" value={r.laborMode || 'hora'} onChange={set('laborMode')}>
                <option value="hora">Por hora (tempo × valor da hora)</option>
                <option value="fixo">Valor fixo pela receita</option>
                <option value="nao">Não cobrar</option>
              </select>
            </Field>
            {(r.laborMode || 'hora') === 'hora' && <>
              <Field label="Valor da sua hora" hint={`R$ · padrão ${brl(settings.laborHour)}`}><NumInput value={r.laborHour} onChange={set('laborHour')} placeholder={String(settings.laborHour ?? '')} /></Field>
              <Field label="Tempo de preparo" hint="min"><NumInput value={r.prepMinutes} onChange={set('prepMinutes')} /></Field>
            </>}
            {r.laborMode === 'fixo' && <Field label="Mão de obra" hint="R$ pela receita inteira"><NumInput value={r.laborFixed} onChange={set('laborFixed')} placeholder="Ex.: 25" /></Field>}
          </div>
          <p className="tiny muted" style={{ marginTop: 6 }}>Mão de obra desta receita: <b>{brl(c.laborCost)}</b>{(r.laborMode || 'hora') === 'hora' && <> ({r.prepMinutes || 0} min × {brl(c.laborRate)}/h)</>}. Deixe o valor da hora em branco para usar o padrão das Configurações.</p>

          <div className="section-title"><Percent size={15} /> Custos e margem</div>
          <div className="form-grid">
            <Field label="Custos indiretos" hint="% gás, luz, água"><NumInput value={r.overheadPct} onChange={set('overheadPct')} /></Field>
            <Field label="Outros custos" hint="R$"><NumInput value={r.extraCost} onChange={set('extraCost')} /></Field>
            <Field label="Margem desejada" hint="% sobre o custo"><NumInput value={r.marginPct} onChange={set('marginPct')} /></Field>
          </div>


          <div className="section-title">📝 Modo de preparo / observações</div>
          <textarea className="input" rows={4} value={r.notes} onChange={set('notes')} placeholder="Passo a passo, validade, dicas..." />
        </div>

        <div className="summary">
          <h3 style={{ marginBottom: 6 }}>🧮 Ficha de custos</h3>
          {c.incomplete && <div className="small red bold" style={{ marginBottom: 8 }}>⚠️ Há ingrediente ou recheio sem preço — toque no aviso vermelho para corrigir. O custo abaixo está incompleto.</div>}
          <div className="compo" style={{ margin: '8px 0 12px', height: 12 }}>
            {comp.map((x) => <motion.div key={x.k} title={x.k} animate={{ width: `${c.total > 0 ? (x.v / c.total) * 100 : 0}%` }} style={{ background: x.color }} />)}
          </div>
          {comp.map((x) => (
            <div className="line2" key={x.k}><span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: x.color, marginRight: 6 }} />{x.k}</span><b>{brl(x.v)}</b></div>
          ))}
          <div className="line2 total"><span>Custo da receita</span><span>{brl(c.total)}</span></div>
          <div className="line2"><span>Rende</span><b>{r.yield || 0} {r.yieldLabel}</b></div>
          <div className="line2"><span>Custo por unidade</span><b>{brlFine(c.unitCost)}</b></div>
          {c.weight > 0 && <div className="line2"><span>Peso {Number(r.batchWeight) > 0 ? 'informado' : 'estimado'} · custo por grama</span><b>{num(c.weight, 0)} g · {brlFine(c.costPerGram)}</b></div>}
          <div className="line2"><span>Preço sugerido ({pct(r.marginPct)})</span><b>{brl(c.suggested)}</b></div>

          <div className="section-title" style={{ marginTop: 14 }}>Preço de venda por unidade</div>
          <div className="row">
            <NumInput value={r.price} onChange={set('price')} placeholder={c.suggested.toFixed(2)} />
            <Btn size="sm" variant="ghost" icon={Wand2} title="Usar preço sugerido" onClick={() => setR({ ...r, price: Math.ceil(c.suggested * 10) / 10 })}>Sugerido</Btn>
          </div>
          <div className="mt" style={{ textAlign: 'center' }}>
            <div className="small muted bold">LUCRO POR UNIDADE</div>
            <div className="big" style={{ color: c.unitProfit >= 0 ? 'var(--green)' : 'var(--red)' }}><AnimatedNumber value={c.unitProfit} format={brl} /></div>
            <Badge tone={c.realMargin >= 40 ? 'green' : c.realMargin >= 20 ? '' : 'red'}>Margem real {pct(c.realMargin)} · markup {pct(c.markup)}</Badge>
          </div>
          <div className="kv mt">
            <div><small>Faturamento da receita</small><b>{brl(c.batchRevenue)}</b></div>
            <div><small>Lucro da receita</small><b className={c.batchProfit >= 0 ? 'green' : 'red'}>{brl(c.batchProfit)}</b></div>
          </div>

          <div className="section-title" style={{ marginTop: 16 }}>🔮 Simular produção</div>
          <Field label={`Quantas ${r.yieldLabel || 'unidades'} quer fazer?`}><NumInput value={sim} onChange={setSim} placeholder="Ex.: 100" /></Field>
          {simQty > 0 && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="small mt">
              {simNeeds.map(({ ing, need }) => (
                <div key={ing.id} className="line2" style={{ padding: '3px 0' }}>
                  <span>{ing.name}</span>
                  <b className={need > Number(ing.stock) ? 'red' : ''}>{fmtQty(need, baseOf(ing.packUnit))}</b>
                </div>
              ))}
              <div className="line2 total"><span>Custo total</span><span>{brl(c.unitCost * simQty)}</span></div>
              <div className="line2"><span>Venda total</span><b>{brl(c.price * simQty)}</b></div>
              <div className="tiny muted">Em vermelho: falta estoque.</div>
            </motion.div>
          )}
        </div>
      </div>
      {newIng && <IngredientForm open onClose={() => setNewIng(false)} />}
      {fixIng && <IngredientForm open initial={fixIng} onClose={() => setFixIng(null)} />}
      {newCat && <CategoryForm onClose={(cat) => { setNewCat(false); if (cat?.id) setR((x) => ({ ...x, categoryId: cat.id, emoji: x.items.length ? x.emoji : cat.emoji })) }} />}
    </Modal>
  )
}

export default function Doces({ params }) {
  const { state, upsert, notify } = useStore()
  const { recipes, categories, ingredients, settings } = state
  const [cat, setCat] = useState(params?.cat || 'todas')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)

  const list = useMemo(() => recipes
    .filter((r) => cat === 'todas' || r.categoryId === cat || (cat === 'sem' && !categories.some((c) => c.id === r.categoryId)))
    .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name)), [recipes, cat, q, categories])

  const duplicate = (r, e) => {
    e.stopPropagation()
    upsert('recipes', { ...r, id: uid(), name: `${r.name} (cópia)`, items: r.items.map((it) => ({ ...it, id: uid() })) })
    notify('Receita duplicada')
  }

  return (
    <>
      <PageHead title="Doces & Receitas" emoji="🧁" subtitle="Fichas técnicas com custo de cada ingrediente, rendimento e preço de venda.">
        <div className="search"><Search size={17} /><input className="input" placeholder="Buscar doce..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Btn icon={Plus} onClick={() => setEditing({})}>Novo doce</Btn>
      </PageHead>
      <div className="mb">
        <Chips scroll id="cat" value={cat} onChange={setCat} options={[
          { value: 'todas', label: `Todas (${recipes.length})` },
          ...categories.map((c) => ({ value: c.id, label: `${c.emoji} ${c.name} (${recipes.filter((r) => r.categoryId === c.id).length})` })),
          ...(recipes.some((r) => !categories.some((c) => c.id === r.categoryId)) ? [{ value: 'sem', label: 'Sem categoria' }] : []),
        ]} />
      </div>
      {list.length === 0 ? (
        <Card><Empty title="Nenhum doce encontrado" text="Crie a ficha técnica do seu primeiro doce." action={<Btn icon={Plus} onClick={() => setEditing({})}>Novo doce</Btn>} /></Card>
      ) : (
        <motion.div layout className="grid g3">
          <AnimatePresence mode="popLayout">
            {list.map((r, i) => {
              const c = recipeCost(r, ingredients, settings, recipes)
              const cc = categories.find((x) => x.id === r.categoryId)
              const missing = c.lines.some((l) => l.missing)
              return (
                <Card key={r.id} i={i} hover layout exit={{ opacity: 0, scale: 0.85 }} className="sweet-card" onClick={() => setEditing(r)}>
                  <div className="row">
                    <motion.div className="emoji-tile" style={{ background: (cc?.color || '#f7dc6f') + 'aa' }} whileHover={{ scale: 1.15, rotate: 10 }}>{r.emoji || cc?.emoji}</motion.div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 style={{ margin: 0, fontSize: 17 }}>{r.name}</h3>
                      <div className="small muted">{cc ? `${cc.emoji} ${cc.name}` : 'Sem categoria'}{r.isBase && <> · <Badge tone="purple">🥣 recheio</Badge></>}{!r.isBase && r.hidden && <> · <Badge tone="gray">fora do cardápio</Badge></>}</div>
                    </div>
                    <IconBtn icon={CopyPlus} title="Duplicar" onClick={(e) => duplicate(r, e)} />
                  </div>
                  <div className="row between">
                    {r.isBase ? (
                      <div>
                        <div className="tiny muted bold">CUSTO POR 100 g</div>
                        <div className="price">{brl(c.costPerGram * 100)}</div>
                      </div>
                    ) : (
                      <div>
                        <div className="tiny muted bold">PREÇO / UNIDADE</div>
                        <div className="price">{brl(c.price)}</div>
                      </div>
                    )}
                    {r.isBase
                      ? <Badge tone="purple">{num(c.weight, 0)} g por receita</Badge>
                      : <Badge tone={c.realMargin >= 40 ? 'green' : c.realMargin >= 20 ? '' : 'red'}>Lucro {pct(c.realMargin)}</Badge>}
                  </div>
                  <div className="kv">
                    <div><small>Custo/un.</small><b>{brlFine(c.unitCost)}</b></div>
                    <div><small>Lucro/un.</small><b className="green">{brl(c.unitProfit)}</b></div>
                    <div><small>Rende</small><b>{r.yield} {r.yieldLabel}</b></div>
                    <div><small><Timer size={11} style={{ verticalAlign: -1 }} /> Preparo</small><b>{r.prepMinutes || 0} min</b></div>
                  </div>
                  <div className="compo" title="Composição do custo">
                    {[[c.ingredientsCost, 'var(--honey)'], [c.packagingCost, '#f4b6a6'], [c.laborCost, '#bcd8f0'], [c.overheadCost + c.extraCost, '#c9e4c5']].map(([v, col], k) => (
                      <motion.div key={k} initial={{ width: 0 }} animate={{ width: `${c.total > 0 ? (v / c.total) * 100 : 0}%` }} transition={{ delay: 0.2 + k * 0.1, duration: 0.6 }} style={{ background: col }} />
                    ))}
                  </div>
                  <div className="tiny muted">{r.items.length} itens na ficha · custo total {brl(c.total)}{missing && <span className="red"> · ⚠️ ingrediente removido</span>}{c.incomplete && <span className="red bold"> · ⚠️ ingrediente sem preço</span>}</div>
                </Card>
              )
            })}
          </AnimatePresence>
        </motion.div>
      )}
      {editing && <RecipeEditor initial={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </>
  )
}
