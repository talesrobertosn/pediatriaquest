// Inicie o Vite com VITE_CONTEUDO_PROTEGIDO=true, VITE_SUPABASE_URL=https://cofre-teste.supabase.co
// e VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_teste. Use BASE e CHROMIUM se precisar trocar os padrões.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.BASE ?? 'http://localhost:3000/'
const ids = Array.from({ length: 340 }, (_, i) => `tema-${String(i + 1).padStart(4, '0')}`)
const indice = {
  versao: 1, geradoEm: null, total: ids.length,
  temas: [{ slug: 'tema', nome: 'Tema de teste', arquivo: 'tema.json', total: ids.length }],
  subtemas: [], provas: [], anos: [],
  questoes: ids.map((id) => ({ id, t: 0, s: [], p: null, a: null, d: null, img: 0, an: 0, c: id === ids[0] ? 1 : 0, cia: id === ids[0] ? 1 : 0, cc: 0 })),
}
const sessao = {
  id: 'treino-cofre', criadaEm: Date.now(), ids, posicao: 0,
  filtros: { areas: ['base'], temas: [], subtemas: [], provas: [], anos: [], dificuldades: [], situacao: 'todas' },
  respostas: { [ids[0]]: { escolhida: 'A', correta: true, segundos: 15 } }, revisar: [], riscadas: {}, concluidaEm: null, simulado: false,
}

