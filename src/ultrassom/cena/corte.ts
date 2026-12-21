import type { ClassVolume } from '../motor/volume'
import type { ImageView } from '../motor/simulate'
import type { Vec3 } from '../motor/math'
import { AJUSTES_MSK, TECIDO } from './tecidos'
import { TISSUE, TISSUE_PROPS } from '../motor/tissues'
import { bordaDoFasciculo, LIMIAR_EPINEURO_MM, type CampoNervos } from './fasciculos'

/**
 * O corte anatômico do mesmo plano do transdutor, pintado como uma prancha de atlas (Etapa 1 do ultrassom,
 * 03/12/2026). Usa a geometria do motor do Insonate sem chamar o motor: as contas de `pixelToPlane`
 * (a = aLeft − x·mm, d = dTop + y·mm, no centro do pixel) e de `planeToWorld` (origem + a·lateral + d·feixe)
 * estão feitas em linha, para o laço por pixel não criar objetos.
 *
 * O volume vem das malhas do BodyParts3D e do Z-Anatomy (CC BY-SA): o corte é um derivado delas e leva o mesmo
 * crédito e a mesma licença (ver os créditos da página).
 */

/** O plano do transdutor, como o trabalhador devolve em `quadro`. */
export interface PlanoCorte {
  origin: Vec3
  beam: Vec3
  lateral: Vec3
}

/** Tons por rótulo (256 × RGB): músculo com um vermelho próprio, vaso vermelho (artéria) ou azul (veia). */
export interface PaletaCorte {
  musculo: Uint8Array
  vaso: Uint8Array
  /** 1 no rótulo que é veia. */
  veia: Uint8Array
}

export interface EntradaCorte {
  volume: ClassVolume
  rotulos: Uint8Array
  paleta: PaletaCorte
  frame: PlanoCorte
  view: ImageView
  profundidadeMm: number
  /** Largura da face do linear, mm (40 no L14-5 do motor). */
  larguraMm?: number
  /** Convexo (abdome): o raio da face e o meio ângulo do leque; o campo é o setor, não o retângulo do linear. */
  convexo?: { raioMm: number; meioAnguloRad: number } | null
  /** O eixo dos nervos, para desenhar os fascículos (fasciculos.ts). Sem ele, o nervo sai liso. */
  nervos?: CampoNervos | null
  /**
   * Ilustração (padrão): a prancha colorida, com as células de cada tecido. Contorno: só as bordas das estruturas,
   * finas e coloridas pelo grupo, para pôr sobre o ultrassom.
   */
  estilo?: 'ilustracao' | 'contorno'
}

export interface InfoCorte {
  /** Por pixel: classe | rótulo << 8 da estrutura vencedora, ou −1 fora do campo. */
  chaves: Int32Array
  /** 1 onde o osso é cortical (até ~1,2 mm da borda). */
  cortical: Uint8Array
  /** Força da linha de contorno no pixel: 0 (nenhuma) a 4 (cheia). */
  contorno: Uint8Array
  ms: number
}

/** Largura da face do transdutor linear do motor (PROBES.linear.widthMm). */
export const LARGURA_LINEAR_MM = 40

// ---------- cores de prancha ----------

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

/** As cores de cada tecido, como num atlas de cortes. */
export const COR_CORTE = {
  gel: rgb('#0e1417'),
  tendao: rgb('#f1e7cd'),
  ligamento: rgb('#e7d6a6'),
  cortical: rgb('#fbf8f0'),
  medular: rgb('#b4865a'),
  /** As traves do osso esponjoso, entre as células de medula. */
  trabecula: rgb('#efe2c2'),
  gordura: rgb('#efcd5e'),
  septo: rgb('#f5e9ad'),
  pele: rgb('#eab09e'),
  bolsa: rgb('#3d8fd6'),
  cartilagem: rgb('#b6e0ef'),
  labio: rgb('#c4b0ec'),
  arteria: rgb('#dc2f2a'),
  veia: rgb('#3a5fc8'),
  /** Nervo amarelo-ouro de prancha: os fascículos no tom cheio, o epineuro (trama e bainha) mais claro. */
  nervo: rgb('#e0ae2e'),
  epineuro: rgb('#f7e6a6'),
  /** A parede do vaso puxa a cor da luz para este tom claro. */
  parede: rgb('#f6dcd4'),
  outro: rgb('#9a8f86'),
  tireoide: rgb('#d98a5f'),
} as const

/** FNV-1a de 32 bits: o mesmo id dá sempre o mesmo tom, em qualquer aparelho. */
function hashTexto(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

function hslParaRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}

/** Veia pelo id do atlas (BodyParts3D e Z-Anatomy usam "vein", "vena" e "venous"). */
export const ehVeia = (id: string) => /vein|vena\b|venous|_v_/i.test(id)

