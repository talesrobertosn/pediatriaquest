import { closeMask, floodOutside, squaredDistance } from '../motor/morphology'
import type { Vec3 } from '../motor/math'
import type { ClassVolume } from '../motor/volume'
import { TECIDO } from './tecidos'
import { bordaDoFasciculo, campoDeEixos, campoDosNervos, LIMIAR_EPINEURO_MM, limiarDaTrama } from './fasciculos'

/**
 * Do atlas 3D ao volume de tecidos que o motor de ultrassom atravessa.
 *
 * As malhas do Atlas Ortopédico 3D (milímetros, x para a esquerda do paciente, y para trás, z para cima) viram
 * uma grade de voxels nas coordenadas do motor do Insonate (RAS: x para a direita, y para a frente, z para cima),
 * que é o mesmo corpo girado 180° em torno do eixo longo. Cada voxel guarda um tecido (classe acústica) e um
 * rótulo (qual estrutura do atlas está ali, para dizer o nome ao tocar na imagem).
 */

/** Como a estrutura entra na cena: define o tecido e quem fica por cima quando duas malhas se sobrepõem. */
export type Papel = 'musculo' | 'arteria' | 'veia' | 'nervo' | 'ligamento' | 'bursa' | 'labio' | 'osso' | 'tendao' | 'bainha' | 'orgao'

export interface MalhaCena {
  id: string
  papel: Papel
  /** Até quantos mm do úmero o músculo já é tendão (manguito, cabeça longa do bíceps, peitoral maior). */
  tendaoAteMm?: number
  /** Só vira tendão acima desta altura (mm abaixo do topo do úmero), para a cabeça longa do bíceps. */
  tendaoAteAbaixoDoTopoMm?: number
  /**
   * Órgão (abdome, pescoço): o tecido do motor do Insonate que enche a malha, a casca dele (parede da vesícula,
   * cápsula) e a ordem entre órgãos que se sobrepõem (o maior número fica por cima).
   */
  tecido?: number
  tecidoCasca?: number
  prioridade?: number
  /** Tubo aberto ao longo do corpo (a traqueia): a luz é cheia fatia a fatia com o tecido do órgão (ar). */
  tubo?: boolean
  /**
   * Bexiga (malha de duas superfícies, a de fora e a de dentro da parede): depois de encher, a parede é refeita como só
   * a camada de fora, com esta espessura; a superfície de dentro vira o conteúdo do órgão.
   */
  paredeMm?: number
  /** Posições em mm, coordenadas do atlas. */
  posicoes: Float32Array
  indices: Uint32Array | Uint16Array | null
}

export interface CaixaCena {
  /** Cantos da caixa em mm, coordenadas do atlas. */
  min: Vec3
  max: Vec3
  espacamentoMm: number
}

export interface CenaVoxel {
  volume: ClassVolume
  /** Por voxel: 0 nada, 1..n índice da estrutura em `ids` + 1, ou um dos ROTULO abaixo. */
  rotulos: Uint8Array
  ids: string[]
}

/** Rótulos de tecidos que não vêm de uma malha do atlas. */
export const ROTULO = { pele: 251, subcutaneo: 252, septo: 253 } as const

// A bainha do tendão (só a casca, fina) fica por baixo de tudo: onde o tendão passa, ele cobre; em volta, sobra o
// anel escuro do líquido da bainha. Os órgãos ficam entre a bainha e o músculo: os vasos e a parede passam por cima.
const PRIORIDADE: Record<Papel, number> = { bainha: 0, orgao: 0.5, musculo: 1, arteria: 2, veia: 2, nervo: 3, tendao: 3.5, ligamento: 4, bursa: 5, labio: 6, osso: 7 }
const TECIDO_DO_PAPEL: Record<Papel, number> = {
  musculo: TECIDO.musculo,
  arteria: TECIDO.sangue,
  veia: TECIDO.veia,
  nervo: TECIDO.nervo,
  ligamento: TECIDO.ligamento,
  bursa: TECIDO.bursa,
  labio: TECIDO.labio,
  osso: TECIDO.osso,
  tendao: TECIDO.tendao,
  bainha: TECIDO.bursa,
  orgao: TECIDO.musculo,
}
/** Papéis finos demais para a grade: além do interior, marcam os voxels que a superfície toca. */
const FINOS = new Set<Papel>(['bursa', 'labio', 'ligamento', 'nervo', 'bainha'])

/** Casca grossa o bastante para ter parede (vaso) ou epineuro por fora (nervo): o interior é pelo menos 30% dela. */
const INTERIOR_MINIMO = 0.3

/** Atlas → motor: o mesmo ponto, girado 180° em torno do eixo z. */
export function paraMotor(p: Vec3): Vec3 {
  return [-p[0], -p[1], p[2]]
}

/** Motor → atlas (a mesma rotação, que é a própria inversa). */
export const paraAtlas = paraMotor

