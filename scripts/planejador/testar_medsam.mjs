// Vite local do planejador. Apenas o Worker do MedSAM é simulado neste teste de interação.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const base = process.env.PLANEJADOR_URL ?? 'http://localhost:5173/planejamento-cirurgico/app/'
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const p = await navegador.newPage({ viewport: { width: 1280, height: 800 } })
  p.setDefaultTimeout(180000)
  const erros = []
  p.on('pageerror', e => erros.push(e.message))
  await p.addInitScript(() => {
    const Nativo = window.Worker
    window.pedidos = []
    window.Worker = class {
      constructor(url, opts) {
        if (!String(url).includes('medsam.worker')) return new Nativo(url, opts)
      }
      postMessage({ w, h, ponto, rgba }) {
        window.pedidos.push({ w, h, ponto, pixels: rgba?.length ?? 0 })
        const data = window.resposta ?? { tipo: 'fim', caminho: 'M100 100L200 200' }
        // Mesmo que uma resposta chegue após cancelar, não deve aparecer sobre a próxima imagem.
        setTimeout(() => this.onmessage({ data }), window.atraso ?? 0)
      }
      terminate() {}
    }
  })
  const botao = name => p.getByRole('button', { name, exact: true })
  const ativar = botao('Contornar com IA')
  await p.goto(base + '#/radio-distal')
  await p.locator('.v-passos').waitFor()
  await p.locator('.v-carregando').waitFor({ state: 'detached' })
  await p.locator('.v-passos button').nth(1).click()
  await ativar.click()
  assert.equal(await p.evaluate(() => window.pedidos.length), 0)
  const pos = await p.locator('[data-visor-svg] > svg[viewBox] image').first().evaluate(el => {
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  const tocar = () => p.mouse.click(pos.x, pos.y)
  await tocar()
  await botao('Usar como guia').waitFor()
  const [img] = await p.evaluate(() => window.pedidos)
  assert.equal(img.pixels, img.w * img.h * 4)
  assert.equal(Math.max(img.w, img.h), 1024)
  assert.ok(Math.abs(img.ponto.x - img.w / 2) < 5 && Math.abs(img.ponto.y - img.h / 2) < 5)
  assert.equal(await p.locator('.ms-alvo').count(), 0)
  await botao('Usar como guia').click()
  await botao('Remover guia').click()
  assert.equal(await p.locator('.ms-contorno').count(), 0)
  await p.evaluate(() => { window.resposta = { tipo: 'fim', caminho: null } })
  await ativar.click()
  await tocar()
  await p.getByText(/Contorno incerto/).waitFor()
  await p.evaluate(() => { window.resposta = { tipo: 'erro' } })
  await botao('Outro ponto').click()
  await tocar()
  await p.getByText(/MedSAM indisponível/).waitFor()
  assert.equal(await p.evaluate(() => window.pedidos.at(-1).pixels), 0)
  await p.locator('.ms-ferramenta').getByText('Descartar').click()
  await p.evaluate(() => { window.atraso = 1200; window.resposta = undefined })
  await ativar.click()
  await tocar()
  await p.locator('.ms-ferramenta').getByText('Cancelar').click()
  await p.waitForTimeout(1500)
  assert.equal(await p.locator('.ms-contorno, .ms-alvo').count(), 0)
  await p.locator('.v-passos button').first().click()
  await ativar.waitFor({ state: 'detached' })
  await p.goto(base + '#/quadril?caso=coxartrose-direita-autor')
  await p.getByRole('img', { name: 'Radiografia com o plano' }).waitFor()
  await p.locator('.v-passos').waitFor()
  await p.locator('.v-carregando').waitFor({ state: 'detached' })
  await p.locator('.v-passos button').nth(1).click()
  await ativar.click()
  await p.locator('.ms-alvo').click()
  await botao('Usar como guia').click()
  await p.setViewportSize({ width: 390, height: 844 })
  await botao('Remover guia').waitFor()
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await botao('Remover guia').click()
  assert.deepEqual(erros, [])
  console.log('MedSAM · SVG e ATQ, confirmação, abstenção, falha, cancelamento e visor estreito passaram.')
} finally { await navegador.close() }
