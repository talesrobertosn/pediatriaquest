// Orto Questões no ChatGPT, etapa 1 (11/12/2026). Lógica pura das ferramentas, sem rede: o index.ts
// busca o índice e o cofre e passa os dados para cá. Testado por fixtures/testar_chatgpt.mjs.
// Plano completo em docs/chatgpt/BRAINSTORM.md.

export const SITE = 'https://ortoquestoes.com.br'
/** No máximo 5 questões por pedido: o ChatGPT estuda uma de cada vez, não baixa o acervo. */
export const MAX_POR_PEDIDO = 5

export type Letra = 'A' | 'B' | 'C' | 'D' | 'E'
export interface ItemIndice { id: string; t: number; s: number[]; p: number | null; a: number | null; an: 0 | 1; c: 0 | 1; dup?: string; ar?: string }
export interface Indice { temas: Array<{ slug: string; nome: string; total: number }>; subtemas: string[]; provas: string[]; questoes: ItemIndice[] }
export interface EdicaoLeve { oculta?: boolean; apagada?: boolean; anulada?: boolean; prova?: string | null; ano?: number | null }
interface Imagem { arquivo: string; legenda?: string | null }
interface Alternativa { letra: Letra; texto: string }
export interface ComentarioIA {
  alerta?: string | null; conceito?: string | null; provavel?: Letra | null
  correta: string; incorretas: Partial<Record<Letra, string>>; referencias?: string[]; imagens?: Imagem[]
}
export interface QuestaoCofre {
  id: string; tema: string; subtemas: string[]; prova: string | null; ano: number | null
  tipo?: 'dissertativa'; respostaEsperada?: string | null
  enunciado: string; imagens: Imagem[]; alternativas: Alternativa[]; gabarito: Letra | null
  anulada?: boolean; comentario?: string | null; gabaritoBibliografia?: Letra | null
  _edicao?: Partial<Pick<QuestaoCofre, 'prova' | 'ano' | 'enunciado' | 'alternativas' | 'gabarito' | 'anulada' | 'imagens' | 'comentario' | 'tipo' | 'respostaEsperada'>> & { comentarioIA?: ComentarioIA | null; oculta?: boolean; apagada?: boolean }
}

/** Sem acento e em minúsculas, para "fratura do radio" achar "Fratura do rádio distal". */
export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const linkQuestao = (id: string) => `${SITE}/#/questao/${encodeURIComponent(id)}`
export const urlImagem = (arquivo: string) => /^https?:\/\//.test(arquivo) ? arquivo : `${SITE}/imagens/${arquivo}`

/** Questão que pode ir para o ChatGPT: nem cópia, nem anulada, nem escondida pelo painel. */
export function disponivel(q: ItemIndice, edicoes: Map<string, EdicaoLeve>) {
  const e = edicoes.get(q.id)
  if (q.dup || e?.oculta || e?.apagada) return false
  return !(e?.anulada ?? q.an === 1)
}

/** Para abrir_questao e ver_resposta: o código precisa estar no índice e disponível (revisão do PR 1386). */
export function idDisponivel(indice: Indice, edicoes: Map<string, EdicaoLeve>, id: string) {
  const item = indice.questoes.find((q) => q.id === id)
  return !!item && disponivel(item, edicoes)
}

/** Prova e ano valendo, com a correção do painel por cima (como aplicarEdicoesNoIndice no site). */
function provaEfetiva(q: ItemIndice, indice: Indice, edicoes: Map<string, EdicaoLeve>) {
  const e = edicoes.get(q.id)
  if (e && e.prova !== undefined) return e.prova ?? null
  return q.p === null ? null : indice.provas[q.p] ?? null
}
function anoEfetivo(q: ItemIndice, edicoes: Map<string, EdicaoLeve>) {
  const e = edicoes.get(q.id)
  return e && e.ano !== undefined ? e.ano ?? null : q.a
}

