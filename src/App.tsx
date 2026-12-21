import { ehRotaDoJogo, lembrarFundo, rotaDoFundo } from './flashcards/fundo'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { EsperaPixel } from './componentes/EsperaPixel'
import { vigiarFilaZerada } from './conta/feitos'
import { navegar, rotaDe, usarRota, type Rota } from './util/rotas'
import { TrocaCronograma } from './componentes/TrocaCronograma'
import { carregadores } from './util/preCarga'
import { Cabecalho } from './componentes/Cabecalho'
import { Rodape } from './componentes/Rodape'
import { AvisoSite } from './componentes/AvisoSite'
import { AvisoArmazenamento } from './componentes/AvisoArmazenamento'
import { AvisoCofre } from './componentes/AvisoCofre'
import { HospedeConfirmacao } from './componentes/Confirmar'
import { EXIGIR_CONTA_PARA_QUESTOES, FLASHCARDS_LIBERADO, SITE } from './config'
import { usarConta } from './conta/ContextoConta'
import { contasDisponiveis } from './conta/supabase'
import { proximoPasso } from './conta/passosPerfil'
import { usarLeitura } from './estado/preferencias'
import { ErroDePagina } from './componentes/ErroDePagina'
import { ExigeConta } from './componentes/ExigeConta'
import { ConviteDiario } from './componentes/ConviteDiario'
import { AvisoCookies } from './componentes/AvisoCookies'
import { ESPECIALIDADE, rotaDisponivel, temRecurso } from './especialidade'
import { PortaoAcervo } from './ped/AcervoEmPreparo'
import { InicioPed } from './ped/InicioPed'
import { SobrePed } from './ped/SobrePed'

// Cada página é carregada apenas ao ser visitada. Além de reduzir o JavaScript
// inicial, isso evita baixar o acervo completo para rotas administrativas,
// termos, conta e planos. Os carregadores vêm de util/preCarga, que adianta o
// download quando o dedo chega num link ou o aparelho fica ocioso.
const AvisosConquistas = lazy(() => import('./conquistas/AvisosConquistas'))
const ConquistasDoDia = lazy(() => import('./eventos/ConquistasDoDia'))
const AvisoVideoNovo = lazy(() => import('./videoaulas/AvisoVideoNovo'))
const ConviteAssinar = lazy(() => import('./convite/ConviteAssinar'))
const CompletarPerfil = lazy(() => import('./componentes/CompletarPerfil'))

