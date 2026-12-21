// Com npm run dev:planejador ativo, rode node scripts/planejador/testar_subir.mjs [URL do app].
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const nav = await chromium.launch({ channel: process.env.CANAL ?? 'chrome' })
try {
  const p = await nav.newPage()
  await p.goto(process.argv[2] ?? 'http://localhost:5212/planejamento-cirurgico/app/')
  const abrir = p.locator('.v-subir-btn')
  const dialogo = p.getByRole('dialog')
  const fechar = dialogo.getByRole('button', { name: 'Fechar' })
  const foco = async (el) => assert(await el.evaluate((x) => x === document.activeElement), 'Foco esperado em ' + el)
  async function subir(botao) {
    const [seletor] = await Promise.all([p.waitForEvent('filechooser'), botao.click()])
    await seletor.setFiles({
      name: 'femur'.repeat(24) + '.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
    })
    await dialogo.waitFor()
    await foco(fechar)
  }
  for (const width of [320, 375, 1280]) {
    await p.setViewportSize({ width, height: width > 640 ? 840 : 568 })
    await subir(abrir)
    assert.equal(await dialogo.getByRole('heading', { name: 'Qual é a incidência?' }).count(), 1)
    assert.equal(await dialogo.getByRole('radio').count(), 8)
    assert.equal(await dialogo.getByRole('radio', { checked: true }).count(), 0)
    const continuar = dialogo.getByRole('button', { name: 'Continuar' })
    assert(await continuar.isDisabled())
    assert(await dialogo.locator('.v-folha').evaluate((el) =>
      el.scrollWidth === el.clientWidth && [...el.querySelectorAll('.v-incidencia-opcoes label')].every((x) => {
        const r = x.getBoundingClientRect()
        return r.height >= 44 && r.right <= el.getBoundingClientRect().right
      })), 'Incidências fora da folha ou alvos pequenos')
    await p.keyboard.press('Shift+Tab')
    await foco(dialogo.getByRole('radio', { name: 'AP/PA' }))
    await p.keyboard.press('Tab')
    await foco(fechar)
    await p.keyboard.press('Tab')
    await foco(dialogo.getByRole('radio', { name: 'AP/PA' }))
    await p.keyboard.press('ArrowLeft')
    await foco(dialogo.getByRole('radio', { name: 'Não sei' }))
    await p.keyboard.press('ArrowLeft')
    await foco(dialogo.getByRole('radio', { name: 'PA + oblíqua' }))
    await p.keyboard.press('Tab')
    await p.keyboard.press('Enter')
    await dialogo.getByRole('button', { name: 'Ler a imagem e sugerir a ferramenta' }).click()
    await dialogo.getByRole('status').waitFor()
    await foco(dialogo.getByRole('heading', { name: 'Pela imagem' }))
    await dialogo.getByRole('searchbox').fill('zzzzzzzzz')
    await p.keyboard.press('Escape')
    await dialogo.waitFor({ state: 'detached' })
    await foco(abrir)
    const alternativo = p.locator('.v-subir-mais button:visible').first()
    await subir(alternativo)
    await fechar.click()
    await foco(alternativo)
    if (width > 640) {
      await subir(abrir)
      await p.mouse.click(8, 8)
      await foco(abrir)
    }
    console.log('Subir radiografia OK', width)
  }
} finally {
  await nav.close()
}
