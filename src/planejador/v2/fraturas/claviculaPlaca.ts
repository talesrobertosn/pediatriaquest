/**
 * Clavícula: a placa superior ASSENTA na cortical superior REDUZIDA e acompanha a curva dela (Tales, 16/12/2026: "a
 * placa é uma reta solta acima do osso"). Só desenho e geometria sobre os marcos; a redução é a do núcleo
 * (reduzirClavicula: o fragmento lateral gira até continuar o eixo do medial e encosta ponta com ponta).
 *
 * A curva passa pela cortical superior do fragmento medial (csA, csB) e pela do lateral já reduzido (csLat reduzido),
 * com um prolongamento de cada lado na direção do próprio fragmento. A face interna da placa fica sobre a curva, a
 * externa a uma espessura para fora (para cima, longe da cortical inferior), e cada parafuso sai perpendicular à curva
 * no centro do furo, para dentro do osso.
 */
import { dist, esc, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { reduzirClavicula } from '../../nucleo/autoFraturas'
import { PLACAS_CLAVICULA, PARAFUSOS_CLAVICULA, placaClavicula } from '../../nucleo/implantes/catalogo/medartisClavicula'
import { centrosFuros, parafusoConv, placaConv, textoRef, type IdPlaca } from '../../nucleo/implantes/convencionais'
import { contornoTopo } from '../moldes/convencionais'

export interface Curva { pts: Vec[]; s: number[] }

const N_SEG = 24
function catmull(p0: Vec, p1: Vec, p2: Vec, p3: Vec, t: number): Vec {
  const t2 = t * t, t3 = t2 * t
  const k = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
  return vec(k(p0.x, p1.x, p2.x, p3.x), k(p0.y, p1.y, p2.y, p3.y))
}

/** Polilinha suave pelos pontos de controle, com o comprimento acumulado em px. */
export function suavizar(ctrl: Vec[]): Curva {
  const pts: Vec[] = []
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)]
    for (let j = 0; j < N_SEG; j++) pts.push(catmull(p0, p1, p2, p3, j / N_SEG))
  }
  pts.push(ctrl[ctrl.length - 1])
  const s = [0]
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + dist(pts[i - 1], pts[i]))
  return { pts, s }
}

/** A cortical superior reduzida, de medial para lateral, prolongada 60 mm além de csA e do fragmento lateral. */
export function corticalSuperiorReduzida(p: Record<string, Vec>, mmPx: number): { curva: Curva; reduzido: Record<string, Vec> } | null {
  if (!(mmPx > 0) || !['csA', 'csB', 'csLat', 'medA', 'medB', 'latA', 'latB', 'pontaMed', 'pontaLat'].every((k) => p[k])) return null
  // marcos coincidentes não têm direção: quem chama desenha a placa reta
  let r: Record<string, Vec>
  try { r = reduzirClavicula(p, mmPx).p } catch { return null }
  const ext = 60 / mmPx
  const uMed = unit(sub(p.csA, p.csB)) // para medial
  const uLat = unit(sub(r.latB, r.latA)) // para lateral, no fragmento reduzido
  if (![uMed.x, uMed.y, uLat.x, uLat.y].every(Number.isFinite)) return null
  const ctrl = [soma(p.csA, esc(uMed, ext)), p.csA, p.csB, r.csLat, soma(r.csLat, esc(uLat, Math.max(dist(r.latA, r.latB), ext)))]
  return { curva: suavizar(ctrl), reduzido: r }
}

/** Ponto, tangente (no sentido crescente) e parâmetro s da curva no comprimento `s` (px). */
export function emS(c: Curva, s: number) {
  const L = c.s[c.s.length - 1], x = Math.min(L, Math.max(0, s))
  let i = 1
  while (i < c.s.length - 1 && c.s[i] < x) i++
  const a = c.pts[i - 1], b = c.pts[i], seg = c.s[i] - c.s[i - 1] || 1
  const t = (x - c.s[i - 1]) / seg
  return { p: vec(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t), t: unit(sub(b, a)), s: x }
}

/** O parâmetro s do ponto da curva mais perto de `q`. */
export function projetar(c: Curva, q: Vec): number {
  let melhor = 0, dmin = Infinity
  for (let i = 0; i < c.pts.length - 1; i++) {
    const a = c.pts[i], ab = sub(c.pts[i + 1], a), l2 = ponto(ab, ab) || 1
    const t = Math.min(1, Math.max(0, ponto(sub(q, a), ab) / l2))
    const pr = soma(a, esc(ab, t)), d = dist(pr, q)
    if (d < dmin) { dmin = d; melhor = c.s[i] + t * Math.sqrt(l2) }
  }
  return melhor
}

export interface PlacaAssentada {
  /** contorno fechado: face interna (sobre a cortical) e face externa de volta */
  contorno: Vec[]
  interna: Vec[]
  centros: { c: Vec; externo: Vec; dentro: Vec; t: Vec }[]
  inicio: Vec; fim: Vec
  /** para fora do osso, no início */
  fora: Vec
}

/**
 * A placa de `comprimentoMm` a partir da projeção de `placaA` na curva, no sentido de `placaB`; `osso` é um ponto dentro
 * do osso (a cortical inferior no foco) para saber o lado de dentro.
 */