export interface OpcoesCena {
  umero?: string
  glenoide?: string
  /** Espessura da pele e do tecido subcutâneo, mm. */
  peleMm?: number
  subcutaneoMm?: number
  /**
   * Uma bolsa desenhada na interface entre dois grupos de estruturas, em vez da malha dela. No ombro, a bolsa
   * subacromial-subdeltóidea do atlas fica colada no osso (o manguito do atlas não chega ao tubérculo); no corpo e no
   * ultrassom ela é a linha escura entre o deltoide e o manguito.
   */
  bolsa?: { id: string; omitir: string[]; de: string[]; para: string[] }
  /**
   * Tendão pela espessura (punho, tornozelo, joelho...): a parte de cada músculo mais fina que este raio, mm, é
   * tendão. As malhas do atlas trazem o tendão junto do ventre (o flexor superficial vai até os dedos); o que cabe
   * numa bola deste raio é ventre, o resto é tendão. Sem valor: só a regra do úmero (ombro).
   */
  tendaoRaioMm?: number
  /** O tecido que enche o vão que sobra entre as malhas (padrão: a gordura e fáscia clara entre os músculos). */
  tecidoDoVao?: number
  /** Até quantos mm cada músculo cresce para dentro dos vãos entre as malhas. */
  crescerMm?: number
  /** e-FAST com líquido (Etapa B): as coleções de líquido livre desenhadas depois das malhas. */
  liquidoLivre?: BolsaDeLiquido[]
  aoProgresso?: (fracao: number, etapa: string) => void
}

/**
 * Uma coleção de líquido livre (e-FAST, Etapa B, 04/12/2026): o que fica a menos de `raioMm` de cada grupo de
 * estruturas vira líquido, onde hoje há o vão entre as malhas (ou as estruturas de `em`: o pulmão da base, no
 * hemotórax). O espaço de Morison é o vão perto do fígado e do rim direito ao mesmo tempo.
 */
export interface BolsaDeLiquido {
  id: string
  tecido: number
  /** Grupos de ids do atlas: o líquido fica perto de todos eles. */
  perto: string[][]
  raioMm: number
  /** Um raio por grupo de `perto`, no lugar de `raioMm` (Etapa G5: o tendão inteiro, mas só perto do osso). */
  raiosMm?: number[]
  /** Além do vão, pode ocupar o lugar destas estruturas. */
  em?: string[]
  /** ...e de qualquer estrutura destes tecidos (a gordura que o derrame empurra, Etapa E). */
  emTecidos?: number[]
  /** Pinta com o rótulo desta estrutura em vez de um rótulo novo (o recesso distendido continua sendo o recesso). */
  comoRotulo?: string
  /** Só dentro deste recorte (mm do atlas). */
  recorte?: { x?: [number, number]; y?: [number, number]; z?: [number, number] }
  /**
   * Fecha o primeiro grupo com este raio (mm) antes de medir a distância, e o líquido fica só por fora dele: o
   * derrame pericárdico em volta do coração, não nos vãos entre as câmaras.
   */
  fecharMm?: number
}

