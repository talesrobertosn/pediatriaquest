/**
 * Marcos da ATQ e posição da haste por leitura AUTOMÁTICA da radiografia (experimental, 13/12/2026).
 *
 * Só processamento de imagem clássico (sem rede neural nem pesos de terceiros): Hough orientado e raios com
 * RANSAC para as cabeças (visao.ts), perfis horizontais de intensidade para as corticais do canal femoral,
 * reta por mínimos quadrados com rejeição de outliers para o eixo, saliência medial para o trocânter menor e
 * borda inferior clara, pareada entre os lados, para as lágrimas.
 *
 * Fase 2 (14/12/2026, avaliação em 19 radiografias abertas com gabarito manual): a cabeça é procurada a partir
 * da diáfise, com confiança medida (borda superior e fenda articular) e raio refinado; a regra de sanidade
 * exige o par de cabeças e o canal aceito de cada lado; as lágrimas automáticas ficam desligadas.
 *
 * É SUGESTÃO pendente de revisão clínica: cada marco sai com a sua confiança (0 a 1) e o que foi medido, a
 * pessoa confere e Desfazer volta tudo. Nada aqui muda conta, alvo ou filosofia: os marcos entram no plano
 * como se fossem clicados, a altura da haste e a cúpula vêm das regras que já existem (sugerirHaste e
 * sugerirCupula, em plano.ts) e o tamanho é o maior contorno do catálogo que cabe na largura medida do canal.
 *
 * A interface `DetectorMarcosATQ` isola o detector: um modelo treinado (por exemplo ONNX no navegador) pode
 * entrar no lugar do `detectorClassico` devolvendo o mesmo `ResultadoMarcos`, sem mexer na tela.
 */
import { aplicar, dist, inverter, unit, vec, ponto, type Vec } from './geometria'
import { suavizar, sobel, circuloPorRaios, type ImagemCinza } from './visao'
import { matrizHaste, sinalMedial, sugerirCupula, sugerirHaste, tamanhoHaste, type Lado, type Plano, type PoseHaste } from './plano'
import { haste as modeloHaste } from './implantes'
import { avaliarPlausibilidade, type ChaveMarco } from './plausibilidadeMarcos'

// ------------------------------------------------------------------ interface (trocável por modelo treinado)

export interface MarcoDetectado<T> {
  valor: T
  /** 0 a 1: fração das evidências que concordam (perfis válidos, raios no círculo...). Não é probabilidade clínica. */
  confianca: number
  /** o que foi medido, em português, para mostrar ao lado do marco */
  detalhe: string
}
export interface CabecaDetectada {
  centro: Vec
  raio: number
  borda: Vec[]
  /**
   * círculo como foi lido, antes do refino do raio (opcional). Quando existe, a regra de sanidade confere a
   * plausibilidade e o par por ele, e o centro/raio acima são a versão refinada mostrada e aplicada.
   */
  circuloLido?: { centro: Vec; raio: number }
}
export interface PerfilCanal {
  y: number
  /** bordas internas (endósteo) das corticais, em x da imagem; e1 < e2 */
  e1: number
  e2: number
  centro: number
  largura: number
  contraste: number
  /** picos das duas corticais (x) */
  c1: number
  c2: number
}
export interface CanalDetectado {
  /** reta do eixo do canal: x = a + b·y (px) */
  a: number
  b: number
  proximal: Vec
  distal: Vec
  /** perfis aceitos na reta (já sem outliers) */
  perfis: PerfilCanal[]
  validos: number
  total: number
  /** perfil mais estreito (istmo) entre os aceitos */
  istmo?: PerfilCanal
}
export interface ResultadoMarcos {
  detector: string
  cabeca: Partial<Record<Lado, MarcoDetectado<CabecaDetectada>>>
  lagrimas?: MarcoDetectado<{ D: Vec; E: Vec }>
  trocanterMenor: Partial<Record<Lado, MarcoDetectado<Vec>>>
  canal: Partial<Record<Lado, MarcoDetectado<CanalDetectado>>>
  avisos: string[]
  /** dimensões da imagem ORIGINAL (px); com elas aplicarLeitura confere de novo a plausibilidade com a escala do plano */
  dimensoes?: { w: number; h: number }
  /** marcos que o detector propôs e a regra de sanidade (plausibilidadeMarcos) reprovou: não entram no plano */
  descartados?: { marco: string; confianca: number; motivo: string }[]
}
export interface EntradaDeteccao {
  /** radiografia em cinza 0–1 (pode vir reduzida; `escala` = px da entrada por px da imagem original) */
  imagem: ImagemCinza
  escala: number
}
export interface DetectorMarcosATQ {
  id: string
  nome: string
  detectar(e: EntradaDeteccao): Promise<ResultadoMarcos>
}

export const AVISO_AUTOMATICO = 'Posicionamento automático experimental: a leitura da imagem pode errar. Confira e ajuste antes de usar.'
/** abaixo disto o marco não entra no plano (só aparece no relatório da leitura) */
export const CONFIANCA_MINIMA = 0.3
export const nivelConfianca = (c: number): 'alta' | 'moderada' | 'baixa' => (c >= 0.7 ? 'alta' : c >= 0.45 ? 'moderada' : 'baixa')

// ------------------------------------------------------------------ utilidades

const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN }
const pix = (im: ImagemCinza, x: number, y: number) => im.px[limitar(Math.round(y), 0, im.h - 1) * im.w + limitar(Math.round(x), 0, im.w - 1)]

function recorte(im: ImagemCinza, x0: number, y0: number, w: number, h: number): ImagemCinza {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0))
  w = Math.max(1, Math.min(im.w - x0, Math.floor(w))); h = Math.max(1, Math.min(im.h - y0, Math.floor(h)))
  const px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) px.set(im.px.subarray((y0 + y) * im.w + x0, (y0 + y) * im.w + x0 + w), y * w)
  return { w, h, px }
}

/** Perfil horizontal (média de 2·meia+1 linhas), suavizado duas vezes com [1 4 6 4 1]/16. */
function perfilHorizontal(im: ImagemCinza, y: number, x0: number, x1: number, meia = 2): number[] {
  const a = Math.max(0, Math.floor(x0)), b = Math.min(im.w - 1, Math.ceil(x1))
  let v: number[] = []
  for (let x = a; x <= b; x++) {
    let s = 0, n = 0
    for (let dy = -meia; dy <= meia; dy++) { const yy = Math.round(y) + dy; if (yy >= 0 && yy < im.h) { s += im.px[yy * im.w + x]; n++ } }
    v.push(n ? s / n : 0)
  }
  for (let r = 0; r < 2; r++) v = v.map((_, i) => { const k = [1, 4, 6, 4, 1]; let s = 0; for (let j = -2; j <= 2; j++) s += k[j + 2] * v[limitar(i + j, 0, v.length - 1)]; return s / 16 })
  return v
}

/**
 * Um perfil horizontal atravessando a diáfise: procura as duas corticais (picos claros) com o canal (vale)
 * entre elas e partes moles (mais escuras) por fora, e devolve as bordas internas a meia altura.
 * `sep` = separação aceita entre os picos das corticais, em px.
 */