const Treinar = lazy(() => carregadores.Treinar().then(({ Treinar }) => ({ default: Treinar })))
const Sessao = lazy(() => carregadores.Sessao().then(({ Sessao }) => ({ default: Sessao })))
const Resumo = lazy(() => carregadores.Resumo().then(({ Resumo }) => ({ default: Resumo })))
const QuestaoDireta = lazy(() => carregadores.QuestaoDireta().then(({ QuestaoDireta }) => ({ default: QuestaoDireta })))
const Shorts = lazy(() => carregadores.Shorts().then(({ Shorts }) => ({ default: Shorts })))
const Contato = lazy(() => carregadores.Apoio().then(({ Contato }) => ({ default: Contato })))
const DadosLocais = lazy(() => carregadores.Apoio().then(({ DadosLocais }) => ({ default: DadosLocais })))
const NaoEncontrada = lazy(() => carregadores.Apoio().then(({ NaoEncontrada }) => ({ default: NaoEncontrada })))
const Sobre = lazy(() => carregadores.Apoio().then(({ Sobre }) => ({ default: Sobre })))
const Favoritas = lazy(() => carregadores.Favoritas().then(({ Favoritas }) => ({ default: Favoritas })))
const Bichos = lazy(() => carregadores.Bichos().then(({ Bichos }) => ({ default: Bichos })))
const CadernoErros = lazy(() => carregadores.CadernoErros().then(({ CadernoErros }) => ({ default: CadernoErros })))
const Progresso = lazy(() => carregadores.Progresso().then(({ Progresso }) => ({ default: Progresso })))
const Revisao = lazy(() => carregadores.Revisao().then(({ Revisao }) => ({ default: Revisao })))
const Ranking = lazy(() => carregadores.Ranking().then(({ Ranking }) => ({ default: Ranking })))
const RankingCripta = lazy(() => carregadores.RankingCripta().then(({ RankingCripta }) => ({ default: RankingCripta })))
const Conquistas = lazy(() => carregadores.Ranking().then(({ Conquistas }) => ({ default: Conquistas })))
const Termos = lazy(() => carregadores.Termos().then(({ Termos }) => ({ default: Termos })))
const CondicoesAssinatura = lazy(() => carregadores.CondicoesAssinatura().then(({ CondicoesAssinatura }) => ({ default: CondicoesAssinatura })))
const DireitosAutorais = lazy(() => carregadores.DireitosAutorais().then(({ DireitosAutorais }) => ({ default: DireitosAutorais })))
const Assinatura = lazy(() => carregadores.Assinatura().then(({ Assinatura }) => ({ default: Assinatura })))
const Conta = lazy(() => carregadores.Conta().then(({ Conta }) => ({ default: Conta })))
const DetalhesAssinatura = lazy(() => carregadores.DetalhesAssinatura().then(({ DetalhesAssinatura }) => ({ default: DetalhesAssinatura })))
const Emails = lazy(() => carregadores.Emails().then(({ Emails }) => ({ default: Emails })))
const SimuladoNacional = lazy(() => carregadores.SimuladoNacional().then(({ SimuladoNacional }) => ({ default: SimuladoNacional })))
const PlanoEstudo = lazy(() => carregadores.PlanoEstudo().then(({ PlanoEstudo }) => ({ default: PlanoEstudo })))
const TemasQueMaisCaem = lazy(() => carregadores.TemasQueMaisCaem().then(({ TemasQueMaisCaem }) => ({ default: TemasQueMaisCaem })))
const CronogramaMao = lazy(() => carregadores.CronogramaMao().then(({ CronogramaMao }) => ({ default: CronogramaMao })))
const PreviaGato = import.meta.env.DEV ? lazy(() => import('./paginas/dev/PreviaGato')) : null
const PreviaConquistas = import.meta.env.DEV ? lazy(() => import('./paginas/dev/PreviaConquistas')) : null
const PreviaConvite = import.meta.env.DEV ? lazy(() => import('./paginas/dev/PreviaConvite')) : null
const PreviaCoruja = import.meta.env.DEV ? lazy(() => import('./paginas/dev/PreviaCoruja')) : null
const Resumos = lazy(() => carregadores.Resumos().then(({ Resumos }) => ({ default: Resumos })))
const Indicar = lazy(() => carregadores.Indicar().then(({ Indicar }) => ({ default: Indicar })))
const ConviteRecebido = lazy(() => carregadores.Indicar().then(({ ConviteRecebido }) => ({ default: ConviteRecebido })))
const Ligas = lazy(() => carregadores.Ligas().then(({ Ligas }) => ({ default: Ligas })))
const Flashcards = lazy(() => carregadores.Flashcards().then(({ Flashcards }) => ({ default: Flashcards })))
const Videoaulas = lazy(() => carregadores.Videoaulas().then(({ Videoaulas }) => ({ default: Videoaulas })))
const Classificacoes = lazy(() => carregadores.Classificacoes().then(({ Classificacoes }) => ({ default: Classificacoes })))
const Atlas3D = lazy(() => carregadores.Atlas3D().then(({ Atlas }) => ({ default: Atlas })))
const Ultrassom = lazy(() => carregadores.Ultrassom().then(({ Ultrassom }) => ({ default: Ultrassom })))
// Calculadoras do Ped (src/ferramentas): o registro do nucleo/ e os motores só descem ao abrir a seção.
const Calculadoras = lazy(() => import('./ferramentas/Calculadoras').then(({ Calculadoras }) => ({ default: Calculadoras })))
const UltrassomHub = lazy(() => carregadores.UltrassomHub().then(({ UltrassomHub }) => ({ default: UltrassomHub })))
const BolinhaChatGPT = lazy(() => import('./componentes/BolinhaChatGPT').then(({ BolinhaChatGPT }) => ({ default: BolinhaChatGPT })))
const ConectarChatGPT = lazy(() => carregadores.ConectarChatGPT().then(({ ConectarChatGPT }) => ({ default: ConectarChatGPT })))
const AdminAssinaturas = lazy(() => carregadores.AdminAssinaturas().then(({ AdminAssinaturas }) => ({ default: AdminAssinaturas })))