/** Os tons do corte para os ids da cena (o rótulo r é o id ids[r − 1]). */
export function paletaDoCorte(ids: readonly string[]): PaletaCorte {
  const musculo = new Uint8Array(256 * 3)
  const vaso = new Uint8Array(256 * 3)
  const veia = new Uint8Array(256)
  for (let r = 0; r < 256; r++) {
    const id = ids[r - 1] ?? ''
    const h = hashTexto(id || String(r))
    const u1 = (h & 0xff) / 255, u2 = ((h >>> 8) & 0xff) / 255, u3 = ((h >>> 16) & 0xff) / 255
    // Músculo: vermelho de prancha, do carmim ao tijolo, cada estrutura com o seu.
    const m = hslParaRgb((354 + 16 * u1) % 360, 0.5 + 0.18 * u2, 0.38 + 0.13 * u3)
    musculo.set(m, r * 3)
    // Vaso: artéria vermelho-vivo, veia azul, com uma variação pequena para vizinhos não se fundirem.
    const v = ehVeia(id) ? hslParaRgb(222 + 10 * u1, 0.55 + 0.1 * u2, 0.44 + 0.08 * u3) : hslParaRgb(1 + 5 * u1, 0.72 + 0.1 * u2, 0.5 + 0.06 * u3)
    vaso.set(v, r * 3)
    veia[r] = ehVeia(id) ? 1 : 0
  }
  return { musculo, vaso, veia }
}

/**
 * As classes que o corte junta numa só chave: o nervo inteiro (fascículos e epineuro) e o vaso inteiro (luz, veia e
 * parede) votam como uma estrutura e não ganham linha de contorno por dentro; o desenho fino do interior (o favo de
 * mel do nervo, a parede do vaso) é feito por pixel, mais fino que a grade.
 */
export const CLASSE_DO_CORTE = (() => {
  const t = new Uint8Array(256)
  for (let c = 0; c < 256; c++) t[c] = c
  t[TECIDO.epineuro] = TECIDO.nervo
  t[TECIDO.veia] = TECIDO.sangue
  t[TECIDO.parede] = TECIDO.sangue
  t[TECIDO.septoMuscular] = TECIDO.musculo
  t[TECIDO.cortical] = TECIDO.osso
  // Quadril do bebê: a cabeça cartilaginosa se pinta como cartilagem; o pulvinar, como gordura.
  t[TECIDO.cartilagemEpifisaria] = TECIDO.cartilagem
  t[TECIDO.pulvinar] = TECIDO.gorduraSubcutanea
  t[TECIDO.tendaoAnisotropico] = TECIDO.tendao
  t[TECIDO.ligamentoAnisotropico] = TECIDO.ligamento
  // Etapa G5: o tendão doente se pinta como tendão; a calcificação, como osso.
  t[TECIDO.tendinose] = TECIDO.tendao
  t[TECIDO.calcificacao] = TECIDO.osso
  // Órgãos (abdome, pescoço): a parede ou a cápsula vota com o órgão, como a parede do vaso com a luz.
  t[TISSUE.gallbladderWall] = TISSUE.gallbladder
  t[TISSUE.bladderWall] = TISSUE.bladder
  t[TECIDO.placaCorial] = TECIDO.placenta
  t[TISSUE.aortaWall] = TISSUE.aorta
  t[TISSUE.ivcWall] = TISSUE.ivc
  t[TISSUE.portalWall] = TISSUE.portalVein
  t[TISSUE.liverCapsule] = TISSUE.liver
  t[TISSUE.spleenCapsule] = TISSUE.spleen
  t[TISSUE.stomachGas] = TISSUE.stomachWall
  return t
})()

