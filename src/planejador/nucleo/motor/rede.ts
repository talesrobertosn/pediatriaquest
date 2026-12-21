/**
 * Parte pura do provedor "Rede no aparelho" do Medir sozinho (v2/motor/rede.ts e rede.worker.ts): prepara a imagem
 * para uma rede de segmentação no formato do SegFormer (entrada [1, 3, L, L] normalizada pelo ImageNet, saída
 * `logits` [1, C, h, w]) e transforma a máscara em marcos sugeridos, no contrato de contrato.ts.
 *
 * Propõe o EIXO DA DIÁFISE femoral na pelve AP (diafA/diafB do lado esquerdo da imagem, diafCA/diafCB do direito)
 * e, com a rede de pelve nova (U-Net, saídas `logits` e `pontos`), a CABEÇA femoral (cabecaA/cabecaB, cabecaCA/cabecaCB:
 * duas bordas opostas, o meio é o centro), com abstenção severa (cabecaDaRede). A rede antiga (pelvitect-seg) errava a
 * cabeça em adulto (docs/planejador/IA-AVALIACAO.md).
 * A confiança nunca passa de "moderada": tudo pede conferência da pessoa, ponto a ponto.
 */
import type { Vec } from '../geometria'
import { LIMIAR_ALTA, type MarcoSugerido } from './contrato'

export const MEDIA_IMAGENET = [0.485, 0.456, 0.406] as const
export const DESVIO_IMAGENET = [0.229, 0.224, 0.225] as const

/** RGBA (w × h) → Float32 CHW [3, L, L], redimensionada (bilinear, cantos alinhados ao centro do pixel) e normalizada. */
export function preprocessar(rgba: Uint8ClampedArray, w: number, h: number, lado = 512): Float32Array {
  const out = new Float32Array(3 * lado * lado)
  const sx = w / lado, sy = h / lado
  for (let y = 0; y < lado; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0
    for (let x = 0; x < lado; x++) {
      const fx = Math.min(w - 1, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0
      for (let c = 0; c < 3; c++) {
        const v = (1 - ty) * ((1 - tx) * rgba[4 * (y0 * w + x0) + c] + tx * rgba[4 * (y0 * w + x1) + c]) +
          ty * ((1 - tx) * rgba[4 * (y1 * w + x0) + c] + tx * rgba[4 * (y1 * w + x1) + c])
        out[c * lado * lado + y * lado + x] = (v / 255 - MEDIA_IMAGENET[c]) / DESVIO_IMAGENET[c]
      }
    }
  }
  return out
}

export interface SaidaRede { logits: Float32Array; c: number; h: number; w: number }

/** Classe de maior escore em cada pixel e a probabilidade (softmax) dela. */
export function argmax(s: SaidaRede): { classe: Uint8Array; prob: Float32Array } {
  const n = s.h * s.w, classe = new Uint8Array(n), prob = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let mx = -Infinity, k = 0
    for (let c = 0; c < s.c; c++) { const v = s.logits[c * n + i]; if (v > mx) { mx = v; k = c } }
    let soma = 0
    for (let c = 0; c < s.c; c++) soma += Math.exp(s.logits[c * n + i] - mx)
    classe[i] = k; prob[i] = 1 / soma
  }
  return { classe, prob }
}

/** Maior componente conexa (4-vizinhança) de uma classe; devolve os índices dos pixels. */
export function maiorComponente(classe: Uint8Array, w: number, h: number, alvo: number): number[] {
  const visto = new Uint8Array(w * h)
  let melhor: number[] = []
  for (let i = 0; i < w * h; i++) {
    if (classe[i] !== alvo || visto[i]) continue
    const comp: number[] = [], pilha = [i]
    visto[i] = 1
    while (pilha.length) {
      const j = pilha.pop()!, x = j % w, y = (j - x) / w
      comp.push(j)
      for (const [xx, yy] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
        const k = yy * w + xx
        if (!visto[k] && classe[k] === alvo) { visto[k] = 1; pilha.push(k) }
      }
    }
    if (comp.length > melhor.length) melhor = comp
  }
  return melhor
}

