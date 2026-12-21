import { createContext, useContext, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { ativo } from '../../ativos'
import type { Vec } from '../../nucleo/geometria'
import { tamanhoMedSam } from '../../nucleo/motor/medsam'
import type { PedidoMedSam, ResultadoMedSam } from './medsam.worker'
import './medsam.css'

export const MarcacaoAtiva = createContext('')
type Imagem = { fonte: CanvasImageSource | string; x: number; y: number; w: number; h: number }
type Props = {
  caixa: RefObject<HTMLDivElement>
  svg?: { x: number; y: number; w: number; h: number }
  tela?: { imagem: { fonte: CanvasImageSource; w: number; h: number }; matriz: DOMMatrix2DInit }
  oculto?: boolean
}
type Fase = 'livre' | 'escolher' | 'baixar' | 'ler' | 'conferir' | 'fixo' | 'abster' | 'erro' | 'fora'

// Ler exclusivamente a radiografia de origem. As linhas visíveis, rótulos e implantes nunca entram no modelo.
function imagens(caixa: HTMLDivElement): Imagem[] {
  const elementos = caixa.querySelectorAll<SVGImageElement>(':scope > svg[viewBox] image')
  return Array.from(elementos, el => ({
    fonte: el.href.baseVal, x: el.x.baseVal.value, y: el.y.baseVal.value,
    w: el.width.baseVal.value, h: el.height.baseVal.value,
  }))
}

async function pixels(img: Imagem, w: number, h: number) {
  let fonte = img.fonte
  if (typeof fonte === 'string') {
    const url = new URL(fonte, location.href)
    if (url.origin !== location.origin && url.protocol !== 'data:') throw Error('Imagem externa')
    const rx = new Image()
    rx.src = fonte
    await rx.decode()
    fonte = rx
  }
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')!
  ctx.drawImage(fonte, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h).data
}

export function ContornoMedSam(props: Props) {
  const chave = useContext(MarcacaoAtiva)
  return chave && <Assistencia key={chave} {...props} />
}

function Assistencia({ caixa, svg, tela, oculto }: Props) {
  const [fase, mudar] = useState<Fase>('livre')
  const [guia, exibir] = useState<{ caminho: string; img: Imagem; w: number; h: number }>()
  const atividade = useRef<{ worker: Worker; fonte: Imagem['fonte']; prazo?: number }>()
  const inicio = useRef<Vec | null>(null)
  const aguardando = fase === 'escolher' || fase === 'fora'
  const rodando = fase === 'baixar' || fase === 'ler'
  function liberar() {
    const atual = atividade.current
    atividade.current = undefined
    clearTimeout(atual?.prazo)
    atual?.worker.terminate()
  }
  function fechar() {
    liberar()
    mudar('livre')
    exibir(undefined)
  }

  useEffect(() => {
    fechar()
    const el = caixa.current?.querySelector(':scope > svg[viewBox]')
    // Trocar de incidência ou substituir o arquivo, inclusive por um de mesmo tamanho, invalida a codificação.
    const observar = new MutationObserver(registros => {
      if (registros.some(r => r.target instanceof SVGImageElement ||
        [...r.addedNodes, ...r.removedNodes].some(n => n instanceof Element && (n.matches('image') || n.querySelector('image'))))) fechar()
    })
    if (el) observar.observe(el, { subtree: true, attributes: true, childList: true, attributeFilter: ['href', 'x', 'y', 'width', 'height'] })
    return () => { observar.disconnect(); liberar() }
  }, [caixa, tela?.imagem.fonte])
  useEffect(() => {
    if (fase === 'livre') return
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') fechar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [fase])

  async function processar(img: Imagem, local: Vec) {
    const { w, h } = tamanhoMedSam(img.w, img.h)
    const ponto = { x: (local.x - img.x) * w / img.w, y: (local.y - img.y) * h / img.h }
    const reutilizar = atividade.current?.fonte === img.fonte
    if (!reutilizar) liberar()
    mudar(reutilizar ? 'ler' : 'baixar')
    try {
      const atual = atividade.current ??= {
        worker: new Worker(new URL('./medsam.worker.ts', import.meta.url), { type: 'module' }), fonte: img.fonte,
      }
      const falha = () => {
        if (atividade.current !== atual) return
        liberar()
        mudar('erro')
      }
      atual.prazo = window.setTimeout(falha, 600000)
      atual.worker.onerror = atual.worker.onmessageerror = falha
      atual.worker.onmessage = ({ data }: MessageEvent<ResultadoMedSam>) => {
        if (atividade.current !== atual) return
        if (data.tipo === 'erro') return falha()
        if (data.tipo === 'imagem') return mudar('ler')
        clearTimeout(atual.prazo)
        if (!data.caminho) return mudar('abster')
        exibir({ caminho: data.caminho, img, w, h })
        mudar('conferir')
      }
      const rgba = reutilizar ? undefined : await pixels(img, w, h).catch(() => undefined)
      if (atividade.current !== atual) return
      if (!reutilizar && !rgba) return falha()
      const base = new URL(ativo('modelos/'), location.origin).href
      atual.worker.postMessage({ base, rgba, w, h, ponto } satisfies PedidoMedSam, rgba ? [rgba.buffer] : [])
    } catch {
      liberar()
      mudar('erro')
    }
  }
  function escolher(e: PointerEvent<HTMLDivElement>) {
    const ref = inicio.current
    inicio.current = null
    const el = caixa.current
    if (!ref || !el || Math.hypot(e.clientX - ref.x, e.clientY - ref.y) > 6) return
    const rect = el.getBoundingClientRect()
    const p = new DOMPoint(e.clientX - rect.left, e.clientY - rect.top)
    const matriz = tela ? DOMMatrix.fromMatrix(tela.matriz) : el.querySelector<SVGSVGElement>(':scope > svg[viewBox]')?.getScreenCTM()
    if (!matriz) return mudar('erro')
    const local = (tela ? p : new DOMPoint(e.clientX, e.clientY)).matrixTransform(matriz.inverse())
    const lista = tela ? [{ ...tela.imagem, x: 0, y: 0 }] : imagens(el)
    const img = lista.find(i => local.x >= i.x && local.x < i.x + i.w && local.y >= i.y && local.y < i.y + i.h)
    if (!img) return mudar('fora')
    void processar(img, local)
  }
  const mensagens: Partial<Record<Fase, string>> = {
    escolher: 'Clique no centro da estrutura.',
    fora: 'Clique dentro da radiografia.',
    baixar: 'Carregando o MedSAM…',
    ler: 'Buscando o contorno… Você pode marcar à mão enquanto espera.',
    conferir: 'Conferir · A linha acompanha a estrutura?',
    fixo: 'Guia visual ativo · Marque à mão.',
    abster: 'Contorno incerto. Tente outro ponto ou marque à mão.',
    erro: 'MedSAM indisponível. Continue à mão.',
  }
  if (oculto) return null
  return <>
    {aguardando && <div className="ms-alvo"
      onPointerDown={e => { inicio.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null }}
      onPointerCancel={() => { inicio.current = null }} onPointerUp={escolher} />}
    {guia && <svg aria-hidden="true" className="ms-contorno" viewBox={svg && `${svg.x} ${svg.y} ${svg.w} ${svg.h}`}>
      <g transform={tela && DOMMatrix.fromMatrix(tela.matriz).toString()}>
        <g transform={`translate(${guia.img.x} ${guia.img.y}) scale(${guia.img.w / guia.w} ${guia.img.h / guia.h})`}>
          {['#102332', '#5cffe6'].map((cor, i) => <path key={cor} d={guia.caminho} fill="none" stroke={cor}
            strokeWidth={i ? 2 : 4} vectorEffect="non-scaling-stroke" strokeLinecap="round" />)}
        </g>
      </g>
    </svg>}
    <div className="ms-ferramenta">
      {fase === 'livre'
        ? <button type="button" title="Guia visual experimental com o MedSAM" onClick={() => mudar('escolher')}>Contornar com IA</button>
        : <>
          <span role="status">{mensagens[fase]}
            {aguardando && <small>Imagem local. Modelos de 106 MB. O uso de memória pode passar de 2 GB.</small>}
            {fase === 'conferir' && <small>Regra do modelo, sem fonte. Apenas guia visual.</small>}
          </span>
          {fase === 'conferir' && <button type="button" className="ms-confirmar" onClick={() => { liberar(); mudar('fixo') }}>Usar como guia</button>}
          {(fase === 'conferir' || fase === 'abster' || fase === 'erro') &&
            <button type="button" onClick={() => { exibir(undefined); mudar('escolher') }}>Outro ponto</button>}
          <button type="button" onClick={fechar}>{fase === 'fixo' ? 'Remover guia' : rodando || aguardando ? 'Cancelar' : 'Descartar'}</button>
          {aguardando && <a href={ativo('creditos/medsam.txt')} target="_blank" rel="noreferrer">MedSAM</a>}
        </>}
    </div>
  </>
}