const TITULOS: Record<string, string> = {
  // Igual ao <title> do index.html: o Google lê o título depois do JavaScript.
  '/': '',
  '/treinar': 'Montar sessão',
  '/shorts': 'Shorts',
  '/sessao': 'Respondendo',
  '/resumo': 'Resumo da sessão',
  '/sobre': 'O projeto',
  '/projeto': 'O projeto',
  '/contato': 'Suporte e contato',
  '/conta': 'Minha conta',
  '/conta/assinatura': 'Dados da assinatura',
  '/dados': 'Seu desempenho',
  '/favoritas': 'Suas favoritas',
  '/bichos': 'Sala dos bichos',
  '/erros': 'Caderno de erros',
  '/progresso': 'Progresso dos comentários',
  '/revisao': 'Sua revisão',
  '/ranking': 'Ranking',
  '/conquistas': 'Conquistas',
  '/termos': 'Termos de Uso e Privacidade',
  '/condicoes-assinatura': 'Condições da assinatura',
  '/direitos-autorais': 'Direitos autorais e retirada de conteúdo',
  '/assinatura': 'Planos',
  '/admin': 'Painel do administrador',
  '/admin/assinaturas': 'Painel do administrador',
  '/entrar': 'Entrar ou criar conta',
  '/emails': 'E-mails de conquistas',
  '/simulado-nacional': 'Simulado Nacional',
  '/plano-de-estudo': 'Cronograma',
  '/cronograma': 'Cronograma',
  '/ligas': 'Liga da residência',
  '/indicar': 'Indique e ganhe',
  '/temas-que-mais-caem': 'Temas que mais caem',
  '/resumos/frases': 'Frases que caem | Biblioteca',
  '/resumos': 'Biblioteca de resumos',
  '/flashcards': 'Flashcards',
  '/flashcards/desempenho': 'Desempenho nos flashcards',
  '/flashcards/cronograma': 'Cronograma de flashcards',
  '/flashcards/entrada': 'Torneio de Flashcards',
  '/flashcards/cripta': 'Torneio de Flashcards',
  '/flashcards/torre': 'Torre do Título',
  '/flashcards/biblioteca': 'Biblioteca de flashcards',
  '/ultrassom': 'Ultrassom',
  '/conectar-chatgpt': 'Conectar o ChatGPT',
  '/videos': 'Vídeos',
  '/calculadoras': 'Calculadoras',
}

/** O título da aba: "Página | Nome do site". A inicial e a página do projeto têm título próprio da especialidade. */
function tituloDaRota(caminho: string): string | null {
  if (!rotaDisponivel(caminho)) return `Página não encontrada | ${SITE.nome}`
  if (caminho === '/') return ESPECIALIDADE.tituloInicio
  if (caminho === '/sobre' || caminho === '/projeto') return `O projeto | ${SITE.nome}: ${ESPECIALIDADE.tituloProjeto}`
  const titulo = TITULOS[caminho]
  return titulo ? `${titulo} | ${SITE.nome}` : null
}

