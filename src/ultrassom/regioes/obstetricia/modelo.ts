/**
 * O feto do simulador (Etapa 5, 04/12/2026): um modelo feito por código, não uma malha de atlas (nem BodyParts3D nem
 * Z-Anatomy têm feto). Cada estrutura é uma forma simples (elipsoide, cápsula, recortes por planos) em mm, nas
 * coordenadas do motor (+x: direita da mãe, +y: anterior, +z: cranial). O trabalhador pinta essas formas no volume
 * (cena/obstetricia.ts) e a cena 3D desenha as principais.
 *
 * O que é medida e o que é desenho:
 * - DBP, CC, CA e CF são os percentis 50 da OMS da semana (biometria.ts, com a fonte). Com a régua, a medida no corte
 *   bate com a tabela.
 * - O resto (o tamanho do útero, a espessura da placenta e da parede, o cerebelo, o coração, os rins, a posição de
 *   cada coisa) é desenho de ensino, proporcional à cabeça e ao abdome, sem valor de referência. Nenhum desses
 *   números aparece no cartão. Lista para revisão: docs/ultrassom/REVISAR.md, seção "Obstetrícia".
 */
import { TISSUE } from '../../motor/tissues'
import { TECIDO } from '../../cena/tecidos'
import { p50 } from './biometria'

export type V = [number, number, number]

export type Forma =
  /** Elipsoide nos eixos dados (ortonormais); com `expoente`, o terceiro eixo é |w|^expoente (o tronco "cheio"). */
  | { tipo: 'elipsoide'; c: V; eixos: [V, V, V]; r: V; expoente?: number }
  /** Cápsula do ponto a ao b, raio r (afinando até rb). */
  | { tipo: 'capsula'; a: V; b: V; r: number; rb?: number }
  /** O lado do plano para onde n aponta. */
  | { tipo: 'semiespaco'; p: V; n: V }
  /** A faixa de meia espessura `meia` em volta do plano. */
  | { tipo: 'faixa'; p: V; n: V; meia: number }
  | { tipo: 'e'; formas: Forma[] }
  | { tipo: 'uniao'; formas: Forma[] }
  | { tipo: 'menos'; de: Forma; tirar: Forma[] }

export interface Parte {
  /** Id da estrutura (o rótulo do voxel); várias partes podem ter o mesmo id. */
  id: string
  tecido: number
  forma: Forma
  /** Só pinta sobre estes ids (os já pintados); sem a lista, sobre tudo. */
  sobre?: string[]
}

/** Uma peça para a cena 3D: elipsoide ou cápsula, com o tipo do material. */
export interface Peca3D {
  id: string
  forma: Extract<Forma, { tipo: 'elipsoide' | 'capsula' }>
  tipo: 'osso' | 'musculo' | 'outro'
  cor: number
}

/**
 * Uma cena feita por código, no lugar das malhas do atlas (a obstetrícia, o quadril do bebê): o que o trabalhador
 * precisa para pintar o volume (cena/obstetricia.ts) e a cena 3D para desenhar as peças.
 */
export interface ModeloPorCodigo {
  min: V
  max: V
  espacamentoMm: number
  peleMm: number
  subcutaneoMm: number
  partes: Parte[]
  pecas3d: Peca3D[]
  nomes: Record<string, string>
  /** O reto do abdome e a linha alba da mãe, pela distância até a pele (só a obstetrícia). */
  retoDoAbdome?: boolean
}

export interface ModeloObstetrico extends ModeloPorCodigo {
  semanas: number
  /** Caixa do volume, mm do motor, e o espaçamento da grade. */
  min: V
  max: V
  espacamentoMm: number
  /** O corpo da mãe (para a pele e o subcutâneo por distância): o tronco e a barriga. */
  corpo: Forma
  /** Espessura da pele e do subcutâneo da mãe, mm (desenho). */
  peleMm: number
  subcutaneoMm: number
  partes: Parte[]
  pecas3d: Peca3D[]
  /** Os nomes em português de cada id. */
  nomes: Record<string, string>
  /** Pontos usados pelos cortes (mm do motor). */
  pontos: { cabeca: V; coracao: V; estomago: V; femur: V; pelve: V }
  /** Medidas desenhadas (mm), para o teste conferir com a tabela. */
  medidas: { dbp: number; cc: number; ca: number; cf: number; ofd: number }
  /** Rotação do transdutor (graus) que leva o plano axial ao plano transcerebelar. */
  giroTranscerebelar: number
}

// ---------- vetores ----------

export const soma = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const vezes = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
export const norma = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const vetorial = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const limitar = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Perímetro da elipse (Ramanujan). */
export const perimetro = (a: number, b: number) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))

/** O semieixo a que dá o perímetro pedido com o outro semieixo b (bisseção). */
function semieixoPeloPerimetro(perim: number, b: number): number {
  let lo = b * 0.3, hi = b * 4
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2
    if (perimetro(m, b) < perim) lo = m
    else hi = m
  }
  return (lo + hi) / 2
}

// ---------- formas ----------