export function lerPerfilCanal(im: ImagemCinza, y: number, x0: number, x1: number, sep: [number, number], contrasteMin = 0.02): PerfilCanal | undefined {
  const base = Math.max(0, Math.floor(x0))
  const v = perfilHorizontal(im, y, x0, x1)
  const picos: number[] = []
  for (let i = 1; i < v.length - 1; i++) if (v[i] >= v[i - 1] && v[i] > v[i + 1]) picos.push(i)
  const melhores = picos.sort((p, q) => v[q] - v[p]).slice(0, 10).sort((p, q) => p - q)
  let melhor: { i: number; j: number; vale: number; c: number } | undefined
  for (let a = 0; a < melhores.length; a++) for (let b = a + 1; b < melhores.length; b++) {
    const i = melhores[a], j = melhores[b], s = j - i
    if (s < sep[0] || s > sep[1]) continue
    let vale = Infinity; for (let k = i; k <= j; k++) vale = Math.min(vale, v[k])
    const pico = Math.min(v[i], v[j]), c = pico - vale
    if (c < contrasteMin) continue
    // por fora das corticais o perfil precisa cair (partes moles): senão é trabeculado ou outro osso
    const fora = Math.round(s * 0.6)
    let foraE = Infinity, foraD = Infinity
    for (let k = Math.max(0, i - fora); k < i; k++) foraE = Math.min(foraE, v[k])
    for (let k = j + 1; k <= Math.min(v.length - 1, j + fora); k++) foraD = Math.min(foraD, v[k])
    if (!(pico - foraE > 0.5 * c && pico - foraD > 0.5 * c)) continue
    if (!melhor || c > melhor.c) melhor = { i, j, vale, c }
  }
  if (!melhor) return undefined
  const { i, j, vale } = melhor
  const meioE = vale + 0.5 * (v[i] - vale), meioD = vale + 0.5 * (v[j] - vale)
  let e1 = i, e2 = j
  for (let k = i; k < j; k++) if (v[k + 1] <= meioE) { e1 = k + (v[k] - meioE) / Math.max(1e-9, v[k] - v[k + 1]); break }
  for (let k = j; k > i; k--) if (v[k - 1] <= meioD) { e2 = k - (v[k] - meioD) / Math.max(1e-9, v[k] - v[k - 1]); break }
  if (e2 - e1 < 1) return undefined
  return { y, e1: base + e1, e2: base + e2, centro: base + (e1 + e2) / 2, largura: e2 - e1, contraste: melhor.c, c1: base + i, c2: base + j }
}

/** Reta x = a + b·y por mínimos quadrados, rejeitando outliers (resíduo > 3·MAD robusto ou > `tolMin` px). */
export function ajustarEixoRobusto(pts: Vec[], tolMin = 2): { a: number; b: number; dentro: number[]; residuoPx: number } | undefined {
  let dentro = pts.map((_, i) => i)
  let a = 0, b = 0
  for (let it = 0; it < 6; it++) {
    if (dentro.length < 3) return undefined
    const n = dentro.length
    let sy = 0, sx = 0, syy = 0, sxy = 0
    for (const i of dentro) { const p = pts[i]; sy += p.y; sx += p.x; syy += p.y * p.y; sxy += p.x * p.y }
    const det = n * syy - sy * sy
    if (Math.abs(det) < 1e-9) return undefined
    b = (n * sxy - sy * sx) / det; a = (sx - b * sy) / n
    const res = pts.map((p) => Math.abs(p.x - (a + b * p.y)))
    const mad = 1.4826 * mediana(dentro.map((i) => res[i]))
    const tol = Math.max(tolMin, 3 * mad)
    const novo = pts.map((_, i) => i).filter((i) => res[i] <= tol)
    if (novo.length === dentro.length && novo.every((x, k) => x === dentro[k])) break
    dentro = novo
  }
  const residuo = Math.sqrt(dentro.reduce((s, i) => s + (pts[i].x - (a + b * pts[i].y)) ** 2, 0) / Math.max(1, dentro.length))
  return { a, b, dentro, residuoPx: residuo }
}

/**
 * Eixo do canal femoral por `n` perfis horizontais entre y0 e y1, na janela [x0, x1]. `sep` é a faixa de
 * distância entre as corticais (px). Confiança = fração de perfis válidos e coerentes com a reta.
 */
export function detectarCanal(im: ImagemCinza, janela: { x0: number; x1: number; y0: number; y1: number }, sep: [number, number], n = 24): MarcoDetectado<CanalDetectado> | undefined {
  const perfis: PerfilCanal[] = []
  const y0 = Math.max(3, janela.y0), y1 = Math.min(im.h - 4, janela.y1)
  if (y1 - y0 < 10) return undefined
  for (let k = 0; k < n; k++) {
    const y = y0 + ((y1 - y0) * (k + 0.5)) / n
    const p = lerPerfilCanal(im, y, janela.x0, janela.x1, sep)
    if (p) perfis.push(p)
  }
  const ajuste = ajustarEixoRobusto(perfis.map((p) => vec(p.centro, p.y)), Math.max(1.5, sep[0] * 0.12))
  if (!ajuste) return undefined
  // larguras muito fora da mediana também saem (outra estrutura pegou no lugar da cortical)
  const aceitos0 = ajuste.dentro.map((i) => perfis[i])
  const lm = mediana(aceitos0.map((p) => p.largura))
  const aceitos = aceitos0.filter((p) => p.largura > 0.5 * lm && p.largura < 1.8 * lm)
  if (aceitos.length < 5) return undefined
  const ultimo = aceitos[aceitos.length - 1], primeiro = aceitos[0]
  const x = (y: number) => ajuste.a + ajuste.b * y
  const larg = aceitos.map((_, i) => mediana(aceitos.slice(Math.max(0, i - 1), i + 2).map((q) => q.largura)))
  const iIstmo = larg.indexOf(Math.min(...larg))
  const conf = limitar((aceitos.length / n) * (1 - limitar(ajuste.residuoPx / Math.max(1, lm), 0, 0.5)), 0, 1)
  return {
    valor: { a: ajuste.a, b: ajuste.b, proximal: vec(x(primeiro.y), primeiro.y), distal: vec(x(ultimo.y), ultimo.y), perfis: aceitos, validos: aceitos.length, total: n, istmo: aceitos[iIstmo] },
    confianca: conf,
    detalhe: `${aceitos.length} de ${n} perfis do canal válidos; desvio da reta ${ajuste.residuoPx.toFixed(1).replace('.', ',')} px`,
  }
}

/**
 * Candidatos a círculo claro (Hough orientado pelo gradiente), os `k` mais votados com supressão de vizinhos.
 * Coordenadas e raios na imagem recebida.
 */
