import { SEM_REFERENCIA, referenciaMedida, type EntradaReferencia, type Referencia } from './referencias'
import './faixaCartao.css'

export type { Referencia } from './referencias'

/** Tamanhos nominais: o valor vem do catálogo, e a explicação do cartão já diz isso. */
const NOMINAIS = new Set(['rd-placa', 'clav-placa'])

/**
 * Código de catálogo, contagem e tamanho nominal de implante não são medidas do paciente e não têm faixa normal:
 * neles, "sem fonte cadastrada" só confunde (aparecia junto de "Catálogo Medartis, p. 45"). Toda medida e toda
 * estimativa continuam mostrando a referência ou o aviso de que ela falta.
 */
export function semFaixaPossivel(m: EntradaReferencia & { tamanho?: string }): boolean {
  if (/^[A-Z]{1,4}[-−‑–]?\d{3,}/.test(m.val?.trim() ?? '')) return true
  if (m.un === 'furos') return true
  if (!m.un && /^(parafusos|alertas|furos)$/i.test(typeof m.rot === 'string' ? m.rot.trim() : '')) return true
  return !!m.tamanho && (m.tamanho.startsWith('catalogo-') || NOMINAIS.has(m.tamanho))
}

export function referenciaCartao(m: EntradaReferencia, exemplo = false, chave = ''): Referencia | null {
  if (!m.val?.trim() || m.val === '—') return null
  const r = referenciaMedida(chave, m, exemplo)
  return r.texto === SEM_REFERENCIA && semFaixaPossivel(m) ? null : r
}

export function FaixaCartao({ refMedida: r }: { refMedida: Referencia }) {
  const b = r.barra
  return <div className="v-faixa-medida">
    {b && <div aria-hidden="true" className="v-faixa-trilho">
      <i style={{ left: b.inicio + '%', width: b.fim - b.inicio + '%' }} />
      <b style={{ left: b.valor + '%' }} />
    </div>}
    <span>{r.fonte ? 'referência: ' : ''}{r.texto}</span>
    {r.fonte && <small className="v-fonte-medida">Fonte · {r.fonte}</small>}
    {r.aviso && <strong>{r.aviso}</strong>}
  </div>
}

/** Desdobra as siglas de livro apenas no texto apresentado, sem mudar os identificadores. */
export const expandirLivros = (s: string) => s.replace(/\bRWC(\d+)\b/g, 'Rockwood e Wilkins, cap. $1')
  .replace(/\bRW(\d+)\b/g, 'Rockwood e Green, cap. $1')
  .replace(/\bGR(\d+)\b/g, 'Green, cap. $1')
