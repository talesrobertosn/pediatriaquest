// Com npm run dev:planejador ativo, rode node scripts/planejador/testar_alvo.mjs [URL do app].
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5212/planejamento-cirurgico/app/'
const nav = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--disable-gpu'] })
try {
  const p = await nav.newPage({ viewport: { width: 1280, height: 840 } })
  p.setDefaultTimeout(150000)
  const erros = []
  p.on('pageerror', e => erros.push(e.message))
  const passos = p.locator('.v-passo')
  const detalhe = p.getByRole('button', { name: /Joelho ampliado/ })
  const visor = p.locator('.v-visor svg[preserveAspectRatio]').first()
  const altura = () => visor.evaluate(el => el.viewBox.baseVal.height)
  await p.goto(base + '#/osteotomia')
  await passos.nth(0).click()
  const inteira = await altura()
  await passos.nth(2).click()
  const alvo = p.getByRole('slider', { name: 'Alvo da linha de carga' })
  await alvo.press('ArrowRight')
  assert.equal(await alvo.inputValue(), '50.5')
  await p.getByRole('button', { name: /Fujisawa/ }).click()
  assert.equal(await alvo.inputValue(), '62.5')
  const texto = await p.locator('.v-painel-rola').innerText()
  assert.match(texto, /Cunha de abertura na borda medial/)
  assert.match(texto, /Correção grande/)
  assert.match(texto, /Linha de carga depois/i)
  for (const i of [2, 3, 4]) {
    await passos.nth(i).click()
    await detalhe.waitFor()
    if (i < 4) assert.ok(await altura() < inteira)
    console.log('Osteotomia', i + 1, 'com joelho ampliado')
  }
  for (const rota of ['joelho', 'cora']) {
    await p.goto(base + '#/')
    await p.locator('.v-inicio').waitFor()
    await p.goto(base + '#/' + rota)
    await passos.nth(1).click()
    await detalhe.waitFor()
    if (rota === 'joelho') {
      const botoes = p.getByRole('group', { name: 'Pontos da panorâmica' }).getByRole('button')
      assert.equal(await botoes.count(), 8)
      const legenda = await detalhe.locator('small').innerText()
      for (const botao of await botoes.all()) {
        assert.ok(legenda.includes(await botao.innerText()))
        await botao.click()
        assert.equal(await botao.getAttribute('aria-pressed'), 'true')
      }
    }
    console.log(rota, 'com joelho ampliado')
  }
  assert.deepEqual(erros, [])
} finally {
  await nav.close()
}