export function assentarPlaca(c: Curva, placaA: Vec, placaB: Vec, comprimentoMm: number, centrosMm: readonly number[], espMm: number, mmPx: number, osso: Vec): PlacaAssentada | null {
  if (!(mmPx > 0) || !(comprimentoMm > 0) || !(dist(placaA, placaB) > 0)) return null
  const s0 = projetar(c, placaA), sB = projetar(c, placaB)
  const sentido = sB >= s0 ? 1 : -1
  const L = comprimentoMm / mmPx, e = espMm / mmPx
  // a curva acaba antes da placa: não dá para assentar, quem chama desenha a placa reta
  const fimS = s0 + sentido * L
  if (fimS < 0 || fimS > c.s[c.s.length - 1]) return null
  const meio = emS(c, s0 + sentido * L / 2)
  let n = vec(-meio.t.y, meio.t.x)
  if (ponto(sub(osso, meio.p), n) > 0) n = esc(n, -1) // n aponta para fora do osso
  const lado = (t: Vec) => { const m = vec(-t.y, t.x); return ponto(m, n) >= 0 ? m : esc(m, -1) }
  const passos = 40
  const interna: Vec[] = [], externa: Vec[] = []
  for (let i = 0; i <= passos; i++) {
    const q = emS(c, s0 + sentido * L * (i / passos))
    interna.push(q.p); externa.push(soma(q.p, esc(lado(q.t), e)))
  }
  const centros = centrosMm.map((mm) => {
    const q = emS(c, s0 + sentido * mm / mmPx), f = lado(q.t)
    return { c: q.p, externo: soma(q.p, esc(f, e)), dentro: esc(f, -1), t: esc(q.t, sentido) }
  })
  return { contorno: [...interna, ...externa.reverse()], interna, centros, inicio: interna[0], fim: interna[interna.length - 1], fora: lado(emS(c, s0).t) }
}

/** Faixa do fragmento lateral reduzido (fantasma tracejado): cortical superior e inferior, da ponta à extremidade. */
export function faixaLateralReduzida(r: Record<string, Vec>, alturaPx: number, fora: Vec): Vec[] | null {
  if (!r.latA || !r.latB || !r.csLat || !r.pontaLat || !(alturaPx > 0)) return null
  const u = unit(sub(r.latB, r.latA))
  const a = soma(r.csLat, esc(u, ponto(sub(r.pontaLat, r.csLat), u))), b = soma(r.csLat, esc(u, ponto(sub(r.latB, r.csLat), u)))
  const dentro = esc(fora, -alturaPx)
  return [a, b, soma(b, dentro), soma(a, dentro)]
}

/* ---------------------------------------------------------------------------------------------------------------
   Modelos da clavícula: os Medartis do catálogo e as placas convencionais 3,5 (reconstrução, DCP, LC-DCP), que o AO
   PFM cita para a diáfise (PDF p. 596: "DCP ou reconstrução 3,5"; placa superior de reconstrução de 7 furos).
   --------------------------------------------------------------------------------------------------------------- */

export interface ModeloClav {
  id: number; conv: boolean; fabricante: string; linha: string; tamanho: string
  comprimentoMm: number; espessuraMm: number; diametroMm: number; furos: number
  centros: readonly number[]; contorno: string; titulo: string; codigo: string; lado: string
  parafusos: readonly number[]; rotParafuso: string; fonte: string; fonteParafuso: string
}

const CONV_CLAV: { id: IdPlaca; furos: number[] }[] = [
  { id: 'recon35reta', furos: [6, 7, 8] },
  { id: 'dcp35', furos: [6, 8] },
  { id: 'lcdcp35', furos: [6, 7, 8] },
]
const CORT35 = parafusoConv('cortical35')

/** ids 101..: nunca colidem com os do catálogo Medartis (21 a 28). */
export const PLACAS_CLAV_CONV: ModeloClav[] = CONV_CLAV.flatMap(({ id }, i) => {
  const p = placaConv(id), base = 101 + i * 10
  return CONV_CLAV[i].furos.flatMap((n) => {
    const L = p.comprimento(n).valor, c = centrosFuros(p, n, L ?? undefined), t = p.espessuraMm.valor
    if (L == null || !c || t == null) return []
    return [{
      id: base + n, conv: true, fabricante: 'Convencional (padrão AO)', linha: p.nome, tamanho: `${n} furos · ${L} mm (conta)`,
      comprimentoMm: L, espessuraMm: t, diametroMm: 3.5, furos: n, centros: c, contorno: contornoTopo(p, n) ?? '',
      titulo: `${p.nome} · ${n} furos · ${L} mm`, codigo: `${p.nome} · ${n} furos`, lado: 'reta (moldar na cirurgia)',
      parafusos: CORT35.comprimentosMm.valor ?? [], rotParafuso: 'Cortical 3,5',
      fonte: `indicação: ${textoRef({ fonte: 'ao', pagina: 'PDF p. 596 (impressa 576)' })} · medidas: ${textoRef(p.espessuraMm.refs[0])} · conferir`,
      fonteParafuso: textoRef(CORT35.comprimentosMm.refs[0]),
    }]
  })
})

export const ITENS_CLAV = [...PLACAS_CLAVICULA.map((m) => ({ id: m.id, fabricante: m.fabricante, linha: m.linha, tamanho: m.tamanho })), ...PLACAS_CLAV_CONV]

export function modeloClav(id?: number): ModeloClav {
  const c = PLACAS_CLAV_CONV.find((m) => m.id === id)
  if (c) return c
  const m = placaClavicula(id)
  return {
    id: m.id, conv: false, fabricante: m.fabricante, linha: m.linha, tamanho: m.tamanho, comprimentoMm: m.comprimentoMm, espessuraMm: m.espessuraMm,
    diametroMm: m.diametroMm, furos: m.furos, centros: m.centros, contorno: m.contorno, titulo: m.titulo, codigo: 'A-4851.' + m.id, lado: m.lado,
    parafusos: PARAFUSOS_CLAVICULA, rotParafuso: 'Ø 2,8', fonte: 'Catálogo Medartis, p. 108', fonteParafuso: 'Catálogo Medartis, p. 105',
  }
}