/** A página de uma rota (o App desenha a do site e, por cima, a do jogo). */
function paginaDaRota(rota: Rota): ReactNode {
  const [primeiro, segundo] = rota.segmentos
  // Recurso desligado nesta especialidade (especialidade/ped.ts): a rota não existe.
  if (!rotaDisponivel(rota.caminho)) return <NaoEncontrada />
  let pagina: ReactNode
  switch (primeiro) {
    case undefined:
      // No Ped, a inicial própria; com acervo no ar, ela mesma chama a página herdada.
      pagina = <InicioPed />
      break
    case 'treinar':
      // Sem `key` aqui: trocar a chave a cada filtro remonta a página inteira,
      // e a remontagem fecha o seletor de assuntos no meio da seleção.
      pagina = <Treinar consulta={rota.consulta} />
      break
    case 'sessao':
      pagina = <Sessao />
      break
    case 'resumo':
      pagina = <Resumo />
      break
    case 'questao':
      pagina = segundo ? <QuestaoDireta id={segundo} /> : <NaoEncontrada />
      break
    case 'shorts':
      pagina = <Shorts />
      break
    // Duas rotas para a mesma página: "sobre" é o endereço antigo, que
    // continua valendo, e "projeto" é como o site passou a chamá-la.
    case 'sobre':
    case 'projeto':
      pagina = ESPECIALIDADE.id === 'ped' ? <SobrePed /> : <Sobre />
      break
    case 'contato':
      pagina = <Contato consulta={rota.consulta} />
      break
    case 'conta':
      pagina = segundo === 'assinatura' ? <DetalhesAssinatura /> : <Conta consulta={rota.consulta} />
      break
    case 'dados':
      pagina = <DadosLocais />
      break
    case 'favoritas':
      pagina = <Favoritas />
      break
    case 'bichos':
      pagina = <Bichos />
      break
    case 'erros':
      pagina = <CadernoErros />
      break
    case 'progresso':
      pagina = <Progresso />
      break
    case 'revisao':
      pagina = <Revisao />
      break
    case 'ranking':
      // O ranking do torneio só existe com os flashcards ligados; sem eles, a aba cai no ranking comum.
      pagina = temRecurso('flashcards') && ['flashcards', 'cripta'].includes(rota.consulta.get('aba') ?? '') ? <RankingCripta /> : <Ranking />
      break
    case 'conquistas':
      pagina = <Conquistas escolher={rota.consulta?.get('escolher') === '1'} />
      break
    case 'termos':
      pagina = <Termos />
      break
    case 'condicoes-assinatura':
      pagina = <CondicoesAssinatura />
      break
    case 'direitos-autorais':
      pagina = <DireitosAutorais />
      break
    case 'assinatura':
      pagina = <Assinatura consulta={rota.consulta} />
      break
    case 'admin':
      // /admin/assinaturas era o endereço antigo do painel e continua valendo.
      pagina = !segundo || segundo === 'assinaturas' ? <AdminAssinaturas consulta={rota.consulta} /> : <NaoEncontrada />
      break
    case 'emails':
      pagina = <Emails consulta={rota.consulta} />
      break
    case 'entrar':
      pagina = <Conta consulta={rota.consulta} />
      break
    case 'simulado-nacional':
      pagina = <SimuladoNacional consulta={rota.consulta} />
      break
    case 'cronograma':
    case 'plano-de-estudo':
      pagina = <div className="empilha-2">{temRecurso('cronogramaMao') && <TrocaCronograma atual="ortopedia" />}<PlanoEstudo /></div>
      break
    // Cronograma de Cirurgia da Mão (27/10/2026): ingresso e título, cada um com o seu plano.
    case 'cronograma-mao':
      pagina = <CronogramaMao key={rota.consulta.get('prova') ?? ''} consulta={rota.consulta} />
      break
    case 'temas-que-mais-caem':
      pagina = <TemasQueMaisCaem consulta={rota.consulta} />
      break
    // O Resumão virou adendo da Biblioteca (16/10/2026): o endereço antigo leva às frases.
    case 'resumao':
      pagina = <Redirecionar destino={`/resumos/frases${rota.consulta.toString() ? `?${rota.consulta}` : ''}`} />
      break
    // Biblioteca de resumos (16/10/2026), com as frases que caem (antigo Resumão) em #/resumos/frases.
    case 'resumos':
      pagina = <Resumos segmentos={rota.segmentos} consulta={rota.consulta} />
      break
    // Painéis de prévia (gato da espera e carta de convite em #/dev/convite): só em desenvolvimento (fora do pacote publicado).
    case 'dev':
      if (segundo === 'conquistas' && PreviaConquistas) pagina = <Suspense fallback={null}><PreviaConquistas key={rota.consulta.toString()} /></Suspense>
      else if (segundo === 'convite' && PreviaConvite) pagina = <Suspense fallback={null}><PreviaConvite /></Suspense>
      else if (segundo === 'coruja' && PreviaCoruja) pagina = <Suspense fallback={null}><PreviaCoruja key={rota.consulta.toString()} /></Suspense>
      else if (PreviaGato) pagina = <Suspense fallback={null}><PreviaGato /></Suspense>
      else pagina = <NaoEncontrada />
      break
    case 'indicar':
      pagina = <Indicar />
      break
    case 'convite':
      pagina = segundo ? <ConviteRecebido codigo={segundo.toUpperCase()} /> : <Indicar />
      break
    case 'ligas':
      pagina = <Ligas key={rota.consulta.toString()} consulta={rota.consulta} />
      break
    case 'flashcards':
      pagina = FLASHCARDS_LIBERADO ? <Flashcards secao={segundo} /> : <NaoEncontrada />
      break
    // Vídeos (30/11/2026): a videoteca e, com o slug, a página do vídeo.
    case 'videos':
      pagina = <Videoaulas segmentos={rota.segmentos} consulta={rota.consulta} />
      break
    // Classificações (08/12/2026): o índice e, com o id, a página da classificação (o título vem da própria página).
    case 'classificacoes':
      pagina = <Classificacoes segmentos={rota.segmentos} />
      break
    // Atlas Ortopédico 3D (25/10/2026): pop-up por cima do site, como os flashcards; fechar volta à página de origem.
    case 'atlas':
      pagina = <Atlas3D segmentos={rota.segmentos} consulta={rota.consulta} aoFechar={() => navegar(rotaDoFundo('/'), true)} />
      break
    // Ultrassom (03/12/2026): sem região, a página de entrada (04/12/2026), uma página normal; com região, o simulador por cima.
    // Ped Questões no ChatGPT (11/12/2026): consentimento do login do app (docs/chatgpt/BRAINSTORM.md).
    case 'conectar-chatgpt':
      pagina = <ConectarChatGPT consulta={rota.consulta} />
      break
    case 'calculadoras':
      pagina = <Calculadoras segmentos={rota.segmentos} />
      break
    case 'ultrassom':
      pagina = segundo
        ? <Ultrassom segmentos={rota.segmentos} aoFechar={() => navegar(rotaDoFundo('/ultrassom'), true)} />
        : <UltrassomHub />
      break
    default:
      pagina = <NaoEncontrada />
  }

  // Páginas que mostram questões: por enquanto, só com conta (ver config.ts).
  // A questão avulsa (#/questao/ID) fica aberta: é para onde as páginas
  // públicas do Google levam; responder pede a conta ali mesmo.
  if (['treinar', 'sessao', 'resumo', 'favoritas', 'erros', 'revisao', 'simulado-nacional'].includes(primeiro ?? '') || ehJogo(rota)) {
    pagina = <ExigeConta caminho={rota.caminho + (rota.consulta.toString() ? `?${rota.consulta}` : '')} sobre={ehJogo(rota) ? 'flashcards' : 'questoes'}>{pagina}</ExigeConta>
  }

  // Páginas que só fazem sentido com questões no ar: sem acervo, o estado "em preparo" no lugar.
  const nomeDaPagina = PAGINAS_DO_ACERVO[primeiro ?? '']
  if (nomeDaPagina !== undefined) pagina = <PortaoAcervo pagina={nomeDaPagina}>{pagina}</PortaoAcervo>

  return pagina
}

