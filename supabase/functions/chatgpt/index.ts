// Orto Questões no ChatGPT, etapa 1 (11/12/2026): servidor MCP que o app do ChatGPT chama.
// Sem SQL novo: o conteúdo sai do cofre (entregar_questoes / entregar_comentarios) com o login do próprio
// aluno, então o limite por conta, a marca invisível e o bloqueio do painel valem aqui também.
// Login: servidor OAuth do Supabase Auth; o consentimento é a página #/conectar-chatgpt do site.
// Publicar com "Verify JWT" desligado (o ChatGPT chama initialize e tools/list sem login).
import {
  FERRAMENTAS, INSTRUCOES, ID_VALIDO, PRECISA_LOGIN, escolherQuestoes, listarTemas, mensagemRecusa,
  questaoParaPerguntar, resposta, resumoDoTema, SITE, idDisponivel,
  type CapituloResumo, type ComentarioIA, type EdicaoLeve, type Indice, type QuestaoCofre,
} from './ferramentas.ts'

const SUPABASE = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/+$/, '')
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
// O endereço sai do nome com que a função foi publicada (chatgpt, super-action...): o mesmo para todo pedido.
let RECURSO = `${SUPABASE}/functions/v1/chatgpt`
const metadados = () => `${RECURSO}/.well-known/oauth-protected-resource`
function definirRecurso(caminho: string) {
  const nome = caminho.split('/').filter((p) => p && p !== 'functions' && p !== 'v1')[0]
  if (nome && /^[a-z0-9_-]+$/i.test(nome) && nome !== '.well-known') RECURSO = `${SUPABASE}/functions/v1/${nome}`
}
const VERSAO_PROTOCOLO = '2025-06-18'

const CABECALHOS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'www-authenticate',
}
const json = (dados: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(dados), { status, headers: { ...CABECALHOS, 'Content-Type': 'application/json', ...extra } })
const desafio = (detalhe = '') => `Bearer resource_metadata="${metadados()}"${detalhe}`

// ------------------------------------------------------------------ índice e edições (públicos, em memória)

let cacheIndice: { em: number; indice: Indice; edicoes: Map<string, EdicaoLeve> } | null = null
let cacheBiblioteca: { em: number; capitulos: CapituloResumo[] } | null = null
async function bibliotecaAtual() {
  if (cacheBiblioteca && Date.now() - cacheBiblioteca.em < 10 * 60_000) return cacheBiblioteca.capitulos
  const r = await fetch(`${SITE}/biblioteca/indice.json`)
  if (!r.ok) throw new Error('biblioteca_indisponivel')
  const { capitulos } = await r.json() as { capitulos: CapituloResumo[] }
  cacheBiblioteca = { em: Date.now(), capitulos }
  return capitulos
}

async function indiceAtual() {
  if (cacheIndice && Date.now() - cacheIndice.em < 10 * 60_000) return cacheIndice
  const [ri, re] = await Promise.all([
    fetch(`${SITE}/acervo/indice.json`),
    fetch(`${SUPABASE}/rest/v1/rpc/edicoes_questoes`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: '{}' }),
  ])
  if (!ri.ok) throw new Error('indice_indisponivel')
  const indice = await ri.json() as Indice
  const linhas = re.ok ? await re.json() as Array<{ id_questao: string; dados: EdicaoLeve }> : []
  cacheIndice = { em: Date.now(), indice, edicoes: new Map(linhas.map((l) => [l.id_questao, l.dados])) }
  return cacheIndice
}

// ------------------------------------------------------------------ chamadas com o login do aluno

async function rpc<T>(nome: string, corpo: unknown, token: string): Promise<T> {
  const r = await fetch(`${SUPABASE}/rest/v1/rpc/${nome}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  })
  if (!r.ok) throw new Error(`${nome}_${r.status}`)
  return await r.json() as T
}

async function usuario(token: string) {
  const r = await fetch(`${SUPABASE}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } })
  return r.ok ? await r.json() as { id: string } : null
}

