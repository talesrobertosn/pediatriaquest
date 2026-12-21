/**
 * Avaliação do "Medir sozinho" (motor por atlas) nos casos reais do app. Pesada: só roda com AVALIAR_MOTOR=1
 *   AVALIAR_MOTOR=1 npx vitest run -c vite.planejador.config.ts planejador/testes/medirSozinhoAvaliacao.test.ts
 * Grava o resultado em docs/planejador/medir-sozinho-avaliacao.json (o documento MEDIR-SOZINHO-AVALIACAO.md é
 * escrito a partir dele).
 *
 * Deixar um de fora: para cada atlas, os marcos dele ficam escondidos e o motor roda com os OUTROS atlas da mesma
 * ferramenta. Com um atlas só, o alvo é o próprio atlas aumentado (girado, escalado, espelhado, cortado e com
 * contraste trocado): isso SUPERESTIMA o acerto (a anatomia é a mesma) e o documento diz isso.
 */
import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CONFIGS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'
import { descritoresDeConfigs, type AtlasDescritor } from '../../src/planejador/v2/motor/atlasCasos'
import { deRGBA, preparar, type Cinza } from '../../src/planejador/nucleo/motor/cinza'
import { detectarPorAtlas, prepararAtlas, type AtlasPronto } from '../../src/planejador/nucleo/motor/atlas'
import { LIMIAR_ALTA, LIMIAR_MEDIA } from '../../src/planejador/nucleo/motor/contrato'
import { sugerirFerramenta } from '../../src/planejador/nucleo/motor/classificar'
import { regiaoDaChave } from '../../src/planejador/v2/motor/regioes'
import { confiancaDaProb, deixaUmDeFora, fundirPunho, LADO_LEITURA, probsValidacaoCruzada, reduzirPara, validarPunho } from '../../src/planejador/nucleo/motor/punho'
import { PUNHO_PA, PUNHO_PERFIL } from '../../src/planejador/nucleo/motor/punhoModelos'
import { fundirPelve, type DiagFusao } from '../../src/planejador/nucleo/motor/pelve'
import { ladoDoAtlas, ladoDosMarcos, refsDoLado, usaRedePelve } from '../../src/planejador/nucleo/motor/lados'
import { marcosDaRede, preprocessar } from '../../src/planejador/nucleo/motor/rede'
import { paraVisao } from '../../src/planejador/nucleo/motor/cabeca'

const req = createRequire(resolve(__dirname, '../../package.json'))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cv: any = req('@napi-rs/canvas')
const RAIZ = resolve(__dirname, '../..')

/**
 * Marcos SOBRE uma linha (eixo de diáfise, cortical): a posição ao longo da linha é livre (quem marca escolhe "um
 * ponto alto" e "um ponto baixo"); para a medida só conta a distância perpendicular à linha. A avaliação dá os dois
 * erros: o total e o perpendicular. Só avaliação: o motor não usa esta lista.
 */
