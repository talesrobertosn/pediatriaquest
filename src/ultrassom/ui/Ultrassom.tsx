import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPonteiro } from 'react'
import { BufferAttribute, type BufferGeometry } from 'three'
import { carregarCamada, carregarCatalogo, carregarNomesTa2 } from '../../atlas3d/motor/carregador'
import { carregarAnatomia } from '../../atlas3d/dados/anatomia'
import { nomeDe, registrarNomes, registrarNomesTa2 } from '../../atlas3d/dados/nomes'
import { corDe, grupoDe } from '../../atlas3d/config'
import type { Catalogo, Estrutura } from '../../atlas3d/tipos'
import { Icone } from '../../componentes/Icone'
import { usarPremium } from '../../conta/premium'
import { href, navegar } from '../../util/rotas'
import { sinalizarUltrassom } from '../atividade'
import { atlasDoUltrassom } from '../ligacoes'
import { SkinSurface } from '../motor/surface'
import { pixelToPlane, type ImageView } from '../motor/simulate'
import { AJUSTES_PADRAO, type Ajustes, type EstruturaNoCorte, type Pedido, type Quadro, type Resposta } from '../cena/mensagens'
import { REGIOES, regiaoPorId } from '../regioes'
import { modeloPorChave } from '../regioes/modelos'
import { pecasDoFeto } from './obstetricia3d'
import type { Manobra, Pose, Regiao } from '../regioes/tipos'
import { valorNormal, type ValorNormal } from '../regioes/normais'
import { frameFromPose, PROBES } from '../motor/probe'
import { ROTULO, paraMotor, type MalhaCena } from '../cena/voxelizar'
import { girarPosicoes, type Giro } from '../regioes/giro'
import { TECIDO } from '../cena/tecidos'
import { GRUPOS_DO_CORTE, grupoDaChave, LARGURA_LINEAR_MM, PINTAR_TUDO } from '../cena/corte'
import { nomeCurto, type PontoDeRotulo } from '../cena/rotulos'
import { distribuirNomes, palavraDaDirecao, pontaDaLinha, type NomeParaPor, type TipoDeRegiao } from './nomesNoCorte'
import { Cena3D, type Peca } from './cena3d'
import { compararPoses, fraseDaNota, guardarNota, interpolarPose, lerNotas, NOTA_DE_ACERTO, poseInicialDoDesafio, type Comparacao } from './desafio'
import { Tour } from './Tour'
import { desenharLinhasDeGraf } from './grafNaTela'
import { SilhuetaDaRegiao } from './Silhueta'
import { agulhaAteOAlvo, avaliarPonta, COMPRIMENTO_MAXIMO_MM, desenharAgulha, desenharLiquido, inserirAgulha, PASSO_GRAUS, PASSO_MM, pontaDaAgulha, pontaNoPlano, type Agulha, type Avaliacao, type ModoAgulha, type Procedimento } from './agulha'
import '../../estilos/paginas/Ultrassom.css'

/** Resolução da imagem do ultrassom (o CSS escala; o motor desenha neste tamanho). */
const LADO_IMAGEM = 480
/** A varredura automática: até onde vai de cada lado do plano e quanto dura a ida e volta. */
const VARREDURA_MM = 15
const VARREDURA_MS = 4000

interface EstadoQuiz {
  pergunta: { texto: string; x: number; y: number } | null
  acertos: number
  total: number
  retorno: { certo: boolean; texto: string } | null
}
/** Só entra no quiz o que ocupa ao menos isto da imagem (fração da grade), para dar para achar e tocar. */
const QUIZ_AREA_MINIMA = 0.008
/** Nomes genéricos que não viram pergunta. */
const QUIZ_FORA = new Set(['Gel (fora do corpo)', 'Pele', 'Tecido subcutâneo', 'Gordura e fáscia entre os músculos', 'Partes moles'])
/**
 * A altura da imagem acompanha a profundidade: a face tem 40 mm, então num corte de 3 cm a imagem quadrada sobraria
 * 1 cm de preto embaixo. Mais fundo que a face, fica quadrada (o motor estreita a imagem).
 */
function alturaDaImagem(profundidadeMm: number, sonda: Regiao['sonda']): number {
  if (sonda === 'curvilinear') {
    // O setor do convexo: largura na profundidade toda e altura da face curva até o fundo, na mesma escala.
    const { faceRadiusMm: r, fovDeg } = PROBES.curvilinear
    const meio = (fovDeg * Math.PI) / 360
    const largura = 2 * (r + profundidadeMm) * Math.sin(meio)
    const altura = profundidadeMm + r * (1 - Math.cos(meio))
    return Math.min(LADO_IMAGEM, Math.round((LADO_IMAGEM * altura) / largura) + 4)
  }
  return Math.max(LADO_IMAGEM / 2, Math.min(LADO_IMAGEM, Math.round((LADO_IMAGEM * (profundidadeMm + 1)) / LARGURA_LINEAR_MM)))
}
/** A parte desenhada de um canvas com object-fit: contain e object-position: center top dentro da caixa dele. */
/** Número com vírgula decimal, como se escreve em português (3,5 MHz). */
const mhz = (n: number) => String(n).replace('.', ',')

function areaDesenhada(c: HTMLCanvasElement) {
  const caixa = c.getBoundingClientRect()
  const escala = Math.min(caixa.width / c.width, caixa.height / c.height)
  return { escala, esquerda: caixa.left + (caixa.width - c.width * escala) / 2, topo: caixa.top, caixa }
}

type Fase = { tipo: 'baixando'; fracao: number } | { tipo: 'montando'; fracao: number; etapa: string } | { tipo: 'pronto' } | { tipo: 'erro'; mensagem: string }
type Aba = 'transdutor' | 'aparelho'
/**
 * O que o monitor mostra: a imagem do aparelho, a ilustração do corte anatômico do mesmo plano, só o contorno das
 * estruturas sobre o ultrassom, ou os dois juntos com a régua de mistura.
 */
type Modo = 'ultrassom' | 'anatomia' | 'contorno' | 'juntos'
const MODOS: { id: Modo; nome: string }[] = [
  { id: 'ultrassom', nome: 'Ultrassom' },
  { id: 'anatomia', nome: 'Ilustração' },
  { id: 'contorno', nome: 'Contorno' },
  { id: 'juntos', nome: 'Juntos' },
]

/**
 * Ultrassom (03/12/2026, o corpo inteiro desde 04/12/2026): a anatomia do Atlas 3D atravessada por um motor de
 * ultrassom de verdade (o do Insonate, MIT). À esquerda, a região em 3D com o transdutor e o plano do corte; à
 * direita, a imagem ao vivo. Abre como pop-up por cima do site, como o atlas, em #/ultrassom/<região>.
 */
export function Ultrassom({ segmentos = [], aoFechar }: { segmentos?: string[]; aoFechar: () => void }) {
  const { premium, carregado, logado, pagamentos_ativos } = usarPremium()
  const regiao = regiaoPorId(segmentos[1], segmentos[2])
  if (premium) return <CenaUltrassom key={regiao.versao} regiao={regiao} aoFechar={aoFechar} />
  return <PortaUltrassom regiao={regiao} aoFechar={aoFechar} estado={!logado ? 'visitante' : !carregado ? 'conferindo' : 'conta'} pagamentosAtivos={pagamentos_ativos} />
}

/**
 * Para quem não assina (decisão do Tales, 03/12/2026: "Só assinantes"): o mesmo pop-up, com o convite no lugar da
 * cena. Nada do atlas é baixado antes de a assinatura ser confirmada.
 */
function PortaUltrassom({ regiao, aoFechar, estado, pagamentosAtivos }: { regiao: Regiao; aoFechar: () => void; estado: 'visitante' | 'conferindo' | 'conta'; pagamentosAtivos: boolean }) {
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') aoFechar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])
  return (
    <div className="us us--porta" role="dialog" aria-modal="true" aria-label={`Ultrassom: ${regiao.nome}`}>
      <header className="us__topo">
        <div className="us-vidro us-titulo">
          <span className="us-titulo__rotulo">Ultrassom</span>
          <strong className="us-titulo__nome">{regiao.nome}</strong>
        </div>
        <div className="us__acoes">
          <button type="button" className="us-vidro us-botao-redondo" onClick={aoFechar} aria-label="Fechar o ultrassom" title="Fechar (volta à página anterior)"><Icone nome="fechar" tamanho={18} /></button>
        </div>
      </header>
      <div className="us__espera">
        {estado === 'conferindo' ? (
          <div className="us-espera__cartao us-vidro" role="status"><strong>Conferindo a sua assinatura</strong></div>
        ) : (
          <section className="us-espera__cartao us-vidro" aria-labelledby="us-porta-titulo">
            <p className="us-porta__selo"><Icone nome="cadeado" tamanho={13} /> Exclusivo para assinantes</p>
            <strong id="us-porta-titulo">Anatomia e ultrassom do corpo, juntos</strong>
            <p>O Atlas 3D com um transdutor de verdade: você desliza, gira e inclina, vê ao vivo a imagem do aparelho e compara com o corte anatômico do mesmo plano, nos cortes clássicos de {REGIOES.length} regiões, do ombro à mão e do quadril ao pé, do pescoço ao abdome e à pelve, com nervos, vasos e órgãos, e um feto de 14 a 34 semanas com a biometria da OMS.</p>
            <p>A tela é aberta para quem assina o OrtoQuestões, junto com o atlas completo, o cronograma até a prova e o Simulado Nacional.</p>
            <div className="us-porta__acoes">
              {estado === 'visitante'
                ? <a className="us-botao" href={href(`/conta?modo=entrar&voltar=${encodeURIComponent(`/ultrassom/${regiao.id}`)}`)}>Entrar ou criar conta</a>
                : <a className="us-botao" href={href('/assinatura')}>Conhecer os planos</a>}
              <a className="us-porta__voltar" href={href('/ultrassom')}>Ver o que tem no ultrassom</a>
            </div>
            {estado === 'conta' && !pagamentosAtivos && <p className="us-porta__nota">As assinaturas abrem em breve.</p>}
          </section>
        )}
      </div>
    </div>
  )
}

