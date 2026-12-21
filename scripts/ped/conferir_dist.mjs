// Confere que o site construído (dist/) não fala com a internet do Orto nem carrega chaves.
// Uso: node scripts/ped/conferir_dist.mjs [pasta]   (padrão: dist)
// Falha (código 1) nos achados graves; os avisos só são listados.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'

const raiz = process.argv[2] ?? 'dist'
const TEXTO = new Set(['.js', '.mjs', '.css', '.html', '.json', '.webmanifest', '.txt', '.xml', '.svg', '.map'])

// Graves: endereço de servidor de verdade ou chave embutida.
const GRAVES = [
  ['projeto Supabase', /https?:\/\/[a-z0-9]{15,}\.supabase\.(co|in)/gi],
  ['chave JWT (anon ou service)', /eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/g],
  ['chave publicável do Supabase', /sb_(publishable|secret)_[A-Za-z0-9_-]{16,}/g],
  ['chave do Mercado Pago', /(APP_USR|TEST)-[0-9a-f-]{20,}/g],
  ['chave secreta genérica', /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/g],
  ['chamada ao site do Orto', /(fetch|XMLHttpRequest|WebSocket|sendBeacon)\([^)]{0,80}ortoquestoes\.com\.br/g],
  ['API do Orto', /https?:\/\/(api|mcp|app)\.ortoquestoes\.com\.br[^"'`\s)]*/gi],
]
// Avisos: citação do domínio ou do nome do Orto em texto, link ou comentário.
const AVISOS = [
  ['domínio ortoquestoes.com.br', /[^"'`\s(]{0,40}ortoquestoes\.com\.br[^"'`\s)]{0,40}/gi],
  ['supabase.co citado', /[^"'`\s(]{0,30}supabase\.co(?!m)[^"'`\s)]{0,30}/gi],
  ['pixel de anúncio', /connect\.facebook\.net|bzrcdn\.openai\.com/gi],
  ['Instagram do Orto', /instagram\.com\/ortoquestoes/gi],
]

function* arquivos(pasta) {
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome)
    if (statSync(caminho).isDirectory()) yield* arquivos(caminho)
    else if (TEXTO.has(extname(nome))) yield caminho
  }
}

const achados = { grave: new Map(), aviso: new Map() }
let lidos = 0
for (const arquivo of arquivos(raiz)) {
  lidos++
  const texto = readFileSync(arquivo, 'utf8')
  for (const [tipo, lista] of [['grave', GRAVES], ['aviso', AVISOS]]) {
    for (const [nome, regra] of lista) {
      const vistos = [...new Set(texto.match(regra) ?? [])]
      if (!vistos.length) continue
      const chave = `${nome}`
      if (!achados[tipo].has(chave)) achados[tipo].set(chave, [])
      achados[tipo].get(chave).push(`${arquivo.replace(/\\/g, '/')}: ${vistos.slice(0, 4).map((v) => v.slice(0, 110)).join(' | ')}${vistos.length > 4 ? ` (+${vistos.length - 4})` : ''}`)
    }
  }
}

console.log(`${lidos} arquivos de texto lidos em ${raiz}/`)
for (const [tipo, titulo] of [['grave', 'GRAVE'], ['aviso', 'aviso']]) {
  for (const [nome, linhas] of achados[tipo]) {
    console.log(`\n${titulo}: ${nome} (${linhas.length} arquivo${linhas.length > 1 ? 's' : ''})`)
    for (const l of linhas.slice(0, 12)) console.log('   ' + l)
    if (linhas.length > 12) console.log(`   ... e mais ${linhas.length - 12}`)
  }
}
const graves = [...achados.grave.values()].flat().length
console.log(graves ? `\n${graves} achado(s) grave(s).` : '\nNenhum endereço de servidor do Orto nem chave no pacote.')
process.exit(graves ? 1 : 0)