async function assinante(token: string) {
  const [linha] = await rpc<Array<{ premium: boolean; recursos_exclusivos: boolean }>>('obter_acesso_premium', {}, token).catch(() => [])
  // Com os recursos exclusivos desligados no painel, o site inteiro está aberto: aqui também.
  return !!linha && (linha.premium || linha.recursos_exclusivos === false)
}

type Recusa = { erro: string; libera_em?: string | null; limite?: number }

// Cota grátis: a mesma do site (autorizar_resposta, janela de 24 horas). Cada questão nova que sai para o
// ChatGPT gasta uma; a chave é fixa por aluno e questão, então reabrir a mesma questão ou ver a resposta dela
// não gasta de novo. Assinante, cortesia e administrador passam sem gastar nada. Uma chamada por questão: a liberação
// pode valer só para aquela questão (simulado em andamento), então não vale para as outras do pedido.
async function chaveDaQuestao(idAluno: string, id: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`chatgpt:${idAluno}:${id}`))).slice(0, 16)
  b[6] = (b[6] & 0x0f) | 0x50
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
type Autorizacao = { permitido: boolean; ilimitado: boolean; limite: number; libera_em: string | null }
async function gastarCota(ids: string[], idAluno: string, token: string): Promise<{ liberadas: string[]; recusa?: Recusa }> {
  const liberadas: string[] = []
  for (const id of ids) {
    const [a] = await rpc<Autorizacao[]>('autorizar_resposta', { p_chave_idempotencia: await chaveDaQuestao(idAluno, id), p_id_questao: id }, token)
    if (!a) throw new Error('autorizar_resposta_vazio')
    if (!a.permitido) return { liberadas, recusa: { erro: 'limite_gratis', libera_em: a.libera_em, limite: a.limite } }
    liberadas.push(id)
  }
  return { liberadas }
}
async function questoesDoCofre(ids: string[], token: string) {
  const r = await rpc<{ itens?: QuestaoCofre[] } & Partial<Recusa>>('entregar_questoes', { p_ids: ids }, token)
  if (r.erro) return { recusa: r as Recusa }
  const porId = new Map((r.itens ?? []).map((q) => [q.id, q]))
  return { itens: ids.map((id) => porId.get(id)).filter((q): q is QuestaoCofre => !!q) }
}

// ------------------------------------------------------------------ ferramentas

type Resultado = { content: Array<{ type: 'text'; text: string }>; structuredContent?: unknown; isError?: boolean; _meta?: Record<string, unknown> }
const ok = (texto: string, dados: unknown): Resultado => ({ content: [{ type: 'text', text: texto }], structuredContent: dados })
const falha = (texto: string): Resultado => ({ content: [{ type: 'text', text: texto }], isError: true })
const pedirLogin = (): Resultado => ({
  content: [{ type: 'text', text: 'Para estudar com as questões, conecte a sua conta do Orto Questões.' }],
  isError: true,
  _meta: { 'mcp/www_authenticate': [desafio(', error="insufficient_scope", error_description="Conecte a sua conta do Orto Questões"')] },
})

