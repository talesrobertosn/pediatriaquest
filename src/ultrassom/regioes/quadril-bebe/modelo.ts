/**
 * O quadril do bebê (Etapa B, 04/12/2026): um modelo feito por código, como o feto (nem BodyParts3D nem Z-Anatomy têm
 * o quadril do recém-nascido). O quadril direito de um bebê de cerca de 6 semanas, de lado, com a cabeça do fêmur
 * ainda cartilaginosa, para o plano padrão de Graf.
 *
 * O que é medida e o que é desenho:
 * - Os ângulos α e β de cada tipo ficam dentro das faixas da classificação de Graf (Graf R., Journal of Pediatric
 *   Orthopedics, 1984); o teste confere. As linhas da tela saem destes mesmos pontos.
 * - O resto (o raio da cabeça, a espessura das partes moles, o tamanho do ílio, a posição de cada coisa) é desenho de
 *   ensino, sem valor de referência, e nenhum desses números aparece no cartão. Lista em docs/ultrassom/REVISAR.md.
 *
 * Coordenadas do motor: +x para a direita do bebê (o lado de fora do quadril direito), +y para a frente, +z para a
 * cabeça. No plano coronal do quadril, u = x (para fora) e w = z (para cima).
 */
import { TISSUE } from '../../motor/tissues'
import { TECIDO } from '../../cena/tecidos'
import {
  capsula, e, elipsoide, faixa, menos, semiespaco, uniao,
  type Forma, type ModeloPorCodigo, type Parte, type Peca3D, type V,
} from '../obstetricia/modelo'

export const TIPOS_DE_GRAF = ['I', 'IIa', 'IIc', 'D', 'III'] as const
export type TipoDeGraf = (typeof TIPOS_DE_GRAF)[number]

/**
 * Cada tipo no desenho: os ângulos (dentro da faixa de Graf) e quanto a cabeça sai do centro do acetábulo (mm, para
 * fora e para cima). O tipo I tem β abaixo de 55° (Ia).
 */
export const DESENHO_DOS_TIPOS: Record<TipoDeGraf, { alfa: number; beta: number; desvio: [number, number]; nome: string }> = {
  I: { alfa: 64, beta: 50, desvio: [0, 0], nome: 'Tipo I (maduro)' },
  IIa: { alfa: 55, beta: 62, desvio: [0, 0], nome: 'Tipo IIa (imaturo)' },
  IIc: { alfa: 46, beta: 72, desvio: [0.6, 0.6], nome: 'Tipo IIc (crítico)' },
  D: { alfa: 46, beta: 84, desvio: [2.6, 2.4], nome: 'Tipo D (descentrando)' },
  III: { alfa: 38, beta: 104, desvio: [5, 5.5], nome: 'Tipo III (descentrado)' },
}

export function tipoDeGrafValido(t?: string): TipoDeGraf {
  return (TIPOS_DE_GRAF as readonly string[]).includes(t ?? '') ? (t as TipoDeGraf) : 'I'
}

/** As linhas de Graf no plano padrão (mm do motor): a borda do teto ósseo, a borda inferior do ílio e o lábio. */
export interface LinhasDeGraf {
  /** O ponto onde o teto ósseo vira o ílio (o "promontório"): a linha de base e a do teto ósseo passam por ele. */
  borda: V
  /** A borda inferior do ílio, no fundo do acetábulo: a linha do teto ósseo vai dela até a borda. */
  inferior: V
  /** O centro do lábio acetabular: a linha do teto cartilaginoso vai da borda até ele. */
  labio: V
  /** A direção da linha de base (o ílio, para cima). */
  base: V
  alfa: number
  beta: number
}

export interface ModeloQuadrilBebe extends ModeloPorCodigo {
  tipo: TipoDeGraf
  graf: LinhasDeGraf
  /** O centro da cabeça do fêmur. */
  cabeca: V
}