/** A cor de prancha dos tecidos do motor (órgãos do abdome), da própria tabela do Insonate. */
const COR_DO_MOTOR = TISSUE_PROPS.map((p) => rgb(/^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#9a8f86'))
// Os tecidos novos sem caso próprio no desenho (obstetrícia): a cor da própria tabela de ajustes.
for (const { tissue, props } of AJUSTES_MSK) if (tissue >= TECIDO.placenta && props.color) COR_DO_MOTOR[tissue] = rgb(props.color)

/** Espessura desenhada da bainha do nervo e da parede da artéria e da veia, mm (desenho, sem medida). */
const BAINHA_MM = 0.3
const PAREDE_ARTERIA_MM = 0.5
const PAREDE_VEIA_MM = 0.3

// ---------- textura: ruído de valor contínuo, em mm do corpo ----------

/** Valores da grade do ruído, numa tabela de 64³ (período de 64 células): mais rápido que espalhar bits por ponto. */
const LADO_RUIDO = 64
let tabelaRuido: Float32Array | null = null
function tabela(): Float32Array {
  if (tabelaRuido) return tabelaRuido
  const t = new Float32Array(LADO_RUIDO ** 3)
  let estado = 0x2f6b9a1d
  for (let i = 0; i < t.length; i++) {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0
    t[i] = estado / 4294967295
  }
  return (tabelaRuido = t)
}

/** Ruído de valor 3D em [−1, 1], suave (interpolação com smoothstep), com célula de 1 unidade. */
function ruido(t: Float32Array, x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
  let fx = x - ix, fy = y - iy, fz = z - iz
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz)
  const x0 = ix & 63, x1 = (ix + 1) & 63
  const y0 = (iy & 63) << 6, y1 = ((iy + 1) & 63) << 6
  const z0 = (iz & 63) << 12, z1 = ((iz + 1) & 63) << 12
  const a = t[x0 | y0 | z0], b = t[x1 | y0 | z0], c = t[x0 | y1 | z0], d = t[x1 | y1 | z0]
  const e = t[x0 | y0 | z1], f = t[x1 | y0 | z1], g = t[x0 | y1 | z1], h = t[x1 | y1 | z1]
  const ab = a + (b - a) * fx, cd = c + (d - c) * fx, ef = e + (f - e) * fx, gh = g + (h - g) * fx
  const abcd = ab + (cd - ab) * fy, efgh = ef + (gh - ef) * fy
  return (abcd + (efgh - abcd) * fz) * 2 - 1
}

/**
 * Células de Voronoi no plano do corte, presas ao corpo: a distância até a borda da célula mais perto, F2 − F1, em
 * unidades de célula (0 na borda). Dá os polígonos da prancha: fascículos do músculo e do tendão, trabéculas do
 * osso, lóbulos da gordura. Os pontos das células andam devagar, sem saltos, quando o plano se move na elevação
 * (`sementes`); as paredes ficam sempre de frente para o corte, sem faixas de raspão.
 */
interface Sementes { x: Float32Array; y: Float32Array }
function sementes(t: Float32Array, elevacao: number): Sementes {
  const x = new Float32Array(4096), y = new Float32Array(4096)
  for (let k = 0; k < 4096; k++) {
    const fx = 6.2832 * (elevacao * (0.6 + 0.4 * t[k + 7000]) + t[k])
    const fy = 6.2832 * (elevacao * (0.6 + 0.4 * t[k + 13000]) + t[k + 5000])
    x[k] = 0.5 + 0.32 * Math.sin(fx)
    y[k] = 0.5 + 0.32 * Math.cos(fy)
  }
  return { x, y }
}
function bordaDaCelula(sm: Sementes, x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y)
  let d1 = 9, d2 = 9
  for (let cy = iy - 1; cy <= iy + 1; cy++) {
    const ky = (cy & 63) << 6
    for (let cx = ix - 1; cx <= ix + 1; cx++) {
      const k = (cx & 63) | ky
      const px = cx + sm.x[k] - x, py = cy + sm.y[k] - y
      const d = px * px + py * py
      if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d
    }
  }
  return Math.sqrt(d2) - Math.sqrt(d1)
}

/** Tamanho das células de cada textura, mm. */
const CELULA_MUSCULO_MM = 2.4
const CELULA_TENDAO_MM = 0.8
const CELULA_OSSO_MM = 1.3
const CELULA_GORDURA_MM = 2.8
/** Quão depressa as células mudam ao andar na elevação: 0,15 dá uma volta inteira a cada ~7 células de distância. */
const ALONGAR_CELULA = 0.15

const GRAO_MM = 0.35
const VEU_MM = 2
const INV_GRAO = 1 / GRAO_MM
const INV_VEU = 1 / VEU_MM

// ---------- o corte ----------

/**
 * A estrutura num ponto do corpo (mm, coordenadas do motor) pela mesma votação trilinear do corte: o nome que
 * aparece ao tocar na imagem é o da cor que está ali, mesmo na borda entre duas estruturas.
 * Devolve classe | rótulo << 8 (0 fora do volume).
 */
export function estruturaNoPonto(volume: ClassVolume, rotulos: Uint8Array, p: Vec3): number {
  const [nx, ny, nz] = volume.dims
  const u = (p[0] - volume.origin[0]) / volume.spacing[0]
  const v = (p[1] - volume.origin[1]) / volume.spacing[1]
  const w = (p[2] - volume.origin[2]) / volume.spacing[2]
  const i = Math.floor(u), j = Math.floor(v), k = Math.floor(w)
  const tx = u - i, ty = v - j, tz = w - k
  const pesos = new Map<number, number>()
  for (let c = 0; c < 8; c++) {
    const ii = i + (c & 1), jj = j + ((c >> 1) & 1), kk = k + ((c >> 2) & 1)
    let chave = 0
    if (ii >= 0 && jj >= 0 && kk >= 0 && ii < nx && jj < ny && kk < nz) {
      const q = ii + nx * (jj + ny * kk)
      chave = CLASSE_DO_CORTE[volume.data[q]] | (rotulos[q] << 8)
    }
    const peso = (c & 1 ? tx : 1 - tx) * ((c >> 1) & 1 ? ty : 1 - ty) * ((c >> 2) & 1 ? tz : 1 - tz)
    pesos.set(chave, (pesos.get(chave) ?? 0) + peso)
  }
  let melhor = 0, maior = -1
  for (const [chave, peso] of pesos) if (peso > maior) { maior = peso; melhor = chave }
  return melhor
}


const CORTICAL_MM = 1.2