async function chamar(nome: string, args: Record<string, unknown>, token: string | null, idAluno: string | null): Promise<Resultado> {
  if (PRECISA_LOGIN.has(nome) && (!token || !idAluno)) return pedirLogin()
  const { indice, edicoes } = await indiceAtual()

  if (nome === 'listar_temas') {
    const temas = listarTemas(indice, edicoes, typeof args.tema === 'string' ? args.tema : undefined)
    return ok(temas.map((t) => `${t.tema}: ${t.questoes} questões`).join('\n'), { temas })
  }

  if (nome === 'resumo_do_tema') {
    const tema = typeof args.tema === 'string' ? args.tema.slice(0, 120) : undefined
    const questao = typeof args.questao === 'string' && ID_VALIDO.test(args.questao.trim()) ? args.questao.trim() : undefined
    if (!tema && !questao) return falha('Diga o tema ou o código da questão.')
    const dados = resumoDoTema(await bibliotecaAtual(), indice, edicoes, { tema, questao })
    if (!dados.resumos.length && !dados.o_que_mais_cai.length) return ok('Ainda não há resumo do Orto Questões sobre esse tema. Use listar_temas para ver os temas.', dados)
    const texto = [
      ...dados.resumos.map((r) => [`Resumo: ${r.titulo} (${r.livro})`, r.resumo, r.topicos.length ? `Tópicos: ${r.topicos.join('; ')}` : '', `Link: ${r.link}`].filter(Boolean).join('\n')),
      dados.o_que_mais_cai.length ? `O que mais cai no banco: ${dados.o_que_mais_cai.map((a) => `${a.assunto} (${a.questoes})`).join(', ')}` : '',
    ].filter(Boolean).join('\n\n')
    return ok(texto, dados)
  }

  if (nome === 'buscar_questoes' || nome === 'abrir_questao') {
    let ids: string[]
    let total = 1
    if (nome === 'abrir_questao') {
      const id = String(args.id ?? '').trim()
      if (!ID_VALIDO.test(id)) return falha('Código de questão inválido.')
      if (!idDisponivel(indice, edicoes, id)) return falha('Questão não encontrada.')
      ids = [id]
    } else {
      const escolha = escolherQuestoes(indice, edicoes, {
        tema: typeof args.tema === 'string' ? args.tema : undefined,
        assunto: typeof args.assunto === 'string' ? args.assunto : undefined,
        prova: typeof args.prova === 'string' ? args.prova : undefined,
        ano: typeof args.ano === 'number' ? args.ano : undefined,
        quantidade: typeof args.quantidade === 'number' ? args.quantidade : 1,
      })
      if (!escolha.ids.length) return ok('Nenhuma questão encontrada com esse filtro. Use listar_temas para ver os temas e assuntos.', { questoes: [], total: 0 })
      ids = escolha.ids
      total = escolha.total
    }
    const cota = await gastarCota(ids, idAluno!, token!)
    if (!cota.liberadas.length) return falha(mensagemRecusa(cota.recusa!.erro, cota.recusa!.libera_em, cota.recusa!.limite))
    ids = cota.liberadas
    const r = await questoesDoCofre(ids, token!)
    if (r.recusa) return falha(mensagemRecusa(r.recusa.erro, r.recusa.libera_em))
    if (!r.itens.length) return falha('Questão não encontrada.')
    const questoes = r.itens.map(questaoParaPerguntar)
    const texto = questoes.map((q) => [
      `Questão ${q.id}${q.prova ? ` (${q.prova})` : ''}`,
      q.enunciado,
      ...q.alternativas.map((a) => `${a.letra}) ${a.texto}`),
      ...q.imagens.map((img) => `Figura: ${img.url}`),
    ].join('\n')).join('\n\n')
    const aviso = cota.recusa ? mensagemRecusa(cota.recusa.erro, cota.recusa.libera_em, cota.recusa.limite) : null
    return ok(aviso ? `${texto}\n\n${aviso}` : texto, { questoes, total_disponivel: total, ...(aviso ? { aviso } : {}) })
  }

  if (nome === 'ver_resposta') {
    const id = String(args.id ?? '').trim()
    if (!ID_VALIDO.test(id)) return falha('Código de questão inválido.')
    if (!idDisponivel(indice, edicoes, id)) return falha('Questão não encontrada.')
    const cota = await gastarCota([id], idAluno!, token!)
    if (cota.recusa) return falha(mensagemRecusa(cota.recusa.erro, cota.recusa.libera_em, cota.recusa.limite))
    const r = await questoesDoCofre([id], token!)
    if (r.recusa) return falha(mensagemRecusa(r.recusa.erro, r.recusa.libera_em))
    const [q] = r.itens
    if (!q) return falha('Questão não encontrada.')
    const ehAssinante = await assinante(token!)
    let comentario: ComentarioIA | null = null
    if (ehAssinante && !q._edicao?.comentarioIA) {
      const c = await rpc<{ itens?: Record<string, ComentarioIA> } & Partial<Recusa>>('entregar_comentarios', { p_ids: [id] }, token!)
      if (c.erro) return falha(mensagemRecusa(c.erro, c.libera_em))
      comentario = c.itens?.[id] ?? null
    }
    const marcada = typeof args.alternativa_marcada === 'string' ? args.alternativa_marcada : null
    const dados = resposta(q, comentario, ehAssinante, marcada)
    const linhas = [
      dados.gabarito ? `Gabarito${dados.gabarito_oficial ? '' : ' pela bibliografia (a prova não publicou gabarito oficial)'}: ${dados.gabarito}` : 'Sem gabarito oficial.',
      dados.acertou === null ? '' : dados.acertou ? 'O aluno acertou.' : `O aluno marcou ${dados.alternativa_marcada} e errou.`,
      'comentario' in dados && dados.comentario ? JSON.stringify(dados.comentario) : '',
      'aviso' in dados ? dados.aviso : '',
      `Link: ${dados.link}`,
    ].filter(Boolean)
    return ok(linhas.join('\n'), dados)
  }

  return falha(`Ferramenta desconhecida: ${nome}`)
}

