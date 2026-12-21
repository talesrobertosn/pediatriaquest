import type { ReactNode } from 'react'
import { usarIndice } from '../dados/usarIndice'
import { ESPECIALIDADE } from '../especialidade'
import { Personagem } from '../especialidade/Personagem'
import { href } from '../util/rotas'

/**
 * Estado vazio honesto enquanto o acervo da especialidade não chega: diz o que está acontecendo e aponta o que
 * já funciona. Não cita número, data nem prova que ainda não foi conferida.
 */
export function AcervoEmPreparo({ pagina, comoTitulo = true, semAcoes = false }: { pagina?: string; comoTitulo?: boolean; semAcoes?: boolean }) {
  const { titulo, texto } = ESPECIALIDADE.acervoEmPreparo
  const Titulo = comoTitulo ? 'h1' : 'h2'
  return (
    <section className="ped-preparo" aria-live="polite">
      <Personagem quem="gigi" pose="cartaz" tamanho={120} />
      <Titulo>{titulo}</Titulo>
      <p>{texto}</p>
      {pagina && <p>{pagina} abre junto com as primeiras questões.</p>}
      {!semAcoes && <div className="ped-preparo__acoes">
        <a className="botao botao--principal" href={href('/')}>Voltar ao início</a>
        <a className="botao" href={href('/sobre')}>Conhecer o projeto</a>
      </div>}
    </section>
  )
}

/**
 * Portão das páginas que dependem do acervo. Com o índice vazio, mostra o estado "em preparo" no lugar da
 * página (que, sem questões, mostraria exemplos do Orto ou números de mentira). Com questões, some.
 */
export function PortaoAcervo({ pagina, children }: { pagina?: string; children: ReactNode }) {
  const { indice, carregando } = usarIndice()
  if (carregando) return <p className="so-leitor" role="status">Carregando</p>
  if (!indice || indice.questoes.length === 0) return <AcervoEmPreparo pagina={pagina} />
  return <>{children}</>
}