export function candidatosCirculo(im: ImagemCinza, rMin: number, rMax: number, k = 8): { cx: number; cy: number; r: number; votos: number }[] {
  const s = suavizar(im), { gx, gy, mag } = sobel(s), { w, h } = im
  const ordem = Array.from(mag).sort((a, b) => b - a)
  const limiar = ordem[Math.floor(ordem.length * 0.1)] || 1e-9
  const nR = rMax - rMin + 1
  const acc = new Float32Array(w * h * nR)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, m = mag[i]
    if (m < limiar) continue
    // claro dentro: o gradiente aponta para o claro, então o centro fica no sentido do gradiente
    const ux = gx[i] / m, uy = gy[i] / m
    for (let j = 0; j < nR; j++) {
      const r = rMin + j, cx = Math.round(x + ux * r), cy = Math.round(y + uy * r)
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) acc[(j * h + cy) * w + cx] += 1 / r
    }
  }
  const picos: { cx: number; cy: number; r: number; votos: number }[] = []
  for (let j = 0; j < nR; j++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const b = (j * h + y) * w + x
    let v = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += acc[b + dy * w + dx]
    if (v > 0) picos.push({ cx: x, cy: y, r: rMin + j, votos: v })
  }
  picos.sort((a, b) => b.votos - a.votos)
  const sel: typeof picos = []
  for (const p of picos) {
    if (sel.every((q) => Math.hypot(p.cx - q.cx, p.cy - q.cy) > 0.6 * Math.min(p.r, q.r))) sel.push(p)
    if (sel.length >= k || sel.length && p.votos < sel[0].votos * 0.2) break
  }
  return sel
}

/**
 * Cabeça femoral e canal do lado pedido (fase 2, 14/12/2026). Primeiro a diáfise (lerDiafise: faixas de baixo
 * da imagem, quase vertical e com perfis coerentes); sem diáfise limpa, nenhuma cabeça é procurada. Depois a
 * cabeça, só numa janela acima do topo tubular da diáfise e medial ao eixo, com o raio proporcional à largura da
 * diáfise (BUSCA_CABECA): Hough orientado e sementes dão candidatos, raios + RANSAC fecham o círculo e vence a
 * melhor nota (concordância dos raios, borda no arco superior e fenda articular). O raio é refinado por dentro
 * (refinarRaio) e o canal é relido a partir de abaixo da cabeça se concordar com a diáfise.
 */
export interface CandCabeca { cx: number; cy: number; r: number; conf: number; pts: Vec[]; bordaSup: number; fenda: number; nota: number }

/**
 * Janelas da busca da cabeça (fase 2 do Reconhecer, 14/12/2026). REGRA DE SANIDADE DO MODELO EDUCACIONAL,
 * calibrada em 19 radiografias abertas (gabarito da avaliação): tudo em larguras da diáfise (`ws`, distância
 * entre os picos das corticais) e com folga larga. No gabarito a cabeça fica 0,8 a 3,3 ws medial ao eixo e o
 * raio dela vale 0,8 a 1,7 ws. Não é medida clínica: só delimita onde procurar.
 */
export const BUSCA_CABECA = {
  /** faixas (fração da altura da imagem) onde a diáfise é procurada, da mais baixa (diáfise mais limpa) para cima */
  faixasDiafise: [0.8, 0.72, 0.62],
  /** eixo do canal até 10° da vertical (no gabarito: −7° a +8°) */
  inclinacaoMaxGraus: 10,
  /** diáfise "limpa": fração mínima de perfis coerentes para servir de âncora à cabeça */
  confiancaMinDiafise: 0.5,
  /** distância medial do centro ao eixo, em ws */
  medialWs: [0.4, 3.6] as [number, number],
  /** raio procurado, em ws (o círculo achado tende a sair um pouco maior que a cabeça) */
  raioWs: [0.75, 2] as [number, number],
  /** a janela vai do topo da diáfise tubular até 9 ws acima; o centro fica ao menos 1 ws acima do topo */
  acimaTopoWs: [1, 9] as [number, number],
} as const

/**
 * Diáfise de um lado: perfis horizontais em faixas da parte de baixo da imagem (0,8 h, 0,72 h, 0,62 h até a
 * borda). Na AP da bacia a faixa de baixo costuma pegar a diáfise tubular; as de cima pegam o colo e o
 * trocânter e saem inclinadas. Fica a leitura quase vertical com mais perfis coerentes (empate: a de baixo).
 */
function lerDiafise(im: ImagemCinza, lado: Lado): MarcoDetectado<CanalDetectado> | undefined {
  const { w, h } = im, esquerda = lado === 'D'
  const tg = Math.tan((BUSCA_CABECA.inclinacaoMaxGraus * Math.PI) / 180)
  let melhor: MarcoDetectado<CanalDetectado> | undefined, torto: MarcoDetectado<CanalDetectado> | undefined
  for (const f of BUSCA_CABECA.faixasDiafise) {
    const d = detectarCanal(im, { x0: esquerda ? 2 : w * 0.5, x1: esquerda ? w * 0.5 : w - 3, y0: h * f, y1: h - 4 }, [0.03 * w, 0.16 * w])
    if (!d) continue
    if (Math.abs(d.valor.b) > tg) { if (!torto || d.confianca > torto.confianca) torto = d; continue }
    if (!melhor || d.confianca > melhor.confianca + 0.03) melhor = d
  }
  // sem leitura quase vertical, devolve a melhor torta: a regra de sanidade a reprova e ela vira "marque à mão"
  return melhor ?? torto
}

/** Do topo da diáfise lida, sobe perfil a perfil pelo eixo enquanto o canal continuar tubular (mesmo centro e largura). */
function topoTubular(im: ImagemCinza, d: CanalDetectado, ws: number): number {
  const wc = mediana(d.perfis.map((p) => p.largura))
  let topo = d.proximal.y, falhas = 0
  for (let y = d.proximal.y - ws / 6; y > 3; y -= ws / 6) {
    const x = d.a + d.b * y
    const p = lerPerfilCanal(im, y, x - 1.6 * ws, x + 1.6 * ws, [0.6 * ws, 1.5 * ws])
    if (p && Math.abs(p.centro - x) < 0.35 * ws && p.largura > 0.5 * wc && p.largura < 1.7 * wc) { topo = y; falhas = 0 } else if (++falhas >= 4) break
  }
  return topo
}

/**
 * Duas medidas de forma do contorno, no arco SUPERIOR (de −160° a −20°), onde a cabeça encosta no acetábulo:
 * `bordaSup` = fração dos raios com borda clara-dentro/escura-fora no círculo; `fenda` = fração dos raios com
 * um vale escuro logo fora do contorno e osso claro dos dois lados (cabeça embaixo, teto do acetábulo em cima),
 * a assinatura da fenda articular. Círculos no sacro, na asa do ilíaco ou no forame quase não têm fenda.
 */