export const elipsoide = (c: V, eixos: [V, V, V], r: V, expoente?: number): Forma => ({ tipo: 'elipsoide', c, eixos, r, expoente })
export const capsula = (a: V, b: V, r: number, rb?: number): Forma => ({ tipo: 'capsula', a, b, r, rb })
export const e = (...formas: Forma[]): Forma => ({ tipo: 'e', formas })
export const uniao = (...formas: Forma[]): Forma => ({ tipo: 'uniao', formas })
export const semiespaco = (p: V, n: V): Forma => ({ tipo: 'semiespaco', p, n })
export const faixa = (p: V, n: V, meia: number): Forma => ({ tipo: 'faixa', p, n, meia })
/** Cilindro elíptico ao longo do eixo z da mãe (a grade corta em cima e embaixo). */
export const cilindro = (c: V, rx: number, ry: number): Forma => elipsoide(c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [rx, ry, 1e7])
export const menos = (de: Forma, ...tirar: Forma[]): Forma => ({ tipo: 'menos', de, tirar })

/** Um elipsoide menor por dentro (a mesma forma, d mm para dentro). */
function encolher(f: Forma, d: number): Forma {
  if (f.tipo !== 'elipsoide') return f
  return { ...f, r: [f.r[0] - d, f.r[1] - d, f.r[2] - d] }
}

/** A caixa (mm) de uma forma; ilimitada nos semiespaços e faixas. */
export function caixaDaForma(f: Forma): [V, V] {
  const inf = 1e9
  switch (f.tipo) {
    case 'elipsoide': {
      const m = [0, 1, 2].map((i) => Math.hypot(f.eixos[0][i] * f.r[0], f.eixos[1][i] * f.r[1], f.eixos[2][i] * f.r[2]))
      return [[f.c[0] - m[0], f.c[1] - m[1], f.c[2] - m[2]], [f.c[0] + m[0], f.c[1] + m[1], f.c[2] + m[2]]]
    }
    case 'capsula': {
      const r = Math.max(f.r, f.rb ?? f.r)
      return [[0, 1, 2].map((i) => Math.min(f.a[i], f.b[i]) - r) as V, [0, 1, 2].map((i) => Math.max(f.a[i], f.b[i]) + r) as V]
    }
    case 'semiespaco':
    case 'faixa':
      return [[-inf, -inf, -inf], [inf, inf, inf]]
    case 'e': {
      let lo: V = [-inf, -inf, -inf], hi: V = [inf, inf, inf]
      for (const g of f.formas) {
        const [a, b] = caixaDaForma(g)
        lo = [0, 1, 2].map((i) => Math.max(lo[i], a[i])) as V
        hi = [0, 1, 2].map((i) => Math.min(hi[i], b[i])) as V
      }
      return [lo, hi]
    }
    case 'uniao': {
      let lo: V = [inf, inf, inf], hi: V = [-inf, -inf, -inf]
      for (const g of f.formas) {
        const [a, b] = caixaDaForma(g)
        lo = [0, 1, 2].map((i) => Math.min(lo[i], a[i])) as V
        hi = [0, 1, 2].map((i) => Math.max(hi[i], b[i])) as V
      }
      return [lo, hi]
    }
    case 'menos':
      return caixaDaForma(f.de)
  }
}

/** O ponto está dentro da forma? */
export function dentroDaForma(f: Forma, x: number, y: number, z: number): boolean {
  switch (f.tipo) {
    case 'elipsoide': {
      const dx = x - f.c[0], dy = y - f.c[1], dz = z - f.c[2]
      const [u, v, w] = f.eixos
      const a = (dx * u[0] + dy * u[1] + dz * u[2]) / f.r[0]
      const b = (dx * v[0] + dy * v[1] + dz * v[2]) / f.r[1]
      const c = (dx * w[0] + dy * w[1] + dz * w[2]) / f.r[2]
      return a * a + b * b + (f.expoente ? Math.abs(c) ** f.expoente : c * c) <= 1
    }
    case 'capsula': {
      const ab: V = [f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]]
      const l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1
      const t = limitar(((x - f.a[0]) * ab[0] + (y - f.a[1]) * ab[1] + (z - f.a[2]) * ab[2]) / l2, 0, 1)
      const px = f.a[0] + ab[0] * t - x, py = f.a[1] + ab[1] * t - y, pz = f.a[2] + ab[2] * t - z
      const r = f.r + ((f.rb ?? f.r) - f.r) * t
      return px * px + py * py + pz * pz <= r * r
    }
    case 'semiespaco':
      return (x - f.p[0]) * f.n[0] + (y - f.p[1]) * f.n[1] + (z - f.p[2]) * f.n[2] >= 0
    case 'faixa':
      return Math.abs((x - f.p[0]) * f.n[0] + (y - f.p[1]) * f.n[1] + (z - f.p[2]) * f.n[2]) <= f.meia
    case 'e':
      return f.formas.every((g) => dentroDaForma(g, x, y, z))
    case 'uniao':
      return f.formas.some((g) => dentroDaForma(g, x, y, z))
    case 'menos':
      return dentroDaForma(f.de, x, y, z) && !f.tirar.some((g) => dentroDaForma(g, x, y, z))
  }
}

// ---------- o feto ----------

/** Tecidos novos da obstetrícia (cena/tecidos.ts). */
const T = TECIDO

