// Roda cada comando do script `test` do package.json ISOLADO, com tempo limite, e grava o resultado.
// Uso: node scripts/ped/medir_testes.mjs [pasta-de-saida] [limite-em-segundos]
// Saída: <pasta>/resultado.json e um .log por teste. Não altera nada do produto.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const pasta = process.argv[2] ?? '.capturas/testes'
const limite = Number(process.argv[3] ?? 180) * 1000
const paralelo = Number(process.env.PARALELO ?? 4)
mkdirSync(pasta, { recursive: true })
const pacote = JSON.parse(readFileSync('package.json', 'utf8'))
const comandos = pacote.scripts.test.split(' && ').map((c) => c.trim())
if (pacote.scripts['test:compra']) comandos.push(pacote.scripts['test:compra'])

function rodar(comando) {
  return new Promise((resolver) => {
    const real = comando.replace(/^python3 /, 'python ').replace(/^vitest /, 'npx vitest ')
    const inicio = Date.now()
    const filho = spawn(real, { shell: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' } })
    let saida = ''
    filho.stdout.on('data', (d) => { saida += d })
    filho.stderr.on('data', (d) => { saida += d })
    let estourou = false
    const relogio = setTimeout(() => {
      estourou = true
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(filho.pid), '/T', '/F'])
      else filho.kill('SIGKILL')
    }, limite)
    filho.on('close', (codigo) => {
      clearTimeout(relogio)
      resolver({ comando, codigo: estourou ? 'tempo' : codigo, ms: Date.now() - inicio, saida })
    })
  })
}

const resultados = new Array(comandos.length)
let proximo = 0
async function operario() {
  while (proximo < comandos.length) {
    const i = proximo++
    const r = await rodar(comandos[i])
    const nome = comandos[i].replace(/[^a-z0-9_]+/gi, '_').slice(0, 80)
    writeFileSync(`${pasta}/${nome}.log`, r.saida)
    resultados[i] = { comando: r.comando, codigo: r.codigo, ms: r.ms, cauda: r.saida.trim().split('\n').slice(-12).join('\n') }
    console.log(`${r.codigo === 0 ? 'PASSA' : 'FALHA'} (${r.codigo}, ${Math.round(r.ms / 1000)}s) ${r.comando}`)
  }
}
await Promise.all(Array.from({ length: paralelo }, operario))
writeFileSync(`${pasta}/resultado.json`, JSON.stringify(resultados, null, 1))
const ok = resultados.filter((r) => r.codigo === 0).length
console.log(`\n${ok} passam, ${resultados.length - ok} falham, de ${resultados.length}.`)
