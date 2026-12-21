/**
 * Varredura (Tales, 15/12/2026): todo número com unidade desenhado na radiografia (rótulos <text> da cena SVG)
 * precisa ter um cartão com o mesmo valor no painel lateral. Uso, com o servidor do planejador no ar:
 *   node scripts/planejador/conferir-rotulos.mjs [porta] [rota ...]
 * Sai com código 1 se algum rótulo não tiver cartão. Playwright vem do node_modules da raiz do repositório.
 * A regra de comparação (`valorSemCartao`) é a mesma do teste planejador/testes/rotulosComCartao.test.ts.
 */
import { createRequire } from 'module'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'
import fs from 'fs'
const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = resolve(aqui, '../..')
const require = createRequire(resolve(raiz, 'package.json'))
const { chromium } = require('playwright')
const porta = process.argv[2] ?? '5283'
const so = process.argv.slice(3)
const rotas = so.length ? so : [...new Set([...fs.readFileSync(resolve(raiz, 'src/planejador/v2/catalogo/casos.ts'), 'utf8').matchAll(/rota: '([a-z0-9-]+)'/g)].map((m) => m[1]))].filter((r) => !['aprender', 'glossario', 'implantes', 'atlas-3d', 'hexapode'].includes(r))
const norm = (s) => s.replace(/[−–]/g, '-').replace(/\s+/g, '').replace(/,/g, '.')
const b = await chromium.launch({ channel: 'chrome' })
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
let faltas = 0
for (const r of rotas) {
  const p = await ctx.newPage()
  await p.goto(`http://localhost:${porta}/planejamento-cirurgico/app/#/${r}`, { waitUntil: 'networkidle' })
  await p.waitForTimeout(500)
  const vistos = new Set()
  for (const modo of ['Só medir e classificar', 'Planejar a cirurgia']) {
    await p.getByRole('button', { name: modo }).first().click({ timeout: 1500 }).catch(() => {})
    for (let i = 1; i <= 6; i++) {
      const bt = p.getByRole('button', { name: new RegExp(`^${i}[. ]+\\S`) }).first()
      if (!(await bt.count())) continue
      await bt.click({ timeout: 1500 }).catch(() => {})
      await p.waitForTimeout(250)
      const det = p.locator('button.v-detalhes-btn[aria-expanded=false]')
      if (await det.count()) { await det.first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(150) }
      const { rotulos, painel } = await p.evaluate(() => {
        const svg = [...document.querySelectorAll('svg')].filter((s) => !s.closest('[class*=tu-]')).sort((a, c) => c.getBoundingClientRect().width - a.getBoundingClientRect().width)[0]
        const rotulos = svg ? [...svg.querySelectorAll('text')].filter((t) => !t.closest('.v-fantasma')).map((t) => t.textContent ?? '') : []
        const pn = document.querySelector('.v-painel')
        return { rotulos, painel: (pn ?? document.body).innerText }
      })
      const pn = norm(painel)
      for (const t of rotulos) for (const m of t.matchAll(/[-−+]?\d+(?:[.,]\d+)?\s?(?:mm|°|%)/g)) {
        const num = norm(m[0]).replace(/(mm|°|%)$/, '')
        const chave = `${r}|${i}|${modo}|${m[0]}`
        if (vistos.has(chave)) continue
        vistos.add(chave)
        if (!pn.includes(num)) { faltas++; console.log(`FALTA  ${r} · ${modo} · passo ${i}: "${t.trim()}" não tem cartão`) }
      }
    }
  }
  await p.close()
}
console.log(faltas ? `${faltas} rótulo(s) sem cartão` : 'todos os rótulos numéricos têm cartão')
await b.close()
process.exit(faltas ? 1 : 0)