export function voxelizarCena(malhas: MalhaCena[], caixa: CaixaCena, opcoes: OpcoesCena = {}): CenaVoxel {
  const s = caixa.espacamentoMm
  const a = paraMotor(caixa.min)
  const b = paraMotor(caixa.max)
  const origem: Vec3 = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])]
  const fim: Vec3 = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])]
  const dims: [number, number, number] = [0, 1, 2].map((e) => Math.floor((fim[e] - origem[e]) / s) + 1) as [number, number, number]
  const spacing: [number, number, number] = [s, s, s]
  const [nx, ny] = dims
  const total = dims[0] * dims[1] * dims[2]
  const classe = new Uint8Array(total)
  const rotulos = new Uint8Array(total)
  const ids: string[] = []
  const progresso = opcoes.aoProgresso ?? (() => {})
  if (malhas.length > 250) throw new Error('Estruturas demais para os rótulos de 8 bits.')

  // 1. Cada malha, da menos à mais importante (o osso por último, por cima de tudo).
  const prioridade = (m: MalhaCena) => PRIORIDADE[m.papel] + (m.prioridade ?? 0) * 0.01
  const ordem = malhas.map((m, i) => ({ m, i })).sort((p, q) => prioridade(p.m) - prioridade(q.m))
  const cascas = new Map<number, number>()
  const tubos = new Map<number, number>()
  const paredes = new Map<number, { tecido: number; casca: number; voxels: number }>()
  ordem.forEach(({ m }, n) => {
    ids.push(m.id)
    const rotulo = ids.length
    const tecido = m.papel === 'orgao' && m.tecido !== undefined ? m.tecido : TECIDO_DO_PAPEL[m.papel]
    if (m.tecidoCasca !== undefined) cascas.set(rotulo, m.tecidoCasca)
    if (m.tubo) tubos.set(rotulo, tecido)
    if (m.paredeMm && m.tecidoCasca !== undefined) paredes.set(rotulo, { tecido, casca: m.tecidoCasca, voxels: Math.max(1, Math.round(m.paredeMm / s)) })
    if (opcoes.bolsa?.omitir.includes(m.id)) return
    preencherMalha(m, origem, s, dims, FINOS.has(m.papel), (indice) => {
      classe[indice] = tecido
      rotulos[indice] = rotulo
    }, m.papel === 'bainha')
    progresso((n + 1) / ordem.length * 0.6, 'Montando as estruturas')
  })
  const indiceDe = (id?: string) => (id ? ids.indexOf(id) + 1 : 0)

  // 1b. Tendão pela espessura, antes dos vãos: o tendão não cresce para os lados (quem cresce é só o ventre), e o
  // vão em volta dele vira a gordura clara que o separa dos vizinhos.
  if (opcoes.tendaoRaioMm) tendaoPelaEspessura(classe, rotulos, dims, s, opcoes.tendaoRaioMm)
  progresso(0.62, 'Separando os tendões')

  // 2. O corpo: as estruturas, os vãos pequenos entre elas e os buracos de cada fatia.
  const estruturas = new Uint8Array(total)
  for (let i = 0; i < total; i++) estruturas[i] = classe[i] === TECIDO.fora ? 0 : 1
  const fechado = closeMask(estruturas, dims, spacing, 6)
  const aberto = new Uint8Array(total)
  for (let i = 0; i < total; i++) aberto[i] = fechado[i] || estruturas[i] ? 0 : 1
  const mundo = floodOutside(aberto, dims)
  const corpo = new Uint8Array(total)
  for (let i = 0; i < total; i++) corpo[i] = mundo[i] ? 0 : 1
  progresso(0.65, 'Fechando o corpo')

  // 3. Os vãos entre as malhas. As peças do atlas não se encostam como no corpo (o supraespinal, por exemplo,
  // termina antes do tubérculo maior), então cada músculo cresce até alguns mm para dentro do vão vizinho, como
  // água que se espalha. Onde duas frentes se encontram fica uma linha de fáscia; o que sobra vira septo.
  const vao = new Uint8Array(total)
  for (let i = 0; i < total; i++) vao[i] = corpo[i] && classe[i] === TECIDO.fora ? 1 : 0
  crescerMusculos(classe, rotulos, vao, dims, Math.round((opcoes.crescerMm ?? 8) / s))
  for (let i = 0; i < total; i++) {
    if (!vao[i]) continue
    if (classe[i] === TECIDO.fora) {
      classe[i] = opcoes.tecidoDoVao ?? TECIDO.septo
      rotulos[i] = ROTULO.septo
    }
  }
  progresso(0.7, 'Preenchendo os vãos')


  // 4. Tendões: a parte de cada músculo que chega perto do úmero.
  const umero = indiceDe(opcoes.umero)
  if (umero > 0) {
    const mascara = new Uint8Array(total)
    let topo = -Infinity
    for (let i = 0; i < total; i++) {
      if (rotulos[i] !== umero) continue
      mascara[i] = 1
      topo = Math.max(topo, Math.floor(i / (nx * ny)))
    }
    const zTopo = origem[2] + topo * s
    const ateUmero = squaredDistance(mascara, dims, spacing)
    const regras = new Map<number, MalhaCena>()
    for (const m of malhas) if (m.tendaoAteMm) regras.set(ids.indexOf(m.id) + 1, m)
    for (let i = 0; i < total; i++) {
      if (classe[i] !== TECIDO.musculo) continue
      const regra = regras.get(rotulos[i])
      if (!regra || ateUmero[i] > (regra.tendaoAteMm ?? 0) ** 2) continue
      if (regra.tendaoAteAbaixoDoTopoMm !== undefined) {
        const z = origem[2] + Math.floor(i / (nx * ny)) * s
        if (z < zTopo - regra.tendaoAteAbaixoDoTopoMm) continue
      }
      classe[i] = TECIDO.tendao
    }
    progresso(0.75, 'Separando os tendões')

    // 5. Cartilagem da cabeça do úmero: a casca do osso voltada para a glenoide e para cima.
    const glenoide = indiceDe(opcoes.glenoide)
    if (glenoide > 0) {
      const centroDe = (r: number, zMin = -Infinity): Vec3 => {
        let cx = 0, cy = 0, cz = 0, n = 0
        for (let i = 0; i < total; i++) {
          if (rotulos[i] !== r) continue
          const k = Math.floor(i / (nx * ny))
          const z = origem[2] + k * s
          if (z < zMin) continue
          const j = Math.floor(i / nx) % ny
          cx += origem[0] + (i % nx) * s; cy += origem[1] + j * s; cz += z; n++
        }
        return n ? [cx / n, cy / n, cz / n] : [0, 0, 0]
      }
      const cabeca = centroDe(umero, zTopo - 45)
      const g = centroDe(glenoide)
      const paraGlenoide = normalizar([g[0] - cabeca[0], g[1] - cabeca[1], 0])
      const direcao = normalizar([paraGlenoide[0] * 0.75, paraGlenoide[1] * 0.75, 0.66])
      const foraDoOsso = new Uint8Array(total)
      for (let i = 0; i < total; i++) foraDoOsso[i] = classe[i] === TECIDO.osso ? 0 : 1
      const ateFora = squaredDistance(foraDoOsso, dims, spacing)
      const espessura = Math.max(1.6, s * 1.5) ** 2
      for (let i = 0; i < total; i++) {
        if (rotulos[i] !== umero || ateFora[i] > espessura) continue
        const k = Math.floor(i / (nx * ny))
        const z = origem[2] + k * s
        if (z < zTopo - 45) continue
        const j = Math.floor(i / nx) % ny
        const v = normalizar([origem[0] + (i % nx) * s - cabeca[0], origem[1] + j * s - cabeca[1], z - cabeca[2]])
        if (v[0] * direcao[0] + v[1] * direcao[1] + v[2] * direcao[2] > 0.18) classe[i] = TECIDO.cartilagem
      }
    }
  }
  progresso(0.8, 'Separando os tendões')

  // 6. A bolsa na interface: o lado do manguito vira bolsa (escura) e o lado do deltoide, gordura peribursal
  // (brilhante), como a linha fina que se vê no exame.
  const bolsa = opcoes.bolsa
  const rotuloBolsa = indiceDe(bolsa?.id)
  if (bolsa && rotuloBolsa > 0) {
    const de = new Set(bolsa.de.map(indiceDe).filter((r) => r > 0))
    const para = new Set(bolsa.para.map(indiceDe).filter((r) => r > 0))
    const vizinhosDe = (i: number, aceitar: (j: number) => boolean) => {
      const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny))
      return (x > 0 && aceitar(i - 1)) || (x < nx - 1 && aceitar(i + 1)) || (y > 0 && aceitar(i - nx)) || (y < ny - 1 && aceitar(i + nx)) ||
        (z > 0 && aceitar(i - nx * ny)) || (z < dims[2] - 1 && aceitar(i + nx * ny))
    }
    const naBolsa = new Uint8Array(total)
    for (let i = 0; i < total; i++) {
      if (para.has(rotulos[i]) && classe[i] !== TECIDO.osso && vizinhosDe(i, (j) => de.has(rotulos[j]))) naBolsa[i] = 1
    }
    for (let i = 0; i < total; i++) {
      if (!naBolsa[i]) continue
      classe[i] = TECIDO.bursa
      rotulos[i] = rotuloBolsa
    }
    for (let i = 0; i < total; i++) {
      if (de.has(rotulos[i]) && vizinhosDe(i, (j) => naBolsa[j] === 1)) {
        classe[i] = TECIDO.septo
        rotulos[i] = ROTULO.septo
      }
    }
  }

  // 7. Fáscia onde duas frentes de vão se encontram: uma linha fina e brilhante entre estruturas diferentes.
  const [, , nz] = dims
  const passo = [1, nx, nx * ny]
  for (let i = 0; i < total; i++) {
    if (!vao[i] || (classe[i] !== TECIDO.musculo && classe[i] !== TECIDO.tendao)) continue
    const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny))
    const coord = [x, y, z]
    const limites = [nx, ny, nz]
    for (let e = 0; e < 3 && classe[i] !== TECIDO.septo; e++) {
      // Só no sentido positivo de cada eixo: a linha sai com um voxel de espessura, não dois.
      if (coord[e] + 1 >= limites[e]) continue
      const j = i + passo[e]
      const outro = classe[j]
      if (rotulos[j] !== rotulos[i] && (outro === TECIDO.musculo || outro === TECIDO.tendao)) {
        classe[i] = TECIDO.septo
        rotulos[i] = ROTULO.septo
      }
    }
  }
  // 7b. Membros com tendão pela espessura (punho, tornozelo): dois tendões encostados ganham entre eles a linha fina
  // e escura do peritendão, como no exame; sem ela, os flexores do túnel do carpo viram um bloco só.
  if (opcoes.tendaoRaioMm) {
    for (let i = 0; i < total; i++) {
      if (classe[i] !== TECIDO.tendao) continue
      const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny))
      const coord = [x, y, z]
      const limites = [nx, ny, nz]
      for (let e = 0; e < 3; e++) {
        if (coord[e] + 1 >= limites[e]) continue
        const j = i + passo[e]
        if (classe[j] === TECIDO.tendao && rotulos[j] !== rotulos[i]) { classe[i] = TECIDO.bursa; break }
      }
    }
  }
  progresso(0.86, 'Montando nervos e vasos')

  // 8. Nervos e vasos por dentro: a casca e o interior de cada um.
  vestirNervosEVasos(classe, rotulos, dims, s, origem)
  vestirMusculosEOsso(classe, rotulos, dims, s, origem)
  if (cascas.size) vestirOrgaos(classe, rotulos, dims, cascas)
  if (tubos.size) encherTubos(classe, rotulos, dims, tubos)
  if (paredes.size) refazerParedes(classe, rotulos, dims, paredes)
  progresso(0.9, 'Vestindo a pele')

  // 8b. Líquido livre (e-FAST): nos vãos perto das estruturas de cada coleção.
  if (opcoes.liquidoLivre?.length) {
    progresso(0.96, 'Pondo o líquido livre')
    for (const b of opcoes.liquidoLivre) {
      const raio2 = (g: number) => (b.raiosMm?.[g] ?? b.raioMm) ** 2
      const em = new Set((b.em ?? []).map(indiceDe).filter((r) => r > 0))
      const emTecidos = new Set(b.emTecidos ?? [])
      let perto: Uint8Array | null = null
      let dentro: Uint8Array | null = null
      for (const [g, grupo] of b.perto.entries()) {
        const ids = new Set(grupo.map(indiceDe).filter((r) => r > 0))
        if (!ids.size) { perto = null; break }
        let mascara: Uint8Array = new Uint8Array(total)
        for (let i = 0; i < total; i++) if (ids.has(rotulos[i])) mascara[i] = 1
        if (g === 0 && b.fecharMm) { mascara = closeMask(mascara, dims, spacing, b.fecharMm); dentro = mascara }
        const d = squaredDistance(mascara, dims, spacing)
        const r2 = raio2(g)
        if (!perto) { perto = new Uint8Array(total); for (let i = 0; i < total; i++) perto[i] = d[i] <= r2 ? 1 : 0 }
        else for (let i = 0; i < total; i++) if (d[i] > r2) perto[i] = 0
      }
      if (!perto) continue
      // O líquido pode levar o rótulo de uma estrutura que já existe (o derrame é o próprio recesso distendido).
      const existente = b.comoRotulo ? indiceDe(b.comoRotulo) : 0
      if (!existente) ids.push(b.id)
      const rotulo = existente || ids.length
      // O recorte vem em mm do atlas: no motor, x e y trocam de sinal.
      const faixa = (eixo: 0 | 1 | 2, v: number) => {
        const f = b.recorte?.[(['x', 'y', 'z'] as const)[eixo]]
        if (!f) return true
        const atlas = eixo < 2 ? -v : v
        return atlas >= f[0] && atlas <= f[1]
      }
      for (let z = 0, i = 0; z < dims[2]; z++) {
        const zOk = faixa(2, origem[2] + z * s)
        for (let y = 0; y < ny; y++) {
          const yOk = zOk && faixa(1, origem[1] + y * s)
          for (let x = 0; x < nx; x++, i++) {
            if (!yOk || !perto[i] || !corpo[i] || (dentro && dentro[i])) continue
            const r = rotulos[i]
            if (!(r === 0 || r === ROTULO.septo || em.has(r) || emTecidos.has(classe[i]))) continue
            if (!faixa(0, origem[0] + x * s)) continue
            classe[i] = b.tecido
            rotulos[i] = rotulo
          }
        }
      }
    }
  }

  // 9. Tecido subcutâneo e pele por fora do corpo.
  const subcutaneo = opcoes.subcutaneoMm ?? 5
  const pele = opcoes.peleMm ?? 1.6
  const ateCorpo = squaredDistance(corpo, dims, spacing)
  const limite = (subcutaneo + pele) ** 2
  const inicioPele = subcutaneo ** 2
  for (let i = 0; i < total; i++) {
    if (corpo[i] || ateCorpo[i] > limite) continue
    const naPele = ateCorpo[i] > inicioPele
    classe[i] = naPele ? TECIDO.pele : TECIDO.gorduraSubcutanea
    rotulos[i] = naPele ? ROTULO.pele : ROTULO.subcutaneo
  }
  progresso(1, 'Pronto')

  return { volume: { dims, spacing, origin: origem, data: classe }, rotulos, ids }
}

