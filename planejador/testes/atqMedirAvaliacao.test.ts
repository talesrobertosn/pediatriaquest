/**
 * Avaliação do Medir sozinho da ATQ (deixa um de fora), pesada: só roda com AVALIAR_ATQ=1 e a rede de pelve no Node
 *   AVALIAR_ATQ=1 REDE_MODELO=~/oq-ia/rede-site/pelve-ccby-ep39.int8.onnx REDE_ORT=$PWD/node_modules/onnxruntime-web/dist/ort.node.min.mjs \
 *     npx vitest run -c vite.planejador.config.ts planejador/testes/atqMedirAvaliacao.test.ts
 * O mesmo caminho da tela (v2/atq/lerPelveAtq.ts + medirAtq.ts): casos modelo da transtrocantérica SEM o alvo, rede de
 * pelve, junção (fundirPelve), detector clássico da ATQ e a junção da ATQ (juntarLeituraAtq). Alvos: as pelves de
 * referência da transtrocantérica (gabarito: cabeça pelas duas bordas e eixo da diáfise, dos dois lados quando há) e os
 * dois casos da ATQ com plano marcado (gabarito também de lágrimas e trocânter menor). Resultado em
 * docs/planejador/MEDIR-SOZINHO-AVALIACAO.md, seção "ATQ".
 */
import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CONFIGS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'
import { descritoresDeConfigs } from '../../src/planejador/v2/motor/atlasCasos'
import { deRGBA, preparar } from '../../src/planejador/nucleo/motor/cinza'
import { detectarPorAtlas, prepararAtlas, type AtlasPronto } from '../../src/planejador/nucleo/motor/atlas'
import { fundirPelve } from '../../src/planejador/nucleo/motor/pelve'
import { refsDoLado } from '../../src/planejador/nucleo/motor/lados'
import { marcosDaRede, preprocessar } from '../../src/planejador/nucleo/motor/rede'
import { paraVisao } from '../../src/planejador/nucleo/motor/cabeca'
import { detectorClassico } from '../../src/planejador/nucleo/autoMarcos'
import { ajustarCirculo, type Vec } from '../../src/planejador/nucleo/geometria'
import { juntarLeituraAtq, nivelAtq } from '../../src/planejador/v2/atq/medirAtq'

