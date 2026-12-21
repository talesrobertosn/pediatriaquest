import { useState } from 'react'
import { CONQUISTAS } from '../../estado/conquistas'
import { AREAS_TREINO } from '../../dados/tipos'
import { href } from '../../util/rotas'
import { CorujaPixel } from '../../biblioteca/sala/CorujaPixel'
import { Medalha } from '../Medalha'
import { Icone } from '../Icone'
import '../../estilos/paginas/Passaporte.css'

/** Marca da encadernação. Livro aberto com a estrela de oito pontas do ex-líbris. */
export function ExLibris() {
  return <svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M32 2 59 15V43L32 62 5 43V15Z M32 6 55 17V41L32 57 9 41V17Z"/>
    <path d="m32 11 2 9 7 2-7 2-2 8-2-8-7-2 7-2Z" fill="currentColor" />
    <path d="M16 28q9 0 16 7 7-7 16-7v13q-10 0-16 7-6-7-16-7Z M32 35v13 M19 33l9 3 M19 37l9 3 M45 33l-9 3 M45 37l-9 3"/>
  </svg>
}
const n = (valor: number) => valor.toLocaleString('pt-BR')
const porFolha = 6
const folhas = Math.ceil(CONQUISTAS.length / porFolha)

export function Selos({ total }: { total: number }) {
  const obtidos = CONQUISTAS.filter(c => total >= c.minimo).length
  const [escolha, escolher] = useState<number | null>(null)
  const alvo = Math.min(obtidos, CONQUISTAS.length - 1)
  const indice = escolha ?? alvo
  const atual = CONQUISTAS[indice]
  const folha = Math.floor(indice / porFolha)
  const inicio = folha * porFolha
  const restantes = atual.minimo - total
  const ganho = restantes <= 0
  const treino = Math.min(restantes, 10)
  return <section className="ps-folha ps-selos" aria-label="Selos de questões" tabIndex={-1}>
    <div className="ps-rubrica"><span>Questões diferentes</span><span>{obtidos} de {CONQUISTAS.length}</span></div>
    <header className="ps-titulo">
      <h2>Meus selos</h2>
      <div className="ps-folhear">
        <button type="button" aria-label="Selos anteriores" disabled={!folha} onClick={()=>escolher(inicio-porFolha)}><Icone nome="esquerda" tamanho={15} /></button>
        <span>{folha + 1} / {folhas}</span>
        <button type="button" aria-label="Próximos selos" disabled={folha === folhas - 1} onClick={()=>escolher(inicio+porFolha)}><Icone nome="direita" tamanho={15} /></button>
      </div>
    </header>
    <div className="ps-colecao" key={folha}>
      {CONQUISTAS.slice(inicio, inicio + porFolha).map((c,i) => <button key={c.id} type="button"
        aria-label={c.rotulo + ' • ' + n(c.minimo) + ' questões • ' + (total >= c.minimo ? 'conquistado' : 'bloqueado')}
        aria-pressed={indice === inicio+i} data-ganho={total >= c.minimo} onClick={()=>escolher(inicio+i)}>
        <Medalha conquista={c} tamanho={64} bloqueada={total<c.minimo} />
        <span>{n(c.minimo)}{c.minimo <= total && <Icone nome="certo" tamanho={13}/>}</span>
      </button>)}
    </div>
    <div className="ps-escriva" aria-live="polite">
      <CorujaPixel estado={escolha === null ? 'anotando' : ganho ? 'carimbo' : 'apontando'} />
      <div><div className="ps-marco">
          <strong>{atual.rotulo}</strong>
          {indice === alvo
            ? <span>{ganho ? 'Coleção completa' : n(total) + ' / ' + n(atual.minimo)}</span>
            : <button type="button" onClick={() => escolher(null)}>{obtidos === CONQUISTAS.length ? 'Último selo' : 'Próximo selo'}</button>}
        </div>
        <p>{ganho ? 'Selo conquistado com ' + n(atual.minimo) + ' questões.' : restantes === 1 ? 'Falta uma questão diferente.' : 'Faltam ' + n(restantes) + ' questões diferentes.'}</p>
        <progress aria-label={'Progresso para ' + atual.rotulo} max={atual.minimo} value={Math.min(total,atual.minimo)} />
      </div>
    </div>
    <div className="ps-links">
      {ganho
        ? <a className="ps-ver" href={href('/conquistas?escolher=1')}><Icone nome="estrela" tamanho={15}/>Editar vitrine</a>
        : <a className="ps-ver" href={href(`/treinar?areas=${AREAS_TREINO.join(',')}&situacao=naoRespondidas&limite=${treino}`)}><Icone nome="alvo" tamanho={15}/>Treinar {treino} {treino === 1 ? 'nova' : 'novas'}</a>}
      <a className="ps-ver" href={href('/conquistas')}>Conquistas <Icone nome="direita" tamanho={14}/></a>
    </div>
  </section>
}
