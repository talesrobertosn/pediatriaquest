/**
 * Núcleo puro para modelos 3D de implante importados pelo usuário (STL binário/ASCII, OBJ; GLB/GLTF
 * entram pelo three.js na interface e chegam aqui como lista de triângulos). Tudo roda no navegador.
 *
 * Convenções:
 *  - Malha = Float32Array com 9 números por triângulo (x1,y1,z1,x2,y2,z2,x3,y3,z3), na unidade do arquivo.
 *  - A unidade nunca é adivinhada em silêncio: `lerMalha` devolve a unidade ASSUMIDA e a interface deixa trocar.
 *  - Volume pela fórmula do tetraedro com sinal (origem como apoio); só é confiável se a malha for estanque.
 *  - Projeções ortográficas: eixos escolhidos pela caixa delimitadora (maior = comprimento, médio = largura,
 *    menor = espessura), sem girar a peça para eixos principais. AP = largura × comprimento; lateral = espessura × comprimento.
 */

export const LIMITE_BYTES = 60 * 1024 * 1024
export const AVISO_TRIANGULOS = 400_000
export const LIMITE_TRIANGULOS = 2_000_000

export type Unidade = 'mm' | 'cm' | 'in' | 'm'
export const FATOR_MM: Record<Unidade, number> = { mm: 1, cm: 10, in: 25.4, m: 1000 }
export const ROTULO_UNIDADE: Record<Unidade, string> = { mm: 'milímetro (mm)', cm: 'centímetro (cm)', in: 'polegada (in)', m: 'metro (m)' }

export class ErroMalha extends Error {
  constructor(msg: string) { super(msg); this.name = 'ErroMalha' }
}

export interface MalhaLida {
  /** Triângulos na unidade do arquivo. */
  tri: Float32Array
  formato: 'stl-binario' | 'stl-ascii' | 'obj' | 'gltf' | 'referencia'
  /** Unidade que o programa assumiu; a pessoa confere e pode trocar. */
  unidadeAssumida: Unidade
  avisos: string[]
}

// ------------------------------------------------------------------ leitura

function checarTamanho(bytes: number): void {
  if (bytes === 0) throw new ErroMalha('Arquivo vazio.')
  if (bytes > LIMITE_BYTES) throw new ErroMalha(`Arquivo grande demais (${(bytes / 1048576).toFixed(1)} MB). O limite é ${LIMITE_BYTES / 1048576} MB; simplifique a malha (decimação) no programa de origem.`)
}

function checarTriangulos(n: number): void {
  if (n === 0) throw new ErroMalha('Nenhum triângulo encontrado no arquivo.')
  if (n > LIMITE_TRIANGULOS) throw new ErroMalha(`Malha com ${n.toLocaleString('pt-BR')} triângulos; o limite é ${LIMITE_TRIANGULOS.toLocaleString('pt-BR')}. Simplifique a malha no programa de origem.`)
}

function verificarNumeros(tri: Float32Array): void {
  for (let i = 0; i < tri.length; i++) if (!Number.isFinite(tri[i])) throw new ErroMalha('Arquivo malformado: há coordenadas que não são números (NaN ou infinito).')
}

/** STL binário: 80 bytes de cabeçalho, uint32 n, depois n × 50 bytes. Exige tamanho exato (tolera bytes sobrando só até 1 registro). */
export function lerStlBinario(dados: ArrayBuffer): Float32Array {
  if (dados.byteLength < 84) throw new ErroMalha('STL binário truncado: menos de 84 bytes (cabeçalho incompleto).')
  const dv = new DataView(dados)
  const n = dv.getUint32(80, true)
  const esperado = 84 + 50 * n
  if (dados.byteLength < esperado) throw new ErroMalha(`STL binário truncado: o cabeçalho declara ${n.toLocaleString('pt-BR')} triângulos (${esperado} bytes), mas o arquivo tem só ${dados.byteLength} bytes.`)
  checarTriangulos(n)
  const tri = new Float32Array(n * 9)
  for (let t = 0; t < n; t++) {
    const base = 84 + 50 * t + 12 // pula a normal
    for (let k = 0; k < 9; k++) tri[t * 9 + k] = dv.getFloat32(base + 4 * k, true)
  }
  verificarNumeros(tri)
  return tri
}