/**
 * Nervos: o epineuro é a casca do nervo (quando ele tem interior) e a trama entre os fascículos, ~25% do interior
 * (fasciculos.ts). Vasos: a casca vira parede, a linha brilhante em volta da luz anecoica, quando o vaso é grosso o
 * bastante para ainda sobrar luz; os finos ficam só com a luz.
 */
function vestirNervosEVasos(classe: Uint8Array, rotulos: Uint8Array, dims: readonly [number, number, number], s: number, origem: Vec3) {
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  const total = nxy * nz
  const ehTubo = (c: number) => c === TECIDO.nervo || c === TECIDO.sangue || c === TECIDO.veia
  // Casca: algum dos 6 vizinhos é de outra estrutura (a borda da caixa não conta).
  const casca = new Uint8Array(total)
  const nCasca = new Uint32Array(256)
  const nTodos = new Uint32Array(256)
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        if (!ehTubo(classe[i])) continue
        const r = rotulos[i]
        nTodos[r]++
        if (
          (x > 0 && rotulos[i - 1] !== r) || (x < nx - 1 && rotulos[i + 1] !== r) ||
          (y > 0 && rotulos[i - nx] !== r) || (y < ny - 1 && rotulos[i + nx] !== r) ||
          (z > 0 && rotulos[i - nxy] !== r) || (z < nz - 1 && rotulos[i + nxy] !== r)
        ) { casca[i] = 1; nCasca[r]++ }
      }
    }
  }
  const grosso = (r: number) => nTodos[r] > 0 && (nTodos[r] - nCasca[r]) / nTodos[r] >= INTERIOR_MINIMO
  const campo = campoDosNervos(dims, s, origem, (i) => classe[i] === TECIDO.nervo, rotulos)
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        const c = classe[i]
        if (!ehTubo(c)) continue
        const r = rotulos[i]
        if (c !== TECIDO.nervo) {
          if (casca[i] && grosso(r)) classe[i] = TECIDO.parede
          continue
        }
        if (casca[i] && grosso(r)) { classe[i] = TECIDO.epineuro; continue }
        const borda = bordaDoFasciculo(campo, r, origem[0] + x * s, origem[1] + y * s, origem[2] + z * s)
        if (borda < LIMIAR_EPINEURO_MM) classe[i] = TECIDO.epineuro
      }
    }
  }
}