function CenaUltrassom({ regiao, aoFechar }: { regiao: Regiao; aoFechar: () => void }) {
  const palco = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const telaAnatomia = useRef<HTMLCanvasElement>(null)
  const cenaRef = useRef<Cena3D | null>(null)
  const trabalhador = useRef<Worker | null>(null)
  const pele = useRef<SkinSurface | null>(null)
  const ids = useRef<string[]>([])
  const view = useRef<ImageView | null>(null)
  /** O plano do último quadro (coordenadas do motor): de onde o arraste na imagem tira as direções. */
  const quadroAtual = useRef<Quadro | null>(null)
  /** Os dedos (ou o mouse) apertados sobre a imagem, para arrastar, girar com dois dedos ou só tocar. */
  const gesto = useRef<{ pontos: Map<number, { x: number; y: number; x0: number; y0: number }>; moveu: boolean; angulo: number | null }>({ pontos: new Map(), moveu: false, angulo: null })
  const [fase, definirFase] = useState<Fase>({ tipo: 'baixando', fracao: 0 })
  const [catalogo, definirCatalogo] = useState<Catalogo | null>(null)
  const [pose, definirPose] = useState<Pose>(() => ({ phiDeg: 0, zMm: (regiao.caixa.min[2] + regiao.caixa.max[2]) / 2, rotationDeg: 0, tiltDeg: 0, rockDeg: 0 }))
  const [ajustes, definirAjustes] = useState<Ajustes>(AJUSTES_PADRAO)
  const [vista, definirVista] = useState(regiao.vistaInicial)
  const [menuRegioes, definirMenuRegioes] = useState(false)
  const sonda = PROBES[regiao.sonda ?? 'linear']
  const [aba, definirAba] = useState<Aba>('transdutor')
  const [musculos, definirMusculos] = useState(0.42)
  const [nome, definirNome] = useState<{ texto: string; x: number; y: number; normal?: ValorNormal } | null>(null)
  /**
   * Quiz (Etapa 3): "Toque em X" com uma estrutura que está no corte agora. O toque confere pelo mesmo nome que
   * aparece ao tocar; o erro mostra onde ela estava.
   */
  const [quiz, definirQuiz] = useState<EstadoQuiz | null>(null)
  const quizRef = useRef(quiz)
  quizRef.current = quiz
  const recentes = useRef<string[]>([])
  const [creditos, definirCreditos] = useState(false)
  const [contato, definirContato] = useState(1)
  const [anisotropia, definirAnisotropia] = useState(0)
  const [modo, definirModo] = useState<Modo>('ultrassom')
  /** Em Juntos: 0 = só o ultrassom, 1 = só a anatomia. Muda a opacidade do corte, sem redesenhar. */
  const [mistura, definirMistura] = useState(0.45)
  /** O que o corte pinta (bits de GRUPOS_DO_CORTE): desligar mostra o ultrassom por baixo. Fica guardado no aparelho. */
  const [pintar, definirPintar] = useState<number>(() => {
    try { const v = Number(localStorage.getItem('oq:ultrassom:pintar')); return v > 0 && v <= PINTAR_TUDO ? v : PINTAR_TUDO } catch { return PINTAR_TUDO }
  })
  /** Os grupos que a região tem: só eles ganham botão de pintar (chega com o volume pronto). */
  const [gruposPresentes, definirGruposPresentes] = useState(PINTAR_TUDO)
  const pintarRef = useRef(pintar)
  pintarRef.current = pintar
  /** Os nomes escritos no corte (ligados de saída; ficam guardados no aparelho). */
  /** Quadril do bebê: as linhas de Graf sobre a imagem (ligadas na chegada). */
  const [grafLigado, definirGrafLigado] = useState(true)
  // Etapa D: o procedimento com agulha em curso, a agulha (fixa no corpo), o líquido injetado e o que a ponta toca.
  const [procedimento, definirProcedimento] = useState<Procedimento | null>(null)
  const [modoAgulha, definirModoAgulha] = useState<ModoAgulha>('no-plano')
  const [agulha, definirAgulhaEstado] = useState<Agulha | null>(null)
  const agulhaRef = useRef<Agulha | null>(null)
  const [liquido, definirLiquido] = useState(0)
  const liquidoRef = useRef(0)
  const centroLiquido = useRef<ReturnType<typeof pontaDaAgulha> | null>(null)
  const [avaliacao, definirAvaliacao] = useState<Avaliacao | null>(null)
  const [pontaVisivel, definirPontaVisivel] = useState(false)
  const animLiquido = useRef<number | null>(null)
  /** A profundidade do alvo do corte (mm), dada pelo trabalhador ao mirar: a agulha parte mirando nela. */
  const alvoMmRef = useRef<number | null>(null)
  const agulhaBarra = useRef<HTMLDivElement>(null)
  const [nomesLigados, definirNomesLigados] = useState<boolean>(() => {
    try { return localStorage.getItem('oq:ultrassom:nomes') !== '0' } catch { return true }
  })
  const telaNomes = useRef<HTMLCanvasElement>(null)
  /** Régua: com o botão Medir ligado, dois toques na imagem dão a distância (pontos em pixels da imagem). */
  const [medindo, definirMedindo] = useState(false)
  const [medida, definirMedida] = useState<{ x: number; y: number }[]>([])
  /** Onde escrever os nomes, do último corte anatômico. */
  const rotulosDoCorte = useRef<PontoDeRotulo[] | null>(null)
  const desenharNomesRef = useRef<() => void>(() => {})
  const modoRef = useRef(modo)
  modoRef.current = modo
  /** A pose e a profundidade do corte que está no canvas (JSON); vazio = nenhum. */
  const chaveCorte = useRef('')
  const vistaPedida = useRef(vista)
  const poseRef = useRef(pose)
  /** Pressão da mão no transdutor, 0 (só encostado) a 1 (firme): a veia sob a face colapsa, a artéria não. */
  const [pressao, definirPressao] = useState(0)
  const pressaoRef = useRef(pressao)
  pressaoRef.current = pressao
  const ajustesRef = useRef(ajustes)
  poseRef.current = pose
  /** A pose de cada corte clássico já mirado (para "Me leva ao corte" e para a nota do desafio). */
  const posesDosCortes = useRef<Record<string, Pose>>({})
  const jaMirou = useRef(false)
  const levarAoCorteRef = useRef<(depois?: () => void) => void>(() => {})
  /**
   * Desafio "encontre o corte" (Etapa A): o transdutor começa longe do corte, o aluno procura e confere; a nota vai
   * de 0 a 100. Com dicas, a barra de proximidade e a correção principal aparecem ao vivo.
   */
  const [desafio, definirDesafio] = useState<{ vista: string; dicas: boolean; resultado: Comparacao | null } | null>(null)
  const desafioPendente = useRef<{ dicas: boolean } | null>(null)
  const [notas, definirNotas] = useState<Record<string, number>>(lerNotas)
  /** A animação do "Me leva ao corte". */
  const levando = useRef<number | null>(null)
  /** Imagem congelada (como o Freeze do aparelho): não pede quadros novos até descongelar ou mexer o transdutor. */
  const [congelado, definirCongelado] = useState(false)
  const congeladoRef = useRef(congelado)
  congeladoRef.current = congelado
  const pedirQuadroRef = useRef<() => void>(() => {})
  /** Os controles do transdutor e do aparelho recolhidos (no computador, deixa a lista de cortes inteira à vista). */
  const [controlesRecolhidos, definirControlesRecolhidos] = useState<boolean>(() => {
    try { return localStorage.getItem('oq:ultrassom:controles') === 'recolhidos' } catch { return false }
  })
  const [tourAberto, definirTourAberto] = useState<boolean>(() => {
    try { return localStorage.getItem('oq:ultrassom:tour') !== 'visto' } catch { return false }
  })
  ajustesRef.current = ajustes
  const pronto = fase.tipo === 'pronto'

  const porId = useMemo(() => new Map((catalogo?.estruturas ?? []).map((e) => [e.id, e])), [catalogo])

  /** O nome em português do que está num voxel (rótulo e tecido vêm do trabalhador). */
  const nomeDoVoxel = useCallback((rotulo: number, classe: number) => {
    if (classe === TECIDO.fora) return 'Gel (fora do corpo)'
    if (rotulo === ROTULO.pele) return 'Pele'
    if (rotulo === ROTULO.subcutaneo) return 'Tecido subcutâneo'
    if (rotulo === ROTULO.septo) return 'Gordura e fáscia entre os músculos'
    const id = ids.current[rotulo - 1] ?? ''
    const e = porId.get(id)
    if (!e) return regiao.nomes?.[id] ?? 'Partes moles'
    const n = nomeDe(e)
    if (classe === TECIDO.tendao || classe === TECIDO.tendinose) return /^tendão/i.test(n) ? n : `Tendão do ${n.charAt(0).toLowerCase()}${n.slice(1)}`
    if (classe === TECIDO.cartilagem) return regiao.id === 'ombro' ? 'Cartilagem articular da cabeça do úmero' : 'Cartilagem articular'
    return n
  }, [porId])

  // Monta tudo: o catálogo, as camadas do atlas, a cena 3D e o trabalhador que desenha o ultrassom.
  useEffect(() => {
    let vivo = true
    const imagem = tela.current
    const anatomia = telaAnatomia.current
    if (!palco.current || !imagem || !anatomia) return
    const cena = new Cena3D(palco.current, imagem, anatomia)
    cenaRef.current = cena
    const w = new Worker(new URL('../cena/trabalhador.ts', import.meta.url), { type: 'module' })
    trabalhador.current = w
    const enviar = (p: Pedido, t: Transferable[] = []) => w.postMessage(p, t)
    let pedindo = false
    let pararAtividade: (() => void) | undefined
    let numero = 0
    // O corte anatômico só muda com a pose ou a profundidade: é pedido de novo só quando essa chave muda.
    let chavePedida = ''

    const pedirQuadro = () => {
      if (!vivo || pedindo || document.hidden || congeladoRef.current) return
      pedindo = true
      const estilo = modoRef.current === 'contorno' ? 'contorno' : 'ilustracao'
      const chave = JSON.stringify([poseRef.current, ajustesRef.current.profundidadeMm, pressaoRef.current, pintarRef.current, estilo])
      const comAnatomia = modoRef.current !== 'ultrassom' && chave !== chaveCorte.current
      chavePedida = comAnatomia ? chave : ''
      enviar({ tipo: 'quadro', numero: ++numero, pose: poseRef.current, ajustes: ajustesRef.current, largura: LADO_IMAGEM, altura: alturaDaImagem(ajustesRef.current.profundidadeMm, regiao.sonda), anatomia: comAnatomia, estilo, pressao: pressaoRef.current, pintar: pintarRef.current })
    }

    w.onmessage = (ev: MessageEvent<Resposta>) => {
      if (!vivo) return
      const r = ev.data
      if (r.tipo === 'progresso') definirFase({ tipo: 'montando', fracao: r.fracao, etapa: r.etapa })
      else if (r.tipo === 'erro') {
        pararAtividade?.()
        pararAtividade = undefined
        definirFase({ tipo: 'erro', mensagem: r.mensagem })
      } else if (r.tipo === 'pronto') {
        ids.current = r.ids
        definirGruposPresentes(r.grupos || PINTAR_TUDO)
        pele.current = new SkinSurface(r.superficie)
        cena.definirPele(r.superficie)
        definirFase({ tipo: 'pronto' })
        const v = regiao.vistas.find((x) => x.id === regiao.vistaInicial) ?? regiao.vistas[0]
        enviar({ tipo: 'mirar', alvo: v.alvo, soTendao: !!v.soTendao, caminhoMaisCurto: !!v.caminhoMaisCurto, deFrente: !!v.deFrente, recorte: v.recorte, phiDeg: v.phiDeg, zPeleMm: v.zPeleMm })
      } else if (r.tipo === 'mirado') {
        const v = regiao.vistas.find((x) => x.alvo === r.alvo && x.id === vistaPedida.current) ?? regiao.vistas.find((x) => x.alvo === r.alvo)
        if (v && r.phiDeg !== null) {
          const poseDoCorte = { phiDeg: r.phiDeg, zMm: r.zMm, rotationDeg: v.rotacaoDeg, tiltDeg: v.inclinacaoDeg ?? 0, rockDeg: 0 }
          posesDosCortes.current[v.id] = poseDoCorte
          const pendente = desafioPendente.current
          desafioPendente.current = null
          if (pendente && levando.current !== null) { cancelAnimationFrame(levando.current); levando.current = null }
          if (pendente && pele.current) {
            // Desafio: o corte fica guardado, e o transdutor começa longe dele.
            const s = pele.current
            definirPose(poseInicialDoDesafio(poseDoCorte, s.mmPerDegree(poseDoCorte.phiDeg, poseDoCorte.zMm), [s.zMin + 8, s.zMax - 12]))
            definirDesafio({ vista: v.id, dicas: pendente.dicas, resultado: null })
          } else if (jaMirou.current) {
            // Trocar de corte anda até ele (o aluno vê o caminho); o primeiro corte, ao abrir, já começa no lugar.
            levarAoCorteRef.current()
          } else {
            definirPose(poseDoCorte)
          }
          jaMirou.current = true
          // O trilho parte daqui: guarda a posição e o plano do corte.
          pararTrilhoRef.current()
          if (v.trilho && pele.current) {
            baseTrilho.current = { pose: poseDoCorte, quadro: frameFromPose(pele.current, poseDoCorte, 0) }
            definirPosTrilho(0)
          } else {
            baseTrilho.current = null
            definirPosTrilho(null)
          }
          // O preset do corte: frequência, ganho e profundidade da vista, e o foco na altura do alvo.
          alvoMmRef.current = r.alvoMm ?? null
          const foco = Math.round(Math.min(v.profundidadeMm - 4, Math.max(6, r.alvoMm ?? v.profundidadeMm * 0.45)))
          definirAjustes((a) => ({ ...a, profundidadeMm: v.profundidadeMm, focoMm: foco, frequenciaMHz: v.frequenciaMHz, ganhoDb: v.ganhoDb ?? 0 }))
          definirPressao(0)
        }
        pedirQuadro()
      } else if (r.tipo === 'quadro') {
        pedindo = false
        if (imagem.height !== r.altura) {
          // Outra profundidade: os dois canvas mudam de altura (e se apagam), o corte é pedido de novo.
          imagem.height = r.altura
          anatomia.height = r.altura
          delete anatomia.dataset.desenhado
          rotulosDoCorte.current = null
          if (!r.anatomia) chaveCorte.current = ''
          cena.redimensionou()
        }
        const ctx = imagem.getContext('2d')
        if (ctx) {
          ctx.putImageData(new ImageData(new Uint8ClampedArray(r.rgba), r.largura, r.altura), 0, 0)
          pararAtividade ??= sinalizarUltrassom(regiao.id)
          desenharEscala(ctx, r.view)
          if (centroLiquido.current) desenharLiquido(ctx, centroLiquido.current, liquidoRef.current, r.quadro, r.view)
          const ag = agulhaRef.current
          if (ag) {
            desenharAgulha(ctx, ag, r.quadro, r.view)
            definirPontaVisivel(pontaNoPlano(ag, r.quadro, r.view, ajustesRef.current.profundidadeMm))
          }
        }
        const camada = anatomia.getContext('2d')
        if (r.anatomia && camada) {
          camada.putImageData(new ImageData(new Uint8ClampedArray(r.anatomia), r.largura, r.altura), 0, 0)
          desenharEscala(camada, r.view)
          chaveCorte.current = chavePedida
          // Marca para a captura de telas e para quem testa: o corte do plano atual está na tela.
          anatomia.dataset.desenhado = '1'
          cena.atualizarAnatomia()
          rotulosDoCorte.current = r.rotulos
        }
        view.current = r.view
        quadroAtual.current = r.quadro
        definirContato(r.contato)
        definirAnisotropia(r.anisotropia)
        cena.atualizarSonda(r.quadro, r.view, ajustesRef.current.profundidadeMm, regiao.sonda === 'curvilinear')
        desenharNomesRef.current()
        // Ao vivo: o próximo quadro sai logo depois (o ruído e a persistência dão a cara de aparelho ligado).
        setTimeout(() => requestAnimationFrame(pedirQuadro), Math.max(0, 40 - r.ms))
      }
    }
    pedirQuadroRef.current = pedirQuadro
    w.onerror = () => {
      if (!vivo) return
      pararAtividade?.()
      pararAtividade = undefined
      definirFase({ tipo: 'erro', mensagem: 'O motor do ultrassom não abriu neste navegador.' })
    }
    const aoVoltar = () => pedirQuadro()
    document.addEventListener('visibilitychange', aoVoltar)

    ;(async () => {
      try {
        if (regiao.modelo) {
          // Obstetrícia e quadril do bebê: nada a baixar. O modelo sai do código; a cena 3D desenha as peças principais.
          const modelo = modeloPorChave(regiao.modelo)
          cena.adicionarPecas(pecasDoFeto(modelo.pecas3d))
          cena.enquadrar(regiao.centro ?? centroDaCaixa(regiao), regiao.camera, regiao.distanciaCamera)
          definirFase({ tipo: 'montando', fracao: 0, etapa: 'Preparando o motor' })
          enviar({ tipo: 'montar', versao: regiao.versao, malhas: [], caixa: regiao.caixa, sonda: regiao.sonda, opcoes: {}, modelo: regiao.modelo })
          return
        }
        const cat = (await carregarCatalogo()) as Catalogo
        if (!vivo) return
        definirCatalogo(cat)
        carregarNomesTa2().then(registrarNomesTa2).catch(() => {})
        carregarAnatomia().then((a) => registrarNomes(Object.fromEntries(a.registros.filter((r) => r.ids.length === 1).map((r) => [r.ids[0], r.nome])))).catch(() => {})
        const escolhidas = cat.estruturas.map((e) => ({ e, papel: regiao.papel(e) })).filter((x): x is { e: Estrutura; papel: NonNullable<ReturnType<Regiao['papel']>> } => x.papel !== null)
        const fracoes = regiao.camadas.map(() => 0)
        const pesos = regiao.camadas.map((c) => cat.camadas[c].kb)
        const somaPesos = pesos.reduce((a, b) => a + b, 0)
        const mapas = await Promise.all(regiao.camadas.map((c, i) => carregarCamada(c, cat.camadas[c].arquivo, (f) => {
          fracoes[i] = f
          if (vivo) definirFase({ tipo: 'baixando', fracao: fracoes.reduce((s, x, j) => s + x * pesos[j], 0) / somaPesos })
        })))
        if (!vivo) return
        const geometria = new Map<string, BufferGeometry>()
        for (const m of mapas) for (const [id, g] of m) geometria.set(id, g)
        const pecas: Peca[] = []
        const malhas: MalhaCena[] = []
        for (const { e, papel } of escolhidas) {
          const original = geometria.get(e.id)
          if (!original) continue
          const g = regiao.giro ? girarGeometria(regiao.giro, original) : original
          if (papel !== 'arteria' && papel !== 'veia' && papel !== 'nervo' && papel !== 'bainha') pecas.push({ id: e.id, geometria: g, cor: corDe(e, grupoDe(e)), tipo: papel === 'osso' ? 'osso' : papel === 'musculo' || papel === 'orgao' ? 'musculo' : 'outro' })
          const orgao = regiao.orgaos?.[e.id]
          malhas.push({
            id: e.id, papel, tendaoAteMm: regiao.tendoes[e.id]?.ateMm, tendaoAteAbaixoDoTopoMm: regiao.tendoes[e.id]?.abaixoDoTopoMm,
            tecido: orgao?.tecido, tecidoCasca: orgao?.casca, prioridade: orgao?.prioridade, tubo: orgao?.tubo, paredeMm: orgao?.paredeMm, ...copiarMalha(g),
          })
        }
        cena.adicionarPecas(pecas)
        cena.enquadrar(regiao.centro ?? centroDaCaixa(regiao), regiao.camera, regiao.distanciaCamera)
        definirFase({ tipo: 'montando', fracao: 0, etapa: 'Preparando o motor' })
        const transferir = malhas.flatMap((m) => (m.indices ? [m.posicoes.buffer, m.indices.buffer] : [m.posicoes.buffer]))
        enviar({
          tipo: 'montar', versao: regiao.versao, malhas, caixa: regiao.caixa, pressaoNoMotor: regiao.pressaoNoMotor, sonda: regiao.sonda,
          opcoes: { umero: regiao.osso, glenoide: regiao.articulacao, bolsa: regiao.bolsa, tendaoRaioMm: regiao.tendaoRaioMm, tecidoDoVao: regiao.tecidoDoVao, subcutaneoMm: regiao.subcutaneoMm, liquidoLivre: regiao.liquidoLivre },
        }, transferir)
      } catch {
        if (vivo) definirFase({ tipo: 'erro', mensagem: `Não foi possível baixar a região (${regiao.nome.toLowerCase()}) do atlas. Verifique a conexão e tente de novo.` })
      }
    })()

    cena.aoTocarPele = (p) => {
      const s = pele.current
      if (!s) return
      pararAutomaticosRef.current()
      const { phiDeg, zMm } = s.locate(paraMotor(p))
      definirPose((atual) => ({ ...atual, phiDeg, zMm }))
    }
    // Pegar o transdutor no 3D e arrastar pela pele; a roda do mouse sobre ele gira.
    cena.aoArrastarSonda = (p) => {
      const s = pele.current
      if (!s) return
      pararAutomaticosRef.current()
      const { phiDeg, zMm } = s.locate(paraMotor(p))
      definirNome(null)
      definirPose((atual) => ({ ...atual, phiDeg, zMm: Math.min(s.zMax - 12, Math.max(s.zMin + 8, zMm)) }))
    }
    cena.aoGirarSonda = (graus) => {
      pararAutomaticosRef.current()
      definirNome(null)
      definirPose((atual) => ({ ...atual, rotationDeg: (atual.rotationDeg + graus + 360) % 360 }))
    }

    return () => {
      vivo = false
      pararAtividade?.()
      document.removeEventListener('visibilitychange', aoVoltar)
      w.terminate()
      trabalhador.current = null
      cena.descartar()
      cenaRef.current = null
    }
  }, [])

  /** O pedido de "achar" em curso; sair ou recomeçar o procedimento o invalida. */
  const pedidoAchar = useRef(0)
  const trocarAgulha = (a: Agulha | null) => {
    agulhaRef.current = a
    definirAgulhaEstado(a)
  }
  /** Some com o líquido injetado (ao sair, recomeçar ou inserir de novo); tirar a agulha o deixa onde está. */
  const limparLiquido = () => {
    if (animLiquido.current !== null) cancelAnimationFrame(animLiquido.current)
    animLiquido.current = null
    centroLiquido.current = null
    liquidoRef.current = 0
    definirLiquido(0)
  }
  const iniciarProcedimento = (p: Procedimento) => {
    definirDesafio(null)
    definirQuiz(null)
    definirMedindo(false)
    definirMedida([])
    trocarAgulha(null)
    limparLiquido()
    definirAvaliacao(null)
    pedidoAchar.current = 0
    definirModoAgulha(p.modo)
    definirProcedimento(p)
    escolherVista(p.vista)
  }
  const sairDoProcedimento = () => {
    pedidoAchar.current = 0
    trocarAgulha(null)
    limparLiquido()
    definirAvaliacao(null)
    definirProcedimento(null)
  }
  const inserir = () => {
    const q = quadroAtual.current
    const w = trabalhador.current
    if (!q || !procedimento) return
    const meiaFace = regiao.sonda === 'curvilinear' ? 25 : LARGURA_LINEAR_MM / 2
    const ids = [...(procedimento.alvos ?? []), ...(procedimento.perto?.ids ?? [])]
    const comecar = (a: Agulha) => { limparLiquido(); trocarAgulha({ ...a, inseridaMm: 6 }) }
    const semAlvo = () => {
      const fundo = alvoMmRef.current ?? ajustes.profundidadeMm * 0.45
      const graus = (Math.atan2(fundo, modoAgulha === 'no-plano' ? meiaFace + 3 : 7) * 180) / Math.PI
      comecar(inserirAgulha(q, modoAgulha, Math.min(70, Math.max(10, Math.round(graus))), meiaFace, procedimento.lado))
    }
    if (!w || !ids.length) return semAlvo()
    // O motor acha o alvo no plano da imagem; a agulha parte mirando nele (no plano) ou cruza o plano na altura dele.
    const numero = 1 + Math.floor(Math.random() * 1e9)
    pedidoAchar.current = numero
    const resposta = (e: MessageEvent<Resposta>) => {
      if (e.data.tipo !== 'achado' || e.data.numero !== numero) return
      w.removeEventListener('message', resposta)
      if (pedidoAchar.current !== numero) return
      pedidoAchar.current = 0
      const { a, d } = e.data
      if (agulhaBarra.current) agulhaBarra.current.dataset.mira = a === null || d === null ? 'sem alvo' : `${a.toFixed(1)} ${d.toFixed(1)}`
      if (a === null || d === null) return semAlvo()
      if (modoAgulha === 'no-plano') return comecar(agulhaAteOAlvo(q, a, d, meiaFace, procedimento.lado))
      const base = inserirAgulha(q, 'fora-do-plano', 45, meiaFace)
      const entrada = [0, 1, 2].map((e2) => base.entrada[e2] + q.lateral[e2] * a) as unknown as Agulha['entrada']
      comecar({ ...base, entrada, anguloDeg: Math.round((Math.atan2(d, 7) * 180) / Math.PI) })
    }
    w.addEventListener('message', resposta)
    w.postMessage({ tipo: 'achar', numero, quadro: q, ids, larguraMm: Math.min(2 * meiaFace, 60), profundidadeMm: ajustes.profundidadeMm } satisfies Pedido)
  }
  const mexerAgulha = (m: { avancar?: number; angulo?: number }) => {
    const a = agulhaRef.current
    if (!a) return
    const novo: Agulha = {
      ...a,
      inseridaMm: Math.min(COMPRIMENTO_MAXIMO_MM, Math.max(2, a.inseridaMm + (m.avancar ?? 0))),
      anguloDeg: Math.min(80, Math.max(5, a.anguloDeg + (m.angulo ?? 0))),
    }
    agulhaRef.current = novo
    definirAgulhaEstado(novo)
  }
  const injetar = () => {
    if (!agulhaRef.current) return
    if (animLiquido.current !== null) cancelAnimationFrame(animLiquido.current)
    // O líquido nasce onde a ponta está agora e fica ali (no corpo), mesmo que a agulha ande depois.
    centroLiquido.current = pontaDaAgulha(agulhaRef.current)
    const inicio = performance.now()
    const passo = () => {
      const f = Math.min(1, (performance.now() - inicio) / 1200)
      liquidoRef.current = 4 * Math.sqrt(f)
      definirLiquido(liquidoRef.current)
      animLiquido.current = f < 1 ? requestAnimationFrame(passo) : null
    }
    animLiquido.current = requestAnimationFrame(passo)
  }

  // A agulha no 3D e o que a ponta toca (o trabalhador sonda o volume na ponta).
  useEffect(() => {
    const w = trabalhador.current
    if (!agulha) {
      cenaRef.current?.definirAgulha()
      definirAvaliacao(null)
      return
    }
    const ponta = pontaDaAgulha(agulha)
    cenaRef.current?.definirAgulha(agulha.entrada, ponta)
    if (!w || !procedimento) return
    const numero = Math.floor(Math.random() * 1e9)
    const resposta = (e: MessageEvent<Resposta>) => {
      if (e.data.tipo !== 'sondado' || e.data.numero !== numero) return
      w.removeEventListener('message', resposta)
      const id = ids.current[e.data.rotulo - 1] ?? ''
      const nomeAqui = e.data.rotulo === 0 && e.data.classe === 0 ? 'fora do corpo' : nomeDoVoxel(e.data.rotulo, e.data.classe)
      definirAvaliacao(avaliarPonta(procedimento, { id, nome: nomeAqui, distanciaMm: e.data.distanciaMm }))
    }
    w.addEventListener('message', resposta)
    w.postMessage({ tipo: 'sondar', numero, ponto: ponta, perto: procedimento.perto?.ids ?? procedimento.alvos, raioMm: 16 } satisfies Pedido)
    return () => w.removeEventListener('message', resposta)
  }, [agulha, procedimento, nomeDoVoxel])

  // Etapa G6: a manobra dinâmica em curso e quanto dela já foi feito (0 a 1).
  const [manobra, definirManobra] = useState<Manobra | null>(null)
  const [fracaoManobra, definirFracaoManobra] = useState(0)
  const moverManobra = (m: Manobra | null, fracao: number) => {
    definirFracaoManobra(fracao)
    trabalhador.current?.postMessage({ tipo: 'manobra', movimentos: m?.movimentos ?? [], fracao: m ? fracao : 0 } satisfies Pedido)
    // O corte anatômico do mesmo plano mudou: pede de novo.
    chaveCorte.current = ''
  }
  const iniciarManobra = (m: Manobra) => {
    sairDoProcedimento()
    escolherVista(m.vista)
    definirManobra(m)
    moverManobra(m, 0)
  }
  const sairDaManobra = () => {
    if (!manobra) return
    definirManobra(null)
    moverManobra(null, 0)
  }

  const escolherVista = (id: string) => {
    const v = regiao.vistas.find((x) => x.id === id)
    if (!v || !trabalhador.current) return
    vistaPedida.current = id
    pararVarredura(false)
    definirVista(id)
    definirNome(null)
    trabalhador.current.postMessage({ tipo: 'mirar', alvo: v.alvo, soTendao: !!v.soTendao, caminhoMaisCurto: !!v.caminhoMaisCurto, deFrente: !!v.deFrente, recorte: v.recorte, phiDeg: v.phiDeg, zPeleMm: v.zPeleMm } satisfies Pedido)
  }

  useEffect(() => { cenaRef.current?.opacidadeMusculos(musculos) }, [musculos])

  // A opacidade do corte, no monitor e no plano do 3D.
  // Pintando só alguns grupos, o resto já é transparente: a cor vem forte para a estrutura se destacar.
  const opacidadeCorte = modo === 'ultrassom' ? 0 : modo === 'anatomia' || modo === 'contorno' ? 1 : (pintar & gruposPresentes) !== gruposPresentes ? Math.max(mistura, 0.8) : mistura
  useEffect(() => { cenaRef.current?.opacidadeAnatomia(opacidadeCorte) }, [opacidadeCorte])

  /**
   * Os nomes no corte e a orientação nos cantos, num canvas próprio na resolução da tela (o texto sai nítido no
   * celular). Os nomes só nos modos com o corte, sem quiz (entregaria a resposta) e com o botão Nomes ligado.
   */
  const desenharNomes = () => {
    const c = telaNomes.current
    const imagem = tela.current
    const v = view.current
    const q = quadroAtual.current
    if (!c || !imagem) return
    const { escala } = areaDesenhada(imagem)
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const W = Math.max(1, Math.round(imagem.width * escala * dpr))
    const H = Math.max(1, Math.round((W * imagem.height) / imagem.width))
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, W, H)
    if (!v || !q || !pronto) return
    const px = W / imagem.width
    const fonte = Math.round(11.5 * dpr)
    const claro = modo === 'anatomia' || (modo === 'juntos' && opacidadeCorte >= 0.55)
    const tinta = claro ? '#14201e' : '#ffffff'
    const halo = claro ? 'rgba(255, 255, 255, 0.92)' : 'rgba(0, 0, 0, 0.85)'
    ctx.lineJoin = 'round'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    const escrever = (t: string, x: number, y: number, cor = tinta, borda = halo) => {
      ctx.lineWidth = Math.max(2, fonte * 0.28)
      ctx.strokeStyle = borda
      ctx.strokeText(t, x, y)
      ctx.fillStyle = cor
      ctx.fillText(t, x, y)
    }
    // Orientação: a direção do corpo para cada lado da imagem, nos cantos de cima.
    const tipo: TipoDeRegiao = regiao.sonda === 'curvilinear' || regiao.id === 'pescoco' ? 'tronco' : regiao.id === 'punho' ? 'punho' : 'membro'
    const direito = regiao.caixa.min[0] + regiao.caixa.max[0] < 0
    const a0 = pixelToPlane(v, 0, 0).a, a1 = pixelToPlane(v, v.width - 1, 0).a
    const sinal = a1 >= a0 ? 1 : -1
    const L = q.lateral
    const paraDireita = palavraDaDirecao([L[0] * sinal, L[1] * sinal, L[2] * sinal], tipo, direito)
    const paraEsquerda = palavraDaDirecao([-L[0] * sinal, -L[1] * sinal, -L[2] * sinal], tipo, direito)
    ctx.font = `600 ${Math.round(fonte * 0.92)}px system-ui, sans-serif`
    const ocupado: { x0: number; y0: number; x1: number; y1: number }[] = []
    const yCanto = fonte * 1.1
    const cinza = 'rgba(230, 240, 238, 0.85)'
    if (paraEsquerda) {
      const w = ctx.measureText(paraEsquerda).width
      ctx.textAlign = 'left'
      escrever(paraEsquerda, 26 * dpr, yCanto, cinza, 'rgba(0, 0, 0, 0.8)')
      ocupado.push({ x0: 0, y0: 0, x1: 26 * dpr + w + 6, y1: yCanto * 2 })
    }
    if (paraDireita) {
      const w = ctx.measureText(paraDireita).width
      ctx.textAlign = 'right'
      escrever(paraDireita, W - 30 * dpr, yCanto, cinza, 'rgba(0, 0, 0, 0.8)')
      ocupado.push({ x0: W - 30 * dpr - w - 6, y0: 0, x1: W, y1: yCanto * 2 })
    }
    ctx.textAlign = 'center'
    // A régua da direita também fica livre.
    ocupado.push({ x0: W - 34 * dpr, y0: 0, x1: W, y1: H })
    // A régua: os pontos, a linha e a distância em mm (a imagem tem a mesma escala nos dois eixos).
    const regua = () => {
      if (!medida.length) return
      const pts = medida.map((m) => ({ x: m.x * px, y: m.y * px }))
      ctx.strokeStyle = '#7cf2dc'
      ctx.fillStyle = '#7cf2dc'
      ctx.lineWidth = Math.max(1.5, dpr * 1.4)
      ctx.setLineDash([6 * dpr, 4 * dpr])
      if (pts.length === 2) { ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke() }
      ctx.setLineDash([])
      for (const p of pts) {
        const r = 5 * dpr
        ctx.beginPath(); ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x + r, p.y); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x, p.y + r); ctx.stroke()
      }
      if (pts.length === 2) {
        const mmTotal = Math.hypot(medida[1].x - medida[0].x, medida[1].y - medida[0].y) * v.mmPerPixel
        const texto = mmTotal >= 10 ? `${(mmTotal / 10).toFixed(2).replace('.', ',')} cm` : `${mmTotal.toFixed(1).replace('.', ',')} mm`
        ctx.font = `700 ${Math.round(fonte * 1.1)}px system-ui, sans-serif`
        ctx.textAlign = 'center'
        const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2 - fonte * 1.1
        escrever(texto, mx, Math.max(fonte, my), '#7cf2dc', 'rgba(0, 0, 0, 0.9)')
      }
    }
    const pontos = rotulosDoCorte.current
    // Quadril do bebê: as linhas de Graf, por cima de tudo (menos no quiz).
    const graf = () => { if (regiao.graf && grafLigado && !quiz) desenharLinhasDeGraf(ctx, regiao.graf, q, v, px, dpr, fonte, H) }
    if (modo === 'ultrassom' || !nomesLigados || quiz || !pontos) { regua(); graf(); return }
    const idAlvo = regiao.vistas.find((x) => x.id === vista)?.alvo ?? ''
    const alvo = porId.get(idAlvo)
    const nomeAlvo = alvo ? nomeDe(alvo).toLowerCase() : (regiao.nomes?.[idAlvo] ?? '').toLowerCase()
    const porTexto = new Map<string, NomeParaPor>()
    for (const r of pontos) {
      const completo = nomeDoVoxel(r.chave >>> 8, r.chave & 0xff)
      if (completo === 'Gel (fora do corpo)' || completo === 'Partes moles' || completo === 'Gordura e fáscia entre os músculos') continue
      const grupo = grupoDaChave(r.chave)
      // Nervos e vasos aparecem mesmo pequenos; o resto, só o que dá para ver.
      if (grupo > 1 && r.area < 0.002) continue
      const baixo = completo.toLowerCase()
      const ehAlvo = !!nomeAlvo && (baixo === nomeAlvo || baixo === `tendão do ${nomeAlvo}`)
      const texto = nomeCurto(completo)
      const n: NomeParaPor = { texto, x: r.x * W, y: r.y * H, raio: r.raio * W, prioridade: (ehAlvo ? -10 : grupo) - Math.min(0.99, r.area * 4) }
      const antes = porTexto.get(texto)
      if (!antes || n.raio > antes.raio) porTexto.set(texto, antes ? { ...n, prioridade: Math.min(n.prioridade, antes.prioridade) } : n)
    }
    ctx.font = `600 ${fonte}px system-ui, sans-serif`
    const largura = new Map<string, number>()
    const medir = (t: string) => largura.get(t) ?? (largura.set(t, ctx.measureText(t).width), largura.get(t)!)
    // Quantos nomes cabem sem virar um emaranhado: pela área da imagem na tela (cerca de 1 a cada 120 × 120 px).
    const maximo = Math.max(6, Math.min(16, Math.round((W / dpr) * (H / dpr) / 14000)))
    const postos = distribuirNomes([...porTexto.values()], medir, fonte * 1.15, { x0: 2, y0: 2, x1: W - 2, y1: H - 2 }, ocupado, maximo)
    for (const p of postos) {
      if (!p.ancora) continue
      const b = pontaDaLinha(p)
      ctx.lineWidth = Math.max(2.4, px * 1.6)
      ctx.strokeStyle = halo
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(p.ancora.x, p.ancora.y); ctx.stroke()
      ctx.lineWidth = Math.max(1, px * 0.7)
      ctx.strokeStyle = tinta
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(p.ancora.x, p.ancora.y); ctx.stroke()
      ctx.fillStyle = tinta
      ctx.beginPath(); ctx.arc(p.ancora.x, p.ancora.y, Math.max(1.6, fonte * 0.16), 0, Math.PI * 2); ctx.fill()
    }
    for (const p of postos) {
      // O alvo do corte em destaque: o nome numa pílula verde.
      if (p.prioridade < -5) {
        ctx.fillStyle = '#1b6b5f'
        const r = p.altura / 2
        ctx.beginPath(); ctx.roundRect(p.cx - p.largura / 2 - r * 0.3, p.cy - r, p.largura + r * 0.6, p.altura, r); ctx.fill()
        escrever(p.texto, p.cx, p.cy, '#ffffff', 'rgba(0, 0, 0, 0)')
      } else escrever(p.texto, p.cx, p.cy)
    }
    regua()
    graf()
  }
  desenharNomesRef.current = desenharNomes
  // A medida vale para a imagem em que foi feita: mexeu o transdutor ou a profundidade, ela sai.
  useEffect(() => { definirMedida([]) }, [pose, ajustes.profundidadeMm])
  useEffect(() => { desenharNomes() })
  useEffect(() => {
    const aoMudar = () => desenharNomesRef.current()
    window.addEventListener('resize', aoMudar)
    return () => window.removeEventListener('resize', aoMudar)
  }, [])

  // Ao voltar para Anatomia ou Juntos depois de mexer no transdutor, o corte velho sai na hora (o novo chega no
  // quadro seguinte), para nunca mostrar a anatomia de um plano que não é o da imagem.
  useEffect(() => {
    const c = telaAnatomia.current
    if (modo === 'ultrassom' || !c) return
    if (chaveCorte.current !== JSON.stringify([pose, ajustes.profundidadeMm, pressao, pintar, modo === 'contorno' ? 'contorno' : 'ilustracao'])) {
      c.getContext('2d')?.clearRect(0, 0, c.width, c.height)
      delete c.dataset.desenhado
      rotulosDoCorte.current = null
    }
    // Só na troca de modo: durante o movimento o laço de quadros troca o corte sozinho.
  }, [modo])

  /**
   * Trilho com explicação (04/12/2026): o controle leva o transdutor pela elevação a partir do corte, com um texto
   * em cada parada (regioes/<região>: `trilho` da vista). O botão de tocar anda sozinho de uma ponta à outra.
   */
  const baseTrilho = useRef<{ pose: Pose; quadro: Quadro } | null>(null)
  const [posTrilho, definirPosTrilho] = useState<number | null>(null)
  const animTrilho = useRef<number | null>(null)
  const [tocandoTrilho, definirTocandoTrilho] = useState(false)
  const irTrilho = (mm: number) => {
    const b = baseTrilho.current, s = pele.current
    if (!b || !s) return
    // + é distal no membro (caudal no tronco): a elevação aponta para um lado ou outro conforme o giro do transdutor.
    const sinal = b.quadro.elevation[2] > 0 ? -1 : 1
    const alvo = [0, 1, 2].map((e) => b.quadro.origin[e] + b.quadro.elevation[e] * mm * sinal) as unknown as Quadro['origin']
    const { phiDeg, zMm } = s.locate(alvo)
    definirNome(null)
    definirPose({ ...b.pose, phiDeg, zMm: Math.min(s.zMax - 12, Math.max(s.zMin + 8, zMm)) })
    definirPosTrilho(mm)
  }
  const pararTrilho = () => {
    if (animTrilho.current !== null) cancelAnimationFrame(animTrilho.current)
    animTrilho.current = null
    definirTocandoTrilho(false)
  }
  const pararTrilhoRef = useRef(pararTrilho)
  pararTrilhoRef.current = pararTrilho
  const vistaAtual = regiao.vistas.find((x) => x.id === vista)
  const tocarTrilho = () => {
    const t = vistaAtual?.trilho
    if (!t) return
    if (animTrilho.current !== null) { pararTrilho(); return }
    let mm = posTrilho === null || posTrilho >= t.ateMm - 0.5 ? t.deMm : posTrilho
    let antes = performance.now()
    pararVarredura(false)
    definirTocandoTrilho(true)
    // Cerca de 6 mm por segundo: dá tempo de ler cada parada.
    const passo = (agora: number) => {
      mm = Math.min(t.ateMm, mm + ((agora - antes) / 1000) * 6)
      antes = agora
      irTrilho(mm)
      if (mm >= t.ateMm) { pararTrilho(); return }
      animTrilho.current = requestAnimationFrame(passo)
    }
    animTrilho.current = requestAnimationFrame(passo)
  }
  useEffect(() => () => { if (animTrilho.current !== null) cancelAnimationFrame(animTrilho.current) }, [])
  const paradaAtual = vistaAtual?.trilho && posTrilho !== null
    ? vistaAtual.trilho.paradas.reduce((a, b) => (Math.abs(b.mm - posTrilho) < Math.abs(a.mm - posTrilho) ? b : a))
    : null

  /**
   * Varredura automática: o transdutor anda para a frente e para trás, perpendicular ao plano da imagem (±15 mm em
   * 4 s), e volta ao ponto de partida, como quem passa pela estrutura para ver de onde ela vem e para onde vai.
   */
  const varredura = useRef<{ quadro: Quadro; pose: Pose; inicio: number; pedido: number } | null>(null)
  const [varrendo, definirVarrendo] = useState(false)
  const pararVarredura = useCallback((voltar: boolean) => {
    const v = varredura.current
    if (!v) return
    cancelAnimationFrame(v.pedido)
    varredura.current = null
    definirVarrendo(false)
    if (voltar) definirPose(v.pose)
  }, [])
  const varrer = useCallback(() => {
    if (varredura.current) { pararVarredura(true); return }
    const q = quadroAtual.current, s = pele.current
    if (!q || !s) return
    pararTrilhoRef.current()
    definirNome(null)
    const v = { quadro: q, pose: poseRef.current, inicio: performance.now(), pedido: 0 }
    varredura.current = v
    definirVarrendo(true)
    const passo = () => {
      if (varredura.current !== v) return
      const t = (performance.now() - v.inicio) / VARREDURA_MS
      if (t >= 1) { pararVarredura(true); return }
      const mm = VARREDURA_MM * Math.sin(2 * Math.PI * t)
      const alvo = [0, 1, 2].map((e) => v.quadro.origin[e] + v.quadro.elevation[e] * mm) as unknown as Quadro['origin']
      const { phiDeg, zMm } = s.locate(alvo)
      definirPose({ ...v.pose, phiDeg, zMm: Math.min(s.zMax - 12, Math.max(s.zMin + 8, zMm)) })
      v.pedido = requestAnimationFrame(passo)
    }
    v.pedido = requestAnimationFrame(passo)
  }, [pararVarredura])
  useEffect(() => () => { if (varredura.current) cancelAnimationFrame(varredura.current.pedido) }, [])
  // Qualquer movimento à mão (no 3D, na imagem ou com dois dedos) para o trilho e a varredura, que senão puxariam o
  // transdutor de volta no quadro seguinte.
  const pararAutomaticosRef = useRef(() => {})
  pararAutomaticosRef.current = () => {
    pararVarredura(false)
    pararTrilhoRef.current()
    if (levando.current !== null) { cancelAnimationFrame(levando.current); levando.current = null }
    if (congeladoRef.current) { definirCongelado(false); congeladoRef.current = false; requestAnimationFrame(() => pedirQuadroRef.current()) }
  }

  // Movimentos do transdutor em termos de quem examina: deslizar (mm na pele), girar, inclinar e balançar (graus).
  const mover = useCallback((m: { deslizarMm?: [number, number]; girar?: number; inclinar?: number; balancar?: number }) => {
    pararAutomaticosRef.current()
    const s = pele.current
    if (!s) return
    definirNome(null)
    definirPose((p) => {
      let { phiDeg, zMm } = p
      if (m.deslizarMm) {
        phiDeg += m.deslizarMm[0] / s.mmPerDegree(phiDeg, zMm)
        zMm = Math.min(s.zMax - 12, Math.max(s.zMin + 8, zMm + m.deslizarMm[1]))
      }
      const limitar = (x: number, l: number) => Math.max(-l, Math.min(l, x))
      return {
        phiDeg,
        zMm,
        rotationDeg: (p.rotationDeg + (m.girar ?? 0) + 360) % 360,
        tiltDeg: limitar(p.tiltDeg + (m.inclinar ?? 0), 40),
        rockDeg: limitar(p.rockDeg + (m.balancar ?? 0), 25),
      }
    })
  }, [pararVarredura])

  const recolherControles = (recolher: boolean) => {
    definirControlesRecolhidos(recolher)
    try { localStorage.setItem('oq:ultrassom:controles', recolher ? 'recolhidos' : 'abertos') } catch { /* sem armazenamento */ }
  }
  /** "Me leva ao corte": o transdutor anda até o corte escolhido em pouco mais de 1 s, para o aluno ver o caminho. */
  const levarAoCorte = useCallback((depois?: () => void) => {
    const alvo = posesDosCortes.current[vistaPedida.current]
    if (!alvo) return
    pararAutomaticosRef.current()
    definirNome(null)
    const de = poseRef.current
    const inicio = performance.now()
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / 1300)
      definirPose(interpolarPose(de, alvo, t))
      if (t < 1) levando.current = requestAnimationFrame(passo)
      else { levando.current = null; depois?.() }
    }
    levando.current = requestAnimationFrame(passo)
  }, [])
  levarAoCorteRef.current = levarAoCorte

  const iniciarDesafio = (id: string, dicas: boolean) => {
    // Uma ida ao corte em curso terminaria no alvo por cima da pose sorteada (nota 100 sem procurar).
    if (levando.current !== null) { cancelAnimationFrame(levando.current); levando.current = null }
    sairDoProcedimento()
    definirQuiz(null)
    definirMedindo(false)
    desafioPendente.current = { dicas }
    escolherVista(id)
  }
  const conferirDesafio = () => {
    const d = desafio, s = pele.current, alvo = d && posesDosCortes.current[d.vista]
    if (!d || !s || !alvo) return
    const c = compararPoses(poseRef.current, alvo, s.mmPerDegree(alvo.phiDeg, alvo.zMm))
    definirDesafio({ ...d, resultado: c })
    definirNotas(guardarNota(`${regiao.id}/${d.vista}`, c.nota))
  }
  const proximoDesafio = () => {
    if (!desafio) return
    const i = regiao.vistas.findIndex((v) => v.id === desafio.vista)
    iniciarDesafio(regiao.vistas[(i + 1) % regiao.vistas.length].id, desafio.dicas)
  }
  /** A proximidade ao vivo, só no desafio com dicas. */
  const aoVivo = useMemo(() => {
    const s = pele.current, alvo = desafio && posesDosCortes.current[desafio.vista]
    if (!desafio?.dicas || desafio.resultado || !s || !alvo) return null
    return compararPoses(pose, alvo, s.mmPerDegree(alvo.phiDeg, alvo.zMm))
  }, [pose, desafio])

  const alternarCongelado = () => {
    if (congeladoRef.current) {
      definirCongelado(false)
      congeladoRef.current = false
      pedirQuadroRef.current()
    } else definirCongelado(true)
  }
  /** Salva a imagem da tela como está (ultrassom, corte e nomes), como a captura do aparelho. */
  const salvarImagem = () => {
    const base = tela.current
    if (!base) return
    const c = document.createElement('canvas')
    c.width = base.width
    c.height = base.height
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.drawImage(base, 0, 0)
    if (telaAnatomia.current && opacidadeCorte > 0) { ctx.globalAlpha = opacidadeCorte; ctx.drawImage(telaAnatomia.current, 0, 0); ctx.globalAlpha = 1 }
    if (telaNomes.current) ctx.drawImage(telaNomes.current, 0, 0, c.width, c.height)
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = `ultrassom-${regiao.id}-${vista}.png`
    a.click()
  }

  // Teclado: setas deslizam; Q e E giram; W e S inclinam; A e D balançam; Esc fecha.
  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      const alvo = ev.target as HTMLElement | null
      if (alvo && /INPUT|TEXTAREA|SELECT/.test(alvo.tagName)) return
      const passo = ev.shiftKey ? 6 : 2
      const acoes: Record<string, () => void> = {
        ArrowUp: () => mover({ deslizarMm: [0, passo] }),
        ArrowDown: () => mover({ deslizarMm: [0, -passo] }),
        ArrowLeft: () => mover({ deslizarMm: [-passo, 0] }),
        ArrowRight: () => mover({ deslizarMm: [passo, 0] }),
        q: () => mover({ girar: -5 }),
        e: () => mover({ girar: 5 }),
        w: () => mover({ inclinar: 3 }),
        s: () => mover({ inclinar: -3 }),
        a: () => mover({ balancar: -3 }),
        d: () => mover({ balancar: 3 }),
        v: () => definirModo((m) => (m === 'ultrassom' ? 'anatomia' : 'ultrassom')),
        r: () => mover({ girar: 90 }),
        t: () => varrer(),
        Escape: () => (creditos ? definirCreditos(false) : aoFechar()),
      }
      const acao = acoes[ev.key] ?? acoes[ev.key.toLowerCase()]
      if (!acao) return
      ev.preventDefault()
      acao()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [mover, varrer, aoFechar, creditos])

  /** Uma pergunta nova com o que está no corte agora (o transdutor pode ter andado desde a última). */
  const perguntar = () => {
    const w = trabalhador.current
    if (!w) return
    const resposta = (e: MessageEvent<Resposta>) => {
      if (e.data.tipo !== 'listado') return
      w.removeEventListener('message', resposta)
      // Por nome: o tendão e o ventre do mesmo músculo são perguntas diferentes, como no toque.
      const porNome = new Map<string, EstruturaNoCorte & { texto: string }>()
      for (const x of e.data.estruturas) {
        const texto = nomeDoVoxel(x.rotulo, x.classe)
        if (QUIZ_FORA.has(texto)) continue
        const antes = porNome.get(texto)
        if (!antes) porNome.set(texto, { ...x, texto })
        else porNome.set(texto, { ...(x.area > antes.area ? x : antes), area: antes.area + x.area, texto })
      }
      const todas = [...porNome.values()].filter((x) => x.area >= QUIZ_AREA_MINIMA)
      const novas = todas.filter((x) => !recentes.current.includes(x.texto))
      const escolhas = novas.length ? novas : todas
      const atual = quizRef.current ?? { acertos: 0, total: 0, pergunta: null, retorno: null }
      if (!escolhas.length) { definirQuiz({ ...atual, pergunta: null, retorno: null }); return }
      const p = escolhas[Math.floor(Math.random() * escolhas.length)]
      recentes.current = [p.texto, ...recentes.current].slice(0, Math.min(4, Math.max(0, todas.length - 1)))
      definirNome(null)
      // O ponto vem em fração da imagem; a marca fica na caixa do canvas, onde a imagem é centralizada (contain).
      let x = p.x, y = p.y
      const c = tela.current
      if (c) {
        const { escala, esquerda, topo, caixa } = areaDesenhada(c)
        x = (esquerda - caixa.left + p.x * c.width * escala) / caixa.width
        y = (topo - caixa.top + p.y * c.height * escala) / caixa.height
      }
      definirQuiz({ ...atual, pergunta: { texto: p.texto, x, y }, retorno: null })
    }
    w.addEventListener('message', resposta)
    w.postMessage({ tipo: 'listar' } satisfies Pedido)
  }
  const alternarQuiz = () => {
    if (quizRef.current) { definirQuiz(null); return }
    recentes.current = []
    definirMedindo(false)
    definirMedida([])
    definirQuiz({ acertos: 0, total: 0, pergunta: null, retorno: null })
    perguntar()
  }

  // Tocar na imagem: o nome do que está ali.
  const apontar = (ev: EventoPonteiro<HTMLCanvasElement>) => {
    const c = tela.current
    const w = trabalhador.current
    if (!c || !w || !view.current) return
    // A imagem fica dentro de uma caixa de outro formato (object-fit: contain): conta só a parte desenhada.
    const { escala, esquerda, topo, caixa } = areaDesenhada(c)
    const x = (ev.clientX - esquerda) / escala
    const y = (ev.clientY - topo) / escala
    if (x < 0 || y < 0 || x >= c.width || y >= c.height) return
    if (medindo) {
      definirNome(null)
      definirMedida((m) => (m.length >= 2 ? [{ x, y }] : [...m, { x, y }]))
      return
    }
    const xRel = (ev.clientX - caixa.left) / caixa.width
    const yRel = (ev.clientY - caixa.top) / caixa.height
    const resposta = (e: MessageEvent<Resposta>) => {
      if (e.data.tipo !== 'apontado') return
      w.removeEventListener('message', resposta)
      const texto = nomeDoVoxel(e.data.rotulo, e.data.classe)
      // O valor de referência com a fonte, quando há um conferido para a estrutura (regioes/normais.ts).
      const idTocado = ids.current[e.data.rotulo - 1] ?? ''
      const normal = regiao.valores?.[idTocado] ?? valorNormal(idTocado, regiao.id, e.data.classe)
      definirNome({ texto, x: xRel, y: yRel, normal })
      const q = quizRef.current
      if (q?.pergunta && !q.retorno) {
        const certo = texto === q.pergunta.texto
        definirQuiz({ ...q, acertos: q.acertos + (certo ? 1 : 0), total: q.total + 1, retorno: { certo, texto } })
        window.setTimeout(() => { if (quizRef.current) perguntar() }, certo ? 1300 : 2600)
      }
    }
    w.addEventListener('message', resposta)
    w.postMessage({ tipo: 'apontar', numero: 0, x, y } satisfies Pedido)
  }

  /**
   * Deslizar o transdutor pela imagem: arrastar para os lados anda ao longo da face (a anatomia acompanha o dedo,
   * como quem "pega" a imagem); arrastar para cima ou para baixo varre o plano para a frente ou para trás.
   */
  const deslizarPelaImagem = useCallback((dxTela: number, dyTela: number) => {
    const c = tela.current, s = pele.current, q = quadroAtual.current, v = view.current
    if (!c || !s || !q || !v) return
    pararAutomaticosRef.current()
    const escala = v.mmPerPixel / areaDesenhada(c).escala
    const lateral = dxTela * escala
    const varrer = -dyTela * escala * 0.6
    const alvo = [0, 1, 2].map((e) => q.origin[e] + q.lateral[e] * lateral + q.elevation[e] * varrer) as unknown as Quadro['origin']
    const { phiDeg, zMm } = s.locate(alvo)
    definirNome(null)
    definirPose((atual) => ({ ...atual, phiDeg, zMm: Math.min(s.zMax - 12, Math.max(s.zMin + 8, zMm)) }))
    // O próximo arraste parte do ponto novo, mesmo antes do quadro dele chegar.
    quadroAtual.current = { ...q, origin: alvo }
  }, [pararVarredura])

  const aoApertarImagem = (ev: EventoPonteiro<HTMLCanvasElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId)
    const g = gesto.current
    if (g.pontos.size === 0) g.moveu = false
    g.pontos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY })
    g.angulo = null
  }
  const aoMoverImagem = (ev: EventoPonteiro<HTMLCanvasElement>) => {
    const g = gesto.current
    const p = g.pontos.get(ev.pointerId)
    if (!p) return
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y
    if (!g.moveu && Math.hypot(ev.clientX - p.x0, ev.clientY - p.y0) < 6) return
    g.moveu = true
    p.x = ev.clientX
    p.y = ev.clientY
    if (g.pontos.size >= 2) {
      // Dois dedos: girar o transdutor pelo ângulo entre eles.
      const [a, b] = [...g.pontos.values()]
      const angulo = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
      if (g.angulo !== null) {
        let d = angulo - g.angulo
        if (d > 180) d -= 360
        if (d < -180) d += 360
        if (Math.abs(d) > 0.3) {
          pararAutomaticosRef.current()
          definirPose((atual) => ({ ...atual, rotationDeg: (atual.rotationDeg + d + 360) % 360 }))
        }
      }
      g.angulo = angulo
      return
    }
    deslizarPelaImagem(dx, dy)
  }
  const aoSoltarImagem = (ev: EventoPonteiro<HTMLCanvasElement>) => {
    const g = gesto.current
    const tinha = g.pontos.delete(ev.pointerId)
    g.angulo = null
    // Um toque sem arrastar continua mostrando o nome.
    if (tinha && !g.moveu && g.pontos.size === 0 && ev.type === 'pointerup') apontar(ev)
  }

  // A roda do mouse sobre a imagem gira o transdutor; com Shift, inclina. (Nativo: o onWheel do React é passivo.)
  useEffect(() => {
    const c = tela.current
    if (!c) return
    const rodar = (ev: WheelEvent) => {
      ev.preventDefault()
      const passo = ev.deltaY > 0 ? 1 : -1
      if (ev.shiftKey) mover({ inclinar: passo * 2 })
      else mover({ girar: passo * 5 })
    }
    c.addEventListener('wheel', rodar, { passive: false })
    return () => c.removeEventListener('wheel', rodar)
  }, [mover])

  const progresso = fase.tipo === 'baixando' ? fase.fracao * 0.5 : fase.tipo === 'montando' ? 0.5 + fase.fracao * 0.5 : 1
  const ajustar = <K extends keyof Ajustes>(k: K, v: Ajustes[K]) => definirAjustes((a) => ({ ...a, [k]: v }))

  return (
    <div className="us" role="dialog" aria-modal="true" aria-label={`Ultrassom: ${regiao.nome}`}>
      <div className="us__palco" ref={palco} aria-label={`${regiao.nome} em 3D com o transdutor. Toque na pele para levar o transdutor até ali.`} />

      <header className="us__topo">
        <div className="us-regioes">
          <button type="button" className="us-vidro us-titulo us-titulo--botao" aria-haspopup="true" aria-expanded={menuRegioes} onClick={() => definirMenuRegioes((a) => !a)} title="Trocar de região">
            <span className="us-titulo__rotulo">Ultrassom <Icone nome="baixo" tamanho={12} /></span>
            <strong className="us-titulo__nome">{regiao.nome}</strong>
          </button>
          {menuRegioes && (
            <div className="us-vidro us-regioes__menu" role="menu" aria-label="Regiões do corpo">
              {(['Membro superior', 'Membro inferior', 'Tronco e pescoço', 'Obstetrícia'] as const).map((grupo) => (
                <div key={grupo} className="us-regioes__grupo" role="group" aria-label={grupo}>
                  <span className="us-rotulo">{grupo}</span>
                  {REGIOES.filter((r) => r.grupo === grupo).map((r) => (
                    <button key={r.id} type="button" role="menuitem" className={`us-regioes__item${r.id === regiao.id ? ' us-regioes__item--ativa' : ''}`} aria-current={r.id === regiao.id} onClick={() => { definirMenuRegioes(false); if (r.id !== regiao.id) navegar(`/ultrassom/${r.id}`, true) }}>
                      <SilhuetaDaRegiao id={r.id} />
                      <span className="us-regioes__textos"><strong>{r.variantes ? r.nome.replace(/(\s*\(.*\)|,.*)$/, '') : r.nome}</strong><small>{r.resumo}</small></span>
                    </button>
                  ))}
                </div>
              ))}
              {/* A página de entrada e o atlas da mesma região (04/12/2026). */}
              <div className="us-regioes__rodape">
                <a className="us-regioes__link" href={href('/ultrassom')} role="menuitem"><Icone nome="mapa" tamanho={15} /> Todas as regiões, explicadas</a>
                <a className="us-regioes__link" href={href(atlasDoUltrassom(regiao.id))} role="menuitem"><Icone nome="cubo" tamanho={15} /> Ver no Atlas 3D</a>
              </div>
            </div>
          )}
        </div>
        <div className="us__acoes">
          <button type="button" className="us-vidro us-botao-redondo us-botao-redondo--texto" onClick={() => definirTourAberto(true)} aria-label="Como usar" title="Como usar">?</button>
          <button type="button" className="us-vidro us-botao-redondo" onClick={() => definirCreditos(true)} aria-label="Créditos e licenças" title="Créditos e licenças"><Icone nome="livro" tamanho={18} /></button>
          <button type="button" className="us-vidro us-botao-redondo" onClick={aoFechar} aria-label="Fechar o ultrassom" title="Fechar (volta à página anterior)"><Icone nome="fechar" tamanho={18} /></button>
        </div>
      </header>

      <section className={`us__monitor us-vidro us__monitor--${modo}`} aria-label="Imagem do ultrassom">
        <div className="us-segmentos us-segmentos--quatro" role="radiogroup" aria-label="O que o monitor mostra">
          {MODOS.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={modo === m.id} onClick={() => definirModo(m.id)} title={m.id === 'ultrassom' || m.id === 'anatomia' ? 'Tecla V alterna ultrassom e ilustração' : undefined}>
              {m.nome}
            </button>
          ))}
        </div>
        {quiz && (
          <div className={`us-quiz${quiz.retorno ? (quiz.retorno.certo ? ' us-quiz--certo' : ' us-quiz--errado') : ''}`} role="status">
            <span className="us-quiz__texto">
              {quiz.retorno
                ? quiz.retorno.certo ? <>Certo: <strong>{quiz.retorno.texto}</strong></> : <>Isso é {quiz.retorno.texto.charAt(0).toLowerCase() + quiz.retorno.texto.slice(1)}. <strong>{quiz.pergunta?.texto}</strong> está no ponto marcado.</>
                : quiz.pergunta ? <>Toque em: <strong>{quiz.pergunta.texto}</strong></> : 'Nada para perguntar neste corte: mude o transdutor e toque em Outra.'}
            </span>
            <span className="us-quiz__placar">{quiz.acertos} de {quiz.total}</span>
            {!quiz.retorno && <button type="button" onClick={perguntar}>Outra</button>}
            <button type="button" onClick={() => definirQuiz(null)} aria-label="Sair do quiz">×</button>
          </div>
        )}
        {pronto && !desafio && regiao.vistas.length > 1 && (() => {
          // Etapa F: anterior e próximo corte junto da imagem (no celular, a lista fica longe do monitor).
          const i = Math.max(0, regiao.vistas.findIndex((x) => x.id === vista))
          const ir = (k: number) => { sairDoProcedimento(); escolherVista(regiao.vistas[(k + regiao.vistas.length) % regiao.vistas.length].id) }
          return (
            <div className="us-passo" role="group" aria-label="Cortes clássicos">
              <button type="button" onClick={() => ir(i - 1)} aria-label="Corte anterior" title="Corte anterior"><Icone nome="esquerda" tamanho={16} /></button>
              <span className="us-passo__texto"><small>Corte {i + 1} de {regiao.vistas.length}</small><strong>{regiao.vistas[i]?.nome}</strong></span>
              <button type="button" onClick={() => ir(i + 1)} aria-label="Próximo corte" title="Próximo corte"><Icone nome="direita" tamanho={16} /></button>
            </div>
          )
        })()}
        {manobra && (
          <div className="us-desafio us-manobra" role="status">
            <div className="us-desafio__texto">
              <span className="us-desafio__rotulo">Manobra</span>
              <strong>{manobra.nome}</strong>
              <small>{fracaoManobra < 0.5 ? manobra.texto : manobra.fim}</small>
              <Faixa nome={fracaoManobra < 0.05 ? manobra.de : fracaoManobra > 0.95 ? manobra.ate : 'Fazendo a manobra'} valor={`${Math.round(fracaoManobra * 100)}%`} min={0} max={1} passo={0.05} atual={fracaoManobra} mudar={(v) => moverManobra(manobra, v)} />
            </div>
            <div className="us-desafio__acoes">
              <button type="button" className="us-desafio__principal" onClick={() => moverManobra(manobra, fracaoManobra > 0.5 ? 0 : 1)}>{fracaoManobra > 0.5 ? manobra.de : manobra.ate}</button>
              <button type="button" className="us-desafio__sair" onClick={sairDaManobra} aria-label="Sair da manobra">×</button>
            </div>
          </div>
        )}
        {procedimento && (
          <div ref={agulhaBarra} className={`us-desafio us-agulha${avaliacao?.estado === 'certo' ? ' us-agulha--certo' : avaliacao?.estado === 'perigo' ? ' us-agulha--perigo' : ''}`} role="status">
            <div className="us-desafio__texto">
              <span className="us-desafio__rotulo">Agulha</span>
              <strong>{procedimento.nome}</strong>
              {agulha ? (
                <>
                  <span>{avaliacao?.texto ?? 'Sondando a ponta…'}</span>
                  <small>
                    {agulha.modo === 'no-plano' ? 'No plano' : 'Fora do plano'} · {Math.round(agulha.anguloDeg)}° com a pele · {Math.round(agulha.inseridaMm)} mm dentro ·{' '}
                    {pontaVisivel ? 'a ponta está na imagem' : agulha.modo === 'no-plano' ? 'a ponta saiu do plano: ajuste o transdutor, não a agulha' : 'o ponto brilhante é onde a agulha cruza o feixe'}
                  </small>
                </>
              ) : (
                <small>{procedimento.texto}</small>
              )}
            </div>
            <div className="us-desafio__acoes us-agulha__acoes">
              {!agulha ? (
                <>
                  <div className="us-segmentos" role="radiogroup" aria-label="Como a agulha entra">
                    <button type="button" role="radio" aria-checked={modoAgulha === 'no-plano'} onClick={() => definirModoAgulha('no-plano')}>No plano</button>
                    <button type="button" role="radio" aria-checked={modoAgulha === 'fora-do-plano'} onClick={() => definirModoAgulha('fora-do-plano')}>Fora do plano</button>
                  </div>
                  <button type="button" className="us-desafio__principal" onClick={inserir} disabled={!pronto}>Inserir agulha</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={() => mexerAgulha({ avancar: -PASSO_MM })}>Recuar</button>
                  <button type="button" className="us-desafio__principal" onClick={() => mexerAgulha({ avancar: PASSO_MM })}>Avançar</button>
                  <button type="button" onClick={() => mexerAgulha({ angulo: -PASSO_GRAUS })} title="Diminuir o ângulo com a pele">Mais deitada</button>
                  <button type="button" onClick={() => mexerAgulha({ angulo: PASSO_GRAUS })} title="Aumentar o ângulo com a pele">Mais em pé</button>
                  <button type="button" onClick={injetar} disabled={liquido > 0 && liquido < 4}>Injetar</button>
                  <button type="button" onClick={() => { trocarAgulha(null) }}>Tirar</button>
                </>
              )}
              <button type="button" className="us-desafio__sair" onClick={sairDoProcedimento} aria-label="Sair do procedimento">×</button>
            </div>
          </div>
        )}
        {desafio && (() => {
          const nomeDoCorte = regiao.vistas.find((v) => v.id === desafio.vista)?.nome ?? ''
          const r = desafio.resultado
          const sair = <button type="button" className="us-desafio__sair" onClick={() => definirDesafio(null)} aria-label="Sair do desafio">×</button>
          return (
            <div className={`us-desafio${r ? (r.nota >= NOTA_DE_ACERTO ? ' us-desafio--certo' : ' us-desafio--perto') : ''}`} role="status">
              {r ? (
                <>
                  <div className="us-desafio__nota" aria-label={`Nota ${r.nota} de 100`}><strong>{r.nota}</strong><small>de 100</small></div>
                  <div className="us-desafio__texto">
                    <strong>{fraseDaNota(r.nota)}</strong>
                    <span>Lugar {Math.round(r.partes.lugar * 100)}%, giro {Math.round(r.partes.giro * 100)}%, inclinação {Math.round(r.partes.inclinacao * 100)}%.</span>
                    {r.dicas.length > 0 && <span>{r.dicas.slice(0, 2).join(' ')}</span>}
                  </div>
                  <div className="us-desafio__acoes">
                    {r.nota < NOTA_DE_ACERTO && <button type="button" onClick={() => definirDesafio({ ...desafio, resultado: null })}>Continuar</button>}
                    <button type="button" onClick={() => levarAoCorte()}>Me mostre</button>
                    <button type="button" className="us-desafio__principal" onClick={proximoDesafio}>Próximo corte</button>
                    {sair}
                  </div>
                </>
              ) : (
                <>
                  <div className="us-desafio__texto">
                    <span className="us-desafio__rotulo">Desafio</span>
                    <span>Encontre: <strong>{nomeDoCorte}</strong></span>
                    {aoVivo && (
                      <>
                        <span className="us-desafio__barra" role="meter" aria-label="Proximidade do corte" aria-valuemin={0} aria-valuemax={100} aria-valuenow={aoVivo.nota}><i style={{ width: `${aoVivo.nota}%` }} /></span>
                        <small>{aoVivo.dicas[0] ?? 'Está no corte: confira.'}</small>
                      </>
                    )}
                  </div>
                  <div className="us-desafio__acoes">
                    <button type="button" className="us-desafio__principal" onClick={conferirDesafio}>Conferir</button>
                    <button type="button" aria-pressed={desafio.dicas} onClick={() => definirDesafio({ ...desafio, dicas: !desafio.dicas })} title="Mostrar a proximidade e o próximo ajuste ao vivo">Dicas</button>
                    {sair}
                  </div>
                </>
              )}
            </div>
          )
        })()}
        <div className="us-monitor__tela">
          <canvas ref={tela} className="us-monitor__ultrassom" width={LADO_IMAGEM} height={LADO_IMAGEM} onPointerDown={aoApertarImagem} onPointerMove={aoMoverImagem} onPointerUp={aoSoltarImagem} onPointerCancel={aoSoltarImagem} aria-label={modo === 'anatomia' ? 'Corte anatômico do plano do transdutor. Toque para ver o nome da estrutura; arraste para deslizar o transdutor.' : 'Imagem do ultrassom ao vivo. Toque para ver o nome da estrutura; arraste para deslizar o transdutor; gire com dois dedos ou com a roda do mouse.'} />
          <canvas ref={telaAnatomia} className="us-monitor__anatomia" width={LADO_IMAGEM} height={LADO_IMAGEM} aria-hidden="true" style={{ opacity: opacidadeCorte }} />
          <canvas ref={telaNomes} className="us-monitor__nomes" width={LADO_IMAGEM} height={LADO_IMAGEM} aria-hidden="true" />
          <i className="us-monitor__marcador" aria-hidden="true" />
          {nome && (
            // O nome fica junto do ponto, sem passar da borda da imagem; o valor de referência vai para baixo dela.
            <span className={`us-nome${nome.x > 0.6 ? ' us-nome--esquerda' : ''}`} style={{ left: `${nome.x * 100}%`, top: `${nome.y * 100}%`, maxWidth: `calc(${(nome.x > 0.6 ? nome.x : 1 - nome.x) * 100}% - 18px)` }}>
              {nome.texto}
            </span>
          )}
          {quiz?.retorno && !quiz.retorno.certo && quiz.pergunta && <i className="us-quiz__alvo" aria-hidden="true" style={{ left: `${quiz.pergunta.x * 100}%`, top: `${quiz.pergunta.y * 100}%` }} />}
          {pronto && contato < 0.3 && <span className="us-monitor__aviso">Sem contato com a pele: deslize o transdutor de volta para a pele.</span>}
          {pronto && contato >= 0.3 && anisotropia > 0.4 && regiao.sonda !== 'curvilinear' && <span className="us-monitor__aviso us-monitor__aviso--dica">Anisotropia: o tendão ficou escuro porque o feixe não está perpendicular às fibras. Incline o transdutor até ele voltar a brilhar.</span>}
        </div>
        {nome?.normal && (
          <p className="us-valor" aria-live="polite">
            <strong>{nome.texto}</strong>
            <span>{nome.normal.texto}.</span>
            <cite>{nome.normal.fonte}</cite>
          </p>
        )}
        {!desafio && vistaAtual?.trilho && posTrilho !== null && paradaAtual && (
          <div className="us-trilho" role="group" aria-label="Trilho do corte">
            <div className="us-trilho__controle">
              <button type="button" className="us-trilho__tocar" onClick={tocarTrilho} aria-label={tocandoTrilho ? 'Pausar o trilho' : 'Tocar o trilho'}>
                <span aria-hidden="true">{tocandoTrilho ? '❚❚' : '▶'}</span>
              </button>
              <span aria-hidden="true">{vistaAtual.trilho.de}</span>
              <input type="range" min={vistaAtual.trilho.deMm} max={vistaAtual.trilho.ateMm} step={1} value={Math.round(posTrilho)} onChange={(e) => { pararTrilho(); irTrilho(Number(e.target.value)) }} aria-label={`${vistaAtual.trilho.de} ↔ ${vistaAtual.trilho.ate}`} aria-valuetext={paradaAtual.texto} />
              <span aria-hidden="true">{vistaAtual.trilho.ate}</span>
            </div>
            <p className="us-trilho__texto" aria-live="polite">{paradaAtual.texto}</p>
          </div>
        )}
        {modo === 'juntos' && (
          <label className="us-mistura">
            <span aria-hidden="true">Ultrassom</span>
            <input type="range" min={0} max={1} step={0.01} value={mistura} onChange={(e) => definirMistura(Number(e.target.value))} aria-label="Ultrassom ↔ Anatomia" aria-valuetext={`${Math.round(mistura * 100)}% de anatomia`} />
            <span aria-hidden="true">Anatomia</span>
          </label>
        )}
        {modo !== 'ultrassom' && (
          <div className="us-pintar" role="group" aria-label="O que pintar no corte">
            <span aria-hidden="true">Pintar</span>
            {GRUPOS_DO_CORTE.map((g, i) => {
              if (!(gruposPresentes & (1 << i))) return null
              const ligado = (pintar & (1 << i)) !== 0
              return (
                <button key={g.id} type="button" aria-pressed={ligado} onClick={() => {
                  const novo = pintar ^ (1 << i)
                  if (!(novo & gruposPresentes)) return
                  definirPintar(novo)
                  try { localStorage.setItem('oq:ultrassom:pintar', String(novo)) } catch { /* sem armazenamento */ }
                }}>{g.nome}</button>
              )
            })}
            {(pintar & gruposPresentes) !== gruposPresentes && <button type="button" className="us-pintar__tudo" onClick={() => { definirPintar(PINTAR_TUDO); try { localStorage.removeItem('oq:ultrassom:pintar') } catch { /* sem armazenamento */ } }}>Tudo</button>}
          </div>
        )}
        <p className="us-monitor__legenda">
          {modo === 'anatomia'
            ? <span>Corte anatômico do mesmo plano, {String(ajustes.profundidadeMm / 10).replace('.', ',')} cm</span>
            : <span>{regiao.sonda === 'curvilinear' ? 'Convexo' : 'Linear'}, {mhz(ajustes.frequenciaMHz)} MHz, {String(ajustes.profundidadeMm / 10).replace('.', ',')} cm</span>}
          {pressao >= 0.05 && <span className="us-monitor__pressao">Com pressão</span>}
          {pronto && modo !== 'ultrassom' && !quiz && <button type="button" className="us-monitor__quiz us-monitor__nomes-botao" aria-pressed={nomesLigados} onClick={() => {
            const novo = !nomesLigados
            definirNomesLigados(novo)
            try { localStorage.setItem('oq:ultrassom:nomes', novo ? '1' : '0') } catch { /* sem armazenamento */ }
          }} title="Escrever o nome das estruturas no corte">Nomes</button>}
          {pronto && !quiz && <button type="button" className="us-monitor__quiz us-monitor__medir" aria-pressed={medindo} onClick={() => { definirMedindo((m) => !m); definirMedida([]) }} title="Dois toques na imagem medem a distância">{medindo ? (medida.length === 1 ? 'Toque no 2º ponto' : 'Medindo') : 'Medir'}</button>}
          {pronto && regiao.graf && !quiz && <button type="button" className="us-monitor__quiz" aria-pressed={grafLigado} onClick={() => definirGrafLigado((g) => !g)} title="As linhas e os ângulos de Graf sobre a imagem, no plano padrão">Graf</button>}
          {pronto && <button type="button" className="us-monitor__quiz us-monitor__quiz-botao" aria-pressed={!!quiz} onClick={alternarQuiz}>{quiz ? 'Sair do quiz' : 'Quiz'}</button>}
          {pronto && <button type="button" className="us-monitor__quiz us-monitor__congelar" aria-pressed={congelado} onClick={alternarCongelado} title="Congela a imagem, como o Freeze do aparelho (mexer o transdutor descongela)">{congelado ? 'Descongelar' : 'Congelar'}</button>}
          {pronto && congelado && <button type="button" className="us-monitor__quiz" onClick={salvarImagem} title="Baixa a imagem da tela em PNG">Salvar imagem</button>}
          <span className="us-monitor__dica"><span className="us-so-pc">Toque: nome · arraste: deslizar · roda: girar</span><span className="us-so-cel">Arraste: deslizar · 2 dedos: girar</span></span>
        </p>
      </section>

      <div className={`us__lateral${controlesRecolhidos ? ' us__lateral--recolhida' : ''}`}>
      <nav className="us__cortes us-vidro" aria-label="Cortes clássicos da região">
        {regiao.variantes && (
          <label className="us-semanas">
            <span className="us-rotulo">{regiao.variantes.rotulo}</span>
            <select value={regiao.variantes.atual} onChange={(e) => navegar(`/ultrassom/${regiao.id}/${e.target.value}`, true)} aria-label={regiao.variantes.rotulo}>
              {regiao.variantes.opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}
            </select>
          </label>
        )}
        <h2 className="us-rotulo">Cortes clássicos</h2>
        <div className="us-cortes__lista">
          {regiao.vistas.map((v) => (
            <button key={v.id} type="button" className={`us-pilula${v.id === vista ? ' us-pilula--ativa' : ''}`} aria-pressed={v.id === vista} onClick={() => { definirDesafio(null); escolherVista(v.id) }} disabled={!pronto}>
              {v.nome}
              {notas[`${regiao.id}/${v.id}`] !== undefined && (
                <span className={`us-pilula__nota${notas[`${regiao.id}/${v.id}`] >= NOTA_DE_ACERTO ? ' us-pilula__nota--certo' : ''}`} title="Sua melhor nota no desafio deste corte">{notas[`${regiao.id}/${v.id}`]}</span>
              )}
            </button>
          ))}
        </div>
        {vistaAtual && <p className="us-cortes__procure"><strong>Procure:</strong> {vistaAtual.procure}</p>}
        {vistaAtual && pronto && !desafio && (
          <div className="us-cortes__acoes">
            <button type="button" className="us-cortes__levar" onClick={() => levarAoCorte()} title="O transdutor anda até o corte, para ver o caminho">Me leva ao corte</button>
            <button type="button" className="us-cortes__desafio" onClick={() => iniciarDesafio(vista, false)} title="O transdutor começa longe: ache o corte e ganhe uma nota">Desafio</button>
          </div>
        )}
        {regiao.manobras && regiao.manobras.length > 0 && (
          <>
            <h2 className="us-rotulo">Manobras dinâmicas</h2>
            <div className="us-cortes__lista us-procedimentos">
              {regiao.manobras.map((m) => (
                <button key={m.id} type="button" className={`us-pilula${manobra?.id === m.id ? ' us-pilula--ativa' : ''}`} aria-pressed={manobra?.id === m.id} onClick={() => (manobra?.id === m.id ? sairDaManobra() : iniciarManobra(m))} disabled={!pronto}>
                  {m.nome}
                </button>
              ))}
            </div>
          </>
        )}
        {regiao.procedimentos && regiao.procedimentos.length > 0 && (
          <>
            <h2 className="us-rotulo">Procedimentos com agulha</h2>
            <div className="us-cortes__lista us-procedimentos">
              {regiao.procedimentos.map((p) => (
                <button key={p.id} type="button" className={`us-pilula${procedimento?.id === p.id ? ' us-pilula--ativa' : ''}`} aria-pressed={procedimento?.id === p.id} onClick={() => iniciarProcedimento(p)} disabled={!pronto}>
                  {p.nome}
                </button>
              ))}
            </div>
          </>
        )}
      </nav>

      <section className="us__controles us-vidro" aria-label="Controles">
        <div className="us-controles__topo">
          <div className="us-segmentos" role="tablist" aria-label="Controles">
            <button type="button" role="tab" aria-selected={!controlesRecolhidos && aba === 'transdutor'} onClick={() => { definirAba('transdutor'); recolherControles(false) }}>Transdutor</button>
            <button type="button" role="tab" aria-selected={!controlesRecolhidos && aba === 'aparelho'} onClick={() => { definirAba('aparelho'); recolherControles(false) }}>Aparelho</button>
          </div>
          <button type="button" className="us-recolher" aria-expanded={!controlesRecolhidos} onClick={() => recolherControles(!controlesRecolhidos)} aria-label={controlesRecolhidos ? 'Mostrar os controles' : 'Recolher os controles'} title={controlesRecolhidos ? 'Mostrar os controles' : 'Recolher os controles'}>
            <Icone nome={controlesRecolhidos ? 'cima' : 'baixo'} tamanho={16} />
          </button>
        </div>
        {controlesRecolhidos ? null : aba === 'transdutor' ? (
          <div className="us-transdutor">
            <div className="us-cruz" role="group" aria-label="Deslizar o transdutor na pele">
              <button type="button" className="us-cruz__cima" onClick={() => mover({ deslizarMm: [0, 3] })} aria-label="Deslizar para cima"><Icone nome="cima" tamanho={18} /></button>
              <button type="button" className="us-cruz__esq" onClick={() => mover({ deslizarMm: [-3, 0] })} aria-label="Deslizar para trás"><Icone nome="esquerda" tamanho={18} /></button>
              <span className="us-cruz__centro" aria-hidden="true">Deslizar</span>
              <button type="button" className="us-cruz__dir" onClick={() => mover({ deslizarMm: [3, 0] })} aria-label="Deslizar para a frente"><Icone nome="direita" tamanho={18} /></button>
              <button type="button" className="us-cruz__baixo" onClick={() => mover({ deslizarMm: [0, -3] })} aria-label="Deslizar para baixo"><Icone nome="baixo" tamanho={18} /></button>
            </div>
            <div className="us-movimentos">
              <Movimento nome="Girar" valor={`${Math.round(pose.rotationDeg)}°`} menos={() => mover({ girar: -10 })} mais={() => mover({ girar: 10 })} />
              <Movimento nome="Inclinar" valor={`${Math.round(pose.tiltDeg)}°`} menos={() => mover({ inclinar: -3 })} mais={() => mover({ inclinar: 3 })} />
              <Movimento nome="Balançar" valor={`${Math.round(pose.rockDeg)}°`} menos={() => mover({ balancar: -3 })} mais={() => mover({ balancar: 3 })} />
            </div>
            <div className="us-atalhos">
              <button type="button" onClick={() => mover({ girar: 90 })} title="Tecla R">Eixo longo ↔ curto</button>
              <button type="button" onClick={varrer} aria-pressed={varrendo} title="Tecla T">{varrendo ? 'Parar varredura' : 'Varrer ±1,5 cm'}</button>
              {!regiao.modelo && (
                <button type="button" className="us-atalhos__doppler" onClick={() => ajustar('doppler', !ajustes.doppler)} aria-pressed={!!ajustes.doppler} title="Vermelho: o sangue vem na direção do transdutor; azul: vai para longe dele">
                  {ajustes.doppler ? 'Desligar o Doppler' : 'Doppler colorido'}
                </button>
              )}
            </div>
            {ajustes.doppler && <p className="us-atalhos__legenda"><span className="us-cor us-cor--vem" /> vem para o transdutor <span className="us-cor us-cor--vai" /> vai para longe. Incline o transdutor: com o feixe a 90° do vaso, a cor some.</p>}
            <Faixa nome="Pressão" valor={pressao < 0.05 ? 'Só encostado' : pressao < 0.5 ? 'Leve' : pressao < 0.9 ? 'Moderada' : 'Firme'} min={0} max={1} passo={0.05} atual={pressao} mudar={definirPressao} />
          </div>
        ) : (
          <div className="us-aparelho">
            <Faixa nome="Profundidade" valor={`${String(ajustes.profundidadeMm / 10).replace('.', ',')} cm`} min={sonda.depthRange[0]} max={regiao.sonda === 'curvilinear' ? 200 : 60} passo={5} atual={ajustes.profundidadeMm} mudar={(v) => ajustar('profundidadeMm', v)} />
            <Faixa nome="Ganho" valor={`${ajustes.ganhoDb > 0 ? '+' : ''}${ajustes.ganhoDb} dB`} min={-15} max={15} passo={1} atual={ajustes.ganhoDb} mudar={(v) => ajustar('ganhoDb', v)} />
            <Faixa nome="Frequência" valor={`${mhz(ajustes.frequenciaMHz)} MHz`} min={sonda.frequencyRange[0]} max={sonda.frequencyRange[1]} passo={regiao.sonda === 'curvilinear' ? 0.5 : 1} atual={ajustes.frequenciaMHz} mudar={(v) => ajustar('frequenciaMHz', v)} />
            <Faixa nome="Foco" valor={`${String(ajustes.focoMm / 10).replace('.', ',')} cm`} min={5} max={50} passo={1} atual={ajustes.focoMm} mudar={(v) => ajustar('focoMm', v)} />
            <Faixa nome="Músculos no 3D" valor={`${Math.round(musculos * 100)}%`} min={0} max={1} passo={0.05} atual={musculos} mudar={definirMusculos} />
          </div>
        )}
        {!controlesRecolhidos && <p className="us-controles__teclas">Mouse: arraste o transdutor no 3D ou a imagem; a roda gira (Shift inclina). Teclado: setas, Q/E giram, W/S inclinam, A/D balançam, R troca o eixo, T varre, V troca o modo.</p>}
      </section>
      </div>

      {!pronto && (
        <div className="us__espera" role="status">
          <div className="us-vidro us-espera__cartao">
            {fase.tipo === 'erro' ? (
              <>
                <strong>Não deu para abrir o ultrassom</strong>
                <p>{fase.mensagem}</p>
                <button type="button" className="us-botao" onClick={aoFechar}>Fechar</button>
              </>
            ) : (
              <>
                <SilhuetaDaRegiao id={regiao.id} grande />
                <strong>{fase.tipo === 'baixando' ? `Baixando ${regiao.artigo ?? 'a região'} do atlas` : fase.etapa}</strong>
                <div className="us-barra" aria-hidden="true"><i style={{ width: `${Math.round(progresso * 100)}%` }} /></div>
                <p>{fase.tipo === 'montando' ? 'Montando os tecidos para o ultrassom. Só na primeira vez: depois fica guardado no aparelho.' : 'As mesmas peças do Atlas 3D, já guardadas se você abriu o atlas antes.'}</p>
              </>
            )}
          </div>
        </div>
      )}

      {pronto && tourAberto && <Tour aoFechar={() => { definirTourAberto(false); try { localStorage.setItem('oq:ultrassom:tour', 'visto') } catch { /* sem armazenamento */ } }} />}

      {creditos && (
        <div className="us__creditos" role="dialog" aria-modal="true" aria-label="Créditos e licenças" onClick={() => definirCreditos(false)}>
          <div className="us-vidro us-creditos__cartao" onClick={(e) => e.stopPropagation()}>
            <h2>Créditos e licenças</h2>
            <p><strong>Motor de ultrassom:</strong> Insonate, de kenshln47, licença MIT. O código copiado mantém o aviso de copyright original (pasta src/ultrassom/motor).</p>
            <p><strong>Anatomia:</strong> as malhas do Atlas Ortopédico 3D, do BodyParts3D (Database Center for Life Science, CC BY-SA 2.1 Japão) e do Z-Anatomy (CC BY-SA 4.0), via Anatomy Atlas 3D.</p>
            <p><strong>Corte anatômico:</strong> a prancha do modo Anatomia é um corte derivado dessas mesmas malhas do BodyParts3D e do Z-Anatomy e segue a mesma licença, CC BY-SA, com o crédito aos dois projetos.</p>
            <p><strong>Tecidos:</strong> tendões, bolsas, cartilagem, nervos, vasos, órgãos e pele montados pelo OrtoQuestões sobre essas malhas; os órgãos do abdome usam os tecidos do próprio Insonate. A imagem é uma simulação para estudo, não um exame.</p>
            <button type="button" className="us-botao" onClick={() => definirCreditos(false)}>Fechar</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Movimento({ nome, valor, menos, mais }: { nome: string; valor: string; menos: () => void; mais: () => void }) {
  return (
    <div className="us-movimento">
      <button type="button" onClick={menos} aria-label={`${nome} para um lado`}>−</button>
      <span><strong>{nome}</strong><small>{valor}</small></span>
      <button type="button" onClick={mais} aria-label={`${nome} para o outro lado`}>+</button>
    </div>
  )
}

function Faixa({ nome, valor, min, max, passo, atual, mudar }: { nome: string; valor: string; min: number; max: number; passo: number; atual: number; mudar: (v: number) => void }) {
  return (
    <label className="us-faixa">
      <span><strong>{nome}</strong><small>{valor}</small></span>
      <input type="range" min={min} max={max} step={passo} value={atual} onChange={(e) => mudar(Number(e.target.value))} />
    </label>
  )
}

/** Cópia das posições e índices de uma malha do atlas, para mandar ao trabalhador sem tirar a da cena 3D. */
/** Uma cópia girada da malha (o pé, ver regioes/giro.ts); a original fica no cache das camadas, intacta. */
function girarGeometria(giro: Giro, g: BufferGeometry): BufferGeometry {
  const copia = g.clone()
  const p = copia.getAttribute('position')
  const xyz = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { xyz[i * 3] = p.getX(i); xyz[i * 3 + 1] = p.getY(i); xyz[i * 3 + 2] = p.getZ(i) }
  copia.setAttribute('position', new BufferAttribute(girarPosicoes(giro, xyz), 3))
  copia.computeVertexNormals()
  copia.computeBoundingSphere()
  return copia
}

function copiarMalha(g: BufferGeometry): Pick<MalhaCena, 'posicoes' | 'indices'> {
  const p = g.getAttribute('position')
  const posicoes = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    posicoes[i * 3] = p.getX(i)
    posicoes[i * 3 + 1] = p.getY(i)
    posicoes[i * 3 + 2] = p.getZ(i)
  }
  const idx = g.getIndex()
  return { posicoes, indices: idx ? Uint32Array.from(idx.array as ArrayLike<number>) : null }
}

function centroDaCaixa(regiao: Regiao): [number, number, number] {
  const { min, max } = regiao.caixa
  return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
}

/** Régua de profundidade em centímetros na borda direita, como nos aparelhos. */
function desenharEscala(ctx: CanvasRenderingContext2D, v: ImageView) {
  const x = v.width - 10
  ctx.save()
  ctx.fillStyle = 'rgba(232, 240, 238, 0.9)'
  // Uma sombra escura curta: a régua continua legível sobre o tendão branco e a gordura amarela do corte.
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)'
  ctx.shadowBlur = 2.5
  ctx.font = '600 12px system-ui, sans-serif'
  ctx.textAlign = 'right'
  for (let mm = 0; ; mm += 5) {
    const y = (mm - v.dTop) / v.mmPerPixel
    if (y > v.height - 4) break
    if (y < 0) continue
    const cm = mm % 10 === 0
    ctx.fillRect(x - (cm ? 8 : 4), y, cm ? 8 : 4, 1.5)
    if (cm && mm > 0) ctx.fillText(String(mm / 10), x - 12, y + 4)
  }
  ctx.restore()
}
