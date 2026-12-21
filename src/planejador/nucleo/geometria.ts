/**
 * Motor geométrico 2D — sem dependência de interface.
 *
 * Convenção de espaços (ver SURGICAL_PLANNER_ARCHITECTURE.md):
 *  - "imagem": pixels da radiografia original, origem no canto superior
 *    esquerdo, x para a direita, y para baixo. Nunca muda com zoom.
 *  - "plano" (mm): imagem × mmPorPx. Mesmos eixos da imagem, em milímetros
 *    do paciente (já corrigida a magnificação pela calibração). Toda a
 *    verdade do planejamento vive aqui.
 *  - "tela": pixels CSS do canvas. Só a camada de desenho conhece a tela.
 *
 * Todos os números são float64 (number do JS). Nada é arredondado no motor;
 * arredondamento só acontece na apresentação.
 */

export interface Vec {
  x: number
  y: number
}

export const vec = (x: number, y: number): Vec => ({ x, y })
export const soma = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
export const esc = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k })
export const ponto = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y
export const cruz = (a: Vec, b: Vec): number => a.x * b.y - a.y * b.x
export const norma = (a: Vec): number => Math.hypot(a.x, a.y)
export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y)
export const medio = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export function unit(a: Vec): Vec {
  const n = norma(a)
  if (n === 0) throw new Error('Vetor nulo não tem direção')
  return { x: a.x / n, y: a.y / n }
}

/** Gira o vetor de `rad` radianos (sentido horário na tela, pois y aponta para baixo). */
export function girar(a: Vec, rad: number): Vec {
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return { x: a.x * c - a.y * s, y: a.x * s + a.y * c }
}

export const graus = (rad: number): number => (rad * 180) / Math.PI
export const radianos = (g: number): number => (g * Math.PI) / 180

/** Ângulo não orientado entre duas direções, em graus, 0..180. */
export function anguloEntre(a: Vec, b: Vec): number {
  // atan2(|a×b|, a·b): exato perto de 0° e 180°, onde acos perde precisão
  return graus(Math.atan2(Math.abs(cruz(a, b)), ponto(a, b)))
}

/** Ângulo agudo entre duas RETAS (sem sentido), 0..90. */
export function anguloEntreRetas(a: Vec, b: Vec): number {
  const g = anguloEntre(a, b)
  return g > 90 ? 180 - g : g
}

/** Distância com sinal de `p` à reta (a→b). Positivo à esquerda de a→b no sistema y-para-baixo. */
export function distanciaComSinal(p: Vec, a: Vec, b: Vec): number {
  return cruz(unit(sub(b, a)), sub(p, a))
}

export function projetarNaReta(p: Vec, a: Vec, b: Vec): Vec {
  const d = unit(sub(b, a))
  return soma(a, esc(d, ponto(sub(p, a), d)))
}

/** Interseção de duas retas infinitas (p + t·u) e (q + s·v). null se paralelas (limiar relativo ao tamanho de u e v). */
export function intersecao(p: Vec, u: Vec, q: Vec, v: Vec): Vec | null {
  const den = cruz(u, v)
  const escala = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)
  if (!Number.isFinite(den) || !(escala > 0) || Math.abs(den) < 1e-12 * escala) return null
  const t = cruz(sub(q, p), v) / den
  return soma(p, esc(u, t))
}

/**
 * Matriz afim 2D [a c e; b d f; 0 0 1] — mesma ordem do DOMMatrix/Canvas,
 * para passar direto a ctx.setTransform(a,b,c,d,e,f).
 */
export interface Afim {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

export const IDENTIDADE: Afim = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }

export function compor(m: Afim, n: Afim): Afim {
  // m ∘ n : aplica n primeiro, depois m
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  }
}

export function aplicar(m: Afim, p: Vec): Vec {
  return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f }
}

export function inverter(m: Afim): Afim {
  const det = m.a * m.d - m.b * m.c
  if (Math.abs(det) < 1e-15) throw new Error('Matriz não inversível')
  return {
    a: m.d / det,
    b: -m.b / det,
    c: -m.c / det,
    d: m.a / det,
    e: (m.c * m.f - m.d * m.e) / det,
    f: (m.b * m.e - m.a * m.f) / det,
  }
}

