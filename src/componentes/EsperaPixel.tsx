import { arteDoOrtoLigada } from '../especialidade/arte'
import { Personagem } from '../especialidade/Personagem'
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { recurso } from '../config'
import '../estilos/componentes/EsperaPixel.css'

const carregarGato = () => import('./espera/GatoEspera')
// A coruja (30/11/2026) aparece em parte das esperas, num voo curto ou com o livro; desce só quando sorteada.
const CorujaPixel = lazy(() => import('../biblioteca/sala/CorujaPixel').then((m) => ({ default: m.CorujaPixel })))
const Dragao = lazy(() => import('./mascote/DragaoPixel').then((m) => ({ default: m.DragaoPixel })))
const Caveira = lazy(() => import('./mascote/Mascote').then((m) => ({ default: m.Mascote })))
const FRASES_CORUJA: Array<[string, 'voo-curto' | 'livro' | 'ampulheta' | 'osso' | 'prancheta' | 'luneta']> = [
  ['A coruja está a caminho…', 'voo-curto'],
  ['A coruja está buscando o livro…', 'livro'],
  ['Separando as questões na estante…', 'livro'],
  ['Virando a ampulheta…', 'ampulheta'],
  ['Conferindo a anatomia…', 'osso'],
  ['Organizando a lista de revisão…', 'prancheta'],
  ['Procurando a próxima questão…', 'luneta'],
]
const GatoEspera = lazy(() => carregarGato().then((m) => ({ default: m.GatoEspera })))
// O gato (código e folha) desce quando o aparelho fica ocioso, longe das requisições da página: na próxima espera,
// ele já está pronto e não disputa a rede com o conteúdo.
if (typeof window !== 'undefined' && arteDoOrtoLigada()) {
  const adiantar = () => { void carregarGato().then((m) => m.carregarFolhaCenas()).catch(() => undefined) }
  const ocioso = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ocioso) ocioso(adiantar, { timeout: 8000 }); else window.setTimeout(adiantar, 5000)
}

const FRASES_GUERREIRO = [
  'Aguardando a carroça…',
  'Afiando o fêmur…',
  'Abrindo os portões do castelo…',
  'Selando o cavalo…',
  'A coruja está a caminho…',
  'Polindo o escudo…',
  'Acendendo as tochas…',
  'A guarda está chegando…',
]

/** Só aparece se a espera passar disto: carregamento rápido não pisca uma tela de espera. */
const ATRASO_MS = 250
/** Em esperas longas, a frase muda de vez em quando (com as cenas). */
const semMovimento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A espera do site (conta carregando, página abrindo). Desde 31/10/2026 é o Gato Aventureiro: o gato laranja vive uma
 * pequena cena (dorme, brinca com o novelo, estuda, toma banho...) com uma frase temática, e o guerreiro de antes
 * continua aparecendo de vez em quando. Desde 30/11/2026, em cerca de uma espera a cada cinco, quem aparece é a coruja. Regras: nada aparece antes de 250 ms (nada de piscar), a espera nunca é
 * esticada para a cena terminar (o conteúdo chega, a espera some), o leitor de tela ouve só "Carregando" uma vez e
 * `acao` só aparece se a espera passar de 3 s.
 */
/** A espera do site. No Ped, sem os bichos do Orto: o personagem da casa (quando a arte chegar) e o que está carregando. */
export function EsperaPixel(props: { rotulo?: string; acao?: ReactNode; sorteioFixo?: number }) {
  return arteDoOrtoLigada() ? <EsperaDoOrto {...props} /> : <EsperaDaCasa {...props} />
}

