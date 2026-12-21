import { lazy, Suspense, type CSSProperties } from 'react'
import { usarIndice } from '../dados/usarIndice'
import { ESPECIALIDADE } from '../especialidade'
import { href } from '../util/rotas'
import { AcervoEmPreparo } from './AcervoEmPreparo'
import { QuartoDaTurma } from './QuartoDaTurma'

// A página inicial herdada do Orto (cenário em pixel, vídeos, classificações) só desce quando há acervo.
const InicioHerdado = lazy(() => import('../paginas/Inicio').then(({ Inicio }) => ({ default: Inicio })))

/**
 * Página inicial do Ped na Fase 1: o que o site é, o que já dá para abrir e o estado do acervo.
 * A vitrine completa (docs do Ped, Parte 5, seção 5.2) entra quando houver questão de amostra, calculadoras
 * e a arte da casa. Enquanto isso, nada aqui promete o que ainda não existe.
 */
export function InicioPed() {
  const { indice, carregando } = usarIndice()
  const temAcervo = !!indice && indice.questoes.length > 0
  if (temAcervo) return <Suspense fallback={null}><InicioHerdado /></Suspense>

  return (
    <div className="ped-inicio">
      <section className="ped-heroi ped-heroi--quarto" aria-labelledby="ped-heroi-titulo">
        <div className="ped-heroi__texto">
        <span className="ped-heroi__rotulo">{ESPECIALIDADE.nome}</span>
        <h1 id="ped-heroi-titulo">Pediatria para a prova, uma questão de cada vez.</h1>
        <p>
          Um banco de questões de pediatria, com o gabarito da banca e o porquê de cada alternativa. O site está em
          construção: a casa já abre, e as questões entram no ar conforme são conferidas.
        </p>
        <div className="ped-heroi__acoes">
          <a className="botao botao--principal botao--grande" href={href('/sobre')}>Conhecer o projeto</a>
          <a className="botao botao--grande" href={ESPECIALIDADE.instagram} target="_blank" rel="noopener noreferrer">
            Acompanhar em @{ESPECIALIDADE.instagramUsuario}
          </a>
        </div>
        </div>
        <QuartoDaTurma />
      </section>

      {!carregando && <AcervoEmPreparo comoTitulo={false} semAcoes />}

      <section className="ped-secao" aria-labelledby="ped-provas">
        <h2 id="ped-provas">Provas que o acervo vai cobrir</h2>
        <ul className="ped-lista">
          {ESPECIALIDADE.provas.map((prova) => (
            <li key={prova.id}>
              <strong>{prova.curto}</strong>
              <span>{prova.descricao}{prova.banca ? ` ${prova.banca}.` : ''}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="ped-secao" aria-labelledby="ped-areas">
        <h2 id="ped-areas">Grandes áreas</h2>
        <ul className="ped-areas">
          {ESPECIALIDADE.areas.map((area) => (
            <li key={area.slug} className="ped-area" style={{ '--cor-area': area.cor } as CSSProperties}>{area.nome}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
