// Classificações (08/12/2026): as fichas de conteudo/classificacoes passam na validação (gerar.mjs --checar) e os
// arquivos que o site lê (public/classificacoes) estão em dia com elas: rodar `node scripts/classificacoes/gerar.mjs`.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const RAIZ = new URL('../', import.meta.url).pathname
execFileSync(process.execPath, [join(RAIZ, 'scripts/classificacoes/gerar.mjs'), '--checar'], { stdio: 'pipe' })

const fichas = readdirSync(join(RAIZ, 'conteudo/classificacoes')).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(RAIZ, 'conteudo/classificacoes', f), 'utf8')))
const indice = JSON.parse(readFileSync(join(RAIZ, 'public/classificacoes/indice.json'), 'utf8'))
assert.deepEqual(indice.classificacoes.map((c) => c.id).sort(), fichas.map((c) => c.id).sort(), 'índice desatualizado: rode node scripts/classificacoes/gerar.mjs')
assert.ok(fichas.filter((c) => c.gratis).length <= 10, 'no máximo 10 grátis (Tales, 08/12/2026)')
for (const c of fichas) {
  const arq = join(RAIZ, 'public/classificacoes/dados', `${c.id}.json`)
  assert.ok(existsSync(arq), `falta dados/${c.id}.json`)
  const { questoes, ...gerada } = JSON.parse(readFileSync(arq, 'utf8'))
  assert.deepEqual(gerada, c, `dados/${c.id}.json desatualizado: rode node scripts/classificacoes/gerar.mjs`)
  assert.ok(Array.isArray(questoes))
}
// A questão ligada aponta para uma classificação que existe.
const ids = new Set(fichas.map((c) => c.id))
for (const f of readdirSync(join(RAIZ, 'public/classificacoes/questoes'))) {
  const mapa = JSON.parse(readFileSync(join(RAIZ, 'public/classificacoes/questoes', f), 'utf8'))
  for (const lista of Object.values(mapa)) for (const x of lista) assert.ok(ids.has(x.id), `${f}: ${x.id} não existe`)
}
console.log(`Classificações: ${fichas.length} fichas válidas e os arquivos do site em dia.`)
