/**
 * Fragmentos ósseos em 2D: cada fragmento é um polígono recortado da imagem
 * (px da imagem original) com a SUA transformação rígida (rotação em torno do
 * próprio pivô + translação). Escala nunca entra: o fragmento não muda de tamanho.
 *
 * Medidas de redução (só no plano da imagem; rotações fora do plano e
 * profundidade não são observáveis numa projeção):
 *  - degrau articular: distância, na perpendicular à superfície articular de
 *    referência, entre a borda do fragmento e a borda do osso vizinho;
 *  - diástase: distância entre as bordas no sentido da superfície;
 *  - depressão: distância da superfície do fragmento à linha articular de referência.
 */
import { aplicar, compor, inverter, rotacao, translacao, type Afim, type Vec, radianos, sub, unit, ponto, dist } from './geometria'

export interface PoseFragmento {
  /** Translação em px da imagem. */
  tx: number
  ty: number
  /** Rotação em graus (positivo = horário na tela) em torno do pivô. */
  anguloGraus: number
}

export interface Fragmento {
  id: string
  nome: string
  /** Contorno em px da imagem ORIGINAL (antes de qualquer movimento). */
  contorno: Vec[]
  /** Pivô da rotação (padrão: centroide do contorno). */
  pivo: Vec
  pose: PoseFragmento
  travado: boolean
  grupo?: string
  /** Pontos de interesse do fragmento (ex.: borda articular), em px originais. */
  pontos?: Record<string, Vec>
}

export const POSE_ZERO: PoseFragmento = { tx: 0, ty: 0, anguloGraus: 0 }

export function centroide(poligono: Vec[]): Vec {
  // centroide de área (fórmula do laço); cai para a média se a área for nula
  let a = 0, cx = 0, cy = 0
  for (let i = 0; i < poligono.length; i++) {
    const p = poligono[i], q = poligono[(i + 1) % poligono.length]
    const c = p.x * q.y - q.x * p.y
    a += c; cx += (p.x + q.x) * c; cy += (p.y + q.y) * c
  }
  if (Math.abs(a) < 1e-12) {
    return { x: poligono.reduce((s, p) => s + p.x, 0) / poligono.length, y: poligono.reduce((s, p) => s + p.y, 0) / poligono.length }
  }
  return { x: cx / (3 * a), y: cy / (3 * a) }
}

export function areaPoligono(poligono: Vec[]): number {
  let a = 0
  for (let i = 0; i < poligono.length; i++) {
    const p = poligono[i], q = poligono[(i + 1) % poligono.length]
    a += p.x * q.y - q.x * p.y
  }
  return Math.abs(a) / 2
}

export function novoFragmento(id: string, nome: string, contorno: Vec[]): Fragmento {
  if (contorno.length < 3) throw new Error('O fragmento precisa de pelo menos 3 pontos')
  return { id, nome, contorno, pivo: centroide(contorno), pose: { ...POSE_ZERO }, travado: false }
}

/** Matriz que leva px originais do fragmento para a posição atual: T(t)·T(pivô)·R·T(−pivô). */
export function matrizFragmento(f: Fragmento): Afim {
  return compor(
    translacao(f.pose.tx + f.pivo.x, f.pose.ty + f.pivo.y),
    compor(rotacao(radianos(f.pose.anguloGraus)), translacao(-f.pivo.x, -f.pivo.y)),
  )
}

export function posicaoAtual(f: Fragmento, p: Vec): Vec {
  return aplicar(matrizFragmento(f), p)
}

/** Para desenhar: qual px original aparece em `p` da tela-imagem (usado no recorte). */
export function origemDe(f: Fragmento, p: Vec): Vec {
  return aplicar(inverter(matrizFragmento(f)), p)
}

export function moverFragmento(f: Fragmento, dx: number, dy: number): Fragmento {
  if (f.travado) return f
  return { ...f, pose: { ...f.pose, tx: f.pose.tx + dx, ty: f.pose.ty + dy } }
}

export function girarFragmento(f: Fragmento, dGraus: number): Fragmento {
  if (f.travado) return f
  return { ...f, pose: { ...f.pose, anguloGraus: f.pose.anguloGraus + dGraus } }
}

/** Ponto dentro do polígono (regra par-ímpar). */
export function dentro(p: Vec, poligono: Vec[]): boolean {
  let c = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i], b = poligono[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}

/** Fragmento sob o ponto (posição atual), do mais alto para o mais baixo da pilha. */
export function fragmentoEm(fs: Fragmento[], p: Vec): Fragmento | undefined {
  for (let i = fs.length - 1; i >= 0; i--) if (dentro(origemDe(fs[i], p), fs[i].contorno)) return fs[i]
  return undefined
}

export interface MedidasArticulares {
  /** Positivo = fragmento ABAIXO (afundado) da linha de referência, no sentido `normalParaFora`. */
  degrauPx: number
  diastasePx: number
}

/**
 * Degrau e diástase entre a borda do fragmento (`pontoFragmento`, já na posição
 * atual) e a borda do osso vizinho (`pontoVizinho`), em relação à linha
 * articular de referência (a→b) com a normal apontando para FORA do osso (para a articulação).
 */
export function medidasArticulares(pontoFragmento: Vec, pontoVizinho: Vec, a: Vec, b: Vec, normalParaFora: Vec): MedidasArticulares {
  const t = unit(sub(b, a))
  const n = unit(normalParaFora)
  const d = sub(pontoVizinho, pontoFragmento)
  return { degrauPx: ponto(d, n), diastasePx: Math.abs(ponto(d, t)) }
}

/** Depressão: distância do ponto à linha articular, positiva se abaixo (contra a normal). */
export function depressao(p: Vec, a: Vec, b: Vec, normalParaFora: Vec): number {
  const t = unit(sub(b, a))
  const rel = sub(p, a)
  const perp = sub(rel, { x: t.x * ponto(rel, t), y: t.y * ponto(rel, t) })
  return -ponto(perp, unit(normalParaFora))
}

export const distanciaPontos = dist