/** Temas com o total disponível; com `tema`, também os assuntos dele (para o ChatGPT sugerir). */
export function listarTemas(indice: Indice, edicoes: Map<string, EdicaoLeve>, tema?: string) {
  const contagem = new Map<number, number>()
  const assuntos = new Map<number, Map<number, number>>()
  for (const q of indice.questoes) {
    if (!disponivel(q, edicoes)) continue
    contagem.set(q.t, (contagem.get(q.t) ?? 0) + 1)
    const porTema = assuntos.get(q.t) ?? new Map<number, number>()
    for (const s of q.s) porTema.set(s, (porTema.get(s) ?? 0) + 1)
    assuntos.set(q.t, porTema)
  }
  const alvo = tema ? normalizar(tema) : ''
  return indice.temas.map((t, i) => ({ t, i })).filter(({ i }) => contagem.get(i)).map(({ t, i }) => {
    const base = { tema: t.nome, questoes: contagem.get(i) ?? 0 }
    if (!alvo || !(normalizar(t.nome).includes(alvo) || normalizar(t.slug) === alvo)) return base
    const lista = [...(assuntos.get(i) ?? new Map()).entries()].sort((a, b) => b[1] - a[1])
    return { ...base, assuntos: lista.map(([s, n]) => ({ assunto: indice.subtemas[s], questoes: n })) }
  })
}

// Tema que não é um tema do banco ("rádio distal"): os assuntos com essas palavras e quantas questões têm.
function assuntosComPalavras(indice: Indice, edicoes: Map<string, EdicaoLeve>, palavras: string[]) {
  if (!palavras.length) return []
  const especificas = palavras.filter((p) => !GENERICAS.has(p))
  const exigidas = especificas.length ? especificas : palavras
  const alvo = new Set(indice.subtemas.map((n, i) => [normalizar(n), i] as const).filter(([n]) => exigidas.every((p) => n.includes(p))).map(([, i]) => i))
  const conta = new Map<number, number>()
  for (const q of indice.questoes) if (disponivel(q, edicoes)) for (const s of q.s) if (alvo.has(s)) conta.set(s, (conta.get(s) ?? 0) + 1)
  return [...conta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s, n]) => ({ assunto: indice.subtemas[s], questoes: n }))
}

const NAO_PALAVRAS = new Set(['dos', 'das', 'nos', 'nas', 'com', 'sem', 'para', 'por', 'uma', 'tema', 'resumo', 'sobre'])
const GENERICAS = new Set(['lesao', 'lesoes', 'fratura', 'fraturas', 'doenca', 'doencas', 'sindrome', 'tratamento', 'cirurgia', 'adulto', 'crianca', 'infantil'])

/** Um capítulo da Biblioteca de resumos (public/biblioteca/indice.json, já público no site). */
export interface CapituloResumo {
  id: string; titulo: string; especialidade: string; livro: string; capitulo?: string; resumo: string
  acesso?: string; minutos?: number; secoes?: Array<{ titulo: string }>; questoes?: string[]; treino?: string[]; subtemas?: string[]
}

/**
 * Os resumos que tratam de um tema ou do assunto de uma questão: primeiro os capítulos ligados à questão, depois
 * os que dividem o assunto com ela, depois o texto livre no título, nos assuntos e na área. Até 3, com o que
 * mais cai (os assuntos com mais questões no banco) quando o tema bate com um tema do banco.
 */
export function resumoDoTema(capitulos: CapituloResumo[], indice: Indice, edicoes: Map<string, EdicaoLeve>, pedido: { tema?: string; questao?: string }) {
  const pontos = new Map<string, number>()
  const somar = (c: CapituloResumo, n: number) => pontos.set(c.id, (pontos.get(c.id) ?? 0) + n)
  let temaDaQuestao: string | undefined
  if (pedido.questao) {
    const item = indice.questoes.find((q) => q.id === pedido.questao)
    const assuntos = new Set((item?.s ?? []).map((i) => normalizar(indice.subtemas[i] ?? '')))
    if (item) temaDaQuestao = indice.temas[item.t]?.nome
    for (const c of capitulos) {
      if (c.questoes?.includes(pedido.questao) || c.treino?.includes(pedido.questao)) somar(c, 10)
      if ((c.subtemas ?? []).some((s) => assuntos.has(normalizar(s)))) somar(c, 5)
    }
  }
  // Palavras genéricas ("lesão", "fratura") sozinhas não bastam: o capítulo precisa ter todas as específicas.
  const palavras = normalizar(pedido.tema ?? '').split(/\s+/).filter((p) => p.length > 2 && !NAO_PALAVRAS.has(p))
  const especificas = palavras.filter((p) => !GENERICAS.has(p))
  const exigidas = especificas.length ? especificas : palavras
  if (exigidas.length) {
    for (const c of capitulos) {
      const texto = normalizar([c.titulo, ...(c.subtemas ?? []), c.especialidade.replace(/-/g, ' ')].join(' '))
      if (!exigidas.every((p) => texto.includes(p))) continue
      somar(c, 5 + palavras.filter((p) => texto.includes(p)).length)
    }
  }
  const escolhidos = [...pontos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([id]) => capitulos.find((c) => c.id === id)!)
  const tema = pedido.tema || temaDaQuestao
  const doBanco = tema ? listarTemas(indice, edicoes, tema).find((t) => 'assuntos' in t) : undefined
  return {
    resumos: escolhidos.map((c) => ({
      titulo: c.titulo,
      livro: [c.livro, c.capitulo].filter(Boolean).join(', '),
      resumo: c.resumo,
      topicos: (c.secoes ?? []).map((s) => s.titulo).filter((t) => !/^(como ler|fechamento)/i.test(t)),
      minutos_de_leitura: c.minutos ?? null,
      link: `${SITE}/#/resumos/${c.id}`,
    })),
    o_que_mais_cai: doBanco && 'assuntos' in doBanco ? (doBanco.assuntos ?? []).slice(0, 8) : assuntosComPalavras(indice, edicoes, palavras),
  }
}

