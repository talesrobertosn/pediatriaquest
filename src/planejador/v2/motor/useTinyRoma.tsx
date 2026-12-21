import { useEffect, useRef, useState } from 'react'
import { ativo } from '../../ativos'
import { A, L, type Proposta } from '../../nucleo/motor/tinyRoma'
import type { RxPropria } from '../arquivo'
import type { PedidoRoma } from './tinyRoma.worker'

async function cinza(url: string) {
  const im = new Image()
  im.src = url
  await im.decode()
  const tela = document.createElement('canvas')
  tela.width = L
  tela.height = A
  const ctx = tela.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, 0, 0, L, A)
  const { data } = ctx.getImageData(0, 0, L, A)
  const pixels = new Float32Array(L * A)
  for (let i = 0; i < pixels.length; i++) {
    const j = 4 * i
    pixels[i] = (data[j] + data[j + 1] + data[j + 2]) / 765
  }
  return pixels
}

export function useTinyRoma(rx: RxPropria | null) {
  const [resultado, definir] = useState<Proposta[] | null>(null)
  const [lendo, ler] = useState(false)
  const [erro, falhou] = useState(false)
  const ativoAgora = useRef<AbortController | null>(null)
  useEffect(() => {
    definir(null)
    falhou(false)
    ler(false)
    return () => ativoAgora.current?.abort()
  }, [rx])
  const iniciar = async () => {
    if (!rx || ativoAgora.current) return
    const controle = ativoAgora.current = new AbortController()
    let worker: Worker | undefined
    const cancelar = () => {
      clearTimeout(limite)
      worker?.terminate()
      ativoAgora.current = null
    }
    const limite = setTimeout(() => { controle.abort(); falhou(true); ler(false) }, 90000)
    controle.signal.onabort = cancelar
    const finalizar = (r: Proposta[] | null) => {
      if (controle.signal.aborted || ativoAgora.current !== controle) return
      definir(r)
      falhou(!r)
      ler(false)
      cancelar()
    }
    ler(true)
    falhou(false)
    try {
      const [referencia, imagem] = await Promise.all([cinza(ativo('casos/joelho-real-perfil-cc0.jpg')), cinza(rx.url)])
      if (controle.signal.aborted) return
      worker = new Worker(new URL('./tinyRoma.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = e => finalizar(e.data)
      worker.onerror = worker.onmessageerror = () => finalizar(null)
      worker.postMessage({ base: new URL(ativo('modelos/'), location.origin).href, referencia, imagem, w: rx.w, h: rx.h } satisfies PedidoRoma,
        [referencia.buffer, imagem.buffer])
    } catch { finalizar(null) }
  }
  const painel = rx && (!rx.incidencia || ['perfil', 'nao-sei'].includes(rx.incidencia)) &&
    <div className="v-auto v-medir" aria-live="polite">
      <div><b>Medir sozinho · Tiny RoMa</b> <span className="v-alvo-selo">conferir</span></div>
      <p className="v-nota">Use apenas um joelho em perfil. A análise experimental roda neste navegador. A radiografia fica no aparelho.</p>
      {lendo ? <button type="button" className="v-btn borda" onClick={() => { ativoAgora.current?.abort(); ler(false) }}>Cancelar análise</button>
        : resultado?.length ? <>
          <p className="v-nota">{resultado.length} de 10 pontos sugeridos. Confira cada alvo antes de aceitar ou arraste para corrigir.</p>
          <button type="button" className="v-btn borda" onClick={() => definir(null)}>Ocultar sugestões</button>
        </> : <>
          {erro && <p role="alert">Não foi possível executar o modelo. Marque os pontos manualmente ou tente de novo.</p>}
          {resultado && <p>Nenhuma correspondência consistente. Marque os pontos manualmente.</p>}
          <button type="button" className="v-btn primario" onClick={() => void iniciar()}>Medir sozinho com RoMa</button>
        </>}
      <details><summary>Créditos e limites</summary>
        <p className="v-nota">Tiny RoMa de Johan Edstedt e colaboradores, com XFeat da UFMG. Transferência de marcos inspirada no TruhnLab. A correspondência visual pode errar a anatomia. Critério de seleção experimental (regra do modelo, sem fonte).</p>
        <a href={ativo('creditos/roma.txt')} target="_blank" rel="noreferrer">Fontes e licenças</a>
      </details>
    </div>
  return { painel, pontos: new Map(resultado?.map(({ id, p }) => [id, p])), iniciar, lendo, disponivel: !!painel }
}
