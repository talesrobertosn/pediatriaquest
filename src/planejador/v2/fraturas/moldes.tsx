/**
 * Moldes genéricos das fraturas da v2 (haste cefalomedular, DHS, placa terço de tubo, parafusos de sindesmose e
 * canulados): só o DESENHO em contorno fino e a geometria de posicionamento (onde fica cada parte na imagem).
 * As medidas saem do núcleo do PC (nucleo/femurProximal, coloFemur, tornozelo); nenhum alvo aqui.
 * Em HPF2 e DHS, o catálogo substitui os dados genéricos onde há cotas disponíveis.
 */
import { centrosPlacaTT, DHS, modeloTT } from '../../nucleo/implantes/catalogo/transtrocanterica'
import { cruz, dist, esc, girar, intersecao, medio, ponto, radianos, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { apiceDaCabeca } from '../../nucleo/femurProximal'
import { CATALOGO_TT } from '../../nucleo/autoImplante'
import { comprimentoComercial } from '../../nucleo/comercial'
import { MOLDE } from '../VisorSvg'
import { AnguloMolde, BarrilMolde, HasteMolde, Parafuso, PlacaMolde, placaRetaPerfil } from '../moldes/implantes'

/** Dimensões do molde educacional (mm), sem fonte: só para o desenho ficar na escala. */
export const DIM = {
  haste: { proxMm: 15.5, distMm: 10, segProxMm: 75, transicaoMm: 15, curtaMm: 180, bloqueioMm: 30, bloqueioMeiaMm: 15 },
  cefalico: { diamMm: 10.5 },
  /**
   * DHS (AB-03): parafuso deslizante com rosca de 12,7 mm (1/2 polegada) e haste lisa de 8 mm, que corre no canal do
   * barril (8,2 mm); barril de 38 mm com parede por fora do canal (Ø externo 12,7 mm). Técnica DHS e Campbell 15ª,
   * técnica 60.4, p. 2668 (a conferir). Os furos da placa são os mesmos do "Planejar sozinho" (CATALOGO_TT.furosPlaca).
   */
  dhs: { barrilDiamMm: 12.7, canalMm: 8.2, barrilMm: 38, placaEspMm: 5.5, furoMm: 16, furos: CATALOGO_TT.furosPlaca as number, cortMm: 4.5, parafusoDiamMm: 12.7, parafusoHasteMm: 8 },
  tercoTubo: { espacoMm: 12, pontaMm: 5, perfilMm: 2.5, parafusoMm: 3.5 },
  sindesmose: { diamMm: 3.5 },
  canulado: { diamMm: 7 },
}
/** Medidas da haste do molde, com as do caso (opções `hasteCurtaMm`, `hasteDistMm`, `hasteProxMm`) no lugar das genéricas: sem elas, nada muda. */
export const hasteDe = (o?: Record<string, number>): typeof DIM.haste => ({ ...DIM.haste,
  ...(o?.hasteCurtaMm ? { curtaMm: o.hasteCurtaMm } : {}), ...(o?.hasteDistMm ? { distMm: o.hasteDistMm } : {}), ...(o?.hasteProxMm ? { proxMm: o.hasteProxMm } : {}) })
export const AVISO_MOLDE = 'Molde genérico: medidas do modelo educacional, sem fonte e sem marca.'

const perp = (d: Vec) => vec(-d.y, d.x)

/* ---------------- fêmur proximal ---------------- */

export interface GeoFemur { centro: Vec; raio: number; meioColo: Vec; d: Vec }
export const geoFemur = (p: Record<string, Vec>): GeoFemur => ({
  centro: medio(p.cabecaA, p.cabecaB), raio: dist(p.cabecaA, p.cabecaB) / 2, meioColo: medio(p.coloA, p.coloB), d: unit(sub(p.diafB, p.diafA)),
})

/** Bordas da cabeça na reta perpendicular ao eixo do colo que passa pela ponta (inferior primeiro). null se a reta não cruza. */
export function bordasParker(ponta: Vec, g: GeoFemur): [Vec, Vec] | null {
  const n = perp(unit(sub(g.centro, g.meioColo)))
  const w = sub(ponta, g.centro), b = ponto(n, w), disc = b * b - (ponto(w, w) - g.raio * g.raio)
  if (!(disc >= 0)) return null
  const q1 = soma(ponta, esc(n, -b + Math.sqrt(disc))), q2 = soma(ponta, esc(n, -b - Math.sqrt(disc)))
  return q1.y >= q2.y ? [q1, q2] : [q2, q1]
}

export interface GeoCefalico { lateral: Vec | null; w: Vec; apice: Vec; parker: [Vec, Vec] | null }
/**
 * Parafuso cefálico no ângulo escolhido do implante (graus, contra a diáfise): passa pela ponta e sai na cortical
 * lateral (a reta pelo ponto marcado na cortical lateral, paralela à diáfise).
 */
export function geoCefalico(p: Record<string, Vec>, g: GeoFemur, anguloGraus: number): GeoCefalico {
  const lado = Math.sign(cruz(g.d, sub(g.centro, p.cortLat))) || 1
  const cands = [girar(g.d, radianos(anguloGraus)), girar(g.d, -radianos(anguloGraus))]
  const w = cands.find((c) => Math.sign(cruz(g.d, c)) === lado) ?? cands[0]
  return { lateral: intersecao(p.ponta, w, p.cortLat, g.d), w, apice: apiceDaCabeca(g.centro, g.raio, g.meioColo), parker: bordasParker(p.ponta, g) }
}

/** Haste cefalomedular curta: segmento proximal da entrada até a curva (no eixo da diáfise) e o distal pelo canal. */
export function geoHaste(p: Record<string, Vec>, g: GeoFemur, mmPx: number, H: typeof DIM.haste = DIM.haste) {
  const Lp = H.segProxMm / mmPx
  const t = ponto(sub(p.entrada, p.diafA), g.d), perpD = Math.abs(cruz(g.d, sub(p.entrada, p.diafA)))
  const curva = perpD < Lp ? soma(p.diafA, esc(g.d, t + Math.sqrt(Lp * Lp - perpD * perpD))) : soma(p.entrada, esc(g.d, Lp))
  const ponta = soma(curva, esc(g.d, (H.curtaMm - H.segProxMm) / mmPx))
  return { topo: p.entrada, curva, ponta }
}

/** Largura da diáfise na altura do eixo marcado (duas vezes a distância da cortical lateral ao eixo). */
const larguraDiafise = (p: Record<string, Vec>, g: GeoFemur) => 2 * Math.abs(cruz(g.d, sub(p.cortLat, p.diafA)))
/** Normal ao eixo da diáfise apontando para lateral (lado da cortical lateral marcada). */
const paraLateral = (p: Record<string, Vec>, g: GeoFemur) => { const n = perp(g.d); return ponto(n, sub(p.cortLat, p.diafA)) >= 0 ? n : esc(n, -1) }

/** Bloqueio distal: centro do furo e as duas pontas do parafuso. Com a largura da diáfise medida no nível do furo
 * (larguraMm), o parafuso vai da cortical lateral até 2 mm além da medial; sem ela, diáfise típica de 30 mm (sem fonte). */
export function geoBloqueio(p: Record<string, Vec>, g: GeoFemur, mmPx: number, larguraMm?: number, H: typeof DIM.haste = DIM.haste) {
  const h = geoHaste(p, g, mmPx, H), lat = paraLateral(p, g)
  const bloq = sub(h.ponta, esc(g.d, H.bloqueioMm / mmPx))
  const larg = larguraMm && Number.isFinite(larguraMm) ? larguraMm : 2 * H.bloqueioMeiaMm, meia = larg / 2 / mmPx
  const comprimentoMm = comprimentoComercial(larg + 2, 'usual', 'cima') // comprimento comercial (AB-07)
  return { centro: bloq, a: soma(bloq, esc(lat, meia)), b: sub(bloq, esc(lat, meia + 2 / mmPx)), comprimentoMm, medido: !!larguraMm }
}

export function MoldeHaste({ o, p, g, mmPx, k, cef, folgaMm, bloqueioLarguraMm, H = DIM.haste }: { o?: Record<string, number>; p: Record<string, Vec>; g: GeoFemur; mmPx: number; k: number; cef: GeoCefalico; /** elemento cefálico mais curto: começa esta distância para dentro da cortical lateral (folga da compressão) */ folgaMm?: number; /** largura da diáfise medida no nível do furo de bloqueio */ bloqueioLarguraMm?: number; /** medidas da haste do caso (hasteDe) */ H?: typeof DIM.haste }) {
  const h = geoHaste(p, g, mmPx, H)
  const bl = geoBloqueio(p, g, mmPx, bloqueioLarguraMm, H), bloq = bl.centro, lat = paraLateral(p, g)
  // bloqueio distal atravessando a diáfise: cabeça na cortical lateral, ponta 2 mm além da medial
  const bA = bl.a, bB = bl.b
  const m = modeloTT(o?.modeloTT), hpf = m?.tipo === 0 ? m : undefined
  const inicio = hpf && o?.cefalicoMm ? sub(p.ponta, esc(cef.w, o.cefalicoMm / mmPx))
    : cef.lateral && (folgaMm ? soma(cef.lateral, esc(cef.w, folgaMm / mmPx)) : hpf ? cef.lateral : sub(cef.lateral, esc(cef.w, 3 / mmPx)))
  return <>
    <HasteMolde topo={h.topo} curva={h.curva} ponta={h.ponta} proxMm={H.proxMm} distMm={H.distMm} transicaoMm={H.transicaoMm} mmPx={mmPx} k={k}
      furos={[{ centro: bloq, dir: esc(lat, -1), diamMm: hpf ? 4.5 : 5.3 }]} />
    <Parafuso a={bA} b={bB} diamMm={hpf ? 4.5 : 5} mmPx={mmPx} k={k} tipo="cortical" cor={MOLDE.ambar} />
    {inicio && <Parafuso a={inicio} b={p.ponta} diamMm={hpf?.diametroParafusoMm ?? DIM.cefalico.diamMm} roscaMm={hpf?.roscaMm} mmPx={mmPx} k={k} tipo="cefalico" cor={MOLDE.ambar} />}
    {cef.lateral && (() => { const v = intersecao(cef.lateral, cef.w, h.topo, sub(h.curva, h.topo)); return v && <AnguloMolde referencia={hpf ? ['transtrocanterica', 'hpf2'] : 'sem'} v={v} u1={cef.w} u2={g.d} k={k} cor={MOLDE.ciano} /> })()}
  </>
}

/** O parafuso cefálico cruza o segmento proximal da haste? */
export function cefalicoPassaNaHaste(p: Record<string, Vec>, g: GeoFemur, mmPx: number, cef: GeoCefalico, H: typeof DIM.haste = DIM.haste): boolean {
  if (!cef.lateral) return false
  const h = geoHaste(p, g, mmPx, H), x = intersecao(cef.lateral, cef.w, h.topo, sub(h.curva, h.topo))
  if (!x) return false
  const s = ponto(sub(x, h.topo), unit(sub(h.curva, h.topo))) / dist(h.topo, h.curva)
  return s > 0.05 && s < 0.98 && ponto(sub(x, cef.lateral), cef.w) > 0 && ponto(sub(p.ponta, x), cef.w) > 0
}

/** placaRetaPerfil acrescenta um raio em cada ponta. As medidas DHS incluem essas pontas. */
export function perfilDhs(ini: Vec, fim: Vec, dentro: Vec, mmPx: number) {
  const recuo = -DHS.espessuraMm / 2
  return placaRetaPerfil(ini, fim, dentro, DHS.espessuraMm, mmPx, [recuo, recuo])
}

export function MoldeDhs({ o, p, g, mmPx, k, cef, furos: nFuros }: { o?: Record<string, number>; p: Record<string, Vec>; g: GeoFemur; mmPx: number; k: number; cef: GeoCefalico; /** furos da placa lateral (padrão do molde: 4) */ furos?: number }) {
  if (!cef.lateral) return null
  const m = modeloTT(o?.modeloTT), dhs = m?.tipo === 1 ? m : undefined
  const D = { ...DIM.dhs, ...(dhs ? { placaEspMm: DHS.espessuraMm, cortMm: DHS.corticalMm } : {}), furos: dhs?.furos ?? nFuros ?? DIM.dhs.furos }, J = cef.lateral, lat = paraLateral(p, g)
  // a placa lateral assenta na cortical lateral (a reta pelo ponto marcado, paralela à diáfise), por fora
  // a placa começa logo acima de onde a parede de cima do barril encontra a face externa da placa
  const sen = Math.abs(cruz(g.d, cef.w)) || 1, meio = D.barrilDiamMm / 2 / mmPx / sen + (D.placaEspMm / mmPx) * Math.abs(ponto(g.d, cef.w)) / sen
  const ini = sub(J, esc(g.d, meio + 1.5 / mmPx))
  const fim = dhs ? soma(ini, esc(g.d, dhs.comprimentoMm / mmPx)) : soma(J, esc(g.d, (D.furoMm * D.furos + 12) / mmPx))
  const placa = dhs ? perfilDhs(ini, fim, sub(J, lat), mmPx) : placaRetaPerfil(ini, fim, sub(J, lat), D.placaEspMm, mmPx)
  const barrilIni = soma(J, esc(cef.w, -D.placaEspMm / mmPx / sen)), barrilFim = soma(J, esc(cef.w, D.barrilMm / mmPx))
  const larg = larguraDiafise(p, g)
  const cefA = dhs ? (o?.cefalicoMm ? sub(p.ponta, esc(cef.w, o.cefalicoMm / mmPx)) : J) : soma(J, esc(cef.w, (D.barrilMm - 14) / mmPx))
  const furos = dhs ? centrosPlacaTT(dhs).map(mm => soma(ini, esc(g.d, mm / mmPx))) : Array.from({ length: D.furos }, (_, i) => soma(J, esc(g.d, (D.furoMm * (i + 1) + 4) / mmPx)))
  return <>
    <PlacaMolde contorno={placa.contorno} k={k} />
    <BarrilMolde ini={barrilIni} fim={barrilFim} diamMm={D.barrilDiamMm} canalMm={D.canalMm} mmPx={mmPx} k={k} base={{ p: placa.externo(J), d: g.d }} />
    {/* parafuso deslizante: a haste lisa de 8 mm entra no canal do barril (8,2 mm); a rosca de 12,7 mm fica na cabeça */}
    <Parafuso a={cefA} b={p.ponta} diamMm={dhs?.diametroParafusoMm ?? D.parafusoDiamMm} hasteMm={D.parafusoHasteMm} {...(dhs && { corpoMm: DHS.corpoMm, passoMm: DHS.passoRoscaMm, roscaMm: o?.roscaTT })} mmPx={mmPx} k={k} tipo="cefalico" cor={MOLDE.ambar} />
    {furos.map((f, i) => <Parafuso key={i} a={placa.externo(f)} b={sub(f, esc(lat, larg + 1.5 / mmPx))} diamMm={D.cortMm} mmPx={mmPx} k={k} tipo="cortical" cor={MOLDE.ambar} />)}
    <AnguloMolde referencia={dhs ? ['transtrocanterica', 'dhs-502'] : 'sem'} v={placa.externo(J)} u1={cef.w} u2={g.d} k={k} cor={MOLDE.ciano} />
  </>
}

/* ---------------- tornozelo ---------------- */

/** Placa terço de tubo vista de perfil na AP, pela cortical lateral da fíbula: furos a cada 12 mm (conferir). */
export function geoTercoTubo(p: Record<string, Vec>, furos: number, mmPx: number, lateral: Vec) {
  const T = DIM.tercoTubo, d = unit(sub(p.placaB, p.placaA))
  const comprMm = (furos - 1) * T.espacoMm + 2 * T.pontaMm
  const fim = soma(p.placaA, esc(d, comprMm / mmPx))
  const n = perp(d), fora = ponto(n, lateral) > 0 ? n : esc(n, -1)
  const centros = Array.from({ length: furos }, (_, i) => soma(p.placaA, esc(d, (T.pontaMm + i * T.espacoMm) / mmPx)))
  return { d, fim, fora, centros, comprMm }
}

export function MoldeTercoTubo({ p, furos, mmPx, k, lateral, larguraFibulaMm }: { p: Record<string, Vec>; furos: number; mmPx: number; k: number; lateral: Vec; larguraFibulaMm: number }) {
  const T = DIM.tercoTubo, g = geoTercoTubo(p, furos, mmPx, lateral)
  const placa = placaRetaPerfil(p.placaA, g.fim, sub(p.placaA, g.fora), T.perfilMm, mmPx)
  // cada parafuso vai até a borda medial da fíbula (a reta pelos dois pontos marcados nela), no máximo a largura
  // da fíbula medida a 1 cm do plafond: só o desenho, sem sugerir comprimento
  const teto = (Number.isFinite(larguraFibulaMm) && larguraFibulaMm > 4 ? larguraFibulaMm : 15) / mmPx
  const dentro = esc(g.fora, -1), medial = sub(p.fibMed, p.tfA)
  const prof = (c: Vec) => { const x = intersecao(c, dentro, p.tfA, medial), t = x ? ponto(sub(x, c), dentro) : NaN; return (t > 2 / mmPx ? Math.min(t, teto) : teto) + 1 / mmPx }
  return <>
    <PlacaMolde contorno={placa.contorno} k={k} />
    {g.centros.map((c, i) => <Parafuso key={i} a={placa.externo(c)} b={soma(c, esc(dentro, prof(c)))} diamMm={T.parafusoMm} mmPx={mmPx} k={k} tipo="cortical" cor={MOLDE.ambar} />)}
  </>
}
