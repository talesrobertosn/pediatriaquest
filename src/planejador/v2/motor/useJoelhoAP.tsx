import { useEffect, useRef, useState } from 'react'
import { ativo } from '../../ativos'
import { A, L, janelaAP, type Centro, type Centros, type Filme } from '../../nucleo/motor/joelhoAP'
import { nomeMarco } from '../../modulos/nomesMarcos'
import type { Vec } from '../../nucleo/geometria'
import type { Ferramenta } from '../Tela'
import type { PedidoJoelho } from './joelhoAP.worker'

type Imagem = { url: string; w: number; h: number }

/** Lê os pixels no navegador. A análise não põe pontos no histórico sem confirmação. */
export function useJoelhoAP(rx: Imagem | null, filme: Filme, postos: ReadonlySet<string>, alvo: string | undefined, aceitar: (id: Centro, p: Vec) => void) {
  const [resultado, definir] = useState<Centros | null>(null)
  const [lendo, ler] = useState(false)
  const [erro, falhou] = useState(false)
  const [lado, escolher] = useState('')
  const atual = useRef<AbortController | null>(null)
  const j = rx && janelaAP(filme, rx.w, rx.h)
  useEffect(() => {
    definir(null)
    falhou(false)
    ler(false)
    escolher('')
    return () => atual.current?.abort()
  }, [rx?.url, filme])
  const iniciar = async () => {
    if (!rx || !j || !lado || atual.current) return
    const controle = atual.current = new AbortController()
    let worker: Worker | undefined
    const limite = setTimeout(() => finalizar(null), 90000)
    controle.signal.onabort = () => {
      clearTimeout(limite)
      worker?.terminate()
      atual.current = null
    }
    const finalizar = (res: Centros | null) => {
      if (controle.signal.aborted) return
      definir(res)
      falhou(!res)
      ler(false)
      controle.abort()
    }
    ler(true)
    definir(null)
    falhou(false)
    try {
      const im = new Image()
      im.src = rx.url
      await im.decode()
      if (controle.signal.aborted) return
      const tela = document.createElement('canvas')
      tela.width = L
      tela.height = A
      const ctx = tela.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      const espelho = lado === 'direita'
      if (espelho) { ctx.translate(L, 0); ctx.scale(-1, 1) }
      ctx.drawImage(im, 0, j.y, L, j.altura)
      const { data } = ctx.getImageData(0, 0, L, A)
      const imagem = new Float32Array(L * A)
      for (let i = 0; i < imagem.length; ++i) imagem[i] = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 765
      worker = new Worker(new URL('./joelhoAP.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = e => finalizar(e.data)
      worker.onerror = worker.onmessageerror = () => finalizar(null)
      worker.postMessage({ base: new URL(ativo('modelos/'), location.origin).href, imagem, filme, espelho, w: rx.w, h: rx.h } satisfies PedidoJoelho, [imagem.buffer])
    } catch { finalizar(null) }
  }
  const sugestoes: Centros = {}
  for (const id of Object.keys(resultado ?? {}) as Centro[]) if (!postos.has(id)) sugestoes[id] = resultado![id]
  const ids = (Object.keys(sugestoes) as Centro[]).filter(id => id === alvo)
  // O comando do painel e o atalho do #1507 conduzem à análise do joelho.
  // Nunca iniciam leitura sem a escolha explícita do lado da fíbula.
  const grupo = useRef<HTMLDivElement>(null)
  const item: Ferramenta = { id: 'medir-sozinho', rot: 'Medir sozinho', icone: 'varinha', destaque: true,
    selo: 'conferir', dica: 'Ir à análise do joelho em AP (M)' }
  const aoEscolher = (id: string) => {
    const el = grupo.current
    if (!el || id !== item.id) return
    const alvo = el.querySelector<HTMLElement>('select:not(:disabled), button:not(:disabled)') ?? el
    alvo.focus()
    alvo.scrollIntoView({ block: 'nearest' })
  }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'm') return
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open], [aria-modal="true"]')) return
      aoEscolher('medir-sozinho')
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])
  const painel = (pronto: boolean) => <div className="v-auto v-medir" ref={grupo} tabIndex={-1} role="group" aria-label="Medir sozinho" aria-live="polite">
    <div><b>Medir sozinho · Joelho AP</b> <span className="v-conferir">conferir</span></div>
    {!rx || pronto ? <p className="v-nota">{!rx ? 'Abra uma radiografia própria em AP para sugerir os centros.' : 'Todos os pontos foram marcados. Arraste para ajustar.'}</p> : <>
    <p className="v-nota">{filme === 'curto'
      ? 'Use uma AP em carga de um joelho, com a articulação centralizada. Sem quadril e tornozelo, o eixo mecânico é estimado.'
      : 'Use uma panorâmica AP em carga de uma perna, da cabeça femoral ao tornozelo, com a patela para a frente.'}</p>
    {!j ? <p className="v-nota">O formato não corresponde ao recorte esperado. Marque manualmente.</p> : <>
      <label style={{ display: 'grid', gap: 6 }}>Na imagem, a fíbula está
        <select disabled={lendo} value={lado} onChange={e => { escolher(e.target.value); definir(null); falhou(false) }}>
          <option value="">Escolha o lado</option>
          <option value="esquerda">À esquerda</option>
          <option value="direita">À direita</option>
        </select>
      </label>
      {lendo ? <button type="button" className="v-btn borda" onClick={() => { atual.current?.abort(); ler(false) }}>Cancelar análise</button>
        : !resultado ? <button type="button" disabled={!lado} className="v-btn borda" onClick={iniciar}>Sugerir centros</button>
          : ids.length ? <>
            <p className="v-nota">Confira o alvo numerado. Arraste para corrigir ou confirme abaixo.</p>
            {filme === 'panoramica' && <p className="v-nota">A rede errou mais na cabeça femoral e no tornozelo. Amplie para conferir antes de medir o eixo.</p>}
            {ids.map(id => <button type="button" className="v-btn borda" style={{ whiteSpace: 'normal', minHeight: 40, height: 'auto' }} key={id} onClick={() => aceitar(id, sugestoes[id]!)}>Confirmar {nomeMarco(id)}</button>)}
          </> : <p className="v-nota">Sem sugestão para o ponto atual. {Object.keys(sugestoes).length ? 'Há sugestões nas outras medidas.' : 'Complete a marcação manualmente.'}</p>}
      {erro && <p role="alert">Não foi possível analisar. Continue manualmente ou tente de novo.</p>}
      <p className="v-nota">Análise local experimental · regra do modelo, sem fonte. <a href={ativo('creditos/joelho.txt')} target="_blank" rel="noreferrer">Créditos da U-Net</a></p>
    </>}
    </>}
  </div>
  return { painel, sugestoes, item, aoEscolher }
}
