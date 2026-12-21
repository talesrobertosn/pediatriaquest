// Sonda de telas do Ped: abre todas as rotas do App em 1280 e 390 de largura, nos temas claro e escuro,
// tira print de cada uma e falha só por erro de verdade.
//
// Uso: node scripts/ped/sondar_rotas.mjs [porta] [pasta-de-prints] [--so=/rota,/outra] [--rapido]
//   --rapido: só 1280 claro e 390 escuro (metade do tempo).
// Sai com código 1 se houver erro de verdade; o resumo fica em <pasta>/sonda.json.
//
// As rotas saem do próprio código: os `case '...'` de src/App.tsx, mais as flags de src/especialidade.
// Rota de recurso LIGADO não pode cair em "página não existe"; rota de recurso DESLIGADO tem de cair.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const args = process.argv.slice(2)
const posicionais = args.filter((a) => !a.startsWith('--'))
const porta = posicionais[0] ?? '5180'
const pasta = posicionais[1] ?? '.capturas/ped'
const so = args.find((a) => a.startsWith('--so='))?.slice(5).split(',')
const rapido = args.includes('--rapido')
const BASE = `http://localhost:${porta}/`
mkdirSync(pasta, { recursive: true })

// ---- Rotas, lidas do código ----
const app = readFileSync('src/App.tsx', 'utf8')
const indice = readFileSync('src/especialidade/index.ts', 'utf8')
const ped = readFileSync('src/especialidade/ped.ts', 'utf8')
const flags = Object.fromEntries([...ped.matchAll(/^\s{4}(\w+):\s*(true|false),/gm)].map((m) => [m[1], m[2] === 'true']))
const recursoDaRota = Object.fromEntries(
  [...(indice.match(/RECURSO_DA_ROTA[^=]*=\s*\{([\s\S]*?)\n\}/)?.[1] ?? '').matchAll(/['"]?([\w-]+)['"]?:\s*'(\w+)'/g)].map((m) => [m[1], m[2]]),
)
const corpo = app.slice(app.indexOf('function paginaDaRota'), app.indexOf('const PAGINAS_DO_ACERVO'))
const primeiros = [...new Set([...corpo.matchAll(/case '([\w-]+)':/g)].map((m) => m[1]))].filter((p) => p !== 'dev')
const ligada = (p) => !(recursoDaRota[p] && flags[recursoDaRota[p]] === false)
// Rotas com segundo segmento ou consulta que mudam a tela.
const EXTRAS = ['/resumos/frases', '/questao/ID-QUE-NAO-EXISTE', '/conta/assinatura', '/ranking?aba=flashcards', '/contato?assunto=erro']
const NUNCA_EXISTE = ['/rota-que-nao-existe']
const TODAS = [
  { rota: '/', espera: 'pagina' },
  ...primeiros.map((p) => ({ rota: '/' + p, espera: ligada(p) ? 'pagina' : 'naoexiste' })),
  ...EXTRAS.map((r) => {
    const p = r.split(/[/?]/)[1]
    const fora = !ligada(p) || (r.startsWith('/conta/assinatura') && flags.planos === false)
    return { rota: r, espera: fora ? 'naoexiste' : 'pagina' }
  }),
  ...NUNCA_EXISTE.map((r) => ({ rota: r, espera: 'naoexiste' })),
]
const ROTAS = TODAS.filter((r) => !so || so.includes(r.rota))

const COMBOS = [
  { largura: 1280, altura: 900, tema: 'claro' },
  { largura: 1280, altura: 900, tema: 'escuro' },
  { largura: 390, altura: 844, tema: 'claro' },
  { largura: 390, altura: 844, tema: 'escuro' },
].filter((c, i) => !rapido || i === 0 || i === 3)

// ---- O que não é erro de verdade ----
const RUIDO = [
  /Permissions policy violation: unload/i,
  /Download the React DevTools/i,
  /\[vite\]/i,
  /net::ERR_ABORTED/i, // pedido cancelado porque a página trocou de rota
]
const ehRuido = (texto) => RUIDO.some((r) => r.test(texto))
const NAO_EXISTE = /Esta página não existe por aqui|Fratura no caminho/
const TERMOS_ORTO = /orto[a-zçõã]*|TEOT|TARO|SBOT|SBCM|ortop[eé]d\w*/gi
const HOSTS_PROIBIDOS = /ortoquestoes|supabase\.co|mercadopago|pagar\.me|asaas/i

async function abrir() {
  for (const canal of [undefined, 'msedge', 'chrome']) {
    try { return await chromium.launch(canal ? { channel: canal } : {}) } catch { /* tenta o próximo */ }
  }
  throw new Error('Nenhum navegador disponível para o Playwright.')
}

const nomeDe = (rota) => (rota === '/' ? 'inicio' : rota.slice(1).replace(/[^\w-]+/g, '-'))

async function sondar(navegador, { rota, espera }, combo) {
  const contexto = await navegador.newContext({
    viewport: { width: combo.largura, height: combo.altura },
    isMobile: combo.largura < 600, hasTouch: combo.largura < 600,
    colorScheme: combo.tema === 'escuro' ? 'dark' : 'light',
  })
  await contexto.addInitScript((tema) => {
    try { localStorage.setItem('pedquestoes:tema', JSON.stringify(tema)) } catch { /* sem armazenamento */ }
  }, combo.tema)
  const pagina = await contexto.newPage()
  const erros = []
  const externos = new Set()
  pagina.on('console', (m) => { if (m.type() === 'error' && !ehRuido(m.text())) erros.push('console: ' + m.text().slice(0, 300)) })
  pagina.on('pageerror', (e) => erros.push('exceção: ' + String(e).slice(0, 300)))
  pagina.on('requestfailed', (r) => {
    const texto = r.url() + ' ' + (r.failure()?.errorText ?? '')
    if (!ehRuido(texto)) erros.push('rede: ' + texto)
  })
  pagina.on('request', (r) => {
    const u = r.url()
    // kaspersky-labs: o antivírus desta máquina injeta um script em toda página; não é do site.
    if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:') && !/kaspersky-labs\.com/.test(u)) externos.add(u.split('?')[0])
  })
  pagina.on('response', (r) => { if (r.status() >= 400) erros.push(`http ${r.status()}: ${r.url()}`) })
  await pagina.goto(`${BASE}#${rota}`, { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => erros.push('goto: ' + e.message.split('\n')[0]))
  await pagina.waitForTimeout(2200)

  const medida = await pagina.evaluate(() => {
    const largura = document.documentElement.clientWidth
    const visivel = (el) => { const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && el.getClientRects().length > 0 }
    // Elementos que passam da borda direita da tela (causa de rolagem lateral no celular).
    const vazando = []
    for (const el of document.querySelectorAll('body *')) {
      if (!visivel(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.right > largura + 2 && r.left < largura) {
        // só conta se nenhum antepassado recorta (overflow hidden/auto/scroll)
        let recortado = false
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX
          if (o !== 'visible') { recortado = true; break }
        }
        if (!recortado) vazando.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} (direita ${Math.round(r.right)})`)
      }
    }
    // Links e botões sem destino nem ação aparente.
    const mortos = []
    for (const a of document.querySelectorAll('a')) {
      if (!visivel(a)) continue
      const h = a.getAttribute('href')
      if (h === null || h === '' || h === '#') mortos.push('a: ' + (a.textContent ?? '').trim().slice(0, 40))
    }
    const links = [...document.querySelectorAll('a[href^="#/"]')].filter(visivel).map((a) => a.getAttribute('href').slice(1))
    return {
      rolagemLateral: document.documentElement.scrollWidth - largura,
      vazando: [...new Set(vazando)].slice(0, 8),
      mortos: [...new Set(mortos)].slice(0, 8),
      links: [...new Set(links)],
      h1: [...document.querySelectorAll('h1')].filter(visivel).map((h) => h.textContent.trim()).slice(0, 3),
      tema: document.documentElement.dataset.tema ?? '',
      temMain: !!document.querySelector('main'),
    }
  }).catch((e) => ({ erro: String(e) }))

  const titulo = await pagina.title()
  const corpoTexto = await pagina.locator('body').innerText().catch(() => '')
  const texto = ((await pagina.locator('main').innerText({ timeout: 1500 }).catch(() => '')) || corpoTexto).replace(/\s+/g, ' ')
  const naoExiste = NAO_EXISTE.test(corpoTexto)
  const orto = [...new Set((corpoTexto.match(TERMOS_ORTO) ?? []).map((s) => s.trim()))]

  const problemas = []
  if (medida.erro) problemas.push('medida falhou: ' + medida.erro)
  if (espera === 'pagina' && naoExiste) problemas.push('rota ligada caiu em "página não existe"')
  if (espera === 'naoexiste' && !naoExiste) problemas.push('rota desligada NÃO mostra "página não existe"')
  // O painel do administrador tem casca própria, sem <main>: só cobra o <main> de rota ligada fora dele.
  if (!medida.erro && !medida.temMain && espera === 'pagina' && !rota.startsWith('/admin')) problemas.push('sem <main> na tela')
  if (!medida.erro && texto.length < 20) problemas.push('tela vazia (menos de 20 letras no conteúdo)')
  if (/Esta página não abriu|O site foi atualizado/i.test(corpoTexto)) problemas.push('tela de erro do site (ErroDePagina)')
  if (!medida.erro && medida.tema && medida.tema !== combo.tema) problemas.push(`tema pedido ${combo.tema}, aplicado ${medida.tema}`)
  if (!medida.erro && medida.rolagemLateral > 2) problemas.push(`rolagem lateral de ${medida.rolagemLateral}px: ${medida.vazando.join('; ') || 'sem culpado visível'}`)
  const proibidos = [...externos].filter((u) => HOSTS_PROIBIDOS.test(u))
  if (proibidos.length) problemas.push('fala com a internet do Orto ou de pagamento: ' + proibidos.join(', '))
  for (const e of new Set(erros)) problemas.push(e)

  const arquivo = `${pasta}/${nomeDe(rota)}_${combo.largura}_${combo.tema}.png`
  await pagina.screenshot({ path: arquivo, fullPage: true }).catch(() => {})
  await contexto.close()
  return { rota, espera, ...combo, titulo, naoExiste, texto: texto.slice(0, 200), h1: medida.h1 ?? [], orto, externos: [...externos], mortos: medida.mortos ?? [], links: medida.links ?? [], problemas, arquivo }
}

const navegador = await abrir()
const resultados = []
for (const r of ROTAS) {
  let doRota = await Promise.all(COMBOS.map((c) => sondar(navegador, r, c)))
  // Outros agentes editam o código com o servidor ligado: uma recarga no meio da visita dá erro passageiro.
  // Só vale como erro o que se repete numa segunda visita.
  if (doRota.some((x) => x.problemas.length)) {
    await new Promise((ok) => setTimeout(ok, 2500))
    const segunda = await Promise.all(COMBOS.map((c) => sondar(navegador, r, c)))
    doRota = doRota.map((x, i) => (x.problemas.length ? segunda[i] : x))
  }
  resultados.push(...doRota)
  const marca = doRota.some((x) => x.problemas.length) ? 'FALHA' : 'ok   '
  console.log(`\n${marca} ${r.rota} (${r.espera === 'pagina' ? 'ligada' : 'desligada'}) | ${doRota[0].titulo}`)
  console.log('   ' + (doRota[0].h1[0] ? `h1: ${doRota[0].h1[0]} | ` : '') + doRota[0].texto.slice(0, 160))
  for (const x of doRota) {
    for (const p of x.problemas) console.log(`   ERRO [${x.largura} ${x.tema}] ${p}`)
  }
  const orto = [...new Set(doRota.flatMap((x) => x.orto))]
  if (orto.length) console.log('   aviso: cita ortopedia: ' + orto.slice(0, 10).join(' | '))
  const mortos = [...new Set(doRota.flatMap((x) => x.mortos))]
  if (mortos.length) console.log('   aviso: link sem destino: ' + mortos.join(' | '))
}
await navegador.close()

// Links internos vistos nas telas que apontam para rota desligada ou inexistente.
const conhecidas = new Map(TODAS.map((r) => [r.rota.split('?')[0], r.espera]))
const quebrados = new Map()
for (const x of resultados) {
  if (x.espera !== 'pagina') continue
  for (const l of x.links) {
    const primeiro = '/' + (l.split(/[/?]/)[1] ?? '')
    const destino = primeiro === '/' ? '/' : primeiro
    const estado = conhecidas.get(l.split('?')[0]) ?? conhecidas.get(destino)
    if (estado !== 'pagina' && destino !== '/dev') quebrados.set(`${x.rota} -> ${l}`, estado ?? 'rota desconhecida')
  }
}
const externosTodos = [...new Set(resultados.flatMap((x) => x.externos))].sort()
const totalProblemas = resultados.reduce((n, x) => n + x.problemas.length, 0)
writeFileSync(`${pasta}/sonda.json`, JSON.stringify({ quando: new Date().toISOString(), resultados, linksQuebrados: [...quebrados], externos: externosTodos }, null, 1))

console.log('\n---- Resumo ----')
console.log(`Rotas: ${ROTAS.length} (${ROTAS.filter((r) => r.espera === 'pagina').length} ligadas, ${ROTAS.filter((r) => r.espera !== 'pagina').length} desligadas ou inexistentes), ${COMBOS.length} combinações de tela cada.`)
console.log(`Pedidos para fora de ${BASE}: ${externosTodos.length ? '\n   ' + externosTodos.join('\n   ') : 'nenhum'}`)
console.log(`Links que caem em página não existente: ${quebrados.size ? '\n   ' + [...quebrados].map(([k, v]) => `${k} (${v})`).join('\n   ') : 'nenhum'}`)
console.log(`Total de erros: ${totalProblemas + quebrados.size}`)
process.exit(totalProblemas + quebrados.size ? 1 : 0)