export function formaDoContorno(s: ImagemCinza, c: { cx: number; cy: number; r: number }): { bordaSup: number; fenda: number } {
  const amostra = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y)
    if (x0 < 0 || y0 < 0 || x0 >= s.w - 1 || y0 >= s.h - 1) return NaN
    const fx = x - x0, fy = y - y0, i = y0 * s.w + x0
    return s.px[i] * (1 - fx) * (1 - fy) + s.px[i + 1] * fx * (1 - fy) + s.px[i + s.w] * (1 - fx) * fy + s.px[i + s.w + 1] * fx * fy
  }
  const d = Math.max(2, 0.12 * c.r), passo = Math.max(0.5, c.r / 50)
  let borda = 0, fenda = 0, n = 0
  for (let ang = -160; ang <= -20; ang += 5) {
    const a = (ang * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a)
    n++
    const dentro = (amostra(c.cx + (c.r - 0.5 * d) * ux, c.cy + (c.r - 0.5 * d) * uy) + amostra(c.cx + (c.r - d) * ux, c.cy + (c.r - d) * uy)) / 2
    const fora = (amostra(c.cx + (c.r + 0.5 * d) * ux, c.cy + (c.r + 0.5 * d) * uy) + amostra(c.cx + (c.r + d) * ux, c.cy + (c.r + d) * uy)) / 2
    if (dentro - fora > 0.01) borda++
    const rs: number[] = [], vs: number[] = []
    for (let r = 0.6 * c.r; r <= 1.5 * c.r; r += passo) { rs.push(r); vs.push(amostra(c.cx + r * ux, c.cy + r * uy)) }
    let prof = 0
    for (let i = 0; i < rs.length; i++) {
      if (rs[i] < 0.85 * c.r || rs[i] > 1.18 * c.r) continue
      let ant = -Infinity, dep = -Infinity
      for (let j = 0; j < i; j++) if (rs[j] >= rs[i] - 0.3 * c.r) ant = Math.max(ant, vs[j])
      for (let j = i + 1; j < rs.length; j++) if (rs[j] <= rs[i] + 0.3 * c.r) dep = Math.max(dep, vs[j])
      const v = Math.min(ant, dep) - vs[i]
      if (v > prof) prof = v
    }
    if (prof > 0.015) fenda++
  }
  return { bordaSup: borda / n, fenda: fenda / n }
}

function detectarCabecaECanal(im: ImagemCinza, lado: Lado, suave: ImagemCinza): { cab?: MarcoDetectado<CabecaDetectada>; cabRefinada?: MarcoDetectado<CabecaDetectada>; canal?: MarcoDetectado<CanalDetectado>; aviso?: string; candidatos: CandCabeca[] } {
  const B = BUSCA_CABECA
  const medial = sinalMedial(lado)
  const diafise = lerDiafise(im, lado)
  if (!diafise) return { aviso: 'a diáfise femoral não foi achada na parte de baixo da imagem', candidatos: [] }
  const d = diafise.valor
  if (Math.abs(d.b) > Math.tan((B.inclinacaoMaxGraus * Math.PI) / 180) || diafise.confianca < B.confiancaMinDiafise)
    return { canal: diafise, aviso: 'a diáfise lida não é limpa o bastante para ancorar a cabeça', candidatos: [] }
  const ws = mediana(d.perfis.map((p) => p.c2 - p.c1))
  const eixoX = (y: number) => d.a + d.b * y
  const topo = topoTubular(im, d, ws)
  const rMin = Math.max(5, Math.round(B.raioWs[0] * 0.93 * ws)), rMax = Math.round(B.raioWs[1] * ws)
  const xa = eixoX(topo), xb = eixoX(topo) + medial * 4.2 * ws
  const bx0 = Math.min(xa, xb), bx1 = Math.max(xa, xb)
  const by0 = Math.max(2, topo - B.acimaTopoWs[1] * ws), by1 = topo - 0.8 * ws
  if (by1 - by0 < 2 * rMin || bx1 - bx0 < 2 * rMin) return { canal: diafise, aviso: 'sem espaço acima da diáfise para procurar a cabeça', candidatos: [] }
  const ox0 = Math.max(0, Math.floor(bx0)), oy0 = Math.max(0, Math.floor(by0))
  const rec = recorte(im, bx0, by0, bx1 - bx0, by1 - by0)
  // tudo numa versão reduzida em que o maior raio procurado tem ~28 px (rápido e menos sensível ao trabeculado)
  const fator = Math.min(1, 28 / rMax)
  const red = fator < 1 ? reduzir(rec, fator) : rec
  const rmn = Math.max(4, rMin * fator), rmx = rMax * fator
  const media = red.px.reduce((a, b) => a + b, 0) / red.px.length
  const passo = Math.max(2, rmn * 0.5), meio = Math.ceil(rmx * 1.5)
  // sementes em grade (só nas regiões claras: a cabeça é osso denso) + os picos do Hough
  const sementes: Vec[] = candidatosCirculo(red, Math.floor(rmn), Math.ceil(rmx), 6).map((c) => vec(c.cx, c.cy))
  for (let y = 2; y < red.h - 2; y += passo) for (let x = 2; x < red.w - 2; x += passo) if (pix(red, x, y) >= media) sementes.push(vec(x, y))
  const vistos: CandCabeca[] = []
  for (const sm of sementes) {
    const ox = Math.max(0, Math.floor(sm.x - meio)), oy = Math.max(0, Math.floor(sm.y - meio))
    const janela = recorte(red, sm.x - meio, sm.y - meio, 2 * meio, 2 * meio)
    const c = circuloPorRaios(janela, vec(sm.x - ox, sm.y - oy), rmn, rmx, { raios: 60, tentativas: 500 })
    if (!c || c.confianca < 0.3) continue
    const cx = ox0 + (c.cx + ox) / fator, cy = oy0 + (c.cy + oy) / fator, r = c.r / fator
    const dx = ((cx - eixoX(cy)) * medial) / ws
    // faixas da busca (BUSCA_CABECA): medial ao eixo, acima do topo tubular, raio proporcional à diáfise
    if (dx < B.medialWs[0] || dx > B.medialWs[1] || (topo - cy) / ws < B.acimaTopoWs[0] || r / ws < B.raioWs[0] || r / ws > B.raioWs[1]) continue
    const pts = c.pontos.map((p) => vec(ox0 + (p.x + ox) / fator, oy0 + (p.y + oy) / fator))
    const igual = vistos.find((v) => Math.hypot(v.cx - cx, v.cy - cy) < 0.25 * r && Math.abs(v.r / r - 1) < 0.15)
    if (igual) { if (c.confianca > igual.conf) Object.assign(igual, { cx, cy, r, conf: c.confianca, pts }); continue }
    vistos.push({ cx, cy, r, conf: c.confianca, pts, bordaSup: 0, fenda: 0, nota: 0 })
  }
  // nota: concordância dos raios (favorecendo o raio maior: círculos pequenos fecham fácil no trabeculado), borda
  // no arco superior e fenda articular (pesos iguais nas duas medidas de forma; sem preferência de posição)
  for (const v of vistos) {
    Object.assign(v, formaDoContorno(suave, v))
    v.nota = v.conf * Math.sqrt(v.r / ws) + 0.3 * v.bordaSup + 0.3 * v.fenda
  }
  const candidatos = vistos.sort((a, b) => b.nota - a.nota)
  const melhor = candidatos[0]
  // canal relido a partir de abaixo da cabeça, se concordar com a diáfise (mesma inclinação e mesmo eixo)
  let canal: MarcoDetectado<CanalDetectado> = diafise
  if (melhor) {
    const xL = eixoX(melhor.cy) - medial * 1.6 * ws, xM = eixoX(melhor.cy) + medial * 1.6 * ws
    const c2 = detectarCanal(im, { x0: Math.min(xL, xM), x1: Math.max(xL, xM), y0: melhor.cy + 2.8 * melhor.r, y1: im.h - 4 }, [0.6 * ws, 1.5 * ws])
    const yM = (d.proximal.y + d.distal.y) / 2
    if (c2 && c2.confianca >= diafise.confianca * 0.8 && Math.abs(Math.atan(c2.valor.b) - Math.atan(d.b)) <= (3 * Math.PI) / 180 && Math.abs(c2.valor.a + c2.valor.b * yM - eixoX(yM)) <= 0.3 * ws) canal = c2
  }
  if (!melhor) return { canal, aviso: 'nenhum círculo claro coerente acima e medial à diáfise', candidatos }
  const ref = refinarRaio(suave, melhor)
  return { cab: cabecaDeCandidato(melhor), cabRefinada: ref === melhor ? undefined : cabecaDeCandidato(ref), canal, candidatos }
}

