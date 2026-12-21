// Abre as rotas principais num navegador sem interface e lista erros de console e de rede.
// Uso: node scripts/ped/sondar_rotas.mjs [porta] [pasta-de-prints]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const porta = process.argv[2] ?? '5180'
const pasta = process.argv[3] ?? '.capturas/ped'
const ROTAS = ['/', '/treinar', '/resumos', '/cronograma', '/dados', '/ranking', '/sobre', '/entrar', '/revisao', '/flashcards', '/conquistas', '/assinatura', '/atlas', '/videos', '/rota-que-nao-existe']
mkdirSync(pasta, { recursive: true })

async function abrir() {
  for (const canal of [undefined, 'msedge', 'chrome']) {
    try { return await chromium.launch(canal ? { channel: canal } : {}) } catch { /* tenta o próximo */ }
  }
  throw new Error('Nenhum navegador disponível para o Playwright.')
}

const navegador = await abrir()
let falhas = 0
for (const rota of ROTAS) {
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 } })
  const pagina = await contexto.newPage()
  const erros = []
  pagina.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 300)) })
  pagina.on('pageerror', (e) => erros.push('exceção: ' + String(e).slice(0, 300)))
  pagina.on('requestfailed', (r) => erros.push('rede: ' + r.url() + ' ' + (r.failure()?.errorText ?? '')))
  pagina.on('response', (r) => { if (r.status() >= 400) erros.push(`http ${r.status()}: ${r.url()}`) })
  await pagina.goto(`http://localhost:${porta}/#${rota}`, { waitUntil: 'networkidle' }).catch((e) => erros.push('goto: ' + e.message))
  await pagina.waitForTimeout(3500)
  const titulo = await pagina.title()
  const texto = (await pagina.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ')
  const orto = (await pagina.locator('body').innerText().catch(() => '')).match(/orto[a-zçõã ]*|TEOT|TARO|SBOT/gi) ?? []
  const nome = rota === '/' ? 'inicio' : rota.slice(1).replace(/\//g, '-')
  await pagina.screenshot({ path: `${pasta}/${nome}.png`, fullPage: true }).catch(() => {})
  console.log(`\n== ${rota} | ${titulo}`)
  console.log('   texto: ' + texto.slice(0, 260))
  if (orto.length) console.log('   cita ortopedia: ' + [...new Set(orto.map((s) => s.trim()))].slice(0, 12).join(' | ') + ` (${orto.length})`)
  for (const e of [...new Set(erros)]) console.log('   ERRO ' + e)
  falhas += erros.length
  await contexto.close()
}
await navegador.close()
console.log(`\nTotal de erros: ${falhas}`)
