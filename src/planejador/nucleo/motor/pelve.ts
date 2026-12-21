/**
 * Medir sozinho na PELVE AP (transtrocantérica, colo do fêmur): junta as três leituras que existem, cada uma onde
 * ela é boa (15/12/2026, avaliação em docs/planejador/IA-AVALIACAO.md, seção "Medir sozinho que funciona"):
 *   - o motor por atlas (atlas.ts): sabe ONDE fica cada marco e de que lado, mas a janela de um ponto de borda da
 *     cabeça quase nunca confirma (o contorno é liso), então a cabeça ficava "marque você" em toda pelve;
 *   - a rede de pelve (rede.ts, ONNX no navegador, opcional): o eixo da diáfise e o RAIO da cabeça saem bons; o
 *     centro da cabeça sai alto (viés medido de ~0,15 raio), por isso é corrigido aqui;
 *   - o detector clássico de círculo (cabeca.ts), semeado pelo atlas e pela rede: acha o contorno de verdade.
 * A cabeça só sai "alta" quando os círculos achados na imagem (a partir do atlas e da rede) são o mesmo e concordam
 * com a rede (centro e raio); só com a rede, sai "moderada"; sem a rede, fica como o atlas deixou. O eixo da diáfise sai da rede
 * (os pontos do atlas projetados na reta dela, para manter as alturas da convenção). Puro: roda no navegador e nos
 * testes (planejador/testes/medirSozinhoAvaliacao.test.ts).
 */
import { conferirFemurProximal } from './femurProximal'
import type { Vec } from '../geometria'
import type { MarcoSugerido } from './contrato'
import { cabecaSemeada, type CabecaClassica } from './cabeca'
import type { ImagemCinza } from '../visao'

export const PARES_CABECA: [string, string][] = [['cabecaA', 'cabecaB'], ['cabecaCA', 'cabecaCB']]
export const PARES_DIAF: [string, string][] = [['diafA', 'diafB'], ['diafCA', 'diafCB']]

/** Regras da junção (calibradas nas pelves abertas do app; ver o documento). */
export const FUSAO = {
  /** o centro da rede sai alto: desce esta fração do raio da rede */
  viesRede: 0.15,
  /** círculo clássico "concorda com a rede": centro a até esta fração do raio da rede... */
  centroConcorda: 0.25,
  /** ...e raio nesta faixa do raio da rede */
  raioConcorda: [0.85, 1.2] as [number, number],
  /** os dois círculos clássicos (semeados pelo atlas e pela rede) são o mesmo: centro e raio a até esta fração do raio */
  classicosConcordam: 0.1,
  confAlta: 0.8,
  confRede: 0.62,
  /** eixo: os pontos do atlas a até esta fração do raio da cabeça da reta da rede = as duas leituras concordam */
  eixoConcorda: 0.25,
  /** a cabeça da rede vai para o conjunto do atlas cujo centro está a até esta fração do raio */
  casaCabeca: 1.0,
  /** o eixo da rede vai para o conjunto do atlas cujos pontos de diáfise estão a até esta fração do raio da reta */
  casaEixo: 1.5,
}

const meio = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)

export interface DiagFusao { cabeca?: Record<string, { fonte: 'classico+rede' | 'rede'; centro: Vec; raio: number }>; eixo?: Record<string, { fonte: 'rede+atlas' | 'rede'; desvio?: number }> }

/**
 * `atlas`: os marcos do motor por atlas (px da imagem `im`), com os de confiança baixa ainda com posição;
 * `rede`: os da rede (só os que ela propôs) ou null sem rede. Devolve a lista final, na ordem do atlas.
 */