const NUM = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?'
const RE_VERTICE = new RegExp(`^\\s*vertex\\s+(${NUM})\\s+(${NUM})\\s+(${NUM})\\s*$`, 'i')

export function lerStlAscii(texto: string): Float32Array {
  const out: number[] = []
  let facetas = 0, fechadas = 0
  for (const l of texto.split(/\r?\n/)) {
    const s = l.trim()
    if (!s) continue
    const baixo = s.slice(0, 8).toLowerCase()
    if (baixo.startsWith('facet')) { facetas++; continue }
    if (baixo.startsWith('endfacet')) { fechadas++; continue }
    if (baixo.startsWith('vertex')) {
      const m = RE_VERTICE.exec(s)
      if (!m) throw new ErroMalha(`STL ASCII malformado: linha de vértice inválida (“${s.slice(0, 60)}”).`)
      out.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]))
    }
  }
  if (out.length % 9 !== 0) throw new ErroMalha('STL ASCII truncado: o número de vértices não é múltiplo de 3 por triângulo.')
  if (facetas !== fechadas) throw new ErroMalha('STL ASCII truncado: faltou fechar alguma faceta (endfacet).')
  checarTriangulos(out.length / 9)
  const tri = Float32Array.from(out)
  verificarNumeros(tri)
  return tri
}

/** Texto de STL ASCII de verdade? (começa com "solid" e tem "facet"/"vertex"). */
function pareceStlAscii(dados: ArrayBuffer): boolean {
  const amostra = new TextDecoder('utf-8').decode(new Uint8Array(dados, 0, Math.min(dados.byteLength, 4096))).trimStart().toLowerCase()
  return amostra.startsWith('solid') && /facet|vertex|endsolid/.test(amostra)
}

export function lerStl(dados: ArrayBuffer): { tri: Float32Array; formato: 'stl-binario' | 'stl-ascii' } {
  if (dados.byteLength >= 84) {
    const n = new DataView(dados).getUint32(80, true)
    // Tamanho bate exatamente com o registro binário: é binário (mesmo que o cabeçalho diga "solid").
    if (84 + 50 * n === dados.byteLength) return { tri: lerStlBinario(dados), formato: 'stl-binario' }
  }
  if (pareceStlAscii(dados)) return { tri: lerStlAscii(new TextDecoder('utf-8').decode(dados)), formato: 'stl-ascii' }
  return { tri: lerStlBinario(dados), formato: 'stl-binario' } // dá a mensagem de truncado/malformado
}

/** OBJ: v, f (índices 1-based ou negativos; formatos v, v/vt, v/vt/vn, v//vn; polígonos em leque). */
export function lerObj(texto: string): Float32Array {
  const v: number[] = []
  const out: number[] = []
  let nl = 0
  for (const bruta of texto.split(/\r?\n/)) {
    nl++
    const l = bruta.trim()
    if (!l || l[0] === '#') continue
    if (l.startsWith('v ') || l.startsWith('v\t')) {
      const p = l.split(/\s+/).slice(1, 4).map(Number)
      if (p.length < 3 || p.some((x) => !Number.isFinite(x))) throw new ErroMalha(`OBJ malformado na linha ${nl}: vértice inválido.`)
      v.push(p[0], p[1], p[2])
    } else if (l.startsWith('f ') || l.startsWith('f\t')) {
      const ids = l.split(/\s+/).slice(1).map((tok) => {
        const i = parseInt(tok.split('/')[0], 10)
        if (!Number.isFinite(i) || i === 0) throw new ErroMalha(`OBJ malformado na linha ${nl}: índice de face inválido (“${tok}”).`)
        const nv = v.length / 3
        const idx = i > 0 ? i - 1 : nv + i
        if (idx < 0 || idx >= nv) throw new ErroMalha(`OBJ malformado na linha ${nl}: a face usa o vértice ${i}, que não existe.`)
        return idx
      })
      if (ids.length < 3) throw new ErroMalha(`OBJ malformado na linha ${nl}: face com menos de 3 vértices.`)
      for (let k = 1; k < ids.length - 1; k++) for (const id of [ids[0], ids[k], ids[k + 1]]) out.push(v[3 * id], v[3 * id + 1], v[3 * id + 2])
      checarTriangulos(out.length / 9)
    }
  }
  if (!out.length) throw new ErroMalha('OBJ sem faces: não encontrei nenhuma linha “f”. O arquivo pode ser só pontos ou linhas.')
  return Float32Array.from(out)
}

