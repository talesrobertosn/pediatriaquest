// Executar contra o build de produção servido localmente.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.PLANEJADOR_URL ?? 'http://127.0.0.1:4173/planejamento-cirurgico/app/'
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  pagina.setDefaultTimeout(60000)
  const erros = [], pedidos = []
  pagina.on('pageerror', e => erros.push(e.message))
  pagina.on('response', r => { if (!r.ok()) erros.push(r.url()) })
  pagina.on('request', r => pedidos.push(new URL(r.url()).pathname))
  await pagina.goto(base, { waitUntil: 'networkidle' })
  await pagina.locator('.v-caso-rx img').first().evaluate(im => im.decode())
  const casos = pedidos.filter(p => p.includes('/casos/'))
  assert.ok(casos.length > 0 && casos.every(p => p.includes('/casos/miniaturas/') && p.endsWith('.webp')))
  assert.ok(await pagina.locator('.v-caso-rx img').first().evaluate(im => im.naturalWidth > 0 && im.naturalWidth <= 320))
  assert.ok(!pedidos.some(p => /\/(Atq|Laudo|Fratura|dicom|three|pdfjs)-/.test(p)))

  // Ao segurar o pós, o pré precisa aparecer. Se a pessoa trocar de caso, o pós atrasado deve ser descartado.
  for (const trocar of [false, true]) {
    let liberar
    const espera = new Promise(resolve => { liberar = resolve })
    const pos = '**/casos/atq-direita-autor-pos.webp'
    await pagina.route(pos, async r => { await espera; await r.continue() }, { times: 1 })
    const iniciou = pagina.waitForRequest(pos)
    await pagina.goto(base + '#/quadril?caso=coxartrose-direita-autor', { waitUntil: 'domcontentloaded' })
    await iniciou
    await pagina.getByText('Discrepância final', { exact: true }).first().waitFor({ state: 'attached' })
    assert.equal(await pagina.locator('.v-pxr').count(), 0)
    assert.ok(pedidos.some(p => p.endsWith('/casos/atq-direita-autor-pre.webp')))
    assert.ok(!pedidos.some(p => /\/dicom-|\/casos\/pelve-ap-normal-1.jpg$/.test(p)))
    if (trocar) {
      await pagina.locator('.v-setas-nome').click()
      await pagina.locator('.v-mini').filter({ hasText: 'Pelve AP normal' }).first().click()
      await pagina.locator('.v-setas-txt').getByText('Pelve AP normal', { exact: true }).waitFor()
    }
    const terminou = pagina.waitForResponse(pos)
    liberar()
    await terminou
    if (trocar) {
      await pagina.waitForLoadState('networkidle')
      assert.equal(await pagina.locator('.v-pxr').count(), 0)
    } else {
      await pagina.locator('.v-pxr').waitFor({ state: 'attached' })
      await pagina.goto('about:blank')
    }
  }
  assert.deepEqual(erros, [])
  console.log('Galeria, pré, pós e troca de caso com resposta atrasada conferidos.')
} finally {
  await navegador.close()
}
