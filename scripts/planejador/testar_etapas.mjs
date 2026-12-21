// Com npm run dev:planejador ativo, rode node scripts/planejador/testar_etapas.mjs [URL do app]
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5212/planejamento-cirurgico/app/'
const nav = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: process.env.CANAL ?? 'chrome' })
try {
  const p = await nav.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(90000)
  const erros = []
  p.on('pageerror', e => { erros.push(e.message); console.error(e.message) })
  for (const [rota, n] of [['joelho', 4], ['osteotomia', 4], ['joelho-curto', 5], ['placa', 3], ['quadril?caso=pelve-1', 6]]) {
    await p.goto(base + '#/' + rota)
    const passos = p.locator('.v-passo')
    await passos.nth(1).click()
    const medidas = p.locator('.v-dock .v-ferr').filter({ hasText: /^\d+\./ })
    await medidas.first().waitFor()
    assert.equal(await medidas.count(), n, rota)
    const cores = new Set()
    for (let i = 0; i < n; i++) {
      await medidas.nth(i).click()
      const instrucao = p.locator('.v-instrucao.com-cor').first()
      await instrucao.waitFor()
      const cor = await instrucao.evaluate(e => e.style.getPropertyValue('--cor-etapa'))
      assert.equal(await medidas.nth(i).evaluate(e => e.style.getPropertyValue('--cor-etapa')), cor)
      cores.add(cor)
      if (!rota.startsWith('quadril')) {
        const pontos = await p.locator('.v-ordem b').allTextContents()
        assert.deepEqual(pontos, [String(i * 2 + 1), String(i * 2 + 2)])
        const alcas = await p.locator('svg .v-marco[role=button]').evaluateAll(els => [...new Set(els.map(el => el.getAttribute('aria-label')))])
        assert.equal(alcas.length, 2, rota + ' ' + alcas.join(', '))
      }
    }
    assert.equal(cores.size, n)
    console.log(rota, '·', n, 'medidas com cores distintas.')
    await p.goto(base + '#/')
    await p.locator('.v-inicio').waitFor()
  }
  assert.deepEqual(erros, [])
} finally {
  await nav.close()
}