/** Lê STL ou OBJ pelo nome/conteúdo. (GLB/GLTF são lidos na interface com o three.js e entram por `malhaDeGltf`.) */
export function lerMalha(nome: string, dados: ArrayBuffer): MalhaLida {
  checarTamanho(dados.byteLength)
  const ext = nome.toLowerCase().split('.').pop() ?? ''
  const avisos: string[] = []
  let tri: Float32Array, formato: MalhaLida['formato']
  if (ext === 'stl') ({ tri, formato } = lerStl(dados))
  else if (ext === 'obj') { tri = lerObj(new TextDecoder('utf-8').decode(dados)); formato = 'obj' }
  else throw new ErroMalha(`Extensão “.${ext}” não suportada aqui. Use STL, OBJ, GLB ou GLTF.`)
  if (tri.length / 9 > AVISO_TRIANGULOS) avisos.push(`Malha pesada (${(tri.length / 9).toLocaleString('pt-BR')} triângulos): a visualização e as projeções podem demorar. Considere simplificar a malha.`)
  return { tri, formato, unidadeAssumida: 'mm', avisos }
}

/** Triângulos de glTF já extraídos (em metros, pela especificação). */
export function malhaDeGltf(tri: Float32Array): MalhaLida {
  checarTriangulos(tri.length / 9)
  verificarNumeros(tri)
  const avisos = ['glTF/GLB usa metros pela especificação, mas muitos exportadores gravam milímetros: confira as dimensões e troque a unidade se precisar.']
  if (tri.length / 9 > AVISO_TRIANGULOS) avisos.push(`Malha pesada (${(tri.length / 9).toLocaleString('pt-BR')} triângulos).`)
  return { tri, formato: 'gltf', unidadeAssumida: 'm', avisos }
}

// ------------------------------------------------------------------ medidas

export type Eixo = 'x' | 'y' | 'z'
export interface Caixa { min: [number, number, number]; max: [number, number, number]; tamanho: [number, number, number] }

export interface MedidasMalha {
  triangulos: number
  caixaMm: Caixa
  /** Eixos do arquivo atribuídos por ordem de extensão. */
  comprimentoMm: number; larguraMm: number; espessuraMm: number
  eixos: { comprimento: Eixo; largura: Eixo; espessura: Eixo }
  areaMm2: number
  /** Volume absoluto em mm³ (só confiável se `estanque`). */
  volumeMm3: number
  volumeComSinalMm3: number
  /** Normais para dentro (volume com sinal negativo). */
  orientacaoInvertida: boolean
  estanque: boolean
  arestasAbertas: number
  arestasNaoVariedade: number
  /** Triângulos de área zero. */
  degenerados: number
  avisos: string[]
}

const EIXOS: Eixo[] = ['x', 'y', 'z']

export function aplicarUnidade(tri: Float32Array, unidade: Unidade): Float32Array {
  const f = FATOR_MM[unidade]
  if (f === 1) return tri
  const out = new Float32Array(tri.length)
  for (let i = 0; i < tri.length; i++) out[i] = tri[i] * f
  return out
}

export function caixaDe(tri: Float32Array): Caixa {
  const mn: [number, number, number] = [Infinity, Infinity, Infinity], mx: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) { const x = tri[i + k]; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x }
  return { min: mn, max: mx, tamanho: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] }
}