/**
 * O feto em apresentação cefálica, de lado: o dorso para a esquerda da mãe e a face para a direita, com o lado
 * direito do feto para cima (perto do transdutor). Assim o transdutor transversal na barriga pega os planos axiais da
 * cabeça, do tórax e do abdome, e o fêmur de cima fica deitado no plano.
 */
function montarFeto(semanas: number, centro: V) {
  const dbp = p50('dbp', semanas), cc = p50('cc', semanas), ca = p50('ca', semanas), cf = p50('cf', semanas)
  // Eixos do feto no motor: direita do feto = anterior da mãe; anterior do feto = direita da mãe; cranial = caudal.
  const R: V = [0, 1, 0], A: V = [1, 0, 0], C: V = [0, 0, -1]
  const F: [V, V, V] = [R, A, C]
  const fet = (x: number, y: number, z: number): V => soma(centro, soma(vezes(R, x), soma(vezes(A, y), vezes(C, z))))
  const dir = (x: number, y: number, z: number): V => norma(soma(vezes(R, x), soma(vezes(A, y), vezes(C, z))))

  // Cabeça: o DBP da tabela é externo-interno; somando uma espessura de osso, sai o diâmetro externo, e o OFD vem
  // do perímetro da CC.
  const osso = limitar(0.035 * dbp, 1.2, 3)
  const bH = (dbp + osso) / 2
  const aH = semieixoPeloPerimetro(cc, bH)
  const hH = 0.85 * aH
  // Tronco: elipse de perímetro igual à CA.
  const k = ca / perimetro(1.04, 0.96)
  const rx = 1.04 * k, ry = 0.96 * k, rT = (rx + ry) / 2
  const L = 1.55 * aH
  const f = (z: number) => Math.sqrt(Math.max(0, 1 - (z / L) ** 4))
  const zH = L + 0.25 * aH + 0.8 * hH
  const tronco = elipsoide(centro, F, [rx, ry, L], 4)
  const troncoDentro = elipsoide(centro, F, [rx - 1, ry - 1, L - 1], 4)

  const partes: Parte[] = []
  const pecas3d: Peca3D[] = []
  const nomes: Record<string, string> = {}
  const por = (id: string, nome: string, tecido: number, forma: Forma, sobre?: string[]) => {
    nomes[id] = nome
    partes.push({ id, tecido, forma, sobre })
  }
  const em3d = (id: string, forma: Forma, tipo: Peca3D['tipo'], cor: number) => {
    if (forma.tipo === 'elipsoide' || forma.tipo === 'capsula') pecas3d.push({ id, forma, tipo, cor })
  }

  // Cordão umbilical: sai da barriga do feto; o resto do caminho até a placenta é feito por quem monta o útero.
  const insercao = fet(0, ry, -0.22 * L)

  // Pescoço e pele.
  const pescoco = capsula(fet(0, -0.1 * ry, 0.8 * L), fet(0, -0.1 * ry, zH - 0.5 * hH), 0.5 * bH)
  por('partes_moles_fetais', 'Partes moles do feto', TISSUE.soft, pescoco)
  por('pele_fetal', 'Pele do feto', T.pele, tronco)
  por('partes_moles_fetais', 'Partes moles do feto', TISSUE.soft, troncoDentro)
  em3d('partes_moles_fetais', tronco, 'musculo', 0xe7b7a4)
  em3d('partes_moles_fetais', pescoco, 'musculo', 0xe7b7a4)

  // ---- membros (antes dos órgãos do tronco: o que entra no tronco é coberto por eles) ----
  const membro = (lado: 1 | -1) => {
    const nome = lado > 0 ? 'direito' : 'esquerdo'
    // Perna: quadril e joelho fletidos, a coxa para a frente do feto, deitada no plano transversal da mãe.
    const quadril = fet(lado * 0.5 * rx, 0.05 * ry, -0.8 * L)
    const dF = dir(lado * 0.1, 1, 0)
    const joelho = soma(quadril, vezes(dF, 1.1 * cf))
    const coxa = capsula(quadril, joelho, 0.24 * cf, 0.2 * cf)
    const dP = dir(lado * 0.05, -0.15, -1)
    const tornozelo = soma(joelho, vezes(dP, 0.95 * cf))
    const perna = capsula(joelho, tornozelo, 0.19 * cf, 0.14 * cf)
    const pe = elipsoide(soma(tornozelo, vezes(A, 0.3 * cf)), F, [0.14 * cf, 0.42 * cf, 0.1 * cf])
    por('partes_moles_fetais', 'Partes moles do feto', TISSUE.soft, uniao(coxa, perna, pe))
    em3d('partes_moles_fetais', coxa, 'musculo', 0xe7b7a4)
    em3d('partes_moles_fetais', perna, 'musculo', 0xe7b7a4)
    em3d('partes_moles_fetais', pe, 'musculo', 0xe7b7a4)
    // As pontas arredondadas somam um raio de cada lado: o eixo fica mais curto para a diáfise medir cf de ponta a ponta.
    const rFemur = Math.max(0.7, 0.055 * cf)
    const femur = capsula(soma(quadril, vezes(dF, 0.04 * cf + rFemur)), soma(quadril, vezes(dF, 1.04 * cf - rFemur)), rFemur)
    por(`femur_${nome}`, `Fêmur ${nome}`, T.cortical, femur)
    em3d(`femur_${nome}`, femur, 'osso', 0xf4efe2)
    const lateral = dir(lado, 0, 0)
    const tibia = capsula(soma(joelho, vezes(dP, 0.08 * cf)), soma(joelho, vezes(dP, 0.9 * cf)), Math.max(0.6, 0.05 * cf))
    const fibula = capsula(soma(soma(joelho, vezes(dP, 0.12 * cf)), vezes(lateral, 0.1 * cf)), soma(soma(joelho, vezes(dP, 0.88 * cf)), vezes(lateral, 0.1 * cf)), Math.max(0.5, 0.035 * cf))
    por(`tibia_${nome}`, `Tíbia ${nome === 'direito' ? 'direita' : 'esquerda'}`, T.cortical, tibia)
    por(`fibula_${nome}`, `Fíbula ${nome === 'direito' ? 'direita' : 'esquerda'}`, T.cortical, fibula)
    em3d(`tibia_${nome}`, tibia, 'osso', 0xf4efe2)
    // Braço: o úmero para baixo e para a frente, o antebraço voltando para o rosto.
    const ombro = fet(lado * 0.78 * rx, 0, 0.82 * L)
    const dU = dir(lado * 0.15, 0.55, -1)
    const ul = 0.92 * cf
    const cotovelo = soma(ombro, vezes(dU, 1.05 * ul))
    const dA = dir(-lado * 0.1, 0.5, 1)
    const punho = soma(cotovelo, vezes(dA, 0.85 * cf))
    const braco = capsula(ombro, cotovelo, 0.17 * cf, 0.14 * cf)
    const antebraco = capsula(cotovelo, punho, 0.14 * cf, 0.11 * cf)
    const mao = elipsoide(soma(punho, vezes(dA, 0.18 * cf)), F, [0.1 * cf, 0.2 * cf, 0.2 * cf])
    por('partes_moles_fetais', 'Partes moles do feto', TISSUE.soft, uniao(braco, antebraco, mao))
    em3d('partes_moles_fetais', braco, 'musculo', 0xe7b7a4)
    em3d('partes_moles_fetais', antebraco, 'musculo', 0xe7b7a4)
    const umero = capsula(soma(ombro, vezes(dU, 0.06 * ul)), soma(ombro, vezes(dU, 1.0 * ul)), Math.max(0.6, 0.05 * cf))
    por(`umero_${nome}`, `Úmero ${nome}`, T.cortical, umero)
    em3d(`umero_${nome}`, umero, 'osso', 0xf4efe2)
    const lat2 = norma(vetorial(dA, C))
    for (const s of [1, -1]) {
      por(`antebraco_${nome}`, `Rádio e ulna (${nome === 'direito' ? 'direitos' : 'esquerdos'})`, T.cortical,
        capsula(soma(soma(cotovelo, vezes(dA, 0.08 * cf)), vezes(lat2, s * 0.05 * cf)), soma(soma(cotovelo, vezes(dA, 0.78 * cf)), vezes(lat2, s * 0.05 * cf)), Math.max(0.5, 0.033 * cf)))
    }
  }
  membro(1)
  membro(-1)

  // ---- tórax ----
  por('pulmoes', 'Pulmões', T.pulmaoFetal, e(troncoDentro, faixa(fet(0, 0, 0.61 * L), C, 0.31 * L)))
  // Costelas: arcos de pontos de osso do dorso até a frente, dos dois lados.
  for (let i = 0; i < 7; i++) {
    const z = 0.32 * L + (i / 6) * 0.52 * L
    const s = f(z) * 0.86
    for (const lado of [1, -1]) {
      let ant: V | null = null
      for (let j = 0; j <= 10; j++) {
        const phi = 0.4 + (j / 10) * 1.9
        const p = fet(lado * rx * s * Math.sin(phi), -ry * s * Math.cos(phi), z - j * 0.01 * L)
        if (ant) por('costelas', 'Costelas', T.cortical, capsula(ant, p, Math.max(0.45, 0.028 * rT)))
        ant = p
      }
    }
  }
  // Coração: o eixo para a frente e para a esquerda; o septo divide esquerdo e direito, o plano das valvas divide
  // átrios e ventrículos (a "cruz" do quatro câmaras).
  const coracaoC = fet(-0.12 * rx, 0.12 * ry, 0.6 * L)
  const u = dir(-0.7, 0.7, 0)
  const w = dir(0, 0, 1)
  const v = norma(vetorial(w, u)) // para a esquerda e para trás: o lado do ventrículo esquerdo
  const rc: V = [0.42 * rT, 0.34 * rT, 0.32 * rT]
  const coracao = elipsoide(coracaoC, [u, v, w], rc)
  por('coracao', 'Coração (miocárdio)', TISSUE.heartMuscle, coracao)
  em3d('coracao', coracao, 'outro', 0xc0392b)
  const cavidade = elipsoide(coracaoC, [u, v, w], [rc[0] * 0.78, rc[1] * 0.72, rc[2] * 0.72])
  const septo = 0.06 * rT, valvas = 0.04 * rT
  const plano = soma(coracaoC, vezes(u, -0.12 * rc[0]))
  const camara = (id: string, nome: string, ladoV: 1 | -1, ladoU: 1 | -1) => por(id, nome, T.sangue, e(
    cavidade,
    semiespaco(soma(coracaoC, vezes(v, ladoV * septo)), vezes(v, ladoV)),
    semiespaco(soma(plano, vezes(u, ladoU * valvas)), vezes(u, ladoU)),
  ))
  camara('ventriculo_esquerdo', 'Ventrículo esquerdo', 1, 1)
  camara('ventriculo_direito', 'Ventrículo direito', -1, 1)
  camara('atrio_esquerdo', 'Átrio esquerdo', 1, -1)
  camara('atrio_direito', 'Átrio direito', -1, -1)

  // ---- abdome ----
  por('figado_fetal', 'Fígado', TISSUE.liver, e(troncoDentro, faixa(fet(0, 0, 0.075 * L), C, 0.225 * L)))
  const estomagoC = fet(-0.38 * rx, 0, 0.09 * L)
  por('estomago', 'Estômago (bolha gástrica)', TISSUE.fluid, elipsoide(estomagoC, F, [0.24 * rT, 0.34 * rT, 0.22 * rT]))
  // Veia umbilical: do umbigo sobe pela frente e entra no fígado em curva até o seio portal (o "J" do plano da CA).
  const uv = [insercao, fet(0.02 * rx, 0.72 * ry, 0.06 * L), fet(0.1 * rx, 0.35 * ry, 0.09 * L), fet(0.12 * rx, 0.05 * ry, 0.09 * L)]
  for (let i = 0; i + 1 < uv.length; i++) por('umbilical_vein', 'Veia umbilical', T.veia, capsula(uv[i], uv[i + 1], Math.max(0.8, 0.05 * rT)))
  for (const lado of [1, -1] as const) {
    const id = lado > 0 ? 'rim_fetal_direito' : 'rim_fetal_esquerdo'
    const c = fet(lado * 0.33 * rx, -0.42 * ry, -0.3 * L)
    por(id, `Rim ${lado > 0 ? 'direito' : 'esquerdo'} do feto`, lado > 0 ? TISSUE.kidneyRight : TISSUE.kidneyLeft, elipsoide(c, F, [0.16 * rT, 0.13 * rT, 0.26 * rT]))
    por(id, `Rim ${lado > 0 ? 'direito' : 'esquerdo'} do feto`, TISSUE.fluid, elipsoide(c, F, [0.035 * rT, 0.03 * rT, 0.08 * rT]))
  }
  por('bexiga_fetal', 'Bexiga do feto', TISSUE.fluid, elipsoide(fet(0, 0.35 * ry, -0.78 * L), F, [0.15 * rT, 0.15 * rT, 0.13 * rT]))
  por('aorta_fetal', 'Aorta descendente', T.sangue, capsula(fet(-0.12 * rx, -0.42 * ry, 0.72 * L), fet(-0.05 * rx, -0.42 * ry, -0.5 * L), Math.max(0.7, 0.045 * rT)))

  // ---- coluna: o corpo vertebral e as duas lâminas de cada vértebra (os três pontos do corte axial) ----
  const fundo = -0.85 * L, topoTronco = 0.92 * L, topo = zH - 0.55 * hH
  const n = 34
  for (let i = 0; i <= n; i++) {
    const z = fundo + ((topo - fundo) * i) / n
    const ys = z <= topoTronco ? -(ry * Math.max(f(z), 0.53) - 0.22 * rT) : -0.3 * rT
    const rb = Math.max(0.7, 0.075 * rT), rl = Math.max(0.6, 0.055 * rT)
    por('coluna_fetal', 'Coluna (centros de ossificação)', T.cortical, elipsoide(fet(0, ys, z), F, [rb, rb, rb * 0.8]))
    for (const s of [1, -1]) por('coluna_fetal', 'Coluna (centros de ossificação)', T.cortical, elipsoide(fet(s * 0.1 * rT, ys - 0.15 * rT, z), F, [rl, rl, rl * 0.8]))
  }

  // ---- cabeça ----
  const hp = (x: number, y: number, z: number) => fet(x, y, zH + z)
  const cab = hp(0, 0, 0)
  const cranioFora = elipsoide(cab, F, [bH, aH, hH])
  const cranioDentro = encolher(cranioFora, osso)
  const pele = encolher(cranioFora, -1.2)
  por('pele_fetal', 'Pele do feto', T.pele, pele)
  por('cranio', 'Crânio (calota)', T.cranioFetal, cranioFora)
  em3d('cranio', cranioFora, 'osso', 0xf4efe2)
  por('encefalo', 'Encéfalo', T.encefalo, cranioDentro)
  const dentro = (g: Forma) => e(cranioDentro, g)
  // Linha média (foice), cortada depois pelo cavo e pelo terceiro ventrículo.
  por('foice', 'Foice do cérebro (linha média)', T.foice, dentro(faixa(cab, R, 0.6)))
  // Ventrículos laterais: o corno frontal e o átrio, com o plexo coroide dentro do átrio. O átrio medido fica perto
  // de 7 mm em qualquer semana (desenho; o limite de 10 mm é o da ISUOG, no cartão).
  const atrioMeio = Math.min(3.5, 0.18 * bH)
  for (const lado of [1, -1] as const) {
    const id = lado > 0 ? 'ventriculo_lateral_direito' : 'ventriculo_lateral_esquerdo'
    const nome = `Ventrículo lateral ${lado > 0 ? 'direito' : 'esquerdo'} (átrio)`
    const frontal = elipsoide(hp(lado * 0.13 * bH, 0.3 * aH, 0.12 * hH), F, [0.06 * bH, 0.16 * aH, 0.07 * hH])
    const atrio = elipsoide(hp(lado * 0.3 * bH, -0.42 * aH, 0.14 * hH), F, [atrioMeio, 0.2 * aH, 0.1 * hH])
    const corpo = capsula(hp(lado * 0.15 * bH, 0.25 * aH, 0.13 * hH), hp(lado * 0.28 * bH, -0.3 * aH, 0.14 * hH), Math.max(0.8, 0.03 * bH))
    por(id, nome, TISSUE.fluid, dentro(uniao(frontal, atrio, corpo)))
    por(`plexo_coroide_${lado > 0 ? 'direito' : 'esquerdo'}`, 'Plexo coroide', T.plexo,
      dentro(elipsoide(hp(lado * 0.3 * bH, -0.44 * aH, 0.14 * hH), F, [atrioMeio * 0.72, 0.15 * aH, 0.075 * hH])))
  }
  por('talamos', 'Tálamos', T.talamo, dentro(uniao(
    elipsoide(hp(0.16 * bH, -0.05 * aH, 0), F, [0.14 * bH, 0.2 * aH, 0.17 * hH]),
    elipsoide(hp(-0.16 * bH, -0.05 * aH, 0), F, [0.14 * bH, 0.2 * aH, 0.17 * hH]),
  )))
  por('terceiro_ventriculo', 'Terceiro ventrículo', TISSUE.fluid, dentro(e(faixa(cab, R, 0.7), elipsoide(hp(0, -0.05 * aH, 0), F, [2, 0.18 * aH, 0.15 * hH]))))
  por('cavo_do_septo_pelucido', 'Cavo do septo pelúcido', TISSUE.fluid, dentro(elipsoide(hp(0, 0.3 * aH, 0), F, [Math.max(1.6, 0.06 * bH), 0.16 * aH, 0.18 * hH])))
  // Fossa posterior: o cerebelo (dois hemisférios e o vérmis) e a cisterna magna atrás. Desenho: o diâmetro
  // transverso do cerebelo, em mm, igual à semana (a ISUOG fala em cerca de 1 mm por semana de 14 a 21 semanas).
  const tcd = semanas
  const cerebeloC = hp(0, -0.55 * aH, -0.3 * hH)
  por('cisterna_magna', 'Cisterna magna', TISSUE.fluid, dentro(elipsoide(soma(cerebeloC, vezes(A, -(0.28 * tcd + 2))), F, [0.3 * tcd, 2.5, 0.18 * tcd])))
  por('cerebelo', 'Cerebelo (hemisférios)', T.cerebelo, dentro(uniao(
    elipsoide(soma(cerebeloC, vezes(R, 0.24 * tcd)), F, [0.26 * tcd, 0.28 * tcd, 0.24 * tcd]),
    elipsoide(soma(cerebeloC, vezes(R, -0.24 * tcd)), F, [0.26 * tcd, 0.28 * tcd, 0.24 * tcd]),
  )))
  por('vermis', 'Vérmis do cerebelo', T.vermis, dentro(elipsoide(cerebeloC, F, [0.12 * tcd, 0.27 * tcd, 0.22 * tcd])))
  // Olhos (órbitas), na frente e embaixo.
  for (const lado of [1, -1]) por('olhos', 'Olhos (órbitas)', TISSUE.fluid, dentro(elipsoide(hp(lado * 0.33 * bH, 0.72 * aH, -0.32 * hH), F, [0.12 * bH, 0.12 * bH, 0.12 * bH])))

  // A rotação que leva o plano axial (pelo cerebelo) ao transcerebelar, que sobe na frente até o cavo: em volta do
  // eixo do DBP, que é a profundidade.
  const dy = 0.3 * aH - -0.55 * aH, dz = 0.3 * hH
  const giro = (Math.atan2(dz, dy) * 180) / Math.PI

  return {
    partes, pecas3d, nomes, insercao,
    pontos: { cabeca: cab, coracao: coracaoC, estomago: estomagoC, femur: fet(0.5 * rx, 0.05 * ry + 0.55 * cf, -0.8 * L), pelve: fet(0, 0, -0.8 * L) },
    medidas: { dbp: 2 * bH - osso, cc: perimetro(aH, bH), ca: perimetro(rx, ry), cf, ofd: 2 * aH },
    giro,
    // O feto inteiro (para o útero em volta).
    caixa: caixaDaForma(uniao(...partes.map((p) => p.forma))),
  }
}

