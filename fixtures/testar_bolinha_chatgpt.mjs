// Bolinha do ChatGPT (docs/chatgpt/BOLINHA.md): onde aparece e o que cada atalho pede.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

await mkdir('node_modules/.cache', { recursive: true })
const pasta = await mkdtemp(join('node_modules/.cache', 'oq-bolinha-')) // dentro do projeto, para achar o react
try {
  const saida = join(pasta, 'bolinha.mjs')
  await build({ entryPoints: ['src/chatgpt/bolinha.ts'], outfile: saida, bundle: true, platform: 'neutral', format: 'esm', logLevel: 'error', external: ['react'], define: { 'import.meta.env': '{"BASE_URL":"/","DEV":false}' } })
  const b = await import(pathToFileURL(join(process.cwd(), saida)))
  const q = { id: 'joelho-0001', tema: 'Joelho', acertou: false }

  // Antes de responder, nada na sessão e na questão avulsa; depois, os atalhos da questão.
  assert.equal(b.contextoDaRota('sessao', null), null)
  assert.equal(b.contextoDaRota('questao', null), null)
  assert.deepEqual(b.contextoDaRota('sessao', q), { tipo: 'questao', questao: q })
  // Páginas de estudo sem questão respondida: atalhos da página. Fora delas, nada.
  assert.deepEqual(b.contextoDaRota('erros', null), { tipo: 'pagina', pagina: 'erros' })
  assert.deepEqual(b.contextoDaRota('resumos', null), { tipo: 'pagina', pagina: 'resumos' })
  for (const fora of [undefined, '', 'assinatura', 'conta', 'admin', 'treinar']) assert.equal(b.contextoDaRota(fora, q), null, `nada em ${fora}`)

  const errou = b.atalhos({ tipo: 'questao', questao: q })
  assert.equal(errou[0].rotulo, 'Por que errei?')
  assert.ok(errou.every((a) => a.pedido.includes('joelho-0001') && a.pedido.includes('Orto Questões')))
  const acertou = b.atalhos({ tipo: 'questao', questao: { ...q, acertou: true } })
  assert.ok(!acertou.some((a) => a.rotulo === 'Por que errei?'))
  for (const pagina of ['erros', 'revisao', 'flashcards', 'resumos', 'classificacoes']) assert.ok(b.atalhos({ tipo: 'pagina', pagina }).length >= 1)

  // O endereço leva só o pedido (código e tema), nunca texto de questão.
  const link = b.linkChatGPT(errou[0].pedido)
  assert.match(link, /^https:\/\/chatgpt\.com\/\?q=/)
  assert.equal(decodeURIComponent(link.split('q=')[1]), errou[0].pedido)
  console.log('Bolinha do ChatGPT: ok')
} finally {
  await rm(pasta, { recursive: true, force: true })
}