const PARES_DE_EIXO: [string, string][] = [
  ['diafA', 'diafB'], ['diafCA', 'diafCB'], ['eixoA', 'eixoB'], ['eixoLA', 'eixoLB'], ['proxA', 'proxB'], ['distA', 'distB'],
  ['diaA', 'diaB'], ['oDiaA', 'oDiaB'], ['ulA', 'ulB'], ['fA', 'fB'], ['tA', 'tB'],
  ['m1A', 'm1B'], ['m2A', 'm2B'], ['m4A', 'm4B'], ['m5A', 'm5B'], ['f1A', 'f1B'], ['f2A', 'f2B'], ['q5A', 'q5B'],
]
const PARALELOS: [string, [string, string]][] = [['cortLat', ['diafA', 'diafB']], ['corVol', ['eixoLA', 'eixoLB']], ['corDor', ['eixoLA', 'eixoLB']]]
/** Pares de bordas opostas da cabeça femoral (pontos sobre o contorno) */
const PARES_CONTORNO: [string, string][] = [['cabecaA', 'cabecaB'], ['cabecaCA', 'cabecaCB']]
function linhaDoMarco(id: string, ids: string[]): [string, string] | null {
  const tem = new Set(ids)
  for (const [a, b] of PARES_DE_EIXO) if ((id === a || id === b) && tem.has(a) && tem.has(b)) return [a, b]
  for (const [m, par] of PARALELOS) if (id === m && tem.has(par[0]) && tem.has(par[1])) return par
  return null
}
type P = { x: number; y: number }
const distPerpendicular = (p: P, q: P, a: P, b: P) => { const dx = b.x - a.x, dy = b.y - a.y; return Math.abs((p.x - q.x) * dy - (p.y - q.y) * dx) / (Math.hypot(dx, dy) || 1) }
const MAX = 1024
const arquivo = (url: string) => resolve(RAIZ, 'planejador/public', url.replace(/^.*?planejamento-cirurgico\//, '').replace(/^\//, ''))

interface Img { cinza: Cinza; k: number; rgba: Uint8ClampedArray }

/**
 * A rede de pelve (a mesma do site) pelo onnxruntime-web no Node: REDE_MODELO (o .onnx) e REDE_ORT (o
 * ort.node.min.mjs do onnxruntime-web). Sem as duas, a avaliação mede o Medir sozinho sem a rede (como no site
 * quando o modelo não carrega).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sessaoRede: any = null
async function rodarRede(im: Img) {
  if (!process.env.REDE_MODELO || !process.env.REDE_ORT) return null
  if (!sessaoRede) {
    const ort = await import(/* @vite-ignore */ process.env.REDE_ORT)
    ort.env.wasm.numThreads = 1
    sessaoRede = { ort, s: await ort.InferenceSession.create(process.env.REDE_MODELO, { executionProviders: ['wasm'] }) }
  }
  const { w, h } = im.cinza
  const r = await sessaoRede.s.run({ [sessaoRede.s.inputNames[0]]: new sessaoRede.ort.Tensor('float32', preprocessar(im.rgba, w, h, 512), [1, 3, 512, 512]) })
  return { logits: r.logits.data as Float32Array, dims: r.logits.dims as number[], pontos: r.pontos ? { dados: r.pontos.data as Float32Array, k: r.pontos.dims[1], h: r.pontos.dims[2], w: r.pontos.dims[3] } : null }
}
const cache = new Map<string, Img>()
async function carregar(d: AtlasDescritor): Promise<Img> {
  const ch = `${d.url}|${d.w}`
  if (cache.has(ch)) return cache.get(ch)!
  const im = await cv.loadImage(arquivo(d.url))
  const k = Math.min(1, MAX / Math.max(d.w, d.h)), W = Math.round(d.w * k), H = Math.round(d.h * k)
  const c = cv.createCanvas(W, H), g = c.getContext('2d')
  g.drawImage(im, 0, 0, W, H)
  const px = g.getImageData(0, 0, W, H).data
  const r = { cinza: deRGBA(px, W, H), k, rgba: new Uint8ClampedArray(px) }
  cache.set(ch, r)
  return r
}
const escalar = (m: Record<string, { x: number; y: number }>, k: number) => Object.fromEntries(Object.entries(m).map(([id, p]) => [id, { x: p.x * k, y: p.y * k }]))

