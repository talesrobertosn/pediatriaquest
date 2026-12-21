import { PassagemNatal } from '../natal/PassagemNatal'
import { usarContextoLocal } from '../estado/usarContextoLocal'
import { type CSSProperties, type ReactNode, Suspense, lazy, useMemo, useRef, useState } from 'react'
import { usarIndice } from '../dados/usarIndice'
import { contar, montarSessao } from '../dados/acervo'
import { AREAS_TREINO, FILTROS_VAZIOS } from '../dados/tipos'
import { href, navegar } from '../util/rotas'
import { Carregando, Estado } from '../componentes/Estados'
import { AteAProva } from '../componentes/AteAProva'
import { BannersDestaque } from '../componentes/inicio/BannersDestaque'
import { Icone } from '../componentes/Icone'
import { bibliotecaVisivel } from '../biblioteca/recomendar'
import { QuadroAtlas } from '../componentes/QuadroAtlas'
import { QuadroUltrassom } from '../componentes/QuadroUltrassom'
import { EstanteResumos } from '../componentes/inicio/EstanteResumos'
import { ModalEntrar } from '../componentes/ModalEntrar'
import { VitrineAssinante } from '../componentes/VitrineAssinante'
import { ChamadaSimuladoNacional } from '../componentes/ChamadaSimuladoNacional'
import { CaixasAssinante, CartaoCronograma, usarCronogramaHoje } from '../componentes/CaixasAssinante'
import { NovidadeSimulados } from '../componentes/NovidadeSimulados'
import { ConviteLimiteSobDemanda } from '../componentes/ConviteLimiteSobDemanda'
import { SecaoIndique } from '../componentes/SecaoIndique'
import { CartaoPlanos, FaixaPlanos } from '../componentes/CartaoPlanos'
import { AmostraRespondivel } from '../componentes/inicio/AmostraRespondivel'
import { PrateleiraShorts } from '../shorts/Vitrine'
import type { DiaSequencia } from '../componentes/inicio/PainelSequencia'
import { NatalInicioProvider } from '../natal/InteracoesInicio'
import { BarraAtalhos, ConviteInstagram, HeroiJornada, HeroiVitrine, TrilhaSequencia, usarFestaDaMeta, type Atalho } from '../componentes/inicio/jornada/Jornada'
import { GatoPixel } from '../componentes/mascote/GatoPixel'
import { Medalha } from '../componentes/Medalha'
import { estagioDaSequencia } from '../componentes/inicio/estagiosFogueira'
import '../estilos/paginas/InicioJornada.css'
import { Mascote } from '../componentes/mascote/Mascote'
import '../estilos/paginas/InicioHd.css'
import { CaminhoConvite, CaminhoProva } from '../componentes/inicio/CaminhoProva'
import { usarConquistas } from '../estado/usarConquistas'
import { emblemasQuaseLa } from '../estado/conquistas'
import { FLASHCARDS_NA_CAPA, fraseGratis, recurso, urlCss } from '../config'
import { type ResumoHistorico, usarSessao } from '../estado/sessao'
import { usarArmazenado } from '../estado/usarArmazenado'
import { CHAVE_SESSAO } from '../estado/sessao'
import type { EstadoSessao } from '../dados/tipos'
import { usarConta } from '../conta/ContextoConta'
import { AvisoVencimento } from '../componentes/AvisoVencimento'
import { proximoPasso } from '../conta/passosPerfil'
import { contasDisponiveis } from '../conta/supabase'
import { EXIGIR_CONTA_PARA_QUESTOES } from '../config'
import { planoRevisao } from '../estado/planoRevisao'
import { usarRitmoRevisao } from '../estado/preferencias'
import { META_STREAK_DIARIA, calcularStreak } from '../estado/streak'
import { primeiroNome } from '../util/primeiroNome'
import { FUSO_DIA, chaveDia } from '../estado/limiteDiario'
import { proximaFraseInicio } from '../dados/frasesInicio'
import '../estilos/paginas/Inicio.css'
import { QuadroVideos } from '../videoaulas/QuadroVideos'
import '../estilos/paginas/InicioPainel.css'

// O crachá do perfil, na página inicial, fica no nível do progresso (e não no topo, onde empurrava o cenário).
const CompletarPerfil = lazy(() => import('../componentes/CompletarPerfil'))

/*
 * Página inicial (proposta de 16/10/2026, docs/propostas/INICIO-16-10.md).
 * Duas páginas numa só, cada uma com um trabalho:
 * - Visitante: uma vitrine. Proposta de valor, uma questão para responder ali
 *   mesmo, o que o site faz, o que mais cai, cronograma, flashcards e um convite claro.
 * - Com conta: o painel do dia. UMA próxima ação no topo (continuar a sessão,
 *   a meta do cronograma, a revisão de hoje ou um treino rápido), o progresso
 *   e a sequência ao lado, atalhos, "quase lá" e o resto mais abaixo.
 */

/** Tato dos e-mails (docs/emails/TOM.md): abaixo de 10 questões não se mostra o número. */
const MINIMO_PARA_NUMERO = 10

/** "Hoje", "Ontem" ou a data curta: a lista de sessões lê melhor assim. */
function quandoFoi(instante: number): string {
  const dia = chaveDia(new Date(instante))
  if (dia === chaveDia()) return 'Hoje'
  if (dia === chaveDia(new Date(Date.now() - 86400000))) return 'Ontem'
  return new Date(instante).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: FUSO_DIA }).replace('.', '')
}

const VARIACOES_INICIO = [
  { explicacao: 'Errou? A questão volta hoje. Acertou por chute? Volta amanhã. Acertou com certeza? Só reaparece daqui a semanas.', acao: 'Treinar 10 questões', revisar: 'Retome o que precisa fixar', novas: 'Avance no acervo' },
  { explicacao: 'Comece pelas revisões de hoje. Sessões curtas e frequentes fixam mais do que maratonas de fim de semana.', acao: 'Fazer 10 questões agora', revisar: 'Transforme erro em domínio', novas: 'Descubra um assunto novo' },
  { explicacao: 'Uma questão lida com atenção vale mais do que dez respondidas no automático. Leia o comentário, entenda e siga.', acao: 'Começar sessão de 10', revisar: 'Volte ao que ainda desafia', novas: 'Amplie seu repertório' },
  { explicacao: 'A fila prioriza o que venceu e o que você errou. O intervalo entre as revisões também faz parte do estudo.', acao: 'Treinar 10 questões', revisar: 'Sua fila de consolidação', novas: 'Comece algo diferente' },
  { explicacao: 'Erros voltam cedo; acertos seguros ganham intervalos longos. Assim o seu tempo vai para onde rende mais.', acao: 'Praticar 10 questões', revisar: 'Fortaleça os pontos frágeis', novas: 'Explore questões inéditas' },
]