/** Páginas que dependem do acervo, com o nome usado no estado vazio ("O cronograma abre junto com..."). */
const PAGINAS_DO_ACERVO: Readonly<Record<string, string>> = {
  treinar: 'O treino', sessao: 'O treino', resumo: 'O resumo da sessão', questao: 'A questão', revisao: 'A revisão',
  favoritas: 'A lista de favoritas', erros: 'O caderno de erros', cronograma: 'O cronograma', 'plano-de-estudo': 'O cronograma',
  dados: 'O desempenho', progresso: 'O progresso dos comentários', 'temas-que-mais-caem': 'A lista de temas que mais caem',
  resumos: 'A biblioteca de resumos', resumao: 'A biblioteca de resumos', flashcards: 'Os flashcards', 'simulado-nacional': 'O simulado',
}

/** Rotas do jogo dos flashcards: abrem como pop-up por cima do site. */
function ehJogo(rota: Rota) {
  return rotaDisponivel(rota.caminho) && ehRotaDoJogo(rota.segmentos)
}

export function App() {
  const [encontrosProntos, prepararEncontros] = useState(false)
  useEffect(() => { const t = setTimeout(() => prepararEncontros(true), 2500); return () => clearTimeout(t) }, [])
  const rota = usarRota()
  const [primeiro, segundo] = rota.segmentos
  const { densidade, fonte } = usarLeitura()

  // Emblemas "Fila zerada": observa as respostas e marca o dia em que a revisão zerou.
  useEffect(() => vigiarFilaZerada(), [])

  useEffect(() => {
    document.title =
      tituloDaRota(rota.caminho) ??
      (primeiro === 'questao' && segundo
        ? `Questão ${segundo} | ${SITE.nome}`
        : primeiro === 'ultrassom' && segundo
          ? `Ultrassom | ${SITE.nome}`
          : primeiro === 'classificacoes' && segundo
            ? document.title
            : `${SITE.nome}`)
  }, [rota.caminho, primeiro, segundo])

  const { sessao } = usarConta()
  const jogo = ehJogo(rota)
  // sem conta, o convite para criar a conta aparece na própria página, não num pop-up por baixo do site
  const barrado = jogo && EXIGIR_CONTA_PARA_QUESTOES && contasDisponiveis && !sessao
  // Atlas 3D e ultrassom: pop-ups por cima da última página do site.
  const atlas = rotaDisponivel(rota.caminho) && (primeiro === 'atlas' || (primeiro === 'ultrassom' && !!segundo))
  const popup = (jogo && !barrado) || atlas
  // fora do jogo, a página atual vira o fundo do pop-up; dentro dele, o fundo é a última página do site
  const textoRota = rota.caminho + (rota.consulta.toString() ? `?${rota.consulta}` : '')
  if (!jogo && !atlas) lembrarFundo(textoRota)
  const fundo = popup ? rotaDe(rotaDoFundo(atlas ? '/' : undefined)) : rota
  const pagina = paginaDaRota(popup && (ehJogo(fundo) || fundo.segmentos[0] === 'atlas' || (fundo.segmentos[0] === 'ultrassom' && !!fundo.segmentos[1])) ? rotaDe(atlas ? '/' : '/flashcards') : fundo)
  const sobreposto = popup ? paginaDaRota(rota) : null

  // Abrir o pop-up e fechá-lo de volta para a mesma página não mexe na rolagem; ir para outra página começa do topo.
  // Mudar só a consulta da mesma página (os filtros do Treinar vão para o endereço) também não mexe:
  // no celular, cada caixa marcada levava a página de volta ao topo (relato do Tales, 14/10/2026).
  const jogoAntes = useRef(false)
  const fundoAoAbrir = useRef<string | null>(null)
  const caminhoAntes = useRef<string | null>(null)
  useEffect(() => {
    if (popup && !jogoAntes.current) fundoAoAbrir.current = rotaDoFundo()
    const outraPagina = jogoAntes.current ? textoRota !== fundoAoAbrir.current : rota.caminho !== caminhoAntes.current
    if (!popup && outraPagina) window.scrollTo({ top: 0, behavior: 'auto' })
    if (!popup) caminhoAntes.current = rota.caminho
    jogoAntes.current = popup
  }, [textoRota, popup, rota.caminho])
  const [primeiroFundo] = fundo.segmentos

  const estreita = ['sessao', 'questao'].includes(primeiroFundo ?? '')
  // Crachá do perfil no topo, para quem tem conta e ainda tem algo a responder; fora de
  // onde a pessoa está respondendo, pagando ou já editando a conta.
  // Depois de montado, fica até o fim da visita: a última resposta completa o perfil e ele ainda agradece.
  const crachaNestaVisita = useRef<string | null>(null)
  if (sessao && contasDisponiveis && proximoPasso(sessao.user.user_metadata) !== null) crachaNestaVisita.current = sessao.user.id
  const comCracha = !!sessao && crachaNestaVisita.current === sessao.user.id
    && !['sessao', 'resumo', 'questao', 'admin', 'conta', 'entrar', 'termos', 'condicoes-assinatura', 'assinatura', 'simulado-nacional', 'emails'].includes(primeiroFundo ?? '')
    // Na página inicial, o crachá fica no nível do progresso (Inicio.tsx), para o cenário abrir a página.
    && (primeiroFundo ?? '') !== ''

  // Painel do administrador 3.0 (01/11/2026): casca própria em tela inteira, sem o cabeçalho, os avisos e o rodapé do site.
  if (primeiroFundo === 'admin' && !sobreposto) return <ErroDePagina caminho={rota.caminho}><Suspense fallback={<EsperaPixel />}>{pagina}</Suspense></ErroDePagina>

  return (
    <div className={`pagina pagina--${densidade}`} style={{ fontSize: `${fonte}%` }}>
      {/* Roteamento por hash: o href puro trocaria a rota. O clique só leva o foco ao conteúdo (01/12/2026). */}
      <a className="pular-para-conteudo" href="#conteudo-principal" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo-principal')?.focus() }}>
        Pular para o conteúdo
      </a>
      <Cabecalho caminho={fundo.caminho} />
      {primeiroFundo !== 'sessao' && <AvisoSite />}
      {/* Termos atualizados: fora da resposta de questões, do painel e de Minha conta (que mostra o aviso no corpo). */}
      <AvisoArmazenamento />
      <AvisoCofre />
      <main className="principal" id="conteudo-principal" tabIndex={-1}>
        <div className={'conteudo' + (estreita ? ' conteudo--estreito' : '')}>
          {comCracha && <Suspense fallback={null}><CompletarPerfil /></Suspense>}
          <ErroDePagina caminho={rota.caminho}>
          <Suspense fallback={<EsperaPixel />}>
            {pagina}
          </Suspense>
          </ErroDePagina>
        </div>
      </main>
      {sobreposto && <ErroDePagina caminho={rota.caminho}><Suspense fallback={<div className="espera-jogo"><EsperaPixel rotulo="Abrindo o jogo" /></div>}>{sobreposto}</Suspense></ErroDePagina>}
      {/* Modo foco: respondendo (sessão ou questão avulsa) nada abaixo da
          questão; o painel do administrador é ferramenta, sem rodapé do site. */}
      {/* Na página inicial, o convite do Instagram fecha a galeria (ConviteInstagram em inicio/jornada). */}
      {!['sessao', 'resumo', 'questao', 'admin', 'shorts'].includes(primeiroFundo ?? '') && <Rodape comInstagram={primeiroFundo === 'projeto' || primeiroFundo === 'sobre'} />}
      {/* Bolinha do ChatGPT (docs/chatgpt/BOLINHA.md): na rota de verdade, também por cima do fundo da sessão. */}
      {sessao && temRecurso('chatgpt') && <Suspense fallback={null}><BolinhaChatGPT primeiro={primeiro} /></Suspense>}
      {temRecurso('indicacao') && <ConviteDiario caminho={rota.caminho} />}
      <AvisoCookies />
      <HospedeConfirmacao />
      {encontrosProntos && <Suspense fallback={null}>{sessao && temRecurso('conquistas') && <AvisosConquistas />}{temRecurso('eventosSazonais') && <ConquistasDoDia />}</Suspense>}
      {encontrosProntos && temRecurso('planos') && <Suspense fallback={null}><ConviteAssinar caminho={rota.caminho} /></Suspense>}
      {/* O "Avise-me" dos vídeos: avisa quando sai o vídeo pedido (01/12/2026). */}
      {encontrosProntos && sessao && temRecurso('videoaulas') && <Suspense fallback={null}><AvisoVideoNovo caminho={rota.caminho} /></Suspense>}
    </div>
  )
}

/** Endereço antigo que mudou de lugar: troca a rota sem deixar o antigo no histórico. */
function Redirecionar({ destino }: { destino: string }) {
  useEffect(() => { navegar(destino, true) }, [destino])
  return null
}
