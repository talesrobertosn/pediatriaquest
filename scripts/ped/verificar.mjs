// Verificação do Ped: tipos, build, testes de lógica que valem no Ped e conferência do pacote.
// Uso: npm run verificar:ped            (tudo)
//      npm run verificar:ped -- --rapido  (pula o build e a conferência do dist)
//      npm run verificar:ped -- --telas   (acrescenta a sonda de telas e a navegação de fumaça; pede o servidor em 5180)
// Roda tudo até o fim, mesmo com falha, e sai com código 1 se algo falhou.
// A lista comentada de por que cada teste do Orto entra ou fica de fora está em docs/TESTES-PED.md.
import { spawnSync } from 'node:child_process'

const args = process.argv.slice(2)
const rapido = args.includes('--rapido')
const telas = args.includes('--telas')
const python = process.platform === 'win32' ? 'python' : 'python3'

/** Testes do Orto que passam no Ped e conferem lógica que o Ped usa. */
const TESTES = [
  // Cronograma e calendário de estudo
  'node fixtures/testar_agenda_cronograma.mjs',
  'node fixtures/testar_vista_cronograma.mjs',
  'node fixtures/testar_dia.mjs',
  // Revisão espaçada e treino
  'node fixtures/testar_revisao.mjs',
  'node fixtures/testar_revisoes_painel.mjs',
  'node fixtures/testar_pomodoro.mjs',
  `${python} fixtures/testar_deteccao.py`,
  // Desempenho e avaliação dos comentários
  'node fixtures/testar_desempenho.mjs',
  'node fixtures/testar_notas_comentario.mjs',
  // Conquistas (desligadas na tela, lógica pronta para a Fase 2)
  'node fixtures/testar_conquistas.mjs',
  // Conta, perfil e sincronia entre aparelhos
  'node fixtures/testar_reinicio.mjs',
  'node fixtures/testar_sincronia_incremental.mjs',
  'node fixtures/testar_perfil_ficha.mjs',
  'node fixtures/testar_servicos.mjs',
  'node fixtures/testar_exclusao_conta.mjs',
  'node fixtures/testar_suporte.mjs',
]

const passos = [
  ['tipos (tsc --noEmit)', 'npx tsc --noEmit'],
  ...(rapido ? [] : [['build (vite build)', 'npx vite build --logLevel warn']]),
  ...TESTES.map((c) => [c.replace(/^\S+ fixtures\/testar_/, '').replace(/\.(mjs|py)$/, ''), c]),
  // Testes próprios do Ped (calculadoras e curvas): script test:ped do package.json.
  ['testes do Ped (npm run test:ped)', 'npm run test:ped --silent'],
  ...(rapido ? [] : [['pacote sem servidor do Orto nem chaves', 'node scripts/ped/conferir_dist.mjs dist']]),
  ...(telas ? [
    ['sonda de telas (1280 e 390, claro e escuro)', 'node scripts/ped/sondar_rotas.mjs 5180 .capturas/verificar'],
    ['navegação de fumaça', 'node scripts/ped/navegacao_fumaca.mjs 5180 .capturas/verificar'],
  ] : []),
]

const falhas = []
const inicio = Date.now()
for (const [nome, comando] of passos) {
  const t = Date.now()
  const r = spawnSync(comando, { shell: true, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }, maxBuffer: 64 * 1024 * 1024 })
  const ok = r.status === 0
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome} (${((Date.now() - t) / 1000).toFixed(1)}s)`)
  if (!ok) {
    falhas.push(nome)
    const saida = ((r.stdout ?? '') + (r.stderr ?? '')).trim().split('\n')
    console.log(saida.slice(-25).map((l) => '      ' + l).join('\n'))
  }
}
console.log(`\n${passos.length - falhas.length} de ${passos.length} passos passaram em ${Math.round((Date.now() - inicio) / 1000)}s.`)
if (falhas.length) console.log('Falharam: ' + falhas.join(', '))
process.exit(falhas.length ? 1 : 0)
