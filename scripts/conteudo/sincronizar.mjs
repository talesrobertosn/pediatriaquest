#!/usr/bin/env node
/**
 * Envia o acervo protegido para o cofre do Supabase (esquema `conteudo`, SQL 20261211120000_cofre_conteudo.sql).
 * Roda no deploy, antes do build (Tales, 11/12/2026: questões, comentários, resumos e flashcards deixam de ser
 * arquivos públicos do site).
 *
 * Só manda o que mudou: compara a impressão digital (sha1) de cada item com a que o cofre já tem, grava os
 * novos e alterados em lotes de até ~1,5 MB e apaga os que saíram do acervo.
 *
 * Ambiente:
 *   SUPABASE_URL                 endereço do projeto (o mesmo VITE_SUPABASE_URL do site)
 *   SUPABASE_SERVICE_ROLE_KEY    chave de serviço (segredo do GitHub; nunca vai para o site)
 *   GITHUB_OUTPUT                (no Actions) recebe protegido=true|false
 *
 * Sem a chave: não faz nada e responde protegido=false (o site continua lendo os arquivos de antes).
 * Com a chave: se algo falhar, sai com erro e o deploy para, para nunca publicar um site sem o conteúdo.
 *
 *   node scripts/conteudo/sincronizar.mjs          envia
 *   node scripts/conteudo/sincronizar.mjs --seco   só conta o que enviaria (não precisa de chave)
 */
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = fileURLToPath(new URL('../../', import.meta.url))
const PUBLICO = join(RAIZ, 'public')
const LOTE_BYTES = 1_500_000
const seco = process.argv.includes('--seco')

const lerJson = (caminho) => JSON.parse(readFileSync(caminho, 'utf8'))
const jsons = (pasta) => (existsSync(pasta) ? readdirSync(pasta).filter((f) => f.endsWith('.json')).sort() : [])
const impressao = (dados) => createHash('sha1').update(JSON.stringify(dados)).digest('hex')

/** O acervo local, item por item, no formato que o cofre guarda. */
export function lerAcervo(publico = PUBLICO) {
  const itens = { questao: [], comentario: [], capitulo: [], baralho: [], resumao: [] }
  for (const arquivo of jsons(join(publico, 'acervo', 'temas'))) {
    const grupo = arquivo.replace(/\.json$/, '')
    const dados = lerJson(join(publico, 'acervo', 'temas', arquivo))
    for (const q of Array.isArray(dados) ? dados : dados.questoes) itens.questao.push({ id: q.id, grupo, dados: q })
  }
  for (const arquivo of jsons(join(publico, 'acervo', 'comentarios'))) {
    const grupo = arquivo.replace(/\.json$/, '')
    for (const [id, c] of Object.entries(lerJson(join(publico, 'acervo', 'comentarios', arquivo)))) itens.comentario.push({ id, grupo, dados: c })
  }
  for (const arquivo of jsons(join(publico, 'biblioteca', 'capitulos'))) {
    const dados = lerJson(join(publico, 'biblioteca', 'capitulos', arquivo))
    itens.capitulo.push({ id: dados.id ?? arquivo.replace(/\.json$/, ''), grupo: dados.especialidade ?? null, dados })
  }
  const indiceFlashcards = join(publico, 'flashcards', 'indice.json')
  if (existsSync(indiceFlashcards)) {
    for (const area of Object.values(lerJson(indiceFlashcards).areas ?? {})) {
      const id = String(area.arquivo).replace(/\.json$/, '')
      itens.baralho.push({ id, grupo: null, dados: lerJson(join(publico, 'flashcards', area.arquivo)) })
    }
  }
  const resumao = join(publico, 'acervo', 'resumao.json')
  if (existsSync(resumao)) itens.resumao.push({ id: 'resumao', grupo: null, dados: lerJson(resumao) })
  for (const lista of Object.values(itens)) for (const item of lista) {
    if (!/^[A-Za-z0-9._-]{1,160}$/.test(item.id)) throw new Error(`id que o cofre não aceita: ${item.id}`)
    item.hash = impressao(item.dados)
  }
  return itens
}

function cliente(url, chave) {
  const cabecalhos = { apikey: chave, 'Content-Type': 'application/json' }
  // Chave antiga (JWT service_role) vai também como Bearer; a nova (sb_secret_…) só no apikey.
  if (chave.startsWith('eyJ')) cabecalhos.Authorization = `Bearer ${chave}`
  return async (funcao, corpo) => {
    for (let tentativa = 1; ; tentativa++) {
      const r = await fetch(`${url.replace(/\/$/, '')}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: cabecalhos, body: JSON.stringify(corpo) })
      if (r.ok) return r.json()
      const texto = await r.text()
      if (tentativa >= 4 || r.status < 500) throw new Error(`${funcao}: ${r.status} ${texto.slice(0, 300)}`)
      await new Promise((ok) => setTimeout(ok, 2000 * tentativa))
    }
  }
}

function lotes(itens) {
  const saida = []
  let atual = [], bytes = 0
  for (const item of itens) {
    const tamanho = JSON.stringify(item).length
    if (atual.length && bytes + tamanho > LOTE_BYTES) { saida.push(atual); atual = []; bytes = 0 }
    atual.push(item); bytes += tamanho
  }
  if (atual.length) saida.push(atual)
  return saida
}

function responder(protegido) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `protegido=${protegido}\n`)
  console.log(`protegido=${protegido}`)
}

async function principal() {
  const acervo = lerAcervo()
  const resumo = Object.entries(acervo).map(([tipo, l]) => `${l.length} ${tipo}`).join(', ')
  if (seco) { console.log(`Acervo local: ${resumo}.`); return }
  const url = process.env.SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) {
    console.log('Sem SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY: o cofre não foi atualizado e o site segue com os arquivos públicos.')
    responder(false)
    return
  }
  const rpc = cliente(url, chave)
  console.log(`Acervo local: ${resumo}.`)
  for (const [tipo, itens] of Object.entries(acervo)) {
    const remotos = await rpc('cofre_hashes', { p_tipo: tipo })
    const mudaram = itens.filter((i) => remotos[i.id] !== i.hash)
    const locais = new Set(itens.map((i) => i.id))
    const sairam = Object.keys(remotos).filter((id) => !locais.has(id))
    for (const lote of lotes(mudaram)) await rpc('cofre_gravar', { p_tipo: tipo, p_itens: lote })
    for (let i = 0; i < sairam.length; i += 500) await rpc('cofre_apagar', { p_tipo: tipo, p_ids: sairam.slice(i, i + 500) })
    // Conferência: o cofre tem de ficar idêntico ao acervo, item por item.
    const depois = await rpc('cofre_hashes', { p_tipo: tipo })
    const divergentes = itens.filter((i) => depois[i.id] !== i.hash).length + Object.keys(depois).filter((id) => !locais.has(id)).length
    if (divergentes) throw new Error(`${tipo}: ${divergentes} itens diferentes no cofre depois do envio`)
    console.log(`${tipo}: ${mudaram.length} enviados, ${sairam.length} apagados, ${itens.length} conferidos.`)
  }
  responder(true)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  principal().catch((erro) => { console.error(`Cofre: ${erro.message}`); process.exit(1) })
}
