import { useMemo, useState } from 'react'
import type { Entrada, Ferramenta, Valores } from '../../nucleo/registro'

type Valor = Valores[string]

/** Número digitado no padrão brasileiro (vírgula ou ponto). Vazio vira "sem valor"; texto que não é número vira NaN. */
const lerNumero = (bruto: string): number | undefined => {
  const limpo = bruto.trim().replace(',', '.')
  if (limpo === '') return undefined
  return /^-?\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : Number.NaN
}

function Campo({ entrada, valor, erro, mudar }: { entrada: Entrada; valor: Valor; erro: string | undefined; mudar: (v: Valor) => void }) {
  const id = `campo-${entrada.id}`
  const rotulo = entrada.rotulo + (entrada.unidade ? ` (${entrada.unidade})` : '') + (entrada.opcional ? ' (opcional)' : '')
  const [texto, setTexto] = useState('')
  const [tocado, setTocado] = useState(false)
  const descricao = [entrada.ajuda ? `${id}-ajuda` : '', erro && tocado ? `${id}-erro` : ''].filter(Boolean).join(' ') || undefined

  if (entrada.tipo === 'simnao') {
    return (
      <fieldset className="ferr-campo ferr-campo--simnao">
        <legend>{rotulo}</legend>
        <div className="ferr-simnao">
          {([['Não', false], ['Sim', true]] as const).map(([nome, v]) => (
            // Campo opcional: tocar de novo na resposta marcada desfaz a escolha.
            <button key={nome} type="button" aria-pressed={valor === v} onClick={() => mudar(entrada.opcional && valor === v ? undefined : v)}>{nome}</button>
          ))}
        </div>
        {entrada.ajuda && <p className="ferr-ajuda">{entrada.ajuda}</p>}
      </fieldset>
    )
  }

  if (entrada.tipo === 'escolha') {
    return (
      <div className="ferr-campo">
        <label htmlFor={id}>{rotulo}</label>
        <select id={id} className="selecao" value={typeof valor === 'string' ? valor : ''} aria-describedby={entrada.ajuda ? `${id}-ajuda` : undefined} onChange={(e) => mudar(e.target.value || undefined)}>
          <option value="">Escolha</option>
          {(entrada.opcoes ?? []).map((o) => (
            <option key={o.id} value={o.id}>{o.rotulo}{o.pontos === undefined ? '' : ` (${o.pontos})`}</option>
          ))}
        </select>
        {entrada.ajuda && <p className="ferr-ajuda" id={`${id}-ajuda`}>{entrada.ajuda}</p>}
      </div>
    )
  }

  return (
    <div className="ferr-campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        className="entrada"
        type="text"
        inputMode={entrada.inteiro ? 'numeric' : 'decimal'}
        autoComplete="off"
        value={texto}
        aria-invalid={Boolean(erro && tocado)}
        aria-describedby={descricao}
        onChange={(e) => {
          setTexto(e.target.value)
          mudar(lerNumero(e.target.value))
        }}
        onBlur={() => setTocado(true)}
      />
      {entrada.ajuda && <p className="ferr-ajuda" id={`${id}-ajuda`}>{entrada.ajuda}</p>}
      {erro && tocado && <p className="ferr-erro" id={`${id}-erro`}>{erro}</p>}
    </div>
  )
}

/**
 * Formulário e resultado de uma ferramenta do registro (nucleo/registro.ts).
 * A tela não faz conta nenhuma: entrega os valores a `ferramenta.calcular` e mostra o que voltar.
 */
export function FormularioFerramenta({ ferramenta }: { ferramenta: Ferramenta }) {
  const [valores, setValores] = useState<Valores>({})
  const resultado = useMemo(() => ferramenta.calcular(valores), [ferramenta, valores])
  const faltam = ferramenta.entradas.filter((e) => !e.opcional && valores[e.id] === undefined).length

  return (
    <div className="ferr-ferramenta">
      <form className="ferr-form" onSubmit={(e) => e.preventDefault()} noValidate>
        {ferramenta.entradas.map((e) => (
          <Campo
            key={e.id}
            entrada={e}
            valor={valores[e.id]}
            erro={valores[e.id] === undefined ? undefined : resultado.erros[e.id]}
            mudar={(v) => setValores((antes) => ({ ...antes, [e.id]: v }))}
          />
        ))}
      </form>
      <section className={`ferr-resultado${resultado.ok ? ' ferr-resultado--pronto' : ''}`} aria-live="polite" aria-label="Resultado">
        <h2>Resultado</h2>
        {resultado.ok ? (
          <>
            <dl className="ferr-linhas">
              {resultado.linhas.map((l) => (
                <div key={l.rotulo}>
                  <dt>{l.rotulo}</dt>
                  <dd>{l.valor}{l.unidade ? <small> {l.unidade}</small> : null}</dd>
                </div>
              ))}
            </dl>
            {resultado.interpretacao && <p className="ferr-interpretacao">{resultado.interpretacao}</p>}
            {resultado.avisos.filter((aviso) => aviso !== ferramenta.cuidado).map((aviso) => <p key={aviso}>{aviso}</p>)}
            {resultado.criterios && resultado.criterios.length > 0 && (
              <ul>{resultado.criterios.map((c) => <li key={c}>{c}</li>)}</ul>
            )}
          </>
        ) : resultado.erros.geral && faltam === 0 ? (
          <p className="ferr-erro">{resultado.erros.geral}</p>
        ) : faltam > 0 ? (
          <p>{faltam === 1 ? 'Falta 1 campo.' : `Faltam ${faltam} campos.`}</p>
        ) : (
          <p>Corrija os campos marcados.</p>
        )}
      </section>
    </div>
  )
}