/**
 * O tendão dentro de cada malha de músculo: abertura morfológica com uma bola de `raioMm`. O que sobra da abertura
 * (o que cabe numa bola desse raio, e o que ela varre) é ventre; o resto do músculo, mais fino, é tendão.
 */
function tendaoPelaEspessura(classe: Uint8Array, rotulos: Uint8Array, dims: readonly [number, number, number], s: number, raioMm: number) {
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  const total = nxy * nz
  const spacing: [number, number, number] = [s, s, s]
  // A borda de cada músculo: fora dele ou ao lado de outro rótulo (dois músculos encostados não somam espessura).
  const borda = new Uint8Array(total)
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        if (classe[i] !== TECIDO.musculo) { borda[i] = 1; continue }
        const r = rotulos[i]
        if (
          (x > 0 && rotulos[i - 1] !== r) || (x < nx - 1 && rotulos[i + 1] !== r) ||
          (y > 0 && rotulos[i - nx] !== r) || (y < ny - 1 && rotulos[i + nx] !== r) ||
          (z > 0 && rotulos[i - nxy] !== r) || (z < nz - 1 && rotulos[i + nxy] !== r)
        ) borda[i] = 1
      }
    }
  }
  const ateBorda = squaredDistance(borda, dims, spacing)
  const nucleo = new Uint8Array(total)
  const r2 = raioMm * raioMm
  let algum = false
  for (let i = 0; i < total; i++) if (classe[i] === TECIDO.musculo && ateBorda[i] >= r2) { nucleo[i] = 1; algum = true }
  if (!algum) return
  const ateNucleo = squaredDistance(nucleo, dims, spacing)
  const alcance = (raioMm + s) ** 2
  for (let i = 0; i < total; i++) if (classe[i] === TECIDO.musculo && ateNucleo[i] > alcance) classe[i] = TECIDO.tendao
}

