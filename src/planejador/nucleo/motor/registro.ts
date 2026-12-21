/**
 * Registro de um atlas (caso com marcos postos à mão) a uma radiografia nova, puro e sem DOM.
 *
 * 1. Global, em pirâmide: busca exaustiva no nível grosso (64 px) de escala, rotação, espelho e translação por
 *    correlação normalizada (NCC) da região dos marcos do atlas; os melhores candidatos são refinados como afim
 *    completa (Nelder-Mead) nos níveis de 128 e 256 px.
 * 2. Local, por marco, no nível de 512 px: a janela do atlas em volta do marco, levada pela afim, é procurada
 *    numa vizinhança restrita da posição prevista (casamento de janela por NCC, com leve preferência pelo
 *    lugar previsto). O pico e a diferença para o segundo pico dão a qualidade do casamento.
 */
import { amostrar, type Nivel, type Preparada } from './cinza'
import type { Vec } from '../geometria'

export interface Caixa { x: number; y: number; w: number; h: number }
/** x = a·u + b·v + tx; y = c·u + d·v + ty  (u, v: px originais do atlas; x, y: px originais do alvo) */
export interface Afim { a: number; b: number; c: number; d: number; tx: number; ty: number }

export const aplicar = (A: Afim, p: Vec): Vec => ({ x: A.a * p.x + A.b * p.y + A.tx, y: A.c * p.x + A.d * p.y + A.ty })
export function inversa(A: Afim): Afim {
  const det = A.a * A.d - A.b * A.c
  const a = A.d / det, b = -A.b / det, c = -A.c / det, d = A.a / det
  return { a, b, c, d, tx: -(a * A.tx + b * A.ty), ty: -(c * A.tx + d * A.ty) }
}
/** escala média da afim (raiz do determinante, em módulo) */
export const escalaAfim = (A: Afim) => Math.sqrt(Math.abs(A.a * A.d - A.b * A.c))
export const espelhada = (A: Afim) => A.a * A.d - A.b * A.c < 0

/** Parâmetros de busca: translação do centro, log da escala, rotação, log da razão de aspecto, cisalhamento. */
export interface Param { cx: number; cy: number; ls: number; th: number; asp: number; sh: number; flip: boolean }
export function afimDe(p: Param, centroAtlas: Vec): Afim {
  const s = Math.exp(p.ls), co = Math.cos(p.th), si = Math.sin(p.th), ea = Math.exp(p.asp), f = p.flip ? -1 : 1
  // M = s · R(θ) · [[e^α, sh], [0, e^−α]] · diag(f, 1)
  const m11 = ea * f, m12 = p.sh, m22 = 1 / ea
  const a = s * (co * m11), b = s * (co * m12 - si * m22), c = s * (si * m11), d = s * (si * m12 + co * m22)
  return { a, b, c, d, tx: p.cx - a * centroAtlas.x - b * centroAtlas.y, ty: p.cy - c * centroAtlas.x - d * centroAtlas.y }
}

/** Pontos do atlas usados na correlação: posições (px originais do atlas) e valores normalizados (média 0, norma 1). */
export interface Modelo { u: Float32Array; v: Float32Array; val: Float32Array; ch: Uint8Array; n: number }
export function modelo(niv: Nivel, roi: Caixa, maxPts: number): Modelo {
  const f = niv.f, x0 = Math.max(0, Math.floor(roi.x * f)), y0 = Math.max(0, Math.floor(roi.y * f))
  const x1 = Math.min(niv.im.w - 1, Math.ceil((roi.x + roi.w) * f)), y1 = Math.min(niv.im.h - 1, Math.ceil((roi.y + roi.h) * f))
  const total = Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1)), passo = Math.max(1, Math.round(Math.sqrt((2 * total) / maxPts)))
  const u: number[] = [], v: number[] = [], val: number[] = [], ch: number[] = []
  // dois canais: intensidade normalizada e gradiente normalizado, cada um com média 0 e norma 1/√2
  for (const c of [0, 1]) {
    const im = c ? niv.g : niv.im, ini = val.length
    for (let y = y0; y <= y1; y += passo) for (let x = x0; x <= x1; x += passo) {
      const i = y * niv.im.w + x
      if (!niv.m[i]) continue
      u.push(x / f); v.push(y / f); val.push(im.d[i]); ch.push(c)
    }
    let mu = 0
    for (let k = ini; k < val.length; k++) mu += val[k]
    mu /= Math.max(1, val.length - ini)
    let nn = 0
    for (let k = ini; k < val.length; k++) { val[k] -= mu; nn += val[k] * val[k] }
    nn = Math.sqrt(2 * nn) || 1
    for (let k = ini; k < val.length; k++) val[k] /= nn
  }
  return { u: Float32Array.from(u), v: Float32Array.from(v), val: Float32Array.from(val), ch: Uint8Array.from(ch), n: val.length }
}