/** Aumento: gira, escala, espelha, corta e muda o contraste do próprio atlas; devolve a imagem e os marcos levados junto. */
function aumentar(src: Cinza, marcos: Record<string, { x: number; y: number }>, t: { ang: number; s: number; flip: boolean; corte: number; gama: number }) {
  const W = src.w, H = src.h
  const c = cv.createCanvas(W, H), g = c.getContext('2d')
  const id = g.createImageData(W, H)
  for (let i = 0; i < W * H; i++) { const v = Math.round(255 * Math.pow(src.d[i], t.gama)); id.data[4 * i] = id.data[4 * i + 1] = id.data[4 * i + 2] = v; id.data[4 * i + 3] = 255 }
  g.putImageData(id, 0, 0)
  const Wo = Math.round(W * (1 - t.corte)), Ho = Math.round(H * (1 - t.corte))
  const o = cv.createCanvas(Wo, Ho), go = o.getContext('2d')
  go.fillStyle = '#000'; go.fillRect(0, 0, Wo, Ho)
  const th = (t.ang * Math.PI) / 180, co = Math.cos(th), si = Math.sin(th), f = t.flip ? -1 : 1
  // p' = R·S·F·(p − centro) + centro da saída
  const M = { a: t.s * co * f, b: t.s * si * f, c: -t.s * si, d: t.s * co }
  const e = Wo / 2 - (M.a * W / 2 + M.c * H / 2), fy = Ho / 2 - (M.b * W / 2 + M.d * H / 2)
  go.setTransform(M.a, M.b, M.c, M.d, e, fy)
  go.drawImage(c, 0, 0)
  const im = go.getImageData(0, 0, Wo, Ho)
  const mk = Object.fromEntries(Object.entries(marcos).map(([k, p]) => [k, { x: M.a * p.x + M.c * p.y + e, y: M.b * p.x + M.d * p.y + fy }]))
  return { cinza: deRGBA(im.data, Wo, Ho), marcos: mk }
}
const AUMENTOS = [
  { ang: 8, s: 0.85, flip: false, corte: 0.05, gama: 0.8 },
  { ang: -12, s: 1.05, flip: true, corte: 0.1, gama: 1.25 },
  { ang: 4, s: 0.75, flip: true, corte: 0, gama: 1.0 },
]

