import { useState } from 'react'
import { avisoEscala, conflitoLado, lados, pendente, preparo, type ChecklistPlano, type Escolhas, type Lado } from './plano'
import { baixarChecklist } from './pdf'
import './checklist.css'

export function Checklist({ titulo, plano, voltar }: { titulo: string; plano: ChecklistPlano; voltar: () => void }) {
  const [dados, definir] = useState<Escolhas>({ lado: plano.lado, reservas: plano.materiais.map(() => []), preparo: {} })
  const [erro, setErro] = useState(false)
  const conflito = conflitoLado(plano, dados.lado)
  const baixar = () => {
    try { baixarChecklist(titulo, plano, dados); setErro(false) } catch { setErro(true) }
  }
  return <section className="v-checklist">
    <h2>Checklist pré-operatório</h2>
    <p>{titulo} · Centro cirúrgico e empresa</p>
    <p>PDF de uma página, sem identificação do paciente. As escolhas valem apenas para esta exportação.</p>
    <label>Lado do procedimento
      <select value={dados.lado} disabled={!!plano.lado} onChange={e => definir({ ...dados, lado: e.target.value as Lado })}>
        {Object.entries(lados).map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
      </select>
    </label>
    {conflito && <p role="alert">Confirme o lado e confira a placa do plano. Os lados devem coincidir.</p>}
    <h3>Implantes e reservas</h3>
    <p className="s7-aviso">Conferir · {plano.medido ? 'Revise os tamanhos e a compatibilidade. Marque as reservas desejadas ou complete à mão.' : avisoEscala}</p>
    {plano.materiais.map((m,i) => <div key={i} className="s7-material">
      <b>{m.nome}</b> · {m.tamanho}
      <small>{m.referencia}</small>
      {m.reservas.length > 0 && <fieldset><legend>Reservas opcionais</legend>{m.reservas.map(r =>
        <label key={r}><input type="checkbox" checked={dados.reservas[i].includes(r)} onChange={e =>
          definir({ ...dados, reservas: dados.reservas.map((itens,j) => j !== i ? itens : e.target.checked ? [...itens,r] : itens.filter(t => t !== r)) })} /> {r}</label>)}</fieldset>}
    </div>)}
    <h3>Preparo da sala</h3>
    <div className="s7-preparo">{Object.entries(preparo).map(([nome,opcoes]) => <label key={nome}>{nome}
      <select value={dados.preparo[nome] ?? ''} onChange={e => definir({ ...dados, preparo: { ...dados.preparo, [nome]: e.target.value } })}>
        <option value="">{pendente}</option>{opcoes.map(t => <option key={t}>{t}</option>)}
      </select>
    </label>)}</div>
    {erro && <p role="alert">Não foi possível gerar uma página legível. Confira as reservas e tente novamente.</p>}
    <footer><button type="button" onClick={voltar}>Voltar</button>
      <button type="button" disabled={conflito} onClick={baixar}>Baixar checklist (PDF)</button></footer>
  </section>
}