/**
 * NCC entre o modelo e o alvo sob a afim (bilinear). Pontos que caem fora da imagem ou da parte útil do alvo
 * não contam; a cobertura baixa pune o escore (um atlas "encaixado" só por um canto não vale).
 */
export function escore(mod: Modelo, alvo: Nivel, A: Afim): number {
  const f = alvo.f, im = alvo.im
  let sx = 0, sxx = 0, sxy = 0, sy = 0, syy = 0, n = 0
  for (let i = 0; i < mod.n; i++) {
    const u = mod.u[i], v = mod.v[i]
    const x = (A.a * u + A.b * v + A.tx) * f, y = (A.c * u + A.d * v + A.ty) * f
    const t = amostrar(mod.ch[i] ? alvo.g : im, x, y)
    if (!(t === t)) continue
    if (!alvo.m[Math.round(y) * im.w + Math.round(x)]) continue
    const m = mod.val[i]
    sx += t; sxx += t * t; sxy += t * m; sy += m; syy += m * m; n++
  }
  if (n < 20) return -1
  const cov = sxy - (sx * sy) / n, vx = sxx - (sx * sx) / n, vy = syy - (sy * sy) / n
  const r = vx > 1e-9 && vy > 1e-9 ? cov / Math.sqrt(vx * vy) : 0
  return r * cobertura(n / mod.n)
}

/**
 * Peso da cobertura: o atlas pode ter um campo maior que a radiografia nova (mais diáfise, mais asa do ilíaco),
 * então só a cobertura muito baixa pune; abaixo de 35% o encaixe não vale.
 */
export const cobertura = (c: number) => (c < 0.35 ? 0 : Math.min(1, Math.sqrt(c / 0.6)))

export interface Candidato { p: Param; s: number }

/**
 * Busca grossa no nível 0: para cada espelho, rotação e escala, a translação varre o alvo de 2 em 2 px do nível
 * (vizinho mais próximo, rápido). Devolve os melhores candidatos distintos.
 */
