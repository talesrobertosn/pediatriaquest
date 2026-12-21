import { lazy, useEffect, useState } from 'react'
import { ferramentaPorId, ferramentas, type Ferramenta } from '../../nucleo/registro'
import { SITE } from '../config'
import { href } from '../util/rotas'
import { FormularioFerramenta } from './FormularioFerramenta'
import './ferramentas.css'

const NaoEncontrada = lazy(() => import('../paginas/Apoio').then(({ NaoEncontrada }) => ({ default: NaoEncontrada })))

/**
 * Regra do dono (21/12/2026): nenhuma calculadora foi revisada pela pediatra. Enquanto isso, o aviso fica
 * fixo e visível em toda tela desta seção. Só sai quando a ferramenta estiver com `revisao: "aprovada"`.
 */
export const AVISO_TESTE = 'Versão de teste. Ainda não revisada pela pediatra: não usar com paciente.'

function AvisoTeste() {
  return <p className="ferr-aviso-teste" role="note"><strong>{AVISO_TESTE}</strong></p>
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** A lista (#/calculadoras). Tudo vem do registro: nome, grupo, descrição, público e origem. */
function Lista() {
  const [busca, setBusca] = useState('')
  const termo = semAcento(busca.trim())
  const visiveis = ferramentas.filter((f) => !termo || semAcento(`${f.nome} ${f.grupo} ${f.descricao}`).includes(termo))
  const grupos = [...new Set(visiveis.map((f) => f.grupo))]
  const origens = [...new Map(ferramentas.map((f) => [f.origem.projeto, f.origem])).values()]
  return (
    <article className="ferr-pagina">
      <AvisoTeste />
      <header className="ferr-cabeca">
        <span className="ped-heroi__rotulo">Ferramentas de plantão</span>
        <h1>Calculadoras</h1>
        <p>Escores, regras e contas do dia a dia da pediatria. Abertas, sem cadastro.</p>
      </header>
      <div className="ferr-campo ferr-busca">
        <label htmlFor="ferr-busca">Buscar calculadora</label>
        <input id="ferr-busca" className="entrada" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" />
        <p className="ferr-ajuda" aria-live="polite">
          {visiveis.length === 0 ? 'Nenhuma calculadora com esse nome.' : visiveis.length === 1 ? '1 calculadora' : `${visiveis.length} calculadoras`}
        </p>
      </div>
      {grupos.map((g) => (
        <section className="ferr-grupo" key={g}>
          <h2>{g}</h2>
          <ul className="ferr-grade">
            {visiveis.filter((f) => f.grupo === g).map((f) => (
              <li key={f.id}>
                <a className="ferr-cartao" href={href(`/calculadoras/${f.id}`)}>
                  <strong>{f.nome}</strong>
                  <span>{f.descricao}</span>
                  <small>{f.publico}</small>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="ferr-grupo ferr-creditos">
        <h2>De onde vêm as contas</h2>
        <p>As contas são feitas por motores de código aberto, copiados como vieram, com a licença de cada um. Os autores não são parceiros nem revisores do {SITE.nome}.</p>
        <ul>
          {origens.map((o) => <li key={o.projeto}>{o.projeto}, licença {o.licenca}</li>)}
        </ul>
      </section>
    </article>
  )
}

/** Uma ferramenta (#/calculadoras/<id>): formulário, resultado, método, cuidado e origem. */
function Pagina({ ferramenta: f }: { ferramenta: Ferramenta }) {
  useEffect(() => { document.title = `${f.nome} | Calculadoras | ${SITE.nome}` }, [f])
  return (
    <article className="ferr-pagina ferr-pagina--estreita">
      <AvisoTeste />
      <header className="ferr-cabeca">
        <p className="ferr-migalha"><a href={href('/calculadoras')}>Calculadoras</a> · {f.grupo}</p>
        <h1>{f.nome}</h1>
        <p>{f.descricao}</p>
        <small>{f.publico}</small>
      </header>
      <FormularioFerramenta key={f.id} ferramenta={f} />
      <section className="ferr-detalhes">
        <h2>Como é calculado</h2>
        {f.metodo && <p>{f.metodo}</p>}
        <h2>Cuidado</h2>
        <p>{f.cuidado}</p>
        <h2>Origem</h2>
        <p>
          Motor de cálculo: {f.origem.projeto}, licença {f.origem.licenca}. Revisão clínica: {f.revisao === 'aprovada' ? 'aprovada' : 'pendente'}.
        </p>
      </section>
    </article>
  )
}

/** A seção Calculadoras. O registro (nucleo/registro.ts) é a única fonte da lista: ferramenta nova entra por lá. */
export function Calculadoras({ segmentos }: { segmentos: string[] }) {
  const id = segmentos[1]
  if (!id) return <Lista />
  const ferramenta = segmentos.length === 2 ? ferramentaPorId(id) : undefined
  return ferramenta ? <Pagina ferramenta={ferramenta} /> : <NaoEncontrada />
}
