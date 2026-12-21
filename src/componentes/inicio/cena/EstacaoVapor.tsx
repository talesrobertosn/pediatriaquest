import { useEffect, useState, type CSSProperties, type RefObject } from 'react'
import { urlCss } from '../../../config'
import { usarEmVista, usarMenosMovimento } from '../../../natal/InteracoesInicio'
import type { Cenario } from './cenarios'
import './EstacaoVapor.css'

function posicao(x: number, y: number, largura: number, altura: number): CSSProperties {
  return { left: `${x / 4.8}%`, top: `${y / 2}%`, width: `${largura / 4.8}%`, height: `${altura / 2}%` }
}

export function EstacaoVapor({ vapor, palco, aoSino }: {
  vapor: NonNullable<Cenario['estacao']>
  palco: RefObject<HTMLDivElement>
  aoSino: () => void
}) {
  const visivel = usarEmVista(palco, true)
  const parado = usarMenosMovimento()
  const [sino, definirSino] = useState(0)
  useEffect(() => {
    if (!sino) return
    const fim = window.setTimeout(() => definirSino(0), 4600)
    return () => window.clearTimeout(fim)
  }, [sino])
  const animar = visivel && !parado

  const [xSino, ySino] = vapor.sino
  const [xChamine, yChamine] = vapor.chamine
  const [larguraFumaca, alturaFumaca, origemFumacaX, origemFumacaY] = vapor.quadroFumaca
  const [larguraVapor, alturaVapor, origemVaporX, origemVaporY] = vapor.quadroVapor
  return <>
    <span aria-hidden="true" className={`hd-chuva-estacao${animar ? ' hd-chuva-estacao--caindo' : ''}`}
      style={{ '--chuva': urlCss('pixel/inicio/chuva-estacao.png') } as CSSProperties} />
    {animar && <>
      <span aria-hidden="true" className="hd-fumaca-estacao"
        style={{
          ...posicao(xChamine - origemFumacaX, yChamine - origemFumacaY, larguraFumaca, alturaFumaca),
          '--fumaca': urlCss('pixel/inicio/fumaca-estacao.png'),
        } as CSSProperties} />
      <span key={sino} aria-hidden="true" className={`hd-vapor-estacao${sino ? ' hd-vapor-estacao--sino' : ''}`}
        style={{
          ...posicao(vapor.x - origemVaporX, vapor.y - origemVaporY, larguraVapor, alturaVapor),
          '--vapor': urlCss('pixel/inicio/vapor-estacao.png'),
        } as CSSProperties} />
    </>}
    <button type="button" className="hd-sino-estacao" aria-label="Tocar o sino da estação"
      style={posicao(xSino - 12, ySino - 9, 24, 22)} onClick={() => { definirSino(Date.now()); aoSino() }} />
    {sino > 0 && <span className="so-leitor" role="status">{parado ? 'O sino toca.' : 'O sino toca. A locomotiva solta uma baforada de vapor.'}</span>}
  </>
}
