/**
 * Exemplo com radiografia REAL de licença aberta nos módulos guiados de fratura (rádio distal, tornozelo,
 * transtrocantérica): crédito sob a imagem, "Sobre a imagem" no painel e os dados do crédito para o PNG e o
 * relatório. O padrão é o mesmo do caso real da placa (`casoPlanaltoAfundamento.ts`).
 */
import type { CasoRealPlaca } from './casoSchatzkerReal'
import type { InfoRealExportacao } from '../ui/dadosExportacao'

export type CreditoRx = CasoRealPlaca['credito']
export const URL_LICENCA_CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/'

export interface ExemploReal {
  /** lado do paciente, como a imagem (ou a fonte) mostra */
  lado: 'Direito' | 'Esquerdo'
  /** de onde vem o lado (ex.: 'marcador "L" da imagem') */
  ladoNota: string
  /** o que a imagem é e o que a fonte não informa */
  descricao: string
  /** de onde vem a escala inicial (sem esfera de diâmetro conhecido, é sempre estimada) */
  escala: string
  credito: CreditoRx
}

export function infoExportacao(ex: ExemploReal): InfoRealExportacao {
  return {
    lateralidade: `${ex.lado} (${ex.ladoNota})`,
    credito: ex.credito.exportacao,
    links: { fonte: ex.credito.url, licenca: ex.credito.licenca, licencaUrl: ex.credito.licencaUrl },
    escala: ex.escala,
  }
}

/** Linha de crédito sob a imagem (sempre visível, fora do desenho). */
export function CreditoSobImagem({ ex }: { ex: ExemploReal }) {
  const c = ex.credito
  return <p className="credito-rx">Radiografia real: {c.autoria}, <a href={c.url} target="_blank" rel="noreferrer">{c.obra}</a>, licença <a href={c.licencaUrl} target="_blank" rel="noreferrer">{c.licenca}</a>. Pontos e linhas desenhados por cima.</p>
}

/** "Sobre a imagem e o crédito", recolhível, no painel do exemplo. */
export function SobreImagem({ ex }: { ex: ExemploReal }) {
  const c = ex.credito
  return (
    <details className="sobre-caso"><summary>Sobre a imagem e o crédito</summary>
      <p className="nota">{ex.descricao}</p>
      <p className="nota credito">Radiografia: {c.autoria}. <a style={{ color: 'var(--ouro)' }} href={c.url} target="_blank" rel="noreferrer">{c.obra}</a>, <a style={{ color: 'var(--ouro)' }} href={c.licencaUrl} target="_blank" rel="noreferrer">{c.licenca}</a>. A imagem com o desenho por cima segue a mesma licença.</p>
    </details>
  )
}