/** Filtro de maioria num círculo de raio `r` px, só nos pixels perto de uma borda (o resto fica como está). */
export function alisarBordas(chaves: Int32Array, cortical: Uint8Array, W: number, H: number, r: number): void {
  const fonte = chaves.slice()
  const pontos: [number, number, number][] = [[0, 0, 2]]
  for (let k = 0; k < 8; k++) pontos.push([Math.round(r * Math.cos((k * Math.PI) / 4)), Math.round(r * Math.sin((k * Math.PI) / 4)), 1])
  for (let k = 0; k < 4; k++) pontos.push([Math.round((r / 2) * Math.cos((k * Math.PI) / 2 + Math.PI / 4)), Math.round((r / 2) * Math.sin((k * Math.PI) / 2 + Math.PI / 4)), 1])
  const kChave = new Int32Array(pontos.length)
  const kPeso = new Int32Array(pontos.length)
  for (let y = r; y < H - r; y++) {
    for (let x = r; x < W - r; x++) {
      const p = y * W + x
      const c = fonte[p]
      if (c < 0) continue
      // Atalho: os quatro pontos do círculo nos eixos iguais ao centro (longe de qualquer borda).
      if (fonte[p - r] === c && fonte[p + r] === c && fonte[p - r * W] === c && fonte[p + r * W] === c &&
        fonte[p - r - r * W] === c && fonte[p + r + r * W] === c && fonte[p + r - r * W] === c && fonte[p - r + r * W] === c) continue
      let n = 0
      for (const [dx, dy, peso] of pontos) {
        const k = fonte[p + dx + dy * W]
        if (k < 0) continue
        let m = 0
        while (m < n && kChave[m] !== k) m++
        if (m === n) { kChave[n] = k; kPeso[n] = 0; n++ }
        kPeso[m] += peso
      }
      let melhor = 0
      for (let m = 1; m < n; m++) if (kPeso[m] > kPeso[melhor]) melhor = m
      const nova = kChave[melhor]
      if (nova !== c) {
        chaves[p] = nova
        if ((nova & 0xff) !== TECIDO.osso) cortical[p] = 0
        else if ((c & 0xff) !== TECIDO.osso) cortical[p] = 1
      }
    }
  }
}
/** Quanto a linha de contorno cheia escurece a cor. */
const ESCURECER_CONTORNO = 0.55

/**
 * Pinta em `rgba` (largura × altura do `view`) o corte anatômico do plano do transdutor. Fora do campo do linear
 * (40 mm de largura, até a profundidade), o pixel fica transparente.
 */
