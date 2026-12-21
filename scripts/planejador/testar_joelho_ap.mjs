// Execute com servidor VITE_REDE_LOCAL=1, REDE_PASTA contendo joelho.onnx e ort/.
// node scripts/planejador/testar_joelho_ap.mjs pasta-com-os-jpg-do-manifesto [URL do app]
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const base = process.argv[3] ?? 'http://localhost:5212/planejamento-cirurgico/app/'
const nav = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: process.env.CANAL ?? 'chrome' })
try {
  const p = await nav.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(150000)
  const erros = []
  p.on('pageerror', e => erros.push(e.message))
  p.on('requestfailed', r => console.log('Falha de rede', r.url().slice(0, 110)))
  const entrada = p.locator('input[type=file]').first()
  const analisar = async () => {
    await p.locator('.v-medir select').selectOption('esquerda')
    await p.getByRole('button', { name: 'Sugerir centros' }).click()
    await p.getByRole('button', { name: 'Cancelar análise' }).waitFor({ state: 'detached' })
    assert.doesNotMatch(await p.locator('.v-medir').innerText(), /Não foi possível/)
  }
  const confirmar = p.getByRole('button', { name: /^Confirmar centro/ })
  const faltam = p.locator('.v-falta-marcar').first()
  await p.goto(base + '#/joelho')
  await entrada.setInputFiles(resolve(process.argv[2], '01959205_1x1.jpg'))
  await analisar()
  console.log('Proposta da primeira medida', await confirmar.first().innerText())
  assert.equal(await confirmar.count(), 1)
  assert.match(await confirmar.first().innerText(), /cabeça femoral/i)
  assert.match(await faltam.innerText(), /8 de 8/)
  await p.locator('svg .v-marco[role="button"]').first().click()
  assert.equal(await confirmar.count(), 1)
  assert.match(await confirmar.first().innerText(), /joelho no fêmur/i)
  assert.match(await faltam.innerText(), /7 de 8/)
  console.log('Apenas um centro confirmado.')
  const branca = await p.evaluate(() => {
    const tela = document.createElement('canvas')
    tela.width = 128
    tela.height = 1024
    const ctx = tela.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 128, 1024)
    return tela.toDataURL().split(',')[1]
  })
  await entrada.setInputFiles({ name: 'vazia.png', mimeType: 'image/png', buffer: Buffer.from(branca, 'base64') })
  await p.locator('.v-medir select:has(option[value=""]:checked)').waitFor()
  assert.equal(await confirmar.count(), 0)
  assert.match(await faltam.innerText(), /8 de 8/)
  await analisar()
  assert.equal(await confirmar.count(), 0)
  assert.match(await p.locator('.v-medir').innerText(), /Sem sugestão para o ponto atual/)
  assert.deepEqual(erros, [])
  console.log('Troca de imagem e abstenção sem sugestões.')
} finally {
  await nav.close()
}
