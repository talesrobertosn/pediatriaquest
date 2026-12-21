import { CartaoShortsVertical } from '../shorts/Vitrine'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { FLASHCARDS_NO_MENU, fraseGratis, recurso, rotuloProva } from '../config'
import { usarIndice } from '../dados/usarIndice'
import { arvoreAssuntos, contar, filtrar, LIMITE_TURMA_ACERTA, LIMITE_TURMA_ERRA, montarSessao } from '../dados/acervo'
import { usarPremium } from '../conta/premium'
import { ConvitePremium, SeloAssinante } from '../componentes/Premium'
import {
  FILTROS_VAZIOS,
  ROTULO_DIFICULDADE,
  ROTULO_SITUACAO,
  SITUACOES_TURMA,
  type Dificuldade,
  type Filtros,
  type Area,
  AREAS_TREINO,
  ROTULO_AREA,
  type Situacao,
} from '../dados/tipos'
import { consultaParaFiltros, filtrosParaConsulta, navegar, rotaDe } from '../util/rotas'
import { SeletorArvore } from '../componentes/SeletorArvore'
import { Carregando, Estado } from '../componentes/Estados'
import { usarSessao } from '../estado/sessao'
import { usarPaisagemTreinar } from '../estado/paisagemTreinar'
import { usarContextoLocal } from '../estado/usarContextoLocal'
import { usarEtiquetas } from '../estado/preferencias'
import { href } from '../util/rotas'
import { usarConta } from '../conta/ContextoConta'
import { Icone, type NomeIcone } from '../componentes/Icone'
import { usarCronogramaHoje } from '../componentes/CaixasAssinante'
import { confirmar, pedirTexto } from '../componentes/Confirmar'
import { usarArmazenado } from '../estado/usarArmazenado'
import { Painel } from '../componentes/Painel'
import { carregarLetrasAcervo } from '../dados/letrasAcervo'
import { BonecoTreinar, EnfeitesPalcoTreinar, NeveNaBorda } from '../natal/EnfeitesTreinar'
import { Nevasca } from '../componentes/inicio/cena/Nevasca'
import { usarPeriodo } from '../estado/aparencia'
import { modoNatalAtivo } from '../natal/modoNatal'
import '../estilos/componentes/Cristal.css'
import { VideoDoTema, videoMaisRecente, videoIndicado } from '../videoaulas/VideoDoTema'
import '../estilos/paginas/Treinar.css'

// TEOT e TARO vêm primeiro, cada um na sua pílula. "Ortopedia" (antes "TEOT/TARO", troca pedida
// pelo Tales em 21/10/2026) fica para as questões cuja prova de origem não foi confirmada.
// CET-PR: prova da Comissão de Ensino e Treinamento da Regional Paraná.
const ORDEM_PROVAS = ['TEOT', 'TARO', 'Ortopedia', 'CET-PR']
// O ENARE é uma prova só, geral, que dá acesso a R4 como coluna e mão (Tales, 02/11/2026):
// os cadernos de cada edição viram uma pílula. O ano separa as edições.
const CADERNOS_DO_ENARE = ['ENARE R4 Ortopedia', 'ENARE Cirurgia da Mão']

// Ortopedia é o padrão do site; cirurgia da mão só entra quando a pessoa escolhe.
const DESCRICAO_AREA: Record<Area, string> = {
  base: 'TEOT, TARO e afins',
  enare: 'Prova geral que dá acesso a R4 como coluna e mão',
  coluna: 'R4 de coluna e todas as questões de coluna do site',
  quadril: 'Fellowship e todas as questões de quadril do site',
  mao: 'Especialidade à parte, inclui cirurgia plástica',
}

const DIFICULDADES: Dificuldade[] = ['facil', 'medio', 'dificil']
const LIMITES = [5, 10, 20, 30, 50, 100]
const SITUACOES: Situacao[] = ['todas', 'naoRespondidas', 'erradas', 'acertadas', 'favoritas', 'revisarHoje', 'incertas', 'dominadas', 'turmaErra', 'turmaAcertaVoceErrou']
/** O que cada situação seleciona, dito por extenso: o rótulo curto sozinho gerava dúvida. */
const DESCRICAO_SITUACAO: Record<Situacao, string> = {
  todas: 'Todas as questões do recorte, respondidas ou não. Revisões, novas e já acertadas vêm intercaladas.',
  naoRespondidas: 'Só as que você ainda não respondeu.',
  erradas: 'As que você errou na última vez que respondeu.',
  acertadas: 'As que você acertou na última vez que respondeu.',
  favoritas: 'As que você marcou com a estrela durante as sessões.',
  revisarHoje: 'As que o seu ritmo de revisão separou para hoje.',
  incertas: 'As que você marcou como chute ou dúvida ao responder.',
  dominadas: 'As que você acertou em todas as revisões programadas.',
  turmaErra: `As que menos de ${LIMITE_TURMA_ERRA}% da turma acerta de primeira, começando pelas mais erradas. É onde mora a pegadinha.`,
  turmaAcertaVoceErrou: `As que ${LIMITE_TURMA_ACERTA}% ou mais da turma acerta e você errou da última vez: lacunas que custam ponto fácil na prova.`,
}
/** Padrão de quem chega sem filtro: Ortopedia, todos os temas, só as não respondidas, 20. */
const PADRAO: Filtros = { ...FILTROS_VAZIOS, situacao: 'naoRespondidas', limite: 20 }
/** Situação em minúsculas, curta, para caber no botão de responder do celular. */
const SITUACAO_CURTA: Record<Situacao, string> = {
  todas: 'todas',
  naoRespondidas: 'não respondidas',
  erradas: 'que errei',
  acertadas: 'que acertei',
  favoritas: 'favoritas',
  revisarHoje: 'revisar hoje',
  incertas: 'chute ou dúvida',
  dominadas: 'dominadas',
  turmaErra: 'a turma erra',
  turmaAcertaVoceErrou: 'turma acerta, errei',
}
const AREA_CURTA: Record<Area, string> = { base: 'Ortopedia', enare: 'ENARE', coluna: 'R4 Coluna', quadril: 'Quadril', mao: 'Mão' }

/** Filtro guardado com nome; a consulta da URL (o endereço do filtro) é a chave. */
interface FiltroSalvo { id: string; nome: string; consulta: string }
const CHAVE_SALVOS = 'treinar:filtros-salvos'
const MAXIMO_SALVOS = 12

const DURACOES: Array<[number, string]> = [
  [60, '1 hora'],
  [120, '2 horas'],
  [180, '3 horas'],
  [240, '4 horas'],
]

