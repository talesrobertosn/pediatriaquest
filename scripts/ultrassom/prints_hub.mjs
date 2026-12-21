// Prints da página de entrada do ultrassom (04/12/2026): o ombro com a agulha e o monitor de cada região.
// Uso: PASTA_HUB=/tmp/hub/ node scripts/capturar_telas.mjs /ultrassom/ombro hub --roteiro scripts/ultrassom/prints_hub.mjs --pasta /tmp/hub
// Depois: python3 scripts/ultrassom/hub_imagens.py /tmp/hub <prints da etapa G>.
const PASTA = (process.env.PASTA_HUB ?? '/tmp/hub').replace(/\/?$/, '/')
const REG = ['ombro','cotovelo','punho','mao','quadril','coxa','joelho','perna','tornozelo','pe','quadril-bebe','pescoco','abdome','pelve','efast','obstetricia']
async function pronto(p) {
  await p.waitForSelector('.us__espera', { state: 'attached', timeout: 8000 }).catch(() => {})
  await p.waitForSelector('.us__espera', { state: 'detached', timeout: 300_000 }).catch(() => {})
  await p.waitForTimeout(3500)
  if (await p.locator('.us-tour').count()) { await p.locator('.us-tour__pular').click().catch(() => {}); await p.waitForTimeout(400) }
}
export default async function (p, foto, tamanho) {
  if (tamanho !== 'pc') return
  await pronto(p)
  // agulha
  const botoes = p.locator('.us-procedimentos button')
  if (await botoes.count()) try {
    await botoes.first().click(); await p.waitForTimeout(9000)
    await p.locator('.us-agulha button', { hasText: 'Inserir agulha' }).click().catch(() => {})
    for (let i = 0; i < 30; i++) {
      await p.waitForTimeout(500)
      if (/us-agulha--certo/.test((await p.locator('.us-agulha').getAttribute('class', { timeout: 3000 }).catch(() => '')) ?? '')) break
      await p.locator('.us-agulha button', { hasText: 'Avançar' }).click().catch(() => {})
    }
    await p.waitForTimeout(1500)
    await p.screenshot({ path: PASTA + 'tela-agulha.png' })
    await p.locator('.us-monitor__tela').screenshot({ path: PASTA + 'agulha.png' })
  } catch (e) { console.log('agulha falhou', e.message) }
  for (const r of REG) {
    await p.evaluate((h) => { location.hash = h }, '#/ultrassom/' + r)
    await pronto(p)
    await p.locator('.us-monitor__tela').screenshot({ path: PASTA + `regiao-${r}.png` })
    if (['joelho', 'abdome', 'obstetricia', 'tornozelo'].includes(r)) await p.screenshot({ path: PASTA + `tela-${r}.png` })
    console.log('ok', r)
  }
}
