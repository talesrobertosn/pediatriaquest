/**
 * "Ler um raio X qualquer": qual ferramenta (região e incidência) mais se parece com a radiografia nova.
 * Similaridade contra TODOS os atlas, só com a busca grossa do registro (barata): cada ferramenta vale o
 * melhor escore entre os seus atlas. Devolve as 3 primeiras com uma confiança simples (escore e margem para a
 * seguinte). A pessoa confirma; nada roda sozinho a partir daqui.
 */
import type { Preparada } from './cinza'
import { afimDe, aplicar, buscaGrossa, modelo, refinar } from './registro'
import type { AtlasPronto } from './atlas'

export interface SugestaoFerramenta { ferramenta: string; escore: number; confianca: number; atlas: string }

export function sugerirFerramenta(alvo: Preparada, atlas: AtlasPronto[], quantas = 3): SugestaoFerramenta[] {
  const melhor = new Map<string, { s: number; id: string }>()
  for (const at of atlas) {
    // a imagem inteira do atlas (não só a região dos marcos): uma região pequena encaixaria em qualquer lugar
    const inteira = { x: 0, y: 0, w: at.prep.w, h: at.prep.h }
    const centro = { x: at.prep.w / 2, y: at.prep.h / 2 }
    const escalaBase = Math.max(alvo.w, alvo.h) / Math.max(at.prep.w, at.prep.h)
    const c = buscaGrossa(modelo(at.prep.niveis[0], inteira, 300), alvo.niveis[0], centro, {
      escalaBase, flips: [false, true], angulos: [-10, 0, 10], escalas: [0.8, 1, 1.25], passo: 2, quantos: 1, tamRoi: Math.max(at.prep.w, at.prep.h),
    })
    if (!c.length) continue
    // um refinamento curto no nível de 128 px separa melhor as incidências parecidas
    const r = refinar(modelo(at.prep.niveis[1], inteira, 800), alvo.niveis[1], centro, c[0].p, 2 / alvo.niveis[1].f, 40)
    // quanto da radiografia nova o atlas cobre (uma panorâmica estreita encaixada numa faixa não vale)
    const A = afimDe(r.p, centro)
    const cantos = [{ x: 0, y: 0 }, { x: at.prep.w, y: 0 }, { x: 0, y: at.prep.h }, { x: at.prep.w, y: at.prep.h }].map((q) => aplicar(A, q))
    const x0 = Math.max(0, Math.min(...cantos.map((q) => q.x))), x1 = Math.min(alvo.w, Math.max(...cantos.map((q) => q.x)))
    const y0 = Math.max(0, Math.min(...cantos.map((q) => q.y))), y1 = Math.min(alvo.h, Math.max(...cantos.map((q) => q.y)))
    const frac = Math.max(0, x1 - x0) * Math.max(0, y1 - y0) / (alvo.w * alvo.h)
    const s = r.s * Math.sqrt(Math.min(1, frac / 0.6)), atual = melhor.get(at.ferramenta)
    if (!atual || s > atual.s) melhor.set(at.ferramenta, { s, id: at.id })
  }
  const ord = [...melhor.entries()].sort((a, b) => b[1].s - a[1].s)
  return ord.slice(0, quantas).map(([ferramenta, v], i) => {
    const prox = ord[i + 1]?.[1].s ?? 0
    const confianca = Math.max(0, Math.min(1, ((v.s - 0.2) / 0.4) * 0.7 + Math.min(0.3, (v.s - prox) * 3)))
    return { ferramenta, escore: v.s, confianca, atlas: v.id }
  })
}
