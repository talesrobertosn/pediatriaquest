// Orto Questões no ChatGPT, etapa 1 (11/12/2026): ferramentas e protocolo do servidor MCP
// (supabase/functions/chatgpt). O Supabase e o índice são simulados; nada sai para a rede.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const pasta = await mkdtemp(join(tmpdir(), 'oq-chatgpt-'))
const carregar = async (arquivo) => {
  const saida = join(pasta, arquivo.replace(/\W/g, '_') + '.mjs')
  await build({ entryPoints: [arquivo], outfile: saida, bundle: true, platform: 'neutral', format: 'esm', logLevel: 'error' })
  return import(pathToFileURL(saida))
}

const INDICE = {
  temas: [{ slug: 'joelho', nome: 'Joelho', total: 4 }, { slug: 'mao', nome: 'Mão e punho', total: 2 }],
  subtemas: ['Fraturas do planalto tibial', 'Lesões do LCA', 'Fratura do rádio distal'],
  provas: ['TEOT', 'TARO'],
  questoes: [
    { id: 'joelho-0001', t: 0, s: [0], p: 0, a: 2020, an: 0, c: 1 },
    { id: 'joelho-0002', t: 0, s: [1], p: 1, a: 2021, an: 0, c: 1 },
    { id: 'joelho-0003', t: 0, s: [0], p: 0, a: 2020, an: 1, c: 1 },            // anulada
    { id: 'joelho-0004', t: 0, s: [0], p: 0, a: 2020, an: 0, c: 1, dup: 'joelho-0001' }, // cópia
    { id: 'mao-0001', t: 1, s: [2], p: 0, a: 2022, an: 0, c: 1 },
    { id: 'mao-0002', t: 1, s: [2], p: 1, a: 2022, an: 0, c: 0 },
  ],
}
const QUESTAO = {
  id: 'joelho-0001', tema: 'Joelho', subtemas: ['Fraturas do planalto tibial'], prova: 'TEOT', ano: 2020,
  enunciado: 'Qual a classificação?', imagens: [{ arquivo: 'q/joelho-0001.webp' }],
  alternativas: [{ letra: 'A', texto: 'Schatzker' }, { letra: 'B', texto: 'Garden' }], gabarito: 'A',
}
const COMENTARIO = { conceito: 'Planalto tibial.', correta: 'Schatzker classifica o planalto.', incorretas: { B: 'Garden é do colo do fêmur.' } }