/** Círculo de Kåsa (mínimos quadrados algébrico) por pontos. */
function circuloKasa(pts: Vec[]): { cx: number; cy: number; r: number } | undefined {
  let sx = 0, sy = 0
  for (const p of pts) { sx += p.x; sy += p.y }
  const mx = sx / pts.length, my = sy / pts.length
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0
  for (const p of pts) { const u = p.x - mx, v = p.y - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u }
  const det = suu * svv - suv * suv
  if (Math.abs(det) < 1e-9) return undefined
  const uc = (0.5 * (suuu + suvv) * svv - 0.5 * (svvv + svuu) * suv) / det, vc = (0.5 * (svvv + svuu) * suu - 0.5 * (suuu + suvv) * suv) / det
  return { cx: mx + uc, cy: my + vc, r: Math.sqrt(uc * uc + vc * vc + (suu + svv) / pts.length) }
}

/**
 * Raio refinado por dentro: o círculo achado tende a pegar o contorno do acetábulo (no gabarito, raio +19%).
 * Em cada um de 72 raios, a PRIMEIRA borda forte (claro dentro, escuro fora) a partir do centro, entre 0,55 e
 * 1,12 r; círculo nesses pontos, sem os que fogem dele. Só é usado se encolher pouco (75% a 98% do raio) e o
 * centro mexer menos de 0,2 r; senão fica o círculo original.
 */
export function refinarRaio(s: ImagemCinza, c: CandCabeca): CandCabeca {
  const amostra = (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y)
    if (x0 < 0 || y0 < 0 || x0 >= s.w - 1 || y0 >= s.h - 1) return NaN
    const fx = x - x0, fy = y - y0, i = y0 * s.w + x0
    return s.px[i] * (1 - fx) * (1 - fy) + s.px[i + 1] * fx * (1 - fy) + s.px[i + s.w] * (1 - fx) * fy + s.px[i + s.w + 1] * fx * fy
  }
  const pts: Vec[] = [], passo = Math.max(0.5, c.r / 40), d = Math.max(1.5, c.r * 0.06)
  for (let k = 0; k < 72; k++) {
    const a = (2 * Math.PI * k) / 72, ux = Math.cos(a), uy = Math.sin(a)
    const rs: number[] = [], gs: number[] = []
    for (let r = 0.55 * c.r; r <= 1.12 * c.r; r += passo) { rs.push(r); gs.push(amostra(c.cx + (r - d) * ux, c.cy + (r - d) * uy) - amostra(c.cx + (r + d) * ux, c.cy + (r + d) * uy)) }
    const gmax = Math.max(...gs.filter(Number.isFinite))
    if (!(gmax > 0.01)) continue
    for (let i = 1; i < gs.length - 1; i++) if (gs[i] >= 0.5 * gmax && gs[i] >= gs[i - 1] && gs[i] >= gs[i + 1]) { pts.push(vec(c.cx + rs[i] * ux, c.cy + rs[i] * uy)); break }
  }
  if (pts.length < 12) return c
  let usa = pts, ajuste: { cx: number; cy: number; r: number } | undefined
  for (let it = 0; it < 3; it++) {
    ajuste = circuloKasa(usa)
    if (!ajuste) return c
    const f = ajuste
    const res = pts.map((p) => Math.abs(Math.hypot(p.x - f.cx, p.y - f.cy) - f.r))
    const tol = Math.max(1.5, 2.5 * mediana(res))
    usa = pts.filter((_, i) => res[i] <= tol)
    if (usa.length < 10) return c
  }
  const f = ajuste!
  if (f.r / c.r < 0.75 || f.r / c.r > 0.98 || Math.hypot(f.cx - c.cx, f.cy - c.cy) > 0.2 * c.r) return c
  return { ...c, cx: f.cx, cy: f.cy, r: f.r, pts: usa }
}

function cabecaDeCandidato({ cx, cy, r, conf, pts, bordaSup, fenda }: CandCabeca): MarcoDetectado<CabecaDetectada> {
  const o = [...pts].sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx))
  const passo = Math.max(1, o.length / 10)
  const borda = Array.from({ length: Math.min(10, o.length) }, (_, i) => o[Math.floor(i * passo)])
  // confiança medida: média da concordância dos raios, da borda no arco superior e da fenda articular. Teto
  // "moderada" (0,65): a confirmação final é o par (plausibilidadeMarcos), não o círculo sozinho.
  const confianca = limitar((conf + bordaSup + fenda) / 3, 0, 0.65)
  const pc = (x: number) => Math.round(x * 100)
  return { valor: { centro: vec(cx, cy), raio: r, borda }, confianca, detalhe: `${pc(conf)}% dos raios com borda no círculo; arco superior ${pc(bordaSup)}% com borda e ${pc(fenda)}% com fenda articular` }
}

function reduzir(im: ImagemCinza, f: number): ImagemCinza {
  const w = Math.max(1, Math.round(im.w * f)), h = Math.max(1, Math.round(im.h * f)), px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xa = Math.floor(x / f), xb = Math.min(im.w, Math.floor((x + 1) / f)), ya = Math.floor(y / f), yb = Math.min(im.h, Math.floor((y + 1) / f))
    let s = 0, n = 0
    for (let yy = ya; yy < Math.max(ya + 1, yb); yy++) for (let xx = xa; xx < Math.max(xa + 1, xb); xx++) { s += im.px[yy * im.w + xx]; n++ }
    px[y * w + x] = s / n
  }
  return { w, h, px }
}

/**
 * Trocânter menor: ao longo da diáfise proximal, a borda medial do osso (maior queda de brilho indo para
 * medial a partir do eixo) e, abaixo do colo, a saliência medial mais destacada.
 */
