import { useRef, useState } from 'react'
import { Download, Upload, RotateCcw, Trash2, Save } from 'lucide-react'
import { useStore, sampleState, emptyState } from '../store'
import { Card, Btn, Field, NumInput, PageHead } from '../components/ui'
import { download, today, brl } from '../utils'

export default function Config() {
  const { state, setSettings, replace, notify } = useStore()
  const [f, setF] = useState(state.settings)
  const fileRef = useRef()
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v?.target ? v.target.value : v }))

  const save = () => { setSettings({ ...f, businessName: f.businessName.trim() || 'Te Gusta Doceria' }); notify('Configurações salvas!') }
  const importFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result)
        if (!data.ingredients || !data.recipes) throw new Error()
        replace(data)
        setF({ ...state.settings, ...data.settings })
        notify('Backup restaurado!')
      } catch { notify('Arquivo inválido') }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <>
      <PageHead title="Configurações" emoji="⚙️" subtitle="Valores padrão usados no cálculo de preços e dados do seu negócio." />
      <div className="grid g2">
        <Card i={0}>
          <h3>🏪 Seu negócio</h3>
          <div className="form-grid">
            <Field label="Nome da doceria"><input className="input" value={f.businessName} onChange={set('businessName')} /></Field>
            <Field label="Seu nome"><input className="input" value={f.ownerName} onChange={set('ownerName')} placeholder="Para a saudação do painel" /></Field>
            <Field label="WhatsApp da doceria"><input className="input" value={f.whatsapp} onChange={set('whatsapp')} placeholder="(11) 99999-9999" /></Field>
            <Field label="Meta de faturamento mensal (R$)"><NumInput value={f.monthlyGoal} onChange={set('monthlyGoal')} /></Field>
          </div>
        </Card>
        <Card i={1}>
          <h3>🧮 Precificação</h3>
          <div className="form-grid">
            <Field label="Valor da sua hora" hint="R$"><NumInput value={f.laborHour} onChange={set('laborHour')} /></Field>
            <Field label="Custos indiretos" hint="% padrão"><NumInput value={f.overheadPct} onChange={set('overheadPct')} /></Field>
            <Field label="Margem de lucro" hint="% padrão"><NumInput value={f.marginPct} onChange={set('marginPct')} /></Field>
          </div>
          <p className="small muted">
            <b>Dica:</b> valor da hora = quanto você quer ganhar por mês ÷ horas trabalhadas. Ex.: {brl(3000)} ÷ 150 h = {brl(20)}/h.
            Custos indiretos cobrem gás, energia, água e desgaste dos equipamentos.
          </p>
        </Card>
      </div>
      <div className="row mt"><Btn icon={Save} onClick={save}>Salvar configurações</Btn></div>

      <Card i={2} className="mt">
        <h3>💾 Backup dos dados</h3>
        <p className="small muted" style={{ marginTop: 0 }}>Os dados ficam salvos neste navegador. Faça backup regularmente ou para passar para outro aparelho.</p>
        <div className="actions">
          <Btn variant="ghost" icon={Download} onClick={() => download(`te-gusta-backup-${today()}.json`, JSON.stringify(state, null, 2))}>Exportar backup</Btn>
          <Btn variant="ghost" icon={Upload} onClick={() => fileRef.current.click()}>Importar backup</Btn>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={importFile} />
          <Btn variant="ghost" icon={RotateCcw} onClick={() => { if (confirm('Substituir tudo pelos dados de exemplo?')) { replace(sampleState()); notify('Dados de exemplo carregados') } }}>Carregar exemplos</Btn>
          <Btn variant="danger" icon={Trash2} onClick={() => { if (confirm('Apagar TODOS os dados? Esta ação não pode ser desfeita.')) { replace({ ...emptyState(), settings: state.settings }); notify('Dados apagados') } }}>Começar do zero</Btn>
        </div>
      </Card>
    </>
  )
}
