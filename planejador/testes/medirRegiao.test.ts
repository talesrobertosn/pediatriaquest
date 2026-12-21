/**
 * Medição (não roda no CI): acurácia do "Ler a imagem" (região) contra radiografias com região conhecida.
 * MEDIR_REGIAO=1 MEDIR_MODELO=/caminho/regiao-xray-v2.onnx MEDIR_SAIDA=/caminho/saida.json npx vitest run -c vite.planejador.config.ts planejador/testes/medirRegiao.test.ts
 * Sem MEDIR_MODELO, mede somente o atlas clássico com exclusão da própria imagem pelo nome.
 */
import { describe, it } from 'vitest'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { join, basename } from 'node:path'
import { deRGBA, preparar } from '../../src/planejador/nucleo/motor/cinza'
import { prepararAtlas, type AtlasPronto } from '../../src/planejador/nucleo/motor/atlas'
import { sugerirFerramenta } from '../../src/planejador/nucleo/motor/classificar'
import { CONFIGS_FRATURA } from '../../src/planejador/v2/fraturas/Fratura'
import { descritoresDeConfigs, type AtlasDescritor } from '../../src/planejador/v2/motor/atlasCasos'
import { atlasParaLeitura } from '../../src/planejador/v2/motor/leituraIncidencia'
import { casoDe, type Regiao } from '../../src/planejador/v2/catalogo/casos'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { grupoDaRegiao, avaliarRegiao, agruparProbabilidades, decidirRegiao, GRUPOS_REGIAO, LADO_REGIAO, tensorDeRgba } from '../../src/planejador/v2/motor/reconhecerRegiao'

const PUB = join(__dirname, '../public')
const REF = process.env.MEDIR_REFERENCIAS ?? '/Users/talesroberto/oq-ia/referencias'
const MAX = 1024
const REGRAS: [RegExp, Regiao][] = [
  [/^(acetabulo|atq|colo-femur|pelve-|quadril-real|quadril-adulto|quadril-ap|ramo-pubico|transtroc|pos-atq)/, 'pelve-quadril'],
  [/^(quadril-infantil)/, 'quadril-infantil'],
  [/^(acromioclavicular|clavicula|claviculas|ombro|umero-proximal)/, 'ombro'],
  [/^(cabeca-radio|coronoide|monteggia|olecrano|supracondiliana)/, 'cotovelo'],
  [/^(calcaneo|lisfranc|pe-|quinto-metatarso|tornozelo)/, 'tornozelo-pe'],
  [/^(carpo|escafoide|metacarpo|punho|radio-distal)/, 'punho-mao'],
  [/^(coluna|escoliose)/, 'coluna'],
  [/^(joelho|tibia-haste-b-esquerda-pos-ap-distal-joelho)/, 'joelho'],
  [/^(blount|panoramica|tibia-haste|femur-diafise)/, 'perna-eixo'],
]
const regiaoDoArquivo = (f: string): Regiao | undefined => REGRAS.find(([r]) => r.test(f))?.[1]

async function rgba(arq: string, max: number) {
  const im = await loadImage(arq)
  const k = Math.min(1, max / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k)
  const cv = createCanvas(W, H), g = cv.getContext('2d')
  g.drawImage(im, 0, 0, W, H)
  return { W, H, data: g.getImageData(0, 0, W, H).data, k }
}
async function atlasPronto(d: AtlasDescritor): Promise<AtlasPronto | null> {
  const arq = join(PUB, d.url.replace(/^\/planejamento-cirurgico\//, ''))
  if (!existsSync(arq)) return null
  const im = await loadImage(arq)
  const k = Math.min(1, MAX / Math.max(d.w, d.h)), W = Math.round(d.w * k), H = Math.round(d.h * k)
  const cv = createCanvas(W, H), g = cv.getContext('2d')
  g.drawImage(im, 0, 0, W, H)
  const cinza = deRGBA(g.getImageData(0, 0, W, H).data, W, H)
  const marcos = Object.fromEntries(Object.entries(d.marcos).map(([id, p]) => [id, { x: p.x * k, y: p.y * k }]))
  return prepararAtlas(d.id, d.ferramenta, cinza, marcos)
}

type Item = { arq: string; real: Regiao; origem: string }

/** As duas saídas usam o mesmo extrator congelado e exatamente os mesmos pixels. */
async function medirRede(modelo: string, itens: Item[]) {
  // O navegador usa WASM. O motor nativo opcional só acelera a avaliação local em lote.
  const nativo = process.env.MEDIR_ORT_NATIVO
  const ort: typeof import('onnxruntime-web') = nativo ? createRequire(import.meta.url)(nativo) : await import('onnxruntime-web')
  if (!nativo) ort.env.wasm.numThreads = 1
  const sessao = await ort.InferenceSession.create(new Uint8Array(readFileSync(modelo)), {
    executionProviders: [nativo ? 'cpu' : 'wasm'], intraOpNumThreads: 1, interOpNumThreads: 1,
  })
  console.log('Motor de inferência', nativo ? 'CPU' : 'WASM')
  const treinos = JSON.parse(readFileSync(join(__dirname, '../../docs/planejador/regiao-treino.json'), 'utf8')) as { arquivo: string; sha256: string }[]
  const punhos = new Set(treinos.filter(x => x.arquivo.endsWith('.png')).flatMap(x => x.arquivo.split('_').slice(0, 2)))
  const usados = new Set(treinos.flatMap(x => [basename(x.arquivo), x.sha256]))
  const vistos = new Set<string>()
  const saida = []
  try {
    const lado = LADO_REGIAO, cv = createCanvas(lado, lado), g = cv.getContext('2d')
    for (const { arq, real, origem } of itens) {
      const nome = basename(arq), hash = createHash('sha256').update(readFileSync(arq)).digest('hex')
      if (usados.has(hash) || usados.has(nome.replace(/^fracatlas-/, '')) || (nome.startsWith('graz-') && nome.slice(5).split('_').slice(0, 2).some(id => punhos.has(id)))) {
        throw new Error('Sobreposição com o treino em ' + nome)
      }
      if (vistos.has(hash)) throw new Error('Imagem repetida no teste em ' + nome)
      vistos.add(hash)
      const im = await loadImage(arq)
      const k = lado / Math.max(im.width, im.height)
      const w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k))
      g.fillStyle = '#000'
      g.fillRect(0, 0, lado, lado)
      g.imageSmoothingQuality = 'high'
      g.drawImage(im, (lado - w) / 2, (lado - h) / 2, w, h)
      const x = tensorDeRgba(g.getImageData(0, 0, lado, lado).data, lado, lado)
      const { probs, regioes } = await sessao.run({ images: new ort.Tensor('float32', x, [1, 3, lado, lado]) })
      const p = probs.data as Float32Array
      const antes = decidirRegiao(agruparProbabilidades(p))
      const depois = avaliarRegiao(p, regioes.data as Float32Array, w, h)
      saida.push({ arq: nome, origem, hash, real: grupoDaRegiao(real), antes, depois })
    }
  } finally { await sessao.release() }
  for (const grupo of ['todas', ...GRUPOS_REGIAO.map(x => x.id)]) {
    const casos = saida.filter(x => grupo === 'todas' || x.real === grupo)
    for (const chave of ['antes', 'depois'] as const) {
      const altas = casos.filter(x => x[chave].alta)
      console.log(grupo, chave, 'n', casos.length, 'top-1', casos.filter(x => x[chave].ranking[0].grupo === x.real).length,
        'top-3', casos.filter(x => x[chave].ranking.slice(0, 3).some(r => r.grupo === x.real)).length,
        'alta', altas.filter(x => x[chave].alta === x.real).length, '/', altas.length)
    }
  }
  writeFileSync(process.env.MEDIR_SAIDA ?? '/tmp/medir-regiao.json', JSON.stringify(saida, null, 1))
}