/** A casca de cada órgão que tem uma (vesícula, bexiga, aorta): os voxels dele ao lado de outro rótulo. */
function vestirOrgaos(classe: Uint8Array, rotulos: Uint8Array, dims: readonly [number, number, number], cascas: Map<number, number>) {
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  const marcar: number[] = []
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        const r = rotulos[i]
        if (!cascas.has(r)) continue
        if (
          (x > 0 && rotulos[i - 1] !== r) || (x < nx - 1 && rotulos[i + 1] !== r) ||
          (y > 0 && rotulos[i - nx] !== r) || (y < ny - 1 && rotulos[i + nx] !== r) ||
          (z > 0 && rotulos[i - nxy] !== r) || (z < nz - 1 && rotulos[i + nxy] !== r)
        ) marcar.push(i)
      }
    }
  }
  for (const i of marcar) classe[i] = cascas.get(rotulos[i])!
}

/**
 * A luz dos tubos abertos (a traqueia do atlas é a parede em C, aberta atrás e sem tampas, e o preenchimento por raios
 * não a enche): em cada fatia axial, o que fica dentro do fecho convexo da parede e não é parede vira o tecido do tubo
 * (ar). A secção da traqueia é quase convexa, então o fecho é a luz.
 */
function encherTubos(classe: Uint8Array, rotulos: Uint8Array, dims: readonly [number, number, number], tubos: Map<number, number>) {
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  for (const [r, tecido] of tubos) {
    for (let z = 0; z < nz; z++) {
      const pontos: [number, number][] = []
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (rotulos[x + nx * y + nxy * z] === r) pontos.push([x, y])
      if (pontos.length < 8) continue
      const casco = fechoConvexo(pontos)
      if (casco.length < 3) continue
      let x0 = nx, x1 = 0, y0 = ny, y1 = 0
      for (const [x, y] of casco) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = x + nx * y + nxy * z
          if (rotulos[i] === r || !dentroDoCasco(casco, x, y)) continue
          classe[i] = tecido
          rotulos[i] = r
        }
      }
    }
  }
}

/**
 * A parede como só a camada de fora: o voxel do órgão a até `voxels` de um vizinho de outro rótulo é parede; o resto
 * é o conteúdo. Desfaz a superfície de dentro da malha, que no plano fino é uma linha só, mas com a espessura do feixe
 * vira um anel cinza dentro da urina.
 */
function refazerParedes(classe: Uint8Array, rotulos: Uint8Array, dims: readonly [number, number, number], paredes: Map<number, { tecido: number; casca: number; voxels: number }>) {
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  for (const [r, { tecido, casca, voxels }] of paredes) {
    // Distância (em passos de 6 vizinhos) até fora do órgão, por ondas a partir da borda.
    const dist = new Map<number, number>()
    let onda: number[] = []
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = x + nx * y + nxy * z
      if (rotulos[i] !== r) continue
      if (rotulos[i - 1] !== r || rotulos[i + 1] !== r || rotulos[i - nx] !== r || rotulos[i + nx] !== r || rotulos[i - nxy] !== r || rotulos[i + nxy] !== r) {
        dist.set(i, 1); onda.push(i)
      }
    }
    for (let d = 2; d <= voxels && onda.length; d++) {
      const proxima: number[] = []
      for (const i of onda) for (const v of [i - 1, i + 1, i - nx, i + nx, i - nxy, i + nxy]) {
        if (rotulos[v] === r && !dist.has(v)) { dist.set(v, d); proxima.push(v) }
      }
      onda = proxima
    }
    for (let i = 0; i < classe.length; i++) if (rotulos[i] === r) classe[i] = dist.has(i) ? casca : tecido
  }
}

/** Fecho convexo 2D (cadeia monótona), no sentido anti-horário. */
function fechoConvexo(p: [number, number][]): [number, number][] {
  const q = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const giro = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const baixo: [number, number][] = []
  for (const v of q) { while (baixo.length >= 2 && giro(baixo[baixo.length - 2], baixo[baixo.length - 1], v) <= 0) baixo.pop(); baixo.push(v) }
  const alto: [number, number][] = []
  for (let k = q.length - 1; k >= 0; k--) { const v = q[k]; while (alto.length >= 2 && giro(alto[alto.length - 2], alto[alto.length - 1], v) <= 0) alto.pop(); alto.push(v) }
  return baixo.slice(0, -1).concat(alto.slice(0, -1))
}

