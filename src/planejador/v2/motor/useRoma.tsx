import { useEffect, useRef, useState } from 'react'
import type { MarcoSugerido } from '../../nucleo/motor/contrato'
import { nomeMarco } from '../../modulos/nomesMarcos'
import type { RxPropria } from '../arquivo'
import { motorRoma } from './roma'

export function useRoma(rx: RxPropria | null) {
  const [fila, setFila] = useState<MarcoSugerido[]>([])
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  const ativo = useRef<AbortController | null>(null)
  useEffect(() => () => { ativo.current?.abort(); ativo.current = null }, [rx])
  const habilitado = import.meta.env.DEV && import.meta.env.VITE_ROMA_LOCAL === '1' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && rx?.incidencia === 'perfil'
  const iniciar = async () => {
    if (!habilitado || !rx || ativo.current) return
    const c = ativo.current = new AbortController()
    const timer = setTimeout(() => c.abort(), 180000)
    setLendo(true); setErro('')
    try {
      const im = new Image()
      im.src = rx.url
      await im.decode()
      const cv = document.createElement('canvas')
      cv.width = rx.w; cv.height = rx.h
      const g = cv.getContext('2d')!
      g.drawImage(im, 0, 0, rx.w, rx.h)
      const r = await motorRoma(c.signal).detectar(g.getImageData(0, 0, rx.w, rx.h), { mmPx: rx.mmPorPx })
      if (ativo.current === c && !c.signal.aborted) setFila(r.marcos)
    } catch {
      if (ativo.current === c) setErro('Sem sugestões. Confira o serviço local e a incidência ou marque manualmente.')
    } finally {
      clearTimeout(timer)
      if (ativo.current === c) { ativo.current = null; setLendo(false) }
    }
  }
  const atual = habilitado ? fila[0] : undefined
  const painel = habilitado && <div className="v-auto v-medir" aria-live="polite">
    <b>RoMa local · experimental</b>
    {lendo ? <button type="button" className="v-btn borda" onClick={() => { ativo.current?.abort(); ativo.current = null; setLendo(false) }}>Cancelar espera</button>
      : atual ? <>
        <p className="v-nota">{nomeMarco(atual.id)} · Confira o círculo tracejado. Arraste o marco manualmente se concordar. O modelo só avalia a correspondência do conjunto.</p>
        <button type="button" className="v-btn borda" onClick={() => setFila(fila.slice(1))}>{fila.length > 1 ? 'Próxima sugestão' : 'Concluir revisão'}</button>
        <button type="button" className="v-btn borda" onClick={() => setFila([])}>Ocultar</button>
      </> : <>
        <p className="v-nota">Somente joelho em perfil. Ao clicar, você envia os pixels ao serviço deste computador, fora do navegador. Use imagem sem identificação.</p>
        <button type="button" className="v-btn borda" onClick={() => void iniciar()}>Enviar ao RoMa local</button>
        {erro && <p className="v-nota">{erro}</p>}
      </>}
  </div>
  return { painel, ponto: atual?.p }
}
