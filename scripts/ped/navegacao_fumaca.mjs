// Navegação de fumaça: partindo do início, clica em cada item do cabeçalho, do Menu (diálogo), da barra do celular
// e do rodapé, e lista os que levam a "página não existe", a tela de erro ou a lugar nenhum.
//
// Uso: node scripts/ped/navegacao_fumaca.mjs [porta] [pasta-de-saida]
// Sai com código 1 se algum clique cair em página não existente ou der exceção.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const porta = process.argv[2] ?? '5180'
const pasta = process.argv[3] ?? '.capturas/fumaca'
const BASE = `http://localhost:${porta}/`
mkdirSync(pasta, { recursive: true })

const NAO_EXISTE = /Esta página não existe por aqui|Fratura no caminho/
const ERRO_SITE = /Esta página não abriu|O site foi atualizado/
const RUIDO = [/Permissions policy violation: unload/i, /net::ERR_ABORTED/i, /\[vite\]/i]

/** Onde procurar itens clicáveis; `abrir` é o botão que revela o grupo (o Menu é um diálogo). */
const GRUPOS = [
  { nome: 'cabeçalho', largura: 1280, seletor: 'header.cabecalho a, header.cabecalho button' },
  { nome: 'menu (computador)', largura: 1280, abrir: 'header.cabecalho .nav-link--menu', seletor: '[role="dialog"][aria-label="Menu"] a, [role="dialog"][aria-label="Menu"] button' },
  { nome: 'rodapé', largura: 1280, seletor: 'footer.rodape a, footer.rodape button' },
  { nome: 'barra do celular', largura: 390, seletor: 'nav.navegacao-mobile a, nav.navegacao-mobile button' },
  { nome: 'menu (celular)', largura: 390, abrir: 'nav.navegacao-mobile .navegacao-mobile__menu', seletor: '[role="dialog"][aria-label="Menu"] a, [role="dialog"][aria-label="Menu"] button' },
  { nome: 'cabeçalho (celular)', largura: 390, seletor: 'header.cabecalho a, header.cabecalho button' },
  { nome: 'rodapé (celular)', largura: 390, seletor: 'footer.rodape a, footer.rodape button' },
  { nome: 'página inicial (conteúdo)', largura: 1280, seletor: 'main a, main button' },
]

async function abrirNavegador() {
  for (const canal of [undefined, 'msedge', 'chrome']) {
    try { return await chromium.launch(canal ? { channel: canal } : {}) } catch { /* tenta o próximo */ }
  }
  throw new Error('Nenhum navegador disponível para o Playwright.')
}

async function preparar(navegador, grupo) {
  const contexto = await navegador.newContext({ viewport: { width: grupo.largura, height: 900 }, isMobile: grupo.largura < 600, hasTouch: grupo.largura < 600 })
  const pagina = await contexto.newPage()
  const erros = []
  pagina.on('pageerror', (e) => erros.push('exceção: ' + String(e).slice(0, 200)))
  pagina.on('console', (m) => { if (m.type() === 'error' && !RUIDO.some((r) => r.test(m.text()))) erros.push('console: ' + m.text().slice(0, 200)) })
  await pagina.goto(BASE + '#/', { waitUntil: 'networkidle', timeout: 45000 })
  await pagina.waitForTimeout(1200)
  if (grupo.abrir) {
    await pagina.locator(grupo.abrir).first().click({ timeout: 5000 })
    await pagina.locator('[role="dialog"][aria-label="Menu"]').waitFor({ timeout: 8000 })
    await pagina.waitForTimeout(600)
  }
  return { contexto, pagina, erros }
}

const visiveis = (pagina, seletor) => pagina.evaluate((sel) => {
  const saida = []
  document.querySelectorAll(sel).forEach((el, i) => {
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    if (s.display === 'none' || s.visibility === 'hidden' || r.width < 2 || r.height < 2 || el.disabled) return
    const rotulo = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)
    saida.push({ i, tag: el.tagName.toLowerCase(), rotulo, href: el.getAttribute('href'), alvo: el.getAttribute('target') })
  })
  return saida
}, seletor)