export function desenharCorte(e: EntradaCorte, rgba: Uint8ClampedArray): InfoCorte {
  const inicio = performance.now()
  const { volume, rotulos, paleta, frame, view, profundidadeMm } = e
  const meiaLargura = (e.larguraMm ?? LARGURA_LINEAR_MM) / 2
  const { width: W, height: H, mmPerPixel: mm } = view
  const [nx, ny, nz] = volume.dims
  const nxy = nx * ny
  const [sx, sy, sz] = volume.spacing
  const [ox, oy, oz] = volume.origin
  const dados = volume.data
  const N = CLASSE_DO_CORTE
  const { origin: o, lateral: l, beam: f } = frame

  const chaves = new Int32Array(W * H).fill(-1)
  const cortical = new Uint8Array(W * H)
  const contorno = new Uint8Array(W * H)

  // Quantos voxels (±) olhar para achar a borda do osso: ~1,2 mm.
  const passoX = CORTICAL_MM / sx, passoY = CORTICAL_MM / sy, passoZ = CORTICAL_MM / sz

  /** Fração de osso interpolada (trilinear) num ponto em unidades de voxel. */
  const fracaoOsso = (u: number, v: number, w: number): number => {
    const i = Math.floor(u), j = Math.floor(v), k = Math.floor(w)
    const tx = u - i, ty = v - j, tz = w - k
    let s = 0
    for (let c = 0; c < 8; c++) {
      const ii = i + (c & 1), jj = j + ((c >> 1) & 1), kk = k + ((c >> 2) & 1)
      if (ii < 0 || jj < 0 || kk < 0 || ii >= nx || jj >= ny || kk >= nz) continue
      if (N[dados[ii + nx * jj + nxy * kk]] !== TECIDO.osso) continue
      s += (c & 1 ? tx : 1 - tx) * ((c >> 1) & 1 ? ty : 1 - ty) * ((c >> 2) & 1 ? tz : 1 - tz)
    }
    return s
  }

  // Votação: até 8 chaves diferentes por ponto.
  const kChave = new Int32Array(8)
  const kPeso = new Float64Array(8)

  /** Votação trilinear entre os 8 voxels em volta: vence a estrutura com mais peso. */
  const votar = (u: number, v: number, w: number): number => {
    const i = Math.floor(u), j = Math.floor(v), k = Math.floor(w)
    const tx = u - i, ty = v - j, tz = w - k
    let n = 0
    for (let c = 0; c < 8; c++) {
      const ii = i + (c & 1), jj = j + ((c >> 1) & 1), kk = k + ((c >> 2) & 1)
      const peso = (c & 1 ? tx : 1 - tx) * ((c >> 1) & 1 ? ty : 1 - ty) * ((c >> 2) & 1 ? tz : 1 - tz)
      let chave = 0
      if (ii >= 0 && jj >= 0 && kk >= 0 && ii < nx && jj < ny && kk < nz) {
        const q = ii + nx * jj + nxy * kk
        chave = N[dados[q]] | (rotulos[q] << 8)
      }
      let m = 0
      while (m < n && kChave[m] !== chave) m++
      if (m === n) { kChave[n] = chave; kPeso[n] = 0; n++ }
      kPeso[m] += peso
    }
    let melhor = 0
    for (let m = 1; m < n; m++) if (kPeso[m] > kPeso[melhor]) melhor = m
    return kChave[melhor]
  }

  const cv = e.convexo
  for (let y = 0; y < H; y++) {
    const d = view.dTop + (y + 0.5) * mm
    if (cv ? d < cv.raioMm * (Math.cos(cv.meioAnguloRad) - 1) || d > profundidadeMm : d < 0 || d > profundidadeMm) continue
    for (let x = 0; x < W; x++) {
      const a = view.aLeft - (x + 0.5) * mm
      if (cv) {
        // No leque: entre a face (raio R em volta do centro de curvatura, R mm atrás da pele) e R + profundidade.
        const rr = Math.hypot(a, d + cv.raioMm)
        if (rr < cv.raioMm || rr > cv.raioMm + profundidadeMm || Math.abs(Math.atan2(a, d + cv.raioMm)) > cv.meioAnguloRad) continue
      } else if (a < -meiaLargura || a > meiaLargura) continue
      const p = y * W + x
      // planeToWorld, em linha.
      const wx = o[0] + l[0] * a + f[0] * d
      const wy = o[1] + l[1] * a + f[1] * d
      const wz = o[2] + l[2] * a + f[2] * d
      const u = (wx - ox) / sx, v = (wy - oy) / sy, w = (wz - oz) / sz
      const i = Math.floor(u), j = Math.floor(v), k = Math.floor(w)
      let chave: number
      if (i >= 0 && j >= 0 && k >= 0 && i + 1 < nx && j + 1 < ny && k + 1 < nz) {
        // Atalho: os 8 voxels em volta são da mesma estrutura (quase sempre, longe das bordas).
        const q = i + nx * j + nxy * k
        const c0 = N[dados[q]] | (rotulos[q] << 8)
        if (
          (N[dados[q + 1]] | (rotulos[q + 1] << 8)) === c0 && (N[dados[q + nx]] | (rotulos[q + nx] << 8)) === c0 &&
          (N[dados[q + nx + 1]] | (rotulos[q + nx + 1] << 8)) === c0 && (N[dados[q + nxy]] | (rotulos[q + nxy] << 8)) === c0 &&
          (N[dados[q + nxy + 1]] | (rotulos[q + nxy + 1] << 8)) === c0 && (N[dados[q + nxy + nx]] | (rotulos[q + nxy + nx] << 8)) === c0 &&
          (N[dados[q + nxy + nx + 1]] | (rotulos[q + nxy + nx + 1] << 8)) === c0
        ) chave = c0
        else chave = votar(u, v, w)
      } else chave = votar(u, v, w)
      chaves[p] = chave
      if ((chave & 0xff) === TECIDO.osso) {
        // Cortical: algum ponto a ±1,2 mm, nos três eixos, já está fora do osso.
        if (
          fracaoOsso(u + passoX, v, w) < 0.5 || fracaoOsso(u - passoX, v, w) < 0.5 ||
          fracaoOsso(u, v + passoY, w) < 0.5 || fracaoOsso(u, v - passoY, w) < 0.5 ||
          fracaoOsso(u, v, w + passoZ) < 0.5 || fracaoOsso(u, v, w - passoZ) < 0.5
        ) cortical[p] = 1
      }
    }
  }

  // Bordas sem degraus (Etapa F, 04/12/2026): perto de uma borda, cada pixel fica com a estrutura que mais aparece num
  // círculo de meio voxel em volta (12 pontos e o centro, que vale dobrado). Os degraus da grade viram curvas.
  alisarBordas(chaves, cortical, W, H, Math.max(2, Math.min(8, Math.round((0.9 * Math.min(sx, sy, sz)) / mm))))

  // Contorno: onde a estrutura muda entre vizinhos (menos entre a pele e o subcutâneo, que são a mesma camada).
  const PELE = TECIDO.pele, SUB = TECIDO.gorduraSubcutanea
  const mudou = (c1: number, c2: number) => {
    if (c2 < 0 || c1 === c2) return false
    const t1 = c1 & 0xff, t2 = c2 & 0xff
    return !((t1 === PELE && t2 === SUB) || (t1 === SUB && t2 === PELE))
  }
  // A força da linha vem de quantos dos 8 vizinhos são de outra estrutura: o traço sai suavizado, sem serrilhado.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = y * W + x
      const c = chaves[p]
      if (c < 0) continue
      // Atalho: quase todo pixel tem os 4 vizinhos diretos iguais e nenhum diagonal diferente.
      if (x > 0 && x + 1 < W && y > 0 && y + 1 < H && chaves[p - 1] === c && chaves[p + 1] === c && chaves[p - W] === c && chaves[p + W] === c &&
        chaves[p - W - 1] === c && chaves[p - W + 1] === c && chaves[p + W - 1] === c && chaves[p + W + 1] === c) continue
      let n = 0
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= H) continue
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx
          if ((dx || dy) && xx >= 0 && xx < W && mudou(c, chaves[yy * W + xx])) n += dx && dy ? 1 : 2
        }
      }
      if (n) contorno[p] = Math.min(4, n)
    }
  }

  // A borda de dentro de uma estrutura: algum pixel a `raio` dela (nos 4 lados ou nas diagonais) é de outra.
  const naBorda = (x: number, y: number, c: number, raio: number): boolean => {
    const r2 = Math.max(1, Math.round(raio * 0.7))
    const outra = (xx: number, yy: number) => {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) return false
      const k = chaves[yy * W + xx]
      return k >= 0 && k !== c
    }
    return outra(x - raio, y) || outra(x + raio, y) || outra(x, y - raio) || outra(x, y + raio) ||
      outra(x - r2, y - r2) || outra(x + r2, y - r2) || outra(x - r2, y + r2) || outra(x + r2, y + r2)
  }
  const raioBainha = Math.max(1, Math.round(BAINHA_MM / mm))
  const veias = paleta.veia

  const t = tabela()
  if (e.estilo === 'contorno') {
    pintarContorno(chaves, contorno, rgba, paleta.veia)
    return { chaves, cortical, contorno, ms: performance.now() - inicio }
  }

  // A posição do plano em cada eixo dele (as células são medidas nesses eixos).
  const el = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]]
  const oL = o[0] * l[0] + o[1] * l[1] + o[2] * l[2]
  const oF = o[0] * f[0] + o[1] * f[1] + o[2] * f[2]
  const oE = o[0] * el[0] + o[1] * el[1] + o[2] * el[2]
  const porTamanho = new Map<number, Sementes>()
  // As cores, com a textura de papel do atlas.
  const corBase = new Uint8Array(3)
  /** A célula do tecido: na borda, a cor vai para `borda` (mistura de 0 a 1), com a borda suavizada. */
  let celulaMm = 0, larguraBorda = 0
  const corBorda = new Uint8Array(3)
  for (let y = 0; y < H; y++) {
    const d = view.dTop + (y + 0.5) * mm
    for (let x = 0; x < W; x++) {
      const p = y * W + x
      const q = p * 4
      const c = chaves[p]
      if (c < 0) { rgba[q] = 0; rgba[q + 1] = 0; rgba[q + 2] = 0; rgba[q + 3] = 0; continue }
      const tecido = c & 0xff
      const rotulo = c >>> 8
      let grao = 0.05, veu = 0.05
      celulaMm = 0
      switch (tecido) {
        case TECIDO.fora: corBase.set(COR_CORTE.gel); grao = 0.12; veu = 0.1; break
        case TECIDO.musculo:
          corBase.set(paleta.musculo.subarray(rotulo * 3, rotulo * 3 + 3)); grao = 0.03; veu = 0.05
          // Os fascículos do músculo: polígonos com o perimísio claro entre eles.
          celulaMm = CELULA_MUSCULO_MM; larguraBorda = 0.07
          for (let k = 0; k < 3; k++) corBorda[k] = corBase[k] * 0.45 + 255 * 0.55
          break
        case TECIDO.tendao:
          corBase.set(COR_CORTE.tendao); grao = 0.02; veu = 0.02
          celulaMm = CELULA_TENDAO_MM; larguraBorda = 0.12
          for (let k = 0; k < 3; k++) corBorda[k] = corBase[k] * 0.78
          break
        case TECIDO.ligamento:
          corBase.set(COR_CORTE.ligamento); grao = 0.02; veu = 0.02
          celulaMm = CELULA_TENDAO_MM; larguraBorda = 0.1
          for (let k = 0; k < 3; k++) corBorda[k] = corBase[k] * 0.8
          break
        case TECIDO.osso:
          if (cortical[p]) { corBase.set(COR_CORTE.cortical); grao = 0.025; veu = 0.02 } else {
            // Trabéculas: as células cor de medula, separadas por traves claras e largas.
            corBase.set(COR_CORTE.medular); grao = 0.05; veu = 0.05
            celulaMm = CELULA_OSSO_MM; larguraBorda = 0.28
            corBorda.set(COR_CORTE.trabecula)
          }
          break
        case TECIDO.gorduraSubcutanea:
          corBase.set(COR_CORTE.gordura); grao = 0.02; veu = 0.04
          celulaMm = CELULA_GORDURA_MM; larguraBorda = 0.06
          for (let k = 0; k < 3; k++) corBorda[k] = corBase[k] * 0.86
          break
        case TECIDO.septo: corBase.set(COR_CORTE.septo); grao = 0.04; veu = 0.04; break
        case TECIDO.pele: corBase.set(COR_CORTE.pele); grao = 0.04; veu = 0.03; break
        case TECIDO.bursa: corBase.set(COR_CORTE.bolsa); grao = 0.03; veu = 0.03; break
        case TECIDO.cartilagem: corBase.set(COR_CORTE.cartilagem); grao = 0.03; veu = 0.02; break
        case TECIDO.labio: corBase.set(COR_CORTE.labio); grao = 0.035; veu = 0.03; break
        case TECIDO.sangue: {
          corBase.set(paleta.vaso.subarray(rotulo * 3, rotulo * 3 + 3))
          grao = 0.03; veu = 0.04
          // A parede: a faixa junto à borda puxa para um tom claro, mais grossa na artéria que na veia.
          const raio = Math.max(1, Math.round((veias[rotulo] ? PAREDE_VEIA_MM : PAREDE_ARTERIA_MM) / mm))
          if (naBorda(x, y, c, raio)) {
            for (let k = 0; k < 3; k++) corBase[k] = corBase[k] * 0.35 + COR_CORTE.parede[k] * 0.65
            grao = 0.025
          }
          break
        }
        case TECIDO.nervo: {
          grao = 0.03; veu = 0.03
          let epineuro = naBorda(x, y, c, raioBainha)
          if (!epineuro && e.nervos) {
            const a = view.aLeft - (x + 0.5) * mm
            epineuro = bordaDoFasciculo(e.nervos, rotulo, o[0] + l[0] * a + f[0] * d, o[1] + l[1] * a + f[1] * d, o[2] + l[2] * a + f[2] * d) < LIMIAR_EPINEURO_MM
          }
          corBase.set(epineuro ? COR_CORTE.epineuro : COR_CORTE.nervo)
          break
        }
        case TECIDO.tireoide: corBase.set(COR_CORTE.tireoide); grao = 0.04; veu = 0.04; break
        default: corBase.set(COR_DO_MOTOR[tecido] ?? COR_CORTE.outro)
      }
      // A textura fica presa ao corpo (mm do mundo), não à tela: não "ferve" quando o transdutor anda.
      const a = view.aLeft - (x + 0.5) * mm
      const wx = o[0] + l[0] * a + f[0] * d
      const wy = o[1] + l[1] * a + f[1] * d
      const wz = o[2] + l[2] * a + f[2] * d
      if (celulaMm) {
        // Nas coordenadas do próprio plano (presas ao corpo ao deslizar), com a célula alongada na elevação: o corte
        // pega sempre a parede da célula de frente, sem as faixas largas de quando passa de raspão por ela.
        let sm = porTamanho.get(celulaMm)
        if (!sm) { sm = sementes(t, (oE * ALONGAR_CELULA) / celulaMm); porTamanho.set(celulaMm, sm) }
        const b = bordaDaCelula(sm, (oL + a) / celulaMm, (oF + d) / celulaMm)
        // Suave: um pixel de transição em volta da borda (em unidades de célula).
        const meio = (mm / celulaMm) * 0.7
        const m = b <= larguraBorda - meio ? 1 : b >= larguraBorda + meio ? 0 : (larguraBorda + meio - b) / (2 * meio)
        if (m) for (let k = 0; k < 3; k++) corBase[k] = corBase[k] * (1 - m) + corBorda[k] * m
      }
      let fator = 1 + grao * ruido(t, wx * INV_GRAO, wy * INV_GRAO, wz * INV_GRAO) + veu * ruido(t, wx * INV_VEU + 17.3, wy * INV_VEU - 4.1, wz * INV_VEU + 9.7)
      if (contorno[p]) fator *= 1 - (1 - ESCURECER_CONTORNO) * (contorno[p] / 4)
      rgba[q] = corBase[0] * fator
      rgba[q + 1] = corBase[1] * fator
      rgba[q + 2] = corBase[2] * fator
      rgba[q + 3] = 255
    }
  }

  return { chaves, cortical, contorno, ms: performance.now() - inicio }
}

