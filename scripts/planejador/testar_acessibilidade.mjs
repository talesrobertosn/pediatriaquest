// Teste com o Vite do planejador ligado. Capturas opcionais ficam fora do repositório.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const base = process.env.PLANEJADOR_URL ?? 'http://localhost:5173/planejamento-cirurgico/app/'
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM })

function medirTela() {
  const controles = [...document.querySelectorAll('button:not(:disabled),a[href],select,input:not([type=hidden]),summary,[role=button],g.v-marco[tabindex="0"]')]
    .filter(el => {
      const r = el.getBoundingClientRect()
      return !el.closest('[aria-hidden=true]') && getComputedStyle(el).visibility !== 'hidden' && r.width > 0 && r.height > 0 && r.y < innerHeight && r.bottom > 0
    })
  const pequeno = r => r.width < 43.99 || r.height < 43.99
  const menores = controles.filter(el => pequeno(el.getBoundingClientRect()))
  const falhas = menores.filter(el => {
    const r = el.closest('label')?.getBoundingClientRect()
    return !r || pequeno(r)
  }).map(el => el.outerHTML.slice(0, 100))
  return { controles: controles.length, menores: menores.length, falhas, largura: document.documentElement.scrollWidth }
}

try {
  const p = await navegador.newPage({ viewport: { width: 1280, height: 800 } })
  p.setDefaultTimeout(120000)
  const erros = []
  p.on('pageerror', e => erros.push(e.message))
  for (const rota of ['joelho-perfil', 'transtrocanterica', 'quadril?caso=pelve-1']) {
    await p.goto(base + '#/' + rota)
    await p.locator('.v-topo-titulo b').filter({ hasText: rota === 'joelho-perfil' ? 'Joelho em perfil' : rota === 'transtrocanterica' ? 'Transtrocantérica' : 'Prótese total do quadril' }).waitFor()
    await p.waitForTimeout(1200)
    if (rota === 'joelho-perfil') await p.locator('.v-passo').filter({ hasText: 'Conferir' }).first().click()
    else await p.locator('.v-passo').filter({ hasText: 'Marcar' }).first().click()
    await p.locator('.v-carregando').waitFor({ state: 'hidden' })
    for (const width of [1280, 390, 1920]) {
      await p.setViewportSize({ width, height: 800 })
      await p.waitForTimeout(500) // transição do painel e ajuste da imagem
      const m = await p.evaluate(medirTela)
      if (process.env.CAPTURAS) await p.screenshot({ path: process.env.CAPTURAS + '/n10-' + rota.split('?')[0] + '-' + width + '.png' })
      console.log(rota, width, JSON.stringify(m))
      assert.equal(m.largura, width)
      assert.deepEqual(m.falhas, [])
      const recorte = await p.locator('.v-rodape-painel.final .v-btn').evaluateAll(itens =>
        itens.some(el => el.getBoundingClientRect().x < 0 || el.getBoundingClientRect().right > innerWidth))
      assert.equal(recorte, false)
    }
    await p.setViewportSize({ width: 1280, height: 800 })
    const salvar = p.getByRole('button', { name: 'Salvar e exportar' }).first()
    await salvar.focus()
    await p.keyboard.press('Enter')
    await p.locator('dialog[open]').waitFor()
    for (const tecla of ['Shift+Tab', 'Tab']) {
      await p.keyboard.press(tecla)
      assert(await p.evaluate(() => Boolean(document.activeElement.closest('dialog'))))
    }
    await p.keyboard.press('Escape')
    await p.locator('dialog[open]').waitFor({ state: 'detached' })
    assert(await salvar.evaluate(el => document.activeElement === el))
    assert.equal(await p.locator('[aria-hidden=true] g.v-marco[tabindex="0"]').count(), 0)
    if (rota === 'transtrocanterica') {
      const marco = p.locator('svg[data-principal] g[data-ponto]').first()
      await marco.focus()
      assert.match(await marco.getAttribute('aria-label'), /^Ponto 1 de \d+, /)
      const x = await marco.locator('circle').first().getAttribute('cx')
      await p.keyboard.press('ArrowRight')
      await p.waitForFunction(antes => document.querySelector('svg[data-principal] g[data-ponto] circle')?.getAttribute('cx') !== antes, x)
    }
    if (rota.startsWith('quadril')) {
      await p.locator('.v-teclado-atq summary').click()
      const painel = p.locator('.v-teclado-atq')
      if (await painel.locator('select').count()) await painel.locator('select').selectOption({ index: 1 })
      await painel.locator('button').first().focus()
      await p.keyboard.press('Enter')
      const alvo = p.locator('.v-alvo-atq')
      await alvo.waitFor()
      const x = await alvo.getAttribute('style')
      await p.keyboard.press('ArrowRight')
      await p.waitForFunction(antes => document.querySelector('.v-alvo-atq')?.getAttribute('style') !== antes, x)
      await p.keyboard.press('Escape')
      await alvo.waitFor({ state: 'detached' })
    }
  }
  assert.deepEqual(erros, [])
} finally {
  await navegador.close()
}
