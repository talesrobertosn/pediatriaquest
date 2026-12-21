/**
 * Auxiliar dos testes pesados dos núcleos do planejador: gerador pseudoaleatório com semente fixa (mulberry32),
 * entradas caóticas (pontos coincidentes, colineares, NaN, Infinity, coordenadas enormes e minúsculas), corredor
 * de robustez e corredor de invariância (rotação, translação, escala uniforme e espelhamento).
 *
 * Não tem `.test.ts` no nome: o vitest não o roda sozinho.
 */
import { expect, it } from 'vitest'

export interface Vec {
  x: number
  y: number
}

/** mulberry32: determinístico, rápido e bom o bastante para teste. */
export function criarRng(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ESPECIAIS = [Number.NaN, Infinity, -Infinity]

export class Gerador {
  private r: () => number
  private ultimos: Vec[] = []
  private escalaCaso = 1

  constructor(semente: number) {
    this.r = criarRng(semente)
  }

  num(a = 0, b = 1): number {
    return a + (b - a) * this.r()
  }

  int(a: number, b: number): number {
    return Math.min(b, Math.floor(this.num(a, b + 1)))
  }

  escolha<T>(xs: readonly T[]): T {
    return xs[Math.min(xs.length - 1, Math.floor(this.r() * xs.length))]
  }

  chance(p: number): boolean {
    return this.r() < p
  }

  /** Ponto bem condicionado no quadrado [0, 1000]². */
  vec(): Vec {
    return { x: this.num(0, 1000), y: this.num(0, 1000) }
  }

  /** Ponto a `d` de `c` na direção `graus` (y para baixo). */
  polar(c: Vec, d: number, graus: number): Vec {
    const t = (graus * Math.PI) / 180
    return { x: c.x + d * Math.cos(t), y: c.y + d * Math.sin(t) }
  }

  /** Pontos de um arco de círculo (com ruído pequeno). */
  arco(c: Vec, r: number, de: number, ate: number, n: number, ruido = 0): Vec[] {
    const pts: Vec[] = []
    for (let i = 0; i < n; i++) {
      const g = de + ((ate - de) * i) / (n - 1)
      pts.push(this.polar(c, r + this.num(-ruido, ruido), g))
    }
    return pts
  }

  // ------------------------------------------------------------ caos
  /** Começa um caso caótico: zera a memória de pontos e sorteia a escala do caso inteiro. */
  iniciarCaso(): void {
    this.ultimos = []
    const s = this.r()
    this.escalaCaso = s < 0.15 ? 1e4 : s < 0.3 ? 1e-10 : 1
  }

  numCaotico(): number {
    const s = this.r()
    if (s < 0.08) return this.escolha(ESPECIAIS)
    if (s < 0.14) return 0
    if (s < 0.18) return -0
    if (s < 0.24) return this.escolha([1e7, -1e7, 1e-7, -1e-7])
    if (s < 0.3) return this.num(-1000, 0)
    return this.num(0, 1000)
  }

  mmCaotico(): number {
    const s = this.r()
    if (s < 0.06) return Number.NaN
    if (s < 0.08) return this.escolha([Infinity, -Infinity])
    if (s < 0.12) return 0
    if (s < 0.14) return -0.2
    if (s < 0.18) return this.escolha([1e-7, 1e7])
    return this.num(0.05, 0.6)
  }

  grausCaotico(): number {
    const s = this.r()
    if (s < 0.08) return this.escolha(ESPECIAIS)
    if (s < 0.14) return 0
    if (s < 0.2) return this.escolha([90, -90, 180, 360, 1e7])
    return this.num(-400, 400)
  }

  boolCaotico(): boolean | null {
    return this.escolha([true, false, null])
  }

  vecCaotico(): Vec {
    const s = this.r()
    let v: Vec
    const u = this.ultimos
    if (s < 0.22 && u.length > 0) v = { ...this.escolha(u) }
    else if (s < 0.36 && u.length > 1) {
      const a = this.escolha(u)
      const b = this.escolha(u)
      const t = this.num(-2, 3)
      v = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }
    } else if (s < 0.44) {
      const e = this.escolha(ESPECIAIS)
      v = this.chance(0.5) ? { x: e, y: this.num(0, 1000) } : { x: this.num(0, 1000), y: e }
    } else if (s < 0.52) v = { x: this.num(-1e7, 1e7), y: this.num(-1e7, 1e7) }
    else if (s < 0.6) v = { x: this.num(-1e-7, 1e-7), y: this.num(-1e-7, 1e-7) }
    else v = { x: this.num(0, 1000) * this.escalaCaso, y: this.num(0, 1000) * this.escalaCaso }
    u.push(v)
    return v
  }

  vecsCaoticos(max = 7): Vec[] {
    const n = this.int(0, max)
    return Array.from({ length: n }, () => this.vecCaotico())
  }
}

// ------------------------------------------------------------ inspeção da saída

/** Todos os números de um valor qualquer (objetos e listas, em profundidade). */
export function numerosDe(x: unknown, acc: number[] = []): number[] {
  if (typeof x === 'number') acc.push(x)
  else if (Array.isArray(x)) for (const y of x) numerosDe(y, acc)
  else if (x && typeof x === 'object') for (const y of Object.values(x)) numerosDe(y, acc)
  return acc
}

