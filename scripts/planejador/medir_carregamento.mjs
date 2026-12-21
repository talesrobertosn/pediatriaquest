// node scripts/planejador/medir_carregamento.mjs [dist] [repetições] [dist da versão anterior]
// Servidor local do build, rede 4G simulada no Chromium, contexto vazio a cada navegação.
import { createServer } from 'node:http'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'

const base = '/planejamento-cirurgico/'
const pastas = [process.argv[2] ?? 'dist', process.argv[4]].filter(Boolean)
const vezes = Number(process.argv[3] ?? 5)
if (!Number.isSafeInteger(vezes) || vezes < 1) throw new Error('Informe o número de repetições.')
const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }
// Compactar antes de iniciar para que a carga no servidor não entre no tempo de abertura.
function preparar(pasta) {
  const raiz = join(pasta, base)
  const recursos = new Map()
  for (const nome of readdirSync(raiz, { recursive: true })) {
    const ext = extname(nome)
    if (!tipos[ext]) continue
    const original = readFileSync(join(raiz, nome))
    const compactar = ['.html', '.css', '.js', '.json', '.svg'].includes(ext)
    const corpo = compactar ? gzipSync(original) : original
    const cabecalhos = { 'Content-Type': tipos[ext], 'Content-Length': corpo.length }
    if (compactar) cabecalhos['Content-Encoding'] = 'gzip'
    recursos.set(base + nome.replaceAll('\\', '/'), { corpo, cabecalhos })
  }
  return recursos
}

const recursos = pastas.map(preparar)
let atual
const servidor = createServer((req, res) => {
  const url = req.url.split('?')[0]
  const arq = atual.get(url.endsWith('/') ? url + 'index.html' : url)
  if (!arq) return res.writeHead(404).end()
  res.writeHead(200, arq.cabecalhos).end(arq.corpo)
})
async function medir(rota, origem, navegador, rede) {
  const pagina = await navegador.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' })
  const cdp = await pagina.context().newCDPSession(pagina)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', rede)
  const erros = []
  pagina.setDefaultTimeout(60000)
  pagina.on('requestfailed', r => erros.push(r.failure()?.errorText + ' ' + r.url()))
  pagina.on('pageerror', e => erros.push(e.message))
  pagina.on('response', r => { if (!r.ok()) erros.push(r.status() + ' ' + r.url()) })
  await pagina.addInitScript(() => {
    // O próximo quadro após o desenho delimita a primeira oportunidade de exibir os pixels.
    const feito = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      window.tempoRx ??= Math.round(performance.now())
    }))
    if (location.hash.includes('quadril')) {
      const desenhar = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function (...args) {
        const r = desenhar.apply(this, args)
        if (this.canvas.matches('canvas[aria-label="Radiografia com o plano"]') && args[0] instanceof ImageBitmap) feito()
        return r
      }
    } else {
      document.addEventListener('load', e => {
        if (e.target === document.querySelector('.v-caso-rx img')) void e.target.decode().then(feito)
      }, true)
    }
  })
  await pagina.goto(origem + base + 'app/#/' + rota, { waitUntil: 'domcontentloaded' })
  await pagina.waitForFunction(() => window.tempoRx > 0, undefined, { timeout: 60000 })
  // O tempo do pré já foi registrado. Incluir o pós no volume total em ambas as revisões.
  if (rota) await pagina.locator('.v-pxr').waitFor({ state: 'attached' })
  else await pagina.waitForFunction(() => [...document.querySelectorAll('.v-caso-rx img')].every(im => !im.offsetWidth || im.complete))
  await pagina.evaluate(() => document.fonts.ready.then(() => true))
  await pagina.waitForLoadState('networkidle')
  if (erros.length) throw new Error(erros.join('\n'))
  const amostra = await pagina.evaluate(() => {
    const alvo = document.querySelector(location.hash.includes('quadril') ? 'canvas[aria-label="Radiografia com o plano"]' : '.v-caso-rx img')
    const caixa = alvo.getBoundingClientRect()
    if (caixa.top >= innerHeight || caixa.bottom <= 0 || !caixa.width || !caixa.height) throw new Error('Radiografia fora da tela.')
    const recursos = performance.getEntriesByType('resource')
    const bytes = re => recursos.filter(r => re.test(r.name)).reduce((s, r) => s + r.encodedBodySize, 0)
    return {
      rxMs: window.tempoRx, fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
      js: bytes(/\.js$/), css: bytes(/\.css$/), imagens: bytes(/\.(jpg|webp|png)$/), total: bytes(/./) + performance.getEntriesByType('navigation')[0].encodedBodySize,
      pacotes: recursos.filter(r => /\.js$/.test(r.name)).map(r => r.name.split('/').at(-1)).sort(),
    }
  })
  await pagina.close()
  return amostra
}

const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve))
  const origem = 'http://127.0.0.1:' + servidor.address().port
  const rede = { offline: false, latency: 80, downloadThroughput: 4_000_000 / 8, uploadThroughput: 1_500_000 / 8, connectionType: 'cellular4g' }
  console.log(JSON.stringify({ chromium: navegador.version(), rede }))
  for (const rota of ['', 'quadril?caso=coxartrose-direita-autor']) {
    const tempos = pastas.map(() => [])
    for (let i = 0; i < vezes; i++) {
      // Alternar a ordem evita que um mesmo build seja sempre o primeiro da dupla.
      const ordem = pastas.map((_, indice) => indice)
      if (i % 2) ordem.reverse()
      for (const indice of ordem) {
        atual = recursos[indice]
        const amostra = await medir(rota, origem, navegador, rede)
        console.log(JSON.stringify({ pasta: pastas[indice], rota, i, ...amostra }))
        tempos[indice].push(amostra.rxMs)
      }
    }
    for (const [indice, amostras] of tempos.entries()) {
      amostras.sort((a, b) => a - b)
      const medianaMs = (amostras[Math.floor((vezes - 1) / 2)] + amostras[Math.floor(vezes / 2)]) / 2
      console.log(JSON.stringify({ pasta: pastas[indice], rota, amostras, medianaMs }))
    }
  }
} finally {
  await navegador.close()
  servidor.close()
}