/** Todas as componentes conexas (4-vizinhança) de uma classe, com os índices dos pixels. */
export function componentes(classe: Uint8Array, w: number, h: number, alvo: number): number[][] {
  const visto = new Uint8Array(w * h), todas: number[][] = []
  for (let i = 0; i < w * h; i++) {
    if (classe[i] !== alvo || visto[i]) continue
    const comp: number[] = [], pilha = [i]
    visto[i] = 1
    while (pilha.length) {
      const j = pilha.pop()!, x = j % w, y = (j - x) / w
      comp.push(j)
      for (const [xx, yy] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue
        const k = yy * w + xx
        if (!visto[k] && classe[k] === alvo) { visto[k] = 1; pilha.push(k) }
      }
    }
    todas.push(comp)
  }
  return todas
}

/**
 * De que lado da imagem fica cada conjunto de IDs (A = o "de lá", C = o contralateral), pelas posições dos marcos dele
 * (px da imagem lida). Com as duas referências, só vale se estão separadas em ≥ 0,1 da largura; com uma só, pela metade
 * da imagem; sem nenhuma, nada (a rede se abstém). O colo-femur põe cabecaA/B à direita, por isso o lado não é fixo.
 */
export function ladosDosConjuntos(rA: Vec | undefined, rC: Vec | undefined, W: number): { A?: 'esq' | 'dir'; C?: 'esq' | 'dir' } {
  const l: { A?: 'esq' | 'dir'; C?: 'esq' | 'dir' } = {}
  if (rA && rC) {
    if (Math.abs(rA.x - rC.x) >= 0.1 * W) { l.A = rA.x < rC.x ? 'esq' : 'dir'; l.C = rA.x < rC.x ? 'dir' : 'esq' }
  } else if (rA || rC) l[rA ? 'A' : 'C'] = (rA ?? rC)!.x < W / 2 ? 'esq' : 'dir'
  return l
}

/** Fração da maior componente a partir da qual outra região da mesma classe já é "do tamanho de uma cabeça". */
export const FRACAO_AMBIGUA = 0.3

export interface Eixo { centro: Vec; dir: Vec; yMin: number; yMax: number; conf: number }

/**
 * Eixo da diáfise de uma mancha de fêmur proximal: a reta (mínimos quadrados, componente principal) pelos pontos
 * médios de cada linha da METADE DE BAIXO da mancha, onde ela já é só diáfise. Coordenadas em px da imagem (W × H).
 */
export function eixoDaMancha(pix: number[], s: SaidaRede, prob: Float32Array, W: number, H: number): Eixo | null {
  if (pix.length < 8) return null
  const porLinha = new Map<number, { soma: number; n: number }>()
  let yMin = Infinity, yMax = -Infinity, conf = 0
  for (const j of pix) {
    const x = j % s.w, y = (j - x) / s.w
    const l = porLinha.get(y) ?? { soma: 0, n: 0 }
    l.soma += x; l.n++; porLinha.set(y, l)
    yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); conf += prob[j]
  }
  const meio = (yMin + yMax) / 2, sx = W / s.w, sy = H / s.h
  const pts = [...porLinha].filter(([y]) => y >= meio).map(([y, l]) => ({ x: (l.soma / l.n + 0.5) * sx, y: (y + 0.5) * sy }))
  if (pts.length < 4) return null
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length
  let sxx = 0, sxy = 0, syy = 0
  for (const p of pts) { const dx = p.x - cx, dy = p.y - cy; sxx += dx * dx; sxy += dx * dy; syy += dy * dy }
  // direção principal da matriz 2×2 de covariância, apontando para baixo (y crescente)
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy)
  let dir = { x: Math.cos(ang), y: Math.sin(ang) }
  if (Math.abs(dir.y) < 0.5) dir = { x: -dir.y, y: dir.x } // a diáfise é vertical na pelve AP: fica a direção longa
  if (dir.y < 0) dir = { x: -dir.x, y: -dir.y }
  return { centro: { x: cx, y: cy }, dir, yMin: (meio + 0.5) * sy, yMax: (yMax + 0.5) * sy, conf: conf / pix.length }
}

/** O ponto do eixo na altura y. */
const naAltura = (e: Eixo, y: number): Vec => ({ x: e.centro.x + (e.dir.x / e.dir.y) * (y - e.centro.y), y })