// ------------------------------------------------------------------ protocolo

interface Pedido { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: Record<string, unknown> }

async function responder(p: Pedido, token: string | null, idAluno: string | null) {
  switch (p.method) {
    case 'initialize':
      return {
        protocolVersion: typeof p.params?.protocolVersion === 'string' ? p.params.protocolVersion : VERSAO_PROTOCOLO,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'orto-questoes', title: 'Orto Questões', version: '1.0.0' },
        instructions: INSTRUCOES,
      }
    case 'ping':
      return {}
    case 'tools/list':
      return { tools: FERRAMENTAS }
    case 'tools/call': {
      const nome = String(p.params?.name ?? '')
      const args = (p.params?.arguments ?? {}) as Record<string, unknown>
      try {
        return await chamar(nome, args, token, idAluno)
      } catch (erro) {
        console.error('chatgpt', nome, erro)
        return falha('Não foi possível falar com o Orto Questões agora. Tente de novo em instantes.')
      }
    }
    default:
      throw Object.assign(new Error(`Método não suportado: ${p.method}`), { codigo: -32601 })
  }
}

Deno.serve(async (req) => {
  const caminho = new URL(req.url).pathname
  definirRecurso(caminho)
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECALHOS })

  // RFC 9728: onde o ChatGPT descobre o servidor de login (Supabase Auth).
  if (caminho.endsWith('/.well-known/oauth-protected-resource')) {
    return json({
      resource: RECURSO,
      authorization_servers: [`${SUPABASE}/auth/v1`],
      scopes_supported: ['openid', 'email', 'profile'],
      bearer_methods_supported: ['header'],
      resource_name: 'Orto Questões',
      resource_documentation: SITE,
    })
  }
  if (req.method !== 'POST') return json({ erro: 'use POST' }, 405, { Allow: 'POST, OPTIONS' })

  // Login: token vencido ou falso pede novo login; sem token, só as ferramentas livres.
  const cabecalho = req.headers.get('authorization') ?? ''
  const token = /^Bearer\s+(.+)$/i.exec(cabecalho)?.[1]?.trim() || null
  const aluno = token && token !== ANON ? await usuario(token) : null
  if (token && token !== ANON && !aluno?.id) {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Login expirado' } }, 401, {
      'WWW-Authenticate': desafio(', error="invalid_token"'),
    })
  }
  const tokenAluno = token && token !== ANON ? token : null

  let corpo: Pedido | Pedido[]
  try { corpo = await req.json() } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }, 400) }
  const lista = Array.isArray(corpo) ? corpo : [corpo]
  const respostas = []
  for (const p of lista) {
    if (p.id === undefined || p.id === null) continue // notificação: não tem resposta
    try {
      respostas.push({ jsonrpc: '2.0', id: p.id, result: await responder(p, tokenAluno, aluno?.id ?? null) })
    } catch (erro) {
      const codigo = (erro as { codigo?: number }).codigo ?? -32603
      respostas.push({ jsonrpc: '2.0', id: p.id, error: { code: codigo, message: (erro as Error).message } })
    }
  }
  if (!respostas.length) return new Response(null, { status: 202, headers: CABECALHOS })
  return json(Array.isArray(corpo) ? respostas : respostas[0])
})