/**
 * O que pintar no corte (04/12/2026, pedido do Tales): cada grupo liga e desliga; o desligado fica transparente e
 * mostra o ultrassom por baixo (por exemplo, só nervos e vasos coloridos sobre a imagem).
 */
export const GRUPOS_DO_CORTE = [
  { id: 'nervos', nome: 'Nervos' },
  { id: 'vasos', nome: 'Vasos' },
  { id: 'tendoes', nome: 'Tendões e ligamentos' },
  { id: 'musculos', nome: 'Músculos' },
  { id: 'ossos', nome: 'Ossos' },
  { id: 'orgaos', nome: 'Órgãos' },
  { id: 'outros', nome: 'Pele e gordura' },
] as const
export type GrupoCorte = (typeof GRUPOS_DO_CORTE)[number]['id']
/** Todos os grupos ligados. */
export const PINTAR_TUDO = (1 << GRUPOS_DO_CORTE.length) - 1

const BIT = Object.fromEntries(GRUPOS_DO_CORTE.map((g, i) => [g.id, 1 << i])) as Record<GrupoCorte, number>

/** O bit do grupo de cada classe do corte (já passada por CLASSE_DO_CORTE). */
const GRUPO_DA_CLASSE = (() => {
  const g = new Uint8Array(256).fill(BIT.orgaos)
  const por = (bit: number, classes: number[]) => { for (const c of classes) g[c] = bit }
  por(BIT.nervos, [TECIDO.nervo, TECIDO.epineuro])
  por(BIT.vasos, [TECIDO.sangue, TECIDO.veia, TECIDO.parede, TISSUE.aorta, TISSUE.ivc, TISSUE.portalVein, TISSUE.liverVessel,
    TISSUE.aortaWall, TISSUE.portalWall, TISSUE.ivcWall, TISSUE.iliacArtery, TISSUE.iliacVein])
  por(BIT.tendoes, [TECIDO.tendao, TECIDO.ligamento, TECIDO.labio, TECIDO.tendaoAnisotropico, TECIDO.ligamentoAnisotropico])
  por(BIT.musculos, [TECIDO.miometrio, TECIDO.musculo, TISSUE.muscle, TECIDO.septo, TECIDO.septoMuscular])
  por(BIT.ossos, [TECIDO.osso, TECIDO.cortical, TECIDO.cranioFetal, TECIDO.cartilagem, TISSUE.cartilage])
  por(BIT.outros, [TISSUE.outside, TISSUE.fat, TISSUE.soft, TISSUE.deepFat, TISSUE.deepSoft, TISSUE.fluid, TECIDO.pele, TECIDO.bursa])
  return g
})()