export function Treinar({ consulta }: { consulta: URLSearchParams }) {
  const paisagem = usarPaisagemTreinar()
  const periodo = usarPeriodo()
  const cronograma = usarCronogramaHoje()
  const { indice, carregando, erro: erroIndice } = usarIndice()
  const { iniciarComAviso } = usarSessao()
  const { sessao: conta } = usarConta()
  const [filtros, definirFiltros] = useState<Filtros>(() => consulta.size ? consultaParaFiltros(consulta) : PADRAO)
  // Chegou sem filtro: vale o padrão até a pessoa mexer (ver o efeito mais abaixo).
  const comecouNoPadrao = useRef(!consulta.size)
  // Quem está em Treinar vai abrir uma sessão: as letras das alternativas já descem (a primeira questão espera por elas).
  useEffect(() => { void carregarLetrasAcervo() }, [])
  useEffect(() => {
    const mudou = () => {
      const rota = rotaDe(window.location.hash)
      if (rota.caminho === '/treinar') {
        // Endereço sem filtro (tocar em Treinar estando no Treinar) volta ao padrão, não a "todas, sem limite".
        const proximos = rota.consulta.size ? consultaParaFiltros(rota.consulta) : PADRAO
        definirFiltros(atuais => filtrosParaConsulta(atuais) === filtrosParaConsulta(proximos) ? atuais : proximos)
      }
    }
    window.addEventListener('hashchange', mudou)
    return () => window.removeEventListener('hashchange', mudou)
  }, [])
  const [simulado, definirSimulado] = useState(false)
  const [minutos, definirMinutos] = useState(180)
  // Link antigo com tema, subtema ou prova renomeados: fica só o que existe no
  // acervo, em vez de "1 assunto" na trilha e zero questões sem explicação.
  function semInexistentes(atuais: Filtros): Filtros {
    if (!indice) return atuais
    const temas = new Set(indice.temas.map((t) => t.slug)), subtemas = new Set(indice.subtemas), provas = new Set(indice.provas)
    const limpos = { ...atuais, temas: atuais.temas.filter((t) => temas.has(t)), subtemas: atuais.subtemas.filter((s) => subtemas.has(s)), provas: atuais.provas.filter((p) => provas.has(p)) }
    return limpos.temas.length === atuais.temas.length && limpos.subtemas.length === atuais.subtemas.length && limpos.provas.length === atuais.provas.length ? atuais : limpos
  }
  useEffect(() => {
    if (!indice) return
    definirFiltros(semInexistentes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indice])

  // A URL acompanha os filtros: o endereço da barra é o filtro compartilhável.
  useEffect(() => {
    const destino = '/treinar' + filtrosParaConsulta(filtros)
    if (window.location.hash !== '#' + destino) {
      navegar(destino, true)
    }
  }, [filtros])

  // Digitar na busca não recalcula tudo a cada tecla: o texto vai para o filtro
  // depois de 250 ms sem digitar, e as contagens pesadas usam a versão adiada
  // dos filtros (o React atualiza a tela antes e conta em seguida).
  const [buscaDigitada, definirBuscaDigitada] = useState(filtros.busca)
  useEffect(() => { definirBuscaDigitada(filtros.busca) }, [filtros.busca])
  useEffect(() => {
    if (buscaDigitada === filtros.busca) return
    const t = window.setTimeout(() => definirFiltros((atuais) => ({ ...atuais, busca: buscaDigitada })), 250)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscaDigitada])
  const filtrosAdiados = useDeferredValue(filtros)
  const { contexto, carregandoBusca: carregandoTextos, turmaFalhou } = usarContextoLocal(filtros.busca, true)
  // Busca ainda não aplicada (dentro dos 250 ms) conta como carregando: "Começar" espera.
  const carregandoBusca = carregandoTextos || buscaDigitada !== filtros.busca
  const { premium, carregado: premiumCarregado, logado } = usarPremium()
  const semTurma = (!logado || premiumCarregado) && !premium
  const [conviteTurma, definirConviteTurma] = useState(false)
  // Link compartilhado com filtro da turma, aberto por quem não assina.
  useEffect(() => {
    if (semTurma && SITUACOES_TURMA.includes(filtros.situacao)) { definirConviteTurma(true); definirFiltros((f) => ({ ...f, situacao: 'todas' })) }
  }, [semTurma, filtros.situacao])
  const { mostrarEtiquetas, definirEtiquetas } = usarEtiquetas()
  const contagens = useMemo(
    () => (indice ? contar(indice, filtrosAdiados, contexto) : null),
    [indice, filtrosAdiados, contexto],
  )
  // Quantas questões o recorte tem com e sem os Ped Questões Simulados (para a escolha da origem).
  const origemContagem = useMemo(() => (indice ? contar(indice, { ...filtrosAdiados, soSimulados: false, semSimulados: false }, contexto) : null), [indice, filtrosAdiados, contexto])
  const arvore = useMemo(() => (indice ? arvoreAssuntos(indice) : []), [indice])
  const [salvos, definirSalvos] = usarArmazenado<FiltroSalvo[]>(CHAVE_SALVOS, [])

  /** O padrão possível agora: quem já respondeu tudo cai em "Todas", não em zero questões. */
  function filtrosPadrao(): Filtros {
    if (!indice) return PADRAO
    return (contar(indice, FILTROS_VAZIOS, contexto).porSituacao.naoRespondidas ?? 0) > 0 ? PADRAO : { ...PADRAO, situacao: 'todas' }
  }
  useEffect(() => {
    if (!indice || !comecouNoPadrao.current) return
    comecouNoPadrao.current = false
    definirFiltros((atuais) => filtrosParaConsulta(atuais) === filtrosParaConsulta(PADRAO) ? filtrosPadrao() : atuais)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indice])
  const gruposProva = useMemo(() => {
    const provasNoAcervo = indice?.provas ?? []
    const grupos: Array<{ rotulo: string; provas: string[] }> = []
    for (const prova of ORDEM_PROVAS) if (provasNoAcervo.includes(prova)) grupos.push({ rotulo: prova, provas: [prova] })
    for (const prova of provasNoAcervo) {
      if (ORDEM_PROVAS.includes(prova)) continue
      if (CADERNOS_DO_ENARE.includes(prova)) {
        const enare = grupos.find((g) => g.rotulo === 'ENARE')
        if (enare) enare.provas.push(prova)
        else grupos.push({ rotulo: 'ENARE', provas: [prova] })
        continue
      }
      grupos.push({ rotulo: prova, provas: [prova] })
    }
    return grupos
  }, [indice])

  const gerais = useMemo(() => (indice ? contar(indice, { ...FILTROS_VAZIOS, areas: filtros.areas }, contexto) : null), [indice, contexto, filtros.areas])
  // Quantas questões cada categoria traz sozinha, com os demais filtros como estão
  // (sem as provas, que a troca de categoria limpa).
  const porArea = useMemo(() => {
    if (!indice) return null
    const presentes = AREAS_TREINO.filter((a) => a === 'base' || indice.questoes.some((q) => q.ar === a))
    if (presentes.length < 2) return null
    return presentes.map((area) => ({ area, n: contar(indice, { ...filtros, areas: [area], provas: [] }, contexto).total }))
  }, [indice, filtros, contexto])

  const provasDoFoco = useMemo(() => {
    if (!indice || !porArea) return null
    return new Set(filtrar(indice, { ...FILTROS_VAZIOS, areas: filtros.areas, incluirAnuladas: true }).map((q) => q.p).filter((p): p is number => p !== null).map((p) => indice.provas[p]))
  }, [indice, porArea, filtros.areas])
  // O mesmo para os anos: uma pílula de ano sem nenhuma questão da prova escolhida só levaria a zero.
  const anosDoFoco = useMemo(() => {
    if (!indice || !porArea) return null
    return new Set(filtrar(indice, { ...FILTROS_VAZIOS, areas: filtros.areas, incluirAnuladas: true }).map((q) => q.a))
  }, [indice, porArea, filtros.areas])

  /** Uma prova por vez, ou todas: os Ped Questões Simulados da prova escolhida já vêm misturados. */
  function escolherArea(area: Area | 'todas') {
    const presentes = porArea?.map((p) => p.area) ?? AREAS_TREINO
    atualizar({ areas: area === 'todas' ? [...presentes] : [area], provas: [] })
  }
  /** De onde vêm as questões: tudo misturado (padrão), só das provas oficiais ou só os simulados. */
  function escolherOrigem(origem: 'tudo' | 'oficiais' | 'simulados') {
    atualizar({ soSimulados: origem === 'simulados', semSimulados: origem === 'oficiais' })
  }

  // Filtro que não tem nenhuma opção não vira campo vazio na tela.
  const temProva = gruposProva.length > 0
  // O convite dos simulados olha o acervo todo: hoje eles moram na categoria
  // Fellowship Quadril, e quem treina só ortopedia também precisa encontrá-los.
  const areasComSimulados = useMemo(() => (indice ? AREAS_TREINO.filter((a) => indice.questoes.some((q) => q.sim === 1 && (q.ar ?? 'base') === a)) : []), [indice])
  const simuladosAcervo = useMemo(() => (indice ? contar(indice, { ...FILTROS_VAZIOS, areas: AREAS_TREINO }, contexto).simulados : 0), [indice, contexto])
  const areasSimulado = useMemo(() => AREAS_TREINO.filter((a) => filtros.areas.includes(a) || areasComSimulados.includes(a)), [filtros.areas, areasComSimulados])
  const temAno = (indice?.anos.length ?? 0) > 0
  const temComentario = useMemo(
    () => (indice?.questoes ?? []).some((q) => q.c === 1),
    [indice],
  )
  const temImagem = useMemo(() => (indice?.questoes ?? []).some((q) => q.img === 1), [indice])
  const temAnulada = useMemo(() => (indice?.questoes ?? []).some((q) => q.an === 1), [indice])

  const total = contagens?.total ?? 0
  const quantidadeSessao = filtros.limite ? Math.min(filtros.limite, total) : total
  const estimativaMinutos = Math.max(1, Math.round(quantidadeSessao * (simulado ? 1.5 : 0.8)))
  const desempenhoAnterior = useMemo(() => {
    const registros = Object.values(contexto.respondidas)
    const tentativas = registros.reduce((total, registro) => total + (registro.tentativas ?? 1), 0)
    const acertos = registros.reduce((total, registro) => total + (registro.acertos ?? Number(registro.c === true)), 0)
    return tentativas ? Math.round((acertos / tentativas) * 100) : null
  }, [contexto.respondidas])

  const primeiroNome = String(conta?.user.user_metadata?.nome ?? '').trim().split(/\s+/)[0] ?? ''
  // Os quatro atalhos de 10, com a contagem da prova escolhida e o que cada um pega.
  const rapidas: { titulo: string; icone: NomeIcone; quantidade: number; dica: string; preset: Partial<Filtros> }[] = [
    { titulo: 'Revisar hoje', icone: 'calendario', quantidade: gerais?.porSituacao.revisarHoje ?? 0, dica: 'na hora certa', preset: { situacao: 'revisarHoje' } },
    { titulo: 'Novas', icone: 'alvo', quantidade: gerais?.porSituacao.naoRespondidas ?? 0, dica: 'nunca vistas', preset: { situacao: 'naoRespondidas' } },
    { titulo: 'Que errei', icone: 'reiniciar', quantidade: gerais?.porSituacao.erradas ?? 0, dica: 'erradas antes', preset: { situacao: 'erradas' } },
    { titulo: 'Favoritas', icone: 'estrela', quantidade: gerais?.porSituacao.favoritas ?? 0, dica: 'com estrela', preset: { situacao: 'favoritas' } },
  ]
  // "Mais filtros" começa fechado, mas abre sozinho quando chega um filtro avançado (link, filtro salvo, desfazer).
  const avancados = contarAvancados(filtros, mostrarEtiquetas)
  const [painel, abrirPainel] = useState('prova')
  const [filtrosProvaAbertos, definirFiltrosProvaAbertos] = useState(() => avancados > 0)
  const avancadosAntes = useRef(avancados)
  useEffect(() => {
    if (avancados > avancadosAntes.current && avancadosAntes.current === 0) definirFiltrosProvaAbertos(true)
    avancadosAntes.current = avancados
  }, [avancados])

  // Quantidade digitada: só limita ao total ao sair do campo (digitar "75" passava por "7").
  const [rascunhoQtd, definirRascunhoQtd] = useState<string | null>(null)

  /** Sessão de 10 num clique, sem passar pelos filtros. */
  async function sessaoRapida(preset: Partial<Filtros> = {}) {
    if (!indice) return
    const rapido: Filtros = { ...FILTROS_VAZIOS, areas: filtros.areas, embaralhar: true, limite: 10, ...preset }
    if (!(await iniciarComAviso(rapido, montarSessao(indice, rapido, Date.now(), contexto)))) return
    navegar('/sessao')
  }

  function atualizar(parcial: Partial<Filtros>) {
    definirFiltros((atuais) => ({ ...atuais, ...parcial }))
  }

  /** Recorte dos Ped Questões Simulados já no modo prova, levando ao formato. */
  function montarSimulado() {
    atualizar(areasSimulado.length === filtros.areas.length ? { soSimulados: true, semSimulados: false } : { soSimulados: true, semSimulados: false, areas: areasSimulado, provas: [] })
    definirSimulado(true)
    document.getElementById('tn-resumo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function comecar() {
    if (!indice || total === 0 || carregandoBusca) return
    const ids = montarSessao(indice, filtros, Date.now(), contexto)
    if (!(await iniciarComAviso(filtros, ids, simulado ? { simulado: true, limiteSegundos: minutos * 60 } : {}))) return
    navegar('/sessao')
  }

  function nomeTema(slug: string) { return indice?.temas.find((t) => t.slug === slug)?.nome ?? slug }
  /** "Joelho", "3 assuntos" ou a categoria inteira ("Ortopedia"). */
  function rotuloOQue(f: Filtros) {
    const n = f.temas.length + f.subtemas.length
    if (f.temas.length === 1 && !f.subtemas.length) return nomeTema(f.temas[0])
    if (!f.temas.length && f.subtemas.length === 1) return f.subtemas[0]
    if (n > 1) return `${n} assuntos`
    if (f.soSimulados) return 'Simulados'
    return f.areas.length > 2 ? `${f.areas.length} categorias` : f.areas.map((a) => AREA_CURTA[a]).join(' + ')
  }
  function rotuloFiltro(f: Filtros) {
    return [rotuloOQue(f), SITUACAO_CURTA[f.situacao], f.limite ?? 'todas'].join(' · ')
  }

  // Filtros salvos: a consulta da URL guarda tudo (assunto, situação, prova, quantidade…).
  const consultaAtual = filtrosParaConsulta(filtros)
  const salvoAtual = salvos.find((s) => s.consulta === consultaAtual)
  async function salvarFiltro() {
    if (salvoAtual || salvos.length >= MAXIMO_SALVOS) return
    const consultaGravada = consultaAtual
    const nome = (await pedirTexto({
      titulo: 'Salvar este filtro',
      texto: 'Dê um nome curto. Ele fica no topo do Treinar e refaz este filtro com um toque.',
      rotulo: 'Nome do filtro',
      valorInicial: rotuloFiltro(filtros).replace(/ · /g, ' '),
      sim: 'Salvar',
      obrigatorio: true,
      maximo: 40,
    }))?.trim()
    if (!nome) return
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    definirSalvos((atuais) => [...atuais.filter((s) => s.consulta !== consultaGravada), { id, nome, consulta: consultaGravada }])
  }
  function aplicarSalvo(salvo: FiltroSalvo) {
    comecouNoPadrao.current = false
    definirFiltros(semInexistentes(consultaParaFiltros(new URLSearchParams(salvo.consulta.replace(/^\?/, '')))))
  }
  async function renomearSalvo(salvo: FiltroSalvo) {
    const nome = (await pedirTexto({ titulo: 'Renomear filtro', rotulo: 'Nome do filtro', valorInicial: salvo.nome, sim: 'Renomear', obrigatorio: true, maximo: 40 }))?.trim()
    if (nome) definirSalvos((atuais) => atuais.map((s) => (s.id === salvo.id ? { ...s, nome } : s)))
  }
  async function apagarSalvo(salvo: FiltroSalvo) {
    if (!(await confirmar({ titulo: `Apagar o filtro "${salvo.nome}"?`, texto: 'Some só o atalho. Suas respostas e o filtro que está na tela continuam iguais.', sim: 'Apagar' }))) return
    definirSalvos((atuais) => atuais.filter((s) => s.id !== salvo.id))
  }

  /** "Salvar este filtro": no topo (quando já há salvos), nos 3 toques e na barra do computador. */
  function botaoSalvar(classe: string) {
    return (
      <button type="button" className={'botao botao--fantasma ' + classe} onClick={salvarFiltro} disabled={!!salvoAtual || salvos.length >= MAXIMO_SALVOS || !indice} title={salvoAtual ? `Salvo como "${salvoAtual.nome}"` : 'Guardar este filtro com um nome'}>
        <Icone nome={salvoAtual ? 'certo' : 'estrela'} tamanho={16} /> {salvoAtual ? 'Filtro salvo' : 'Salvar filtro'}
      </button>
    )
  }

  // Limpar volta ao padrão e oferece desfazer por alguns segundos (sem confirmação: é fácil de reverter).
  const [desfazer, definirDesfazer] = useState<Filtros | null>(null)
  useEffect(() => {
    if (!desfazer) return
    const t = window.setTimeout(() => definirDesfazer(null), 8000)
    return () => window.clearTimeout(t)
  }, [desfazer])
  function limpar() {
    const padrao = filtrosPadrao()
    if (filtrosParaConsulta(padrao) !== filtrosParaConsulta(filtros)) definirDesfazer(filtros)
    definirFiltros(padrao)
  }

  // a gaveta do celular com quantas questões e o modo
  const [gaveta, definirGaveta] = useState(false)
  if (carregando) return <Carregando linhas={6} rotulo="Carregando os filtros" />

  if (erroIndice || !indice) {
    return (
      <Estado
        coruja="pensando"
        titulo="Não deu para carregar as questões agora."
        acoes={<button type="button" className="botao" onClick={() => window.location.reload()}><Icone nome="reiniciar" tamanho={16} /> Tentar de novo</button>}
      >
        <p>Pode ter sido a conexão. Suas respostas continuam guardadas; é só tentar de novo em instantes.</p>
      </Estado>
    )
  }

  if (indice.total === 0) {
    return (
      <Estado
        titulo="Ainda não há questões para filtrar."
        acoes={
          <a className="botao" href={href('/')}>
            Voltar ao início
          </a>
        }
      >
        <p>O primeiro tema entra no ar assim que a conferência da importação terminar.</p>
      </Estado>
    )
  }

  const selecionados = filtros.temas.length + filtros.subtemas.length
  const nomesProva = gruposProva.filter((g) => g.provas.some((p) => filtros.provas.includes(p))).map((g) => rotuloProva(g.rotulo))
  const anosOrdenados = [...filtros.anos].sort((a, b) => b - a)
  // O rótulo de "Mais filtros" resume o que está valendo lá dentro, para não precisar abrir para conferir.
  const resumoMais = [
    nomesProva.length ? nomesProva.join(', ') : 'Todas as provas de origem',
    anosOrdenados.length ? anosOrdenados.join(', ') : 'todos os anos',
    filtros.dificuldades.length ? filtros.dificuldades.map((d) => ROTULO_DIFICULDADE[d].toLowerCase()).join(', ') : '',
    filtros.comImagem ? 'com imagem' : '',
    filtros.comComentario ? 'com comentário' : '',
    filtros.incluirAnuladas ? 'com anuladas' : '',
    filtros.embaralhar ? '' : 'na ordem da prova',
    mostrarEtiquetas ? '' : 'etiquetas escondidas',
  ].filter(Boolean).join(' · ')
  // Sempre as mesmas pílulas, no mesmo lugar: esconder as vazias fazia as outras mudarem de
  // posição a cada filtro. A vazia fica visível e desabilitada (com 0).
  const situacoesVisiveis = SITUACOES.filter((s) => !SITUACOES_TURMA.includes(s))

  // O botão de começar diz o que vai começar: "Responder 20 · Joelho · não respondidas".
  const escolha = `${rotuloOQue(filtros)} · ${SITUACAO_CURTA[filtros.situacao]}`
  const verbo = simulado ? 'Iniciar prova' : 'Responder'
  const rotuloComecar = total === 0 ? 'Ajuste os filtros' : `${verbo} ${quantidadeSessao} · ${escolha}`
  const conteudoComecar = total === 0 ? 'Ajuste os filtros' : (
    <>
      <span className="tr-comecar__verbo">{verbo} <span className="botao__contador">{quantidadeSessao}</span></span>
      <span className="tr-comecar__ponto" aria-hidden="true">·</span>
      <span className="tr-comecar__escolha">{escolha}</span>
    </>
  )

  // Filtros fora do caminho principal que estão valendo, cada um com o seu "tirar" (os assuntos já têm as
  // etiquetas próprias no seletor; prova, origem e situação aparecem nas linhas do resumo).
  const tambemValem: { rotulo: string; tirar: Partial<Filtros> | null }[] = [
    ...gruposProva.filter((g) => g.provas.some((p) => filtros.provas.includes(p))).map((g) => ({ rotulo: g.rotulo, tirar: { provas: filtros.provas.filter((p) => !g.provas.includes(p)) } })),
    ...anosOrdenados.map((ano) => ({ rotulo: String(ano), tirar: { anos: filtros.anos.filter((x) => x !== ano) } })),
    ...filtros.dificuldades.map((d) => ({ rotulo: ROTULO_DIFICULDADE[d], tirar: { dificuldades: filtros.dificuldades.filter((x) => x !== d) } })),
    ...(filtros.busca.trim() ? [{ rotulo: `texto "${filtros.busca.trim()}"`, tirar: { busca: '' } }] : []),
    ...(filtros.comImagem ? [{ rotulo: 'só com imagem', tirar: { comImagem: false } }] : []),
    ...(filtros.comComentario ? [{ rotulo: 'só com comentário', tirar: { comComentario: false } }] : []),
    ...(filtros.incluirAnuladas ? [{ rotulo: 'com anuladas', tirar: { incluirAnuladas: false } }] : []),
    ...(filtros.embaralhar ? [] : [{ rotulo: 'na ordem da prova', tirar: { embaralhar: true } }]),
  ]
  const listaValem = (
    tambemValem.length > 0 && (
      <ul className="tn-valem" aria-label="Outros filtros que valem">
        {tambemValem.map((t) => (
          <li key={t.rotulo}>
            <button type="button" className="tn-valem__tirar" onClick={() => t.tirar && atualizar(t.tirar)} aria-label={`Tirar o filtro ${t.rotulo}`}>
              {t.rotulo} <Icone nome="fechar" tamanho={12} />
            </button>
          </li>
        ))}
      </ul>
    )
  )
  // Vídeos (Tales, 30/11/2026): o vídeo do assunto escolhido; sem assunto com vídeo, o vídeo mais recente.
  const indicacaoVideo = videoIndicado(undefined, filtros.subtemas)
  const recenteVideo = indicacaoVideo ? null : videoMaisRecente()
  const videoTreino = indicacaoVideo ? <VideoDoTema indicacao={indicacaoVideo} rotulo="Vídeo deste assunto" apoio="Assista para revisar o tema e volte para as questões." />
    : recenteVideo ? <VideoDoTema indicacao={{ video: recenteVideo }} rotulo="Vídeo novo" apoio="Um tema que cai muito, explicado com as questões da prova." /> : null
  const comecarBotao = (classe: string) => (
    <button type="button" className={'botao botao--grande tr-comecar cristal ' + classe} disabled={total === 0 || carregandoBusca} onClick={comecar} title={rotuloComecar} aria-label={rotuloComecar}>
      {conteudoComecar}
    </button>
  )
  // Quantas questões e como responder: no resumo (computador) e na gaveta que sobe da barra (celular).
  const escolhas = (sufixo: string) => (
    <>
    <div className="tn-resumo__grupo">
      <span className="tn-resumo__rotulo" id={`tn-quantas${sufixo}`}>Quantas questões</span>
      <div className="tn-quantas" role="group" aria-labelledby={`tn-quantas${sufixo}`} id={`filtro-limite${sufixo}`}>
        {LIMITES.map((n) => (
          <button key={n} type="button" className="tn-escolha" aria-pressed={filtros.limite === n} disabled={total < n && filtros.limite !== n} onClick={() => atualizar({ limite: n })}>{n}</button>
        ))}
        <button type="button" className="tn-escolha" aria-pressed={filtros.limite === null} onClick={() => atualizar({ limite: null })}>Todas</button>
        <label className="tn-outra">
          <span className="so-leitor">Quantidade personalizada</span>
          <input className="entrada" type="number" inputMode="numeric" min="1" step="1" max={Math.max(total, 1)} value={rascunhoQtd ?? (filtros.limite !== null && !LIMITES.includes(filtros.limite) ? filtros.limite : '')} placeholder="Outra" onChange={(e) => definirRascunhoQtd(e.target.value)} onBlur={() => { if (rascunhoQtd === null) return; const n = Math.floor(Number(rascunhoQtd)); atualizar({ limite: rascunhoQtd && n > 0 ? Math.max(1, Math.min(total || 1, n)) : null }); definirRascunhoQtd(null) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </label>
      </div>
    </div>

    <div className="tn-resumo__grupo">
      <span className="tn-resumo__rotulo" id={`tn-modo${sufixo}`}>Como responder</span>
      <div className="tn-modos" role="radiogroup" aria-labelledby={`tn-modo${sufixo}`}>
        <button type="button" role="radio" aria-checked={!simulado} className="tn-modo" onClick={() => definirSimulado(false)}>
          <Icone nome="livro" tamanho={18} />
          <span><strong>Estudo</strong><small>Comentário a cada resposta</small></span>
        </button>
        <button type="button" role="radio" aria-checked={simulado} className="tn-modo" onClick={() => definirSimulado(true)}>
          <Icone nome="relogio" tamanho={18} />
          <span><strong>Prova</strong><small>Cronômetro e gabarito no fim</small></span>
        </button>
      </div>
      {simulado && (
        <div className="tn-quantas" id={`filtro-duracao${sufixo}`} role="group" aria-label="Tempo de prova">
          {DURACOES.map(([valor, rotulo]) => (
            <button key={valor} type="button" className="tn-escolha" aria-pressed={minutos === valor} onClick={() => definirMinutos(valor)}>{rotulo}</button>
          ))}
        </div>
      )}
    </div>
    </>
  )
  const totalSituacao = contagens?.porSituacao[filtros.situacao] ?? 0
  const areasPresentes = porArea?.map((p) => p.area) ?? []
  const todasMarcadas = areasPresentes.length > 1 && areasPresentes.every((a) => filtros.areas.includes(a))
  const origem: 'tudo' | 'oficiais' | 'simulados' = filtros.soSimulados ? 'simulados' : filtros.semSimulados ? 'oficiais' : 'tudo'
  const nOrigem = { tudo: origemContagem?.total ?? 0, simulados: origemContagem?.simulados ?? 0, oficiais: (origemContagem?.total ?? 0) - (origemContagem?.simulados ?? 0) }
  const nomeArea = todasMarcadas ? 'Todas as provas' : filtros.areas.length === 1 ? ROTULO_AREA[filtros.areas[0]] : `${filtros.areas.length} provas`
  const nomeAreaCurto = todasMarcadas ? 'todas as provas' : filtros.areas.map((a) => AREA_CURTA[a]).join(' + ')
  const rotuloOrigem = origem === 'tudo' ? 'Provas + Simulados' : origem === 'oficiais' ? 'Só provas oficiais' : 'Só Simulados'

  // Zero questões: as menores mudanças que trazem questões de volta, com quantas cada uma traz (nunca uma promessa vazia).
  const recuperar: { rotulo: string; parcial: Partial<Filtros> }[] = []
  if (total === 0) {
    const candidatos: { rotulo: string; parcial: Partial<Filtros> }[] = [
      ...(filtros.busca.trim() ? [{ rotulo: 'Limpar a busca no texto', parcial: { busca: '' } }] : []),
      ...(filtros.situacao !== 'todas' ? [{ rotulo: `Trocar "${ROTULO_SITUACAO[filtros.situacao]}" por Todas`, parcial: { situacao: 'todas' as Situacao } }] : []),
      ...(selecionados ? [{ rotulo: 'Tirar os assuntos marcados', parcial: { temas: [], subtemas: [] } }] : []),
      ...(filtros.provas.length + filtros.anos.length + filtros.dificuldades.length ? [{ rotulo: 'Tirar prova de origem, ano e dificuldade', parcial: { provas: [], anos: [], dificuldades: [] } }] : []),
      ...(filtros.comImagem || filtros.comComentario ? [{ rotulo: 'Tirar "só com imagem/comentário"', parcial: { comImagem: false, comComentario: false } }] : []),
      ...(origem !== 'tudo' ? [{ rotulo: 'Voltar a origem para Provas + Simulados', parcial: { soSimulados: false, semSimulados: false } }] : []),
    ]
    for (const c of candidatos) {
      const n = contar(indice, { ...filtros, ...c.parcial }, contexto).total
      if (n > 0) recuperar.push({ rotulo: `${c.rotulo} (${n.toLocaleString('pt-BR')})`, parcial: c.parcial })
      if (recuperar.length === 2) break
    }
  }

  // As linhas do resumo: o mesmo texto no computador e na gaveta do celular.
  const linhasResumo = (
    <dl className="tn-resumo__dados">
      <div><dt>Prova</dt><dd>{nomeArea}</dd></div>
      <div><dt>Origem</dt><dd>{rotuloOrigem}</dd></div>
      <div><dt>Assunto</dt><dd>{selecionados ? rotuloOQue(filtros) : 'Todos'}</dd></div>
      <div><dt>Situação</dt><dd>{ROTULO_SITUACAO[filtros.situacao]}</dd></div>
      {total > 0 && <div><dt>Duração</dt><dd>{simulado ? DURACOES.find(([v]) => v === minutos)?.[1] ?? `${minutos} min` : `cerca de ${estimativaMinutos} min`}</dd></div>}
      {desempenhoAnterior !== null && <div><dt>Seu acerto</dt><dd className="tn-num">{desempenhoAnterior}%</dd></div>}
    </dl>
  )
  const acoesResumo = (
    <>
      <div className="tn-resumo__acoes">
        {botaoSalvar('tn-resumo__acao')}
        <button type="button" className="botao botao--fantasma tn-resumo__acao" title="Voltar ao padrão: Ortopedia, não respondidas, 20" onClick={limpar}>
          <Icone nome="reiniciar" tamanho={16} /> Limpar tudo
        </button>
      </div>
      {desfazer && (
        <p className="tn-desfazer" role="status">Filtros de volta ao padrão. <button type="button" onClick={() => { definirFiltros(desfazer); definirDesfazer(null) }}>Desfazer</button></p>
      )}
    </>
  )

  const natal = modoNatalAtivo()
  // A cena do topo: no Natal, o acampamento de Natal da hora; fora dele, a paisagem do momento (estado/paisagemTreinar).
  const atual = !porArea && painel === 'prova' ? 'assunto' : painel
  const abas = [
    { id: 'prova', rotulo: 'Prova', alvo: 'etapa-1' },
    { id: 'assunto', rotulo: 'Assunto', alvo: 'etapa-assunto', total: selecionados },
    { id: 'situacao', rotulo: 'Situação', alvo: 'etapa-2' },
    { id: 'mais', rotulo: 'Filtros', alvo: 'etapa-3', total: avancados },
  ].filter(({ id }) => porArea || id !== 'prova')
  function trocar(id: string) {
    abrirPainel(id)
    if (id === 'mais') definirFiltrosProvaAbertos(true)
  }
  const cenaTopo = natal ? `cena-natal-${periodo}` : paisagem.replace(/-960\.webp$/, '')

  return (
    <div className="tn treinar-pagina">
      <div className="tn-topo">
        <section className={`tn-palco${natal ? ' tn-palco--natal' : ''}`} aria-labelledby="tn-titulo">
          <div className="tn-palco__arte">
            <img className="tn-palco__cena" src={recurso(`pixel/inicio/${cenaTopo}-960.webp`)} srcSet={`${recurso(`pixel/inicio/${cenaTopo}-960.webp`)} 960w, ${recurso(`pixel/inicio/${cenaTopo}.webp`)} 1440w`}
              sizes="(max-width: 52rem) 100vw, 60rem" width={1440} height={600} alt="" aria-hidden="true" decoding="async" draggable={false} />
            {natal && <Nevasca intensidade={0.55} />}
            <EnfeitesPalcoTreinar periodo={periodo} />
          </div>
          <div className="tn-palco__texto">
            <p className="tn-cabeca__trilha"><span>Estudar</span><span aria-hidden="true">/</span><span>Treinar</span></p>
            <h1 id="tn-titulo">Montar sessão</h1>
            <p className="tn-cabeca__frase">{fraseTreinar(primeiroNome, Object.keys(contexto.respondidas).length, desempenhoAnterior, gerais?.porSituacao.revisarHoje ?? 0)}</p>
            <div className="tn-palco__acao">
              <button type="button" className="botao cristal tn-rapido__botao" onClick={() => sessaoRapida()} aria-describedby="tn-rapido-nota">
                <Icone nome="raio" tamanho={20} />
                <span><strong>Sessão rápida de 10</strong><small>{nomeAreaCurto}, revisões e novas intercaladas</small></span>
              </button>
              <p className="tn-palco__links">
                <a href={href('/cronograma')}>
                  <Icone nome="rota" tamanho={15} />
                  {cronograma.calculo?.hoje ? <>Hoje no cronograma: {cronograma.calculo.hoje.nome} · {cronograma.calculo.feitasHoje} de {cronograma.calculo.metaDiaria}</> : 'Cronograma'}
                </a>
                {FLASHCARDS_NO_MENU && <a href={href('/flashcards/biblioteca')}><Icone nome="livro" tamanho={15} /> Estudar flashcards</a>}
              </p>
            </div>
          </div>
        </section>
      </div>

      {salvos.length > 0 && (
        <section className="tn-salvos" aria-labelledby="tn-salvos-titulo">
          <h2 id="tn-salvos-titulo" className="tn-rotulo"><Icone nome="filtro" tamanho={15} /> Seus filtros salvos</h2>
          <ul className="tn-salvos__lista">
            {salvos.map((salvo) => (
              <li key={salvo.id} className="tn-salvo">
                <button type="button" className="tn-salvo__usar" aria-pressed={salvo.consulta === consultaAtual} onClick={() => aplicarSalvo(salvo)}>
                  <strong>{salvo.nome}</strong>
                  <small>{rotuloFiltro(consultaParaFiltros(new URLSearchParams(salvo.consulta.replace(/^\?/, ''))))}</small>
                </button>
                <button type="button" className="tn-salvo__acao" aria-label={`Renomear o filtro ${salvo.nome}`} title="Renomear" onClick={() => renomearSalvo(salvo)}><Icone nome="lapis" tamanho={15} /></button>
                <button type="button" className="tn-salvo__acao" aria-label={`Apagar o filtro ${salvo.nome}`} title="Apagar" onClick={() => apagarSalvo(salvo)}><Icone nome="lixeira" tamanho={15} /></button>
              </li>
            ))}
          </ul>
          {salvos.length >= MAXIMO_SALVOS && !salvoAtual && <p className="tn-nota">Chegou a {MAXIMO_SALVOS} filtros salvos: apague um para salvar outro.</p>}
          {!conta && <p className="tn-nota">Sem conta, os filtros salvos valem só enquanto esta aba estiver aberta.</p>}
        </section>
      )}

      {!conta && <p className="aviso-ia tn-visitante">Crie sua conta gratuita para guardar respostas, favoritos e revisões entre acessos e dispositivos. {fraseGratis('treinar')} <a href={href('/conta')}>Criar minha conta</a></p>}

      <div className="tn-grade">
        <div className="tn-montagem" data-painel={atual} aria-labelledby="tn-montagem-titulo" role="region">
          <header className="tn-montagem__cabeca">
            <h2 className="so-leitor" id="tn-montagem-titulo">Personalizar sessão</h2>
            <div className="tn-abas" role="group" aria-label="Configurar sessão">
              {abas.map(({ id, rotulo, alvo, total: n }, i) => (
                <button key={id} type="button" aria-controls={alvo} aria-pressed={id === atual} onClick={() => trocar(id)}>
                  <b aria-hidden="true">{i + 1}</b>
                  <span>{rotulo}{n ? ' (' + n + ')' : ''}</span>
                </button>
              ))}
            </div>
          </header>


          {porArea && (
            <section className="tn-bloco" id="etapa-1" aria-labelledby="tn-prova-titulo">
              <header className="tn-bloco__cabeca">
                <span className="tn-passo" aria-hidden="true">1</span>
                <div>
                  <h3 id="tn-prova-titulo">Para qual prova você estuda?</h3>
                  <p>Ao trocar de prova, os filtros de origem incompatíveis são removidos.</p>
                </div>
              </header>
              <div className="tn-provas" role="radiogroup" aria-labelledby="tn-prova-titulo">
                {porArea.map(({ area, n }) => (
                  <button key={area} type="button" role="radio" className="tn-prova" aria-checked={!todasMarcadas && filtros.areas.length === 1 && filtros.areas[0] === area} onClick={() => escolherArea(area)}>
                    <strong>{ROTULO_AREA[area]}</strong>
                    <small>{DESCRICAO_AREA[area]}</small>
                    <span className="tn-prova__n tn-num">{n.toLocaleString('pt-BR')} questões</span>
                    <Icone nome="certo" tamanho={16} />
                  </button>
                ))}
                {porArea.length > 1 && (
                  <button type="button" role="radio" className="tn-prova" aria-checked={todasMarcadas} onClick={() => escolherArea('todas')}>
                    <strong>Todas as provas</strong>
                    <small>Ortopedia, R4, quadril e cirurgia da mão juntos</small>
                    <span className="tn-prova__n tn-num">{porArea.reduce((s, p) => s + p.n, 0).toLocaleString('pt-BR')} questões</span>
                    <Icone nome="certo" tamanho={16} />
                  </button>
                )}
              </div>
              {(origemContagem?.simulados ?? 0) > 0 && (
                <div className="tn-origem">
                  <span className="tn-origem__rotulo" id="tn-origem-titulo">Origem das questões</span>
                  <div className="tn-segmentos" role="radiogroup" aria-labelledby="tn-origem-titulo">
                    {([
                      ['tudo', 'Provas + Simulados'],
                      ['oficiais', 'Só provas oficiais'],
                      ['simulados', 'Só Ped Questões Simulados'],
                    ] as const).map(([valor, rotulo]) => (
                      <button key={valor} type="button" role="radio" className="tn-segmento" aria-checked={origem === valor} disabled={nOrigem[valor] === 0 && origem !== valor} onClick={() => escolherOrigem(valor)}>
                        <span>{rotulo}</span>
                        <small className="tn-num">{nOrigem[valor].toLocaleString('pt-BR')}</small>
                      </button>
                    ))}
                  </div>
                  <p className="tn-nota">Ped Questões Simulados são questões autorais do site, feitas por engenharia reversa das provas e comentadas. Não são questões oficiais.</p>
                </div>
              )}
            </section>
          )}

          <section className="tn-bloco" id="etapa-assunto" aria-labelledby="tn-assunto-titulo">
            <header className="tn-bloco__cabeca">
              <span className="tn-passo" aria-hidden="true">{porArea ? 2 : 1}</span>
              <div>
                <h3 id="tn-assunto-titulo">Assunto</h3>
                <p>{selecionados ? `${selecionados} ${selecionados === 1 ? 'escolhido' : 'escolhidos'}: a sessão sai só daí. Toque de novo para desmarcar.` : 'Sem marcar nenhum, entram todos os temas da prova. Abra um tema para escolher subtemas.'}</p>
              </div>
            </header>
            {/* Duas buscas diferentes, com nomes diferentes: esta procura no texto das questões e filtra a sessão;
                a do seletor, abaixo, só acha assuntos pelo nome para marcar. */}
            <div className="tn-busca-texto">
              <label className="tn-busca-texto__rotulo" htmlFor="busca-acervo">Buscar no texto das questões <small>filtra a sessão pelas palavras</small></label>
              <div className="tr-busca tn-busca">
                <Icone nome="busca" tamanho={18} />
                <input id="busca-acervo" className="entrada" type="search" name="busca" autoComplete="off" placeholder="Salter-Harris, Weber, manguito…" value={buscaDigitada} onChange={(e) => definirBuscaDigitada(e.target.value)} />
                {buscaDigitada && <button type="button" className="tn-busca__limpar" onClick={() => definirBuscaDigitada('')} aria-label="Limpar as palavras do texto"><Icone nome="fechar" tamanho={16} /></button>}
              </div>
              {carregandoTextos && <span className="campo__auxilio" role="status">Carregando o texto das questões…</span>}
            </div>
            <SeletorArvore
              variante="lista"
              arvore={arvore}
              temas={filtros.temas}
              subtemas={filtros.subtemas}
              porTema={contagens?.porTema ?? {}}
              porSubtema={contagens?.porSubtema ?? {}}
              aoMudar={(temas, subtemas) => atualizar({ temas, subtemas })}
            />
            <a className="tn-incidencia" href={href('/temas-que-mais-caem')}>
              <Icone nome="grafico" tamanho={16} />
              <span>Não sabe por onde começar? <b>Veja os temas que mais caem</b></span>
              {!premium && <SeloAssinante />}
            </a>
          </section>

          <section className="tn-bloco" id="etapa-2" aria-labelledby="tn-quais-titulo">
            <header className="tn-bloco__cabeca">
              <span className="tn-passo" aria-hidden="true">{porArea ? 3 : 2}</span>
              <div>
                <h3 id="tn-quais-titulo">Situação das questões</h3>
                <p>{DESCRICAO_SITUACAO[filtros.situacao]}</p>
              </div>
            </header>
            <div className="tr-pilulas" id="filtro-situacao" role="group" aria-labelledby="tn-quais-titulo">
              {situacoesVisiveis.map((situacao) => (
                <button key={situacao} type="button" className="tr-pilula" aria-pressed={filtros.situacao === situacao}
                  disabled={situacao !== 'todas' && situacao !== filtros.situacao && (contagens?.porSituacao[situacao] ?? 0) === 0}
                  onClick={() => atualizar({ situacao })}>
                  {ROTULO_SITUACAO[situacao]}
                  <span className="numerico">{contagens?.porSituacao[situacao] ?? 0}</span>
                </button>
              ))}
            </div>
            <div className="tn-turma" role="group" aria-labelledby="tn-turma-titulo">
              <p className="tn-turma__titulo" id="tn-turma-titulo"><Icone nome="grupo" tamanho={16} /> Pelo que a turma responde <SeloAssinante /></p>
              <div className="tr-pilulas">
                {SITUACOES_TURMA.map((situacao) => (
                  <button key={situacao} type="button" className={'tr-pilula tr-pilula--turma' + (semTurma ? ' tr-pilula--bloqueada' : '')} aria-pressed={filtros.situacao === situacao}
                    onClick={() => semTurma ? definirConviteTurma(true) : atualizar({ situacao: filtros.situacao === situacao ? 'todas' : situacao })}>
                    {semTurma && <Icone nome="cadeado" tamanho={14} />}
                    {ROTULO_SITUACAO[situacao]}
                    {!semTurma && !turmaFalhou && <span className="numerico">{contexto.turma ? contagens?.porSituacao[situacao] ?? 0 : '…'}</span>}
                  </button>
                ))}
              </div>
              {semTurma && !conviteTurma && <p className="tn-nota">Recorte de assinante: usa como a turma inteira respondeu cada questão. Toque para saber mais.</p>}
              {!semTurma && turmaFalhou && <p className="tn-nota">Não foi possível carregar agora como a turma respondeu. Tente de novo mais tarde.</p>}
              {conviteTurma && semTurma && (
                <ConvitePremium variante="faixa" icone="grupo" titulo="Estude pelo que a turma erra"
                  texto={<p>Monte sessões com as questões que a maioria erra de primeira e com as que quase todo mundo acerta, mas você errou. Depois de cada resposta, veja quantos marcaram cada alternativa.</p>} />
              )}
            </div>
            {(SITUACOES_TURMA.includes(filtros.situacao) && contexto.turma && totalSituacao === 0) || filtros.situacao === 'favoritas' || filtros.situacao === 'revisarHoje' ? (
              <p className="tn-nota">
                {SITUACOES_TURMA.includes(filtros.situacao) && contexto.turma && totalSituacao === 0 && 'Ainda não há questões assim no seu recorte: a turma precisa de pelo menos 3 respostas por questão. '}
                {filtros.situacao === 'favoritas' && <a href={href('/favoritas')}>Ver a lista das favoritas</a>}
                {filtros.situacao === 'revisarHoje' && <a href={href('/revisao')}>Ajustar o ritmo da revisão</a>}
              </p>
            ) : null}
          </section>

          <details className="tn-bloco tn-mais" id="etapa-3" open={filtrosProvaAbertos} onToggle={(e) => definirFiltrosProvaAbertos((e.currentTarget as HTMLDetailsElement).open)}>
            <summary className="tn-bloco__cabeca tn-mais__cabeca">
              <span className="tn-passo" aria-hidden="true">{porArea ? 4 : 3}</span>
              <span className="tn-mais__texto">
                <h3>Mais filtros {avancados > 0 ? <span className="tn-mais__ativas">{avancados} {avancados === 1 ? 'ativo' : 'ativos'}</span> : <small className="tn-opcional">opcional</small>}</h3>
                <p>{resumoMais}</p>
              </span>
              <Icone nome="baixo" tamanho={18} />
            </summary>
            <div className="tn-mais__corpo">
              {temProva && (
                <div className="tr-grupo">
                  <span className="tr-grupo__rotulo">Prova de origem</span>
                  <div className="tr-pilulas">
                    {gruposProva.map((grupo) => {
                      const marcado = grupo.provas.some((p) => filtros.provas.includes(p))
                      const quantidade = grupo.provas.reduce((soma, p) => soma + (contagens?.porProva[p] ?? 0), 0)
                      // Provas que a prova escolhida não traz (ex.: as da mão em ortopedia) somem da lista.
                      if (!marcado && provasDoFoco && !grupo.provas.some((p) => provasDoFoco.has(p))) return null
                      return (
                        <button key={grupo.rotulo} type="button" className="tr-pilula" aria-pressed={marcado}
                          title={grupo.rotulo === 'Ortopedia' ? 'Questões de ortopedia com a prova de origem não confirmada' : grupo.rotulo === 'SIMÃO' ? 'Ped Questões Simulados no padrão do simulado da prova de título de cirurgia da mão' : grupo.rotulo === 'ENARE' ? 'Prova geral que dá acesso a R4 como coluna e mão' : undefined}
                          onClick={() => atualizar({ provas: marcado ? filtros.provas.filter((x) => !grupo.provas.includes(x)) : [...filtros.provas, ...grupo.provas.filter((p) => !filtros.provas.includes(p))] })}>
                          {rotuloProva(grupo.rotulo)}
                          <span className="numerico">{quantidade}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {temAno && (
                <div className="tr-grupo">
                  <span className="tr-grupo__rotulo">Ano</span>
                  <div className="tr-pilulas">
                    {[...(indice?.anos ?? [])].filter((ano) => !anosDoFoco || anosDoFoco.has(ano) || filtros.anos.includes(ano)).sort((a, b) => b - a).map((ano) => (
                      <button key={ano} type="button" className="tr-pilula" aria-pressed={filtros.anos.includes(ano)}
                        onClick={() => atualizar({ anos: filtros.anos.includes(ano) ? filtros.anos.filter((x) => x !== ano) : [...filtros.anos, ano] })}>
                        {ano}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {Object.keys(contagens?.porDificuldade ?? {}).length > 0 && (
                <div className="tr-grupo">
                  <span className="tr-grupo__rotulo">Dificuldade</span>
                  <div className="tr-pilulas">
                    {DIFICULDADES.map((d) => (
                      <button key={d} type="button" className="tr-pilula" aria-pressed={filtros.dificuldades.includes(d)}
                        onClick={() => atualizar({ dificuldades: filtros.dificuldades.includes(d) ? filtros.dificuldades.filter((x) => x !== d) : [...filtros.dificuldades, d] })}>
                        {ROTULO_DIFICULDADE[d]}
                        <span className="numerico">{contagens?.porDificuldade[d] ?? 0}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="tr-grupo">
                <span className="tr-grupo__rotulo">Opções</span>
                <div className="tn-opcoes">
                  {temImagem && <label className="caixa"><input type="checkbox" checked={filtros.comImagem} onChange={(e) => atualizar({ comImagem: e.target.checked })} /><span>Só questões com imagem no enunciado</span></label>}
                  {temComentario && <label className="caixa"><input type="checkbox" checked={filtros.comComentario} onChange={(e) => atualizar({ comComentario: e.target.checked })} /><span>Só questões com comentário</span></label>}
                  {temAnulada && <label className="caixa"><input type="checkbox" checked={filtros.incluirAnuladas} onChange={(e) => atualizar({ incluirAnuladas: e.target.checked })} /><span>Incluir questões anuladas (não contam no desempenho)</span></label>}
                  <label className="caixa"><input type="checkbox" checked={filtros.embaralhar} onChange={(e) => atualizar({ embaralhar: e.target.checked })} /><span>Embaralhar a ordem</span></label>
                  <label className="caixa">
                    <input type="checkbox" checked={!mostrarEtiquetas} onChange={(e) => definirEtiquetas(!e.target.checked)} />
                    <span>
                      Esconder as etiquetas de assunto até responder
                      <span className="campo__auxilio tn-opcoes__ajuda">Ler "Salter-Harris" antes do enunciado já elimina metade das alternativas. Vale para todas as sessões e dá para trocar no meio, pela tecla E.</span>
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </details>

          {atual !== 'mais' && <div className="tn-avanco">
            <button className="botao" type="button" onClick={()=>{
              trocar(atual === 'prova' ? 'assunto' : atual === 'assunto' ? 'situacao' : 'mais')
              requestAnimationFrame(() => {
                const grupo = document.querySelector<HTMLElement>('.tn-abas')
                grupo?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })
                grupo?.scrollIntoView({ block: 'start' })
              })
            }}>{atual==='prova'?'Escolher assuntos':atual==='assunto'?'Filtrar por situação':'Ver mais filtros'} <Icone nome="direita" tamanho={16}/></button>
          </div>}
          {total === 0 && (
            <Estado
              coruja="pensando"
              titulo="Nenhuma questão atende a esse recorte."
              acoes={<>
                {recuperar.map((r) => <button key={r.rotulo} type="button" className="botao tn-recuperar" onClick={() => atualizar(r.parcial)}>{r.rotulo}</button>)}
                <button type="button" className="botao botao--fantasma" onClick={limpar}><Icone nome="reiniciar" tamanho={16} /> Voltar ao padrão</button>
              </>}
            >
              <p>
                {filtros.busca.trim()
                  ? `Nenhuma questão contém "${filtros.busca.trim()}". A busca procura no enunciado, nas alternativas e nas etiquetas, e exige todas as palavras.`
                  : recuperar.length ? 'O jeito mais curto de voltar a ter questões:' : 'Tire um filtro por vez. O botão volta a habilitar assim que houver questões.'}
              </p>
            </Estado>
          )}
        </div>

        <aside className="tn-resumo" id="tn-resumo" aria-labelledby="tn-resumo-titulo">
          <div className="tn-resumo__cartao">
            <NeveNaBorda />
            <header className="tn-resumo__cabeca">
              <h2 className="tn-rotulo" id="tn-resumo-titulo">Sua sessão</h2>
              <p className="tn-resumo__total"><strong className="tn-num">{total === 0 ? 0 : quantidadeSessao}</strong> {quantidadeSessao === 1 ? 'questão' : 'questões'} <small>de {total.toLocaleString('pt-BR')} {total === 1 ? 'disponível' : 'disponíveis'}</small></p>
            </header>
            {linhasResumo}
            {listaValem}
            {escolhas('')}
            {comecarBotao('tn-resumo__comecar')}
            {acoesResumo}
          </div>
          {videoTreino}

          {simuladosAcervo > 0 && (
            <section className="tn-simulados" aria-labelledby="tn-simulados-titulo">
              <h2 id="tn-simulados-titulo">Treinar como prova</h2>
              <p>Uma prova inteira só com Ped Questões Simulados, com cronômetro e gabarito no fim.</p>
              <div className="tn-simulados__acoes">
                <button type="button" className="botao tn-simulados__botao" onClick={montarSimulado}><Icone nome="relogio" tamanho={16} /> Montar a prova</button>
                <button type="button" className="botao tn-simulados__botao" onClick={() => sessaoRapida({ soSimulados: true, areas: areasSimulado })}><Icone nome="raio" tamanho={16} /> 10 simulados</button>
              </div>
            </section>
          )}
          <BonecoTreinar />
        </aside>
      </div>

      <div className="tn-extras">
        <aside className="tn-shorts" aria-label="Shorts: questões rápidas">
          <CartaoShortsVertical />
        </aside>
        <section className="tn-recortes" role="group" aria-labelledby="tn-atalhos-titulo">
          <NeveNaBorda />
          <div className="tn-recortes__cabeca">
            <p className="tn-recortes__titulo" id="tn-atalhos-titulo">Treinos rápidos de 10</p>
            <p className="tn-nota" id="tn-rapido-nota">Só a prova selecionada se aplica aos treinos rápidos.</p>
          </div>
          <ul>
            {rapidas.map((r) => (
              <li key={r.titulo}>
                <button type="button" className="tn-atalho" disabled={r.quantidade === 0} onClick={() => sessaoRapida(r.preset)}
                  aria-label={`${r.titulo}: ${r.quantidade === 0 ? 'nenhuma questão agora' : `começar 10 de ${r.quantidade.toLocaleString('pt-BR')} ${r.dica}`}`}>
                  <Icone nome={r.icone} tamanho={18} />
                  <span className="tn-atalho__nome">{r.titulo}<small>{r.quantidade === 0 ? 'nenhuma agora' : r.dica}</small></span>
                  <b className="tn-num tn-atalho__n">{r.quantidade.toLocaleString('pt-BR')}</b>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {/* Celular (pedido do Tales, 25/10/2026: "quantas questões fica muito difícil de encontrar"): a barra de baixo
          mostra a escolha atual e, num toque, abre a gaveta com quantas questões e o modo. */}
      <div className="tn-barra" role="region" aria-label="Começar a sessão">
        <button type="button" className="tn-barra__resumo" onClick={() => definirGaveta(true)} aria-haspopup="dialog" aria-label={`${total === 0 ? 'Nenhuma questão' : `${quantidadeSessao} questões`}, modo ${simulado ? 'Prova' : 'Estudo'}. Ajustar quantas questões e o modo`}>
          <strong>{total === 0 ? 'Nenhuma questão' : <><span className="tn-num">{quantidadeSessao}</span> {quantidadeSessao === 1 ? 'questão' : 'questões'}</>} <Icone nome="ajustes" tamanho={14} /></strong>
          <span>{simulado ? 'Prova' : 'Estudo'} · ajustar</span>
        </button>
        {comecarBotao('tn-barra__comecar')}
      </div>
      <Painel titulo="Sua sessão" aberto={gaveta} aoFechar={() => definirGaveta(false)} rodape={comecarBotao('tn-gaveta__comecar')}>
        <div className="tn-gaveta">
          <p className="tn-resumo__total"><strong className="tn-num">{total === 0 ? 0 : quantidadeSessao}</strong> {quantidadeSessao === 1 ? 'questão' : 'questões'} <small>de {total.toLocaleString('pt-BR')} {total === 1 ? 'disponível' : 'disponíveis'}</small></p>
          {escolhas('-gaveta')}
          {linhasResumo}
          {listaValem}
          {acoesResumo}
          {videoTreino}
        </div>
      </Painel>
    </div>
  )
}

/** Quantos filtros de "Mais filtros" estão fora do padrão (o número do rótulo e o gatilho para abrir a seção). */
function contarAvancados(f: Filtros, mostrarEtiquetas: boolean): number {
  return [f.comImagem, f.comComentario, f.incluirAnuladas, !f.embaralhar, !mostrarEtiquetas].filter(Boolean).length
    + f.provas.length + f.anos.length + f.dificuldades.length
}

/** Frase do topo: curta, com o primeiro nome e o que os dados da pessoa dizem, no tom dos e-mails. */
function fraseTreinar(nome: string, respondidas: number, acerto: number | null, revisarHoje: number): string {
  const abertura = nome ? `${nome}, ` : ''
  const n = (x: number) => x.toLocaleString('pt-BR')
  if (revisarHoje >= 10) return `${abertura}${n(revisarHoje)} questões estão no ponto de revisão hoje.`
  if (respondidas >= 10 && acerto !== null && acerto >= 50) return `${abertura}${n(respondidas)} respondidas e ${acerto}% de acerto. Bora para a próxima?`
  if (respondidas >= 10) return `${abertura}${n(respondidas)} questões respondidas. Cada uma deixa a próxima mais fácil.`
  return nome ? `${nome}, comece com 10 ou monte a sessão do seu jeito.` : 'Comece com 10 ou monte a sessão do seu jeito.'
}