describe.skipIf(!process.env.AVALIAR_MOTOR)('avaliação do Medir sozinho', () => {
  it('deixar um de fora em todas as ferramentas', { timeout: 3_600_000 }, async () => {
    const todos = descritoresDeConfigs(CONFIGS_FRATURA)
    const filtro = process.env.AVALIAR_FERRAMENTA
    const ferramentas = [...new Set(todos.map((d) => d.ferramenta))].filter((f) => !filtro || filtro.split(',').includes(f))
    const soLoo = !!process.env.SO_DEIXA_UM
    const prontos = new Map<string, AtlasPronto>()
    const pronto = async (d: AtlasDescritor) => {
      if (!prontos.has(d.id)) { const im = await carregar(d); prontos.set(d.id, prepararAtlas(d.id, d.ferramenta, im.cinza, escalar(d.marcos, im.k))) }
      return prontos.get(d.id)!
    }
    const linhas: Record<string, unknown>[] = []
    for (const f of ferramentas) {
      const ats = todos.filter((d) => d.ferramenta === f)
      for (const alvoD of ats) {
        const outros = ats.filter((d) => d.url !== alvoD.url)
        if (soLoo && !outros.length) continue
        const im = await carregar(alvoD)
        const casos: { tipo: string; cinza: Cinza; gab: Record<string, { x: number; y: number }>; usados: AtlasDescritor[] }[] = []
        if (outros.length) casos.push({ tipo: 'outros', cinza: im.cinza, gab: escalar(alvoD.marcos, im.k), usados: outros })
        else AUMENTOS.forEach((t, i) => { const a = aumentar(im.cinza, escalar(alvoD.marcos, im.k), t); casos.push({ tipo: `aumento${i + 1}`, cinza: a.cinza, gab: a.marcos, usados: [alvoD] }) })
        for (const cs of casos) {
          const at = await Promise.all(cs.usados.map(pronto))
          // o lado medido: o do atlas ('nao') ou o oposto ('sim'), como o botão "Lado a medir" da tela
          const ladoAtlas = ladoDoAtlas(cs.usados), ladoAlvo = ladoDosMarcos(alvoD.marcos, alvoD.w)
          const espelho = alvoD.simetrico ? (cs.tipo.startsWith('aumento') ? (AUMENTOS[Number(cs.tipo.slice(-1)) - 1].flip ? 'sim' : 'nao') : ladoAtlas === ladoAlvo ? 'nao' : 'sim') : 'livre'
          const r = detectarPorAtlas(preparar(cs.cinza), at, { espelho })
          // pelve AP: a junção com a rede e com o detector clássico da cabeça (o mesmo caminho da tela)
          let diagF: DiagFusao | undefined
          if (cs.tipo === 'outros' && usaRedePelve(Object.keys(alvoD.marcos)) && !process.env.SEM_FUSAO) {
            const o = await rodarRede(im)
            const rede = o ? marcosDaRede({ logits: o.logits, c: o.dims[1], h: o.dims[2], w: o.dims[3] }, cs.cinza.w, cs.cinza.h, r.marcos.map((m) => m.id), undefined,
              { pontos: o.pontos, refs: refsDoLado(ladoAlvo, cs.cinza.w, cs.cinza.h) }) : null
            diagF = {}
            r.marcos = fundirPelve(paraVisao(cs.cinza), r.marcos, rede, diagF, r.diag)
          }
          const escalaGab = cs.tipo.startsWith('aumento') ? AUMENTOS[Number(cs.tipo.slice(-1)) - 1].s : 1
          for (const m of r.marcos) {
            const g = cs.gab[m.id]
            if (!g) continue
            const errPx = m.p ? Math.hypot(m.p.x - g.x, m.p.y - g.y) / im.k / escalaGab : NaN
            // ponto sobre uma linha (eixo, cortical): o erro que conta é o perpendicular à linha do gabarito
            const ln = linhaDoMarco(m.id, Object.keys(cs.gab))
            // ponto do contorno da cabeça (duas bordas opostas): a posição ao longo do círculo é convenção; conta a
            // distância ao círculo do gabarito (o mesmo princípio do erro perpendicular dos pontos de eixo)
            const par = PARES_CONTORNO.find((x) => x.includes(m.id) && cs.gab[x[0]] && cs.gab[x[1]])
            const gc = par && { x: (cs.gab[par[0]].x + cs.gab[par[1]].x) / 2, y: (cs.gab[par[0]].y + cs.gab[par[1]].y) / 2 }
            const gR = par ? Math.hypot(cs.gab[par[0]].x - cs.gab[par[1]].x, cs.gab[par[0]].y - cs.gab[par[1]].y) / 2 : NaN
            const perpPx = m.p ? (ln ? distPerpendicular(m.p, g, cs.gab[ln[0]], cs.gab[ln[1]]) / im.k / escalaGab
              : gc ? Math.abs(Math.hypot(m.p.x - gc.x, m.p.y - gc.y) - gR) / im.k / escalaGab : errPx) : NaN
            linhas.push({ ferramenta: f, alvo: alvoD.id, tipo: cs.tipo, marco: m.id, p: m.p && { x: m.p.x / im.k, y: m.p.y / im.k }, gab: { x: g.x / im.k, y: g.y / im.k }, emLinha: !!ln, emContorno: !ln && !!par, errPx, errMm: errPx * alvoD.mmPx, perpPx, perpMm: perpPx * alvoD.mmPx, conf: m.confianca, motivo: m.motivo, diag: r.diag[m.id], ms: r.ms, escore: r.escoreGlobal, atlas: cs.usados.length })
          }
          if (process.env.DEPURAR) console.log(JSON.stringify(r.porAtlas), JSON.stringify(diagF))
          console.log(f, alvoD.id, cs.tipo, `escore ${r.escoreGlobal.toFixed(2)}`, `${r.ms} ms`)
        }
      }
    }
    // classificador: cada caso do app contra todos os atlas, menos ele mesmo
    const classif: Record<string, unknown>[] = []
    if (!process.env.SEM_CLASSIF) {
      const todosP = await Promise.all(todos.map(pronto))
      for (const d of todos.filter((x) => !x.extra && (!filtro || filtro === 'nenhuma' || filtro.split(',').includes(x.ferramenta)))) {
        const im = await carregar(d)
        const s = sugerirFerramenta(preparar(im.cinza), todosP.filter((p) => todos.find((t) => t.id === p.id)!.url !== d.url))
        classif.push({ alvo: d.id, certo: d.ferramenta, regiao: regiaoDaChave(d.chave), top: s.map((x) => x.ferramenta), topRegiao: s.map((x) => regiaoDaChave(x.ferramenta)), conf: s.map((x) => x.confianca), temOutro: todos.some((t) => t.ferramenta === d.ferramenta && t.url !== d.url) })
      }
    }
    writeFileSync(resolve(RAIZ, process.env.SAIDA_AVALIACAO ?? 'docs/planejador/medir-sozinho-avaliacao.json'), JSON.stringify({ quando: new Date().toISOString(), limiares: { alta: LIMIAR_ALTA, media: LIMIAR_MEDIA }, linhas, classif,
      // gabarito e imagem de cada alvo (o scripts/planejador/avaliar_ia.py lê daqui, para comparar uma rede com o motor)
      alvos: todos.filter((d) => ferramentas.includes(d.ferramenta)).map((d) => ({ id: d.id, ferramenta: d.ferramenta, arquivo: arquivo(d.url).slice(RAIZ.length + 1), w: d.w, h: d.h, mmPx: d.mmPx, marcos: d.marcos, simetrico: d.simetrico })) }, null, 1))
    expect(linhas.length + classif.length).toBeGreaterThan(0)
  })
})

