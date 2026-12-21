// Ponta a ponta (09/12/2026): o Ranking no topo no lugar das Classificações, os banners do Ranking e das
// Classificações na página inicial (com e sem conta) e o Ranking no fim do resumo das questões.
// Uso: node fixtures/e2e_destaques_ranking.mjs   (CAPTURAS=/pasta, SEM_BUILD=1)
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const raiz = process.cwd()
const SUPABASE = 'https://falso.supabase.co'
const CONTA = '11111111-2222-4333-8444-555555555555'
const capturas = process.env.CAPTURAS ?? '/tmp/claude-0/capturas-destaques'
await mkdir(capturas, { recursive: true })
const { chromium } = await import('playwright')

const env = { ...process.env, VITE_SUPABASE_URL: SUPABASE, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_simulado' }
if (!process.env.SEM_BUILD) execFileSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: raiz, env, stdio: 'inherit' })
const porta = 4300 + Math.floor(Math.random() * 500)
const preview = spawn('npx', ['vite', 'preview', '--port', String(porta), '--strictPort'], { cwd: raiz, env, stdio: ['ignore', 'pipe', 'inherit'] })
preview.stdout.resume()
const BASE = `http://localhost:${porta}/`
for (let i = 0; ; i++) {
  if (await fetch(BASE).then((r) => r.ok, () => false)) break
  if (i > 120) throw new Error('vite preview não subiu')
  await new Promise((ok) => setTimeout(ok, 250))
}

const usuario = { id: CONTA, aud: 'authenticated', role: 'authenticated', email: 'aluno@exemplo.com', app_metadata: { provider: 'email' }, user_metadata: { nome: 'Ana' }, created_at: '2026-09-01T00:00:00Z' }
const PODIO = [{ posicao: 1, apelido: 'Marina C.', total: 412 }, { posicao: 2, apelido: 'Rafael T.', total: 351 }, { posicao: 3, apelido: 'Júlia M.', total: 298 }, { posicao: 4, apelido: 'Pedro L.', total: 120 }]
async function atender(rota) {
  const pedido = rota.request()
  const url = new URL(pedido.url())
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
  if (pedido.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cors })
  const responder = (corpo) => rota.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
  if (url.pathname.startsWith('/auth/v1/user')) return responder(usuario)
  if (url.pathname.startsWith('/auth/v1/')) return responder({})
  const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1]
  if (rpc === 'obter_ranking_visitante') return responder(PODIO)
  if (rpc === 'minha_posicao_ranking') return responder([{ posicao: 17, total: 640, total_geral: 640 }])
  if (rpc === 'sinal_aparelho') return responder([{ ativo: true, outro_aparelho: null }])
  if (rpc === 'sincronizar_progresso' || rpc === 'ler_progresso_desde') return responder([])
  return responder(rpc ? null : [])
}

function respondidas(ids, agora) {
  const r = {}
  ids.forEach((id, i) => { const em = agora - (ids.length - i) * 60_000; r[id] = { c: i % 4 !== 1, q: em, primeiraEm: em, historico: [{ em, correta: i % 4 !== 1, confianca: 'seguro' }] } })
  return r
}
function sessaoConcluida(ids, agora) {
  const respostas = {}
  ids.forEach((id, i) => { respostas[id] = { escolhida: 'A', correta: i % 4 !== 1, segundos: 40, confianca: 'seguro' } })
  return { id: 's-teste', criadaEm: agora - 60 * 60_000, filtros: { areas: ['base'], temas: [], subtemas: [], provas: [], anos: [], dificuldades: [], comImagem: false, comComentario: false, soSimulados: false, incluirAnuladas: false, embaralhar: true, limite: 8, situacao: 'todas', busca: '' },
    ids, posicao: ids.length - 1, respostas, revisar: [], riscadas: {}, concluidaEm: agora - 60_000 }
}

