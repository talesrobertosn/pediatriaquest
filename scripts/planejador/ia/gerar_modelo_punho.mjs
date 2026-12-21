/**
 * Gera src/planejador/nucleo/motor/punhoModelos.ts (Medir sozinho do punho) a partir das radiografias de referência
 * marcadas (docs/planejador/referencias/radio-distal@PA.json e @perfil.json; imagens fora do git, em
 * ~/oq-ia/referencias). Roda o deixa-um-de-fora, calibra a regressão da confiança na validação cruzada, escolhe os
 * limiares e grava o modelo aprendido em todas as referências. Também imprime a tabela da avaliação.
 *   node scripts/planejador/ia/gerar_modelo_punho.mjs [--so-avaliar]
 */
import { createRequire } from 'node:module'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const req = createRequire(resolve(RAIZ, 'package.json'))
const cv = req('@napi-rs/canvas')
const P = await import(resolve(RAIZ, 'src/planejador/nucleo/motor/punho.ts'))
const PASTA = process.env.REFERENCIAS_PASTA ?? resolve(process.env.HOME ?? '', 'oq-ia/referencias')
const soAvaliar = process.argv.includes('--so-avaliar')

async function carregar(ref) {
  const man = JSON.parse(readFileSync(resolve(RAIZ, `docs/planejador/referencias/${ref}.json`), 'utf8'))
  const out = []
  for (const r of man.registros) {
    const f = resolve(PASTA, ref, r.imagem.arquivo)
    if (!existsSync(f)) continue
    const im = await cv.loadImage(f), k0 = r.imagem.escalaSalva || 1
    const k = Math.min(1, P.LADO_LEITURA / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k)
    const c = cv.createCanvas(W, H), g = c.getContext('2d'); g.drawImage(im, 0, 0, W, H)
    const px = g.getImageData(0, 0, W, H).data, d = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) d[i] = (0.299 * px[4 * i] + 0.587 * px[4 * i + 1] + 0.114 * px[4 * i + 2]) / 255
    out.push({ nome: r.imagem.arquivo, cinza: { w: W, h: H, d },
      gab: Object.fromEntries(r.marcos.filter((m) => m.p).map((m) => [m.id, { x: m.p.x * k0 * k, y: m.p.y * k0 * k }])),
      inc: Object.fromEntries(r.marcos.filter((m) => m.p).map((m) => [m.id, (m.incertezaPx ?? 8) * k0 * k])) })
  }
  return out
}

const MODERADA = 0.8
const pacotes = {}
for (const [vista, ref] of [['PA', 'radio-distal@PA'], ['perfil', 'radio-distal@perfil']]) {
  const refs = await carregar(ref)
  const linhas = P.deixaUmDeFora(vista, refs)
  const probs = P.probsValidacaoCruzada(linhas)
  // "alta": acima da maior probabilidade de um ponto errado (nenhum errado acima), e nunca abaixo de 0,95
  const pErrMax = Math.max(0, ...linhas.map((l, k) => (l.certo ? 0 : probs[k])))
  const alta = Math.max(0.95, Math.min(0.995, pErrMax + 0.002))
  const lim = { alta: Math.round(alta * 1000) / 1000, moderada: MODERADA }
  const tab = {}
  linhas.forEach((l, k) => {
    const t = (tab[l.id] ??= { n: 0, sug: 0, certos: 0, alta: 0, altaCertos: 0, certoSeTudo: 0 })
    t.n++; if (l.certo) t.certoSeTudo++
    if (probs[k] >= lim.moderada) { t.sug++; if (l.certo) t.certos++ }
    if (probs[k] >= lim.alta) { t.alta++; if (l.certo) t.altaCertos++ }
  })
  const tot = Object.values(tab).reduce((a, t) => ({ n: a.n + t.n, sug: a.sug + t.sug, certos: a.certos + t.certos, alta: a.alta + t.alta, altaCertos: a.altaCertos + t.altaCertos }), { n: 0, sug: 0, certos: 0, alta: 0, altaCertos: 0 })
  console.log(`\n${ref}: ${refs.length} radiografias, limiares ${JSON.stringify(lim)}`)
  console.table(tab); console.log('total', tot)
  if (soAvaliar) continue
  // modelo final: todas as referências
  const EA = vista === 'perfil' ? 'eixoLA' : 'eixoA', EB = vista === 'perfil' ? 'eixoLB' : 'eixoB'
  const perp = (rf, p) => Math.abs((p.x - rf.o.x) * rf.v.x + (p.y - rf.o.y) * rf.v.y)
  const treino = refs.flatMap((r) => { const rf = P.referenciais(r.cinza, vista).refs.find((q) => (perp(q, r.gab[EA]) + perp(q, r.gab[EB])) / 2 < 0.5 * q.w); return rf ? [{ im: r.cinza, rf, gab: r.gab }] : [] })
  const md = P.aprenderModelo(vista, treino, `punho-${vista}-1`, P.OPCOES_PUNHO)
  pacotes[vista] = P.empacotar(md, P.treinarLogistica(linhas), lim)
}
if (!soAvaliar) {
  const cab = `/**
 * GERADO por scripts/planejador/ia/gerar_modelo_punho.mjs (não editar à mão). Modelos do Medir sozinho do punho
 * (punho.ts): posições médias dos marcos no referencial do rádio, moldes (média e um por radiografia, int8 em
 * base64), a regressão da confiança e os limiares. Aprendidos em radiografias de punho do GRAZPEDWRI-DX
 * (Nagy E et al., Sci Data 2022;9:222, CC BY 4.0, https://doi.org/10.6084/m9.figshare.14825193), marcadas para o
 * app (docs/planejador/referencias/). Só números: nenhuma imagem vai junto.
 */
import type { PacoteModelo } from './punho'

`
  writeFileSync(resolve(RAIZ, 'src/planejador/nucleo/motor/punhoModelos.ts'), cab + Object.entries(pacotes).map(([v, p]) => `export const PUNHO_${v.toUpperCase()}: PacoteModelo = ${JSON.stringify(p)}\n`).join('\n'))
  console.log('\ngravado src/planejador/nucleo/motor/punhoModelos.ts')
}