const req = createRequire(resolve(__dirname, '../../package.json'))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cv: any = req('@napi-rs/canvas')
const RAIZ = resolve(__dirname, '../..')
const arquivo = (url: string) => resolve(RAIZ, 'planejador/public', url.replace(/^.*?planejamento-cirurgico\//, '').replace(/^\//, ''))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sessao: any = null
async function rede(rgba: Uint8ClampedArray, w: number, h: number) {
  if (!sessao) {
    const ort = await import(/* @vite-ignore */ process.env.REDE_ORT!)
    ort.env.wasm.numThreads = 1
    sessao = { ort, s: await ort.InferenceSession.create(process.env.REDE_MODELO!, { executionProviders: ['wasm'] }) }
  }
  const r = await sessao.s.run({ [sessao.s.inputNames[0]]: new sessao.ort.Tensor('float32', preprocessar(rgba, w, h, 512), [1, 3, 512, 512]) })
  return { logits: r.logits.data as Float32Array, dims: r.logits.dims as number[], pontos: r.pontos ? { dados: r.pontos.data as Float32Array, k: r.pontos.dims[1], h: r.pontos.dims[2], w: r.pontos.dims[3] } : null }
}

async function carregar(caminho: string, max: number) {
  const im = await cv.loadImage(caminho)
  const k = Math.min(1, max / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k)
  const c = cv.createCanvas(W, H), g = c.getContext('2d')
  g.drawImage(im, 0, 0, W, H)
  return { rgba: new Uint8ClampedArray(g.getImageData(0, 0, W, H).data), W, H, k, w0: im.width as number, h0: im.height as number }
}

interface Gab { cabeca: Partial<Record<'D' | 'E', { c: Vec; r: number }>>; eixo: Partial<Record<'D' | 'E', [Vec, Vec]>>; tm: Partial<Record<'D' | 'E', Vec>>; lagrimas?: { D: Vec; E: Vec } }
const meio = (a: Vec, b: Vec) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const d = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
const perp = (p: Vec, a: Vec, b: Vec) => Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / (d(a, b) || 1)
const ang = (a: Vec, b: Vec, c: Vec, e: Vec) => { const t = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(e.y - c.y, e.x - c.x)) * 180 / Math.PI % 180; return Math.min(t, 180 - t) }

describe.skipIf(!process.env.AVALIAR_ATQ || !process.env.REDE_MODELO || !process.env.REDE_ORT)('avaliação do Medir sozinho da ATQ', () => {
  it('deixa um de fora nas pelves de referência', { timeout: 3_600_000 }, async () => {
    const todos = descritoresDeConfigs(CONFIGS_FRATURA).filter((x) => x.ferramenta === 'transtrocanterica')
    const prontos = new Map<string, AtlasPronto>()
    const pronto = async (x: (typeof todos)[number]) => {
      if (!prontos.has(x.id)) { const im = await carregar(arquivo(x.url), 1024); prontos.set(x.id, prepararAtlas(x.id, x.ferramenta, deRGBA(im.rgba, im.W, im.H), Object.fromEntries(Object.entries(x.marcos).map(([id, p]) => [id, { x: p.x * im.k, y: p.y * im.k }])))) }
      return prontos.get(x.id)!
    }
    // alvos: referências da transtrocantérica (cabeça e eixo) e os casos da ATQ com plano (todos os marcos)
    const alvos: { id: string; caminho: string; url: string; mmPx: number; gab: Gab; esc: number }[] = []
    for (const x of todos) {
      if (x.url.endsWith('/pelve-ap-normal-1.jpg') || /-quadril\./.test(x.url)) continue // um quadril só não é bacia AP; a normal-1 entra abaixo
      const m = x.marcos, g: Gab = { cabeca: {}, eixo: {}, tm: {} }
      // o lado vem da posição na imagem (D = esquerda da imagem), não do conjunto: no caso do autor o "A" está à direita
      const lado = (p: Vec): 'D' | 'E' => (p.x < x.w / 2 ? 'D' : 'E')
      for (const [ca, cb] of [['cabecaA', 'cabecaB'], ['cabecaCA', 'cabecaCB']]) if (m[ca] && m[cb]) g.cabeca[lado(meio(m[ca], m[cb]))] = { c: meio(m[ca], m[cb]), r: d(m[ca], m[cb]) / 2 }
      for (const [da, db] of [['diafA', 'diafB'], ['diafCA', 'diafCB']]) if (m[da] && m[db]) g.eixo[lado(meio(m[da], m[db]))] = [m[da], m[db]]
      const c0 = g.cabeca.D ?? g.cabeca.E
      const mmPx = Number.isFinite(x.mmPx) ? x.mmPx : c0 ? 45 / (2 * c0.r) : NaN
      alvos.push({ id: x.id, caminho: arquivo(x.url), url: x.url, mmPx, gab: g, esc: 0 })
    }
    for (const [id, img, plano] of [['atq:pelve-1', 'pelve-ap-normal-1.jpg', 'pelve-ap-normal-1.plano.json'], ['atq:coxartrose-direita-autor', 'atq-direita-autor-pre.webp', 'atq-direita-autor.plano.json']]) {
      const p = JSON.parse(readFileSync(resolve(RAIZ, 'planejador/public/casos', plano), 'utf8')).planos[0]
      const g: Gab = { cabeca: {}, eixo: {}, tm: {} }
      for (const l of ['D', 'E'] as const) {
        const q = p.marcos[l]
        if (q.bordaCabeca?.length >= 3) { const c = ajustarCirculo(q.bordaCabeca); g.cabeca[l] = { c: c.centro, r: c.raio } }
        if (q.eixoProximal && q.eixoDistal) g.eixo[l] = [q.eixoProximal, q.eixoDistal]
        if (q.trocanterMenor) g.tm[l] = q.trocanterMenor
      }
      if (p.marcos.lagrimaD && p.marcos.lagrimaE) g.lagrimas = { D: p.marcos.lagrimaD, E: p.marcos.lagrimaE }
      alvos.push({ id, caminho: resolve(RAIZ, 'planejador/public/casos', img), url: `/casos/${img}`, mmPx: p.calibracao.mmPorPx, gab: g, esc: 0 })
    }
    const linhas: Record<string, unknown>[] = []
    for (const a of alvos) {
      const nome = a.url.split('/').pop()!
      const outros = todos.filter((x) => !x.url.endsWith(`/${nome}`) && !/-quadril\./.test(x.url))
      const im = await carregar(a.caminho, 1024)
      const cinza = deRGBA(im.rgba, im.W, im.H)
      const r = detectarPorAtlas(preparar(cinza), await Promise.all(outros.map(pronto)), { espelho: 'nao' })
      const o = await rede(im.rgba, im.W, im.H)
      const ids = [...new Set(outros.flatMap((x) => Object.keys(x.marcos)))]
      const rd = marcosDaRede({ logits: o.logits, c: o.dims[1], h: o.dims[2], w: o.dims[3] }, im.W, im.H, ids, undefined, { pontos: o.pontos, refs: refsDoLado('esq', im.W, im.H) }).filter((m) => m.p)
      const fund = fundirPelve(paraVisao(cinza), r.marcos, rd, {}, r.diag)
      // detector clássico da ATQ, na escala da tela (900 px)
      const e = Math.min(1, 900 / Math.max(im.w0, im.h0))
      const ic = await carregar(a.caminho, Math.round(Math.max(im.w0, im.h0) * e))
      const icz = paraVisao(deRGBA(ic.rgba, ic.W, ic.H))
      const cl = await detectorClassico.detectar({ imagem: icz, escala: e })
      const j = juntarLeituraAtq({ fundidos: fund, rede: rd, visao: paraVisao(cinza) }, im.k, cl, { im: icz, e })
      if (process.env.DEPURAR) console.log(a.id, JSON.stringify(rd.map((m) => [m.id, m.confianca.toFixed(2)])), JSON.stringify(fund.filter((m) => /cabeca|diaf/.test(m.id)).map((m) => [m.id, !!m.p, m.confianca.toFixed(2)])))
      // o gabarito das referências está no tamanho do descritor (w × h), que pode diferir do arquivo: escala até o arquivo
      const desc = todos.find((x) => x.url === a.url)
      const kg = desc ? im.w0 / desc.w : 1
      const G = (p: Vec) => ({ x: p.x * kg, y: p.y * kg })
      const mm = a.mmPx / kg
      const L = j.leitura
      const nv = (c: number) => nivelAtq(c, j.limiares)
      for (const l of ['D', 'E'] as const) {
        const gc = a.gab.cabeca[l], pc = L.cabeca[l]
        if (gc) linhas.push({ alvo: a.id, marco: `cabeca${l}`, colocado: !!pc, nivel: pc ? nv(pc.confianca) : 'falta', errMm: pc ? d(pc.valor.centro, G(gc.c)) * mm : NaN, raioErrMm: pc ? Math.abs(pc.valor.raio - gc.r * kg) * mm : NaN })
        const ge = a.gab.eixo[l], pe = L.canal[l]
        if (ge) {
          const [ga, gb] = [G(ge[0]), G(ge[1])]
          for (const [n, p] of [['prox', pe?.valor.proximal], ['dist', pe?.valor.distal]] as const)
            linhas.push({ alvo: a.id, marco: `eixo${l}.${n}`, colocado: !!pe, nivel: pe ? nv(pe.confianca) : 'falta', errMm: p ? perp(p, ga, gb) * mm : NaN, anguloGraus: pe ? ang(pe.valor.proximal, pe.valor.distal, ga, gb) : NaN })
        }
        const gt = a.gab.tm[l], pt = L.trocanterMenor[l]
        if (gt) linhas.push({ alvo: a.id, marco: `trocanterMenor${l}`, colocado: !!pt, nivel: pt ? nv(pt.confianca) : 'falta', errMm: pt ? d(pt.valor, G(gt)) * mm : NaN })
      }
      if (a.gab.lagrimas) for (const l of ['D', 'E'] as const) linhas.push({ alvo: a.id, marco: `lagrima${l}`, colocado: !!L.lagrimas, nivel: L.lagrimas ? nv(L.lagrimas.confianca) : 'falta', errMm: L.lagrimas ? d(L.lagrimas.valor[l], G(a.gab.lagrimas[l])) * mm : NaN })
      console.log(a.id, linhas.filter((x) => x.alvo === a.id).map((x) => `${x.marco}:${x.colocado ? `${(x.errMm as number).toFixed(1)}mm/${x.nivel}` : 'falta'}`).join(' '))
    }
    const certo = (x: Record<string, unknown>) => (x.errMm as number) < 5
    const resumo = (f: (x: Record<string, unknown>) => boolean) => {
      const s = linhas.filter(f), c = s.filter((x) => x.colocado), alta = c.filter((x) => x.nivel === 'alta'), mod = c.filter((x) => x.nivel === 'moderada')
      const med = (v: number[]) => { const o = [...v].sort((p, q) => p - q); return o.length ? o[Math.floor(o.length / 2)] : NaN }
      return { pontos: s.length, colocados: c.length, certos: c.filter(certo).length, alta: `${alta.filter(certo).length}/${alta.length}`, moderada: `${mod.filter(certo).length}/${mod.length}`, medianaMm: Number(med(c.map((x) => x.errMm as number)).toFixed(1)), piorMm: Number(Math.max(0, ...c.map((x) => x.errMm as number)).toFixed(1)) }
    }
    const tab = {
      cabeca: resumo((x) => String(x.marco).startsWith('cabeca')),
      eixo: resumo((x) => String(x.marco).startsWith('eixo')),
      trocanterMenor: resumo((x) => String(x.marco).startsWith('trocanter')),
      lagrimas: resumo((x) => String(x.marco).startsWith('lagrima')),
      todos: resumo(() => true),
    }
    console.log(JSON.stringify(tab, null, 1))
    writeFileSync(process.env.SAIDA_ATQ ?? resolve(RAIZ, 'docs/planejador/medir-atq-avaliacao.json'), JSON.stringify({ quando: new Date().toISOString(), resumo: tab, linhas }, null, 1))
    expect(linhas.length).toBeGreaterThan(0)
  })
})