export function buscaGrossa(mod: Modelo, alvo: Nivel, centroAtlas: Vec, opcoes: { escalaBase: number; flips: boolean[]; angulos?: number[]; escalas?: number[]; passo?: number; quantos?: number; tamRoi: number }): Candidato[] {
  const f = alvo.f, im = alvo.im, W = im.w, H = im.h
  const angulos = opcoes.angulos ?? [-30, -20, -10, 0, 10, 20, 30]
  const escalas = opcoes.escalas ?? [0.45, 0.56, 0.7, 0.87, 1.08, 1.35, 1.7, 2.1]
  const passo = opcoes.passo ?? 2
  const res: Candidato[] = []
  const ox = new Int32Array(mod.n), oy = new Int32Array(mod.n)
  for (const flip of opcoes.flips) for (const ang of angulos) for (const ef of escalas) {
    const ls = Math.log(opcoes.escalaBase * ef), th = (ang * Math.PI) / 180
    const A = afimDe({ cx: 0, cy: 0, ls, th, asp: 0, sh: 0, flip }, centroAtlas)
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity
    for (let i = 0; i < mod.n; i++) {
      const x = Math.round((A.a * mod.u[i] + A.b * mod.v[i] + A.tx) * f), y = Math.round((A.c * mod.u[i] + A.d * mod.v[i] + A.ty) * f)
      ox[i] = x; oy[i] = y
      if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y
    }
    // o modelo inteiro maior que 2,5× o alvo ou menor que 1/8 dele: escala fora do razoável
    const larg = maxx - minx, alt = maxy - miny
    if (larg > 2.5 * W && alt > 2.5 * H) continue
    if (larg < W / 8 && alt < H / 8) continue
    for (let cy = 0; cy < H; cy += passo) for (let cx = 0; cx < W; cx += passo) {
      let sx = 0, sxx = 0, sxy = 0, sy = 0, syy = 0, n = 0
      for (let i = 0; i < mod.n; i++) {
        const x = ox[i] + cx, y = oy[i] + cy
        if (x < 0 || y < 0 || x >= W || y >= H) continue
        const j = y * W + x
        if (!alvo.m[j]) continue
        const t = (mod.ch[i] ? alvo.g.d : im.d)[j], m = mod.val[i]
        sx += t; sxx += t * t; sxy += t * m; sy += m; syy += m * m; n++
      }
      if (n < Math.max(20, mod.n * 0.35)) continue
      const cov = sxy - (sx * sy) / n, vx = sxx - (sx * sx) / n, vy = syy - (sy * sy) / n
      const r = vx > 1e-9 && vy > 1e-9 ? cov / Math.sqrt(vx * vy) : 0
      const s = r * cobertura(n / mod.n)
      if (s > 0.05) res.push({ p: { cx: cx / f, cy: cy / f, ls, th, asp: 0, sh: 0, flip }, s })
    }
  }
  res.sort((a, b) => b.s - a.s)
  const out: Candidato[] = [], quantos = opcoes.quantos ?? 6, raio = opcoes.tamRoi * opcoes.escalaBase * 0.12
  for (const c of res) {
    if (out.some((o) => o.p.flip === c.p.flip && Math.hypot(o.p.cx - c.p.cx, o.p.cy - c.p.cy) < raio && Math.abs(o.p.th - c.p.th) < 0.2 && Math.abs(o.p.ls - c.p.ls) < 0.3)) continue
    out.push(c)
    if (out.length >= quantos) break
  }
  return out
}

/** Nelder-Mead simples em 6 parâmetros (o espelho fica fixo), com limites suaves em aspecto e cisalhamento. */
export function refinar(mod: Modelo, alvo: Nivel, centroAtlas: Vec, ini: Param, passoT: number, iter = 120): Candidato {
  const vetor = (p: Param) => [p.cx, p.cy, p.ls, p.th, p.asp, p.sh]
  const dep = (x: number[]): Param => ({ cx: x[0], cy: x[1], ls: x[2], th: x[3], asp: x[4], sh: x[5], flip: ini.flip })
  const custo = (x: number[]) => {
    if (Math.abs(x[4]) > 0.25 || Math.abs(x[5]) > 0.25 || Math.abs(x[3] - ini.th) > 0.5) return 2
    return -escore(mod, alvo, afimDe(dep(x), centroAtlas))
  }
  const passos = [passoT, passoT, 0.06, 0.05, 0.04, 0.04]
  let S = [vetor(ini)]
  for (let k = 0; k < 6; k++) { const x = vetor(ini); x[k] += passos[k]; S.push(x) }
  let F = S.map(custo)
  for (let it = 0; it < iter; it++) {
    const ord = F.map((_, i) => i).sort((i, j) => F[i] - F[j])
    S = ord.map((i) => S[i]); F = ord.map((i) => F[i])
    const n = 6, c = new Array(n).fill(0)
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) c[k] += S[i][k] / n
    const pt = (t: number) => c.map((ck, k) => ck + t * (S[n][k] - ck))
    const xr = pt(-1), fr = custo(xr)
    if (fr < F[0]) { const xe = pt(-2), fe = custo(xe); if (fe < fr) { S[n] = xe; F[n] = fe } else { S[n] = xr; F[n] = fr } }
    else if (fr < F[n - 1]) { S[n] = xr; F[n] = fr }
    else {
      const xc = pt(0.5), fc = custo(xc)
      if (fc < F[n]) { S[n] = xc; F[n] = fc }
      else for (let i = 1; i <= n; i++) { S[i] = S[i].map((v, k) => S[0][k] + 0.5 * (v - S[0][k])); F[i] = custo(S[i]) }
    }
  }
  const i0 = F.indexOf(Math.min(...F))
  return { p: dep(S[i0]), s: -F[i0] }
}