function EsperaDaCasa({ rotulo = 'Carregando', acao }: { rotulo?: string; acao?: ReactNode }) {
  const [visivel, definirVisivel] = useState(false)
  const [demorou, definirDemorou] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => definirVisivel(true), ATRASO_MS); return () => window.clearTimeout(t) }, [])
  useEffect(() => {
    if (!acao) return
    const t = window.setTimeout(() => definirDemorou(true), 3000)
    return () => window.clearTimeout(t)
  }, [acao])
  return (
    <div className={'espera-pixel' + (visivel ? '' : ' espera-pixel--escondida')} role="status" aria-live="polite">
      <span className="so-leitor">{rotulo}</span>
      {visivel && <Personagem quem="tata" pose="correndo" tamanho={64} />}
      {visivel && <p className="espera-pixel__frase espera-pixel__frase--parada" aria-hidden="true">{rotulo}…</p>}
      {demorou && <div className="espera-pixel__acao">{acao}</div>}
    </div>
  )
}

function EsperaDoOrto({ rotulo = 'Carregando', acao, sorteioFixo }: { rotulo?: string; acao?: ReactNode; /** Só para prévias e testes (de 0,12 a 0,3 é a coruja). */ sorteioFixo?: number }) {
  const [visivel, definirVisivel] = useState(false)
  const [sorteio] = useState(() => sorteioFixo ?? Math.random())
  const [guerreiro, definirGuerreiro] = useState(() => sorteio < 0.12)
  const [coruja] = useState(() => (sorteio >= 0.12 && sorteio < 0.3 ? FRASES_CORUJA[Math.floor(Math.random() * FRASES_CORUJA.length)] : null))
  const dragao = sorteio >= 0.3 && sorteio < 0.4
  const caveira = sorteio >= 0.4 && sorteio < 0.5
  const [frase, definirFrase] = useState(() => dragao ? 'O dragão está de vigia…' : caveira ? 'Conferindo a radiografia…' :
    coruja?.[0] ?? FRASES_GUERREIRO[Math.floor(Math.random() * FRASES_GUERREIRO.length)])
  const [demorou, definirDemorou] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => definirVisivel(true), ATRASO_MS); return () => window.clearTimeout(t) }, [])
  useEffect(() => {
    if (!acao) return
    const t = window.setTimeout(() => definirDemorou(true), 3000)
    return () => window.clearTimeout(t)
  }, [acao])
  return (
    <div className={'espera-pixel' + (visivel ? '' : ' espera-pixel--escondida')} role="status" aria-live="polite">
      <span className="so-leitor">{rotulo}</span>
      {visivel && (guerreiro
        ? <><span className="espera-pixel__guerreiro" aria-hidden="true" style={{ backgroundImage: `url(${recurso('ranking/guerreiro.png')})` }} /><span className="espera-pixel__chao" aria-hidden="true" /></>
        : dragao || caveira ? <span className="espera-pixel__palco" aria-hidden="true">
            <Suspense fallback={null}>{dragao
              ? <Dragao estado="olhando" className="espera-pixel__dragao" />
              : <Caveira comportamento="raiox" falar={false} interativo={false} decorativo className="espera-pixel__caveira" />}</Suspense>
            <span className="espera-pixel__chao" />
          </span>
        : coruja ? <span className="espera-pixel__palco espera-pixel__palco--coruja" aria-hidden="true">
            <Suspense fallback={null}><CorujaPixel estado={coruja[1]} className="espera-pixel__coruja" /></Suspense>
            <span className="espera-pixel__chao" />
          </span>
        : <span className="espera-pixel__palco" aria-hidden="true">
            <Suspense fallback={null}><GatoEspera escala={2} aoMudarFrase={(f) => definirFrase(f)} aoFalhar={() => { definirGuerreiro(true); definirFrase(FRASES_GUERREIRO[Math.floor(Math.random() * FRASES_GUERREIRO.length)]) }} /></Suspense>
            <span className="espera-pixel__chao" />
          </span>)}
      {visivel && <p className={'espera-pixel__frase' + (semMovimento() ? ' espera-pixel__frase--parada' : '')} aria-hidden="true">{frase}</p>}
      {demorou && <div className="espera-pixel__acao">{acao}</div>}
    </div>
  )
}