/** Estanque = toda aresta (vértices soldados por posição) pertence a exatamente 2 triângulos. */
function topologia(tri: Float32Array, caixa: Caixa): { abertas: number; naoVariedade: number } {
  const diag = Math.hypot(...caixa.tamanho) || 1
  const q = 1e-6 * diag // tolerância de solda
  const ids = new Map<string, number>()
  const id = (x: number, y: number, z: number): number => {
    const k = `${Math.round(x / q)},${Math.round(y / q)},${Math.round(z / q)}`
    let v = ids.get(k)
    if (v === undefined) { v = ids.size; ids.set(k, v) }
    return v
  }
  const arestas = new Map<number, number>()
  const n = tri.length / 9
  const chave = (a: number, b: number) => (a < b ? a * 4294967296 + b : b * 4294967296 + a)
  for (let t = 0; t < n; t++) {
    const o = t * 9
    const a = id(tri[o], tri[o + 1], tri[o + 2]), b = id(tri[o + 3], tri[o + 4], tri[o + 5]), c = id(tri[o + 6], tri[o + 7], tri[o + 8])
    if (a === b || b === c || a === c) continue
    for (const k of [chave(a, b), chave(b, c), chave(c, a)]) arestas.set(k, (arestas.get(k) ?? 0) + 1)
  }
  let abertas = 0, naoVariedade = 0
  for (const c of arestas.values()) { if (c === 1) abertas++; else if (c > 2) naoVariedade++ }
  return { abertas, naoVariedade }
}

/** `tri` já em mm (use `aplicarUnidade`). */
export function medirMalha(tri: Float32Array): MedidasMalha {
  const n = tri.length / 9
  const caixa = caixaDe(tri)
  let area = 0, vol = 0, degenerados = 0
  for (let t = 0; t < n; t++) {
    const o = t * 9
    const ax = tri[o], ay = tri[o + 1], az = tri[o + 2], bx = tri[o + 3], by = tri[o + 4], bz = tri[o + 5], cx = tri[o + 6], cy = tri[o + 7], cz = tri[o + 8]
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const dobro = Math.hypot(nx, ny, nz)
    if (dobro === 0) degenerados++
    area += dobro / 2
    // tetraedro com sinal em relação à origem: a · (b × c) / 6
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6
  }
  const { abertas, naoVariedade } = topologia(tri, caixa)
  const estanque = abertas === 0 && naoVariedade === 0
  const ordem = [0, 1, 2].sort((i, j) => caixa.tamanho[j] - caixa.tamanho[i])
  const avisos: string[] = []
  if (!estanque) avisos.push(`Malha não estanque (${abertas} aresta(s) aberta(s)${naoVariedade ? `, ${naoVariedade} compartilhada(s) por mais de 2 triângulos` : ''}): o volume não é confiável. Área e dimensões continuam válidas.`)
  if (estanque && vol < 0) avisos.push('As normais parecem apontar para dentro (volume com sinal negativo); o volume é mostrado em valor absoluto.')
  if (degenerados) avisos.push(`${degenerados} triângulo(s) degenerado(s) (área zero) ignorados na área.`)
  return {
    triangulos: n, caixaMm: caixa,
    comprimentoMm: caixa.tamanho[ordem[0]], larguraMm: caixa.tamanho[ordem[1]], espessuraMm: caixa.tamanho[ordem[2]],
    eixos: { comprimento: EIXOS[ordem[0]], largura: EIXOS[ordem[1]], espessura: EIXOS[ordem[2]] },
    areaMm2: area, volumeMm3: Math.abs(vol), volumeComSinalMm3: vol, orientacaoInvertida: vol < 0,
    estanque, arestasAbertas: abertas, arestasNaoVariedade: naoVariedade, degenerados, avisos,
  }
}

// ------------------------------------------------------------------ projeções ortográficas

export interface Ponto2 { x: number; y: number }
export interface Projecao {
  /** Largura horizontal e altura vertical da projeção, mm. */
  larguraMm: number; alturaMm: number
  /** Contorno externo da projeção (origem no canto inferior esquerdo da caixa, y para cima), mm. */
  contorno: Ponto2[]
  /** Casco convexo exato dos vértices projetados (referência). */
  casco: Ponto2[]
  /** Área da projeção (contorno), mm². */
  areaMm2: number
  /** Tamanho da célula da rasterização = erro máximo do contorno, mm. */
  resolucaoMm: number
  eixoHorizontal: Eixo; eixoVertical: Eixo
}