/** O raio da cabeça cartilaginosa (desenho de ensino). */
const R = 9
/** O centro do acetábulo direito. */
const S: V = [30, 0, 0]

const rad = (g: number) => (g * Math.PI) / 180
const graus = (r: number) => (r * 180) / Math.PI
/** Ângulo entre dois vetores do plano (u, w), em graus. */
const anguloEntre = (a: [number, number], b: [number, number]) => graus(Math.acos((a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b))))

export function modeloQuadrilBebe(tipo: TipoDeGraf): ModeloQuadrilBebe {
  const d = DESENHO_DOS_TIPOS[tipo]
  const a = rad(d.alfa), b = rad(d.beta)
  /** Um ponto do plano coronal (u para fora, w para cima, relativo ao centro do acetábulo) e, se for o caso, y. */
  const P = (u: number, w: number, y = 0): V => [S[0] + u, y, S[2] + w]
  const cartilagemDoTeto = 2

  // A linha de base (o ílio) fica um pouco por fora do centro do acetábulo; o teto ósseo desce dela para dentro com o
  // ângulo α, sempre à mesma distância do centro (R + a cartilagem do teto).
  const uB = 0.25 * R
  const wE = (uB * Math.cos(a) + R + cartilagemDoTeto) / Math.sin(a)
  const borda: [number, number] = [uB, wE]
  const direcaoTeto: [number, number] = [-Math.sin(a), -Math.cos(a)]
  const t = (uB + 0.75 * R) / Math.sin(a)
  const inferior: [number, number] = [uB + t * direcaoTeto[0], wE + t * direcaoTeto[1]]
  /** Normal do teto ósseo, para o lado da cabeça (para baixo e para fora). */
  const nTeto: [number, number] = [Math.cos(a), -Math.sin(a)]

  // A cabeça: no centro do acetábulo nos tipos maduros; para fora e para cima nos que descentram.
  const H: [number, number] = [d.desvio[0], d.desvio[1]]
  // O lábio: na linha do teto cartilaginoso (ângulo β com a base), onde ela encosta na cabeça.
  const direcaoLabio: [number, number] = [Math.sin(b), -Math.cos(b)]
  const raioLabio = R + 2.2
  const ex = borda[0] - H[0], ew = borda[1] - H[1]
  const bq = ex * direcaoLabio[0] + ew * direcaoLabio[1]
  const cq = ex * ex + ew * ew - raioLabio * raioLabio
  const disc = bq * bq - cq
  const l = Math.max(3, disc >= 0 ? -bq - Math.sqrt(disc) : -bq)
  const labio: [number, number] = [borda[0] + l * direcaoLabio[0], borda[1] + l * direcaoLabio[1]]
  /** Ângulo do lábio visto do centro da cabeça (0 = para fora, 90 = para cima). */
  const thL = Math.atan2(labio[1] - H[1], labio[0] - H[0])

  const partes: Parte[] = []
  const pecas3d: Peca3D[] = []
  const nomes: Record<string, string> = {}
  const por = (id: string, nome: string, tecido: number, forma: Forma, sobre?: string[]) => {
    nomes[id] = nome
    partes.push({ id, tecido, forma, sobre })
  }
  const em3d = (id: string, forma: Forma, tipoPeca: Peca3D['tipo'], cor: number) => {
    if (forma.tipo === 'elipsoide' || forma.tipo === 'capsula') pecas3d.push({ id, forma, tipo: tipoPeca, cor })
  }
  const X: V = [1, 0, 0], Y: V = [0, 1, 0], Z: V = [0, 0, 1]
  const cH = P(H[0], H[1])
  const esfera = (c: V, r: number) => elipsoide(c, [X, Y, Z], [r, r, r])
  /** Meio-plano do plano coronal que passa por (u, w) com a normal (nu, nw), estendido em y. */
  const lado = (u: number, w: number, nu: number, nw: number) => semiespaco(P(u, w), [nu, 0, nw])
  const fatiaY = (meia: number) => faixa(P(0, 0), Y, meia)

  // ---- o corpo: a pelve e a coxa, de partes moles ----
  const tronco = elipsoide([0, 0, 15], [X, Y, Z], [56, 38, 70], 4)
  const coxa = capsula(P(4, -4), P(14, -95), 21)
  const corpo = uniao(tronco, coxa)
  por('partes_moles', 'Partes moles', TISSUE.soft, corpo)

  // ---- músculos por fora do ílio e da cápsula ----
  por('gluteo_medio', 'Músculo glúteo médio', TECIDO.musculo, e(corpo, lado(uB - 1, 0, 1, 0), lado(0, -0.6 * R, 0, 1)))
  por('vasto_lateral', 'Músculo vasto lateral', TECIDO.musculo, e(coxa, lado(0, -1.4 * R, 0, -1), lado(0.6 * R, 0, 1, 0)))
  const minimo = capsula(P(uB + 3.5, wE + 32, 0), P(0.9 * R + 3.5, -0.85 * R, 0), 4.6)
  por('fascia_glutea', 'Fáscia entre os glúteos', TECIDO.septo, minimo)
  por('gluteo_minimo', 'Músculo glúteo mínimo', TECIDO.musculo, capsula(P(uB + 3.5, wE + 32, 0), P(0.9 * R + 3.5, -0.85 * R, 0), 4))

  // ---- o fundo do acetábulo: o pulvinar (gordura) e a cartilagem trirradiada ----
  por('pulvinar', 'Pulvinar (gordura do fundo do acetábulo)', TECIDO.pulvinar,
    e(esfera(P(0, 0), R + 4.5), lado(-0.3 * R, 0, -1, 0), lado(0, inferior[1], 0, -1)))
  por('cartilagem_trirradiada', 'Cartilagem trirradiada', TECIDO.cartilagem,
    e(lado(inferior[0], 0, -1, 0), lado(-R - 18, 0, 1, 0), lado(0, inferior[1], 0, -1), lado(0, inferior[1] - 3.5, 0, 1), fatiaY(9)))

  // ---- o teto cartilaginoso (cartilagem hialina) entre o teto ósseo e a cabeça, até o lábio ----
  const setorDoTeto = semiespaco(cH, [-Math.sin(thL), 0, Math.cos(thL)])
  const faixaSobOTeto = e(
    faixa(P(borda[0] + nTeto[0] * 2.2, borda[1] + nTeto[1] * 2.2), [nTeto[0], 0, nTeto[1]], 2.2),
    lado(uB + 1.5, 0, -1, 0), lado(inferior[0] - 1, 0, 1, 0),
  )
  por('teto_cartilaginoso', 'Teto cartilaginoso (cartilagem hialina)', TECIDO.cartilagem,
    e(uniao(esfera(cH, R + 2.4), faixaSobOTeto), setorDoTeto, lado(0, inferior[1] - 1, 0, 1), fatiaY(26)))

  // ---- o colo e o trocânter maior, ainda cartilaginosos ----
  const trocanter = capsula(cH, P(H[0] + 0.85 * R, H[1] - 1.15 * R), 0.62 * R)
  por('trocanter_maior', 'Trocânter maior (cartilagem)', TECIDO.cartilagemEpifisaria, trocanter)

  // ---- a cápsula articular: a linha clara por fora da cabeça, do lábio até o colo ----
  const capsulaArticular = uniao(
    e(menos(esfera(cH, R + 3.7), esfera(cH, R + 2.9)), semiespaco(P(H[0] + 0.15 * R, 0), X),
      semiespaco(cH, [Math.sin(thL), 0, -Math.cos(thL)]), fatiaY(24)),
    capsula(P(H[0] + (R + 3.3) * Math.cos(rad(-25)), H[1] + (R + 3.3) * Math.sin(rad(-25))), P(H[0] + 1.15 * R + 3, H[1] - 1.55 * R), 0.45),
  )
  por('capsula_articular', 'Cápsula articular', TECIDO.ligamento, capsulaArticular)

  // ---- os ossos: o ílio (acima do teto ósseo e por dentro da linha de base) e o ísquio ----
  const ilio = e(
    lado(uB, 0, -1, 0),
    semiespaco(P(borda[0], borda[1]), [-nTeto[0], 0, -nTeto[1]]),
    lado(uB - 16, 0, 1, 0),
    lado(0, inferior[1], 0, 1),
    lado(0, 55, 0, -1),
    fatiaY(28),
  )
  por('ilio', 'Ílio', TECIDO.osso, ilio)
  por('isquio', 'Ísquio', TECIDO.osso,
    e(lado(-R - 3.5, 0, -1, 0), lado(-R - 18, 0, 1, 0), lado(0, inferior[1] - 3.5, 0, -1), lado(0, -24, 0, 1), fatiaY(10)))
  // A diáfise do fêmur, abaixo da cartilagem do colo: a junção condro-óssea é a primeira linha clara com sombra.
  const femur = capsula(P(H[0] + 0.5 * R, H[1] - 1.55 * R), P(H[0] + 0.5 * R + 5, H[1] - 80), 5.2)
  por('femur', 'Fêmur (metáfise)', TECIDO.osso, femur)

  // ---- a cabeça do fêmur e o lábio, por cima de tudo ----
  const cabeca = esfera(cH, R)
  por('cabeca_femoral', 'Cabeça do fêmur (cartilagem)', TECIDO.cartilagemEpifisaria, cabeca)
  const perpLabio: V = [-direcaoLabio[1], 0, direcaoLabio[0]]
  const formaLabio = elipsoide(P(labio[0], labio[1]), [[direcaoLabio[0], 0, direcaoLabio[1]], perpLabio, Y], [3.2, 2.1, 14])
  por('labio_acetabular', 'Lábio acetabular', TECIDO.labio, formaLabio)

  // ---- a cena 3D: os ossos, a cabeça e o lábio ----
  em3d('cabeca_femoral', cabeca, 'outro', 0xbfe3ea)
  em3d('trocanter_maior', trocanter, 'outro', 0xbfe3ea)
  em3d('femur', femur, 'osso', 0xf1e6cf)
  em3d('ilio', elipsoide(P(uB - 7, 32), [X, Y, Z], [7, 26, 26]), 'osso', 0xf1e6cf)
  em3d('isquio', elipsoide(P(-R - 10, -12), [X, Y, Z], [6, 9, 11]), 'osso', 0xf1e6cf)
  em3d('labio_acetabular', formaLabio, 'outro', 0xd7d1f0)

  const alfa = anguloEntre([inferior[0] - borda[0], inferior[1] - borda[1]], [0, -1])
  const beta = anguloEntre([labio[0] - borda[0], labio[1] - borda[1]], [0, -1])
  return {
    tipo,
    min: [-62, -42, -60],
    max: [70, 42, 62],
    espacamentoMm: 0.5,
    peleMm: 1,
    subcutaneoMm: 4,
    partes,
    pecas3d,
    nomes,
    cabeca: cH,
    graf: { borda: P(...borda), inferior: P(...inferior), labio: P(...labio), base: Z, alfa, beta },
  }
}

/**
 * A classificação de Graf pelos ângulos (Graf R., Journal of Pediatric Orthopedics, 1984), para um bebê com menos de
 * 3 meses (por isso IIa, e não IIb, entre 50° e 59°).
 */
export function classificarGraf(alfa: number, beta: number): string {
  if (alfa >= 60) return beta <= 55 ? 'Tipo Ia (maduro)' : 'Tipo Ib (maduro)'
  if (alfa >= 50) return 'Tipo IIa (imaturo, antes dos 3 meses)'
  if (alfa >= 43) return beta <= 77 ? 'Tipo IIc (crítico)' : 'Tipo D (descentrando)'
  return 'Tipo III ou IV (descentrado)'
}
