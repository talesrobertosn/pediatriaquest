// Capturas reais do Surgical Planner para as miniaturas do início e a página de apresentação.
// Uso: npm run dev:planejador (porta 5212) e, noutro terminal,
//   node scripts/planejador/capturas.mjs [saida] [largura] [altura]
// Grava PNG; scripts/planejador/miniaturas.py converte para WebP em planejador/public/capturas.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const saida = process.argv[2] ?? 'tmp-capturas'
const largura = Number(process.argv[3] ?? 1440), altura = Number(process.argv[4] ?? 900)
const base = 'http://localhost:5212/planejamento-cirurgico/app/'
const rotas = ['', 'quadril', 'joelho', 'joelho-curto', 'trauma', 'placa', 'hto', 'alinhamento', 'hexapode', 'atlas-3d', 'implantes', 'aprender']
await mkdir(saida, { recursive: true })
const nav = await chromium.launch({ channel: process.env.CANAL ?? 'msedge', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const pag = await nav.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 })
for (const r of rotas) {
  await pag.goto(base + '#/' + r, { waitUntil: 'networkidle' })
  await pag.waitForTimeout(r === 'atlas-3d' || r === 'hexapode' ? 6000 : 2000)
  if (r === 'implantes') { const b = pag.getByText('Usar o exemplo fictício'); if (await b.count()) { await b.first().click(); await pag.waitForTimeout(3000) } }
  await pag.screenshot({ path: `${saida}/${r || 'inicio'}.png` })
  console.log('ok', r || 'inicio')
}
await nav.close()