/**
 * Os grupos que existem no volume (bits de GRUPOS_DO_CORTE): o botão de pintar um grupo só aparece se a região tem
 * aquilo (a obstetrícia não tem nervos nem tendões, por exemplo). Ignora sobras de menos de 50 voxels.
 */
export function gruposDoVolume(dados: Uint8Array): number {
  const conta = new Uint32Array(256)
  for (let i = 0; i < dados.length; i++) conta[dados[i]]++
  let bits = 0
  for (let c = 0; c < 256; c++) if (conta[c] >= 50) bits |= GRUPO_DA_CLASSE[CLASSE_DO_CORTE[c]]
  return bits & PINTAR_TUDO
}

/** Apaga do corte os grupos desligados. `pintar`: os bits de GRUPOS_DO_CORTE. */
export function filtrarCorte(info: InfoCorte, rgba: Uint8ClampedArray, pintar: number): void {
  if ((pintar & PINTAR_TUDO) === PINTAR_TUDO) return
  const { chaves } = info
  for (let p = 0; p < chaves.length; p++) {
    const c = chaves[p]
    if (c < 0) continue
    if (!(pintar & GRUPO_DA_CLASSE[c & 0xff])) rgba[p * 4 + 3] = 0
  }
}

/** Se a estrutura desta chave do corte está num grupo ligado (os nomes seguem o que está pintado). */
export function grupoPintado(chave: number, pintar: number): boolean {
  return !!(pintar & GRUPO_DA_CLASSE[chave & 0xff])
}