export interface Filtro { tema?: string; assunto?: string; prova?: string; ano?: number; quantidade?: number }

/**
 * Escolhe as questões do pedido, ao acaso entre as que batem com o filtro. O texto livre procura no tema e
 * nos assuntos ("rádio distal", "Schatzker"); `sortear` entra para o teste ser repetível.
 */
export function escolherQuestoes(indice: Indice, edicoes: Map<string, EdicaoLeve>, f: Filtro, sortear: () => number = Math.random) {
  const tema = f.tema ? normalizar(f.tema) : ''
  const assunto = f.assunto ? normalizar(f.assunto) : ''
  const prova = f.prova ? normalizar(f.prova) : ''
  const temasOk = new Set(indice.temas.map((t, i) => ({ t, i }))
    .filter(({ t }) => !tema || normalizar(t.nome).includes(tema) || normalizar(t.slug) === tema).map(({ i }) => i))
  const assuntosOk = new Set(indice.subtemas.map((s, i) => ({ s, i }))
    .filter(({ s }) => !assunto || normalizar(s).includes(assunto)).map(({ i }) => i))
  // Assunto que não é nome de assunto pode ser nome de tema ("me dá questões de joelho").
  const assuntoComoTema = assunto && assuntosOk.size === 0
    ? new Set(indice.temas.map((t, i) => ({ t, i })).filter(({ t }) => normalizar(t.nome).includes(assunto)).map(({ i }) => i))
    : null
  const candidatas = indice.questoes.filter((q) => disponivel(q, edicoes)
    && temasOk.has(q.t)
    && (!assunto || (assuntoComoTema ? assuntoComoTema.has(q.t) : q.s.some((s) => assuntosOk.has(s))))
    && (!prova || normalizar(provaEfetiva(q, indice, edicoes) ?? '').includes(prova))
    && (!f.ano || anoEfetivo(q, edicoes) === f.ano))
  const n = Math.max(1, Math.min(MAX_POR_PEDIDO, Math.floor(f.quantidade ?? 1)))
  const copia = [...candidatas]
  const escolhidas: string[] = []
  while (escolhidas.length < n && copia.length) escolhidas.push(copia.splice(Math.floor(sortear() * copia.length), 1)[0].id)
  return { total: candidatas.length, ids: escolhidas }
}

/** A questão com a edição do painel por cima (o cofre manda a edição junto, em `_edicao`). */
export function comEdicao(q: QuestaoCofre): QuestaoCofre & { comentarioIA?: ComentarioIA | null } {
  const e = q._edicao
  const { _edicao: _, ...base } = q
  if (!e) return base
  const nova: QuestaoCofre & { comentarioIA?: ComentarioIA | null } = { ...base }
  for (const campo of ['prova', 'ano', 'enunciado', 'alternativas', 'gabarito', 'anulada', 'imagens', 'comentario', 'tipo', 'respostaEsperada', 'comentarioIA'] as const) {
    if (e[campo] !== undefined) (nova as Record<string, unknown>)[campo] = e[campo]
  }
  return nova
}

/** O que o ChatGPT recebe para fazer a pergunta: sem gabarito, para o aluno responder antes. */
export function questaoParaPerguntar(q: QuestaoCofre) {
  const v = comEdicao(q)
  return {
    id: v.id,
    tema: v.tema,
    assuntos: v.subtemas,
    prova: [v.prova, v.ano].filter(Boolean).join(' ') || null,
    tipo: v.tipo === 'dissertativa' ? 'dissertativa' : 'alternativas',
    enunciado: v.enunciado,
    alternativas: v.tipo === 'dissertativa' ? [] : v.alternativas.map((a) => ({ letra: a.letra, texto: a.texto })),
    imagens: (v.imagens ?? []).map((img) => ({ url: urlImagem(img.arquivo), legenda: img.legenda ?? null })),
    link: linkQuestao(v.id),
  }
}