export const translacao = (tx: number, ty: number): Afim => ({ a: 1, b: 0, c: 0, d: 1, e: tx, f: ty })
export const escala = (sx: number, sy = sx): Afim => ({ a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 })
export function rotacao(rad: number): Afim {
  const c = Math.cos(rad)
  const s = Math.sin(rad)
  return { a: c, b: s, c: -s, d: c, e: 0, f: 0 }
}

/** Fator de escala isotrópico de uma matriz (média geométrica dos eixos). */
export function fatorEscala(m: Afim): number {
  return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c))
}

/**
 * Ajuste algébrico de círculo por mínimos quadrados (Kåsa, 1976).
 * Resolve x² + y² + D x + E y + F = 0 pelas equações normais 3×3.
 * Usado no centro da cabeça femoral, na cúpula e na esfera de calibração.
 * Com ≥ 3 pontos não colineares. Para arcos curtos o Kåsa subestima o raio;
 * por isso refinamos com Gauss-Newton geométrico (distância ortogonal).
 */
export interface Circulo {
  centro: Vec
  raio: number
  /** RMS dos resíduos geométricos, mesma unidade dos pontos */
  rms: number
}

export function ajustarCirculo(pts: Vec[]): Circulo {
  if (pts.length < 3) throw new Error('São necessários pelo menos 3 pontos')
  // centraliza para estabilidade numérica
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sxz = 0, syz = 0, sz = 0
  const n = pts.length
  for (const p of pts) {
    const x = p.x - cx
    const y = p.y - cy
    const z = x * x + y * y
    sxx += x * x; sxy += x * y; syy += y * y; sx += x; sy += y
    sxz += x * z; syz += y * z; sz += z
  }
  // [sxx sxy sx; sxy syy sy; sx sy n] [D E F]' = -[sxz syz sz]'
  const A = [
    [sxx, sxy, sx],
    [sxy, syy, sy],
    [sx, sy, n],
  ]
  const bv = [-sxz, -syz, -sz]
  const sol = resolver3(A, bv)
  if (!sol) throw new Error('Pontos colineares: não definem um círculo')
  const [D, E, F] = sol
  let c = { x: -D / 2, y: -E / 2 }
  let r = Math.sqrt(Math.max(0, c.x * c.x + c.y * c.y - F))
  // refinamento geométrico (Gauss-Newton), poucas iterações bastam
  for (let it = 0; it < 20; it++) {
    let j00 = 0, j01 = 0, j02 = 0, j11 = 0, j12 = 0, j22 = 0, g0 = 0, g1 = 0, g2 = 0
    for (const p of pts) {
      const dx = p.x - cx - c.x
      const dy = p.y - cy - c.y
      const d = Math.hypot(dx, dy) || 1e-12
      const res = d - r
      const ja = -dx / d, jb = -dy / d, jc = -1
      j00 += ja * ja; j01 += ja * jb; j02 += ja * jc; j11 += jb * jb; j12 += jb * jc; j22 += jc * jc
      g0 += ja * res; g1 += jb * res; g2 += jc * res
    }
    const passo = resolver3(
      [
        [j00, j01, j02],
        [j01, j11, j12],
        [j02, j12, j22],
      ],
      [-g0, -g1, -g2],
    )
    if (!passo) break
    c = { x: c.x + passo[0], y: c.y + passo[1] }
    r += passo[2]
    if (Math.abs(passo[0]) + Math.abs(passo[1]) + Math.abs(passo[2]) < 1e-12) break
  }
  let q = 0
  for (const p of pts) {
    const e = Math.hypot(p.x - cx - c.x, p.y - cy - c.y) - r
    q += e * e
  }
  return { centro: { x: c.x + cx, y: c.y + cy }, raio: r, rms: Math.sqrt(q / n) }
}

export function resolver3(A: number[][], b: number[]): number[] | null {
  const M = A.map((l, i) => [...l, b[i]])
  for (let col = 0; col < 3; col++) {
    let piv = col
    for (let l = col + 1; l < 3; l++) if (Math.abs(M[l][col]) > Math.abs(M[piv][col])) piv = l
    if (Math.abs(M[piv][col]) < 1e-14) return null
    ;[M[col], M[piv]] = [M[piv], M[col]]
    for (let l = 0; l < 3; l++) {
      if (l === col) continue
      const k = M[l][col] / M[col][col]
      for (let k2 = col; k2 < 4; k2++) M[l][k2] -= k * M[col][k2]
    }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]]
}
