/**
 * Biblioteca única dos moldes da v2: o mesmo desenho de parafuso, placa de perfil, haste e barril em todos os
 * módulos (planalto, trauma, tornozelo, fêmur proximal, colo). Estilo de molde de fabricante (template de acetato),
 * PLANO, nunca 3D (Tales, 14/12/2026: "3D é feio"): contorno nítido de 1 a 1,5 px numa cor só sobre um halo escuro
 * fino, preenchimento translúcido uniforme (~10%), eixo tracejado, rosca em traços finos a cada passo, furos como
 * contornos, graduação em mm ao longo da haste e o ângulo do implante marcado. Sem gradiente, brilho nem sombra.
 *
 * Só DESENHO. Nenhuma medida, regra de comprimento ou alvo sai daqui; as proporções (núcleo, passo, cabeça)
 * são do modelo educacional, sem fonte e sem marca, e servem só para o molde parecer o implante na escala.
 */
import { cruz, dist, esc, intersecao, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import type { ReferenciaRotulo } from '../laudo/referenciaRotulo'
import { Etiqueta, Molde, MOLDE, caminhoPts } from '../VisorSvg'

export type TipoParafuso = 'cortical' | 'bloqueado' | 'esponjosa' | 'canulado' | 'cefalico' | 'semCabeca'

interface Espec {
  /** diâmetro do núcleo (raiz da rosca) como fração do diâmetro externo */
  nucleo: number
  passoMm: number
  /** rosca parcial: comprimento da rosca na ponta (mm); sem isso, rosca total */
  roscaMm?: number
  /** diâmetro da haste lisa (rosca parcial) como fração do externo */
  haste?: number
  /** rosca também na cauda (parafuso de compressão sem cabeça): comprimento dela (mm) */
  roscaCaudaMm?: number
  cabeca: { forma: 'domo' | 'conica' | 'sem'; d: number; h: number }
  ponta: 'afilada' | 'romba'
}

/** Proporções do modelo educacional (sem fonte): cabeça ~1,6 a 1,75× a rosca, altura pequena, ponta curta. */
export const ESPEC_PARAFUSO: Record<TipoParafuso, Espec> = {
  cortical: { nucleo: 0.69, passoMm: 1.25, cabeca: { forma: 'domo', d: 1.75, h: 0.6 }, ponta: 'afilada' },
  // cabeça rosqueada cônica, embutida na espessura da placa
  bloqueado: { nucleo: 0.78, passoMm: 1.25, cabeca: { forma: 'conica', d: 1.45, h: 0.85 }, ponta: 'afilada' },
  esponjosa: { nucleo: 0.55, passoMm: 2.75, roscaMm: 16, haste: 0.62, cabeca: { forma: 'domo', d: 1.6, h: 0.45 }, ponta: 'afilada' },
  canulado: { nucleo: 0.6, passoMm: 2.75, roscaMm: 16, haste: 0.66, cabeca: { forma: 'domo', d: 1.6, h: 0.45 }, ponta: 'afilada' },
  // parafuso cefálico (deslizante): sem cabeça, haste lisa larga e rosca grossa na ponta, que é romba
  cefalico: { nucleo: 0.74, passoMm: 3, roscaMm: 24, haste: 0.76, cabeca: { forma: 'sem', d: 1, h: 0 }, ponta: 'romba' },
  // canulado sem cabeça (compressão): rosca na ponta e na cauda, haste lisa no meio, a cauda embutida no osso
  semCabeca: { nucleo: 0.62, passoMm: 1.1, roscaMm: 7, roscaCaudaMm: 5, haste: 0.72, cabeca: { forma: 'sem', d: 1, h: 0 }, ponta: 'afilada' },
}

/** preenchimento translúcido uniforme do acetato */
export const VEU = 0.1
const LARG_PARAFUSO = 1.1

/**
 * Parafuso em molde. `a` é onde a cabeça assenta (face externa da placa ou a cortical de entrada) e `b` a ponta.
 * A cabeça "domo" fica por fora de `a`; a "conica" (bloqueado) fica embutida a partir de `a`, na espessura da placa.
 */
export function Parafuso({ a, b, diamMm, mmPx, k, tipo = 'cortical', cor = MOLDE.ciano, roscaMm, corpoMm, passoMm, hasteMm }: {
  a: Vec; b: Vec; diamMm: number; mmPx: number; k: number; tipo?: TipoParafuso; cor?: string; roscaMm?: number; corpoMm?: number; passoMm?: number
  /** diâmetro da haste lisa em mm (no lugar da fração do tipo): o parafuso deslizante da DHS tem rosca de 12,7 e haste de 8 */
  hasteMm?: number
}) {
  const E = ESPEC_PARAFUSO[tipo]
  const L = Math.hypot(b.x - a.x, b.y - a.y)
  if (!(L > 0) || !(mmPx > 0)) return null
  const d = vec((b.x - a.x) / L, (b.y - a.y) / L), n = vec(-d.y, d.x)
  const px = (mm: number) => mm / mmPx
  const P = (t: number, s: number) => vec(a.x + d.x * t + n.x * s, a.y + d.y * t + n.y * s)
  const R = px(diamMm) / 2, r = R * E.nucleo, passo = px(passoMm ?? E.passoMm)
  const rHaste = corpoMm && corpoMm > 0 ? px(corpoMm) / 2 : E.haste ? (hasteMm && hasteMm > 0 ? px(hasteMm) / 2 : R * E.haste) : R
  // ponta: afilada curta (0,6 D) até 0,3 R; romba = meia elipse curta
  const lPonta = Math.min(L * 0.3, E.ponta === 'romba' ? R * 0.7 : R * 1.2)
  const tPonta = L - lPonta
  const parcial = roscaMm ?? E.roscaMm
  const tRosca = parcial ? Math.max(px(1), L - px(parcial)) : E.cabeca.forma === 'conica' ? px(E.cabeca.h * diamMm) : px(0.6)
  const passoTela = passo / k
  // rosca em linhas finas a cada passo (como a placa do planalto); o perfil serrilhado só na rosca grossa
  // (esponjosa, canulado, cefálico) e só quando o passo fica largo na tela
  const serrilhado = (passoMm ?? E.passoMm) >= 2.5 && passoTela >= 7, linhas = passoTela >= 2.2

  // um lado do contorno (s = +1 ou -1), da cabeça à ponta; a rosca do lado de baixo vem meio passo depois (hélice)
  const lado = (s: 1 | -1): Vec[] => {
    const pts: Vec[] = []
    const C = E.cabeca, rc = (C.d * px(diamMm)) / 2, hc = C.h * px(diamMm)
    if (C.forma === 'domo') {
      // domo baixo por fora de a: topo plano com cantos arredondados, apoio largo
      pts.push(P(-hc, s * rc * 0.62), P(-hc * 0.82, s * rc * 0.9), P(-hc * 0.5, s * rc), P(-hc * 0.08, s * rc * 0.97), P(0, s * rc * 0.9), P(0, s * rHaste))
    } else if (C.forma === 'conica') {
      // cabeça rosqueada cônica embutida: larga em a, estreita no fim da espessura
      pts.push(P(0, s * rc), P(hc, s * rc * 0.8), P(hc, s * rHaste))
    } else {
      // sem cabeça: topo plano com chanfro pequeno; com rosca na cauda, ela ocupa o diâmetro todo no começo
      if (E.roscaCaudaMm) pts.push(P(0, s * R * 0.8), P(R * 0.18, s * R), P(Math.min(px(E.roscaCaudaMm), tRosca * 0.45), s * R), P(Math.min(px(E.roscaCaudaMm), tRosca * 0.45), s * rHaste))
      else pts.push(P(0, s * rHaste * 0.8), P(R * 0.18, s * rHaste))
    }
    // haste lisa até o começo da rosca
    if (E.haste) pts.push(P(tRosca, s * rHaste))
    const ini = tRosca
    if (serrilhado) {
      const fase = s === 1 ? 0 : passo / 2
      pts.push(P(ini, s * r))
      for (let t = ini + fase + passo * 0.25; t < tPonta - passo * 0.25; t += passo) {
        pts.push(P(t, s * R), P(Math.min(t + passo * 0.5, tPonta), s * r))
      }
      pts.push(P(tPonta, s * r))
    } else {
      pts.push(P(ini, s * R), P(tPonta, s * R))
    }
    // ponta
    if (E.ponta === 'romba') {
      const r0 = serrilhado ? r : R
      for (let i = 1; i <= 4; i++) { const ang = (Math.PI / 2) * (i / 5); pts.push(P(tPonta + lPonta * Math.sin(ang), s * r0 * Math.cos(ang))) }
    } else {
      pts.push(P(tPonta + lPonta * 0.78, s * R * 0.3))
    }
    return pts
  }
  const cima = lado(1), baixo = lado(-1)
  const contorno = caminhoPts([...cima, P(L, 0), ...baixo.reverse()])

  // linhas da rosca: finas, inclinadas (hélice), a cada passo
  const roscas: string[] = []
  if (linhas) {
    const r0 = serrilhado ? r : R * 0.98
    for (let t = tRosca + passo * 0.25; t + passo * 0.5 < tPonta; t += passo) {
      const p1 = P(t, r0), p2 = P(t + passo * 0.5, -r0)
      roscas.push(`M${p1.x} ${p1.y}L${p2.x} ${p2.y}`)
    }
    if (E.roscaCaudaMm) for (let t = passo * 0.4; t + passo * 0.5 < Math.min(px(E.roscaCaudaMm), tRosca * 0.45); t += passo) {
      const p1 = P(t, R * 0.98), p2 = P(t + passo * 0.5, -R * 0.98)
      roscas.push(`M${p1.x} ${p1.y}L${p2.x} ${p2.y}`)
    }
  }
  // detalhes discretos: sextavado da cabeça, roscas da cabeça bloqueada e o canal do canulado
  const det: string[] = []
  const C = E.cabeca, rc = (C.d * px(diamMm)) / 2, hc = C.h * px(diamMm)
  if (C.forma === 'domo' && hc / k > 3) { const w = rc * 0.36, q = [P(-hc, w), P(-hc * 0.4, w), P(-hc * 0.4, -w), P(-hc, -w)]; det.push(caminhoPts(q, false)) }
  if (C.forma === 'conica' && hc / k > 3) for (let i = 1; i <= 3; i++) { const t = (hc * i) / 4, w = rc * (1 - 0.2 * (t / hc)) * 0.98; const p1 = P(t, w), p2 = P(t + hc * 0.12, -w); det.push(`M${p1.x} ${p1.y}L${p2.x} ${p2.y}`) }
  if ((tipo === 'canulado' || tipo === 'semCabeca') && R / k > 2.5) { const p1 = P(-hc, 0), p2 = P(L - lPonta * 0.5, 0); det.push(`M${p1.x} ${p1.y}L${p2.x} ${p2.y}`) }

  return (
    <g style={{ pointerEvents: 'none' }}>
      <Molde d={contorno} k={k} cor={cor} larg={LARG_PARAFUSO} veu={VEU} halo={serrilhado ? 0.9 : 1.1} />
      {roscas.length > 0 && <path d={roscas.join('')} stroke={cor} strokeOpacity={0.5} strokeWidth={0.6 * k} fill="none" />}
      {det.length > 0 && <path d={det.join('')} stroke={cor} strokeOpacity={0.5} strokeWidth={0.6 * k} fill="none" strokeDasharray={tipo === 'canulado' || tipo === 'semCabeca' ? `${3 * k} ${3 * k}` : undefined} />}
    </g>
  )
}

/* ---------------- placa de perfil ---------------- */

export interface PlacaGeo {
  /** contorno fechado da placa vista de perfil */
  contorno: Vec[]
  /** normal para fora do osso */
  fora: Vec
  /** espessura em px */
  esp: number
  /** ponto da face externa sobre um ponto da face óssea */
  externo: (q: Vec) => Vec
}

/**
 * Placa reta de perfil (terço de tubo, DHS, placa de suporte): faixa da espessura por FORA da face óssea `a`→`b`,
 * com as pontas arredondadas (meia-volta da espessura). `dentro` é qualquer ponto do lado do osso.
 */
export function placaRetaPerfil(a: Vec, b: Vec, dentro: Vec, espMm: number, mmPx: number, alemMm: [number, number] = [0, 0]): PlacaGeo {
  const u = unit(sub(b, a))
  let fora = vec(-u.y, u.x)
  if ((dentro.x - a.x) * fora.x + (dentro.y - a.y) * fora.y > 0) fora = esc(fora, -1)
  const e = espMm / mmPx, r = e / 2
  const i0 = soma(a, esc(u, -alemMm[0] / mmPx)), i1 = soma(b, esc(u, alemMm[1] / mmPx))
  const m0 = soma(i0, esc(fora, r)), m1 = soma(i1, esc(fora, r))
  const arco = (c: Vec, ini: number) => Array.from({ length: 9 }, (_, j) => {
    const t = ini + (Math.PI * j) / 8
    return soma(c, soma(esc(fora, -Math.cos(t) * r), esc(u, Math.sin(t) * r)))
  })
  return { contorno: [...arco(m1, 0), ...arco(m0, Math.PI)], fora, esp: e, externo: (q) => soma(q, esc(fora, e)) }
}

/** Contorno da placa em molde (mesmo traço do planalto). */
export function PlacaMolde({ contorno, k, cor = MOLDE.ciano }: { contorno: Vec[]; k: number; cor?: string }) {
  return <Molde d={caminhoPts(contorno)} k={k} cor={cor} veu={VEU} />
}

/**
 * Orifício vazio da placa de perfil: as duas paredes do furo atravessando a espessura, finas e discretas.
 * Furo com parafuso não precisa dele: a cabeça do parafuso mostra o orifício.
 */
export function FuroPerfil({ externo, interno, diamMm, mmPx, k, cor = MOLDE.ciano }: { externo: Vec; interno: Vec; diamMm: number; mmPx: number; k: number; cor?: string }) {
  const d = unit(sub(interno, externo)), n = vec(-d.y, d.x), h = diamMm / mmPx / 2
  const l1 = [soma(externo, esc(n, h)), soma(interno, esc(n, h))], l2 = [soma(externo, esc(n, -h)), soma(interno, esc(n, -h))]
  return <path d={`${caminhoPts(l1, false)}${caminhoPts(l2, false)}`} stroke={cor} strokeOpacity={0.75} strokeWidth={0.8 * k} fill="none" style={{ pointerEvents: 'none' }} />
}

/* ---------------- haste intramedular ---------------- */

/**
 * Haste intramedular em molde: segmento proximal largo (topo plano com chanfro), transição cônica para o
 * distal, ponta arredondada levemente afilada e os furos de bloqueio como passagens finas.
 * `topo`→`curva` é o eixo proximal; `curva`→`ponta` o distal.
 */
export function HasteMolde({ topo, curva, ponta, proxMm, distMm, transicaoMm, mmPx, k, cor = MOLDE.ciano, furos = [] }: {
  topo: Vec; curva: Vec; ponta: Vec; proxMm: number; distMm: number; transicaoMm: number; mmPx: number; k: number; cor?: string
  /** furos de bloqueio: centro no eixo, direção do parafuso e diâmetro do furo (mm) */
  furos?: { centro: Vec; dir: Vec; diamMm: number }[]
}) {
  const d1 = unit(sub(curva, topo)), d2 = unit(sub(ponta, curva))
  const n1 = vec(-d1.y, d1.x), n2 = vec(-d2.y, d2.x)
  const hp = proxMm / mmPx / 2, hd = distMm / mmPx / 2, ch = Math.min(hp * 0.25, 2 / mmPx)
  const tr = soma(curva, esc(d2, transicaoMm / mmPx))
  const af = soma(ponta, esc(d2, -(hd + 10 / mmPx))) // começo do afilamento da ponta
  const rp = hd * 0.82, cp = soma(ponta, esc(d2, -rp))
  const lado = (s: 1 | -1) => [
    soma(soma(topo, esc(n1, s * hp)), esc(d1, ch)),
    soma(curva, esc(n1, s * hp)),
    soma(tr, esc(n2, s * hd)),
    soma(af, esc(n2, s * hd)),
    soma(cp, esc(n2, s * rp)),
  ]
  const arcoPonta = Array.from({ length: 7 }, (_, j) => { const t = (Math.PI * (j + 1)) / 8; return soma(cp, soma(esc(n2, Math.cos(t) * rp), esc(d2, Math.sin(t) * rp))) })
  const cima = lado(1), baixo = lado(-1)
  const contorno = [soma(topo, esc(n1, hp - ch)), ...cima, ...arcoPonta, ...baixo.reverse(), soma(topo, esc(n1, -(hp - ch)))]
  // furos de bloqueio como contornos: o retângulo do furo atravessando a haste, com a largura local dela
  const passeTr = ponto(sub(tr, curva), d2)
  const furosD = furos.map((f) => {
    const n = vec(-f.dir.y, f.dir.x), h = f.diamMm / mmPx / 2
    const alem = ponto(sub(f.centro, curva), d2)
    const w = (alem > passeTr ? hd : alem > 0 ? hp + ((hd - hp) * alem) / (passeTr || 1) : hp) * 0.98
    const p = (s: number, t: number) => soma(f.centro, soma(esc(n, s * h), esc(f.dir, t)))
    return caminhoPts([p(1, -w), p(1, w), p(-1, w), p(-1, -w)])
  })
  // tampa: a linha onde a tampa assenta, 3 mm abaixo do topo (só um traço, nada aumenta o comprimento)
  const tq = soma(topo, esc(d1, Math.min(3 / mmPx, dist(topo, curva) * 0.2)))
  const tampa = caminhoPts([soma(tq, esc(n1, hp * 0.98)), soma(tq, esc(n1, -hp * 0.98))], false)
  // eixo tracejado discreto, como nas transparências
  const eixo = `${caminhoPts([topo, curva, ponta], false)}`
  return (
    <g style={{ pointerEvents: 'none' }}>
      <Molde d={caminhoPts(contorno)} k={k} cor={cor} veu={VEU} />
      <path d={eixo} stroke={cor} strokeOpacity={0.45} strokeWidth={0.6 * k} strokeDasharray={`${6 * k} ${4 * k}`} fill="none" />
      <path d={tampa} stroke={cor} strokeOpacity={0.7} strokeWidth={0.7 * k} fill="none" />
      {furosD.length > 0 && <path d={furosD.join('')} stroke={cor} strokeWidth={0.8 * k} fill={cor} fillOpacity={0.18} />}
      <Graduacao pts={[topo, curva, ponta]} lado={hp} mmPx={mmPx} k={k} cor={cor} />
    </g>
  )
}

/**
 * Graduação em mm ao longo de um eixo (polilinha), como a régua impressa no template: traço curto a cada 10 mm,
 * longo a cada 50 mm com o número. Fica por fora da peça, a `lado` px do eixo. Só desenho.
 */
export function Graduacao({ pts, lado, mmPx, k, cor = MOLDE.ciano, passoMm = 10, numeroMm = 50 }: {
  pts: Vec[]; lado: number; mmPx: number; k: number; cor?: string; passoMm?: number; numeroMm?: number
}) {
  if (!(mmPx > 0) || pts.length < 2) return null
  const passo = passoMm / mmPx
  // na tela, menos de 5 px entre traços vira ruído: a graduação some
  if (passo / k < 5) return null
  const tracos: string[] = [], nums: { p: Vec; t: string }[] = []
  let acum = 0, prox = passo
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = dist(a, b)
    if (!(L > 0)) continue
    const d = unit(sub(b, a)), n = vec(-d.y, d.x)
    while (prox <= acum + L + 1e-6) {
      const q = soma(a, esc(d, prox - acum)), mm = Math.round(prox * mmPx)
      const longo = mm % numeroMm === 0, c = (longo ? 6 : 3.5) * k
      const p0 = soma(q, esc(n, lado + 2 * k)), p1 = soma(q, esc(n, lado + 2 * k + c))
      tracos.push(`M${p0.x} ${p0.y}L${p1.x} ${p1.y}`)
      if (longo) nums.push({ p: soma(q, esc(n, lado + 2 * k + c + 7 * k)), t: String(mm) })
      prox += passo
    }
    acum += L
  }
  return (
    <g className="c-impl" style={{ pointerEvents: 'none' }}>
      <path d={tracos.join('')} stroke={MOLDE.halo} strokeWidth={1.6 * k} fill="none" />
      <path d={tracos.join('')} stroke={cor} strokeWidth={0.75 * k} fill="none" />
      {nums.map((x, i) => <text key={i} x={x.p.x} y={x.p.y} fontSize={8.5 * k} fill={cor} stroke="#0b0c0d" strokeWidth={2.4 * k} paintOrder="stroke" fontWeight={700} textAnchor="middle" dominantBaseline="middle" fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif">{x.t}</text>)}
    </g>
  )
}

/**
 * Ângulo do implante marcado como no template: arco fino entre dois eixos que se cruzam em `v`, com o valor em
 * graus. `u1` e `u2` são as direções a partir do vértice (o ângulo desenhado é o de dentro, entre elas).
 */
export function AnguloMolde({ v, u1, u2, k, cor = MOLDE.ciano, raio = 26, referencia = 'sem' }: { referencia?: ReferenciaRotulo; v: Vec; u1: Vec; u2: Vec; k: number; cor?: string; raio?: number }) {
  const a = unit(u1), b = unit(u2)
  const ang = Math.acos(Math.max(-1, Math.min(1, ponto(a, b))))
  if (!Number.isFinite(ang)) return null
  const r = raio * k, p1 = soma(v, esc(a, r)), p2 = soma(v, esc(b, r))
  const varre = cruz(a, b) > 0 ? 1 : 0
  const meio = unit(soma(a, b)), t = soma(v, esc(meio, r + 12 * k))
  return (
    <g className="c-impl" style={{ pointerEvents: 'none' }}>
      <path d={`M${p1.x} ${p1.y}A${r} ${r} 0 0 ${varre} ${p2.x} ${p2.y}`} fill="none" stroke={MOLDE.halo} strokeWidth={2.2 * k} />
      <path d={`M${p1.x} ${p1.y}A${r} ${r} 0 0 ${varre} ${p2.x} ${p2.y}`} fill="none" stroke={cor} strokeWidth={1 * k} />
      <circle cx={v.x} cy={v.y} r={2.2 * k} fill={cor} stroke="#0b0c0d" strokeWidth={0.8 * k} />
      <Etiqueta p={vec(t.x - 16 * k, t.y + 4 * k)} k={k} cor={cor} referencia={referencia}>{Math.round((ang * 180) / Math.PI)}°</Etiqueta>
    </g>
  )
}

/* ---------------- barril do DHS ---------------- */

/** Barril do DHS: tubo de parede fina (contorno externo e o canal interno discreto) a partir da placa. */
export function BarrilMolde({ ini, fim, diamMm, canalMm, mmPx, k, cor = MOLDE.ciano, base }: {
  ini: Vec; fim: Vec; diamMm: number; canalMm: number; mmPx: number; k: number; cor?: string
  /** reta onde o barril nasce (a face da placa): cada parede começa nela, em vez de num corte reto em `ini` */
  base?: { p: Vec; d: Vec }
}) {
  const d = unit(sub(fim, ini)), n = vec(-d.y, d.x), h = diamMm / mmPx / 2, c = canalMm / mmPx / 2, ch = Math.min(h * 0.2, 1.5 / mmPx)
  const nasce = (s: number) => (base && intersecao(soma(ini, esc(n, s)), d, base.p, base.d)) || soma(ini, esc(n, s))
  const contorno = [nasce(h), soma(soma(fim, esc(d, -ch)), esc(n, h)), soma(fim, esc(n, h - ch)), soma(fim, esc(n, -(h - ch))), soma(soma(fim, esc(d, -ch)), esc(n, -h)), nasce(-h)]
  const canal = `${caminhoPts([nasce(c), soma(fim, esc(n, c))], false)}${caminhoPts([nasce(-c), soma(fim, esc(n, -c))], false)}`
  return (
    <g style={{ pointerEvents: 'none' }}>
      <Molde d={caminhoPts(contorno, false)} k={k} cor={cor} veu={VEU} />
      <path d={canal} stroke={cor} strokeOpacity={0.4} strokeWidth={0.6 * k} fill="none" />
    </g>
  )
}

/* ---------------- fio de Kirschner e cerclagem ---------------- */

/**
 * Fio de Kirschner em molde: haste lisa com o diâmetro em escala, ponta em trocarte curta em `b` e, se pedido, a
 * ponta dobrada em gancho (180°) em `a`, como na banda de tensão. Só desenho.
 */
export function FioMolde({ a, b, diamMm, mmPx, k, cor = MOLDE.ciano, gancho = false }: {
  a: Vec; b: Vec; diamMm: number; mmPx: number; k: number; cor?: string; gancho?: boolean
}) {
  const L = Math.hypot(b.x - a.x, b.y - a.y)
  if (!(L > 0) || !(mmPx > 0)) return null
  const d = unit(sub(b, a)), n = vec(-d.y, d.x), h = Math.max(diamMm / mmPx / 2, 0.6 * k)
  const tp = Math.min(L * 0.2, h * 2.4)
  const P = (t: number, s: number) => soma(a, soma(esc(d, t), esc(n, s)))
  const contorno = [P(0, h), P(L - tp, h), P(L, 0), P(L - tp, -h), P(0, -h)]
  // gancho: meia-volta de raio 2,5 mm para o lado n, com a ponta curta voltando ao longo do fio, desenhado como
  // faixa de contorno (mesmo traço e véu do fio), não como linha grossa cheia
  const r = Math.max(2.5 / mmPx, h * 1.6), c = soma(a, esc(n, r))
  const u = (t: number) => soma(esc(n, -Math.cos(t)), esc(d, -Math.sin(t)))
  const arco = (rr: number, ida: boolean) => Array.from({ length: 13 }, (_, j) => { const t = (Math.PI * (ida ? j : 12 - j)) / 12; return soma(c, esc(u(t), rr)) })
  const perna = 4 / mmPx, fimC = soma(c, esc(n, r))
  const gancho_ = gancho ? [...arco(r + h, true), soma(soma(fimC, esc(n, h)), esc(d, perna)), soma(soma(fimC, esc(n, -h)), esc(d, perna)), ...arco(r - h, false)] : []
  return (
    <g style={{ pointerEvents: 'none' }}>
      <Molde d={caminhoPts(contorno)} k={k} cor={cor} veu={VEU} larg={1} />
      {gancho && <Molde d={caminhoPts(gancho_)} k={k} cor={cor} veu={VEU} larg={1} />}
    </g>
  )
}

/** Cerclagem de fio de aço (em oito, na banda de tensão): linha fina pelos pontos dados, com o furo transverso. */
export function CerclagemMolde({ pts, furo, furoMm, mmPx, k, cor = MOLDE.ambar }: { pts: Vec[]; furo?: Vec; furoMm?: number; mmPx: number; k: number; cor?: string }) {
  return (
    <g style={{ pointerEvents: 'none' }}>
      <Molde d={caminhoPts(pts, false)} k={k} cor={cor} veu={0} larg={1.1} />
      {furo && furoMm && <Molde d={`M${furo.x - furoMm / mmPx / 2} ${furo.y}a${furoMm / mmPx / 2} ${furoMm / mmPx / 2} 0 1 0 ${furoMm / mmPx} 0a${furoMm / mmPx / 2} ${furoMm / mmPx / 2} 0 1 0 ${-furoMm / mmPx} 0Z`} k={k} cor={cor} veu={0.1} larg={1} />}
    </g>
  )
}