export function detectarTrocanterMenor(im: ImagemCinza, cab: CabecaDetectada, canal: CanalDetectado, medial: number): MarcoDetectado<Vec> | undefined {
  const r = cab.raio
  const ys: number[] = [], ds: number[] = []
  for (let y = cab.centro.y + 1.1 * r; y <= cab.centro.y + 4.5 * r; y += Math.max(1, r / 12)) {
    const xa = canal.a + canal.b * y
    const xb = xa + medial * 2.2 * r
    const v = perfilHorizontal(im, y, Math.min(xa, xb), Math.max(xa, xb), 1)
    const ord = medial > 0 ? v : [...v].reverse() // do eixo para medial
    let queda = 0, k = -1
    for (let i = 2; i < ord.length - 2; i++) { const d = ord[i - 2] - ord[i + 2]; if (d > queda) { queda = d; k = i } }
    if (k < 0) continue
    ys.push(y); ds.push(k)
  }
  if (ds.length < 8) return undefined
  const dsS = ds.map((_, i) => mediana(ds.slice(Math.max(0, i - 2), i + 3)))
  // saliência: máximo local abaixo do primeiro mínimo (a reentrância entre o colo e o trocânter menor)
  let iMin = -1
  for (let i = 1; i < dsS.length - 1; i++) if (dsS[i] <= dsS[i - 1] && dsS[i] < dsS[i + 1]) { iMin = i; break }
  if (iMin < 0) return undefined
  let iMax = -1, vMax = -Infinity
  for (let i = iMin + 1; i < dsS.length; i++) if (dsS[i] > vMax) { vMax = dsS[i]; iMax = i }
  if (iMax < 0) return undefined
  const abaixo = dsS.slice(iMax + 1, iMax + 1 + Math.max(3, Math.round(ds.length / 6)))
  const proem = vMax - Math.min(dsS[iMin], abaixo.length ? Math.min(...abaixo) : dsS[iMin])
  // saliência pequena demais (nada achado) ou grande demais (a borda pulou para outra estrutura): sem marco
  if (proem < 0.06 * r || proem > 0.9 * r) return undefined
  const y = ys[iMax], x = canal.a + canal.b * y + medial * vMax
  // teto de confiança: é o marco mais difícil por perfis; nunca sai como "alta"
  const conf = limitar(proem / (0.35 * r), 0, 0.5)
  return { valor: vec(x, y), confianca: conf, detalhe: `saliência medial de ${(proem / r * 100).toFixed(0)}% do raio da cabeça` }
}

/**
 * Lágrimas: em cada lado, medial e um pouco abaixo do centro da cabeça, a borda inferior clara (claro em
 * cima, escuro embaixo) mais forte; os candidatos dos dois lados são pareados pela mesma altura relativa às
 * cabeças. Confiança limitada a "baixa/moderada": a lágrima é pequena e sobreposta a outras linhas. Janela
 * (fase 2): 0,2 a 1,9 raio medial e 0,35 a 1,7 raio abaixo do centro (no gabarito das 19 radiografias abertas a
 * lágrima fica 0,1 a 2,1 raios medial, mediana 0,9, e 0,55 a 1,9 abaixo, mediana 1,0).
 */
export function detectarLagrimas(im: ImagemCinza, cD: CabecaDetectada, cE: CabecaDetectada): MarcoDetectado<{ D: Vec; E: Vec }> | undefined {
  const s = suavizar(suavizar(im))
  const cand = (c: CabecaDetectada, medial: number) => {
    const r = c.raio, out: { p: Vec; v: number }[] = []
    const xa = c.centro.x + medial * 0.2 * r, xb = c.centro.x + medial * 1.9 * r
    const passo = Math.max(1, Math.round(r / 25))
    for (let y = c.centro.y + 0.35 * r; y <= c.centro.y + 1.7 * r; y += passo)
      for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x += passo) {
        const d = Math.max(2, r * 0.06)
        const v = pix(s, x, y - d) - pix(s, x, y + d)
        if (v > 0) out.push({ p: vec(x, y), v })
      }
    out.sort((a, b) => b.v - a.v)
    const sel: { p: Vec; v: number }[] = []
    for (const o of out) { if (sel.every((q) => dist(q.p, o.p) > 0.2 * r)) sel.push(o); if (sel.length >= 6) break }
    return sel
  }
  // lado D do paciente = cabeça da esquerda da imagem (medial = +x); E: medial = −x
  const lD = cand(cD, +1), lE = cand(cE, -1)
  if (!lD.length || !lE.length) return undefined
  const r = (cD.raio + cE.raio) / 2, dyCab = cE.centro.y - cD.centro.y
  let melhor: { a: Vec; b: Vec; s: number; va: number; vb: number } | undefined
  for (const a of lD) for (const b of lE) {
    const s = a.v + b.v - 0.05 * Math.abs((b.p.y - a.p.y) - dyCab) / r
    if (!melhor || s > melhor.s) melhor = { a: a.p, b: b.p, s, va: a.v, vb: b.v }
  }
  if (!melhor) return undefined
  const simetria = 1 - limitar(Math.abs((melhor.b.y - melhor.a.y) - dyCab) / (0.5 * r), 0, 1)
  const forca = limitar(Math.min(melhor.va, melhor.vb) / 0.08, 0, 1)
  const conf = limitar(0.5 * simetria * forca + 0.1, 0, 0.5)
  return { valor: { D: melhor.a, E: melhor.b }, confianca: conf, detalhe: 'borda inferior clara medial ao acetábulo, pareada entre os lados' }
}

// ------------------------------------------------------------------ detector clássico

/** Detector clássico CRU, sem o filtro de plausibilidade (para diagnóstico e testes). Use `detectorClassico`. */
export const detectorClassicoBruto: DetectorMarcosATQ = {
  id: 'classico-v1',
  nome: 'Leitura clássica da imagem (sem rede neural)',
  async detectar({ imagem: im, escala }): Promise<ResultadoMarcos> {
    const r: ResultadoMarcos = { detector: 'classico-v1', cabeca: {}, trocanterMenor: {}, canal: {}, avisos: [] }
    const volta = (p: Vec) => vec(p.x / escala, p.y / escala)
    const cabecas: Partial<Record<Lado, MarcoDetectado<CabecaDetectada>>> = {}
    const suave = suavizar(im)
    const leituras = { D: detectarCabecaECanal(im, 'D', suave), E: detectarCabecaECanal(im, 'E', suave) }
    // raio refinado só quando os DOIS lados refinam (o par fica comparável); a regra de sanidade continua
    // conferindo o círculo lido (circuloLido), e trocânter e lágrimas também partem dele
    const refina = !!(leituras.D.cabRefinada && leituras.E.cabRefinada)
    for (const lado of ['D', 'E'] as Lado[]) {
      const nomeL = lado === 'D' ? 'direit' : 'esquerd'
      const { cab: c, canal, aviso } = leituras[lado]
      if (!c) { r.avisos.push(`Cabeça femoral ${nomeL}a não reconhecida (${aviso ?? 'sem círculo'}).`); if (canal) r.canal[lado] = { ...canal, valor: mapearCanal(canal.valor, escala) }; continue }
      cabecas[lado] = c
      if (canal) {
        r.canal[lado] = { ...canal, valor: mapearCanal(canal.valor, escala) }
        const tm = detectarTrocanterMenor(im, c.valor, canal.valor, sinalMedial(lado))
        if (tm) r.trocanterMenor[lado] = { ...tm, valor: volta(tm.valor) }
        else r.avisos.push(`Trocânter menor ${nomeL}o não reconhecido.`)
      } else r.avisos.push(`Canal femoral ${nomeL}o: poucos perfis válidos (a diáfise precisa aparecer na imagem).`)
      const f = refina ? leituras[lado].cabRefinada! : c
      r.cabeca[lado] = { ...f, valor: { centro: volta(f.valor.centro), raio: f.valor.raio / escala, borda: f.valor.borda.map(volta), ...(refina ? { circuloLido: { centro: volta(c.valor.centro), raio: c.valor.raio / escala } } : {}) } }
    }
    if (cabecas.D && cabecas.E) {
      const l = detectarLagrimas(im, cabecas.D.valor, cabecas.E.valor)
      if (l) r.lagrimas = { ...l, valor: { D: volta(l.valor.D), E: volta(l.valor.E) } }
      else r.avisos.push('Lágrimas não reconhecidas.')
    }
    return r
  },
}