describe.skipIf(!process.env.MEDIR_REGIAO)('medir região', () => {
  it('top-1 e top-3', { timeout: 3_600_000 }, async () => {
    const descr = descritoresDeConfigs(CONFIGS_FRATURA)
    const cache = new Map<string, AtlasPronto | null>()
    const pronto = async (d: AtlasDescritor) => { if (!cache.has(d.id)) cache.set(d.id, await atlasPronto(d)); return cache.get(d.id)! }
    const itens: Item[] = []
    for (const f of readdirSync(join(PUB, 'casos'))) { const r = regiaoDoArquivo(f); if (r && /\.(jpe?g|png|webp)$/.test(f)) itens.push({ arq: join(PUB, 'casos', f), real: r, origem: 'casos' }) }
    const pastas: [string, Regiao][] = [['pe', 'tornozelo-pe'], ['tornozelo', 'tornozelo-pe'], ['radio-distal@PA', 'punho-mao'], ['radio-distal@perfil', 'punho-mao']]
    for (const [p, r] of pastas) if (existsSync(join(REF, p))) for (const f of readdirSync(join(REF, p))) if (/\.(jpe?g|png)$/i.test(f) && !f.startsWith('.')) itens.push({ arq: join(REF, p, f), real: r, origem: p })
    if (process.env.MEDIR_MODELO) {
      if (process.env.MEDIR_EXTERNAS) {
        itens.length = 0
        const externas: [string, Regiao][] = [['pe@AP', 'tornozelo-pe'], ['quadril-infantil', 'quadril-infantil'], ['pelve-adulto', 'pelve-quadril'], ['joelho-ap', 'perna-eixo']]
        for (const [p, real] of externas) {
          if (!existsSync(join(REF, p))) continue
          for (const f of readdirSync(join(REF, p))) if (/\.(jpe?g|png)$/i.test(f) && !f.startsWith('.')) itens.push({ arq: join(REF, p, f), real, origem: p })
        }
      }
      if (!itens.length) throw new Error('Sem imagens para a medição')
      return medirRede(process.env.MEDIR_MODELO, itens)
    }
    const saida: unknown[] = []
    for (const it of itens) {
      const nome = basename(it.arq)
      const atl = atlasParaLeitura(descr.filter((d) => basename(d.url) !== nome), 'nao-sei')
      const prontos = (await Promise.all(atl.map(pronto))).filter((x): x is AtlasPronto => !!x)
      const a = await rgba(it.arq, MAX)
      const s = sugerirFerramenta(preparar(deRGBA(a.data, a.W, a.H)), prontos, 8)
      const vistos = new Set<string>()
      const sug = s.flatMap((x) => {
        const [rota, caso] = x.ferramenta.replace(/#\d+$/, '').split(':')
        const c = casoDe(rota, caso); if (!c) return []
        if (vistos.has(rota)) return []
        vistos.add(rota)
        return [{ rota, regiao: c.regiao, grupo: grupoDaRegiao(c.regiao), escore: +x.escore.toFixed(3), confianca: +x.confianca.toFixed(3) }]
      })
      saida.push({ arq: nome, origem: it.origem, real: it.real, grupoReal: grupoDaRegiao(it.real), sug })
    }
    writeFileSync(process.env.MEDIR_SAIDA ?? '/tmp/medir-regiao.json', JSON.stringify(saida, null, 1))
  })
})