/**
 * Gabarito e explicação. Quem assina recebe o comentário inteiro; quem não assina, só o gabarito e o
 * convite (decisão 5 do brainstorm). A edição do painel vence o comentário do cofre.
 */
export function resposta(q: QuestaoCofre, comentarioCofre: ComentarioIA | null, assinante: boolean, marcada?: string | null) {
  const v = comEdicao(q)
  const letra = marcada ? marcada.trim().toUpperCase().slice(0, 1) : null
  // Prova sem gabarito oficial: a resposta pela bibliografia corrige (como gabaritoDeCorrecao no site),
  // mas sai marcada como tal; gabarito oficial ou anulação do painel vencem.
  const oficial = v.gabarito ?? null
  const bibliografia = !oficial && !v.anulada ? v.gabaritoBibliografia ?? null : null
  const gabarito = oficial ?? bibliografia
  const comentario = v.comentarioIA !== undefined ? v.comentarioIA : comentarioCofre
  const base = {
    id: v.id,
    gabarito,
    gabarito_oficial: !!oficial,
    resposta_esperada: v.tipo === 'dissertativa' ? v.respostaEsperada ?? null : undefined,
    alternativa_marcada: letra,
    acertou: letra && gabarito ? letra === gabarito : null,
    link: linkQuestao(v.id),
  }
  if (!assinante) {
    return {
      ...base,
      comentario: null,
      aviso: 'O comentário completo desta questão é para assinantes do Orto Questões. Explique só o essencial do gabarito, sem inventar detalhes, e convide para conhecer os planos.',
      planos: `${SITE}/#/assinatura`,
    }
  }
  return {
    ...base,
    comentario: comentario ? {
      alerta: comentario.alerta ?? null,
      conceito: comentario.conceito ?? null,
      resposta_pela_bibliografia: gabarito ? null : comentario.provavel ?? null,
      por_que_a_correta: comentario.correta,
      por_que_as_outras_erram: comentario.incorretas,
      referencias: comentario.referencias ?? [],
      figuras: (comentario.imagens ?? []).map((img) => ({ url: urlImagem(img.arquivo), legenda: img.legenda ?? null })),
    } : null,
    comentario_do_autor: v.comentario ?? null,
  }
}