export interface RegistroGlobal { A: Afim; p: Param; escore: number }

/** Registro global completo de um atlas preparado a um alvo preparado. */
export function registrar(atlas: Preparada, roi: Caixa, alvo: Preparada, opcoes: { flips: boolean[] }): RegistroGlobal | null {
  const centro = { x: roi.x + roi.w / 2, y: roi.y + roi.h / 2 }
  const escalaBase = Math.max(alvo.w, alvo.h) / Math.max(atlas.w, atlas.h)
  const n0 = 0, tam = Math.max(roi.w, roi.h)
  const cands = buscaGrossa(modelo(atlas.niveis[n0], roi, 500), alvo.niveis[n0], centro, { escalaBase, flips: opcoes.flips, tamRoi: tam, quantos: 16 })
  if (!cands.length) return null
  const m1 = modelo(atlas.niveis[1], roi, 1200), m2 = modelo(atlas.niveis[2], roi, 3000)
  // todos os candidatos grossos passam por um refinamento curto em 128 px; os 3 melhores vão a 256 px
  // o espelho só vence com folga (um pé direito não deve virar esquerdo por um empate)
  const pen = (c: Candidato) => c.s - (c.p.flip && opcoes.flips.length > 1 ? 0.06 : 0)
  const r1 = cands.map((c) => refinar(m1, alvo.niveis[1], centro, c.p, 2 / alvo.niveis[1].f, 60)).sort((a, b) => pen(b) - pen(a)).slice(0, 3)
  let melhor: Candidato | null = null
  for (const c of r1) {
    const r2 = refinar(m2, alvo.niveis[2], centro, c.p, 1.5 / alvo.niveis[2].f, 90)
    if (!melhor || pen(r2) > pen(melhor)) melhor = r2
  }
  return { A: afimDe(melhor!.p, centro), p: melhor!.p, escore: melhor!.s }
}

/**
 * Registro por região: parte da afim global e refina outra afim só na caixa de um grupo de marcos (ex.: um
 * quadril), nos níveis de 256 e 512 px. Corrige o que uma afim só não acompanha (um membro mais aberto, o outro
 * lado em outra rotação).
 */
export function registrarRegiao(atlas: Preparada, roi: Caixa, alvo: Preparada, global: RegistroGlobal): RegistroGlobal {
  const cg = { x: roi.x + roi.w / 2, y: roi.y + roi.h / 2 }, alvoC = aplicar(global.A, cg)
  const ini: Param = { ...global.p, cx: alvoC.x, cy: alvoC.y }
  const n2 = alvo.niveis.length - 2, n3 = alvo.niveis.length - 1
  const r2 = refinar(modelo(atlas.niveis[n2], roi, 2000), alvo.niveis[n2], cg, ini, 1.5 / alvo.niveis[n2].f, 70)
  const m3 = modelo(atlas.niveis[n3], roi, 3000)
  const r3 = refinar(m3, alvo.niveis[n3], cg, r2.p, 1.5 / alvo.niveis[n3].f, 60)
  const g3 = escore(m3, alvo.niveis[n3], afimDe(ini, cg))
  // se a região não melhora o encaixe que a global já dava nela, fica a global
  if (r3.s <= g3) return { A: global.A, p: global.p, escore: g3 }
  return { A: afimDe(r3.p, cg), p: r3.p, escore: r3.s }
}

export interface Casamento { p: Vec; pico: number; distintivo: number; borda: boolean; deslocamento: number }

/**
 * Refinamento local de um marco: a janela do atlas (raio `rp`, px do nível fino do alvo) é levada pela afim e
 * procurada até `rs` px em volta da posição prevista. Devolve a melhor posição (px originais do alvo).
 */