function dentroDoCasco(c: [number, number][], x: number, y: number): boolean {
  for (let k = 0; k < c.length; k++) {
    const a = c[k], b = c[(k + 1) % c.length]
    if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false
  }
  return true
}

/** Distância média entre os septos do perimísio, mm, e a fração do músculo que é septo (desenho, sem fonte). */
export const SEPTO_MUSCULAR_MM = 6
export const FRACAO_SEPTO_MUSCULAR = 0.08

/**
 * Músculo: os septos do perimísio, folhas claras ao longo do eixo de cada músculo (no eixo longo, as estrias
 * paralelas às fibras; no curto, os pontos e traços do "céu estrelado"). Osso: a casca vira cortical, a linha
 * branca contínua que o ultrassom mostra antes da sombra.
 */
function vestirMusculosEOsso(classe: Uint8Array, rotulos: Uint8Array, dims: readonly [number, number, number], s: number, origem: Vec3) {
  const [nx, ny, nz] = dims
  const nxy = nx * ny
  const campo = campoDeEixos(dims, s, origem, (i) => classe[i] === TECIDO.musculo, rotulos)
  const limiar = limiarDaTrama(FRACAO_SEPTO_MUSCULAR, SEPTO_MUSCULAR_MM)
  const cortical: number[] = []
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        const c = classe[i]
        if (c === TECIDO.musculo) {
          const borda = bordaDoFasciculo(campo, rotulos[i], origem[0] + x * s, origem[1] + y * s, origem[2] + z * s, SEPTO_MUSCULAR_MM)
          if (borda < limiar) classe[i] = TECIDO.septoMuscular
        } else if (c === TECIDO.osso) {
          if (
            (x > 0 && classe[i - 1] !== TECIDO.osso) || (x < nx - 1 && classe[i + 1] !== TECIDO.osso) ||
            (y > 0 && classe[i - nx] !== TECIDO.osso) || (y < ny - 1 && classe[i + nx] !== TECIDO.osso) ||
            (z > 0 && classe[i - nxy] !== TECIDO.osso) || (z < nz - 1 && classe[i + nxy] !== TECIDO.osso)
          ) cortical.push(i)
        }
      }
    }
  }
  for (const i of cortical) classe[i] = TECIDO.cortical
}

/**
 * Faz cada músculo crescer, em frentes de um voxel, para dentro dos vãos (vao = 1), até `passos` voxels. O voxel
 * do vão fica com a classe e o rótulo do primeiro músculo que chega nele.
 */
function crescerMusculos(classe: Uint8Array, rotulos: Uint8Array, vao: Uint8Array, dims: readonly [number, number, number], passos: number) {
  const [nx, ny, nz] = dims
  const total = nx * ny * nz
  let frente: Int32Array<ArrayBuffer> = new Int32Array(1024)
  let tamanho = 0
  const empurrar = (lista: Int32Array<ArrayBuffer>, n: number, i: number): Int32Array<ArrayBuffer> => {
    if (n === lista.length) {
      const maior = new Int32Array(lista.length * 2)
      maior.set(lista)
      lista = maior
    }
    lista[n] = i
    return lista
  }
  for (let i = 0; i < total; i++) if (classe[i] === TECIDO.musculo && !vao[i]) frente = empurrar(frente, tamanho++, i)
  for (let p = 0; p < passos && tamanho > 0; p++) {
    let proxima = new Int32Array(Math.max(1024, tamanho))
    let n = 0
    for (let q = 0; q < tamanho; q++) {
      const i = frente[q]
      const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny))
      const vizinhos = [x > 0 ? i - 1 : -1, x < nx - 1 ? i + 1 : -1, y > 0 ? i - nx : -1, y < ny - 1 ? i + nx : -1, z > 0 ? i - nx * ny : -1, z < nz - 1 ? i + nx * ny : -1]
      for (const j of vizinhos) {
        if (j < 0 || !vao[j] || classe[j] !== TECIDO.fora) continue
        classe[j] = classe[i]
        rotulos[j] = rotulos[i]
        proxima = empurrar(proxima, n++, j)
      }
    }
    frente = proxima
    tamanho = n
  }
}

function normalizar(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}

/**
 * Pinta o interior de uma malha fechada: em cada um dos três eixos, conta as vezes que uma reta pelo centro dos
 * voxels cruza a superfície (dentro = número ímpar de cruzamentos antes). O voxel está dentro quando pelo menos
 * dois dos três eixos concordam, o que perdoa um furo pequeno na malha. Malhas finas também marcam a superfície.
 */