/** As provas do acervo, cada uma com a cor da sua linha (a mesma do mapa de metrô do marketing). */
const PROVAS_DO_ACERVO = [
  { nome: 'TEOT', cor: '#7ee0c8' },
  { nome: 'TARO', cor: '#7ee0c8' },
  { nome: 'R4 ENARE', cor: '#f08f78' },
  { nome: 'R4 Coluna', cor: '#8fb6ef' },
  { nome: 'Cirurgia da mão', cor: '#f0c46a' },
  { nome: 'Prova de título de cirurgia da mão', cor: '#f0c46a' },
  { nome: 'Fellowship de quadril', cor: '#c5a8f0' },
  { nome: 'Prova de título de ombro e cotovelo', cor: '#9fd8f2' },
]

/** Os cenários pintados de cada seção (scripts/gerar_cena_*.py), como variáveis do CSS (url() absoluto). */
const CENAS_SECOES = Object.fromEntries(['atlas', 'biblioteca', 'arena', 'trofeus', 'torre', 'bau', 'correio'].flatMap((n) => [
  [`--cena-${n}`, urlCss(`pixel/inicio/secao-${n}.webp`)], [`--cena-${n}-p`, urlCss(`pixel/inicio/secao-${n}-960.webp`)],
])) as CSSProperties

/** A ação do topo do painel: uma só, a mais útil agora. */
interface ProximaAcao {
  selo: string
  titulo: string
  detalhe: ReactNode
  botao: string
  icone: 'raio' | 'rota' | 'calendario'
  destino?: string
  aoClicar?: () => void
  desabilitada?: boolean
  progresso?: { feitas: number; total: number }
}