const uid = '11111111-1111-1111-1111-111111111111'
const vence = Math.floor(Date.now() / 1000) + 3600
const b64 = (valor) => Buffer.from(JSON.stringify(valor)).toString('base64url')
const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uid, role: 'authenticated', exp: vence })}.teste`
const user = { id: uid, aud: 'authenticated', email: 'teste@exemplo.com', user_metadata: {}, app_metadata: {} }
const conta = { user, access_token: token, refresh_token: 'teste', expires_at: vence, token_type: 'bearer' }

const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM })
try {
  const pagina = await navegador.newPage()
  const pedidos = []
  const pedidosComentario = []
  let negarComentario = true
  let negarProxima = true
  let aguardarTerceira = true
  await pagina.route('**/acervo/indice.json', (rota) => rota.fulfill({ json: indice }))
  await pagina.route('**/acervo/letras.json', (rota) => rota.fulfill({ json: { refs: {} } }))
  await pagina.route(/supabase\.co/, (rota) => {
    if (rota.request().url().endsWith('/auth/v1/user')) return rota.fulfill({ json: user })
    if (rota.request().url().endsWith('/entregar_comentarios')) {
      pedidosComentario.push(rota.request().postDataJSON().p_ids)
      if (negarComentario) return rota.fulfill({ json: { erro: 'limite_conteudo' } })
      return rota.fulfill({ json: { itens: { [ids[0]]: { conceito: 'Explicação de teste', correta: 'A está correta', incorretas: {}, conferido: true } } } })
    }
    if (!rota.request().url().endsWith('/entregar_questoes')) return rota.fulfill({ json: [] })
    const { p_ids: lote } = rota.request().postDataJSON()
    pedidos.push(lote)
    assert.equal(rota.request().headers().authorization, `Bearer ${token}`)
    if (lote[0] === ids[2] && aguardarTerceira) {
      aguardarTerceira = false
      return rota.fulfill({ json: { erro: 'limite_conteudo', libera_em: new Date(Date.now() + 1200).toISOString() } })
    }
    if (lote.length !== 1 || (lote[0] === ids[1] && negarProxima)) {
      return rota.fulfill({ json: { erro: 'limite_conteudo', libera_em: new Date(Date.now() + 60000).toISOString() } })
    }
    return rota.fulfill({ json: { itens: lote.map((id) => ({
      id, tema: 'Tema de teste', subtemas: [], imagens: [], enunciado: `Enunciado ${id}`, gabarito: 'A',
      prova: null, ano: null, dificuldade: null, comentario: null, referencias: [], anulada: false, revisado: false,
      alternativas: [{ letra: 'A', texto: 'Primeira' }, { letra: 'B', texto: 'Segunda' }],
    })) } })
  })
  await pagina.addInitScript(({ conta, sessao }) => {
    const id = conta.user.id
    localStorage.setItem('sb-ortoquestoes-auth', JSON.stringify(conta))
    localStorage.setItem('oq-aparelho-conta', id)
    localStorage.setItem(`ortoquestoes:conta:${id}:sessao:atual`, JSON.stringify(sessao))
    localStorage.setItem(`ortoquestoes:conta:${id}:favoritos`, JSON.stringify(sessao.ids))
    localStorage.setItem(`ortoquestoes:conta:${id}:respondidas`, JSON.stringify({
      [sessao.ids[3]]: { c: false, q: sessao.criadaEm - 86400000, m: 'B', erros: 1 },
    }))
  }, { conta, sessao })
  await pagina.goto(base + '#/sessao')
  await pagina.getByRole('button', { name: 'Agora não' }).click()
  await pagina.getByText(`Enunciado ${ids[0]}`, { exact: true }).waitFor()
  assert.deepEqual(pedidos, [[ids[0]]], 'abrir 340 questões na sessão só solicita a atual')

  await pagina.getByText('O comentário não pôde ser carregado.').waitFor()
  assert.equal(await pagina.getByText(/Esta questão ainda não tem comentário/).count(), 0)
  negarComentario = false
  await pagina.getByRole('button', { name: 'Tentar carregar o comentário' }).click()
  await pagina.getByText('Explicação de teste', { exact: true }).waitFor()
  assert.deepEqual(pedidosComentario, [[ids[0]], [ids[0]]], 'só o comentário aberto é solicitado e pode ser recuperado na própria questão')

  const proxima = pagina.getByRole('button', { name: 'Próxima questão', exact: true }).first()
  await proxima.click()
  await pagina.getByText('Esta questão não pôde ser carregada.').waitFor()
  await pagina.getByRole('button', { name: 'Questão anterior', exact: true }).click()
  await pagina.getByText(`Enunciado ${ids[0]}`, { exact: true }).waitFor()
  assert.deepEqual(pedidos, [[ids[0]], [ids[1]]], 'a questão em cache continua disponível durante a recusa')

  await proxima.click()
  await pagina.getByText('Esta questão não pôde ser carregada.').waitFor()
  negarProxima = false
  await pagina.getByRole('button', { name: 'Tentar de novo', exact: true }).click()
  await pagina.getByText(`Enunciado ${ids[1]}`, { exact: true }).waitFor()
  assert.deepEqual(pedidos, [[ids[0]], [ids[1]], [ids[1]], [ids[1]]])
  await proxima.click()
  await pagina.getByText(`Enunciado ${ids[2]}`, { exact: true }).waitFor()
  const esperados = [[ids[0]], [ids[1]], [ids[1]], [ids[1]], [ids[2]], [ids[2]]]
  assert.deepEqual(pedidos, esperados, 'a sessão tenta novamente ao final da pausa')

  await pagina.locator('.nav-sessao__mais summary').click()
  await pagina.getByRole('menuitem', { name: 'Encerrar e ver resumo' }).click()
  await pagina.waitForURL('**/#/resumo')
  await pagina.getByText('339 sem resposta', { exact: true }).waitFor()
  assert.deepEqual(pedidos, esperados, 'o resumo não baixa questões sem resposta')
  await pagina.goto(base + '#/favoritas')
  await pagina.getByText('340 questões guardadas para rever', { exact: false }).first().waitFor()
  assert.deepEqual(pedidos, esperados, 'favoritas usa apenas o índice')
  await pagina.goto(base + '#/erros')
  const entender = pagina.getByRole('button', { name: 'Entender o erro' })
  await entender.waitFor()
  assert.deepEqual(pedidos, esperados, 'o caderno usa só o índice antes de expandir')
  await entender.click()
  await pagina.getByText(`Enunciado ${ids[3]}`, { exact: true }).waitFor()
  assert.deepEqual(pedidos, [...esperados, [ids[3]]])
  assert.deepEqual(pedidosComentario, [[ids[0]], [ids[0]], [ids[3]]])
  console.log('Cofre: leitura sob demanda, retomada manual e automática, comentário recuperável, resumo e favoritas OK.')
} finally {
  await navegador.close()
}