/** Texto curto para o erro que o cofre devolve, na língua do aluno. */
export function mensagemRecusa(erro: string, liberaEm?: string | null, limite?: number) {
  const hora = liberaEm ? new Date(liberaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : null
  if (erro === 'limite_gratis') {
    return `Você usou as ${limite ?? 20} questões grátis das últimas 24 horas${hora ? `; as próximas liberam às ${hora}` : ''}. ` +
      `Com a assinatura as questões não têm limite e vêm com o comentário completo: ${SITE}/#/assinatura`
  }
  if (erro === 'limite_conteudo') {
    return `Você chegou ao limite de questões por agora${hora ? `; libera às ${hora}` : ''}. Dá para continuar estudando no site.`
  }
  if (erro === 'conteudo_bloqueado') return 'O acesso desta conta ao conteúdo está suspenso. Fale com o suporte do Orto Questões.'
  if (erro === 'conta_necessaria') return 'Entre com a sua conta do Orto Questões para continuar.'
  return 'Não foi possível buscar a questão agora. Tente de novo em instantes.'
}

// ------------------------------------------------------------------ descrição das ferramentas (MCP)

const LOGIN = [{ type: 'oauth2', scopes: [] }]
const LIVRE = [{ type: 'noauth' }, { type: 'oauth2', scopes: [] }]

export const INSTRUCOES = [
  'Você é o tutor do Orto Questões, banco de questões de ortopedia para residentes e para o TEOT.',
  'Explique como para um residente do primeiro ano, em português do Brasil, com calma e sem siglas soltas.',
  'Ao trazer uma questão, mostre o enunciado, as figuras e as alternativas e espere a resposta do aluno antes de chamar ver_resposta.',
  'Ao corrigir, chame ver_resposta com a letra que o aluno marcou. A explicação sai do comentário do Orto Questões que a ferramenta devolve:',
  'se o aluno errou, comece por por_que_as_outras_erram da letra que ele marcou (a pegadinha), depois por_que_a_correta e o conceito;',
  'não invente conduta, número, classificação ou referência que não esteja no comentário.',
  'Sem comentário (aluno sem assinatura), explique só o essencial do gabarito e diga que o comentário completo está na assinatura.',
  'Sempre mostre pelo menos uma imagem em cada correção e em cada resumo: primeiro as figuras do comentário ou da questão,',
  'que ficam no site do Orto Questões; mostre cada uma como imagem em markdown, ![legenda](url), com a legenda e o link do site logo abaixo.',
  'Sem nenhuma figura do Orto Questões, gere um esquema didático simples e avise que é ilustrativo.',
  'Para resumo de tema ou de assunto, chame resumo_do_tema e escreva de 5 a 8 tópicos curtos a partir do resumo e dos tópicos devolvidos,',
  'destacando o que mais cai, e termine com o link do resumo completo no site.',
  'Ao fim de cada correção, ofereça em uma linha os próximos passos, numerados para o aluno responder só com o número:',
  '1) Por que errei? (só se errou) 2) Explica outra alternativa 3) Me dá uma parecida 4) Resumo do tema.',
  'Sempre termine com o link da questão no site.',
].join(' ')

export const FERRAMENTAS = [
  {
    name: 'listar_temas',
    title: 'Temas do Orto Questões',
    description: 'Lista os temas de ortopedia do banco e quantas questões cada um tem. Com "tema", traz também os assuntos daquele tema. Use para sugerir o que estudar.',
    inputSchema: { type: 'object', properties: { tema: { type: 'string', description: 'Nome do tema, como "Joelho" ou "Mão e punho" (opcional).' } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
    securitySchemes: LIVRE,
  },
  {
    name: 'buscar_questoes',
    title: 'Buscar questões',
    description: `Sorteia de 1 a ${MAX_POR_PEDIDO} questões de prova (TEOT, TARO e outras) por tema, assunto, prova ou ano. Devolve enunciado e alternativas, sem o gabarito: faça o aluno responder e depois chame ver_resposta.`,
    inputSchema: {
      type: 'object',
      properties: {
        tema: { type: 'string', description: 'Tema, como "Joelho", "Quadril", "Mão e punho".' },
        assunto: { type: 'string', description: 'Assunto ou palavra-chave, como "rádio distal", "Schatzker", "pé torto".' },
        prova: { type: 'string', description: 'Prova, como "TEOT" ou "TARO".' },
        ano: { type: 'integer', description: 'Ano da prova.' },
        quantidade: { type: 'integer', minimum: 1, maximum: MAX_POR_PEDIDO, description: 'Quantas questões (padrão 1).' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    securitySchemes: LOGIN,
  },
  {
    name: 'abrir_questao',
    title: 'Abrir uma questão',
    description: 'Abre uma questão pelo código (como "joelho-0001"), o que o aluno estava vendo no site. Devolve enunciado e alternativas, sem gabarito.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Código da questão.' } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: true },
    securitySchemes: LOGIN,
  },
  {
    name: 'resumo_do_tema',
    title: 'Resumo do tema',
    description: 'Os resumos do Orto Questões sobre um tema ou sobre o assunto de uma questão: resumo curto, tópicos do capítulo, o que mais cai no banco e o link do resumo completo. Use para "resumo do tema", "o que mais cai" e "explica esse assunto".',
    inputSchema: {
      type: 'object',
      properties: {
        tema: { type: 'string', description: 'Tema ou assunto, como "fratura do rádio distal" ou "displasia do quadril".' },
        questao: { type: 'string', description: 'Código de uma questão, para resumir o assunto dela.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    securitySchemes: LIVRE,
  },
  {
    name: 'ver_resposta',
    title: 'Ver gabarito e comentário',
    description: 'Gabarito e comentário revisado de uma questão. Passe a letra que o aluno marcou para saber se acertou. Use o comentário como base da explicação.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Código da questão.' },
        alternativa_marcada: { type: 'string', description: 'Letra que o aluno escolheu (A a E), se respondeu.' },
      },
      required: ['id'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    securitySchemes: LOGIN,
  },
] as const

export const PRECISA_LOGIN = new Set(FERRAMENTAS.filter((f) => f.securitySchemes === LOGIN).map((f) => f.name))
export const ID_VALIDO = /^[A-Za-z0-9._-]{1,160}$/