export function cascoConvexo(pts: Ponto2[]): Ponto2[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y)
  if (p.length < 3) return p
  const cruz = (o: Ponto2, a: Ponto2, b: Ponto2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const baixo: Ponto2[] = [], alto: Ponto2[] = []
  for (const q of p) { while (baixo.length >= 2 && cruz(baixo[baixo.length - 2], baixo[baixo.length - 1], q) <= 0) baixo.pop(); baixo.push(q) }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (alto.length >= 2 && cruz(alto[alto.length - 2], alto[alto.length - 1], q) <= 0) alto.pop(); alto.push(q) }
  baixo.pop(); alto.pop()
  return baixo.concat(alto)
}

export function areaPoligono(p: Ponto2[]): number {
  let s = 0
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.y - b.x * a.y }
  return s / 2
}

function simplificar(poli: Ponto2[], tol: number): Ponto2[] {
  // Douglas-Peucker em polígono fechado: divide em dois trechos pelo ponto mais distante do primeiro.
  if (poli.length < 4) return poli
  let ancora = 0, dm = -1
  for (let i = 1; i < poli.length; i++) { const d = Math.hypot(poli[i].x - poli[0].x, poli[i].y - poli[0].y); if (d > dm) { dm = d; ancora = i } }
  const trecho = (pts: Ponto2[]): Ponto2[] => {
    const A = pts[0], B = pts[pts.length - 1]
    const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy)
    let imax = -1, dmax = 0
    for (let i = 1; i < pts.length - 1; i++) {
      const d = len > 0 ? Math.abs((pts[i].x - A.x) * dy - (pts[i].y - A.y) * dx) / len : Math.hypot(pts[i].x - A.x, pts[i].y - A.y)
      if (d > dmax) { dmax = d; imax = i }
    }
    if (imax < 0 || dmax <= tol) return [A, B]
    return [...trecho(pts.slice(0, imax + 1)).slice(0, -1), ...trecho(pts.slice(imax))]
  }
  const t1 = trecho(poli.slice(0, ancora + 1)), t2 = trecho([...poli.slice(ancora), poli[0]])
  return [...t1.slice(0, -1), ...t2.slice(0, -1)]
}

/** Contorno externo de uma máscara N×M (células preenchidas) pelas arestas das células; devolve o maior laço anti-horário. */
function contornoDaMascara(mascara: Uint8Array, nx: number, ny: number): Ponto2[] {
  const cheio = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < ny && mascara[j * nx + i] === 1
  const proximas = new Map<number, number[]>() // vértice (i,j) -> destinos
  const chave = (i: number, j: number) => j * (nx + 1) + i
  const aresta = (i0: number, j0: number, i1: number, j1: number) => {
    const k = chave(i0, j0)
    const l = proximas.get(k)
    if (l) l.push(chave(i1, j1)); else proximas.set(k, [chave(i1, j1)])
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!cheio(i, j)) continue
    // anti-horário com a célula à esquerda: baixo →, direita ↑, cima ←, esquerda ↓
    if (!cheio(i, j - 1)) aresta(i, j, i + 1, j)
    if (!cheio(i + 1, j)) aresta(i + 1, j, i + 1, j + 1)
    if (!cheio(i, j + 1)) aresta(i + 1, j + 1, i, j + 1)
    if (!cheio(i - 1, j)) aresta(i, j + 1, i, j)
  }
  let melhor: Ponto2[] = [], melhorArea = 0
  const w = nx + 1
  while (proximas.size) {
    const [ini] = proximas.keys()
    const laco: Ponto2[] = []
    let atual = ini
    for (;;) {
      laco.push({ x: atual % w, y: Math.floor(atual / w) })
      const l = proximas.get(atual)
      if (!l || !l.length) break
      const prox = l.pop()!
      if (!l.length) proximas.delete(atual)
      atual = prox
      if (atual === ini) break
    }
    const a = areaPoligono(laco)
    if (a > melhorArea) { melhorArea = a; melhor = laco }
  }
  return melhor
}