/** O feto, o útero, a placenta, o cordão e a barriga da mãe, para a semana pedida (14 a 34). */
export function modeloObstetrico(semanas: number): ModeloObstetrico {
  // 1. O feto com o tronco na origem, só para medir; depois no lugar certo.
  const rascunho = montarFeto(semanas, [0, 0, 0])
  const [lo, hi] = rascunho.caixa
  const meio: V = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
  const meia: V = [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2]
  // Desenho: parede do útero, espessura da placenta e folga de líquido em volta do feto.
  const parede = 8
  const placenta = limitar(semanas, 15, 32)
  const cav: V = [meia[0] * 1.28 + 10, meia[1] * 1.28 + 10 + placenta * 0.6, meia[2] * 1.12 + 12]
  const cavC0: V = [meio[0], meio[1] - placenta * 0.6, meio[2]]
  // O útero com o fundo para cima: a parte de trás encosta na frente da coluna da mãe, o polo de baixo acima do púbis.
  const fora: V = [cav[0] + parede, cav[1] + parede, cav[2] + parede]
  // A parede da frente do útero encosta na parede abdominal (a mãe tem 100 mm do centro à frente, menos pele,
  // subcutâneo e reto); se o útero não cabe, a barriga cresce para a frente.
  const frenteDoUtero = Math.max(100 - 28, -48 + 2 * fora[1])
  const uteroC: V = [0, frenteDoUtero - fora[1], 25 + fora[2]]
  const desloca: V = [uteroC[0] - cavC0[0], uteroC[1] - cavC0[1], uteroC[2] - cavC0[2]]
  const feto = montarFeto(semanas, desloca)

  const eixos: [V, V, V] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  const utero = elipsoide(uteroC, eixos, fora)
  const cavidade = elipsoide(uteroC, eixos, cav)

  // A mãe: o tronco (elipse) e a barriga, que é o útero com a parede abdominal por cima.
  const tronco = cilindro([0, 0, 0], 148, 100)
  const peleMm = 2, subcutaneoMm = 14, reto = 10
  // A barriga plana no sentido da cabeça aos pés (expoente alto em z): a pele em cima do feto fica de frente, e o
  // corte transversal desce reto, sem inclinar para a cabeça ou para os pés da mãe.
  const barriga = elipsoide(uteroC, eixos, [fora[0] + peleMm + subcutaneoMm + reto + 2, fora[1] + peleMm + subcutaneoMm + reto + 2, fora[2] + peleMm + subcutaneoMm + reto + 30], 8)
  const corpo = uniao(tronco, barriga)

  const partes: Parte[] = []
  const nomes: Record<string, string> = { ...feto.nomes, reto_do_abdome: 'Músculo reto do abdome (mãe)', linha_alba: 'Linha alba (mãe)' }
  const por = (id: string, nome: string, tecido: number, forma: Forma, sobre?: string[]) => {
    nomes[id] = nome
    partes.push({ id, tecido, forma, sobre })
  }
  // Por dentro da mãe (o que não é pele, subcutâneo nem reto, pintados pela distância no trabalhador): alças,
  // coluna, psoas, aorta e cava, bexiga.
  por('alcas', 'Alças intestinais (mãe)', TISSUE.deepSoft, corpo)
  por('coluna_materna', 'Corpo vertebral lombar (mãe)', T.osso, cilindro([0, -82, 0], 24, 17), ['alcas'])
  for (const s of [1, -1]) por('psoas', 'Músculo psoas (mãe)', T.musculo, cilindro([s * 45, -72, 0], 22, 17), ['alcas'])
  por('aorta_materna', 'Aorta abdominal (mãe)', T.sangue, cilindro([-16, -56, 0], 8, 8), ['alcas'])
  por('maternal_cava_vein', 'Veia cava inferior (mãe)', T.veia, cilindro([20, -56, 0], 10, 8), ['alcas'])
  por('miometrio', 'Parede do útero (miométrio)', T.miometrio, utero, ['alcas'])
  const bexiga = elipsoide([0, uteroC[1] + 0.35 * fora[1], 12], eixos, [42, 24, 20])
  por('bexiga_materna', 'Bexiga (mãe)', TISSUE.bladderWall, bexiga, ['alcas', 'miometrio'])
  por('bexiga_materna', 'Bexiga (mãe)', TISSUE.bladder, encolher(bexiga, 3), ['bexiga_materna'])
  por('liquido_amniotico', 'Líquido amniótico', TISSUE.fluid, cavidade, ['miometrio'])
  // Placenta: na parede de trás, para o fundo (o feto não fica embaixo dela); a placa corial é a linha clara.
  const direcaoPlacenta = norma([0, -0.8, 0.6])
  const naParede = semiespaco(soma(uteroC, vezes(direcaoPlacenta, 0.25 * Math.min(cav[1], cav[2]))), direcaoPlacenta)
  const placentaForma = e(cavidade, naParede, menos(cavidade, encolher(cavidade, placenta)))
  por('placenta', 'Placenta', T.placenta, placentaForma, ['liquido_amniotico'])
  por('placenta', 'Placenta', T.placaCorial, e(cavidade, naParede, menos(encolher(cavidade, placenta - 1.2), encolher(cavidade, placenta))), ['placenta'])

  // Cordão: da barriga do feto até o meio da placenta, com a veia e as duas artérias em hélice.
  const naPlacenta = soma(uteroC, [direcaoPlacenta[0] * (cav[0] - placenta), direcaoPlacenta[1] * (cav[1] - placenta), direcaoPlacenta[2] * (cav[2] - placenta)])
  const p0 = feto.insercao
  const p1 = soma(p0, [28, 0, 6])
  const p2 = soma(naPlacenta, vezes(norma([uteroC[0] - naPlacenta[0], uteroC[1] - naPlacenta[1], uteroC[2] - naPlacenta[2]]), 30))
  const p3 = naPlacenta
  const bez = (t: number): V => {
    const a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3
    return [0, 1, 2].map((i) => a * p0[i] + b * p1[i] + c * p2[i] + d * p3[i]) as V
  }
  const rT = rascunho.medidas.ca / (2 * Math.PI)
  const Rc = limitar(0.22 * rT, 2.5, 8)
  const pontos: V[] = []
  let comprimento = 0
  for (let i = 0; i <= 120; i++) {
    const p = bez(i / 120)
    if (pontos.length) comprimento += Math.hypot(p[0] - pontos[pontos.length - 1][0], p[1] - pontos[pontos.length - 1][1], p[2] - pontos[pontos.length - 1][2])
    pontos.push(p)
  }
  // Um quadro que anda junto (transporte paralelo), para a hélice não girar sozinha.
  let normal = norma(vetorial(norma([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), [0, 0, 1]))
  let s = 0
  const vasos: { id: string; nome: string; tecido: number; ang: number; r: number }[] = [
    { id: 'cord_umbilical_vein', nome: 'Veia umbilical (cordão)', tecido: T.veia, ang: 0, r: 0.32 },
    { id: 'arterias_umbilicais', nome: 'Artérias umbilicais', tecido: T.sangue, ang: (2 * Math.PI) / 3, r: 0.22 },
    { id: 'arterias_umbilicais', nome: 'Artérias umbilicais', tecido: T.sangue, ang: (4 * Math.PI) / 3, r: 0.22 },
  ]
  const trilhas: V[][] = vasos.map(() => [])
  for (let i = 0; i < pontos.length; i++) {
    const a = pontos[Math.max(0, i - 1)], b = pontos[Math.min(pontos.length - 1, i + 1)]
    const t = norma([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    normal = norma(vetorial(vetorial(t, normal), t))
    const bin = vetorial(t, normal)
    if (i) s += Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1], pontos[i][2] - pontos[i - 1][2])
    const giro = (s / 40) * 2 * Math.PI
    vasos.forEach((vaso, k) => {
      const ang = vaso.ang + giro
      trilhas[k].push(soma(pontos[i], soma(vezes(normal, Math.cos(ang) * 0.5 * Rc), vezes(bin, Math.sin(ang) * 0.5 * Rc))))
    })
  }
  for (let i = 0; i + 1 < pontos.length; i++) por('cordao', 'Cordão umbilical (geleia de Wharton)', TISSUE.soft, capsula(pontos[i], pontos[i + 1], Rc), ['liquido_amniotico', 'placenta', 'cordao'])
  vasos.forEach((vaso, k) => {
    for (let i = 0; i + 1 < trilhas[k].length; i++) por(vaso.id, vaso.nome, vaso.tecido, capsula(trilhas[k][i], trilhas[k][i + 1], vaso.r * Rc), ['cordao', vaso.id])
  })
  void comprimento

  // O feto por cima de tudo (só dentro da cavidade: a ponta de um pé não fura a parede do útero).
  const dentroDaCavidade = ['liquido_amniotico', 'placenta', 'cordao', 'cord_umbilical_vein', 'arterias_umbilicais', ...new Set(feto.partes.map((p) => p.id))]
  for (const p of feto.partes) partes.push({ ...p, sobre: p.sobre ?? dentroDaCavidade })

  // A caixa: a barriga inteira na frente e dos lados; atrás, até as costas da mãe.
  const [, bHi] = caixaDaForma(barriga)
  const [bLo] = caixaDaForma(barriga)
  const espacamentoMm = semanas <= 24 ? 1 : semanas <= 28 ? 1.2 : 1.4
  const min: V = [Math.max(-158, Math.min(-110, bLo[0] - 6)), -106, -12]
  const max: V = [Math.min(158, Math.max(110, bHi[0] + 6)), Math.max(106, bHi[1] + 6), bHi[2] + 10]

  // O útero no 3D (Etapa C): uma casca translúcida (vai com a opacidade dos músculos) em volta do feto e da placenta.
  const pecas3d = [{ id: 'utero', forma: utero as Extract<Forma, { tipo: 'elipsoide' }>, tipo: 'musculo' as const, cor: 0xc98d8d }, ...feto.pecas3d, { id: 'placenta', forma: elipsoide(soma(uteroC, vezes(direcaoPlacenta, Math.min(cav[1], cav[2]) - placenta / 2)), eixos, [0.55 * cav[0], placenta / 2 + 2, 0.45 * cav[2]]) as Extract<Forma, { tipo: 'elipsoide' }>, tipo: 'outro' as const, cor: 0x9b3b5a }]

  return {
    semanas, min, max, espacamentoMm, corpo, peleMm, subcutaneoMm, partes, pecas3d, nomes, retoDoAbdome: true,
    pontos: feto.pontos, medidas: feto.medidas, giroTranscerebelar: feto.giro,
  }
}