export function fundirPelve(im: ImagemCinza, atlas: MarcoSugerido[], rede: MarcoSugerido[] | null, diag: DiagFusao = {}, votos?: Record<string, { n: number }>): MarcoSugerido[] {
  const out = new Map(atlas.map((m) => [m.id, { ...m }]))
  const R = new Map((rede ?? []).filter((m) => m.p).map((m) => [m.id, m]))
  const raios: number[] = []
  diag.cabeca = {}; diag.eixo = {}

  // o que a rede achou, sem o rótulo de lado dela (ela decide o lado pela metade da imagem, o que falha numa
  // radiografia de um quadril só): cada cabeça e cada eixo vão para o conjunto de marcos do atlas mais perto
  const cabecasRede = PARES_CABECA.flatMap(([a, b]) => (R.get(a)?.p && R.get(b)?.p ? [[R.get(a)!.p!, R.get(b)!.p!]] : []))
  const eixosRede = PARES_DIAF.flatMap(([a, b]) => (R.get(a)?.p && R.get(b)?.p ? [{ ids: [a, b], na: R.get(a)!.p!, nb: R.get(b)!.p! }] : []))
  const raiosAtlas: number[] = []
  for (const [a, b] of PARES_CABECA) {
    const ma = out.get(a), mb = out.get(b)
    if (!ma?.p || !mb?.p) continue
    const pa = [ma.p, mb.p]
    const ca = meio(pa[0], pa[1]), rA = dist(pa[0], pa[1]) / 2
    raiosAtlas.push(rA)
    const ra = cabecasRede.map((q) => ({ q, d: dist(meio(q[0], q[1]), ca), r: dist(q[0], q[1]) / 2 }))
      .filter((x) => x.d <= FUSAO.casaCabeca * Math.max(rA, x.r)).sort((x, y) => x.d - y.d)[0]?.q ?? null
    // direção A → B da convenção do caso (a do atlas)
    const d = dist(pa[0], pa[1]) || 1
    const u = { x: (pa[0].x - pa[1].x) / d, y: (pa[0].y - pa[1].y) / d }
    let c: Vec | null = null, r = 0, conf = 0, motivo = '', fonte: 'classico+rede' | 'rede' = 'rede'
    if (ra) {
      const cA = pa ? cabecaSemeada(im, meio(pa[0], pa[1]), dist(pa[0], pa[1]) / 2) : undefined
      const rn = dist(ra[0], ra[1]) / 2, m0 = meio(ra[0], ra[1])
      const n0 = { x: m0.x, y: m0.y + FUSAO.viesRede * rn }
      const cR = cabecaSemeada(im, n0, rn)
      const ok = [cA, cR].filter((x): x is CabecaClassica => !!x && dist(x.centro, n0) <= FUSAO.centroConcorda * rn && x.raio / rn >= FUSAO.raioConcorda[0] && x.raio / rn <= FUSAO.raioConcorda[1])
      // "alta" só quando o círculo achado a partir do atlas e o achado a partir da rede são o MESMO círculo e os dois
      // concordam com a rede: um só concordando não bastou (na avaliação, 1 em 3 errava 7 a 9 mm)
      if (ok.length === 2 && dist(ok[0].centro, ok[1].centro) <= FUSAO.classicosConcordam * rn && Math.abs(ok[0].raio - ok[1].raio) <= FUSAO.classicosConcordam * rn) {
        c = { x: ok.reduce((t, x) => t + x.centro.x, 0) / ok.length, y: ok.reduce((t, x) => t + x.centro.y, 0) / ok.length }
        r = ok.reduce((t, x) => t + x.raio, 0) / ok.length
        conf = FUSAO.confAlta; fonte = 'classico+rede'
        motivo = 'contorno da cabeça achado na imagem e confirmado pela rede (centro e raio)'
      } else {
        c = n0; r = rn; conf = FUSAO.confRede; fonte = 'rede'
        motivo = 'cabeça pela rede (centro corrigido); o contorno na imagem não confirmou: confira'
      }
    }
    // sem a rede, o círculo achado só pelo atlas não entra: na avaliação, metade errava mais de 5 mm
    if (!c) continue
    raios.push(r)
    diag.cabeca[a] = { fonte, centro: c, raio: r }
    for (const [id, s] of [[a, 1], [b, -1]] as const) {
      if (!out.has(id)) continue
      out.set(id, { id, p: { x: c.x + s * r * u.x, y: c.y + s * r * u.y }, confianca: conf, motivo })
    }
  }

  // eixo da diáfise: a reta da rede; os pontos do atlas (as alturas da convenção) projetados nela
  const media = (v: number[]) => (v.length ? v.reduce((t, x) => t + x, 0) / v.length : NaN)
  const raioRef = raios.length ? media(raios) : NaN
  const escala = Number.isFinite(raioRef) ? raioRef : raiosAtlas.length ? media(raiosAtlas) : 0.04 * im.w
  const usados = new Set<number>()
  for (const [a, b] of PARES_DIAF) {
    if (!out.has(a) && !out.has(b)) continue
    const qa = out.get(a)?.p, qb = out.get(b)?.p
    // o eixo da rede mais perto dos pontos do atlas (sem eles, o do mesmo rótulo da rede)
    const dPerp = (e: { na: Vec; nb: Vec }, p: Vec) => { const L = dist(e.na, e.nb) || 1; return Math.abs((p.x - e.na.x) * (e.nb.y - e.na.y) - (p.y - e.na.y) * (e.nb.x - e.na.x)) / L }
    const ref = qa && qb ? meio(qa, qb) : qa ?? qb
    const i = ref ? eixosRede.map((e, k) => ({ k, d: dPerp(e, ref) })).filter((x) => !usados.has(x.k) && x.d <= FUSAO.casaEixo * escala).sort((x, y) => x.d - y.d)[0]?.k
      : eixosRede.findIndex((e) => e.ids[0] === a)
    if (i === undefined || i < 0) continue
    usados.add(i)
    const { na, nb } = eixosRede[i]
    const L = dist(na, nb)
    if (L < 1) continue
    const v = { x: (nb.x - na.x) / L, y: (nb.y - na.y) / L }
    const proj = (p: Vec): Vec => { const t = (p.x - na.x) * v.x + (p.y - na.y) * v.y; return { x: na.x + t * v.x, y: na.y + t * v.y } }
    const perp = (p: Vec) => Math.abs((p.x - na.x) * v.y - (p.y - na.y) * v.x)
    const pa = out.get(a)?.p, pb = out.get(b)?.p
    const desvio = pa && pb ? Math.max(perp(pa), perp(pb)) / escala : undefined
    const concorda = desvio !== undefined && desvio <= FUSAO.eixoConcorda
    diag.eixo[a] = { fonte: concorda ? 'rede+atlas' : 'rede', desvio }
    // as alturas do atlas só valem se os dois pontos ficam bem separados na reta (numa imagem cortada embaixo, os dois
    // caíam juntos no fim do osso e a direção do eixo ficava instável): senão, os pontos da própria rede
    const usarAtlas = !!pa && !!pb && dist(proj(pa), proj(pb)) >= 0.5 * L
    for (const [id, pr, pn] of [[a, pa, na], [b, pb, nb]] as const) {
      if (!out.has(id)) continue
      out.set(id, { id, p: usarAtlas && pr ? proj(pr) : pn, confianca: concorda ? FUSAO.confAlta : FUSAO.confRede,
        motivo: concorda ? 'eixo da diáfise pela rede, concordando com os casos modelo' : 'eixo da diáfise pela rede: confira' })
    }
    // a cortical lateral (paralela ao eixo, no mesmo trecho): com o eixo da rede concordando com o dos casos modelo,
    // o encaixe do atlas naquela região está conferido e ela sai "moderada" (na avaliação, erro de 0,7 a 2,9 mm)
    const cort = a === 'diafA' ? 'cortLat' : 'cortLatC', mc = out.get(cort)
    if (concorda && mc?.p && mc.confianca < FUSAO.confRede) out.set(cort, { ...mc, confianca: FUSAO.confRede, motivo: 'cortical lateral pelos casos modelo, no trecho em que o eixo da rede confirmou o encaixe: confira' })
  }
  const lista = atlas.map((m) => out.get(m.id)!)
  return votos ? conferirFemurProximal({ w: im.w, h: im.h, d: im.px }, lista, votos) : lista
}