const navegador = await abrirNavegador()
const linhas = []
const estado = (pagina) => pagina.evaluate(() => document.body.innerText.length + ':' + document.querySelectorAll('[aria-pressed="true"], [aria-checked="true"]').length + ':' + [...document.querySelectorAll('main [class]')].map((e) => e.className).join(' ').length + ':' + document.querySelectorAll('[role="dialog"], [open], [aria-expanded="true"]').length + ':' + document.documentElement.dataset.tema)
/** Volta ao início na mesma aba (rota por hash, sem recarregar) e reabre o grupo, se for o Menu. */
async function voltar(pagina, grupo) {
  await pagina.keyboard.press('Escape').catch(() => {})
  await pagina.evaluate(() => { if (location.hash !== '#/') location.hash = '#/'; window.scrollTo(0, 0) })
  await pagina.waitForTimeout(500)
  if (grupo.abrir) {
    if (!(await pagina.locator('[role="dialog"][aria-label="Menu"]').count())) await pagina.locator(grupo.abrir).first().click({ timeout: 5000 })
    await pagina.locator('[role="dialog"][aria-label="Menu"]').waitFor({ timeout: 8000 })
    await pagina.waitForTimeout(400)
  }
}
for (const grupo of GRUPOS) {
  let { contexto, pagina, erros } = await preparar(navegador, grupo)
  const itens = await visiveis(pagina, grupo.seletor)
  console.log(`\n== ${grupo.nome} (${grupo.largura}px): ${itens.length} itens`)
  for (const item of itens) {
    const linha = { grupo: grupo.nome, rotulo: item.rotulo, tag: item.tag, href: item.href, resultado: '', problema: null }
    // Link para fora do site: só confere o endereço, não visita.
    if (item.href && /^(https?:|mailto:|tel:)/.test(item.href)) {
      linha.resultado = 'link externo: ' + item.href
      if (/ortoquestoes|supabase/i.test(item.href)) linha.problema = 'aponta para o Orto'
    } else {
      try {
        if (!pagina.url().startsWith(BASE)) await pagina.goto(BASE + '#/', { waitUntil: 'networkidle' })
        await voltar(pagina, grupo)
        erros.length = 0
        // O item é achado de novo pelo rótulo e pelo destino: a lista pode mudar entre uma visita e outra.
        const agora = await visiveis(pagina, grupo.seletor)
        const alvo = agora.find((x) => x.rotulo === item.rotulo && x.href === item.href && x.tag === item.tag)
        if (!alvo) throw new Error('o item sumiu da tela na segunda visita')
        const antes = { hash: await pagina.evaluate(() => location.hash), html: await estado(pagina) }
        await pagina.locator(grupo.seletor).nth(alvo.i).click({ timeout: 6000 })
        await pagina.waitForTimeout(1500)
        const url = pagina.url()
        const hash = await pagina.evaluate(() => location.hash)
        const texto = await pagina.locator('body').innerText().catch(() => '')
        const depois = await estado(pagina)
        const h1 = await pagina.locator('main h1').first().innerText({ timeout: 800 }).catch(() => '')
        linha.resultado = `${hash || '(sem hash)'}${h1 ? ' | ' + h1.replace(/\s+/g, ' ').slice(0, 70) : ''}`
        if (!url.startsWith(BASE)) linha.problema = 'saiu do site: ' + url
        else if (NAO_EXISTE.test(texto)) linha.problema = 'cai em "página não existe"'
        else if (ERRO_SITE.test(texto)) linha.problema = 'cai na tela de erro do site'
        else if (erros.length) linha.problema = erros[0]
        else if (hash === antes.hash && depois === antes.html && !(item.href === '#/' )) linha.problema = 'clique sem efeito visível'
      } catch (e) {
        linha.problema = 'não deu para clicar: ' + e.message.split('\n')[0].slice(0, 120)
        // Aba em estado desconhecido: começa de novo numa limpa.
        await contexto.close().catch(() => {})
        ;({ contexto, pagina, erros } = await preparar(navegador, grupo))
      }
    }
    linhas.push(linha)
    console.log(`   ${linha.problema ? 'FALHA' : 'ok   '} [${item.tag}] ${item.rotulo || '(sem rótulo)'} -> ${linha.resultado}${linha.problema ? ' :: ' + linha.problema : ''}`)
  }
  await contexto.close()
}
await navegador.close()
writeFileSync(`${pasta}/fumaca.json`, JSON.stringify(linhas, null, 1))
const ruins = linhas.filter((l) => l.problema)
const graves = ruins.filter((l) => !/sem efeito visível|sumiu da tela/.test(l.problema))
console.log(`\n${linhas.length} cliques, ${ruins.length} com problema (${graves.length} graves).`)
for (const l of ruins) console.log(`   ${l.grupo}: "${l.rotulo}" :: ${l.problema}`)
process.exit(graves.length ? 1 : 0)