function preencherMalha(
  m: MalhaCena,
  origem: Vec3,
  s: number,
  dims: readonly [number, number, number],
  fina: boolean,
  pintar: (indice: number) => void,
  soSuperficie = false,
) {
  const pos = m.posicoes
  const nVert = pos.length / 3
  // Vértices em unidades de voxel, já nas coordenadas do motor.
  const v = new Float64Array(nVert * 3)
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < nVert; i++) {
    const p = [-pos[i * 3], -pos[i * 3 + 1], pos[i * 3 + 2]]
    for (let e = 0; e < 3; e++) {
      const u = (p[e] - origem[e]) / s
      v[i * 3 + e] = u
      if (u < lo[e]) lo[e] = u
      if (u > hi[e]) hi[e] = u
    }
  }
  const i0 = [0, 1, 2].map((e) => Math.max(0, Math.ceil(lo[e])))
  const i1 = [0, 1, 2].map((e) => Math.min(dims[e] - 1, Math.floor(hi[e])))
  if (i0.some((x, e) => x > i1[e])) return
  const n = [0, 1, 2].map((e) => i1[e] - i0[e] + 1)
  const votos = new Uint8Array(n[0] * n[1] * n[2])
  const idx = m.indices
  const nTri = idx ? idx.length / 3 : nVert / 3
  const vert = (t: number, c: number) => (idx ? idx[t * 3 + c] : t * 3 + c)
  const local = (x: number, y: number, z: number) => x - i0[0] + n[0] * (y - i0[1] + n[1] * (z - i0[2]))

  for (let eixo = 0; eixo < (soSuperficie ? 0 : 3); eixo++) {
    const eu = (eixo + 1) % 3
    const ev = (eixo + 2) % 3
    const nu = n[eu]
    const nv = n[ev]
    const linhas: (number[] | undefined)[] = new Array(nu * nv)
    for (let t = 0; t < nTri; t++) {
      const A = vert(t, 0) * 3, B = vert(t, 1) * 3, C = vert(t, 2) * 3
      const au = v[A + eu], av = v[A + ev], bu = v[B + eu], bv = v[B + ev], cu = v[C + eu], cv = v[C + ev]
      const area = (bu - au) * (cv - av) - (cu - au) * (bv - av)
      if (Math.abs(area) < 1e-12) continue
      const u0 = Math.max(i0[eu], Math.ceil(Math.min(au, bu, cu)))
      const u1 = Math.min(i1[eu], Math.floor(Math.max(au, bu, cu)))
      const w0 = Math.max(i0[ev], Math.ceil(Math.min(av, bv, cv)))
      const w1 = Math.min(i1[ev], Math.floor(Math.max(av, bv, cv)))
      for (let U = u0; U <= u1; U++) {
        // Desvio minúsculo: a reta nunca passa exatamente por um vértice ou aresta.
        const pu = U + 1.37e-4
        for (let W = w0; W <= w1; W++) {
          const pw = W + 2.91e-4
          const l1 = ((bu - pu) * (cv - pw) - (cu - pu) * (bv - pw)) / area
          const l2 = ((cu - pu) * (av - pw) - (au - pu) * (cv - pw)) / area
          const l3 = 1 - l1 - l2
          if (l1 < 0 || l2 < 0 || l3 < 0) continue
          const prof = l1 * v[A + eixo] + l2 * v[B + eixo] + l3 * v[C + eixo]
          const k = U - i0[eu] + nu * (W - i0[ev])
          ;(linhas[k] ??= []).push(prof)
        }
      }
    }
    const coord = [0, 0, 0]
    for (let k = 0; k < linhas.length; k++) {
      const l = linhas[k]
      if (!l || l.length < 2) continue
      l.sort((p, q) => p - q)
      coord[eu] = i0[eu] + (k % nu)
      coord[ev] = i0[ev] + Math.floor(k / nu)
      for (let p = 0; p + 1 < l.length; p += 2) {
        const de = Math.max(i0[eixo], Math.ceil(l[p]))
        const ate = Math.min(i1[eixo], Math.floor(l[p + 1]))
        for (let x = de; x <= ate; x++) {
          coord[eixo] = x
          votos[local(coord[0], coord[1], coord[2])]++
        }
      }
    }
  }

  if (fina) {
    // A superfície, amostrada a cada meio voxel.
    for (let t = 0; t < nTri; t++) {
      const A = vert(t, 0) * 3, B = vert(t, 1) * 3, C = vert(t, 2) * 3
      let maior = 0
      for (const [p, q] of [[A, B], [B, C], [C, A]]) maior = Math.max(maior, Math.hypot(v[p] - v[q], v[p + 1] - v[q + 1], v[p + 2] - v[q + 2]))
      const passos = Math.max(1, Math.ceil(maior * 2))
      for (let a = 0; a <= passos; a++) {
        for (let b = 0; a + b <= passos; b++) {
          const wa = a / passos, wb = b / passos, wc = 1 - wa - wb
          const x = Math.round(wa * v[A] + wb * v[B] + wc * v[C])
          const y = Math.round(wa * v[A + 1] + wb * v[B + 1] + wc * v[C + 1])
          const z = Math.round(wa * v[A + 2] + wb * v[B + 2] + wc * v[C + 2])
          if (x < i0[0] || y < i0[1] || z < i0[2] || x > i1[0] || y > i1[1] || z > i1[2]) continue
          votos[local(x, y, z)] = 3
        }
      }
    }
  }

  const [nxg, nyg] = dims
  for (let z = 0; z < n[2]; z++) {
    for (let y = 0; y < n[1]; y++) {
      for (let x = 0; x < n[0]; x++) {
        if (votos[x + n[0] * (y + n[1] * z)] < 2) continue
        pintar(x + i0[0] + nxg * (y + i0[1] + nyg * (z + i0[2])))
      }
    }
  }
}