/**
 * Medir sozinho nas RADIOGRAFIAS DE REFERÊNCIA (docs/planejador/referencias/*.json, imagens fora do git em
 * REFERENCIAS_PASTA, padrão ~/oq-ia/referencias): rádio distal PA e perfil e tornozelo AP. Nenhuma delas é caso
 * modelo do app, então é teste externo. Sem escala nas referências: "certo" é erro até 3 vezes a incerteza que quem
 * marcou declarou para o ponto (perpendicular à linha nos pontos de eixo).
 *   AVALIAR_REFERENCIAS=1 npx vitest run -c vite.planejador.config.ts planejador/testes/medirSozinhoAvaliacao.test.ts
 * REFS_COMO_MODELO=n: além dos casos do app, usa n outras referências como casos modelo (deixa a própria de fora).
 */
describe.skipIf(!process.env.AVALIAR_REFERENCIAS)('Medir sozinho nas referências', () => {
  it('rádio distal e tornozelo', { timeout: 3_600_000 }, async () => {
    const { readFileSync, existsSync } = await import('node:fs')
    const pasta = process.env.REFERENCIAS_PASTA ?? resolve(process.env.HOME ?? '', 'oq-ia/referencias')
    const todos = descritoresDeConfigs(CONFIGS_FRATURA)
    const mapa: Record<string, string> = { 'radio-distal@PA': 'radio-distal#1', 'radio-distal@perfil': 'radio-distal#2', tornozelo: 'tornozelo' }
    const nComo = Number(process.env.REFS_COMO_MODELO ?? 0)
    const linhas: Record<string, unknown>[] = []
    for (const [ref, ferr] of Object.entries(mapa)) {
      const man = JSON.parse(readFileSync(resolve(RAIZ, `docs/planejador/referencias/${ref}.json`), 'utf8'))
      type Reg = { imagem: { arquivo: string; largura: number; altura: number; escalaSalva: number }; marcos: { id: string; p: { x: number; y: number } | null; incertezaPx?: number }[] }
      const regs = (man.registros as Reg[]).filter((r) => existsSync(resolve(pasta, ref, r.imagem.arquivo)))
      const carregarRef = async (r: Reg) => {
        const im = await cv.loadImage(resolve(pasta, ref, r.imagem.arquivo))
        const k0 = r.imagem.escalaSalva || 1, W0 = im.width, H0 = im.height
        const k = Math.min(1, MAX / Math.max(W0, H0)), W = Math.round(W0 * k), H = Math.round(H0 * k)
        const c = cv.createCanvas(W, H), g = c.getContext('2d'); g.drawImage(im, 0, 0, W, H)
        const marcos = Object.fromEntries(r.marcos.filter((m) => m.p).map((m) => [m.id, { x: m.p!.x * k0 * k, y: m.p!.y * k0 * k }]))
        const inc = Object.fromEntries(r.marcos.filter((m) => m.p).map((m) => [m.id, (m.incertezaPx ?? 8) * k0 * k]))
        return { cinza: deRGBA(g.getImageData(0, 0, W, H).data, W, H), marcos, inc }
      }
      const doApp = await Promise.all(todos.filter((d) => d.ferramenta === ferr).map(async (d) => { const im = await carregar(d); return prepararAtlas(d.id, d.ferramenta, im.cinza, escalar(d.marcos, im.k)) }))
      const prontas = await Promise.all(regs.map(carregarRef))
      // Cada alvo fica fora dos moldes e da regressão de confiança que o avaliam.
      const vista = ferr === 'radio-distal#1' ? 'PA' : ferr === 'radio-distal#2' ? 'perfil' : null
      const pacote = vista === 'PA' ? PUNHO_PA : PUNHO_PERFIL
      const amostras = vista ? prontas.map((p, i) => {
        const { im, f } = reduzirPara(p.cinza, LADO_LEITURA)
        return { nome: regs[i].imagem.arquivo, cinza: im, gab: escalar(p.marcos, f), f,
          inc: Object.fromEntries(Object.entries(p.inc).map(([id, n]) => [id, n * f])) }
      }) : []
      const loo = vista && amostras.length >= 3 ? deixaUmDeFora(vista, amostras) : []
      const probs = probsValidacaoCruzada(loo)
      const comoModelo = prontas.map((p, i) => prepararAtlas(`ref-${i}`, ferr, p.cinza, p.marcos))
      for (const [i, alvo] of prontas.entries()) {
        const extras = nComo ? comoModelo.filter((_, j) => j !== i).filter((_, j) => j % Math.max(1, Math.floor((prontas.length - 1) / nComo)) === 0).slice(0, nComo) : []
        const r = detectarPorAtlas(preparar(alvo.cinza), [...doApp, ...extras], { espelho: 'livre' })
        const punho = loo.flatMap((l, j) => {
          if (l.alvo !== regs[i].imagem.arquivo) return []
          const f = amostras[i].f
          return [{ id: l.id, p: { x: l.p.x / f, y: l.p.y / f }, prob: probs[j],
            confianca: confiancaDaProb(probs[j], pacote.limiares), motivo: 'Validação cruzada' }]
        })
        const lista = fundirPunho(r.marcos, vista ? validarPunho(punho, vista, alvo.cinza.w, alvo.cinza.h) : null)
        for (const [j, m] of lista.entries()) {
          const anterior = r.marcos[j]
          const g = alvo.marcos[m.id]
          if (!g) continue
          const ln = linhaDoMarco(m.id, Object.keys(alvo.marcos))
          const err = m.p ? (ln ? distPerpendicular(m.p, g, alvo.marcos[ln[0]], alvo.marcos[ln[1]]) : Math.hypot(m.p.x - g.x, m.p.y - g.y)) : NaN
          const erroAntes = anterior.p ? (ln ? distPerpendicular(anterior.p, g, alvo.marcos[ln[0]], alvo.marcos[ln[1]]) : Math.hypot(anterior.p.x - g.x, anterior.p.y - g.y)) : NaN
          linhas.push({ antes: { sugerido: !!anterior.p && anterior.confianca >= LIMIAR_MEDIA, certo: erroAntes <= 3 * alvo.inc[m.id] }, ferramenta: ref, alvo: regs[i].imagem.arquivo, marco: m.id, conf: m.confianca, sugerido: !!m.p && m.confianca >= LIMIAR_MEDIA, err, inc: alvo.inc[m.id], certo: err <= 3 * alvo.inc[m.id] })
        }
        console.log(ref, regs[i].imagem.arquivo, `escore ${r.escoreGlobal.toFixed(2)}`)
      }
    }
    const resumo: Record<string, { n: number; sug: number; certos: number; errados: number }> = {}
    for (const l of linhas) {
      const s = (resumo[l.ferramenta as string] ??= { n: 0, sug: 0, certos: 0, errados: 0 })
      s.n++; if (l.sugerido) { s.sug++; if (l.certo) s.certos++; else s.errados++ }
    }
    console.log(JSON.stringify(resumo))
    writeFileSync(process.env.SAIDA_REFERENCIAS ?? resolve(RAIZ, 'docs/planejador/medir-referencias-avaliacao.json'), JSON.stringify({ quando: new Date().toISOString(), refsComoModelo: nComo, resumo, linhas }, null, 1))
    expect(linhas.length).toBeGreaterThan(0)
  })
})