/** Mapas de calor da rede nova (`pontos` [1, K, h, w], em logit); opcional: sem eles a cabeça sai só pela mancha. */
export interface PontosRede { dados: Float32Array; k: number; h: number; w: number }

export const sigmoide = (x: number): number => 1 / (1 + Math.exp(-x))

export const LIM_CONF_CABECA = 0.9
export const LIM_PICO_CABECA = 0.5
export const DIAM_CABECA_MM = [38, 60] as const
/** Sem mm/px: pelve inteira (as duas cabeças achadas) 0,07 a 0,18 da largura; uma cabeça só (recorte), só o mínimo. */
export const DIAM_CABECA_REL_DUAS = [0.07, 0.18] as const
export const DIAM_CABECA_REL_UMA = [0.07, Infinity] as const
/** Razão de diâmetro D/E aceita quando as duas cabeças são propostas. */
export const RAZAO_CABECA = [0.8, 1.25] as const
/** Canais de `pontos` com o centro da cabeça: 4 = D (classe 9), 5 = E (classe 10). D do PelviSet = esquerda da imagem. */
export const CANAL_CENTRO_CABECA: Record<number, number> = { 9: 4, 10: 5 }

export interface CabecaProposta { centro: Vec; raio: number; diam: number; a: Vec; b: Vec; conf: number; pico: number | null }
export type ResultadoCabeca = { ok: true; cabeca: CabecaProposta } | { ok: false; motivo: string }

/**
 * Cabeça femoral de uma mancha (classe 9 ou 10): centro no pico do mapa de calor dentro da mancha (ou no centróide,
 * sem `pontos`), diâmetro pela área (círculo equivalente). Abstém-se (ok:false) se: confiança média da mancha < 0,90;
 * pico < 0,5; diâmetro fora de 38 a 60 mm (com `mmPx`) ou de 0,08 a 0,16 da largura da imagem (sem escala); ou a
 * mancha toca a borda da imagem. `lateral` = +1 se o lado externo (lateral) do paciente é a direita da imagem, −1 se
 * é a esquerda: cabecaA é a borda superolateral e cabecaB a oposta.
 */
export function cabecaDaMancha(pix: number[], s: SaidaRede, prob: Float32Array, W: number, H: number, lateral: 1 | -1,
  pontos?: PontosRede | null, mmPx?: number, canal?: number, duas = false): ResultadoCabeca {
  if (pix.length < 16) return { ok: false, motivo: 'mancha da cabeça pequena demais' }
  const sx = W / s.w, sy = H / s.h
  const mask = new Uint8Array(s.w * s.h)
  let conf = 0, cx = 0, cy = 0, toca = false
  for (const j of pix) {
    const x = j % s.w, y = (j - x) / s.w
    mask[j] = 1; conf += prob[j]; cx += x + 0.5; cy += y + 0.5
    if (x === 0 || y === 0 || x === s.w - 1 || y === s.h - 1) toca = true
  }
  conf /= pix.length; cx = (cx / pix.length) * sx; cy = (cy / pix.length) * sy
  if (conf < LIM_CONF_CABECA) return { ok: false, motivo: 'a mancha da cabeça não é segura o bastante' }
  if (toca) return { ok: false, motivo: 'a cabeça toca a borda da imagem' }
  const diam = 2 * Math.sqrt((pix.length * sx * sy) / Math.PI)
  if (mmPx && mmPx > 0) {
    const mm = diam * mmPx
    if (mm < DIAM_CABECA_MM[0] || mm > DIAM_CABECA_MM[1]) return { ok: false, motivo: `diâmetro da cabeça fora do esperado (${Math.round(mm)} mm)` }
  } else {
    const rel = diam / W, lim = duas ? DIAM_CABECA_REL_DUAS : DIAM_CABECA_REL_UMA
    if (rel < lim[0] || rel > lim[1]) return { ok: false, motivo: 'diâmetro da cabeça fora do esperado para a imagem' }
  }
  let centro: Vec = { x: cx, y: cy }, pico: number | null = null
  // só o canal do lado (4 = D, 5 = E) dentro da mancha: a trirradiada e o teto do acetábulo puxariam o pico
  if (pontos && canal !== undefined && canal < pontos.k) {
    let mx = -Infinity, px = 0, py = 0
    for (const c of [canal]) for (let y = 0; y < pontos.h; y++) for (let x = 0; x < pontos.w; x++) {
      const lx = Math.min(s.w - 1, Math.floor(((x + 0.5) * s.w) / pontos.w)), ly = Math.min(s.h - 1, Math.floor(((y + 0.5) * s.h) / pontos.h))
      if (!mask[ly * s.w + lx]) continue
      const v = pontos.dados[c * pontos.h * pontos.w + y * pontos.w + x]
      if (v > mx) { mx = v; px = x; py = y }
    }
    // `pontos` sai em LOGIT: a sigmoide dá a probabilidade, que é o que se compara com 0,5
    mx = sigmoide(mx)
    if (!(mx >= LIM_PICO_CABECA)) return { ok: false, motivo: 'o mapa de calor não marca a cabeça com firmeza' }
    pico = mx; centro = { x: ((px + 0.5) / pontos.w) * W, y: ((py + 0.5) / pontos.h) * H }
  }
  const r = diam / 2, d = Math.SQRT1_2
  const a = { x: centro.x + lateral * d * r, y: centro.y - d * r }
  return { ok: true, cabeca: { centro, raio: r, diam, a, b: { x: 2 * centro.x - a.x, y: 2 * centro.y - a.y }, conf, pico } }
}