export function casarLocal(atlas: Preparada, alvo: Preparada, A: Afim, marcoAtlas: Vec, rp: number, rs: number, normal?: Vec): Casamento | null {
  const na = atlas.niveis[atlas.niveis.length - 1], nt = alvo.niveis[alvo.niveis.length - 1]
  const Ai = inversa(A), prev = aplicar(A, marcoAtlas)
  const cx = Math.round(prev.x * nt.f), cy = Math.round(prev.y * nt.f)
  const passo = rp > 10 ? 2 : 1
  const di: number[] = [], dj: number[] = [], vals: number[] = []
  for (let j = -rp; j <= rp; j += passo) for (let i = -rp; i <= rp; i += passo) {
    const x = (cx + i) / nt.f, y = (cy + j) / nt.f, u = Ai.a * x + Ai.b * y + Ai.tx, v = Ai.c * x + Ai.d * y + Ai.ty
    const q = amostrar(na.im, u * na.f, v * na.f)
    if (!(q === q)) continue
    di.push(i); dj.push(j); vals.push(q)
  }
  if (vals.length < 12) return null
  let mu = 0
  for (const q of vals) mu += q
  mu /= vals.length
  let nn = 0
  for (let k = 0; k < vals.length; k++) { vals[k] -= mu; nn += vals[k] * vals[k] }
  if (nn < 1e-6) return null
  const lado = 2 * rs + 1, mapa = new Float32Array(lado * lado).fill(-2)
  const W = nt.im.w, H = nt.im.h
  // ponto sobre uma linha (eixo de diáfise): busca só na perpendicular à linha (perfil 1D); ao longo dela vale o
  // registro regional (ideia do Mac, 14/12/2026)
  const desl: [number, number][] = []
  if (normal) {
    const vistos = new Set<number>()
    for (let t = -rs; t <= rs; t++) {
      const sx = Math.round(t * normal.x), sy = Math.round(t * normal.y), k = (sy + rs) * lado + sx + rs
      if (!vistos.has(k)) { vistos.add(k); desl.push([sx, sy]) }
    }
  } else for (let sy = -rs; sy <= rs; sy++) for (let sx = -rs; sx <= rs; sx++) desl.push([sx, sy])
  for (const [sx, sy] of desl) {
    // NCC só nos pontos que caem na imagem: a janela do atlas também é renormalizada nesse subconjunto (antes, com a
    // janela cortada pela borda, a correlação passava de 1 e o ponto parecia ótimo justamente na borda)
    let a = 0, b = 0, c = 0, sv = 0, svv = 0, n = 0
    for (let k = 0; k < vals.length; k++) {
      const x = cx + sx + di[k], y = cy + sy + dj[k]
      if (x < 0 || y < 0 || x >= W || y >= H) continue
      const t = nt.im.d[y * W + x], v = vals[k]
      a += t; b += t * t; c += t * v; sv += v; svv += v * v; n++
    }
    if (n < vals.length * 0.6) continue
    const vt = b - (a * a) / n, vv = svv - (sv * sv) / n
    if (vt < 1e-6 || vv < 1e-9) continue
    mapa[(sy + rs) * lado + sx + rs] = (c - (a * sv) / n) / Math.sqrt(vt * vv)
  }
  // preferência suave pelo lugar previsto
  let best = -3, bx = 0, by = 0
  for (let sy = -rs; sy <= rs; sy++) for (let sx = -rs; sx <= rs; sx++) {
    const r = mapa[(sy + rs) * lado + sx + rs]
    if (r < -1.5) continue
    const s = r - 0.08 * ((sx * sx + sy * sy) / (rs * rs))
    if (s > best) { best = s; bx = sx; by = sy }
  }
  if (best < -2) return null
  const pico = mapa[(by + rs) * lado + bx + rs]
  let seg = -1
  const excl = Math.max(2, rp * 0.4)
  for (let sy = -rs; sy <= rs; sy++) for (let sx = -rs; sx <= rs; sx++) {
    if (Math.hypot(sx - bx, sy - by) <= excl) continue
    const r = mapa[(sy + rs) * lado + sx + rs]
    if (r > seg) seg = r
  }
  const borda = normal ? Math.hypot(bx, by) >= rs - 1 : Math.abs(bx) >= rs - 1 || Math.abs(by) >= rs - 1
  return { p: { x: (cx + bx) / nt.f, y: (cy + by) / nt.f }, pico, distintivo: pico - seg, borda, deslocamento: Math.hypot(bx, by) / rs }
}
