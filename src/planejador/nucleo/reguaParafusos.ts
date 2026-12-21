import { parafusoBicortical } from './autoFraturas'
import { medirLargurasSao } from './contralateral'
import { cruz, dist, esc, ponto, soma, sub, unit, type Vec } from './geometria'
import { CATALOGO_CLAVICULA, PARAFUSOS_CLAVICULA } from './implantes/catalogo/medartisClavicula'
import { CATALOGO_OLE, parafusosOleMm } from './implantes/placasOlecrano'
import { comprimentosTrauLocking35 } from './implantes/placasPlanalto'
import { PDF_PHILOS, STARDRIVE_35 } from './philos'

export interface TabelaParafusos {
  nome: string; diametro: string; lista: readonly number[]; fonte: string; url: string
}

export const tabelasParafusos: Partial<Record<string, TabelaParafusos>> = {
  clavicula: { nome: 'clavícula', diametro: '2,8', lista: PARAFUSOS_CLAVICULA,
    fonte: 'Medartis APTUS, A-5800 e A-5850, p. 105', url: CATALOGO_CLAVICULA + '#page=105' },
  olecrano: { nome: 'ulna', diametro: '2,8', lista: parafusosOleMm,
    fonte: 'Medartis APTUS, A-5800 e A-5850, p. 89', url: CATALOGO_OLE + '#page=89' },
  'umero-proximal': { nome: 'úmero', diametro: '3,5', lista: STARDRIVE_35,
    fonte: 'DePuy Synthes L182.660S, Stardrive, pp. 1–3', url: PDF_PHILOS },
  'planalto-tibial': { nome: 'tíbia', diametro: '3,5', lista: comprimentosTrauLocking35,
    fonte: 'Traumédica TrauLocking T10, instruções de uso, p. 54', url: 'https://drive.google.com/file/d/1SW6CvGa0qurnMzOCBpM5tNoKuWgI0t-z/view' },
}

// Interseção de segmentos fechados, incluindo o toque na ponta e a sobreposição colinear.
// A tolerância é numérica, não uma margem de segurança em milímetros.
function toca(a: Vec, b: Vec, c: Vec, d: Vec) {
  const u = sub(b, a), v = sub(d, c), w = sub(c, a)
  const det = cruz(u, v), eps = 1e-9
  if (Math.abs(det) < eps) {
    if (Math.abs(cruz(w, u)) > eps) return false
    const x = ponto(w, u), y = ponto(sub(d, a), u)
    return Math.max(x, y) >= -eps && Math.min(x, y) <= ponto(u, u) + eps
  }
  const t = cruz(w, v) / det, s = cruz(w, u) / det
  return t >= -eps && t <= 1 + eps && s >= -eps && s <= 1 + eps
}

export interface PedidoRegua {
  id: number; entrada: Vec; oposta: Vec
  calA: Vec; calB: Vec; calMm: number
  tabela: TabelaParafusos; escolha?: number
  articulacao?: [Vec, Vec]
}

/** O eixo é o segmento entre as corticais marcado pela pessoa, sem inferir a trajetória do furo. */
export function simularParafuso({ id, entrada, oposta, calA, calB, calMm, tabela, escolha, articulacao }: PedidoRegua) {
  const r = medirLargurasSao({ calA, calB, calMm, niveis: [[entrada, oposta]] })
  if ('erro' in r || !Number.isFinite(r.mmPorPx) || !Number.isFinite(r.largurasMm[0])) return null
  if (articulacao && !(Number.isFinite(dist(...articulacao)) && dist(...articulacao) > 0)) return null
  const largura = r.largurasMm[0]
  const estimativa = parafusoBicortical(largura, undefined, tabela.lista)
  const nominal = escolha ?? estimativa
  const manual = escolha !== undefined
  const base = { id, entrada, oposta, largura, escala: r.mmPorPx, manual }
  if (!tabela.lista.includes(nominal) || !Number.isFinite(estimativa))
    return { ...base, estado: 'fora' as const, mm: null, ponta: null, nominal: null, sobra: null }
  const ponta = soma(entrada, esc(unit(sub(oposta, entrada)), nominal / r.mmPorPx))
  const sobra = nominal - largura
  const estado = articulacao && toca(entrada, ponta, ...articulacao) ? 'contato'
    : sobra < -1e-9 ? 'curto' : articulacao ? 'sem-intersecao' : 'sem-contorno'
  return { ...base, estado, nominal, sobra, ponta, mm: estado === 'contato' || estado === 'curto' ? null : nominal } as const
}

export type ReguaFuro = NonNullable<ReturnType<typeof simularParafuso>>