export const MOTIVO_CABECA = 'Rede no aparelho (experimental): borda da cabeça pela mancha e pelo pico do mapa de calor. Confira.'
export const MOTIVO_REDE = 'Rede no aparelho (experimental): eixo pelo meio da diáfise que ela segmentou. Confira.'

/**
 * Marcos sugeridos a partir da saída da rede. `classesFemur`: as classes do fêmur proximal (pelvitect-seg: 11 e 12).
 * O lado vem da posição na imagem (esquerda/direita), não do rótulo da classe, para não depender da convenção D/E.
 * Só sai marco que o caso usa (`ids`). Confiança limitada abaixo de "alta".
 */
export function marcosDaRede(s: SaidaRede, W: number, H: number, ids: string[], classesFemur = [11, 12],
  extra: { pontos?: PontosRede | null; mmPx?: number; classesCabeca?: number[]; /** posição (px da imagem lida) de cada conjunto de IDs da cabeça, para saber o lado: A = cabecaA/B, C = cabecaCA/CB */ refs?: { A?: Vec; C?: Vec; /** marcos da diáfise (diafA/B e diafCA/CB); sem eles, vale a referência da cabeça */ DA?: Vec; DC?: Vec } } = {}): MarcoSugerido[] {
  const { classe, prob } = argmax(s)
  const eixos = classesFemur.map((c) => eixoDaMancha(maiorComponente(classe, s.w, s.h, c), s, prob, W, H)).filter((e): e is Eixo => !!e)
  const out: MarcoSugerido[] = []
  const ladosD = ladosDosConjuntos(extra.refs?.DA ?? extra.refs?.A, extra.refs?.DC ?? extra.refs?.C, W)
  for (const [conj, a, b] of [['A', 'diafA', 'diafB'], ['C', 'diafCA', 'diafCB']] as const) {
    if (!ids.includes(a) && !ids.includes(b)) continue
    const lado = ladosD[conj]
    const doLado = lado ? eixos.filter((e) => (e.centro.x < W / 2) === (lado === 'esq')) : []
    const e = doLado.length === 1 ? doLado[0] : null
    const falta = lado ? 'a rede não achou um fêmur só deste lado' : 'a rede não sabe de que lado da imagem está esta diáfise'
    const conf = e ? Math.min(LIMIAR_ALTA - 0.01, e.conf) : 0
    const alt = e ? [e.yMin + 0.15 * (e.yMax - e.yMin), e.yMin + 0.9 * (e.yMax - e.yMin)] : []
    if (ids.includes(a)) out.push(e ? { id: a, p: naAltura(e, alt[0]), confianca: conf, motivo: MOTIVO_REDE } : { id: a, p: null, confianca: 0, motivo: falta })
    if (ids.includes(b)) out.push(e ? { id: b, p: naAltura(e, alt[1]), confianca: conf, motivo: MOTIVO_REDE } : { id: b, p: null, confianca: 0, motivo: falta })
  }
  // cabeça: só se o caso a usa; a mancha vai para o conjunto de IDs que está do mesmo lado da imagem (classes 9 e 10)
  const conjuntos = [['A', 'cabecaA', 'cabecaB'], ['C', 'cabecaCA', 'cabecaCB']] as const
  if (conjuntos.some(([, a, b]) => ids.includes(a) || ids.includes(b))) {
    const vazioDe = (a: string, b: string, motivo: string) => { for (const id of [a, b]) if (ids.includes(id)) out.push({ id, p: null, confianca: 0, motivo }) }
    // cada conjunto fica no lado da imagem onde estão os marcos dele (colo-femur põe cabecaA/B à direita)
    const lados = ladosDosConjuntos(extra.refs?.A, extra.refs?.C, W)
    // regiões da mesma classe: mais de uma do tamanho de uma cabeça = ambíguo, a classe inteira se abstém
    const ambigua = new Set<number>()
    const manchas = (extra.classesCabeca ?? [9, 10]).flatMap((c) => {
      const cs = componentes(classe, s.w, s.h, c).sort((p, q) => q.length - p.length)
      if (!cs.length) return []
      if (cs.length > 1 && cs[1].length >= FRACAO_AMBIGUA * cs[0].length) { ambigua.add(c); return [] }
      return [cs[0]]
    }).map((m) => ({ m, x: (m.reduce((t, j) => t + (j % s.w), 0) / m.length + 0.5) * (W / s.w) }))
    const res: Partial<Record<'esq' | 'dir', { r: CabecaProposta; a: string; b: string; vazio: (m: string) => void }>> = {}
    // pelve inteira = achou cabeça nos dois lados; um recorte de um quadril só tem uma (classe ambígua conta como achada)
    const duas = ambigua.size > 0 || (['esq', 'dir'] as const).every((l) => manchas.filter((q) => (q.x < W / 2) === (l === 'esq')).length === 1)
    for (const [conj, a, b] of conjuntos) {
      if (!ids.includes(a) && !ids.includes(b)) continue
      const lado = lados[conj]
      const vazio = (motivo: string) => vazioDe(a, b, motivo)
      if (!lado) { vazio('a rede não sabe de que lado da imagem está esta cabeça'); continue }
      const doLado = manchas.filter((q) => (q.x < W / 2) === (lado === 'esq'))
      if (ambigua.size && doLado.length === 0) { vazio('a rede achou mais de uma região de cabeça: ambíguo'); continue }
      if (doLado.length !== 1) { vazio('a rede não achou uma cabeça só deste lado'); continue }
      // lateral do paciente: o lado externo da imagem (esquerda da imagem = esquerda do desenho, e vice-versa)
      const r = cabecaDaMancha(doLado[0].m, s, prob, W, H, lado === 'esq' ? -1 : 1, extra.pontos, extra.mmPx,
        CANAL_CENTRO_CABECA[classe[doLado[0].m[0]]], duas)
      if (!r.ok) { vazio(`a rede se absteve: ${r.motivo}`); continue }
      res[lado] = { r: r.cabeca, a, b, vazio }
    }
    // comparação entre lados: razão D/E fora de 0,8 a 1,25 recusa AS DUAS (o lado do implante pode ser o menor,
    // como no recapeamento; não dá para saber qual erra)
    if (res.esq && res.dir) {
      const q = res.esq.r.diam / res.dir.r.diam
      if (q < RAZAO_CABECA[0] || q > RAZAO_CABECA[1]) {
        for (const l of ['esq', 'dir'] as const) { res[l]!.vazio('a rede se absteve: as duas cabeças têm tamanhos incompatíveis'); delete res[l] }
      }
    }
    for (const x of Object.values(res)) {
      const conf = Math.min(LIMIAR_ALTA - 0.01, x.r.conf)
      if (ids.includes(x.a)) out.push({ id: x.a, p: x.r.a, confianca: conf, motivo: MOTIVO_CABECA })
      if (ids.includes(x.b)) out.push({ id: x.b, p: x.r.b, confianca: conf, motivo: MOTIVO_CABECA })
    }
  }
  return out
}