/** O índice em GRUPOS_DO_CORTE do grupo da estrutura desta chave (para a ordem dos nomes). */
export function grupoDaChave(chave: number): number {
  const b = GRUPO_DA_CLASSE[chave & 0xff]
  return 31 - Math.clz32(b)
}

/** A cor do traço de cada grupo no modo Contorno (mesma ordem de GRUPOS_DO_CORTE). */
const COR_DO_GRUPO: [number, number, number][] = [
  rgb('#ffd23f'), // nervos
  rgb('#ff5a4f'), // vasos (a veia sai azul abaixo)
  rgb('#f4eedc'), // tendões e ligamentos
  rgb('#f08b8b'), // músculos
  rgb('#ffffff'), // ossos
  rgb('#c9a7ff'), // órgãos
  rgb('#9fb3ad'), // pele e gordura
]
const COR_VEIA_CONTORNO = rgb('#6c9bff')

/** Modo Contorno: só o traço da borda de cada estrutura, colorido pelo grupo; o resto transparente. */
function pintarContorno(chaves: Int32Array, contorno: Uint8Array, rgba: Uint8ClampedArray, veias: Uint8Array): void {
  for (let p = 0; p < chaves.length; p++) {
    const q = p * 4
    const c = chaves[p]
    const forca = contorno[p]
    if (c < 0 || !forca) { rgba[q + 3] = 0; continue }
    const tecido = c & 0xff
    const grupo = 31 - Math.clz32(GRUPO_DA_CLASSE[tecido])
    // Entre camadas de gordura e partes moles o traço só polui: fica só a pele.
    if (grupo === 6 && tecido !== TECIDO.pele) { rgba[q + 3] = 0; continue }
    const cor = grupo === 1 && (tecido === TECIDO.veia || veias[c >>> 8]) ? COR_VEIA_CONTORNO : COR_DO_GRUPO[grupo]
    rgba[q] = cor[0]; rgba[q + 1] = cor[1]; rgba[q + 2] = cor[2]
    rgba[q + 3] = Math.min(255, 70 + forca * 50)
  }
}