export function todosFinitos(x: unknown): boolean {
  return numerosDe(x).every(Number.isFinite)
}

export function mostrar(x: unknown): string {
  return JSON.stringify(x, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))
}

// ------------------------------------------------------------ robustez

export type Arg =
  | 'v' // ponto
  | 'vn' // ponto ou null
  | 'vs' // lista de pontos
  | 'e' // eixo { prox, dist }
  | 'mm' // escala mm/px
  | 'n' // número qualquer
  | 'g' // graus
  | 'b' // boolean | null
  | ((g: Gerador) => unknown)

export interface CasoRobustez {
  nome: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  f: (...a: any[]) => unknown
  args: Arg[]
  /** Ângulos da saída a conferir contra `faixa` (NaN aceito). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  angulos?: (o: any) => number[]
  faixa?: [number, number]
  /** Texto do defeito: o teste vira it.fails (ver o registro da revisão). */
  defeito?: string
}

export function gerarArg(g: Gerador, a: Arg): unknown {
  if (typeof a === 'function') return a(g)
  switch (a) {
    case 'v':
      return g.vecCaotico()
    case 'vn':
      return g.chance(0.15) ? null : g.vecCaotico()
    case 'vs':
      return g.vecsCaoticos()
    case 'e':
      return { prox: g.vecCaotico(), dist: g.vecCaotico() }
    case 'mm':
      return g.mmCaotico()
    case 'n':
      return g.numCaotico()
    case 'g':
      return g.grausCaotico()
    case 'b':
      return g.boolCaotico()
  }
}

/** Verifica um caso; devolve a primeira violação (texto) ou null. */
export function verificarRobustez(c: CasoRobustez, n: number, semente: number): string | null {
  const g = new Gerador(semente)
  for (let i = 0; i < n; i++) {
    g.iniciarCaso()
    const args = c.args.map((a) => gerarArg(g, a))
    let o: unknown
    try {
      o = c.f(...args)
    } catch (e) {
      return `lançou "${(e as Error).message}" com ${mostrar(args)}`
    }
    if (todosFinitos(args) && numerosDe(o).some((x) => x === Infinity || x === -Infinity)) {
      return `Infinity com entrada finita: ${mostrar(args)} -> ${mostrar(o)}`
    }
    if (c.angulos && c.faixa && o !== null && o !== undefined) {
      const [lo, hi] = c.faixa
      for (const a of c.angulos(o)) {
        if (Number.isNaN(a)) continue
        if (!(a >= lo - 1e-9 && a <= hi + 1e-9)) return `ângulo ${a} fora de [${lo}, ${hi}] com ${mostrar(args)}`
      }
    }
  }
  return null
}

/** Um `it` por caso: não lança, sem Infinity a partir de entrada finita, ângulos dentro da faixa declarada. */
export function testarRobustez(casos: CasoRobustez[], n = 3000, semente = 20261214): void {
  for (const c of casos) {
    const titulo = `${c.nome}: ${n} entradas caóticas sem lançar, sem Infinity e ângulos na faixa`
    const corpo = () => expect(verificarRobustez(c, n, semente)).toBeNull()
    if (c.defeito) it.fails(`${titulo} [DEFEITO: ${c.defeito}]`, corpo)
    else it(titulo, corpo)
  }
}

// ------------------------------------------------------------ invariância

export interface Transf {
  nome: string
  /** Leva um ponto do sistema original ao transformado. */
  p: (v: Vec) => Vec
  /** Fator de escala dos px (mm/px divide por ele). */
  k: number
  espelho: boolean
  /** Rotação em graus (0 se não gira). */
  rot: number
}

function transf(nome: string, rot: number, k: number, espelho: boolean, tx: number, ty: number): Transf {
  const t = (rot * Math.PI) / 180
  const c = Math.cos(t)
  const s = Math.sin(t)
  return {
    nome,
    k,
    espelho,
    rot,
    p: (v) => {
      const x = espelho ? -v.x : v.x
      return { x: k * (x * c - v.y * s) + tx, y: k * (x * s + v.y * c) + ty }
    },
  }
}

export const IDENT = transf('identidade', 0, 1, false, 0, 0)

export const ROTACOES = [17, 90, 180, -133, 271.5].map((r) => transf(`rotação ${r}`, r, 1, false, 0, 0))
export const TRANSLACOES = [transf('translação', 0, 1, false, 1234.5, -987.25), transf('translação grande', 0, 1, false, -3e6, 2e6)]
export const ESCALAS = [transf('escala 2,5', 0, 2.5, false, 0, 0), transf('escala 0,37', 0, 0.37, false, 0, 0), transf('escala 40', 0, 40, false, 0, 0)]
export const ESPELHOS = [transf('espelho x', 0, 1, true, 0, 0), transf('espelho + rotação 40 + escala 1,7 + translação', 40, 1.7, true, 311, -77)]
/** Escalas extremas (coordenadas de 1e-4 a 1e7 px): mostram limiares absolutos escondidos no código. */
export const ESCALAS_EXTREMAS = [transf('escala 1e-9', 0, 1e-9, false, 0, 0), transf('escala 1e5', 0, 1e5, false, 0, 0)]