/**
 * Projeta ortograficamente `tri` (mm) nos eixos `h` (horizontal) e `v` (vertical). O contorno vem de uma
 * rasterização (~`lado` células no maior lado) das faces projetadas, então segue a silhueta real (côncava,
 * com furos externos preenchidos) com erro de até uma célula.
 */
export function projetar(tri: Float32Array, h: Eixo, v: Eixo, lado = 320): Projecao {
  const ih = EIXOS.indexOf(h), iv = EIXOS.indexOf(v)
  const caixa = caixaDe(tri)
  const x0 = caixa.min[ih], y0 = caixa.min[iv]
  const W = caixa.tamanho[ih], H = caixa.tamanho[iv]
  const maior = Math.max(W, H) || 1
  const cel = maior / lado
  const nx = Math.max(1, Math.ceil(W / cel)), ny = Math.max(1, Math.ceil(H / cel))
  const mascara = new Uint8Array(nx * ny)
  const marcar = (px: number, py: number) => {
    const i = Math.min(nx - 1, Math.max(0, Math.floor(px))), j = Math.min(ny - 1, Math.max(0, Math.floor(py)))
    mascara[j * nx + i] = 1
  }
  const n = tri.length / 9
  const pontos: Ponto2[] = []
  const visto = new Set<string>()
  for (let t = 0; t < n; t++) {
    const o = t * 9
    const P: [number, number][] = []
    for (let k = 0; k < 3; k++) {
      const x = tri[o + 3 * k + ih], y = tri[o + 3 * k + iv]
      P.push([(x - x0) / cel, (y - y0) / cel])
      const ch = `${x}|${y}`
      if (!visto.has(ch)) { visto.add(ch); pontos.push({ x: x - x0, y: y - y0 }) }
    }
    // arestas (cobrem triângulos vistos de lado) e vértices
    for (let k = 0; k < 3; k++) {
      const a = P[k], b = P[(k + 1) % 3]
      const passos = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2))
      for (let s = 0; s <= passos; s++) marcar(a[0] + ((b[0] - a[0]) * s) / passos, a[1] + ((b[1] - a[1]) * s) / passos)
    }
    // preenchimento por linhas de varredura (centro da célula em y + 0,5)
    const ymin = Math.min(P[0][1], P[1][1], P[2][1]), ymax = Math.max(P[0][1], P[1][1], P[2][1])
    for (let j = Math.max(0, Math.ceil(ymin - 0.5)); j <= Math.min(ny - 1, Math.floor(ymax - 0.5)); j++) {
      const yc = j + 0.5
      let xa = Infinity, xb = -Infinity
      for (let k = 0; k < 3; k++) {
        const a = P[k], b = P[(k + 1) % 3]
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) { const x = a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]); if (x < xa) xa = x; if (x > xb) xb = x }
      }
      if (xa <= xb) for (let i = Math.max(0, Math.ceil(xa - 0.5)); i <= Math.min(nx - 1, Math.floor(xb - 0.5)); i++) mascara[j * nx + i] = 1
    }
  }
  const bruto = contornoDaMascara(mascara, nx, ny).map((p) => ({ x: Math.min(W, p.x * cel), y: Math.min(H, p.y * cel) }))
  const contorno = simplificar(bruto, cel * 0.6)
  return {
    larguraMm: W, alturaMm: H, contorno, casco: cascoConvexo(pontos), areaMm2: Math.abs(areaPoligono(contorno)), resolucaoMm: cel,
    eixoHorizontal: h, eixoVertical: v,
  }
}

export interface ProjecoesImplante { ap: Projecao; lateral: Projecao }

/** AP = largura (horizontal) × comprimento (vertical); lateral = espessura × comprimento. */
export function projecoesImplante(tri: Float32Array, m: MedidasMalha): ProjecoesImplante {
  return {
    ap: projetar(tri, m.eixos.largura, m.eixos.comprimento),
    lateral: projetar(tri, m.eixos.espessura, m.eixos.comprimento),
  }
}

/** Rótulo fixo de procedência exibido junto de qualquer modelo importado. */
export const PROCEDENCIA_IMPORTADO = 'Importado pelo usuário · validação dimensional pendente'
