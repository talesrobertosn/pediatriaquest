import { definirQuestaoNaTela } from '../chatgpt/bolinha'
import { CHAVE_RESPONDIDAS } from '../estado/sessao'
import { usarArmazenado } from '../estado/usarArmazenado'
import { dominada, INTERVALOS, type RegistroQuestao } from '../estado/revisao'
import { TextoEditorial, TextoEmLinha, Referencias } from './TextoEditorial'
import { NotasQuestao } from './NotasQuestao'
import { AvaliarComentario } from './AvaliarComentario'
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ContextoConta } from '../conta/ContextoConta'
import { primeiroNome } from './Cabecalho'
import type { ComentarioIA, Letra, Questao, Resposta } from '../dados/tipos'
import { ROTULO_DIFICULDADE } from '../dados/tipos'
import { DESCRICAO_PROVA, ROTULO_SIMULADOS, daProva, rotuloProva } from '../config'
import { FiguraAmpliavel } from './FiguraAmpliavel'
import { href } from '../util/rotas'
import { EstrelaCheia, Icone } from './Icone'
import { usarEtiquetas } from '../estado/preferencias'
import { usarComentarioIA } from '../dados/comentarios'
import { urlImagem } from '../dados/edicoes'
import { usarIndice } from '../dados/usarIndice'
import { RelatarErro } from './RelatarErro'
import { EditarQuestaoAdmin } from './EditarQuestaoAdmin'
import { ComoATurma, pessoas, usarTurmaNasAlternativas } from './ComoATurma'
import { usarTempoVisivel } from '../util/tempoVisivel'
import { EstudarAssunto } from '../biblioteca/EstudarAssunto'
import { VerNoAtlas } from '../atlas3d/ui/VerNoAtlas'
import { FonteComentario } from './FonteComentario'
import { semEco } from './ecoAlternativa'
import { permutarQuestao } from '../dados/provaNacional'
import { letraExibida, letraGuardada, reordenarComentario } from '../dados/ordemAlternativas'
import { usarLetrasAcervo } from '../dados/letrasAcervo'
import { VideoDoTema } from '../videoaulas/VideoDoTema'
import { ClassificacaoCitada } from '../classificacoes/ClassificacaoCitada'
import '../estilos/paginas/CartaoQuestao.css'
import './revisao/ResultadoRevisao.css'

interface Props {
  questao: Questao
  numero?: number
  total?: number
  resposta?: Resposta
  riscadas: Letra[]
  favorita: boolean
  marcadaRevisao: boolean
  // A confiança é obrigatória de propósito: quando era opcional, os dois
  // pontos de chamada esqueceram de repassá-la e toda resposta virava
  // "seguro" no silêncio do valor padrão. O compilador agora cobra.
  aoResponder: (letra: Letra | null, correta: boolean | null, segundos: number, confianca: 'seguro' | 'duvida' | 'chute', ordemExibida?: string | null) => void | Promise<void>
  aoRiscar: (letra: Letra) => void
  aoFavoritar: () => void
  aoRevisar: () => void
  aoAvancar?: () => void
  atalhosAtivos?: boolean
  /**
   * Em simulado fica falso: a resposta é registrada, mas o gabarito só aparece
   * no fim. Enquanto isso a alternativa continua trocável, como numa prova.
   */
  revelarResposta?: boolean
  /**
   * Separa o tempo acumulado de cada questão por sessão (o id da sessão):
   * voltar a uma questão continua o relógio dela, e a mesma questão em outra
   * sessão começa do zero.
   */
  chaveTempo?: string
  /**
   * "Próxima questão" no pé do cartão, depois do comentário e das anotações:
   * quem leu até o fim não precisa rolar de volta para a barra da sessão. O
   * cartão não navega sozinho; o botão só aparece quando a página passa esta
   * função, e só depois de responder (ou em simulado, onde o gabarito espera).
   */
  aoProxima?: () => void
  /** Texto do botão; o padrão é "Próxima questão" (ex.: "Ver o resultado" na última). */
  rotuloProxima?: string
  /**
   * Prova do Simulado Nacional: a ordem das alternativas da edição ('CADB': a letra nova A
   * mostra a original C). As letras que o cartão mostra e devolve em aoResponder são as novas.
   */
  permutacao?: string | null
  /**
   * Revisão com as alternativas embaralhadas (dados/ordemAlternativas.ts): a ordem da tela,
   * no mesmo formato da `permutacao`. Diferente dela, tudo o que entra e sai do cartão
   * (resposta, riscadas, aoResponder, aoRiscar) continua na letra ORIGINAL: o cartão traduz.
   * A pessoa pode voltar à ordem da prova pelo aviso acima das alternativas.
   */
  ordemRevisao?: string | null
  /**
   * Prova do Simulado Nacional em andamento: sem id, link, "copiar link", prova e ano,
   * anotações e histórico da questão (nada que leve ao gabarito ou à questão avulsa).
   */
  modoProva?: boolean
  recuperacaoAtiva?: boolean
}

export function CartaoQuestao({ questao: questaoDoAcervo, permutacao, ordemRevisao, resposta, riscadas, aoResponder, aoRiscar, ...resto }: Props) {
  // "Ver na ordem da prova" vale só para esta questão, nesta visita.
  const [naOrdemDaProva, definirNaOrdemDaProva] = useState(false)
  useEffect(() => definirNaOrdemDaProva(false), [questaoDoAcervo.id, ordemRevisao])
  const revisao = !permutacao && ordemRevisao && !naOrdemDaProva ? ordemRevisao : null
  const ordem = permutacao ?? revisao
  // Com a permutação, o cartão inteiro trabalha com a questão na ordem da tela.
  const questao = useMemo(() => (ordem ? permutarQuestao(questaoDoAcervo, ordem) : questaoDoAcervo), [questaoDoAcervo, ordem])
  // Na revisão embaralhada o que vem de fora está na letra original: traduz na entrada e na saída.
  const respostaExibida = useMemo(
    () => (revisao && resposta?.escolhida ? { ...resposta, escolhida: letraExibida(revisao, resposta.escolhida) as Letra } : resposta),
    [revisao, resposta],
  )
  const riscadasExibidas = useMemo(() => (revisao ? riscadas.map((l) => letraExibida(revisao, l) as Letra) : riscadas), [revisao, riscadas])
  const responder: Props['aoResponder'] = (letra, correta, segundos, confianca) =>
    aoResponder(revisao && letra ? (letraGuardada(revisao, letra) as Letra) : letra, correta, segundos, confianca, revisao)
  const riscar = (letra: Letra) => aoRiscar(revisao ? (letraGuardada(revisao, letra) as Letra) : letra)
  const aviso = !permutacao && ordemRevisao ? { embaralhada: !naOrdemDaProva, alternar: () => definirNaOrdemDaProva((v) => !v) } : null
  return (
    <CartaoQuestaoExibida
      questao={questao}
      resposta={respostaExibida}
      riscadas={riscadasExibidas}
      aoResponder={responder}
      aoRiscar={riscar}
      ordemExibida={ordem}
      avisoOrdem={aviso}
      {...resto}
    />
  )
}