/** Nome de cada marco no relatório (o mesmo usado por aplicarLeitura). */
const NOME_MARCO: Record<ChaveMarco, string> = {
  cabecaD: 'Cabeça femoral direita (centro e contorno)', cabecaE: 'Cabeça femoral esquerda (centro e contorno)',
  canalD: 'Eixo do canal femoral direito', canalE: 'Eixo do canal femoral esquerdo',
  trocanterD: 'Trocânter menor direito', trocanterE: 'Trocânter menor esquerdo', lagrimas: 'Lágrimas e linha bilágrima',
}

/**
 * Passa a leitura pela regra de sanidade (nucleo/plausibilidadeMarcos): marco reprovado SAI do resultado e vai
 * para `descartados` com o motivo; aceito fica com a confiança ajustada. `mmPorPx` = null sem calibração.
 * Não mede nada de novo: só impede que um marco absurdo seja colocado.
 */
export function filtrarPlausiveis(r: ResultadoMarcos, dims: { w: number; h: number }, mmPorPx: number | null): ResultadoMarcos {
  const v = avaliarPlausibilidade({
    cabeca: Object.fromEntries((['D', 'E'] as Lado[]).filter((l) => r.cabeca[l]).map((l) => { const v = r.cabeca[l]!.valor, k = v.circuloLido ?? v; return [l, { centro: k.centro, raio: k.raio, confianca: r.cabeca[l]!.confianca }] })),
    canal: Object.fromEntries((['D', 'E'] as Lado[]).filter((l) => r.canal[l]).map((l) => [l, { ...r.canal[l]!.valor, confianca: r.canal[l]!.confianca, larguraDiafise: r.canal[l]!.valor.perfis.length ? mediana(r.canal[l]!.valor.perfis.map((p) => p.c2 - p.c1)) : undefined }])),
    lagrimas: r.lagrimas && { ...r.lagrimas.valor, confianca: r.lagrimas.confianca },
    trocanterMenor: Object.fromEntries((['D', 'E'] as Lado[]).filter((l) => r.trocanterMenor[l]).map((l) => [l, { ponto: r.trocanterMenor[l]!.valor, confianca: r.trocanterMenor[l]!.confianca }])),
  }, dims, mmPorPx)
  const out: ResultadoMarcos = { ...r, cabeca: {}, canal: {}, trocanterMenor: {}, lagrimas: undefined, avisos: [...r.avisos], dimensoes: dims, descartados: [...(r.descartados ?? [])] }
  const passa = <T,>(chave: ChaveMarco, m: MarcoDetectado<T> | undefined): MarcoDetectado<T> | undefined => {
    if (!m) return undefined
    const x = v[chave]
    if (!x || x.aceito) return x ? { ...m, confianca: x.confiancaAjustada, detalhe: x.motivo === 'sem a outra cabeça para conferir' && !m.detalhe.includes(x.motivo) ? `${m.detalhe}; ${x.motivo}` : m.detalhe } : m
    out.descartados!.push({ marco: NOME_MARCO[chave], confianca: m.confianca, motivo: x.motivo })
    return undefined
  }
  for (const l of ['D', 'E'] as Lado[]) {
    const c = passa(`cabeca${l}`, r.cabeca[l]); if (c) out.cabeca[l] = c
    const n = passa(`canal${l}`, r.canal[l]); if (n) out.canal[l] = n
    const t = passa(`trocanter${l}`, r.trocanterMenor[l]); if (t) out.trocanterMenor[l] = t
  }
  out.lagrimas = passa('lagrimas', r.lagrimas)
  return out
}

/**
 * Detector usado pela tela: o clássico com a saída passada pela regra de sanidade (mesma interface). Sem
 * escala aqui (a calibração é do plano): aplicarLeitura confere de novo o raio em mm quando houver escala.
 */
export const detectorClassico: DetectorMarcosATQ = {
  id: 'classico-v1',
  nome: 'Leitura clássica da imagem (sem rede neural), com regra de sanidade',
  async detectar(e: EntradaDeteccao): Promise<ResultadoMarcos> {
    const r = await detectorClassicoBruto.detectar(e)
    return filtrarPlausiveis(r, { w: e.imagem.w / e.escala, h: e.imagem.h / e.escala }, null)
  },
}

function mapearCanal(c: CanalDetectado, escala: number): CanalDetectado {
  const p = (q: PerfilCanal): PerfilCanal => ({ y: q.y / escala, e1: q.e1 / escala, e2: q.e2 / escala, centro: q.centro / escala, largura: q.largura / escala, contraste: q.contraste, c1: q.c1 / escala, c2: q.c2 / escala })
  return { a: c.a / escala, b: c.b, proximal: vec(c.proximal.x / escala, c.proximal.y / escala), distal: vec(c.distal.x / escala, c.distal.y / escala), perfis: c.perfis.map(p), validos: c.validos, total: c.total, istmo: c.istmo && p(c.istmo) }
}

// ------------------------------------------------------------------ aplicar ao plano

/** Largura (mm) do contorno da haste do catálogo na profundidade `y` (mm, referencial local). */
export function larguraContornoMm(contorno: Vec[], y: number): number | undefined {
  const xs: number[] = []
  for (let i = 0; i < contorno.length; i++) {
    const p = contorno[i], q = contorno[(i + 1) % contorno.length]
    if ((p.y - y) * (q.y - y) <= 0 && p.y !== q.y) xs.push(p.x + ((y - p.y) / (q.y - p.y)) * (q.x - p.x))
  }
  return xs.length >= 2 ? Math.max(...xs) - Math.min(...xs) : undefined
}

/**
 * Tamanho da haste pela largura do canal: para cada tamanho do catálogo, a pose vem de sugerirHaste (regra
 * existente: centro protético na altura do centro nativo); o tamanho escolhido é o MAIOR cujo contorno, em
 * cada perfil do canal que a haste alcança, não passa da largura medida entre as corticais. Só geometria.
 */
export function escolherTamanhoPeloCanal(plano: Plano, canal: CanalDetectado, base: Omit<PoseHaste, 'origem' | 'angulo' | 'tamanho'>):
  { pose: PoseHaste; comparados: number; folgaMm?: number; cabeNenhum: boolean } {
  const k = plano.calibracao.mmPorPx
  let escolhido: { pose: PoseHaste; comparados: number; folgaMm?: number } | undefined, menor: { pose: PoseHaste; comparados: number } | undefined
  for (const t of modeloHaste(base.modelo).tamanhos) {
    const pose = sugerirHaste(plano, { ...base, tamanho: t.rotulo })
    const inv = inverter(matrizHaste(pose, plano.lado, plano.calibracao))
    const { t: tam } = tamanhoHaste(pose)
    let ok = true, n = 0, folga = Infinity
    for (const p of canal.perfis) {
      const loc = aplicar(inv, vec(p.centro, p.y))
      if (loc.y < 0 || loc.y > tam.ponta.y - 4) continue
      const lh = larguraContornoMm(tam.contorno, loc.y); if (lh === undefined) continue
      const cos = Math.abs(ponto(unit(vec(-Math.sin((pose.angulo * Math.PI) / 180), Math.cos((pose.angulo * Math.PI) / 180))), vec(0, 1)))
      const lc = p.largura * k * cos
      n++; folga = Math.min(folga, lc - lh)
      if (lh > lc) ok = false
    }
    if (!menor) menor = { pose, comparados: n }
    if (ok && n >= 2) escolhido = { pose, comparados: n, folgaMm: folga }
  }
  if (escolhido) return { ...escolhido, cabeNenhum: false }
  return { pose: menor!.pose, comparados: menor!.comparados, cabeNenhum: true }
}