const TELAS = [
  { nome: '1440', viewport: { width: 1440, height: 900 } },
  { nome: '900', viewport: { width: 900, height: 900 } },
  { nome: '390', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
]
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] })
const erros = []
try {
  for (const tela of TELAS) {
    for (const comConta of [false, true]) {
      const escuro = tela.nome === '900' && comConta
      const contexto = await navegador.newContext({ viewport: tela.viewport, isMobile: tela.isMobile, hasTouch: tela.hasTouch, deviceScaleFactor: 1, colorScheme: escuro ? 'dark' : 'light' })
      await contexto.route(`${SUPABASE}/**`, atender)
      const agora = Date.now()
      const ids = ['mao-0001', 'mao-0002', 'mao-0004', 'mao-0005', 'mao-0006', 'mao-0007', 'mao-0008', 'mao-0009']
      if (comConta) {
        const sessao = { access_token: `tok-${CONTA}`, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(agora / 1000) + 30 * 24 * 3600, user: usuario }
        await contexto.addInitScript(([s, conta, resp, sess, tema]) => {
          if (sessionStorage.getItem('oq-semeado')) return
          sessionStorage.setItem('oq-semeado', '1')
          localStorage.setItem('sb-ortoquestoes-auth', s)
          localStorage.setItem(`ortoquestoes:conta:${conta}:respondidas`, resp)
          localStorage.setItem(`ortoquestoes:conta:${conta}:sessao:atual`, sess)
          localStorage.setItem('ortoquestoes:tema', JSON.stringify(tema))
        }, [JSON.stringify(sessao), CONTA, JSON.stringify(respondidas(ids, agora)), JSON.stringify(sessaoConcluida(ids, agora)), escuro ? 'escuro' : 'claro'])
      }
      const p = await contexto.newPage()
      p.on('pageerror', (e) => erros.push(`${tela.nome} ${comConta}: ${e.message}`))
      await p.goto(BASE + '#/')
      await p.waitForSelector('.bd-ranking', { timeout: 30_000 })
      await p.waitForSelector('.bd-placa--1', { timeout: 15_000 })
      const cookies = p.getByRole('button', { name: 'Agora não' })
      if (await cookies.count()) await cookies.first().click().catch(() => {})
      const nome = `${tela.nome}-${comConta ? 'conta' : 'visitante'}`
      // Topo: Ranking no lugar das Classificações.
      if (tela.nome !== '390') {
        const topo = await p.locator('.cabecalho__nav-principal a.nav-link:visible').allInnerTexts()
        assert.ok(topo.some((t) => t.includes('Ranking')), `${nome}: Ranking no topo (${topo})`)
        assert.ok(!topo.some((t) => t.includes('Classificações')), `${nome}: Classificações saiu do topo (${topo})`)
        await p.locator('.cabecalho').screenshot({ path: join(capturas, `${nome}-topo.png`) })
      }
      const largura = await p.evaluate(() => document.documentElement.scrollWidth)
      assert.ok(largura <= tela.viewport.width, `${nome}: a página estoura a largura (${largura})`)
      if (comConta) {
        assert.ok(await p.locator('.jn-atalhos a[href$="/ranking"]').count(), 'atalho do Ranking')
        assert.ok(await p.locator('.jn-atalhos a[href$="/classificacoes"]').count(), 'atalho das Classificações')
        assert.match(await p.locator('.bd-ranking .bd-banner__lide').innerText(), /17º lugar/)
      }
      const dupla = p.locator('.bd-dupla').first()
      await dupla.scrollIntoViewIfNeeded()
      await p.waitForFunction(() => [...document.querySelectorAll('.bd-leque img, .bd-banner__arte img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 15_000 })
      await p.waitForTimeout(600)
      await dupla.screenshot({ path: join(capturas, `${nome}-banners.png`), animations: 'disabled' })
      if (comConta) {
        await p.locator('.jn-atalhos').screenshot({ path: join(capturas, `${nome}-atalhos.png`), animations: 'disabled' })
        await p.goto(BASE + '#/resumo')
        await p.waitForSelector('.rr-ranking .bd-ranking', { timeout: 30_000 })
        assert.ok(await p.locator('.rr-extras a[href$="/ranking"]').count(), 'botão Ranking no fim do resumo')
        const fim = p.locator('#rr-progresso')
        await fim.scrollIntoViewIfNeeded(); await p.waitForTimeout(500)
        await fim.screenshot({ path: join(capturas, `${nome}-resumo-fim.png`), animations: 'disabled' })
      }
      console.log('ok', nome)
      await contexto.close()
    }
  }
} finally {
  await navegador.close()
  preview.kill()
}
assert.deepEqual(erros, [], `Erros na página: ${erros.join('; ')}`)
console.log('ok — capturas em', capturas)
process.exit(0)
