import { useState } from 'react'
import { mmAproximado } from '../ui/dadosExportacao'

/**
 * Identificação do caso FORA do desenho (acima da radiografia): legível com o painel fechado, no
 * celular e no zoom. Diz se a imagem é real ou simulada, o lado, que a escala é estimada e que a placa
 * é uma sobreposição virtual didática, para não ser confundida com o pós-operatório real.
 * Em tela estreita (zoom de 200%) fica um resumo de uma linha; o resto abre em "Detalhes".
 */
export function FaixaCaso({ real, lado, ladoInferido, mmPx, comparar, foraDoCampoMm, credito, aoTrocar }: {
  real: boolean; lado: string; ladoInferido?: boolean; mmPx: number; comparar?: boolean; foraDoCampoMm?: number | null
  credito?: { texto: string; url: string }; aoTrocar?: () => void
}) {
  const [detalhes, setDetalhes] = useState(false)
  const mm = mmPx.toFixed(2).replace('.', ',')
  const fora = foraDoCampoMm != null && foraDoCampoMm > 0.5
  return (
    <div className={`faixa-caso ${real ? 'real' : 'simulado'} ${detalhes ? 'com-detalhes' : ''}`} role="note" aria-label="Identificação do caso">
      <span className="etiqueta" title={real ? 'Radiografia real publicada, com a fratura real' : 'Radiografia real de joelho normal com a fratura simulada'}>{real ? 'CASO REAL' : 'CASO SIMULADO'}</span>
      <span className="resumo"><b className="rx-placa">{real ? 'RX real · placa virtual' : 'RX real · fratura simulada · placa virtual'}</b> · {lado}{ladoInferido ? ' (inferido)' : ''} · escala estimada{fora ? ` · placa além do RX ${mmAproximado(foraDoCampoMm!)}` : ''}</span>
      <button type="button" className="ver-detalhes" aria-expanded={detalhes} onClick={() => setDetalhes((v) => !v)}>{detalhes ? 'Menos' : 'Detalhes'}</button>
      <span className="detalhe">Joelho {lado.toLowerCase()}{ladoInferido ? ' (inferido pela fíbula)' : ''}</span>
      <span className="detalhe">Escala estimada {mm} mm/px</span>
      <span className="detalhe virtual">Placa virtual (didática)</span>
      {comparar && <span className="detalhe comparar">← plano virtual · pós-operatório real (placa verdadeira) →</span>}
      {fora && <span className="detalhe limite">Placa passa {mmAproximado(foraDoCampoMm!)} da borda do RX (trecho não desenhado)</span>}
      {aoTrocar && <button type="button" className="detalhe trocar" onClick={aoTrocar}>{real ? 'Trocar para o simulado' : 'Trocar para o caso real'}</button>}
      {credito && <a className="detalhe credito" href={credito.url} target="_blank" rel="noreferrer">{credito.texto}</a>}
    </div>
  )
}