export interface ItemRelatorio { marco: string; confianca: number; detalhe: string; aplicado: boolean }
export interface ResultadoAplicacao { plano: Plano; itens: ItemRelatorio[]; avisos: string[]; mudou: boolean }

/**
 * Leva a leitura para uma CÓPIA do plano: marcos com confiança ≥ CONFIANCA_MINIMA substituem os anteriores;
 * com imagem calibrada e cabeça e canal do lado operado, a cúpula (sugerirCupula) e a haste (sugerirHaste +
 * tamanho pelo canal) são posicionadas. Itens bloqueados (🔒) não mudam.
 */
export function aplicarLeitura(original: Plano, leitura: ResultadoMarcos): ResultadoAplicacao {
  // com as dimensões da imagem, a regra de sanidade roda de novo, agora com a escala do plano (raio em mm)
  const r = leitura.dimensoes ? filtrarPlausiveis(leitura, leitura.dimensoes, original.calibracao.metodo === 'nenhuma' ? null : original.calibracao.mmPorPx) : leitura
  const p: Plano = structuredClone(original)
  const itens: ItemRelatorio[] = []
  const avisos = [...r.avisos]
  const nome = (l: Lado, f = true) => (l === 'D' ? (f ? 'direita' : 'direito') : (f ? 'esquerda' : 'esquerdo'))
  const usa = (c: number) => c >= CONFIANCA_MINIMA
  for (const l of ['D', 'E'] as Lado[]) {
    const c = r.cabeca[l]
    if (c) { const ap = usa(c.confianca); if (ap) p.marcos[l].bordaCabeca = c.valor.borda; itens.push({ marco: `Cabeça femoral ${nome(l)} (centro e contorno)`, confianca: c.confianca, detalhe: c.detalhe, aplicado: ap }) }
    const cn = r.canal[l]
    if (cn) {
      const ap = usa(cn.confianca)
      if (ap) {
        p.marcos[l].eixoProximal = cn.valor.proximal; p.marcos[l].eixoDistal = cn.valor.distal
        const ist = cn.valor.istmo, sm = sinalMedial(l)
        if (ist) { const a = vec(ist.e1, ist.y), b = vec(ist.e2, ist.y); const [m, la] = sm > 0 ? [b, a] : [a, b]; p.marcos[l].canalIstmoM = m; p.marcos[l].canalIstmoL = la }
      }
      itens.push({ marco: `Eixo do canal femoral ${nome(l, false)}`, confianca: cn.confianca, detalhe: cn.detalhe, aplicado: ap })
    }
    const tm = r.trocanterMenor[l]
    if (tm) { const ap = usa(tm.confianca); if (ap) p.marcos[l].trocanterMenor = tm.valor; itens.push({ marco: `Trocânter menor ${nome(l, false)}`, confianca: tm.confianca, detalhe: tm.detalhe, aplicado: ap }) }
  }
  // descartados pela regra de sanidade: no relatório como "marque à mão", sem tocar no plano (sem repetir o mesmo marco)
  const vistos = new Set<string>()
  for (const d of r.descartados ?? []) {
    const chave = d.marco + d.motivo
    if (vistos.has(chave)) continue
    vistos.add(chave)
    itens.push({ marco: d.marco, confianca: d.confianca, detalhe: d.motivo, aplicado: false })
  }
  if (r.lagrimas) {
    const ap = usa(r.lagrimas.confianca)
    if (ap) { p.marcos.lagrimaD = r.lagrimas.valor.D; p.marcos.lagrimaE = r.lagrimas.valor.E }
    itens.push({ marco: 'Lágrimas e linha bilágrima', confianca: r.lagrimas.confianca, detalhe: r.lagrimas.detalhe, aplicado: ap })
  }
  // implantes: só com escala (o tamanho depende dela) e com a cabeça e o canal do lado operado aplicados
  const lo = p.lado, cab = r.cabeca[lo], can = r.canal[lo]
  if (p.calibracao.metodo === 'nenhuma') avisos.push('Imagem sem calibração: marcos sugeridos, mas cúpula e haste não foram posicionadas (o tamanho depende da escala). Calibre e toque de novo.')
  else if (!p.marcos.lagrimaD || !p.marcos.lagrimaE) avisos.push('Sem as duas lágrimas no plano: cúpula e haste não foram posicionadas. Marque as lágrimas e posicione no passo Implante.')
  else if (!cab || !usa(cab.confianca) || !can || !usa(can.confianca)) avisos.push(`Sem cabeça e canal confiáveis do lado operado (${nome(lo)}): cúpula e haste não foram posicionadas.`)
  else {
    try {
      if (!p.bloqueios.cupula) {
        const mod = p.cupula?.modelo
        p.cupula = { ...sugerirCupula(p, mod), inclinacao: p.cupula?.inclinacao ?? 40 }
        itens.push({ marco: 'Cúpula no centro de rotação lido', confianca: cab.confianca, detalhe: `tamanho ${p.cupula.tamanho} pelo diâmetro da cabeça (regra existente)`, aplicado: true })
      }
      if (!p.bloqueios.haste) {
        const base = { modelo: p.haste?.modelo ?? 'edu-haste-conica-132', variante: p.haste?.variante ?? 'std' as const, colo: p.haste?.colo ?? 0, cabecaMm: p.haste?.cabecaMm ?? 32 }
        const t = escolherTamanhoPeloCanal(p, can.valor, base)
        p.haste = t.pose
        const ist = can.valor.istmo
        itens.push({
          marco: `Haste femoral: eixo do canal, altura pelo centro de rotação, tamanho ${t.pose.tamanho}`,
          // sem tamanho que caiba, o tamanho é só o menor do catálogo: a confiança do conjunto cai
          confianca: t.cabeNenhum ? Math.min(can.confianca, 0.3) : Math.min(can.confianca, cab.confianca),
          detalhe: t.cabeNenhum
            ? `nenhum tamanho coube na largura medida em ${t.comparados} perfis: ficou o menor; confira o canal`
            : `maior tamanho que cabe entre as corticais em ${t.comparados} perfis${ist ? `; istmo ≈ ${(ist.largura * p.calibracao.mmPorPx).toFixed(1).replace('.', ',')} mm` : ''}`,
          aplicado: true,
        })
      }
    } catch (e) { avisos.push((e as Error).message) }
  }
  const mudou = JSON.stringify(p) !== JSON.stringify(original)
  return { plano: p, itens, avisos, mudou }
}