try {
  const f = await carregar('supabase/functions/chatgpt/ferramentas.ts')
  const semEdicoes = new Map()

  // Busca: acento, tema por nome, anuladas e cópias fora, limite de 5 por pedido.
  assert.deepEqual(f.escolherQuestoes(INDICE, semEdicoes, { assunto: 'radio distal', quantidade: 9 }).ids.sort(), ['mao-0001', 'mao-0002'])
  assert.equal(f.escolherQuestoes(INDICE, semEdicoes, { tema: 'joelho', quantidade: 9 }).total, 2, 'anulada e cópia ficam fora')
  assert.deepEqual(f.escolherQuestoes(INDICE, semEdicoes, { assunto: 'joelho' }).total, 2, 'assunto que é nome de tema')
  assert.deepEqual(f.escolherQuestoes(INDICE, semEdicoes, { prova: 'taro', quantidade: 5 }).ids.sort(), ['joelho-0002', 'mao-0002'])
  assert.deepEqual(f.escolherQuestoes(INDICE, semEdicoes, { ano: 2022, quantidade: 5 }).total, 2)
  assert.equal(f.escolherQuestoes(INDICE, semEdicoes, { quantidade: 50 }).ids.length, 4, 'nunca mais que o disponível')
  const muitas = { ...INDICE, questoes: Array.from({ length: 20 }, (_, i) => ({ id: `joelho-1${i}`, t: 0, s: [0], p: 0, a: 2020, an: 0, c: 1 })) }
  assert.equal(f.escolherQuestoes(muitas, semEdicoes, { quantidade: 50 }).ids.length, f.MAX_POR_PEDIDO, 'no máximo 5 por pedido')
  assert.equal(f.escolherQuestoes(INDICE, new Map([['mao-0001', { oculta: true }], ['mao-0002', { apagada: true }]]), { tema: 'mão' }).total, 0, 'escondida pelo painel fica fora')
  assert.equal(f.escolherQuestoes(INDICE, new Map([['joelho-0003', { anulada: false }]]), { tema: 'joelho' }).total, 3, 'painel pode desfazer anulação')
  // Prova e ano corrigidos no painel valem no filtro.
  const corrigida = new Map([['joelho-0001', { prova: 'TARO', ano: 2021 }]])
  assert.deepEqual(f.escolherQuestoes(INDICE, corrigida, { prova: 'TARO', ano: 2021, quantidade: 5 }).ids.sort(), ['joelho-0001', 'joelho-0002'])
  assert.equal(f.escolherQuestoes(INDICE, corrigida, { prova: 'TEOT', ano: 2020, quantidade: 5 }).total, 0)
  // Código direto: escondida, anulada, cópia ou fora do índice não abre.
  assert.equal(f.idDisponivel(INDICE, semEdicoes, 'joelho-0001'), true)
  assert.equal(f.idDisponivel(INDICE, semEdicoes, 'joelho-0003'), false)
  assert.equal(f.idDisponivel(INDICE, semEdicoes, 'joelho-0004'), false)
  assert.equal(f.idDisponivel(INDICE, semEdicoes, 'nao-existe'), false)
  assert.equal(f.idDisponivel(INDICE, new Map([['mao-0001', { oculta: true }]]), 'mao-0001'), false)

  // Temas: contagem só do que pode ir, e os assuntos do tema pedido.
  const temas = f.listarTemas(INDICE, semEdicoes, 'joelho')
  assert.deepEqual(temas[0], { tema: 'Joelho', questoes: 2, assuntos: [{ assunto: 'Fraturas do planalto tibial', questoes: 1 }, { assunto: 'Lesões do LCA', questoes: 1 }] })
  assert.equal(temas[1].assuntos, undefined)

  // Pergunta sem gabarito; imagem com endereço completo.
  const pergunta = f.questaoParaPerguntar(QUESTAO)
  assert.equal('gabarito' in pergunta, false)
  assert.equal(pergunta.imagens[0].url, 'https://ortoquestoes.com.br/imagens/q/joelho-0001.webp')
  assert.equal(pergunta.link, 'https://ortoquestoes.com.br/#/questao/joelho-0001')
  assert.equal(pergunta.prova, 'TEOT 2020')

  // Edição do painel vence o cofre.
  const editada = f.questaoParaPerguntar({ ...QUESTAO, _edicao: { enunciado: 'Novo enunciado', gabarito: 'B' } })
  assert.equal(editada.enunciado, 'Novo enunciado')
  assert.equal(f.resposta({ ...QUESTAO, _edicao: { gabarito: 'B' } }, null, true, 'b').acertou, true)

  // Resposta: assinante recebe o comentário; quem não assina, só gabarito e convite.
  const cheia = f.resposta(QUESTAO, COMENTARIO, true, 'b')
  assert.equal(cheia.acertou, false)
  assert.equal(cheia.comentario.por_que_a_correta, COMENTARIO.correta)
  const curta = f.resposta(QUESTAO, COMENTARIO, false, 'A')
  assert.equal(curta.comentario, null)
  assert.equal(curta.acertou, true)
  assert.match(curta.planos, /#\/assinatura$/)
  const doPainel = f.resposta({ ...QUESTAO, _edicao: { comentarioIA: { correta: 'Do painel', incorretas: {} } } }, COMENTARIO, true)
  assert.equal(doPainel.comentario.por_que_a_correta, 'Do painel')

  // Gabarito pela bibliografia corrige, marcado como não oficial; oficial do painel vence.
  const semOficial = { ...QUESTAO, gabarito: null, gabaritoBibliografia: 'A' }
  const bib = f.resposta(semOficial, null, false, 'A')
  assert.equal(bib.gabarito, 'A'); assert.equal(bib.gabarito_oficial, false); assert.equal(bib.acertou, true)
  assert.equal(f.resposta({ ...semOficial, _edicao: { gabarito: 'B' } }, null, true, 'B').gabarito_oficial, true)
  assert.equal(f.resposta({ ...semOficial, _edicao: { anulada: true } }, null, true, 'A').gabarito, null)
  // Figuras do comentário vão para o assinante, com endereço completo.
  const comFigura = f.resposta(QUESTAO, { ...COMENTARIO, imagens: [{ arquivo: 'coluna/l4.webp', legenda: 'Dermátomo L4' }] }, true)
  assert.deepEqual(comFigura.comentario.figuras, [{ url: 'https://ortoquestoes.com.br/imagens/coluna/l4.webp', legenda: 'Dermátomo L4' }])

  assert.match(f.mensagemRecusa('limite_conteudo', '2026-12-11T18:30:00Z'), /15:30/)
  assert.deepEqual([...f.PRECISA_LOGIN].sort(), ['abrir_questao', 'buscar_questoes', 'ver_resposta'])

  // ---------------------------------------------------------------- servidor inteiro, com o Supabase simulado
  let handler
  globalThis.Deno = {
    env: { get: (k) => ({ SUPABASE_URL: 'https://projeto.supabase.co', SUPABASE_ANON_KEY: 'anon' })[k] },
    serve: (fn) => { handler = fn },
  }
  const chamadas = []
  const premium = { valor: true }
  const cota = { limite: 20, usadas: 0, chaves: new Set(), chamadas: [] }
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url)
    const auth = init.headers?.Authorization ?? ''
    chamadas.push({ u, auth, corpo: init.body })
    const resp = (dados, status = 200) => new Response(JSON.stringify(dados), { status })
    if (u.endsWith('/acervo/indice.json')) return resp(INDICE)
    if (u.endsWith('/biblioteca/indice.json')) return resp({ capitulos: BIBLIOTECA })
    if (u.endsWith('/rpc/edicoes_questoes')) return resp([])
    if (u.endsWith('/auth/v1/user')) return auth === 'Bearer bom' ? resp({ id: 'u1' }) : resp({}, 401)
    if (u.endsWith('/rpc/obter_acesso_premium')) return resp([{ premium: premium.valor, recursos_exclusivos: true }])
    if (u.endsWith('/rpc/entregar_questoes')) {
      const ids = JSON.parse(init.body).p_ids
      if (ids.includes('limite-0001')) return resp({ erro: 'limite_conteudo', libera_em: null })
      return resp({ itens: ids.map((id) => ({ ...QUESTAO, id })) })
    }
    if (u.endsWith('/rpc/autorizar_resposta')) {
      const { p_chave_idempotencia: chave, p_id_questao: id } = JSON.parse(init.body)
      cota.chamadas.push(id)
      if (premium.valor) return resp([{ permitido: true, ilimitado: true, limite: 20, libera_em: null }])
      if (cota.chaves.has(chave)) return resp([{ permitido: true, ilimitado: false, limite: 20, libera_em: null }])
      if (cota.usadas >= cota.limite) return resp([{ permitido: false, ilimitado: false, limite: 20, libera_em: '2026-12-12T12:00:00Z' }])
      cota.chaves.add(chave); cota.usadas++
      return resp([{ permitido: true, ilimitado: false, limite: 20, libera_em: null }])
    }
    if (u.endsWith('/rpc/entregar_comentarios')) return resp({ itens: { 'joelho-0001': COMENTARIO } })
    return resp({}, 404)
  }
  const BIBLIOTECA = [
    { id: 'menisco', titulo: 'Lesões do menisco', especialidade: 'joelho', livro: 'Campbell', resumo: 'Menisco medial lesa mais.', secoes: [{ titulo: 'Como ler este capítulo' }, { titulo: 'Anatomia' }, { titulo: 'Fechamento' }], questoes: ['joelho-0001'], subtemas: [] },
    { id: 'displasia', titulo: 'Displasia do quadril no adulto', especialidade: 'quadril', livro: 'Callaghan', resumo: 'Crowe.', secoes: [], questoes: [], subtemas: ['Displasia do quadril no adulto'] },
  ]
  INDICE.questoes.push({ id: 'limite-0001', t: 1, s: [], p: 0, a: 2020, an: 0, c: 1 }) // o cofre simulado recusa por limite
  await carregar('supabase/functions/chatgpt/index.ts')
  assert.ok(handler, 'Deno.serve registrado')

  const rpc = async (corpo, token) => {
    const r = await handler(new Request('https://projeto.supabase.co/functions/v1/chatgpt', {
      method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(corpo),
    }))
    return { status: r.status, cabecalhos: r.headers, corpo: r.status === 202 ? null : await r.json() }
  }

  const meta = await handler(new Request('https://projeto.supabase.co/functions/v1/chatgpt/.well-known/oauth-protected-resource'))
  assert.deepEqual((await meta.json()).authorization_servers, ['https://projeto.supabase.co/auth/v1'])
  // Publicada com outro nome, o endereço acompanha.
  const outro = await (await handler(new Request('https://projeto.supabase.co/super-action/.well-known/oauth-protected-resource'))).json()
  assert.equal(outro.resource, 'https://projeto.supabase.co/functions/v1/super-action')

  const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
  assert.equal(init.corpo.result.serverInfo.name, 'orto-questoes')
  assert.equal((await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202)
  const lista = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
  assert.deepEqual(lista.corpo.result.tools.map((t) => t.name), ['listar_temas', 'buscar_questoes', 'abrir_questao', 'resumo_do_tema', 'ver_resposta'])

  // Resumo do tema: livre (índice público), pela questão ou pelo texto, com o link do resumo completo.
  const pelaQuestao = await rpc({ jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'resumo_do_tema', arguments: { questao: 'joelho-0001' } } })
  assert.equal(pelaQuestao.corpo.result.structuredContent.resumos[0].titulo, 'Lesões do menisco')
  assert.match(pelaQuestao.corpo.result.content[0].text, /#\/resumos\/menisco/)
  assert.deepEqual(pelaQuestao.corpo.result.structuredContent.resumos[0].topicos, ['Anatomia'])
  const pelotexto = await rpc({ jsonrpc: '2.0', id: 31, method: 'tools/call', params: { name: 'resumo_do_tema', arguments: { tema: 'displasia quadril' } } })
  assert.equal(pelotexto.corpo.result.structuredContent.resumos[0].titulo, 'Displasia do quadril no adulto')
  const vago = await rpc({ jsonrpc: '2.0', id: 33, method: 'tools/call', params: { name: 'resumo_do_tema', arguments: { tema: 'lesão do nervo axilar' } } })
  assert.equal(vago.corpo.result.structuredContent.resumos.length, 0, 'palavra genérica sozinha não traz resumo')
  const vazio = await rpc({ jsonrpc: '2.0', id: 32, method: 'tools/call', params: { name: 'resumo_do_tema', arguments: {} } })
  assert.equal(vazio.corpo.result.isError, true)

  // Sem login: temas sim; questões pedem para conectar (o ChatGPT abre o login).
  const livres = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'listar_temas', arguments: {} } })
  assert.equal(livres.corpo.result.structuredContent.temas.length, 2)
  const semLogin = await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'buscar_questoes', arguments: { tema: 'joelho' } } })
  assert.equal(semLogin.corpo.result.isError, true)
  assert.match(semLogin.corpo.result._meta['mcp/www_authenticate'][0], /resource_metadata=/)

  // Token falso: 401 com o desafio no cabeçalho.
  const falso = await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/list' }, 'ruim')
  assert.equal(falso.status, 401)
  assert.match(falso.cabecalhos.get('www-authenticate'), /invalid_token/)

  // Com login: o cofre é chamado com o token do aluno (limites e marca por conta).
  const busca = await rpc({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'buscar_questoes', arguments: { tema: 'joelho', quantidade: 2 } } }, 'bom')
  assert.equal(busca.corpo.result.structuredContent.questoes.length, 2)
  assert.doesNotMatch(busca.corpo.result.content[0].text, /Gabarito/)
  const doCofre = chamadas.filter((c) => c.u.endsWith('/rpc/entregar_questoes'))
  assert.ok(doCofre.every((c) => c.auth === 'Bearer bom'))

  const ver = await rpc({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'ver_resposta', arguments: { id: 'joelho-0001', alternativa_marcada: 'B' } } }, 'bom')
  assert.equal(ver.corpo.result.structuredContent.acertou, false)
  assert.equal(ver.corpo.result.structuredContent.comentario.por_que_a_correta, COMENTARIO.correta)

  premium.valor = false
  const antes = chamadas.filter((c) => c.u.endsWith('/rpc/entregar_comentarios')).length
  const gratis = await rpc({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'ver_resposta', arguments: { id: 'joelho-0001' } } }, 'bom')
  assert.equal(gratis.corpo.result.structuredContent.comentario, null)
  assert.equal(chamadas.filter((c) => c.u.endsWith('/rpc/entregar_comentarios')).length, antes, 'sem assinatura o comentário nem sai do cofre')

  const escondida = await rpc({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'ver_resposta', arguments: { id: 'joelho-0003' } } }, 'bom')
  assert.match(escondida.corpo.result.content[0].text, /não encontrada/)
  const limite = await rpc({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'abrir_questao', arguments: { id: 'limite-0001' } } }, 'bom')
  assert.equal(limite.corpo.result.isError, true)
  assert.match(limite.corpo.result.content[0].text, /limite/)

  // Cota grátis do site: assinante gasta uma chamada só; quem não assina gasta uma questão por questão nova.
  premium.valor = true
  cota.chamadas.length = 0
  await rpc({ jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'buscar_questoes', arguments: { tema: 'joelho', quantidade: 2 } } }, 'bom')
  assert.equal(cota.chamadas.length, 2, 'uma chamada por questão: a liberação pode valer só para uma delas')
  premium.valor = false
  cota.usadas = 19
  cota.chaves.clear()
  const ultima = await rpc({ jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'buscar_questoes', arguments: { tema: 'joelho', quantidade: 2 } } }, 'bom')
  assert.equal(ultima.corpo.result.structuredContent.questoes.length, 1, 'só a 20ª sai')
  assert.match(ultima.corpo.result.content[0].text, /20 questões grátis/)
  const idVista = ultima.corpo.result.structuredContent.questoes[0].id
  const mesma = await rpc({ jsonrpc: '2.0', id: 22, method: 'tools/call', params: { name: 'ver_resposta', arguments: { id: idVista } } }, 'bom')
  assert.notEqual(mesma.corpo.result.isError, true, 'ver a resposta da questão já aberta não gasta de novo')
  const bloqueada = await rpc({ jsonrpc: '2.0', id: 23, method: 'tools/call', params: { name: 'abrir_questao', arguments: { id: idVista === 'joelho-0001' ? 'joelho-0002' : 'joelho-0001' } } }, 'bom')
  assert.equal(bloqueada.corpo.result.isError, true)
  assert.match(bloqueada.corpo.result.content[0].text, /09:00.*assinatura/s)

  const invalido = await rpc({ jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'abrir_questao', arguments: { id: "x'; drop" } } }, 'bom')
  assert.equal(invalido.corpo.result.isError, true)
  const desconhecido = await rpc({ jsonrpc: '2.0', id: 11, method: 'outra/coisa' })
  assert.equal(desconhecido.corpo.error.code, -32601)

  console.log('ChatGPT (servidor MCP): ok')
} finally {
  await rm(pasta, { recursive: true, force: true })
}
