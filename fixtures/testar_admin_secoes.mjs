// Painel 3.0 (01/11/2026): seis áreas, cada parte numa área só, os endereços antigos (?aba=geral, hoje,
// configuracoes, avaliacoes, relatos, receita, operacoes…) continuam abrindo no lugar certo, e o endereço
// novo guarda só o que vale para a parte aberta (src/admin/rotas.ts).
// Também confere as contas de Financeiro › Ganhos (ganhos.ts).
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build } from 'esbuild'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const pasta = await mkdtemp(join(process.cwd(), 'node_modules', '.oq-admin-secoes-'))
const arquivo = join(pasta, 's.mjs')
try {
  await build({
    stdin: { contents: `export * from './src/admin/rotas'\nexport * from './src/componentes/admin/ganhos'\nexport * from './src/componentes/admin/agora'\nexport { pedacosAtividade, areaDaQuestao, rotuloPagina } from './src/componentes/admin/formatos'\nexport * as catalogo from './src/componentes/admin/todasCartas'\nexport * as uso from './src/admin/dados/usoSupabase'\nexport * from './src/admin/dados/perfilNaLista'\nexport { ResumoPessoa } from './src/admin/ui/ResumoPessoa'`, resolveDir: process.cwd(), loader: 'ts' },
    outfile: arquivo, bundle: true, platform: 'node', format: 'esm', logLevel: 'error',
    define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.DEV': 'false', 'import.meta.env': '{}' },
  })
  const m = await import(pathToFileURL(arquivo))
  // Identidade antes da ficha: só perfil declarado e períodos pagos válidos, sem consultas por linha.
  {
    const agora = Date.parse('2026-11-15T12:00:00Z')
    const base = { id_usuario: 'a', nome: 'Ana', email: 'ana@example.test', situacao: 'residente', ano_residencia: 'r2', provas: 'taro,mao,mao,inexistente' }
    assert.deepEqual(m.perfilNaLista(base), { etapa: 'R2', objetivos: ['TARO', 'Entrada na cirurgia da mão'] })
    assert.equal(m.perfilNaLista({ provas: 'teot' }).etapa, null, 'TEOT não permite deduzir R3')
    assert.equal(m.perfilNaLista({ situacao: 'residente', ano_residencia: 'r5' }).etapa, 'Residente')
    const a = (id, fim, status = 'ativa') => ({ id_usuario: id, plano: 'mensal', status, fim_periodo: fim })
    const ultimo = a('a', '2027-02-01T12:00:00Z')
    const mapa = m.assinaturasNaLista([a('a', '2026-12-01T12:00:00Z'), ultimo, a('a', '2028-01-01T12:00:00Z', 'reembolsada'), a('b', '2026-11-14T12:00:00Z'), { ...a('c', '2026-11-19T12:00:00Z', 'cancelada'), cancelar_ao_fim: true }], agora)
    assert.equal(mapa.get('a'), ultimo, 'renovações antecipadas preservam todo o acesso pago')
    assert.equal(mapa.has('b'), false)
    assert.equal(mapa.has('c'), true, 'desligar renovação não tira os dias já pagos')
    assert.equal(m.diasAteVencimento('2026-11-16T01:00:00Z', agora), 0, '22h em São Paulo ainda é hoje')
    assert.equal(m.diasAteVencimento('2026-11-16T13:00:00Z', agora), 1)
    assert.equal(m.diasAteVencimento('invalida', agora), null)
    const html = u => renderToStaticMarkup(createElement(m.ResumoPessoa, { usuario: u, assinatura: ultimo }))
    assert.match(html({ ...base, plano_vigente: 'mensal' }), /Pago até/)
    const compacto = renderToStaticMarkup(createElement(m.ResumoPessoa, { usuario: base, mostrarEmail: false }, 'Assinante'))
    assert.doesNotMatch(compacto, /ana@example.test/)
    assert.match(compacto, /Assinante/)
    for (const u of [{ ...base }, { ...base, plano_vigente: 'cortesia' }, { ...base, plano_vigente: 'mensal', administrador: true }]) assert.doesNotMatch(html(u), /Pago até/)
  }
  const ler = (texto) => m.lerUrl(new URLSearchParams(texto))
  const ida = (texto) => m.urlDe(ler(texto))

  // Painel 3.0, revisão de 02/11/2026: seis áreas com os nomes do painel anterior e 17 itens no menu;
  // o que era parecido virou aba dentro da mesma tela (Crescimento, Financeiro › Ganhos, Ajustes).
  assert.deepEqual(m.AREAS.map(a => a.rotulo), ['Agora', 'Pessoas', 'Crescimento', 'Assinantes', 'Financeiro', 'Conteúdo', 'E-mails', 'Ajustes'])
  const partes = m.AREAS.flatMap(a => a.partes.map(p => p.id))
  assert.equal(new Set(partes).size, partes.length, 'parte repetida em duas áreas')
  // Conteúdo › Shorts (25/11/2026) entrou como item próprio; Ajustes › Segurança (11/12/2026), também.
  assert.equal(partes.length, 22)
  assert.equal(m.areaDe('seguranca'), 'configuracoes')
  assert.equal(m.areaDe('shorts'), 'estudo')
  assert.equal(m.areaDe('videos'), 'estudo')
  // Conteúdo › Classificações (08/12/2026): quem viu cada classificação.
  assert.equal(m.areaDe('classificacoes'), 'estudo')
  // Ajustes › Uso do Supabase (03/11/2026): item próprio, com endereço que volta igual.
  assert.deepEqual(m.defArea('configuracoes').partes.map(p => p.id), ['ajustes', 'exportar', 'seguranca', 'supabase'])
  assert.equal(m.areaDe('supabase'), 'configuracoes')
  assert.equal(ida('aba=supabase'), '/admin?aba=supabase')
  // Os três medidores: porcentagem do limite do plano e cor por faixa (sem tráfego nem funções, que pedem token).
  {
    const MB = 1024 ** 2, GB = 1024 ** 3, u = m.uso
    const lista = u.medidores({ medido_em: '2026-11-03T10:00:00Z', banco_bytes: 4 * GB, tabelas: [], arquivos_bytes: 90 * GB, baldes: [], contas: 10, ativas_30d: 70_000 })
    assert.deepEqual(lista.map(x => x.id), ['banco', 'arquivos', 'usuarios'])
    assert.equal(Math.round(lista[0].pct), 50); assert.equal(Math.round(lista[1].pct), 90); assert.equal(Math.round(lista[2].pct), 70)
    assert.deepEqual(lista.slice(0, 3).map(x => u.tomDe(x.pct)), ['ok', 'perigo', 'aviso'])
    assert.equal(u.tamanho(182 * MB), '182 MB'); assert.equal(u.tamanho(1024 * MB), '1 GB'); assert.equal(u.tamanho(1.5 * MB), '1,5 MB')
    assert.deepEqual(u.pertoDoLimite({ medido_em: '', banco_bytes: 4 * GB, tabelas: [], arquivos_bytes: 90 * GB, baldes: [], contas: 10, ativas_30d: 70_000 }).map(x => x.id), ['arquivos'])
    assert.equal(u.medidores(null).every(x => x.pct === null), true)
  }
  // Nenhuma parte do painel antigo some.
  for (const parte of ['usuarios', 'crescimento', 'financeiro', 'assinaturas', 'cobrancas', 'pagamentos', 'conteudo', 'questoes', 'opinioes', 'simulados', 'prontas', 'todas', 'ajustes'])
    assert.ok(partes.includes(parte), parte)
  assert.deepEqual(m.defArea('receita').partes.map(p => p.rotulo), ['Resumo', 'Metas', 'Extrato', 'Avisos do Mercado Pago'])
  assert.deepEqual(m.abasDe('crescimento'), [], 'Crescimento é área própria, sem abas escondidas')
  // Crescimento numa página só e Assinantes em área própria (Tales, 04/11/2026).
  assert.deepEqual(m.defArea('crescimento').partes.map(p => p.id), ['crescimento'])
  assert.deepEqual(m.defArea('assinantes').partes.map(p => p.id), ['assinaturas'])
  assert.deepEqual(m.defArea('receita').partes.map(p => p.id), ['financeiro', 'metas', 'cobrancas', 'pagamentos'])
  assert.deepEqual(m.abasDe('financeiro'), [])
  assert.deepEqual(m.abasDe('ajustes').map(a => a.id), ['ajustes', 'aviso'])
  assert.equal(m.defParte('crescimento').rotulo, 'Crescimento')
  assert.equal(m.areaDe('assinaturas'), 'assinantes')
  assert.equal(m.areaDe('pagamentos'), 'receita')
  assert.equal(m.areaDe('questoes'), 'estudo')
  for (const a of m.AREAS) for (const p of a.partes) assert.ok(p.pergunta.length > 20, p.id)

  // Endereços antigos → tela nova (favoritos e e-mails de alerta continuam abrindo).
  const mapa = {
    '': 'comando', 'aba=geral': 'comando', 'aba=hoje': 'comando', 'aba=agora': 'comando', 'aba=pendencias': 'comando', 'aba=usuarios': 'usuarios', 'aba=conteudo': 'conteudo',
    'aba=questoes': 'questoes', 'aba=opinioes': 'opinioes', 'aba=crescimento': 'crescimento', 'aba=retencao': 'crescimento', 'aba=perfis': 'crescimento',
    'aba=financeiro': 'financeiro', 'aba=previsao': 'financeiro', 'aba=assinaturas': 'assinaturas', 'aba=pagamentos': 'pagamentos', 'aba=cobrancas': 'cobrancas',
    'aba=avisos': 'pagamentos', 'aba=configuracoes': 'ajustes', 'aba=aviso': 'ajustes', 'aba=avaliacoes': 'conteudo', 'aba=relatos': 'conteudo',
    'aba=receita': 'financeiro', 'aba=pessoas': 'usuarios', 'aba=operacoes': 'prontas', 'aba=emails': 'prontas', 'aba=cartas': 'prontas',
    'aba=simulados': 'simulados', 'aba=lembretes': 'prontas', 'aba=todas': 'todas', 'aba=ajustes': 'ajustes', 'aba=qualquer-coisa': 'comando', 'aba=mensal': 'envios',
  }
  for (const [consulta, parte] of Object.entries(mapa)) assert.equal(ler(consulta).parte, parte, consulta)
  // O endereço antigo de uma aba abre a aba certa.
  assert.equal(ler('aba=previsao').parte, 'financeiro', 'a antiga Previsão está dentro do Resumo')
  assert.equal(ida('aba=previsao'), '/admin?aba=financeiro')
  assert.equal(ida('aba=retencao'), '/admin?aba=crescimento')
  assert.equal(ida('aba=aviso'), '/admin?aba=ajustes&sub=aviso')
  assert.equal(ida('aba=financeiro&sub=financeiro'), '/admin?aba=financeiro', 'a primeira aba não vai no endereço')
  assert.equal(ida('aba=usuarios&sub=previsao'), '/admin?aba=usuarios', 'aba de outra tela é ignorada')
  assert.equal(ler('aba=avaliacoes').vista, 'avaliacoes')
  assert.equal(ida('aba=relatos'), '/admin?aba=conteudo&vista=relatos')
  assert.equal(ida('aba=usuarios&filtro=novos'), '/admin?aba=usuarios&filtro=novos')
  assert.equal(ida('aba=conteudo&vista=temas'), '/admin?aba=conteudo&vista=temas')
  assert.equal(ida('aba=questoes&id=mao-0853'), '/admin?aba=questoes&id=mao-0853')
  assert.equal(ida('aba=financeiro&periodo=90'), '/admin?aba=financeiro&periodo=90')
  // Crescimento abre em "desde sempre"; 30 dias vai no endereço. Fora de Crescimento, "desde sempre" não existe.
  assert.equal(ler('aba=crescimento').periodo, 0)
  assert.equal(ida('aba=crescimento'), '/admin?aba=crescimento')
  assert.equal(ida('aba=crescimento&periodo=30'), '/admin?aba=crescimento&periodo=30')
  assert.equal(ler('aba=financeiro&periodo=0').periodo, 30)
  assert.equal(ler('aba=financeiro').periodo, 30)
  assert.equal(ida('aba=assinaturas&filtro=novos&id=x'), '/admin?aba=assinaturas')
  assert.equal(ler('aba=questoes&id=fulano@x.com').id, null, 'nada pessoal no endereço')
  assert.equal(ida('aba=geral'), '/admin')
  for (const antigo of ['aba=geral', 'aba=hoje', 'aba=agora', 'aba=configuracoes', 'aba=avaliacoes', 'aba=receita', 'aba=previsao', 'aba=xyz']) assert.ok(m.urlAntiga(new URLSearchParams(antigo)), antigo)
  for (const atual of ['', 'aba=usuarios&filtro=novos', 'aba=prontas', 'aba=todas', 'aba=ajustes', 'aba=simulados', 'aba=conteudo&vista=relatos', 'aba=financeiro&sub=previsao']) assert.ok(!m.urlAntiga(new URLSearchParams(atual)), atual)
  // Retenção e perfis voltaram para dentro de Crescimento (página única, 04/11/2026).
  assert.equal(ler('aba=crescimento&sub=retencao').parte, 'crescimento')
  assert.ok(m.urlAntiga(new URLSearchParams('aba=perfis')))
  assert.equal(ler('aba=crescimento').parte, 'crescimento')
  // A fila manda direto para o grupo certo dos assinantes, e o grupo vai no endereço.
  assert.equal(ler('aba=assinaturas&grupo=falha_pagamento').grupo, 'falha_pagamento')
  assert.equal(ler('aba=assinaturas&grupo=xyz').grupo, 'vigentes')
  assert.match(m.urlDe(ler('aba=assinaturas&grupo=falha_pagamento')), /grupo=falha_pagamento/)
  assert.deepEqual(m.AREAS.map(a => m.partePadrao(a.id)), ['comando', 'usuarios', 'crescimento', 'assinaturas', 'financeiro', 'conteudo', 'prontas', 'ajustes'])

  // ---------- Financeiro › Ganhos ----------
  // 17/10/2026 15h em Brasília (18h UTC).
  const agora = new Date('2026-10-17T18:00:00Z')
  const c = (iso, valor, meio = 'cartao') => ({ em: new Date(iso), valor, meio, plano: 'mensal', id_usuario: 'u', estimada: false, tipo: 'nova' })
  const todas = [
    c('2026-10-17T12:00:00Z', 50, 'pix'),       // hoje
    c('2026-10-17T02:00:00Z', 30),              // 16/10 23h em Brasília: ontem
    c('2026-10-12T15:00:00Z', 100),             // 7 dias
    c('2026-10-05T15:00:00Z', 70),              // 7 dias antes; mês
    c('2026-09-10T15:00:00Z', 40),              // mês passado até o dia 17
    c('2026-09-25T15:00:00Z', 60, 'pix'),       // mês passado depois do dia 17
    c('2025-12-20T15:00:00Z', 200),             // ano passado
    c('2026-10-18T15:00:00Z', 999),             // futuro: não conta
  ]
  const g = m.calcularGanhos(todas, agora)
  assert.deepEqual(g.hoje, { valor: 50, quantidade: 1 })
  assert.deepEqual(g.ontem, { valor: 30, quantidade: 1 })
  assert.equal(g.semana.valor, 180)
  assert.equal(g.semanaAnterior.valor, 70)
  assert.equal(g.mes.valor, 250)
  assert.equal(g.mesPassado.valor, 100)
  assert.equal(g.mesPassadoAteHoje.valor, 40)
  assert.equal(g.ano.valor, 350)
  assert.equal(g.total.valor, 550)
  assert.equal(g.chaveAno, '2026')
  assert.equal(g.porDia.length, 30)
  assert.equal(g.porDia.at(-1).dia, '2026-10-17')
  assert.deepEqual(g.porDia.at(-1), { dia: '2026-10-17', cartao: 0, pix: 50 })
  assert.equal(g.porDia.at(-2).cartao, 30)
  const f = m.fechamentoDoMes(250, '2026-10', [['2026-10', { valor: 80, quantidade: 2 }], ['2026-11', { valor: 9, quantidade: 1 }]], [['2026-10', { valor: 12, quantidade: 0.5 }]])
  assert.equal(f.total, 342)
  assert.equal(f.cartao.quantidade, 2)

  // ---------- Agora › torre de controle (agora.ts) ----------
  // Mesmo relógio: 17/10/2026 15h em Brasília. Ontem é 16/10 inteiro.
  const iso = (h) => new Date(agora.getTime() + h * 3_600_000).toISOString()
  const pessoa = (id, extra) => ({ id_usuario: id, nome: `Pessoa ${id}`, email: `${id}@x.com`, criado_em: iso(-24 * 40), ultimo_login: null, ultima_atividade: null, respondidas: 100, respondidas_7d: 10, plano_vigente: null, administrador: false, respondidas_hoje: 0, tentativas_hoje: 0, pagina: null, pagina_em: null, visto_em: null, ...extra })
  const pessoas = [
    pessoa('a', { respondidas_hoje: 5, tentativas_hoje: 7, ultima_atividade: iso(-1), pagina: '/sessao · 3 de 10', pagina_em: iso(-1), visto_em: iso(-1) }),      // estudou: 5 questões
    pessoa('b', { ultima_atividade: iso(-50), visto_em: iso(-2), pagina: '/cronograma', pagina_em: iso(-2) }),                                                    // entrou sem estudar
    pessoa('c', { criado_em: iso(-2), respondidas: 0, respondidas_7d: 0 }),                                                                                         // cadastrou hoje
    pessoa('d', { respondidas_hoje: 0, ultima_atividade: iso(-20), respondidas_7d: 30 }),                                                                           // respondeu ontem (12h em Brasília... 19h de ontem)
    pessoa('e', { pagina: '/resumos/rockwood10-17-sindrome-compartimental · 40%', pagina_em: iso(-3), visto_em: iso(-3) }),                                        // só leu um resumo
    pessoa('f', { plano_vigente: 'anual' }),                                                                                                                       // nada hoje
  ]
  const sinais = [{ id_usuario: 'f', planos_vezes: 0, planos_ultima: null, condicoes_ultima: null, flashcards_unicos: 20, flashcards_7d: 12, flashcards_ultima: iso(-4), cripta_andar: 3, locais_trabalho: null }] // f usou flashcards hoje
  const serie = [{ dia: '2026-10-16', cadastros: 3, ativos: 9, respostas: 120 }, { dia: '2026-10-17', cadastros: 1, ativos: 2, respostas: 40 }]
  const assinaturas = [
    { id_usuario: 'f', plano: 'anual', status: 'ativa', meio: 'pix', criada_em: iso(-2), inicio_periodo: iso(-2), fim_periodo: iso(24 * 365), ultima_cobranca_em: iso(-2) },  // nova hoje
    { id_usuario: 'd', plano: 'mensal', status: 'cancelada', meio: 'cartao', criada_em: iso(-24 * 20), fim_periodo: iso(24 * 10), cancelar_ao_fim: true, cancelada_em: iso(-5) },  // cancelou hoje
    { id_usuario: 'b', plano: 'semestral', status: 'pendente', meio: 'pix', criada_em: iso(-30) },                                                                             // Pix pendente (ontem)
    { id_usuario: 'a', plano: 'mensal', status: 'ativa', meio: 'cartao', criada_em: iso(-24 * 100), fim_periodo: iso(24 * 10) },
  ]
  const cobrancas = [
    { id_usuario: 'f', plano: 'anual', meio: 'pix', valor: 349, em: iso(-2), id_pagamento: '1', situacao: 'paga' },
    { id_usuario: 'a', plano: 'mensal', meio: 'cartao', valor: '39.9', em: iso(-26), id_pagamento: '2', situacao: 'paga' },   // ontem 13h
    { id_usuario: 'd', plano: 'mensal', meio: 'cartao', valor: 39.9, em: iso(-27), id_pagamento: '3', situacao: 'reembolsada' },
  ]
  const q = m.quadroDoDia({ usuarios: pessoas, sinais, serie, resumo: { usuarios: 6, novos_7d: 1, ativos_hoje: 2, ativos_7d: 5, ativos_30d: 6, respondidas_hoje: 40, respondidas_7d: 300, assinantes_vigentes: 2 }, funil: { cadastrados: 6, confirmaram: 5 }, assinaturas, cobrancas, agora: agora.getTime() })
  assert.equal(q.hoje, '2026-10-17'); assert.equal(q.ontem, '2026-10-16')
  assert.deepEqual(q.estudaram.map(f => f.pessoa.id_usuario), ['a', 'e', 'f'], 'estudaram hoje: questões, resumo e flashcards, da atividade mais recente para a mais antiga')
  assert.deepEqual(q.estudaram.map(f => [f.questoes, f.tentativas, f.flashcards, f.resumo?.capitulo ?? null, f.resumo?.extra ?? null]), [[5, 7, false, null, null], [0, 0, false, 'rockwood10-17-sindrome-compartimental', '40%'], [0, 0, true, null, null]])
  assert.deepEqual(q.entraram.map(e => e.pessoa.id_usuario), ['b'], 'entrou hoje sem estudar')
  assert.deepEqual(q.recemCadastrados.map(u => u.id_usuario), ['c'])
  assert.deepEqual(q.maisAtivosSemana.map(u => u.id_usuario), ['d', 'a', 'b', 'e', 'f'])
  assert.deepEqual(q.numeros.cadastros, { hoje: 1, ontem: 3 })
  assert.deepEqual(q.numeros.entraram, { hoje: 4, ontem: null })
  assert.deepEqual(q.numeros.estudaram, { hoje: 3, ontem: null })
  assert.deepEqual(q.numeros.pessoasQuestoes, { hoje: 2, ontem: 9 })
  assert.deepEqual(q.numeros.cincoOuMais, { hoje: 1, ontem: null })
  assert.deepEqual(q.numeros.questoes, { hoje: 40, ontem: 120 })
  assert.deepEqual(q.numeros.flashcards, { hoje: 1, ontem: null })
  assert.deepEqual(q.numeros.resumosAbertos, { hoje: 1, ontem: null })
  assert.equal(q.numeros.confirmaramEmail, 5)
  assert.deepEqual(q.numeros.pagaram, { hoje: 1, ontem: 1 })
  assert.deepEqual(q.numeros.valorPago, { hoje: 349, ontem: 39.9 })
  assert.deepEqual(q.pagaram.map(x => [x.id_usuario, x.nome, x.meio, x.valor]), [['f', 'Pessoa f', 'pix', 349]])
  assert.deepEqual(q.numeros.novasAssinaturas, { hoje: 1, ontem: 0 })
  assert.deepEqual(q.numeros.cancelamentos, { hoje: 1, ontem: 0 })
  assert.deepEqual(q.numeros.pixPendentes, { hoje: 1, ontem: null })
  assert.deepEqual(q.pixPendentes.map(x => [x.id_usuario, x.plano, x.valor]), [['b', 'semestral', 209.4]], 'Pix pendente sem valor gravado: o preço do plano')
  // Sem a lista de pessoas nem cobranças, nada é inventado: fica "ainda não medido" (null).
  const vazio = m.quadroDoDia({ usuarios: null, sinais: null, serie: null, resumo: null, funil: null, assinaturas: null, cobrancas: null, agora: agora.getTime() })
  assert.deepEqual(vazio.numeros.estudaram, { hoje: null, ontem: null })
  assert.deepEqual(vazio.numeros.pagaram, { hoje: null, ontem: null })
  assert.equal(vazio.numeros.confirmaramEmail, null)
  assert.equal(vazio.estudaram.length, 0)
  // A frase do que a pessoa está fazendo, em pedaços (área pelo prefixo da questão).
  assert.equal(m.areaDaQuestao('trauma-0412'), 'Trauma adulto')
  assert.equal(m.areaDaQuestao('ombro-cotovelo-0012'), 'Ombro e cotovelo')
  assert.deepEqual(m.pedacosAtividade({ pagina: '/sessao · 3 de 10', questao: 'trauma-0412' }), { nome: 'Respondendo questões', area: 'Trauma adulto', questao: 'trauma-0412', extra: '3 de 10' })
  assert.deepEqual(m.pedacosAtividade({ pagina: '/flashcards/cripta · andar 7', questao: null }), { nome: 'Torneio de Flashcards: batalha na Cripta', area: null, questao: null, extra: 'andar 7' })
  assert.equal(m.pedacosAtividade({ pagina: null }).nome, 'Página ainda não registrada')
  assert.equal(m.pedacosAtividade({ pagina: '/shorts/quadril-0123' }).nome, 'Shorts · Quadril')
  assert.equal(m.rotuloPagina('/shorts/pe-tornozelo-0123'), 'Shorts · Pé e tornozelo')
  assert.equal(m.rotuloPagina('/shorts/quadril'), 'Shorts · Quadril')
  assert.equal(m.rotuloPagina('/shorts'), 'Shorts')
  assert.equal(m.rotuloPagina('/shorts/inesperado'), 'Shorts')
  assert.equal(m.rotuloPagina('/classificacoes'), 'Classificações')
  assert.equal(m.rotuloPagina('/classificacoes/salter-harris'), 'Classificação: SALTER-HARRIS')
  assert.equal(ida('aba=classificacoes'), '/admin?aba=classificacoes')
  assert.deepEqual(m.BLOCOS_AGORA.map(b => b[0]).slice(0, 2), ['agora-online', 'agora-numeros'])

  // ---------- E-mails › Todas as cartas (17/10/2026) ----------
  // Todo tipo do motor está no catálogo (a carta de estudo aberta nas 9 faixas), cada modelo tem gatilho,
  // pessoa fictícia e uma amostra que o motor consegue escrever; "sortear" troca a versão; a busca acha pelo texto.
  {
    const cat = m.catalogo
    const modelos = cat.modelosDoCatalogo()
    const tipos = new Set(modelos.map(x => x.tipo))
    assert.equal(tipos.size, 32, 'agradecimento duplicado e cobrança por cronograma aposentados')
    assert.equal(tipos.has('obrigado_assinatura'), false)
    assert.equal(tipos.has('assinou_sem_cronograma'), false)
    assert.equal(modelos.filter(x => x.tipo === 'ativo').length, 9, 'as 9 faixas')
    assert.equal(modelos.length, 32 - 1 + 9)
    assert.equal(new Set(modelos.map(x => x.id)).size, modelos.length, 'id repetido')
    for (const grupo of ['situacao', 'faixa', 'convite', 'pessoal', 'automatico', 'novo', 'campanha']) assert.ok(modelos.some(x => x.grupo === grupo), grupo)
    assert.equal(modelos.filter(x => x.grupo === 'novo').length, 3)
    assert.equal(modelos.filter(x => x.grupo === 'campanha').length, 9, 'as 9 campanhas diárias (parte 31 e o lembrete do simulado, parte 32)')
    for (const x of modelos.filter(x => x.grupo === 'campanha')) assert.ok(/candidatos_|Central/.test(x.gatilho.quando) && /cadência/.test(x.gatilho.paraQuem), `${x.id}: gatilho da campanha`)
    for (const x of modelos) {
      assert.ok(x.rotulo && x.descricao && x.gatilho.quando.length >= 10 && x.gatilho.paraQuem.length >= 10 && x.pessoa, `${x.id}: faltou rótulo, descrição, gatilho ou pessoa`)
      assert.ok(x.versoes >= 5 && x.versoes <= 7, `${x.id}: ${x.versoes} versões`)
      if (x.tipo === 'boas_vindas_dia0') assert.equal(x.versoes, 6, 'o primeiro dia tem seis roteiros')
      const carta = cat.amostraDe(x, cat.sementeInicial(x))
      assert.equal(carta.tipo, x.tipo, x.id)
      if (x.faixa) assert.equal(carta.faixa, x.faixa)
      assert.ok(carta.assunto && !carta.corpo.includes('P.S.:'), x.id)
      // Sortear: outra semente dá outra versão (há sempre 5 ou mais).
      let k = 0
      const outra = cat.amostraDe(x, cat.outraSemente(x, carta.versao, () => (k += 0.137) % 1))
      assert.notEqual(outra.versao, carta.versao, `${x.id}: sortear não trocou a versão`)
      assert.ok(cat.combinaBusca(x, carta, x.rotulo.slice(0, 8)), 'busca pelo rótulo')
      assert.ok(cat.combinaBusca(x, carta, carta.assunto.split(' ').slice(-1)[0]), 'busca pelo assunto')
    }
    assert.equal(modelos.filter(x => x.transacional).map(x => x.tipo).sort().join(','), 'obrigado_tempo,pagamento_aprovado,pix_hoje')
    assert.ok(!cat.combinaBusca(modelos[0], null, 'xyzw-nada-disso'))
    assert.ok(cat.combinaBusca(modelos.find(x => x.tipo === 'sumiu'), null, 'DIAS fora'), 'busca sem acento e sem caixa')
  }

  console.log('Painel 3.0: 8 áreas e 18 itens (Central de e-mails), Crescimento numa página só, Assinantes à parte, endereços antigos, estado na URL, ganhos, a torre de controle de Agora e o catálogo Todas as cartas ok.')
} finally {
  await rm(pasta, { recursive: true, force: true })
}