export function Inicio() {
  const { indice, carregando } = usarIndice()
  const { iniciarComAviso } = usarSessao()
  const { sessao: conta } = usarConta()
  const cronograma = usarCronogramaHoje()
  const { metricas, conquistadas, total: totalConquistas } = usarConquistas()
  // Sem conta, as questões ficam fechadas (ver config.ts): a página vira vitrine e o botão leva ao cadastro.
  const pedeConta = EXIGIR_CONTA_PARA_QUESTOES && contasDisponiveis && !conta
  const [sessao] = usarArmazenado<EstadoSessao | null>(CHAVE_SESSAO, null)

  const { contexto } = usarContextoLocal('')
  const contagens = useMemo(
    () => (indice ? contar(indice, { ...FILTROS_VAZIOS, areas: AREAS_TREINO }, contexto) : null),
    [indice, contexto],
  )
  const [historico] = usarArmazenado<ResumoHistorico[]>('historico', [])
  const [textoDoDia] = useState(() => VARIACOES_INICIO[Math.floor(Math.random() * VARIACOES_INICIO.length)])
  const [cabecalhoDoDia] = useState(proximaFraseInicio)
  const [modalEntrarAberto, definirModalEntrarAberto] = useState(false)
  // Como no App: depois de montado, o crachá fica até o fim da visita (a última resposta ainda agradece).
  const crachaNaCapa = useRef(false)
  if (conta && contasDisponiveis && proximoPasso(conta.user.user_metadata) !== null) crachaNaCapa.current = true
  const comCrachaNaCapa = Boolean(conta) && crachaNaCapa.current

  const { ritmo } = usarRitmoRevisao()
  const revisoesPlanejadas = useMemo(
    () => (indice && !pedeConta ? planoRevisao(indice, contexto.respondidas, 7, ritmo) : new Map()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [indice, pedeConta, contexto.respondidas, ritmo.limite, ritmo.folgas.join(',')],
  )
  // Acerto geral (última resposta de cada questão), para o aviso de vencimento citar.
  const desempenhoGeral = useMemo(() => {
    const lista = Object.values(contexto.respondidas ?? {})
    const certas = lista.filter((r) => r?.c === true).length
    return { respondidas: lista.length, acerto: lista.length ? Math.round((certas / lista.length) * 100) : null }
  }, [contexto.respondidas])
  const temaFragil = useMemo(() => {
    if (!indice || pedeConta) return null
    const porTema = new Map<string, { acertos: number; tentativas: number; pendentes: number; slug: string }>()
    for (const item of indice.questoes) {
      const registro = contexto.respondidas[item.id]
      if (!registro) continue
      const tema = indice.temas[item.t]
      if (!tema) continue
      const atual = porTema.get(tema.nome) ?? { acertos: 0, tentativas: 0, pendentes: 0, slug: tema.slug }
      atual.acertos += registro.acertos ?? Number(registro.c === true)
      atual.tentativas += registro.tentativas ?? 1
      porTema.set(tema.nome, atual)
    }
    for (const dia of revisoesPlanejadas.values()) for (const [tema, quantidade] of dia.temas) {
      const atual = porTema.get(tema)
      if (atual) atual.pendentes += quantidade
    }
    return [...porTema.entries()]
      .filter(([, valor]) => valor.tentativas >= 2)
      .sort((a, b) => a[1].acertos / a[1].tentativas - b[1].acertos / b[1].tentativas)[0] ?? null
  }, [indice, pedeConta, contexto.respondidas, revisoesPlanejadas])
  // Questões por dia nos últimos 7 dias (fuso de São Paulo), contadas pelo
  // histórico de cada resposta, inclusive as de sessões não concluídas.
  const hojeChave = chaveDia(new Date())
  const semana = useMemo(() => {
    const dias = Array.from({ length: 7 }, (_, i) => {
      const data = new Date(Date.now() - (6 - i) * 86400000)
      return {
        chave: chaveDia(data), hoje: i === 6, total: 0, acertos: 0,
        rotulo: i === 6 ? 'Hoje' : data.toLocaleDateString('pt-BR', { weekday: 'short', timeZone: FUSO_DIA }).replace('.', ''),
        nomeCompleto: i === 6 ? 'Hoje' : data.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short', timeZone: FUSO_DIA }),
      }
    })
    const porChave = new Map(dias.map(d => [d.chave, d]))
    const inicio = Date.now() - 8 * 86400000
    for (const registro of Object.values(contexto.respondidas)) {
      const eventos = registro.historico?.length ? registro.historico : [{ em: registro.q, correta: registro.c }]
      for (const evento of eventos) {
        if (!evento.em || evento.em < inicio) continue
        const dia = porChave.get(chaveDia(new Date(evento.em)))
        if (!dia) continue
        dia.total++
        if (evento.correta === true) dia.acertos++
      }
    }
    const total = dias.reduce((soma, d) => soma + d.total, 0)
    const acertos = dias.reduce((soma, d) => soma + d.acertos, 0)
    return { dias, total, acerto: total ? Math.round((acertos / total) * 100) : null, diasAtivos: dias.filter(d => d.total > 0).length, maximo: Math.max(1, ...dias.map(d => d.total)) }
    // hojeChave: aba aberta depois da meia-noite recalcula o "Hoje" no próximo render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contexto.respondidas, hojeChave])

  // A semana corrente, de segunda a domingo, para a sequência do topo: feito, hoje e o que ainda vem.
  const diasSequencia = useMemo<DiaSequencia[]>(() => {
    const porChave = new Map(semana.dias.map((d) => [d.chave, d.total]))
    const curto = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: FUSO_DIA }).format(new Date())
    const desdeSegunda = (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(curto) + 7) % 7
    return Array.from({ length: 7 }, (_, i) => {
      const data = new Date(Date.now() + (i - desdeSegunda) * 86400000)
      const chave = chaveDia(data)
      const total = porChave.get(chave) ?? 0
      const estado: DiaSequencia['estado'] = i === desdeSegunda ? (total >= META_STREAK_DIARIA ? 'hoje-feito' : 'hoje')
        : i > desdeSegunda ? 'futuro' : total >= META_STREAK_DIARIA ? 'feito' : total > 0 ? 'parcial' : 'perdido'
      return {
        chave, total, estado,
        inicial: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'][i],
        nome: data.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: FUSO_DIA }),
        numero: Number(data.toLocaleDateString('pt-BR', { day: 'numeric', timeZone: FUSO_DIA })),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semana, hojeChave])

  /** Treino rápido: uma sessão embaralhada de todo o acervo, num clique. */
  async function treinoRapido(quantidade: number) {
    if (!indice) return
    const filtros = { ...FILTROS_VAZIOS, embaralhar: true, limite: quantidade }
    if (!(await iniciarComAviso(filtros, montarSessao(indice, filtros, Date.now())))) return
    navegar('/sessao')
  }

  const sessaoEmAndamento =
    sessao && !sessao.concluidaEm && Object.keys(sessao.respostas).length < sessao.ids.length

  // Primeiro nome, sem título nem gênero presumido (adendo do dono, 18/10/2026).
  const nome = primeiroNome(String(conta?.user.user_metadata?.nome ?? ''))
  const revisarHoje = contagens?.porSituacao.revisarHoje ?? 0
  const streak = useMemo(() => calcularStreak(contexto.respondidas), [contexto.respondidas])
  const festa = usarFestaDaMeta(!pedeConta && streak.metaHojeAtingida)
  const respondidasTotal = Object.keys(contexto.respondidas).length
  const respondidasPorTema = useMemo(() => {
    const mapa: Record<string, number> = {}
    if (!indice) return mapa
    for (const item of indice.questoes) {
      if (!contexto.respondidas[item.id]) continue
      const slug = indice.temas[item.t]?.slug
      if (slug) mapa[slug] = (mapa[slug] ?? 0) + 1
    }
    return mapa
  }, [indice, contexto.respondidas])
  const quaseLa = useMemo(() => (pedeConta ? [] : emblemasQuaseLa(metricas, 3)), [pedeConta, metricas])

  const calculo = cronograma.calculo
  // Com cronograma e meta ainda por fazer, a meta de hoje é a ação principal do topo.
  const metaHoje = calculo && !calculo.provaPassou && !calculo.naRetaFinal && calculo.hoje && calculo.faltaHoje ? calculo : null
  const metaCumprida = calculo && !calculo.provaPassou && !calculo.naRetaFinal && calculo.hoje && !calculo.faltaHoje && calculo.metaDiaria > 0
  // A jornada do cronograma já está no painel: o cartão grande só aparece para quem não tem
  // (convite ou "montar") e na reta final, que tem texto próprio.
  const cronogramaNoPainel = Boolean(cronograma.premium && calculo && !calculo.naRetaFinal && !calculo.provaPassou)
  const titulo = nome ? cabecalhoDoDia.comNome(nome) : cabecalhoDoDia.semNome

  const acao: ProximaAcao | null = !contagens ? null
    : sessaoEmAndamento ? {
      selo: 'Continue de onde parou',
      titulo: sessao!.origem === 'cronograma' ? 'Sessão do cronograma' : 'Sua sessão de questões',
      detalhe: <>{Object.keys(sessao!.respostas).length} de {sessao!.ids.length} respondidas. Falta pouco para fechar.</>,
      botao: 'Continuar sessão', icone: 'raio', destino: '/sessao',
      progresso: { feitas: Object.keys(sessao!.respostas).length, total: sessao!.ids.length },
    }
    : metaHoje ? {
      selo: 'Cronograma de hoje',
      titulo: metaHoje.hoje!.nome,
      detalhe: <>{metaHoje.hoje!.focos[0] ? <>Começando por <strong>{metaHoje.hoje!.focos[0].toLowerCase()}</strong>. </> : null}Faltam {metaHoje.faltaHoje} {metaHoje.faltaHoje === 1 ? 'questão' : 'questões'} para a meta.</>,
      botao: 'Seguir o cronograma', icone: 'rota', destino: '/cronograma',
      progresso: { feitas: metaHoje.feitasHoje, total: metaHoje.metaDiaria },
    }
    : revisarHoje > 0 ? {
      selo: metaCumprida ? 'Meta cumprida · agora a revisão' : 'Revisão de hoje',
      titulo: `${revisarHoje.toLocaleString('pt-BR')} ${revisarHoje === 1 ? 'questão para rever' : 'questões para rever'}`,
      detalhe: 'O que você errou ou marcou com dúvida volta no dia certo. Rever hoje é o que fixa.',
      botao: 'Revisar agora', icone: 'calendario', destino: '/revisao',
    }
    : {
      selo: metaCumprida ? 'Meta de hoje cumprida' : 'Treino rápido',
      titulo: metaCumprida ? 'Quer ir além hoje?' : '10 questões, de todo o acervo',
      detalhe: textoDoDia.explicacao,
      botao: textoDoDia.acao, icone: 'raio', aoClicar: () => treinoRapido(10), desabilitada: contagens.total < 10,
    }

  const vazio = indice && contagens && indice.total === 0 && (
    <Estado
      titulo="O acervo ainda está sendo importado."
      acoes={<>
        <a className="botao" href={href('/sobre')}>Sobre o projeto</a>
        <a className="botao" href={href('/contato')}>Falar com o autor</a>
      </>}
    >
      <p>As questões chegam por tema, conferidas uma a uma antes de entrar no ar. Assim que o primeiro tema for publicado, ele aparece aqui.</p>
    </Estado>
  )
  const temAcervo = Boolean(indice && contagens && indice.total > 0)

  // ---------------------------------------------------------------- Visitante
  // Redesenhada em 1/11/2026 ("master redesign da página pública", pedido do Tales), no mesmo idioma do painel: o
  // acampamento com o convite e a questão de amostra, as provas no chão, como o estudo funciona, a galeria (Biblioteca
  // e Atlas), o que mais cai, o planejamento (cronograma e a conta até a prova), a gamificação, os planos e o convite
  // final. As molduras de madeira saíram; a arte fica nos quadros pintados e a leitura, na página calma.
  if (pedeConta) {
    return (
      <NatalInicioProvider>
      <div className="ip ip--vitrine hd jn" style={CENAS_SECOES}>
        <HeroiVitrine
          titulo={cabecalhoDoDia.semNome}
          proposta={<>As provas de ortopedia, <em>comentadas como uma aula</em>.</>}
          lide="Questões oficiais do TEOT, do TARO e das provas de subespecialidade, com cada alternativa explicada, a revisão no dia certo e um cronograma até a prova."
          cta={<a className="jn-cristal" href={href('/conta?modo=criar&voltar=%2Ftreinar')}><Icone nome="raio" tamanho={18} /> Criar conta grátis e treinar</a>}
          entrar={<button type="button" className="jn-vitrine__entrar" onClick={() => definirModalEntrarAberto(true)}>Já tenho conta · Entrar</button>}
          nota={<><Icone nome="certo" tamanho={14} /> Conta grátis, {fraseGratis('curto')}. No celular ou no computador, continua de onde parou.</>}
          provas={PROVAS_DO_ACERVO}
          amostra={<AmostraRespondivel />}
        />
        <ModalEntrar aberto={modalEntrarAberto} aoFechar={() => definirModalEntrarAberto(false)} />
        {carregando && <Carregando linhas={3} rotulo="Carregando o acervo" />}
        {vazio}
        <div className="jn-nivel jn-shorts"><PrateleiraShorts /></div>
        {/* Vídeos (Tales, 30/11/2026): o vídeo mais recente, logo abaixo dos shorts. */}
        <div className="jn-nivel jn-videos"><QuadroVideos /></div>
        <div className="hd-avisos jn-avisos">
          <ConviteLimiteSobDemanda />
          <div className="natal-faixa-enfeite natal-faixa-enfeite--simulado"><ChamadaSimuladoNacional /></div>
        </div>

        {/* Como o estudo funciona: uma jornada em quatro passos ligados, com os textos de sempre. */}
        <section className="jn-nivel jn-metodo" aria-labelledby="ip-pilares-titulo">
          <header className="jn-cabeca jn-cabeca--centro">
            <h2 id="ip-pilares-titulo">O que o Orto Questões faz por você</h2>
            <p>Do primeiro enunciado ao dia da prova, o estudo segue um caminho só.</p>
          </header>
          <ol className="jn-jornada">
            {[
              { arte: 'simulado', titulo: 'Questões oficiais comentadas', texto: 'Cada alternativa explicada, a certa e as erradas, com o conceito por trás.' },
              { arte: 'ciclo', titulo: 'Revisão no dia certo', texto: 'Errou, a questão volta logo. Acertou com certeza, só daqui a semanas.' },
              { arte: 'revisao', titulo: 'Cronograma até a prova', texto: 'A lista de cada dia, passando primeiro pelo que mais cai.' },
              { arte: 'desempenho', titulo: 'Seu desempenho por tema', texto: 'Onde você acerta, onde erra e o que treinar a seguir.' },
            ].map((p, i) => (
              <li key={p.titulo} className="jn-jornada__passo" style={{ '--i': i } as CSSProperties}>
                <span className="jn-jornada__marco" aria-hidden="true"><img src={recurso(`pixel/${p.arte}.png`)} width={44} height={44} alt="" loading="lazy" decoding="async" /></span>
                <span className="jn-jornada__num numerico" aria-hidden="true">{i + 1}</span>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ol>
          <div className="natal-faixa-enfeite"><FaixaPlanos /></div>
        </section>

        <PassagemNatal forma="festao" />
        <section className="jn-nivel jn-explorar" aria-labelledby="jn-vitrine-explorar">
          <header className="jn-cabeca"><h2 id="jn-vitrine-explorar">Por dentro do site</h2></header>
          <BannersDestaque />
          <div className="jn-galeria">
            {bibliotecaVisivel() && <div className="jn-quadro jn-quadro--largo"><EstanteResumos /><GatoPixel estado="lendo" className="jn-quadro__gato" /></div>}
            <div className="jn-quadro"><QuadroAtlas /></div>
          </div>
          <div className="jn-quadro"><QuadroUltrassom /></div>
          {temAcervo && <div className="jn-quadro"><CaixasAssinante /></div>}
        </section>

        {temAcervo && <>
          <section className="jn-nivel" aria-labelledby="jn-vitrine-plano">
            <header className="jn-cabeca"><h2 id="jn-vitrine-plano">Um plano até a prova</h2></header>
            <div className="jn-quadro"><CartaoCronograma cronograma={cronograma} /></div>
            {FLASHCARDS_NA_CAPA && <div className="jn-quadro"><QuadroFlashcards classe="inicio-flash--faixa" /></div>}
            <div className="jn-quadro"><AteAProva total={indice!.total} conta={false} /></div>
          </section>

          {/* O Ranking subiu para os banners do topo da vitrine (09/12/2026); aqui ficam os planos. */}
          <div className="jn-quadro jn-dupla--fim"><CartaoPlanos /></div>

          {/* O convite final: acolhedor e direto, sem prometer tempo. */}
          <section className="jn-convite" aria-labelledby="ip-chamada-titulo">
            <Mascote className="jn-convite__mascote" comportamento="orientando" fantasia="nenhuma" falar={false} interativo={false} />
            <div>
              <h2 id="ip-chamada-titulo">Comece pela primeira questão.</h2>
              <p>Crie a conta, escolha um tema e responda. A revisão e o cronograma se organizam a partir das suas respostas.</p>
            </div>
            <a className="jn-cristal" href={href('/conta?modo=criar&voltar=%2Ftreinar')}>Criar conta grátis</a>
          </section>
        </>}

        <PassagemNatal forma="presentes" />
        <ConviteInstagram />

        <section className="jn-sobre" aria-labelledby="inicio-apresentacao">
          <h2 id="inicio-apresentacao">Orto Questões: banco de questões comentadas</h2>
          <p>O Orto Questões reúne questões para TEOT, TARO, cirurgia da mão, R4 ENARE, quadril e coluna. Para a prova de título de especialista em cirurgia da mão, há OrtoQuestões Simulados no padrão da prova. Estude por assunto, entenda as alternativas e revise seus erros.</p>
          <nav aria-label="Conheça o banco e organize sua preparação">
            <h3>Guias e páginas por assunto</h3>
            <ul>
              <li><a href={recurso('questoes/')}>Questões por assunto</a></li>
              <li><a href={recurso('guias/preparacao-teot-taro.html')}>Preparação para TEOT e TARO</a></li>
              <li><a href={recurso('guias/curso-de-ortopedia.html')}>Curso de ortopedia: como escolher</a></li>
              <li><a href={recurso('guias/como-estudar-para-o-taro.html')}>Como estudar para o TARO</a></li>
              <li><a href={recurso('guias/questoes-cirurgia-da-mao.html')}>Cirurgia da mão</a></li>
              <li><a href={recurso('guias/questoes-r4-quadril-coluna.html')}>R4 de quadril e coluna</a></li>
            </ul>
          </nav>
        </section>
      </div>
      </NatalInicioProvider>
    )
  }

  // ---------------------------------------------------------------- Painel do dia
  // Redesenhado em 31/10/2026 ("redesign premium", pedido do Tales), em quatro níveis que vão do estudo à vitrine:
  // 1. o acampamento pintado com a saudação e a missão do dia; 2. a trilha da sequência e o acesso rápido;
  // 3. o progresso (semana, para hoje, onde rende mais, cronograma, conquistas e ranking) numa superfície só;
  // 4. a galeria para explorar (Biblioteca, Atlas, temas, simulados, o que mais cai, planos e indicação).
  // Lógica, textos, números e destinos são os de sempre; a ordem no celular é a mesma da leitura.
  const pctAcao = acao?.progresso && acao.progresso.total ? Math.min(100, Math.round((acao.progresso.feitas / acao.progresso.total) * 100)) : null
  const atalhos: Atalho[] = [
    { destino: '/treinar', rotulo: 'Treinar', texto: 'Monte a sessão', icone: 'simulado' },
    { destino: '/revisao', rotulo: 'Revisão', texto: revisarHoje ? `${revisarHoje.toLocaleString('pt-BR')} para hoje` : 'Em dia', icone: 'ciclo', contador: revisarHoje },
    ...(FLASHCARDS_NA_CAPA ? [{ destino: '/flashcards/biblioteca', rotulo: 'Flashcards', texto: 'Revisão espaçada', icone: 'flashcards' }] : []),
    { destino: '/cronograma', rotulo: 'Cronograma', texto: calculo && !calculo.provaPassou ? `${calculo.diasAteProva} dias para a prova` : 'Até a prova', icone: 'revisao' },
    ...(bibliotecaVisivel() ? [{ destino: '/resumos', rotulo: 'Resumos', texto: 'Antes das questões', icone: 'treinar' }] : []),
    { destino: '/ranking', rotulo: 'Ranking', texto: 'Suba no pódio', icone: 'menu/ranking' },
    { destino: '/classificacoes', rotulo: 'Classificações', texto: 'Da imagem à conduta', icone: 'menu/classificacoes' },
    { destino: '/atlas', rotulo: 'Atlas 3D', texto: 'Clique no osso', icone: 'atlas', novo: true },
    { destino: '/ultrassom', rotulo: 'Ultrassom', texto: 'Transdutor ao vivo', icone: 'menu/ultrassom', novo: true },
    { destino: '/erros', rotulo: 'Caderno de erros', texto: 'O que errou', icone: 'erros' },
  ]
  const temas = temAcervo ? indice!.temas.filter((tema) => (contagens!.porTema[tema.slug] ?? 0) > 0) : []
  const dataHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: FUSO_DIA })
  const semDados = respondidasTotal === 0
  return (
    <NatalInicioProvider respostas={streak.hojeContagem} meta={streak.metaHojeAtingida} festa={festa}>
    <div className="ip ip--painel hd jn" style={CENAS_SECOES}>
      {/* Vencimento do Pix: um lembrete calmo, só nos 7 dias finais (05/11/2026). */}
      <AvisoVencimento desempenho={desempenhoGeral} />
      {/* ── Nível 1: o acampamento e a missão do dia ── */}
      <HeroiJornada
        data={dataHoje.charAt(0).toLocaleUpperCase('pt-BR') + dataHoje.slice(1)}
        titulo={titulo}
        lide={calculo && !calculo.provaPassou ? <>Faltam <strong>{calculo.diasAteProva} dias</strong> para a prova. {cabecalhoDoDia.incentivo}</> : cabecalhoDoDia.incentivo}
        linhaFogo={estagioDaSequencia(streak.atual).indice}
        descanso={streak.metaHojeAtingida} festa={festa} totalAtalhos={atalhos.length}
        missao={acao ? <>
          <p className="jn-missao__selo">{acao.selo}</p>
          <h2 className="jn-missao__titulo">{acao.titulo}</h2>
          <p className="jn-missao__detalhe">{acao.detalhe}</p>
          {acao.progresso && (
            <div className="jn-missao__progresso">
              <span className="jn-barra" role="img" aria-label={`${acao.progresso.feitas} de ${acao.progresso.total}`}><span style={{ width: `${pctAcao ?? 0}%` }} /></span>
              <span className="numerico"><strong>{acao.progresso.feitas}</strong> de {acao.progresso.total}</span>
            </div>
          )}
        </> : <p className="jn-missao__detalhe" aria-busy="true">Preparando o seu dia…</p>}
        botao={acao ? (acao.destino
          ? <a className="jn-cristal" href={href(acao.destino)}><Icone nome={acao.icone} tamanho={20} /> {acao.botao}</a>
          : <button type="button" className="jn-cristal" onClick={acao.aoClicar} disabled={acao.desabilitada}><Icone nome={acao.icone} tamanho={20} /> {acao.botao}</button>) : null}
        depois={acao && (metaHoje || sessaoEmAndamento) && revisarHoje > 0 ? (
          <a className="jn-depois" href={href('/revisao')}><Icone nome="calendario" tamanho={14} /> Depois: {revisarHoje} {revisarHoje === 1 ? 'questão' : 'questões'} para rever hoje <Icone nome="direita" tamanho={13} /></a>
        ) : undefined}
      />

      {/* ── Nível 2: a sequência (o chão do acampamento) e o acesso rápido ── */}
      <TrilhaSequencia streak={streak} dias={diasSequencia} festa={festa} />
      {/* Shorts (25/11/2026; subiu em 26/11 a pedido do Tales): a prateleira logo abaixo da arte, em cima das caixinhas. */}
      <div className="jn-nivel jn-shorts"><PrateleiraShorts /></div>
      {/* Vídeos (Tales, 30/11/2026): o vídeo mais recente, logo abaixo dos shorts. */}
      <div className="jn-nivel jn-videos"><QuadroVideos /></div>
      <BarraAtalhos atalhos={atalhos} />
      {/* Ranking e Classificações (Tales, 09/12/2026): os dois banners logo abaixo do acesso rápido. */}
      <div className="jn-nivel jn-destaques"><BannersDestaque /></div>


      <ModalEntrar aberto={modalEntrarAberto} aoFechar={() => definirModalEntrarAberto(false)} />
      <div className="hd-avisos jn-avisos">
        <ConviteLimiteSobDemanda />
        <div className="natal-faixa-enfeite"><FaixaPlanos /></div>
        <div className="natal-faixa-enfeite natal-faixa-enfeite--simulado"><ChamadaSimuladoNacional /></div>
      </div>
      {carregando && <Carregando linhas={3} rotulo="Carregando o acervo" />}
      {vazio}

      {temAcervo && <>
        {/* ── Nível 3: o progresso, numa superfície só ── */}
        <section className="jn-nivel jn-progresso" aria-labelledby="jn-progresso-titulo">
          <header className="jn-cabeca">
            <h2 id="jn-progresso-titulo">Seu progresso</h2>
            <a href={href('/dados')}>Ver desempenho <Icone nome="direita" tamanho={14} /></a>
          </header>

          {((cronogramaNoPainel && calculo && cronograma.plano) || (!cronograma.carregando && !calculo)) && (
            <div className="jn-caminho">
              {cronogramaNoPainel && calculo && cronograma.plano && <CaminhoProva calculo={calculo} plano={cronograma.plano} />}
              {!cronograma.carregando && !calculo && <CaminhoConvite premium={cronograma.premium} />}
            </div>
          )}

          <div className="jn-painel">
            <section className="jn-celula jn-celula--semana" aria-labelledby="ip-semana-titulo">
              <h3 id="ip-semana-titulo" className="jn-celula__titulo">Sua semana</h3>
              <dl className="jn-numeros">
                <div><dt>Questões</dt><dd className={`numerico${semana.total > 0 && semana.total < MINIMO_PARA_NUMERO ? ' jn-numeros__palavra' : ''}`}>{semana.total >= MINIMO_PARA_NUMERO ? semana.total.toLocaleString('pt-BR') : semana.total > 0 ? 'Primeiros passos' : '—'}</dd></div>
                <div><dt>Acerto</dt><dd className="numerico">{semana.acerto !== null && semana.acerto >= 50 && semana.total >= MINIMO_PARA_NUMERO ? `${semana.acerto}%` : '—'}</dd></div>
                <div><dt>Dias ativos</dt><dd className="numerico">{semana.diasAtivos}<small> de 7</small></dd></div>
              </dl>
              {semana.total > 0 ? (
                <p className="jn-texto">{semana.diasAtivos >= 3
                  ? <>{nome ? `${nome}, você` : 'Você'} estudou em <strong>{semana.diasAtivos} dos últimos 7 dias</strong>. É essa constância que fixa.</>
                  : <>{nome ? `${nome}, os` : 'Os'} primeiros passos da semana já estão aqui. Um pouco por dia leva longe.</>}</p>
              ) : <p className="jn-texto">A semana começa na primeira questão. As colunas sobem conforme você responde.</p>}
              {/* Sete colunas de blocos empilhados (10/11/2026: sem degradê): a altura é o número de questões do dia. */}
              <ol className="jn-colunas" aria-label="Questões respondidas por dia">
                {semana.dias.map((dia, i) => (
                  <li key={dia.chave} className={dia.hoje ? 'hoje' : undefined} title={`${dia.nomeCompleto}: ${dia.total} ${dia.total === 1 ? 'questão' : 'questões'}`}>
                    <span className="jn-colunas__trilho" style={{ '--h': dia.total ? Math.max(0.12, dia.total / semana.maximo) : 0, '--i': i } as CSSProperties}><span />
                      {dia.total >= MINIMO_PARA_NUMERO && (dia.hoje || dia.total === semana.maximo) && <b className="numerico" aria-hidden="true">{dia.total}</b>}
                    </span>
                    <small aria-hidden="true">{dia.hoje ? 'Hoje' : dia.rotulo.slice(0, 3)}</small>
                    <span className="ip-invisivel">{dia.nomeCompleto}: {dia.total} {dia.total === 1 ? 'questão' : 'questões'}</span>
                  </li>
                ))}
              </ol>
              {historico.length > 0 && (
                <ol className="jn-sessoes" aria-label="Últimas sessões">
                  {historico.slice(0, 3).map((h) => {
                    const acerto = h.respondidas > 0 ? Math.round((h.acertos / h.respondidas) * 100) : null
                    return (
                      <li key={h.id}>
                        <span className="jn-sessoes__quando">{quandoFoi(h.concluidaEm)}</span>
                        <span className="jn-sessoes__nome">{h.descricao}</span>
                        {/* Abaixo de 50% não se mostra a porcentagem (tato dos e-mails). */}
                        <span className={`jn-sessoes__acerto jn-sessoes__acerto--${acerto === null ? 'vazio' : acerto >= 70 ? 'bom' : acerto >= 50 ? 'medio' : 'vazio'}`}>{acerto === null ? '—' : acerto >= 50 ? `${acerto}%` : 'Feita'}</span>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>

            <section className="jn-celula jn-celula--hoje" aria-labelledby="ip-hoje-titulo">
              <h3 id="ip-hoje-titulo" className="jn-celula__titulo">Para hoje</h3>
              <p className="jn-texto">{textoDoDia.explicacao}</p>
              <ul className="jn-missoes">
                <li><a className="jn-item jn-item--destaque" href={href(`/treinar?areas=${AREAS_TREINO.join(',')}&situacao=revisarHoje&limite=20`)}>
                  <img src={recurso('pixel/ciclo.png')} width={32} height={32} alt="" loading="lazy" decoding="async" />
                  <span><strong>Revisar hoje</strong><small>{textoDoDia.revisar}</small></span>
                  <b className="numerico">{revisarHoje.toLocaleString('pt-BR')}</b>
                </a></li>
                <li><a className="jn-item" href={href(`/treinar?areas=${AREAS_TREINO.join(',')}&situacao=naoRespondidas&limite=10`)}>
                  <img src={recurso('pixel/simulado.png')} width={32} height={32} alt="" loading="lazy" decoding="async" />
                  <span><strong>Questões novas</strong><small>{textoDoDia.novas}</small></span>
                  <Icone nome="direita" tamanho={16} />
                </a></li>
                <li><a className="jn-item" href={href(`/treinar?areas=${AREAS_TREINO.join(',')}&situacao=dominadas`)}>
                  <img src={recurso('pixel/ranking.png')} width={32} height={32} alt="" loading="lazy" decoding="async" />
                  <span><strong>Dominadas</strong><small>Ciclo de revisão completo</small></span>
                  {(contagens!.porSituacao.dominadas ?? 0) >= MINIMO_PARA_NUMERO
                    ? <b className="numerico">{(contagens!.porSituacao.dominadas ?? 0).toLocaleString('pt-BR')}</b>
                    : <Icone nome="direita" tamanho={16} />}
                </a></li>
              </ul>
            </section>

            <section className="jn-celula jn-celula--alvo" aria-labelledby="ip-foco-titulo">
              <h3 id="ip-foco-titulo" className="jn-celula__titulo">Onde uma sessão rende mais</h3>
              {temaFragil ? (() => {
                const acerto = Math.round((temaFragil[1].acertos / temaFragil[1].tentativas) * 100)
                return <>
                  <p className="jn-alvo__tema">{temaFragil[0]}</p>
                  {/* Tato dos e-mails: o tema mais frágil é oportunidade; acerto só a partir de 50%, contagens só a partir de 10, sem "erros". */}
                  {acerto >= 50 && (
                    <div className="jn-alvo__medida">
                      <span className="jn-barra jn-barra--verde" role="img" aria-label={`${acerto}% de acerto`}><span style={{ width: `${acerto}%` }} /></span>
                      <small><b className="numerico">{acerto}%</b> de acerto, com espaço para subir</small>
                    </div>
                  )}
                  {(temaFragil[1].tentativas >= MINIMO_PARA_NUMERO || temaFragil[1].pendentes >= MINIMO_PARA_NUMERO) && (
                    <dl className="jn-numeros jn-numeros--par">
                      {temaFragil[1].tentativas >= MINIMO_PARA_NUMERO && <div><dt>Respostas</dt><dd className="numerico">{temaFragil[1].tentativas.toLocaleString('pt-BR')}</dd></div>}
                      {temaFragil[1].pendentes >= MINIMO_PARA_NUMERO && <div><dt>Para rever</dt><dd className="numerico">{temaFragil[1].pendentes.toLocaleString('pt-BR')}</dd></div>}
                    </dl>
                  )}
                  <p className="jn-texto">De todos os temas que você já treinou, este é a melhor oportunidade: uma sessão curta aqui rende mais pontos na prova.</p>
                  <a className="jn-botao" href={href(`/treinar?areas=${AREAS_TREINO.join(',')}&temas=${temaFragil[1].slug}&limite=10`)}>Treinar este tema <Icone nome="direita" tamanho={16} /></a>
                </>
              })() : <>
                <p className="jn-texto">Responda pelo menos duas questões de um tema e este quadro mostra onde uma sessão curta rende mais.</p>
                <a className="jn-botao" href={href('/treinar')}>Montar uma sessão <Icone nome="direita" tamanho={16} /></a>
              </>}
              <Mascote className="jn-celula__mascote" comportamento={semDados ? 'orientando' : temaFragil ? 'quadro' : 'estudioso'} fantasia="nenhuma" falar={false} interativo={false} />
            </section>

            <section className="jn-celula jn-celula--conquistas" id="hd-trofeus" aria-labelledby="ip-conquistas-titulo">
              <h3 id="ip-conquistas-titulo" className="jn-celula__titulo"><span>Conquistas e ranking</span><a href={href('/conquistas')}><b className="numerico">{conquistadas}</b> de {totalConquistas} <Icone nome="direita" tamanho={13} /></a></h3>
              {quaseLa.length > 0 ? (
                <ul className="jn-quase" aria-label="Quase lá">
                  {quaseLa.map((q) => (
                    <li key={q.emblema.id}>
                      {/* O anel enche com o progresso e o número fica ao lado: não depende só da cor. */}
                      <span className="jn-anel" style={{ '--p': Math.max(4, Math.round(q.fracao * 100)) } as CSSProperties} aria-hidden="true"><Medalha conquista={q.emblema} tamanho={26} /></span>
                      <span><strong>{q.emblema.rotulo}</strong><small>Faltam {q.texto}</small></span>
                      <b className="jn-quase__pct numerico">{Math.round(q.fracao * 100)}%</b>
                    </li>
                  ))}
                </ul>
              ) : <p className="jn-texto">Cada questão respondida conta pontos, destrava emblemas e acende a sua fogueira de dias seguidos.</p>}
              <div className="jn-ranking">
                <Mascote className="jn-ranking__mascote" comportamento="trofeu" fantasia="nenhuma" falar={false} interativo={false} />
                <p>Suba no <strong>ranking</strong> de quem mais estuda e exiba três emblemas no seu nome.</p>
                <a className="jn-botao jn-botao--cheio" href={href('/ranking')}>Ver ranking</a>
              </div>
            </section>
          </div>
          {comCrachaNaCapa && <Suspense fallback={null}><CompletarPerfil /></Suspense>}
        </section>

        {/* ── Nível 4: explorar ── */}
        <PassagemNatal forma="festao" />
        <section className="jn-nivel jn-explorar" aria-labelledby="jn-explorar-titulo">
          <header className="jn-cabeca">
            <h2 id="jn-explorar-titulo">Explorar</h2>
          </header>

          {/* O cronograma vale muito: quem ainda não tem um vê o convite antes da galeria. */}
          {!cronograma.premium && !cronograma.carregando && <div className="jn-quadro"><CartaoCronograma cronograma={cronograma} /></div>}
          {cronograma.premium && calculo && (calculo.naRetaFinal || calculo.provaPassou) && <div className="jn-quadro"><CartaoCronograma cronograma={cronograma} /></div>}

          <div className="jn-galeria" id="hd-galeria">
            {bibliotecaVisivel() && <div className="jn-quadro jn-quadro--largo"><EstanteResumos /><GatoPixel estado="lendo" className="jn-quadro__gato" /></div>}
            <div className="jn-quadro"><QuadroAtlas /></div>
          </div>
          <div className="jn-quadro"><QuadroUltrassom /></div>

          {/* Indique e ganhe subiu (Tales, 10/11/2026): logo depois da galeria, com o botão pegando fogo. */}
          <div className="jn-quadro jn-quadro--indique"><SecaoIndique /></div>

          <section className="jn-temas" id="hd-temas" aria-labelledby="ip-temas-titulo">
            <header className="jn-subcabeca">
              <h3 id="ip-temas-titulo">Treinar por tema</h3>
              <p>Um toque monta a sessão do tema. A névoa sai conforme você passa por ele.</p>
            </header>
            <ul className="jn-regioes">
              {temas.map((tema, i) => {
                const quantidade = contagens!.porTema[tema.slug] ?? 0
                const feitas = Math.min(quantidade, respondidasPorTema[tema.slug] ?? 0)
                const porcento = quantidade ? Math.round((feitas / quantidade) * 100) : 0
                return (
                  <li key={tema.slug}>
                    <a className={'jn-regiao' + (feitas > 0 ? '' : ' jn-regiao--nova')} href={href(`/treinar?areas=${AREAS_TREINO.join(',')}&temas=${tema.slug}`)}
                      style={{ '--nevoa': `${100 - Math.max(feitas > 0 ? 2 : 0, porcento)}%`, '--i': i } as CSSProperties}>
                      <span className="jn-regiao__nome">{tema.nome}</span>
                      <span className="jn-regiao__pct numerico">{feitas > 0 ? `${Math.max(1, porcento)}%` : 'Novo'}</span>
                      <span className="jn-regiao__trilho" aria-hidden="true"><span style={{ width: `${Math.max(feitas > 0 ? 2 : 0, porcento)}%` }} /></span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>

          {/* Depois do estudo do dia, não antes: a novidade não pode empurrar a ação principal para baixo. */}
          {cronogramaNoPainel && <div className="jn-quadro"><NovidadeSimulados plano={cronograma.plano} aoMudarPlano={cronograma.definirPlano} /></div>}
          {FLASHCARDS_NA_CAPA && (
            <a className="jn-torneio" href={href('/flashcards/cripta')}>
              <img src={recurso('pixel/inicio/atalho-cripta.png')} width={64} height={64} alt="" loading="lazy" decoding="async" />
              <span><strong>Torneio de Flashcards</strong><small>Os flashcards no modo jogo: chaves, rodadas e o seu nome no topo.</small></span>
              <Icone nome="direita" tamanho={18} />
            </a>
          )}

          <div className="jn-dupla" id="hd-assinante">
            <div className="jn-quadro"><CaixasAssinante /></div>
            <div className="jn-quadro"><VitrineAssinante /></div>
          </div>
          {!calculo && !cronograma.carregando && respondidasTotal < 30 && <div className="jn-quadro"><AteAProva total={indice!.total} conta={Boolean(conta)} /></div>}

          {/* O fim da página: a assinatura numa faixa curta e, embaixo, indicação e Instagram lado a lado. */}
          <div className="jn-fim">
            <div className="jn-quadro jn-quadro--faixa"><CartaoPlanos /></div>
            <PassagemNatal forma="presentes" />
            <ConviteInstagram />
          </div>
        </section>
      </>}
    </div>
    </NatalInicioProvider>
  )
}

/**
 * Flashcards na vitrine do visitante (beta público, 13/10/2026). Fala só em
 * flashcards (pedido do Tales, 13/10/2026): o nome Cripta só aparece dentro do
 * jogo; fora dele é "Flashcards" ou "Torneio de Flashcards". Para quem tem conta,
 * os mesmos destinos viram atalhos logo abaixo do painel.
 */
function QuadroFlashcards({ classe }: { classe: string }) {
  const id = classe.split(' ')[0] + '-titulo'
  return (
    <section className={`inicio-flash ${classe}`} aria-labelledby={id}>
      <picture className="inicio-flash__arte">
        <source media="(max-width: 52rem)" srcSet={recurso('flashcards/promo/capa-retrato.png')} />
        <img src={recurso('flashcards/promo/capa-larga.png')} alt="" width={520} height={330} loading="lazy" decoding="async" />
      </picture>
      <span className="inicio-flash__texto">
        <span className="inicio-flash__selo">Flashcards</span>
        {/* o quadro todo leva à central; os botões vão direto (pedido do Tales, 15/10/2026: nem todo mundo quer o jogo) */}
        <a className="inicio-flash__capa" href={href('/flashcards')}><strong id={id}>Conhecimento que evolui com você.</strong></a>
        <span className="inicio-flash__desc">Flashcards de Ortopedia, revisão espaçada e uma jornada para testar o que você sabe.</span>
        <span className="inicio-flash__botoes">
          <a className="botao botao--ouro inicio-flash__botao" href={href('/flashcards/biblioteca')}><Icone nome="livro" tamanho={16} /> Estudar flashcards</a>
          <a className="botao inicio-flash__botao inicio-flash__botao--jogo" href={href('/flashcards/cripta')}><Icone nome="raio" tamanho={16} /> Jogar o Torneio</a>
        </span>
        <a className="inicio-flash__crono" href={href('/flashcards/biblioteca?categoria=plano')}><Icone nome="rota" tamanho={15} /> Seguir o cronograma de hoje</a>
      </span>
    </section>
  )
}