function CartaoQuestaoExibida({
  questao,
  numero,
  total,
  resposta,
  riscadas,
  favorita,
  marcadaRevisao,
  aoResponder,
  aoRiscar,
  aoFavoritar,
  aoRevisar,
  aoAvancar,
  atalhosAtivos = true,
  recuperacaoAtiva = false,
  revelarResposta = true,
  chaveTempo = '',
  aoProxima,
  rotuloProxima = 'Próxima questão',
  modoProva = false,
  ordemExibida = null,
  avisoOrdem = null,
}: Omit<Props, 'permutacao' | 'ordemRevisao'> & {
  /** A ordem em que a questão está na tela (Simulado Nacional ou revisão), para traduzir comentário e turma. */
  ordemExibida?: string | null
  avisoOrdem?: { embaralhada: boolean; alternar: () => void } | null
}) {
  const [alternativasReveladas, definirAlternativasReveladas] = useState(false)
  useEffect(() => definirAlternativasReveladas(false), [questao.id])
  const aguardandoLembrar = recuperacaoAtiva && !alternativasReveladas && !resposta && questao.tipo !== 'dissertativa'
  const inspiracao = inspiracaoDe(questao)
  const [escolhida, definirEscolhida] = useState<Letra | null>(null)
  // Lido uma vez e atualizado por evento: antes eram dois JSON.parse do histórico
  // inteiro a cada render (a cada segundo no simulado, por causa do cronômetro).
  const [respondidasTodas] = usarArmazenado<Record<string, RegistroQuestao>>(CHAVE_RESPONDIDAS, {})
  const [confianca, definirConfianca] = useState<'seguro' | 'duvida' | 'chute'>('seguro')
  const [copiado, definirCopiado] = useState(false)
  const [menuGrifo, definirMenuGrifo] = useState<{ x: number; y: number } | null>(null)
  const [grifos, definirGrifos] = useState<Array<{ left: number; top: number; width: number; height: number }>>([])
  const [modoLeitura, definirModoLeitura] = useState(false)
  const [ultimaAcao, definirUltimaAcao] = useState<{ tipo: 'favorito' | 'revisao' | 'risco'; letra?: Letra } | null>(null)
  // Só o tempo com a página visível, somado por questão na sessão.
  const segundosNaQuestao = usarTempoVisivel(`${chaveTempo}:${questao.id}`)
  const areaDaQuestao = useRef<HTMLElement>(null)
  const grifoRecente = useRef(false)
  const ponteiro = useRef<{ tipo: string; x: number; y: number; moveu: boolean }>({ tipo: '', x: 0, y: 0, moveu: false })
  const selecaoParaGrifo = useRef<Range | null>(null)
  const respondida = !!resposta
  // Bolinha do ChatGPT: avisa qual questão já respondida está na tela (antes de responder, nada).
  useEffect(() => {
    if (!respondida) return
    definirQuestaoNaTela({ id: questao.id, tema: questao.tema, acertou: resposta?.correta ?? null,
      // Com as alternativas embaralhadas, a letra da tela volta para a da prova: é a que o ChatGPT recebe.
      marcada: resposta?.escolhida ? letraGuardada(ordemExibida, resposta.escolhida) : null })
    return () => definirQuestaoNaTela(null)
  }, [respondida, questao.id, questao.tema, resposta?.correta, resposta?.escolhida, ordemExibida])
  const dissertativa = questao.tipo === 'dissertativa'
  // Na dissertativa, a resposta esperada aparece antes da autoavaliação; só depois ela é registrada.
  const [revelada, definirRevelada] = useState(false)
  const [textoDissertativa, definirTextoDissertativa] = useState('')
  const mostrarGabarito = (respondida || (dissertativa && revelada)) && revelarResposta
  const marcada = escolhida ?? resposta?.escolhida ?? null
  const travada = mostrarGabarito
  // Assinante: a porcentagem da turma aparece embaixo de cada alternativa, sem caixa à parte.
  const turma = usarTurmaNasAlternativas(questao, mostrarGabarito && respondida && !modoLeitura && !dissertativa, ordemExibida)
  // O primeiro nome da pessoa no aviso do resultado, como nos e-mails. Sem nome, a frase funciona sem ele.
  const nome = primeiroNome(useContext(ContextoConta)?.sessao?.user.user_metadata?.nome)

  useEffect(() => {
    definirEscolhida(null)
    definirConfianca('seguro')
    definirCopiado(false)
    definirModoLeitura(false)
    definirUltimaAcao(null)
    definirGrifos([])
    definirMenuGrifo(null)
    definirRevelada(false)
    definirTextoDissertativa(lerRascunho(questao.id))
  }, [questao.id])

  // A ordem mudou (ver na ordem da prova, ou de volta): a mesma letra agora é outra alternativa.
  useEffect(() => definirEscolhida(null), [ordemExibida])

  const letrasDisponiveis = useMemo(
    () => questao.alternativas.map((a) => a.letra),
    [questao.alternativas],
  )

  const [enviando, definirEnviando] = useState(false)
  const [erroEnvio, definirErroEnvio] = useState('')
  // Errou agora (não ao rever uma questão já respondida): a página rola até o começo do comentário.
  const [errouAgora, definirErrouAgora] = useState(false)
  // Respondeu agora (não ao rever): o resultado entra com um pequeno movimento de acerto ou de erro.
  const [respondeuAgora, definirRespondeuAgora] = useState(false)
  useEffect(() => { definirErrouAgora(false); definirRespondeuAgora(false) }, [questao.id])
  async function confirmar(letra: Letra) {
    if (travada || enviando) return
    definirErroEnvio('')
    const correta = questao.anulada || !questao.gabarito ? null : letra === questao.gabarito
    const segundos = segundosNaQuestao()
    definirEnviando(true)
    try { await aoResponder(letra, correta, segundos, confianca); definirRespondeuAgora(true); if (correta === false) definirErrouAgora(true) }
    catch (erro) {
      // Nunca falhar em silêncio: o que der errado aparece embaixo do botão.
      definirErroEnvio(erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro))
    }
    finally { definirEnviando(false) }
  }

  /**
   * Autoavaliação da dissertativa. Vira uma resposta como as outras para a
   * revisão espaçada: "acertei" é acerto seguro, "em parte" é acerto com
   * dúvida (volta antes) e "errei" volta hoje.
   */
  async function autoavaliar(nota: 'acertei' | 'parcial' | 'errei') {
    if (respondida || enviando) return
    definirErroEnvio('')
    const segundos = segundosNaQuestao()
    definirEnviando(true)
    // Sem letra: antes ia 'A', que aparecia como "Você marcou A" no caderno e
    // contava na estatística de "como a turma respondeu".
    try { await aoResponder(null, nota !== 'errei', segundos, nota === 'parcial' ? 'duvida' : 'seguro') }
    catch (erro) { definirErroEnvio(erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro)) }
    finally { definirEnviando(false) }
  }

  /** Em simulado marcar já registra; no treino comum ainda passa pelo botão. */
  function escolher(letra: Letra, origem: 'ponteiro' | 'teclado' = 'teclado') {
    if (travada) return
    if (grifoRecente.current) return
    const selecao = window.getSelection()
    if (selecao && !selecao.isCollapsed) {
      // Arrastar o mouse sobre uma alternativa é leitura/grifo, não uma
      // resposta. Toque é sempre resposta: no Chrome do Android sobra texto
      // selecionado com facilidade (toque um pouco mais longo, "Tocar para
      // pesquisar", seleção de outra questão) e isso travava a escolha.
      const arrasto = origem === 'ponteiro' && ponteiro.current.tipo === 'mouse' && ponteiro.current.moveu
      if (arrasto) { atualizarSelecao(); return }
      selecao.removeAllRanges()
      definirMenuGrifo(null)
    }
    definirEscolhida(letra)
    if (!revelarResposta) confirmar(letra)
  }

  const { mostrarEtiquetas, alternarEtiquetas } = usarEtiquetas()
  const { indice } = usarIndice()
  const { comentario: comentarioCarregado, carregando: carregandoIA, falhou: falhouIA, tentar: tentarIA } = usarComentarioIA(
    questao,
    indice,
    mostrarGabarito,
  )
  // Foto posta pelo administrador no pé da questão: aparece na hora, sem recarregar.
  const [comentarioAdmin, definirComentarioAdmin] = useState<{ id: string; c: ComentarioIA } | null>(null)
  const comentarioDoAcervo = comentarioAdmin?.id === questao.id && comentarioCarregado ? comentarioAdmin.c : comentarioCarregado
  // Alternativas em outra ordem: o comentário acompanha (letras citadas e análise de cada uma).
  const letrasAcervo = usarLetrasAcervo()
  const reordenado = useMemo(
    () => (ordemExibida && comentarioDoAcervo ? reordenarComentario(comentarioDoAcervo, ordemExibida, letrasAcervo?.refs[questao.id]) : null),
    [ordemExibida, comentarioDoAcervo, letrasAcervo, questao.id],
  )
  const comentarioIA = reordenado?.comentario ?? comentarioDoAcervo

  useEffect(() => {
    if (!atalhosAtivos || aguardandoLembrar) return
    function aoTeclar(evento: KeyboardEvent) {
      const alvo = evento.target as HTMLElement | null
      if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return
      if (evento.metaKey || evento.ctrlKey || evento.altKey) return

      const posicao = Number(evento.key) - 1
      if (Number.isInteger(posicao) && posicao >= 0 && posicao < letrasDisponiveis.length) {
        evento.preventDefault()
        const letra = letrasDisponiveis[posicao]
        if (travada) return
        if (evento.shiftKey) aoRiscar(letra)
        else escolher(letra)
        return
      }

      if (evento.key === 'Enter') {
        evento.preventDefault()
        if (!travada && revelarResposta && escolhida) confirmar(escolhida)
        else aoAvancar?.()
        return
      }

      const tecla = evento.key.toLowerCase()
      // Confiança pelo teclado (S, D, C), só antes de confirmar; L alterna o modo leitura depois.
      const porTecla = ({ s: 'seguro', d: 'duvida', c: 'chute' } as const)[tecla as 's' | 'd' | 'c']
      if (porTecla && !evento.shiftKey) {
        if (travada || !revelarResposta || dissertativa) return
        evento.preventDefault()
        definirConfianca(porTecla)
        return
      }
      if (tecla === 'l' && !evento.shiftKey) {
        if (!mostrarGabarito) return
        evento.preventDefault()
        definirModoLeitura((atual) => !atual)
        return
      }
      if (tecla === 'f') {
        evento.preventDefault()
        aoFavoritar()
      } else if (tecla === 'r') {
        evento.preventDefault()
        aoRevisar()
      } else if (tecla === 'e') {
        evento.preventDefault()
        alternarEtiquetas()
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  })

  async function copiarLink() {
    const url = window.location.href.split('#')[0] + href(`/questao/${questao.id}`)
    try {
      await navigator.clipboard.writeText(url)
      definirCopiado(true)
      window.setTimeout(() => definirCopiado(false), 2500)
    } catch {
      window.prompt('Copie o link desta questão:', url)
    }
  }

  /** O grifo é deliberadamente só visual: não escreve em localStorage e some no F5. */
  function atualizarSelecao() {
    const selecao = window.getSelection()
    if (selecao && !selecao.isCollapsed && areaDaQuestao.current?.contains(selecao.anchorNode)) {
      const faixa = selecao.getRangeAt(0).cloneRange()
      const retangulo = faixa.getBoundingClientRect()
      selecaoParaGrifo.current = faixa
      definirMenuGrifo({ x: retangulo.left + retangulo.width / 2, y: Math.max(8, retangulo.top - 10) })
    } else {
      selecaoParaGrifo.current = null
      definirMenuGrifo(null)
    }
  }

  function grifarSelecao() {
    const faixa = selecaoParaGrifo.current
    if (!faixa) return
    // Fecha primeiro; no próximo quadro o React já terminou de atualizar o
    // menu e o mark não será removido por uma reconciliação da interface.
    definirMenuGrifo(null)
    selecaoParaGrifo.current = null
    window.requestAnimationFrame(() => aplicarGrifo(faixa))
  }

  function aplicarGrifo(faixa: Range) {
    const caixa = areaDaQuestao.current?.getBoundingClientRect()
    if (!caixa) return
    const linhas = [...faixa.getClientRects()].map((r) => ({
      left: r.left - caixa.left,
      top: r.top - caixa.top,
      width: r.width,
      height: r.height,
    })).filter((r) => r.width > 0 && r.height > 0)
    if (linhas.length) definirGrifos((atuais) => [...atuais, ...linhas])
    window.getSelection()?.removeAllRanges()
    grifoRecente.current = true
    window.setTimeout(() => { grifoRecente.current = false }, 0)
  }
  function executarAcao(tipo: 'favorito' | 'revisao' | 'risco', letra?: Letra) {
    if (tipo === 'favorito') aoFavoritar()
    if (tipo === 'revisao') aoRevisar()
    if (tipo === 'risco' && letra) aoRiscar(letra)
    definirUltimaAcao({ tipo, letra })
  }
  function desfazerUltimaAcao() {
    const acao = ultimaAcao
    if (!acao) return
    if (acao.tipo === 'favorito') aoFavoritar()
    if (acao.tipo === 'revisao') aoRevisar()
    if (acao.tipo === 'risco' && acao.letra) aoRiscar(acao.letra)
    definirUltimaAcao(null)
  }

  const semGabarito = !questao.gabarito && !questao.anulada && questao.tipo !== 'dissertativa'
  const registroDaQuestao = respondidasTodas[questao.id]
  const historicoDaQuestao = registroDaQuestao?.historico ?? []
  // Etiquetas de assunto adiantam a resposta; quando escondidas, voltam junto
  // com o gabarito, que é quando elas servem para estudar em vez de entregar.
  const etiquetasVisiveis = mostrarEtiquetas || mostrarGabarito

  return (
    <article className="cartao questao-impressa qz-cartao" aria-label={`Questão ${numero ?? ''}`} ref={areaDaQuestao} onMouseUp={atualizarSelecao}>
      {grifos.map((r, i) => <span key={i} className="grifo-overlay" style={{ left: r.left, top: r.top, width: r.width, height: r.height }} aria-hidden="true" />)}
      <div className="cartao__corpo">
        <div className="qz-topo">
          <div className="qz-topo__info">
            {numero && total ? <h1 className="qz-numero">Questão {numero}<small> de {total}</small></h1> : <h1 className="qz-numero">Questão</h1>}
            {!modoProva && (questao.prova || questao.ano) && <span className="qz-origem">{inspiracao ?? [questao.prova && rotuloProva(questao.prova), questao.ano].filter(Boolean).join(' · ')}</span>}
            {questao.simulado && <span className="qz-origem qz-origem--simulado" title={questao.prova && DESCRICAO_PROVA[questao.prova] ? `${ROTULO_SIMULADOS} no padrão ${daProva(questao.prova)}: ${DESCRICAO_PROVA[questao.prova]}` : undefined}>{ROTULO_SIMULADOS}</span>}
            {questao.gabaritoBibliografia && <span className="qz-origem" title="A banca não divulgou o gabarito desta prova. A resposta foi definida pelo Orto Questões a partir da bibliografia.">Gabarito não oficial</span>}
            {questao.anulada && <span className="qz-chip qz-chip--alerta">Anulada</span>}
          </div>

          <div className="qz-ferramentas nao-imprime" role="toolbar" aria-label="Ações da questão">
            <button
              type="button"
              className="qz-ferramenta"
              onClick={alternarEtiquetas}
              aria-pressed={!mostrarEtiquetas}
              aria-label={
                mostrarEtiquetas
                  ? 'Esconder as etiquetas de assunto até responder'
                  : 'Mostrar sempre as etiquetas de assunto'
              }
              title={
                mostrarEtiquetas
                  ? 'Esconder as etiquetas de assunto (E): elas adiantam a resposta'
                  : 'Mostrar sempre as etiquetas de assunto (E)'
              }
            >
              <Icone nome={mostrarEtiquetas ? 'olho' : 'olho-riscado'} tamanho={18} />
            </button>
            <button
              type="button"
              className={'qz-ferramenta' + (favorita ? ' qz-ferramenta--ouro' : '')}
              onClick={() => executarAcao('favorito')}
              aria-pressed={favorita}
              aria-label={favorita ? 'Remover dos favoritos' : 'Favoritar questão'}
              title="Favoritar (F)"
            >
              {favorita ? <EstrelaCheia tamanho={18} /> : <Icone nome="estrela" tamanho={18} />}
            </button>
            <button
              type="button"
              className={'qz-ferramenta' + (marcadaRevisao ? ' qz-ferramenta--ativa' : '')}
              onClick={() => executarAcao('revisao')}
              aria-pressed={marcadaRevisao}
              aria-label={
                marcadaRevisao ? 'Desmarcar para revisão' : 'Marcar questão para revisão'
              }
              title="Marcar para revisão (R)"
            >
              <Icone nome="bandeira" tamanho={18} />
            </button>
            {!modoProva && <button
              type="button"
              className={'qz-ferramenta' + (copiado ? ' qz-ferramenta--ativa' : '')}
              onClick={copiarLink}
              aria-label="Copiar link direto desta questão"
              title={copiado ? 'Link copiado' : 'Copiar link'}
            >
              <Icone nome={copiado ? 'certo' : 'link'} tamanho={18} />
            </button>}
            {mostrarGabarito && <button type="button" className={'qz-ferramenta' + (modoLeitura ? ' qz-ferramenta--ativa' : '')} onClick={() => definirModoLeitura(atual => !atual)} aria-pressed={modoLeitura} aria-label={modoLeitura ? 'Mostrar alternativas' : 'Ler comentário sem alternativas'} title={modoLeitura ? 'Mostrar alternativas (L)' : 'Modo leitura (L)'}><Icone nome="livro" tamanho={18} /></button>}
          </div>
        </div>

        {(etiquetasVisiveis || (!modoProva && (questao.prova || questao.ano))) && (
          <div className={'qz-etiquetas' + (etiquetasVisiveis ? '' : ' qz-etiquetas--so-origem')}>
            {!modoProva && (questao.prova || questao.ano) && <span className="qz-chip qz-chip--origem">{inspiracao ?? [questao.prova && rotuloProva(questao.prova), questao.ano].filter(Boolean).join(' · ')}</span>}
            {questao.simulado && <span className="qz-chip qz-chip--origem qz-chip--simulado">{ROTULO_SIMULADOS}</span>}
            {etiquetasVisiveis && <>
              <span className="qz-chip qz-chip--tema">{questao.tema}</span>
              {questao.subtemas.slice(0, 2).map((s) => <span className="qz-chip" key={s}>{s}</span>)}
              {questao.dificuldade && <span className="qz-chip qz-chip--dificuldade">{ROTULO_DIFICULDADE[questao.dificuldade]}</span>}
            </>}
          </div>
        )}

        {/* Questão inspirada numa prova específica: sem esta linha no topo (pedido do Tales, 22/10/2026);
            a etiqueta já mostra a inspiração e a nota do pé explica o que é o OrtoQuestões Simulados. */}
        {questao.simulado && questao.prova && DESCRICAO_PROVA[questao.prova] && !inspiracao && (
          <p className="meta qz-descricao-prova">{ROTULO_SIMULADOS} no padrão <strong>{daProva(questao.prova)}</strong>, o {DESCRICAO_PROVA[questao.prova]}.</p>
        )}

        <div className="questao__enunciado"><TextoEmLinha texto={questao.enunciado} /></div>

        {questao.figuraPendente && (
          <div className="estado" style={{ marginBottom: '1.25rem' }}>
            <p className="estado__titulo">A figura desta questão ainda não está aqui.</p>
            <p style={{ margin: 0 }}>
              O enunciado se refere a uma imagem que não veio no arquivo de origem. Ela entra assim
              que for recuperada — até lá, esta questão fica incompleta.
            </p>
          </div>
        )}

        {questao.imagens.length > 0 && (
          <div className="questao__figuras">
            {questao.imagens.map((imagem) => (
              <FiguraAmpliavel key={imagem.arquivo} imagem={imagem} src={urlImagem(imagem.arquivo)} alt={imagem.legenda ?? (modoProva ? 'Figura da questão' : `Figura da questão ${questao.id}`)} largura={imagem.largura} altura={imagem.altura} prioridade />
            ))}
          </div>
        )}

        {avisoOrdem && !dissertativa && !modoLeitura && (
          <p className={'qz-ordem nao-imprime' + (avisoOrdem.embaralhada ? ' qz-ordem--nova' : '')}>
            <Icone nome="reiniciar" tamanho={14} />
            <span>{avisoOrdem.embaralhada ? 'Revisão em ordem nova: raciocine, não lembre a letra.' : 'Na ordem da prova.'}</span>
            <button type="button" className="qz-ordem__botao" onClick={avisoOrdem.alternar}>
              {avisoOrdem.embaralhada ? 'Ver na ordem da prova' : 'Voltar à ordem nova'}
            </button>
          </p>
        )}

        {aguardandoLembrar && <div className="qz-recuperacao"><p><strong>Antes das opções, tente lembrar.</strong> Formule uma resposta ou o raciocínio mentalmente. Quando estiver pronto, confira as alternativas.</p><button type="button" className="botao botao--principal" onClick={() => definirAlternativasReveladas(true)}>Mostrar alternativas</button></div>}
        {!modoLeitura && !aguardandoLembrar && <ul className={'alternativas' + (respondeuAgora && mostrarGabarito ? ' alternativas--agora' : '')}>
          {questao.alternativas.map((alternativa, i) => {
            const letra = alternativa.letra
            const riscada = riscadas.includes(letra)
            const classes = ['alternativa', 'qz-alt']
            let marca: { texto: string; icone: 'certo' | 'errado' } | null = null

            if (mostrarGabarito && !questao.anulada) {
              const eGabarito = questao.gabarito === letra
              const eEscolhida = resposta!.escolhida === letra
              if (eGabarito) {
                classes.push('alternativa--certa')
                marca = { texto: questao.gabaritoBibliografia ? 'Resposta pela bibliografia' : 'Gabarito', icone: 'certo' }
              }
              if (eEscolhida && !eGabarito) {
                classes.push('alternativa--errada')
                marca = { texto: 'Sua resposta', icone: 'errado' }
              }
              if (eEscolhida && eGabarito) marca = { texto: 'Sua resposta, correta', icone: 'certo' }
              // Nem marcada nem gabarito: recua (ladrilho e texto mais claros, ainda legíveis).
              if (!eGabarito && !eEscolhida) classes.push('qz-alt--recua')
            } else if (marcada === letra || (mostrarGabarito && questao.anulada && resposta?.escolhida === letra)) {
              classes.push('alternativa--escolhida')
            }
            if (riscada) classes.push('alternativa--riscada')
            // Assinante: o cartão se preenche até a porcentagem da turma, como numa enquete.
            const porcentagemTurma = mostrarGabarito && turma?.porLetra ? turma.porLetra[letra] ?? 0 : null
            if (porcentagemTurma !== null) {
              classes.push('alternativa--turma')
              if (letra === turma?.pegadinha) classes.push('alternativa--pegadinha')
            }

            return (
              <li key={letra} className={'alternativa-envelope' + (!travada ? ' qz-alt-linha--risco' : '')}>
                <button
                  type="button"
                  className={classes.join(' ')}
                  style={porcentagemTurma !== null ? { '--turma': `${porcentagemTurma}%` } as CSSProperties : undefined}
                  onPointerDown={(e) => { ponteiro.current = { tipo: e.pointerType, x: e.clientX, y: e.clientY, moveu: false } }}
                  onPointerUp={(e) => { ponteiro.current.moveu = Math.hypot(e.clientX - ponteiro.current.x, e.clientY - ponteiro.current.y) > 6 }}
                  onClick={() => escolher(letra, 'ponteiro')}
                  disabled={travada}
                  aria-pressed={!travada ? marcada === letra : undefined}
                >
                  <span className="alternativa__letra" aria-hidden="true">
                    {letra}
                  </span>
                  <span className="alternativa__texto">
                    <span className="so-leitor">Alternativa {letra}. </span>
                    <TextoEmLinha texto={alternativa.texto} />
                  </span>
                  {porcentagemTurma !== null && (
                    <span className="alternativa__turma">
                      <b>{porcentagemTurma}%</b>
                      <small>da turma</small>
                    </span>
                  )}
                  {marca && (
                    <span className={'alternativa__marca alternativa__marca--' + marca.icone}>
                      <Icone nome={marca.icone} tamanho={14} />
                      {marca.texto}
                    </span>
                  )}
                </button>
                {!travada && (
                  <button
                    type="button"
                    className="riscar qz-riscar nao-imprime"
                    onClick={() => executarAcao('risco', letra)}
                    aria-pressed={riscada}
                    aria-label={`${riscada ? 'Desfazer risco na' : 'Riscar'} alternativa ${letra}`}
                    title={`Riscar (Shift + ${i + 1})`}
                  >
                    <Icone nome="riscar" tamanho={16} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>}

        {dissertativa ? (
          <Dissertativa
            questao={questao}
            texto={textoDissertativa}
            aoEscrever={(t) => { definirTextoDissertativa(t); guardarRascunho(questao.id, t) }}
            revelada={mostrarGabarito}
            podeRevelar={revelarResposta}
            aoRevelar={() => definirRevelada(true)}
            resposta={resposta}
            enviando={enviando}
            erroEnvio={erroEnvio}
            aoAvaliar={(nota) => void autoavaliar(nota)}
          />
        ) : !revelarResposta ? (
          <div className="resultado resultado--neutro" role="status">
            {marcada
              ? `Resposta marcada: ${marcada}. Pode trocar até ${modoProva ? 'entregar a prova' : 'o fim do simulado'}.`
              : modoProva ? 'Marque uma alternativa. O gabarito e o comentário aparecem depois de entregar.' : 'Marque uma alternativa. O gabarito aparece quando o simulado terminar.'}
          </div>
        ) : !respondida && aguardandoLembrar ? null : !respondida ? (
          <div className={'linha nao-imprime acao-responder' + (escolhida ? ' acao-responder--pronta' : '')}>
            {/* Sempre à vista, antes de escolher: o botão não pula para baixo no clique e a pessoa vê que pode marcar dúvida ou chute. */}
            <div className="grupo-opcoes confianca" role="group" aria-label="Sua confiança nesta resposta">
              {([['seguro', 'Tenho ', 'certeza', 'S'], ['duvida', 'Tenho ', 'dúvida', 'D'], ['chute', 'Foi um ', 'chute', 'C']] as const).map(([valor, prefixo, rotulo, tecla]) => <button key={valor} type="button" className="opcao-segmento" aria-pressed={confianca === valor} aria-keyshortcuts={tecla} title={`${prefixo}${rotulo} (${tecla})`} onClick={() => definirConfianca(valor)}><span className="confianca__prefixo">{prefixo}</span><span className="confianca__rotulo">{rotulo}</span></button>)}
            </div>
            <button
              type="button"
              className="botao botao--principal botao--grande qz-responder"
              disabled={!escolhida || enviando}
              aria-busy={enviando}
              onClick={() => escolhida && void confirmar(escolhida)}
            >
              {enviando ? 'Registrando…' : escolhida ? `Responder ${escolhida}` : 'Escolha uma alternativa'}
            </button>
            {erroEnvio && <p className="aviso-formulario aviso-formulario--erro" role="alert">Não foi possível registrar a resposta. Tente de novo; se continuar, mande um print desta mensagem. <small>({erroEnvio})</small></p>}
            <span className="campo__auxilio acao-responder__dica">Acerto com dúvida ou chute volta antes para revisão.</span>
            <span className="meta so-teclado qz-teclas">
              Teclas <kbd>1</kbd>–<kbd>{letrasDisponiveis.length}</kbd> selecionam,{' '}
              <kbd>S</kbd> <kbd>D</kbd> <kbd>C</kbd> mudam a confiança e <kbd>Enter</kbd> confirma
            </span>
          </div>
        ) : !modoLeitura && (
          <>
            <Resultado questao={questao} resposta={resposta!} agora={respondeuAgora} nome={nome} />
            {turma && <p className="alt-turma-resumo"><Icone nome="grupo" tamanho={15} /> {turma.porLetra
              ? <>Porcentagens da primeira resposta de {pessoas(turma.respondentes)}. {turma.acertoPrimeira}% acertaram de primeira{resposta!.correta === false && turma.acertoPrimeira >= 80 ? '; quase todo mundo acerta esta, vale reler o comentário' : ''}.</>
              : <>A porcentagem da turma em cada alternativa aparece a partir de 3 pessoas{turma.respondentes ? ` (até agora, ${pessoas(turma.respondentes)})` : ''}.</>}</p>}
            {/* Acerto raro ganha destaque e o nome da pessoa; o nome só aparece em mensagem positiva (Tales, 21/10/2026). */}
            {turma?.porLetra && resposta!.correta === true && turma.acertoPrimeira <= 40 && (
              <p className="alt-turma-elogio" role="status"><Icone nome="estrela" tamanho={18} /><span><strong>{nome ? `${nome}, parabéns` : 'Parabéns'}</strong>, você acertou uma que a maioria erra.</span></p>
            )}
          </>
        )}

        {mostrarGabarito && (
          <div className="comentario">
            {resposta && resposta.correta !== null && !dissertativa && <p className="qz-volta"><Icone nome={resposta.correta === false ? 'reiniciar' : 'relogio'} tamanho={15} /><span>{resposta?.correta === false ? 'Incluída em Revisar hoje. Leia a explicação e tente novamente em outra sessão.' : dominada(registroDaQuestao) ? 'Ciclo de revisão completo. Você pode revisitá-la pelo filtro Dominadas.' : resposta.confianca === 'chute' ? 'Acerto por chute: ela volta amanhã para você confirmar o raciocínio.' : resposta.confianca === 'duvida' ? 'Acerto com dúvida: ela volta antes para reforçar o conceito.' : `Acerto seguro registrado. Ela volta em ${INTERVALOS.seguro.join(', ').replace(/, (\d+)$/, ' e $1')} dias, conforme você for acertando.`}</span></p>}
            {questao.comentario && (
              <div className="bloco-comentario qz-bloco">
                <p className="comentario__titulo qz-titulo-px">Comentário do autor</p>
                <TextoEditorial texto={questao.comentario} realce />
              </div>
            )}

            <ComentarioDaIA questao={questao} comentario={comentarioIA} carregando={carregandoIA} aoTentar={falhouIA ? tentarIA : undefined} escolhida={resposta?.escolhida ?? null} rolarParaMarcada={errouAgora && resposta?.correta === false} letrasDaProva={reordenado?.letrasDaProva && ordemExibida ? ordemExibida : null} />
            {/* Quem não assina vê o convite da turma só aqui, depois do comentário. */}
            {resposta && !modoLeitura && <ComoATurma questao={questao} />}


          </div>
        )}

        {semGabarito && (
          <p className="meta" style={{ marginTop: '0.75rem' }}>
            Esta questão está sem gabarito confirmado no acervo e não conta no seu desempenho.
          </p>
        )}

        {/* Uma faixa só: anotações, histórico e relatar erro lado a lado; o painel aberto desce para baixo dela. */}
        {!modoProva && <div className="qz-extras qz-faixa nao-imprime">
          <NotasQuestao key={`notas-${questao.id}`} id={questao.id} />
          {historicoDaQuestao.length > 0 && <details className="notas-questao qz-historico">
            <summary><Icone nome="relogio" tamanho={18} /> Histórico desta questão <span className="qz-contador">{historicoDaQuestao.length}</span></summary>
            <ol className="qz-linha-tempo">
              {historicoDaQuestao.map((item, i) => (
                <li key={i} className={item.correta === true ? 'qz-linha-tempo--acerto' : item.correta === false ? 'qz-linha-tempo--erro' : ''}>
                  <Icone nome={item.correta === true ? 'certo' : item.correta === false ? 'errado' : 'alerta'} tamanho={14} />
                  <span>{new Date(item.em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span>
                  {item.confianca !== 'seguro' && <small>{item.confianca === 'duvida' ? 'dúvida' : 'chute'}</small>}
                </li>
              ))}
            </ol>
          </details>}
          <RelatarErro key={`relato-${questao.id}`} idQuestao={questao.id} />
        </div>}

        {aoProxima && (respondida || !revelarResposta) && (
          <div className="qz-proxima nao-imprime">
            <button type="button" className="qz-proxima__botao" onClick={aoProxima}>
              <span>{rotuloProxima}</span>
              <span className="qz-proxima__seta" aria-hidden="true"><Icone nome="direita" tamanho={18} /></span>
            </button>
          </div>
        )}

        {/* Discreto, no pé da questão: a etiqueta no topo já identifica o simulado. */}
        {questao.simulado && (
          <p className="meta qz-nota-simulado">
            <strong>{ROTULO_SIMULADOS}</strong>: feita por engenharia reversa do padrão
            {questao.prova ? ` ${daProva(questao.prova)}${DESCRICAO_PROVA[questao.prova] ? ` (${DESCRICAO_PROVA[questao.prova]})` : ''}` : ' das provas anteriores'} a partir da bibliografia de referência,
            para o aprendizado. Não é questão oficial de prova nem foi elaborada, revisada ou endossada por instituição organizadora.
          </p>
        )}

        <div className="qz-rodape nao-imprime">
          <EditarQuestaoAdmin questao={questao} aoSalvarComentario={(c) => definirComentarioAdmin({ id: questao.id, c })} />
          {ultimaAcao && <button type="button" className="qz-rodape__link" onClick={desfazerUltimaAcao}><Icone nome="reiniciar" tamanho={16} /> Desfazer</button>}
          {!modoProva && <span className="qz-rodape__id numerico">{questao.id}</span>}
        </div>
      </div>
      {menuGrifo && (
        <button
          type="button"
          className="menu-grifo nao-imprime"
          style={{ left: menuGrifo.x, top: menuGrifo.y }}
          onMouseDown={(evento) => evento.preventDefault()}
          onClick={grifarSelecao}
          aria-label="Grifar a seleção em amarelo"
        >
          <Icone nome="riscar" tamanho={15} /> Grifar
        </button>
      )}
      {grifos.length > 0 && !menuGrifo && <button type="button" className="botao botao--fantasma nao-imprime qz-desfazer-grifo" onClick={() => definirGrifos(atual => atual.slice(0, -1))}>Desfazer último grifo</button>}
    </article>
  )
}

/** Simulado que espelha uma prova de um ano (SIMÃO, SBCM): o selo diz de qual prova e ano ele foi inspirado. */
function inspiracaoDe(questao: Questao): string | null {
  // Sem as siglas no texto (Tales, 20/11/2026): "prova de título" e "simulado da prova de título de cirurgia da mão".
  if (!(questao.simulado && questao.prova && questao.ano)) return null
  if (questao.prova === 'SBCM') return `Inspirada na prova de título de ${questao.ano}`
  if (questao.prova === 'SIMÃO') return `Inspirada no simulado da prova de título de cirurgia da mão de ${questao.ano}`
  return `Inspirada no ${questao.prova} ${questao.ano}`
}


function Resultado({ questao, resposta, agora = false, nome = '' }: { questao: Questao; resposta: Resposta; agora?: boolean; nome?: string }) {
  if (questao.anulada) {
    return (
      <div className="resultado resultado--neutro qz-resultado" role="status">
        <span className="qz-resultado__selo" aria-hidden="true"><Icone nome="alerta" /></span>
        <span className="qz-resultado__texto">Questão anulada na prova original. Não entra no cálculo de desempenho.</span>
      </div>
    )
  }
  if (resposta.correta === null) {
    return (
      <div className="resultado resultado--neutro qz-resultado" role="status">
        <span className="qz-resultado__selo" aria-hidden="true"><Icone nome="alerta" /></span>
        <span className="qz-resultado__texto">Sem gabarito confirmado. Não entra no cálculo de desempenho.</span>
      </div>
    )
  }
  // Prova sem gabarito oficial: a resposta vem da bibliografia e já conta no desempenho.
  const bibliografia = !!questao.gabaritoBibliografia
  const nota = bibliografia && (
    <small className="resultado__nota">
      A banca não divulgou o gabarito oficial desta prova. A resposta {questao.gabarito} foi definida pelo Orto Questões a partir da bibliografia
      e conta no seu desempenho e no ranking.
    </small>
  )
  const classe = (tipo: string) => `resultado resultado--${tipo} qz-resultado` + (agora ? ' resultado--agora' : '')
  if (resposta.correta) {
    return (
      <div className={classe('acerto')} role="status">
        <span className="qz-resultado__selo" aria-hidden="true">
          <Icone nome="certo" />
          {agora && <span className="qz-faisca">{[0, 1, 2, 3].map((i) => <i key={i} />)}</span>}
        </span>
        <span className="qz-resultado__texto">
          <span className="qz-resultado__rotulo">Você acertou</span>
          <strong className="qz-resultado__frase">{nome ? `Boa, ${nome}.` : 'Boa.'} {bibliografia ? 'Resposta pela bibliografia' : 'Gabarito'} {questao.gabarito}.</strong>
          {nota}
        </span>
      </div>
    )
  }
  const gabarito = `${bibliografia ? 'a resposta pela bibliografia' : 'o gabarito'} é ${questao.gabarito}.`
  return (
    <div className={classe('erro')} role="status">
      <span className="qz-resultado__selo" aria-hidden="true"><Icone nome="errado" /></span>
      <span className="qz-resultado__texto">
        <span className="qz-resultado__rotulo">Para revisar</span>
        <strong className="qz-resultado__frase">{nome ? `${nome}, ${gabarito}` : gabarito.charAt(0).toUpperCase() + gabarito.slice(1)}</strong>
        <span className="qz-resultado__detalhe">Você marcou {resposta.escolhida}: o comentário mostra a diferença.</span>
        {nota}
      </span>
    </div>
  )
}


/**
 * Comentário escrito por inteligência artificial. A origem do texto fica
 * registrada no menu de referências (não na visão direta), mas o conteúdo em
 * si é tratado como qualquer explicação: precisa, com conceito-chave e
 * justificativa alternativa a alternativa.
 */
/** "A aqui é a C da prova, B é a A…": só as letras que mudaram. */
function legendaDaOrdem(ordem: string): string {
  return [...ordem].map((original, i) => ({ nova: 'ABCDE'[i], original })).filter((x) => x.nova !== x.original).map((x) => `${x.nova} aqui é a ${x.original} da prova`).join(', ')
}

function ComentarioDaIA({
  questao,
  comentario,
  carregando,
  aoTentar,
  escolhida,
  rolarParaMarcada = false,
  letrasDaProva = null,
}: {
  questao: Questao
  comentario: ComentarioIA | null
  carregando: boolean
  aoTentar?: () => void
  escolhida: Letra | null
  rolarParaMarcada?: boolean
  /** O texto mudou depois da última conferência das letras: as citadas no texto podem ser as da prova (a ordem da tela). */
  letrasDaProva?: string | null
}) {
  // Ao errar, leva uma vez até o começo do comentário (não até a análise da
  // letra marcada: com os comentários longos ela fica perto do fim da página e
  // a pessoa perdia o conceito). A letra marcada continua destacada.
  const inicio = useRef<HTMLDivElement>(null)
  const rolou = useRef(false)
  useEffect(() => {
    if (!rolarParaMarcada || !comentario || rolou.current || !inicio.current) return
    rolou.current = true
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    inicio.current.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' })
  }, [rolarParaMarcada, comentario])
  // Sem gabarito oficial, o comentário pode indicar a resposta pela bibliografia.
  const referencia = questao.anulada ? null : questao.gabarito ?? comentario?.provavel ?? null
  // Todas as outras letras aparecem, mesmo sem análise: sumir com uma delas
  // deixava a pessoa sem saber se o comentário estava incompleto.
  const erradas = questao.alternativas
    .map((a) => a.letra)
    .filter((letra) => letra !== referencia)

  const textoAlternativa = (letra: string) =>
    questao.alternativas.find((a) => a.letra === letra)?.texto

  // "Neste comentário": atalhos para as partes que existem. Botões, não âncoras:
  // o site usa o # da URL para as rotas.
  const idParte = (parte: string) => `qz-${questao.id}-${parte}`
  const partes: Array<[string, string]> = []
  if (comentario?.conceito) partes.push(['conceito', 'Conceito-chave'])
  if (comentario && questao.tipo !== 'dissertativa') {
    if (referencia) partes.push(['correta', `Por que a ${referencia}`])
    if (erradas.length) partes.push(['alternativas', referencia ? 'As outras' : 'Alternativas'])
  }
  if (comentario) partes.push(['estudo', 'Material de apoio'])
  function irPara(parte: string) {
    const alvo = document.getElementById(idParte(parte))
    if (!alvo) return
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    alvo.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' })
  }

  return (
    <div className="bloco-comentario cm" ref={inicio}>
      <header className="cm-cabeca">
        <span className="cm-cabeca__icone"><Icone nome="livro" tamanho={20} /></span>
        <div>
          <p className="cm-cabeca__titulo">Comentário</p>
          <p className="cm-cabeca__sub">{questao.anulada ? 'O tema e a análise das alternativas de uma questão anulada.' : 'O conceito, por que a correta está certa e por que as outras não servem.'}</p>
        </div>
      </header>

      {partes.length >= 3 && (
        <nav className="cm-indice nao-imprime" aria-label="Neste comentário">
          <span className="cm-indice__rotulo">Neste comentário</span>
          {partes.map(([parte, rotulo]) => (
            <button key={parte} type="button" className="cm-indice__item" onClick={() => irPara(parte)}>{rotulo}</button>
          ))}
        </nav>
      )}

      {carregando && <p className="comentario__pendente">Carregando o comentário…</p>}

      {aoTentar && !comentario && (
        <p className="comentario__pendente" role="status">
          O comentário não pôde ser carregado. <button type="button" className="botao--vinculo" onClick={aoTentar}>Tentar carregar o comentário</button>
        </p>
      )}

      {!carregando && !comentario && !aoTentar && (
        <p className="comentario__pendente">
          {questao.tipo === 'dissertativa' ? 'Esta questão ainda não tem comentário.' : questao.gabaritoBibliografia ? 'Esta questão ainda não tem comentário. A resposta acima é a da bibliografia, porque a banca não divulgou gabarito oficial.' : 'Esta questão ainda não tem comentário. O gabarito acima é o oficial da prova.'}
        </p>
      )}

      {comentario && (
        <>
          <FonteComentario base={comentario.baseResumo} />
          {letrasDaProva && (
            <p className="meta qz-ordem-legenda">Se o texto citar alguma letra, é a da prova: {legendaDaOrdem(letrasDaProva)}.</p>
          )}

          {comentario.alerta && (
            <p className="aviso-ia aviso-ia--gabarito">
              <strong>Atenção ao gabarito desta questão.</strong> {comentario.alerta}
            </p>
          )}

          {comentario.conceito && (
            <section className="cm-conceito" id={idParte('conceito')}>
              <p className="cm-rotulo"><Icone nome="alvo" tamanho={16} /> Conceito-chave</p>
              <TextoEditorial texto={comentario.conceito} realce />
            </section>
          )}

          {comentario.imagens && comentario.imagens.length > 0 && (
            <div className="questao__figuras cm-figuras">
              {comentario.imagens.map((imagem) => (
                <FiguraAmpliavel key={imagem.arquivo} imagem={imagem} src={urlImagem(imagem.arquivo)} alt={imagem.legenda ?? 'Figura do comentário'} />
              ))}
            </div>
          )}

          {questao.tipo === 'dissertativa' ? (
            comentario.correta.trim() && (
              <section className="cm-alt cm-alt--certa">
                <p className="cm-rotulo"><Icone nome="certo" tamanho={16} /> Resposta comentada</p>
                <TextoEditorial texto={comentario.correta} realce />
              </section>
            )
          ) : (<>
          {!referencia && <p className="cm-secao" id={idParte('alternativas')}>Alternativa por alternativa</p>}
          {questao.anulada && comentario.correta.trim() && <TextoEditorial texto={comentario.correta} realce />}
          {referencia && <p className="cm-secao" id={idParte('correta')}>Por que a {referencia} {questao.gabaritoBibliografia ? 'é a resposta' : 'está certa'}</p>}
          <div className="cm-alternativas">
            {referencia && (
              <article className="cm-alt cm-alt--certa">
                <header className="cm-alt__cabeca">
                  <span className="cm-alt__letra">{referencia}</span>
                  <strong className="cm-alt__texto">{textoAlternativa(referencia) ?? 'Alternativa correta'}</strong>
                  <span className="cm-alt__selos">
                    <span className="cm-selo cm-selo--certa"><Icone nome="certo" tamanho={13} /> {questao.gabarito && !questao.gabaritoBibliografia ? 'Gabarito' : 'Resposta pela bibliografia'}</span>
                    {escolhida === referencia && <span className="cm-selo cm-selo--sua">Sua escolha</span>}
                  </span>
                </header>
                {comentario.correta.trim()
                  ? <TextoEditorial texto={semEco(comentario.correta, textoAlternativa(referencia))} realce />
                  : <p className="comentario__pendente">O comentário desta questão está em preparação.</p>}
              </article>
            )}

            {referencia && erradas.length > 0 && <p className="cm-secao cm-secao--meio" id={idParte('alternativas')}>Por que as outras não servem</p>}
            {erradas.map((letra) => (
              // Nem marcada nem gabarito: a análise continua inteira, só com menos contraste.
              <article className={'cm-alt' + (questao.anulada ? '' : escolhida === letra ? ' cm-alt--marcada' : escolhida ? ' cm-alt--discreta' : '')} key={letra}>
                <header className="cm-alt__cabeca">
                  <span className="cm-alt__letra">{letra}</span>
                  <strong className="cm-alt__texto">{textoAlternativa(letra) ?? 'Alternativa'}</strong>
                  <span className="cm-alt__selos">
                    {questao.anulada
                      ? <span className="cm-selo cm-selo--neutro">Análise</span>
                      : escolhida === letra
                      ? <span className="cm-selo cm-selo--erro"><Icone nome="errado" tamanho={13} /> Sua escolha</span>
                      : <span className="cm-selo cm-selo--neutro">Incorreta</span>}
                  </span>
                </header>
                {comentario.incorretas[letra]?.trim()
                  ? <TextoEditorial texto={semEco(comentario.incorretas[letra]!, textoAlternativa(letra))} realce />
                  : <p className="comentario__pendente">Sem análise desta alternativa.</p>}
              </article>
            ))}
          </div>
          </>)}


        </>
      )}
      <ApoioQuestao key={questao.id} questao={questao} comentario={comentario} id={idParte('estudo')} />
      {comentario && <AvaliarComentario idQuestao={questao.id} versao={comentario.geradoEm ?? null} />}
    </div>
  )
}

const PREFIXO_RASCUNHO = 'dissertativa:'
function lerRascunho(id: string): string {
  try { return localStorage.getItem(PREFIXO_RASCUNHO + id) ?? '' } catch { return '' }
}
function guardarRascunho(id: string, texto: string) {
  try {
    if (texto) localStorage.setItem(PREFIXO_RASCUNHO + id, texto)
    else localStorage.removeItem(PREFIXO_RASCUNHO + id)
  } catch { /* armazenamento indisponível: o texto só não sobrevive à recarga */ }
}

/** Questão dissertativa: escreve, vê a resposta esperada e se autoavalia. */
function Dissertativa({
  questao, texto, aoEscrever, revelada, podeRevelar, aoRevelar, resposta, enviando, erroEnvio, aoAvaliar,
}: {
  questao: Questao
  texto: string
  aoEscrever: (t: string) => void
  revelada: boolean
  podeRevelar: boolean
  aoRevelar: () => void
  resposta?: Resposta
  enviando: boolean
  erroEnvio: string
  aoAvaliar: (nota: 'acertei' | 'parcial' | 'errei') => void
}) {
  return (
    <div className="dissertativa">
      {!revelada ? (
        <>
          <label className="dissertativa__rotulo" htmlFor={`dis-${questao.id}`}>Sua resposta</label>
          <textarea
            id={`dis-${questao.id}`}
            className="entrada dissertativa__texto"
            rows={6}
            value={texto}
            onChange={(e) => aoEscrever(e.target.value)}
            placeholder="Escreva como escreveria na prova. Ninguém corrige: depois você compara com a resposta esperada."
          />
          {podeRevelar ? (
            <div className="linha nao-imprime acao-responder acao-responder--pronta">
              <button type="button" className="botao botao--principal botao--grande" onClick={aoRevelar}>
                {texto.trim() ? 'Ver a resposta esperada' : 'Ver a resposta sem escrever'}
              </button>
            </div>
          ) : (
            <div className="resultado resultado--neutro" role="status">Questão dissertativa: a resposta esperada aparece quando o simulado terminar.</div>
          )}
        </>
      ) : (
        <>
          {texto.trim() && (
            <section className="dissertativa__bloco">
              <p className="dissertativa__rotulo">Sua resposta</p>
              <p className="dissertativa__sua">{texto}</p>
            </section>
          )}
          <section className="dissertativa__bloco dissertativa__bloco--esperada">
            <p className="dissertativa__rotulo"><Icone nome="certo" tamanho={16} /> Resposta esperada</p>
            {questao.respostaEsperada
              ? <TextoEditorial texto={questao.respostaEsperada} />
              : <p className="comentario__pendente">A banca não publicou a resposta desta questão. Compare com o comentário abaixo.</p>}
          </section>
          {resposta ? (
            <div className={'resultado ' + (resposta.correta ? (resposta.confianca === 'duvida' ? 'resultado--neutro' : 'resultado--acerto') : 'resultado--erro')} role="status">
              <Icone nome={resposta.correta ? 'certo' : 'errado'} />
              {resposta.correta ? (resposta.confianca === 'duvida' ? 'Você marcou que acertou em parte: ela volta antes para revisão.' : 'Você marcou que acertou.') : 'Você marcou que errou: ela entra em Revisar hoje.'}
            </div>
          ) : (
            <div className="dissertativa__avaliar nao-imprime" role="group" aria-label="Como foi a sua resposta?">
              <p className="dissertativa__rotulo">Comparando com a resposta esperada, você:</p>
              <div className="grupo-opcoes">
                <button type="button" className="opcao-segmento" disabled={enviando} onClick={() => aoAvaliar('acertei')}>Acertei</button>
                <button type="button" className="opcao-segmento" disabled={enviando} onClick={() => aoAvaliar('parcial')}>Acertei em parte</button>
                <button type="button" className="opcao-segmento" disabled={enviando} onClick={() => aoAvaliar('errei')}>Errei</button>
              </div>
              {erroEnvio && <p className="aviso-formulario aviso-formulario--erro" role="alert">Não foi possível registrar. Tente de novo. <small>({erroEnvio})</small></p>}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function ApoioQuestao({ questao, comentario, id }: {
  questao: Questao
  comentario: ComentarioIA | null
  id: string
}) {
  return (
    <section className="oq-apoio" id={id} aria-label="Material de apoio">
      <header>
        <span>Material de apoio</span>
        <h3>{questao.subtemas[0] || questao.tema}</h3>
      </header>
      <div className="oq-material" role="region" aria-label="Classificações">
        <ClassificacaoCitada questao={questao.id} />
      </div>
      <div className="oq-material" role="region" aria-label="Vídeo">
        <VideoDoTema questao={questao.id} subtemas={questao.subtemas} />
      </div>
      <div className="oq-material" role="region" aria-label="Resumo">
        <EstudarAssunto questao={questao.id} subtemas={questao.subtemas} baseResumo={comentario?.baseResumo} />
      </div>
      <div className="oq-material" role="region" aria-label="Atlas 3D">
        <VerNoAtlas questao={questao.id} />
      </div>
      {comentario && <Referencias itens={comentario.referencias} notaIA />}
      <Referencias itens={questao.referencias} />
    </section>
  )
}