/**
 * Motor do hálux (pé AP) nas referências do pé (docs/planejador/referencias/pe.json): as imagens externas ficam fora
 * do git (REFERENCIAS_PASTA/pe) e os 2 casos do app vêm de planejador/public/casos. Mesmo critério das outras
 * referências: certo é erro até 3 vezes a incerteza declarada (perpendicular à linha nos pontos de eixo). Grava as
 * linhas (confiança e acerto de cada ponto) para a calibração dos limiares do hálux.
 *   AVALIAR_REFERENCIAS=1 npx vitest run -c vite.planejador.config.ts planejador/testes/medirSozinhoAvaliacao.test.ts
 */
describe.skipIf(!process.env.AVALIAR_REFERENCIAS)('Medir sozinho (hálux) nas referências do pé', () => {
  it('pé AP', { timeout: 3_600_000 }, async () => {
    const { readFileSync, existsSync } = await import('node:fs')
    const { detectarHalux } = await import('../../src/planejador/nucleo/motor/halux')
    const pasta = process.env.REFERENCIAS_PASTA ?? resolve(process.env.HOME ?? '', 'oq-ia/referencias')
    const man = JSON.parse(readFileSync(resolve(RAIZ, 'docs/planejador/referencias/pe.json'), 'utf8'))
    type Reg = { imagem: { arquivo: string; escalaSalva?: number }; marcos: { id: string; p: { x: number; y: number } | null; incertezaPx?: number }[] }
    const linhas: Record<string, unknown>[] = []
    for (const r of man.registros as Reg[]) {
      const caminhos = [resolve(pasta, 'pe', r.imagem.arquivo), resolve(RAIZ, 'planejador/public/casos', r.imagem.arquivo)]
      const cam = caminhos.find((c) => existsSync(c))
      if (!cam) continue
      const im = await cv.loadImage(cam)
      const k0 = r.imagem.escalaSalva || 1
      const c = cv.createCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0)
      const cinza = deRGBA(g.getImageData(0, 0, im.width, im.height).data, im.width, im.height)
      const gab = Object.fromEntries(r.marcos.filter((m) => m.p).map((m) => [m.id, { x: m.p!.x * k0, y: m.p!.y * k0 }]))
      const inc = Object.fromEntries(r.marcos.filter((m) => m.p).map((m) => [m.id, (m.incertezaPx ?? 8) * k0]))
      const res = detectarHalux(cinza)
      for (const m of res.marcos) {
        const gm = gab[m.id]
        if (!gm) continue
        const ln = linhaDoMarco(m.id, Object.keys(gab))
        const err = m.p ? (ln ? distPerpendicular(m.p, gm, gab[ln[0]], gab[ln[1]]) : Math.hypot(m.p.x - gm.x, m.p.y - gm.y)) : NaN
        linhas.push({ ferramenta: 'pe-halux', alvo: r.imagem.arquivo, marco: m.id, conf: m.confianca, sugerido: !!m.p && m.confianca >= LIMIAR_MEDIA, err, inc: inc[m.id], certo: err <= 3 * inc[m.id], doApp: cam.includes('planejador/public') })
      }
      console.log('halux', r.imagem.arquivo, res.marcos.filter((m) => m.p && m.confianca >= LIMIAR_MEDIA).length)
    }
    writeFileSync(process.env.SAIDA_HALUX ?? resolve(RAIZ, 'docs/planejador/medir-halux-avaliacao.json'), JSON.stringify({ quando: new Date().toISOString(), linhas }, null, 1))
    expect(linhas.length).toBeGreaterThan(0)
  })
})
