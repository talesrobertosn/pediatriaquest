// Com o Vite do planejador em execução. Capturas opcionais ficam fora do repositório.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'

const base = process.env.PLANEJADOR_URL ?? 'http://localhost:5173/planejamento-cirurgico/app/'
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  for (const width of [1280, 1440, 1920, 390]) {
    const pagina = await navegador.newPage({ viewport: { width, height: 900 } })
    pagina.setDefaultTimeout(15000)
    const foto = async nome => {
      if (process.env.CAPTURAS) await pagina.screenshot({ path: join(process.env.CAPTURAS, nome + '-' + width + '.png') })
    }
    const abrir = async rota => {
      await pagina.goto(base + '#/' + rota)
      await pagina.locator('.v-painel').waitFor()
    }
    await abrir('quadril?caso=pelve-1')
    const painel = pagina.locator('.v-painel-rola')
    await painel.getByText('Discrepância final', { exact: true }).first().waitFor({ state: 'attached' })
    assert.equal(await pagina.locator('.v-borda-aviso').count(), 0)
    assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await foto('conferir')
    if (width >= 1280) {
      const passo = nome => pagina.locator('button.v-passo').filter({ hasText: nome }).click()
      await passo('Implante')
      const tamanho = painel.locator('.v-passo-mm b').first()
      const antes = await tamanho.textContent()
      await pagina.keyboard.press('.')
      assert.notEqual(await tamanho.textContent(), antes)
      await pagina.keyboard.press(',')
      assert.equal(await tamanho.textContent(), antes)
      assert.ok(pagina.url().endsWith('pelve-1'))
      assert.ok(await pagina.locator('.v-borda-aviso').count())
      assert.equal(await painel.locator('.v-planejar button.primario').count(), 0)
      await painel.getByText('Mais opções', { exact: true }).click()
      const modelo = painel.getByLabel('Modelo da haste')
      assert.match(await modelo.locator('option:checked').innerText(), /Haste cônica/)
      assert.ok(await painel.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      await foto('implante')
      await passo('Marcar')
      const lado = painel.getByRole('group', { name: 'Lado operado' })
      await lado.getByText('Esquerdo').click()
      await painel.getByText(/Marcando o lado esquerdo/).waitFor()
      await painel.getByLabel('Marcar também o lado sadio').check()
      await painel.getByText(/Marcando o lado direito/).waitFor()
      assert.equal(await lado.getByText('Esquerdo').getAttribute('aria-pressed'), 'true')
      await foto('marcar')
      await abrir('placa?caso=afundamento')
      await pagina.locator('button.v-passo').filter({ hasText: 'Parafusos' }).waitFor()
      assert.equal(await pagina.locator('.v-borda-aviso').count(), 0)
      await foto('placa')
    }
    await pagina.close()
    console.log('ATQ conferida em', width, 'px')
  }
} finally {
  await navegador.close()
}