export interface OpcoesInvariancia {
  n?: number
  tol?: number
  /** Índices da medida que trocam de sinal no espelho. */
  opostos?: number[]
  /** Índices que não são comparados no espelho (por exemplo, lado da imagem). */
  ignorarNoEspelho?: number[]
  semRotacao?: boolean
  semEspelho?: boolean
  /** Conjunto de transformações no lugar do padrão. */
  transformacoes?: Transf[]
  /** Fração mínima de medidas finitas na identidade (para o teste não passar no vazio). */
  minFinitos?: number
  defeito?: string
}

function quase(a: number, b: number, tol: number): boolean {
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.isNaN(a) && Number.isNaN(b)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a === b
  return Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b))
}

/** Devolve a primeira violação de invariância ou null. */
export function verificarInvariancia<A>(
  gerar: (g: Gerador) => A,
  medir: (a: A, t: Transf) => number[],
  opc: OpcoesInvariancia,
  semente: number,
): string | null {
  const g = new Gerador(semente)
  const n = opc.n ?? 150
  const tol = opc.tol ?? 1e-7
  const lista =
    opc.transformacoes ??
    [...(opc.semRotacao ? [] : ROTACOES), ...TRANSLACOES, ...ESCALAS, ...(opc.semEspelho ? [] : ESPELHOS)].filter(
      (t) => !(opc.semRotacao && t.rot !== 0),
    )
  let finitos = 0
  let total = 0
  for (let i = 0; i < n; i++) {
    const a = gerar(g)
    const base = medir(a, IDENT)
    total += base.length
    finitos += base.filter(Number.isFinite).length
    for (const t of lista) {
      const m = medir(a, t)
      for (let j = 0; j < base.length; j++) {
        if (t.espelho && opc.ignorarNoEspelho?.includes(j)) continue
        const esperado = t.espelho && opc.opostos?.includes(j) ? -base[j] : base[j]
        if (!quase(esperado, m[j], tol)) {
          return `${t.nome}: medida[${j}] esperada ${esperado}, obtida ${m[j]} (amostra ${i}: ${mostrar(a)})`
        }
      }
    }
  }
  if (total > 0 && finitos / total < (opc.minFinitos ?? 0.6)) return `só ${finitos}/${total} medidas finitas na identidade`
  return null
}

export function testarInvariancia<A>(
  titulo: string,
  gerar: (g: Gerador) => A,
  medir: (a: A, t: Transf) => number[],
  opc: OpcoesInvariancia = {},
  semente = 777,
): void {
  const corpo = () => expect(verificarInvariancia(gerar, medir, opc, semente)).toBeNull()
  if (opc.defeito) it.fails(`${titulo} [DEFEITO: ${opc.defeito}]`, corpo)
  else it(titulo, corpo)
}

/** Codifica uma categoria (string, boolean ou null) como número para as comparações. */
export function cat(x: unknown, valores: readonly unknown[]): number {
  const i = valores.indexOf(x)
  return i < 0 ? -1 : i
}

export function referenciasValidas(nome: string, refs: Record<string, unknown>): string[] {
  const erros: string[] = []
  for (const [chave, v] of Object.entries(refs)) {
    const e = v as Record<string, unknown>
    const fonteTopo = typeof e.fonte === 'string' && e.fonte.trim().length > 0
    const faixas = Array.isArray(e.faixas) ? (e.faixas as Record<string, unknown>[]) : []
    const fontesFaixas = faixas.length > 0 && faixas.every((f) => typeof f.fonte === 'string' && (f.fonte as string).trim().length > 0)
    if (!fonteTopo && !fontesFaixas) erros.push(`${nome}.${chave}: sem fonte`)
    if (faixas.length > 0 && !fontesFaixas) erros.push(`${nome}.${chave}: faixa sem fonte`)
    if (e.revisado !== false) erros.push(`${nome}.${chave}: revisado não é false`)
    const faixa = e.faixa as [number, number] | null | undefined
    if (faixa) {
      if (!(faixa[0] <= faixa[1])) erros.push(`${nome}.${chave}: faixa invertida ${mostrar(faixa)}`)
      if (typeof e.valor === 'number' && !(e.valor >= faixa[0] && e.valor <= faixa[1])) {
        erros.push(`${nome}.${chave}: valor ${e.valor} fora da própria faixa ${mostrar(faixa)}`)
      }
    }
    for (const f of faixas) {
      const fx = f.faixa as [number, number] | null | undefined
      if (fx && !(fx[0] <= fx[1])) erros.push(`${nome}.${chave}: faixa de fonte invertida ${mostrar(fx)}`)
      if (fx && typeof f.valor === 'number' && !(f.valor >= fx[0] && f.valor <= fx[1])) {
        erros.push(`${nome}.${chave}: valor de fonte ${f.valor} fora da faixa ${mostrar(fx)}`)
      }
    }
  }
  return erros
}
