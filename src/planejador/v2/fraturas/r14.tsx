import { avaliarOmbro } from '../laudo/criteriosOmbro'
/**
 * Rodada 14: acetábulo e anel pélvico, ombro e coluna na mesma tela das fraturas da v2 (Fratura.tsx).
 * Só interface e desenho: toda medida vem do núcleo do PC (nucleo/acetabuloPelve, nucleo/ombro, nucleo/coluna), sem
 * recalcular nada aqui. Referências só com a fonte do núcleo e o selo "conferir". Classificações (Letournel, Young e
 * Burgess, Hamada, Meyerding) só como ajuda: a pessoa escolhe; o app não classifica.
 *
 * Radiografias reais do Wikimedia Commons (registro em docs/planejador/ORIGEM-IMAGENS.md), sem régua nem esfera:
 * a escala é de exemplo até a pessoa calibrar. Os pontos de partida foram postos olhando cada imagem ampliada.
 */
import { EvidenciaPelve } from './EvidenciaPelve'
import { configurarCobb } from './cobb'
import { SegP } from './SegPergunta'
import { dist, medio, projetarNaReta, vec, type Vec } from '../../nucleo/geometria'
import {
  REFERENCIAS_ACETABULO_PELVE, LIMIARES_ARCO, TIPOS_LETOURNEL, arcoDoTeto, centroDaCabeca, compararArcos, deslocamentoVertical, direcaoCranial,
  distanciaMm, gotaIlioisquiatica, keshishyan,
} from '../../nucleo/acetabuloPelve'
import { REFERENCIAS_OMBRO, anguloCriticoOmbro, distanciaAcromioCabeca, indiceAcromial } from '../../nucleo/ombro'
import { REFERENCIAS_COLUNA, anguloEscorregamento, cobbSagital, deslizamento } from '../../nucleo/coluna'
import { ativo } from '../../ativos'
import { ladoMaisAltaNaImagem } from './ladoImagem'
import { type Medida } from '../Tela'
import { Molde, Traco, caminhoCirculo } from '../VisorSvg'
import { aj } from '../ajuda'
import { COR, f1 } from '../joelho/comum'
import type { Config, Etapa, Opcoes } from './Fratura'

const g = (v: number) => (Number.isFinite(v) ? `${f1(v)}` : '—')
const g2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2).replace('.', ',') : '—')
const CONFERIR: Etapa = { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] }
const CALIBRAR: Etapa = { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] }
const SEM_REGUA = (mmPx: string, base: string) => `Sem régua nem esfera: a escala é de exemplo (≈${mmPx} mm/px, ${base}). Os ângulos valem; os milímetros são aproximados.`
/** prolonga a reta a→b além das duas pontas (só desenho) */
const longa = (a: Vec, b: Vec, f = 0.35): [Vec, Vec] => [vec(a.x - (b.x - a.x) * f, a.y - (b.y - a.y) * f), vec(b.x + (b.x - a.x) * f, b.y + (b.y - a.y) * f)]

/* ======================================================================================================
   ACETÁBULO E ANEL PÉLVICO
   Caso real (AP da bacia): fratura do acetábulo do lado à esquerda da imagem (traço na lâmina quadrilátera).
   Sem marcador de lado: "D" do núcleo = esquerda da imagem, "E" = direita.
   ====================================================================================================== */

const RA = REFERENCIAS_ACETABULO_PELVE
const ajA = (id: string) => aj('acetabulo-pelve', id)
const PEL = { w: 1107, h: 906 }
const PEL_INICIAL: Record<string, Vec> = {
  calA: vec(560, 860), calB: vec(643, 860), // 83 px ≈ 25 mm (cabeça femoral de ~50 mm): só a escala de exemplo
  cabA: vec(203, 548), cabB: vec(285, 500), cabC: vec(362, 585),
  gotaMedial: vec(405, 614), gotaD: vec(412, 645), gotaE: vec(772, 645), sacro: vec(595, 320),
  traco: vec(366, 528), iiA: vec(392, 470), iiB: vec(408, 690),
  sinfD: vec(554, 622), sinfE: vec(572, 622), siD: vec(437, 398), siE: vec(752, 398),
}

function geoPelve(p: Record<string, Vec>) {
  if (!p.traco) return { cab: null, cranial: null, arco: NaN }
  const cab = centroDaCabeca([p.cabA, p.cabB, p.cabC])
  const cranial = direcaoCranial(p.gotaD, p.gotaE, p.sacro)
  const arco = cab && cranial ? arcoDoTeto(cab.centro, cranial, p.traco) : NaN
  return { cab, cranial, arco }
}

function medidasPelve(p: Record<string, Vec>, mmPx: number, medido: boolean, o: Opcoes): Medida[] {
  const { arco } = geoPelve(p)
  const crit = o.arco === 1 ? 'vrahas' : 'matta45'
  const cmp = compararArcos({ medial: arco }, crit).medial
  const lim = LIMIARES_ARCO[crit]
  const gota = p.gotaMedial && gotaIlioisquiatica(p.gotaMedial, p.iiA, p.iiB, mmPx)
  const sinf = distanciaMm(p.sinfD, p.sinfE, mmPx)
  const vert = deslocamentoVertical(p.sacro, medio(p.sinfD, p.sinfE), p.gotaD, p.gotaE, mmPx)
  const k = keshishyan(p.siD, p.siE, p.gotaD, p.gotaE, mmPx)
  const CMP = { acima: 'acima de', abaixo: 'abaixo de', 'no-limite': 'no limite de', 'sem-medida': '—' } as const
  const acetabulo: Medida[] = p.traco ? [
    { rot: 'Arco do teto medial', val: g(arco), un: '°', destaque: true, ajuda: ajA('arco-teto'), atencao: cmp === 'abaixo',
      nota: cmp === 'sem-medida' ? 'confira a cabeça, o traço e a direção cranial' : `${CMP[cmp]} ${lim.medial}° · só AP`, mais: `${lim.fonte} · anterior e posterior só nas oblíquas de Judet · conferir` },
    { rot: 'Gota × ilioisquiática', val: g(gota?.mm ?? NaN), un: 'mm', ajuda: ajA('gota-ilioisquiatica'), nota: 'confira a superposição', mais: 'ramo medial da gota até a linha ilioisquiática · Rockwood e Green, cap. 51, PDF p. 2449 · conferir' },
  ] : []
  return [
    ...acetabulo,
    { rot: 'Sínfise', val: g(sinf.mm), un: 'mm', ajuda: ajA('sinfise'),
      nota: medido ? 'confira o anel posterior' : 'escala de exemplo', mais: 'A largura isolada não classifica a lesão. Doro et al., 2010, p. 610 · conferir' },
    { rot: 'Desnível vertical', val: g(vert.mm), un: 'mm', ajuda: ajA('vertical'), nota: vert.maisCranial && vert.maisCranial !== 'iguais' ? `mais alta: ${ladoMaisAltaNaImagem(vert.maisCranial, p.gotaD, p.gotaE, medio(p.sinfD, p.sinfE))}` : 'gotas na mesma altura',
      mais: 'gotas de lágrima projetadas na linha do meio do sacro ao meio da sínfise; a pelve rodada (sínfise fora dessa linha) também muda esta medida · sem valor com fonte' },
    { rot: 'Keshishyan', val: g2(k.razao), ajuda: ajA('keshishyan'), nota: medido ? `diferença ${g(k.diferencaMm)} mm` : 'razão sem escala', mais: `diagonais sacroilíaca → gota do outro lado · ${RA.keshishyanRazao.fonte} · conferir` },
  ]
}

function extrasPelve(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const { cab, cranial } = geoPelve(p)
  const ver = (t: string) => passo !== 'marcar' || etapa === t
  return <>
    {cab && ver('Cabeça e teto') && <Molde d={caminhoCirculo(cab.centro, cab.raioPx)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}
    {cab && cranial && ver('Cabeça e teto') && <>
      <Traco a={cab.centro} b={vec(cab.centro.x + cranial.x * cab.raioPx * 1.5, cab.centro.y + cranial.y * cab.raioPx * 1.5)} k={k} cor="#fff" larg={1} tracejado />
      <Traco a={cab.centro} b={p.traco} k={k} cor={COR.traco} larg={1.6} />
    </>}
    {(ver('Linha média') || ver('Gotas de lágrima')) && <Traco a={p.sacro} b={medio(p.sinfD, p.sinfE)} k={k} cor={COR.eixo} larg={1} tracejado />}
    {ver('Sacroilíacas') && <><Traco a={p.siD} b={p.gotaE} k={k} cor={COR.marco} larg={1} tracejado /><Traco a={p.siE} b={p.gotaD} k={k} cor={COR.marco} larg={1} tracejado /></>}
  </>
}

const CLASS_PELVE = [
  { nome: 'Letournel', pergunta: 'Pelas linhas iliopectínea (coluna anterior) e ilioisquiática (posterior), parede posterior, ramo isquiopúbico e teto; as oblíquas de Judet ajudam.', opcoes: [
    { v: TIPOS_LETOURNEL[0], criterio: 'as duas linhas íntegras; parede posterior quebrada' },
    { v: TIPOS_LETOURNEL[1], criterio: 'só a ilioisquiática rompida, sem a parede posterior' },
    { v: TIPOS_LETOURNEL[2], criterio: 'só a iliopectínea rompida; ramo isquiopúbico íntegro' },
    { v: TIPOS_LETOURNEL[3], criterio: 'só a iliopectínea rompida; ramo isquiopúbico rompido' },
    { v: TIPOS_LETOURNEL[4], criterio: 'as duas linhas; teto ligado ao ílio; ramo e parede posterior íntegros' },
    { v: TIPOS_LETOURNEL[5], criterio: 'ilioisquiática e parede posterior; iliopectínea íntegra' },
    { v: TIPOS_LETOURNEL[6], criterio: 'as duas linhas e a parede posterior; ramo íntegro' },
    { v: TIPOS_LETOURNEL[7], criterio: 'as duas linhas e o ramo isquiopúbico; teto ligado ao ílio' },
    { v: TIPOS_LETOURNEL[8], criterio: 'as duas linhas; teto ligado ao ílio; traço posterior hemitransverso' },
    { v: TIPOS_LETOURNEL[9], criterio: 'as duas linhas; nada do teto ligado ao ílio (esporão)' },
  ] },
  { nome: 'Young e Burgess', pergunta: 'Confira o mecanismo e o anel posterior. A largura da sínfise isolada não determina a classe.', opcoes: [
    { v: 'CL I', criterio: 'compressão lateral com impacção do sacro' }, { v: 'CL II', criterio: 'compressão lateral com fratura em crescente do ilíaco' },
    { v: 'CL III', criterio: 'compressão lateral com livro aberto do outro lado' },
    { v: 'CAP I', criterio: `sacroilíaca anterior preservada, classicamente até ${RA.diastaseSinfiseMm.valor} mm na sínfise` },
    { v: 'CAP II', criterio: `sacroilíaca anterior aberta e posterior íntegra, classicamente acima de ${RA.diastaseSinfiseMm.valor} mm na sínfise` },
    { v: 'CAP III', criterio: 'sacroilíaca posterior rota' }, { v: 'CV', criterio: 'hemipelve subida (cisalhamento vertical)' },
  ] },
]

/* ======================================================================================================
   OMBRO
   Caso real (AP do ombro de adulto jovem, sem lesão óssea): glenoide de perfil, acrômio inteiro, lateral à direita.
   ====================================================================================================== */

const RO = REFERENCIAS_OMBRO
const ajO = (id: string) => aj('ombro', id)
const OMB = { w: 1144, h: 1022 }
const OMB_INICIAL: Record<string, Vec> = {
  calA: vec(150, 980), calB: vec(400, 980), // 250 px ≈ 25 mm (cabeça de ~46 mm): só a escala de exemplo
  glSup: vec(520, 320), glInf: vec(352, 650), acrLat: vec(898, 236), cabLat: vec(948, 578), acrInf: vec(655, 288), topo: vec(655, 364),
}

function medidasOmbro(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const gl = { sup: p.glSup, inf: p.glInf }
  const csa = anguloCriticoOmbro(gl, p.acrLat)
  const ia = indiceAcromial(gl, p.acrLat, p.cabLat)
  const iau = p.topo.y > p.acrInf.y && Number.isFinite(mmPx) && mmPx > 0 ? distanciaAcromioCabeca(p.acrInf, p.topo, mmPx).mm : NaN
  const [menor, maior, estreito] = avaliarOmbro(csa, iau, medido)
  return [
    { rot: 'Ângulo crítico', val: g(csa), un: '°', destaque: true, ajuda: ajO('csa'), atencao: !!menor.fora || !!maior.fora,
      nota: 'Média de 33,1° nos controles de Moor', mais: `Abaixo de 30° houve associação com artrose e acima de 35° com rotura. Os grupos se sobrepõem. O ângulo isolado não dá o diagnóstico. ${RO.anguloCriticoOmbroGraus.fonte} · conferir` },
    { rot: 'Índice acromial', val: g2(ia), ajuda: ajO('ia'), nota: 'acrômio ÷ úmero, perpendicular à glenoide', mais: `${RO.indiceAcromial.fonte} · conferir` },
    { rot: 'Intervalo acromioumeral', val: g(iau), un: 'mm', ajuda: ajO('iau'), atencao: !!estreito.fora,
      nota: estreito.avaliado ? 'Abaixo de 7 mm sugere rotura (Campbell, p. 2155)' : 'Confira os pontos e calibre para interpretar em mm',
      mais: 'A posição do braço muda a medida. Hamada requer avaliação do acrômio, da glenoumeral e da cabeça. Conferir.' },
  ]
}

function extrasOmbro(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const ver = (t: string) => passo !== 'marcar' || etapa === t
  if (!dist(p.glInf, p.glSup)) return null
  const [a, b] = longa(p.glInf, p.glSup, 0.5)
  return <>
    {(ver('Glenoide') || ver('Acrômio')) && <Traco a={a} b={b} k={k} cor={COR.eixo} larg={1} tracejado />}
    {ver('Cabeça') && [p.acrLat, p.cabLat].map((ponto, i) =>
      <Traco key={i} a={projetarNaReta(ponto, p.glInf, p.glSup)} b={ponto} k={k} cor={i ? COR.marco : COR.eixo} larg={1.5} tracejado />)}
    {ver('Acrômio') && <Traco a={p.glInf} b={p.acrLat} k={k} cor={COR.traco} larg={1.4} />}
  </>
}

const CLASS_OMBRO = [{ nome: 'Hamada', pergunta: 'Artropatia do manguito (CB15-51, Tab. 51.4): pelo intervalo medido acima e pelo aspecto do acrômio, da glenoumeral e da cabeça.', opcoes: [
  { v: '1', criterio: `intervalo acima de ${RO.iauHamadaGrau1Mm.valor} mm` }, { v: '2', criterio: `intervalo de ${RO.iauHamadaGrau2Mm.valor} mm ou menos` },
  { v: '3', criterio: 'como o 2, com o acrômio côncavo (acetabularização)' }, { v: '4', criterio: 'como o 3, com a glenoumeral estreitada' },
  { v: '5', criterio: 'colapso da cabeça umeral' }] }]

/* ======================================================================================================
   COLUNA
   Caso real (perfil lombar): espondilolistese ístmica de L5 sobre S1. Frente (anterior) à esquerda da imagem.
   ====================================================================================================== */

const RC = REFERENCIAS_COLUNA
const ajC = (id: string) => aj('coluna', id)
const COL = { w: 999, h: 1500 }
const COL_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1450), calB: vec(199, 1450), // 139 px ≈ 25 mm (corpo vertebral de ~38 mm de profundidade): só exemplo
  l4A: vec(262, 622), l4P: vec(470, 612),
  s1A: vec(395, 1110), s1P: vec(590, 1042), l5P: vec(520, 965), l5A: vec(285, 1080), sacB: vec(650, 1290),
}
const MEY = ['0', 'I', 'II', 'III', 'IV', 'V'] as const
const faixasTxt = (r: { faixas?: readonly { valor: number | null; fonte: string }[] }) => (r.faixas ?? []).map((x) => `${x.valor}° (${x.fonte.split(' (')[0]})`).join(', ')

function medidasColuna(p: Record<string, Vec>, _mmPx: number, _m: boolean, o: Opcoes): Medida[] {
  const s1 = { posteroSup: p.s1P, anteroSup: p.s1A }
  const d = deslizamento(s1, p.l5P)
  const ae = anguloEscorregamento({ post: p.l5P, ant: p.l5A }, p.s1P, p.sacB)
  const frente = o.frente === 1 ? vec(1, 0) : vec(-1, 0)
  const l = cobbSagital({ a: p.l4A, b: p.l4P }, { a: p.s1A, b: p.s1P }, frente)
  return [
    { rot: 'Deslizamento', val: g(d.porcentagem), un: '%', destaque: true, ajuda: ajC('deslizamento'),
      nota: d.grauMeyerding === null ? 'marque S1 e L5' : d.grauMeyerding === 0 ? 'sem avanço anterior de L5' : `L5 sobre S1 · Meyerding ${MEY[d.grauMeyerding]} sugerido`, mais: `${RC.meyerdingLimitesPorcento.fonte} · o grau é seu · conferir` },
    { rot: 'Escorregamento', val: g(ae), un: '°', ajuda: ajC('escorregamento'), nota: 'Platô inferior de L5. Positivo em cifose.', mais: `cortes por fonte: ${faixasTxt(RC.anguloEscorregamentoGraus)} · conferir` },
    { rot: 'L4–S1', val: g(l), un: '°', ajuda: ajC('cobb-sagital'), nota: '− = lordose', mais: 'Cobb no perfil entre o platô superior de L4 e o de S1 · sem valor com fonte para este segmento' },
  ]
}

function extrasColuna(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const ver = (t: string) => passo !== 'marcar' || etapa === t
  const [a, b] = longa(p.s1P, p.sacB, 0.1)
  return <>
    {ver('Sacro') && <Traco a={a} b={b} k={k} cor={COR.eixo} larg={1} tracejado />}
    {/* Durante a marcação, prolongue só o platô da etapa atual. */}
    {(['L4', 'S1'] as const).filter(ver).map(nivel => {
      const [q, r] = nivel === 'L4' ? longa(p.l4A, p.l4P, 0.4) : longa(p.s1A, p.s1P, 0.4)
      return <Traco key={nivel} a={q} b={r} k={k} cor="#fff" larg={1} tracejado />
    })}
  </>
}

const CLASS_COLUNA = [{ nome: 'Meyerding', pergunta: 'Pela translação anterior de L5 (Campbell, 15ª ed., p. 1825).', opcoes: [
  { v: 'I', criterio: 'acima de 0 até 25%' }, { v: 'II', criterio: 'acima de 25 até 50%' }, { v: 'III', criterio: 'acima de 50 até 75%' }, { v: 'IV', criterio: 'acima de 75 até 100%' }, { v: 'V', criterio: 'espondiloptose' }] }]
const controlesColuna = (o: Opcoes, set: (o: Opcoes) => void) =>
  <SegP cheio pergunta="Para que lado está a frente da coluna?" opcoes={[{ v: 0, r: 'Frente à esquerda' }, { v: 1, r: 'Frente à direita' }]} valor={o.frente ?? 0} aoMudar={(v) => set({ ...o, frente: v })} />

const CFG_R14_BASE: Record<string, Config> = {
  acetabulo: {
    rota: 'acetabulo', largura: PEL.w, altura: PEL.h, inicial: PEL_INICIAL, credito: 'RX: James Heilman, Wikimedia Commons, CC BY-SA 3.0', versao: 'pelve-r2',
    creditoLongo: 'Radiografia: James Heilman, MD, "AcetabularfracX.png", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; seta apagada e desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/acetabulo-fratura-ap.jpg'), x: 0, w: PEL.w, h: PEL.h }],
    semMarcador: SEM_REGUA('0,3', 'cabeça femoral de ~50 mm'),
    etapas: [CALIBRAR,
      { titulo: 'Cabeça e teto', acao: 'AP de bacia. Marque três pontos no contorno da cabeça e a saída articular do traço. Sem traço visível, não estime o arco.', marcos: ['cabA', 'cabB', 'cabC', 'traco'] },
      { titulo: 'Gotas de lágrima', acao: 'O fundo de cada gota de lágrima.', marcos: ['gotaD', 'gotaE'] },
      { titulo: 'Linha média', acao: 'Meio do sacro e as bordas da sínfise.', marcos: ['sacro', 'sinfD', 'sinfE'] },
      { titulo: 'Ilioisquiática', acao: 'Marque o ramo medial da gota e dois pontos da linha ilioisquiática do mesmo lado.', marcos: ['gotaMedial', 'iiA', 'iiB'] },
      { titulo: 'Sacroilíacas', acao: 'A ponta de baixo de cada sacroilíaca.', marcos: ['siD', 'siE'] },
      CONFERIR],
    rotulos: { cabA: 'cabeça, ponto 1', cabB: 'cabeça, ponto 2', cabC: 'cabeça, ponto 3', gotaD: 'gota de lágrima, esquerda da imagem', gotaE: 'gota de lágrima, direita da imagem',
      sacro: 'meio do sacro', sinfD: 'sínfise, borda esquerda', sinfE: 'sínfise, borda direita', traco: 'traço no teto', gotaMedial: 'ramo medial da gota', iiA: 'ilioisquiática, alto', iiB: 'ilioisquiática, baixo',
      siD: 'sacroilíaca, esquerda da imagem', siE: 'sacroilíaca, direita da imagem' },
    linhas: [['calA', 'calB', COR.calib], ['gotaD', 'gotaE', COR.marco], ['iiA', 'iiB', COR.marco], ['sinfD', 'sinfE', COR.traco]],
    medidas: medidasPelve, extras: extrasPelve, opcoes: { arco: 0 },
    controlesMarcar: (o, set) => <><SegP cheio pergunta="Qual método do arco do teto?" opcoes={[{ v: 0, r: 'Matta (45°)' }, { v: 1, r: 'Vrahas' }]} valor={o.arco ?? 0} aoMudar={(v) => set({ ...o, arco: v })} /><EvidenciaPelve /></>,
    foco: (e) => (e.titulo === 'Cabeça e teto' || e.titulo === 'Ilioisquiática' ? { x: 150, y: 380, w: 360, h: 340 } : e.titulo === 'Sacroilíacas' ? { x: 300, y: 200, w: 560, h: 300 } : undefined),
    focoConferir: 'tudo',
    curto: (t) => t.replace('Cabeça e teto', 'Cabeça').replace('Gotas de lágrima', 'Gotas').replace('Linha média', 'Meio').replace('Ilioisquiática', 'Ilioisq.').replace('Sacroilíacas', 'SI'),
    classificacoes: CLASS_PELVE,
  },
  ombro: {
    rota: 'ombro', largura: OMB.w, altura: OMB.h, inicial: OMB_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', versao: 'r14',
    creditoLongo: 'Radiografia: Hellerhoff, "Vakuumphaenomen Schulter im Roentgenbild 35M - CR ap - 001.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/ombro-ap.jpg'), x: 0, w: OMB.w, h: OMB.h }],
    semMarcador: SEM_REGUA('0,1', 'cabeça umeral de ~46 mm'),
    etapas: [CALIBRAR,
      { titulo: 'Glenoide', acao: 'Bordas superior e inferior da glenoide.', marcos: ['glSup', 'glInf'] },
      { titulo: 'Acrômio', acao: 'Canto lateral do acrômio.', marcos: ['acrLat'] },
      { titulo: 'Cabeça', acao: 'Cortical mais lateral do úmero proximal.', marcos: ['cabLat'] },
      { titulo: 'Intervalo', acao: 'Marque a menor distância entre o acrômio e a cabeça.', marcos: ['acrInf', 'topo'] },
      CONFERIR],
    rotulos: { glSup: 'glenoide, borda superior', glInf: 'glenoide, borda inferior', acrLat: 'acrômio, canto lateral', cabLat: 'úmero proximal, cortical lateral', acrInf: 'acrômio, face inferior', topo: 'cabeça, topo' },
    linhas: [['calA', 'calB', COR.calib], ['glSup', 'glInf', COR.marco], ['acrInf', 'topo', COR.traco]],
    controlesMarcar: () => <p className="v-nota">Use AP verdadeira (Grashey), glenoide sem contorno duplo e braço junto ao corpo. Inclua todo o acrômio e o úmero proximal. A leitura de Hamada varia entre observadores (κ de 0,429, Brolin 2017). Conferir.</p>,
    medidas: medidasOmbro, extras: extrasOmbro,
    foco: (e) => (e.titulo === 'Intervalo' ? { x: 150, y: 40, w: 940, h: 770 } : undefined),
    focoConferir: 'tudo',
    curto: (t) => t,
    classificacoes: CLASS_OMBRO,
  },
  coluna: {
    rota: 'coluna', largura: COL.w, altura: COL.h, inicial: COL_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', versao: 'r14',
    creditoLongo: 'Radiografia: Hellerhoff, "Spondylolisthesis vera 57M - CR seitlich - 001.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/coluna-listese-perfil.jpg'), x: 0, w: COL.w, h: COL.h }],
    semMarcador: SEM_REGUA('0,18', 'corpo vertebral de ~38 mm'),
    etapas: [CALIBRAR,
      { vista: 'perfil', titulo: 'S1', acao: 'No perfil lombossacro em pé, marque os cantos posterior e anterior do platô superior de S1.', marcos: ['s1P', 's1A'] },
      { vista: 'perfil', titulo: 'L5', acao: 'Cantos posterior e anterior do platô de baixo de L5.', marcos: ['l5P', 'l5A'] },
      { vista: 'perfil', titulo: 'Sacro', acao: 'Um ponto baixo na face posterior do sacro.', marcos: ['sacB'] },
      { vista: 'perfil', titulo: 'L4', acao: 'Cantos anterior e posterior do platô de cima de L4.', marcos: ['l4A', 'l4P'] },
      CONFERIR],
    rotulos: { s1P: 'S1, canto posterior', s1A: 'S1, canto anterior', l5P: 'L5, canto posteroinferior', l5A: 'L5, canto anteroinferior', sacB: 'sacro, face posterior', l4A: 'L4, canto anterior', l4P: 'L4, canto posterior' },
    linhas: [['calA', 'calB', COR.calib], ['s1P', 's1A', COR.marco], ['l5P', 'l5A', COR.traco], ['l4A', 'l4P', COR.marco]],
    medidas: medidasColuna, extras: extrasColuna, opcoes: { frente: 0 }, controlesMarcar: controlesColuna,
    foco: (e) => (e.titulo === 'L4' ? { x: 150, y: 500, w: 560, h: 420 } : e.marcos.some((k) => k === 'calA') ? undefined : { x: 180, y: 820, w: 560, h: 560 }),
    focoConferir: { x: 120, y: 520, w: 700, h: 880 },
    curto: (t) => t,
    classificacoes: CLASS_COLUNA, comparar: { href: '#/coluna?caso=cobb', rot: 'Medir o Cobb na panorâmica em pé' },
  },
  'coluna:cobb': configurarCobb(),
  'coluna:cobb-terminais': configurarCobb(true),
}

/* Radiografia cedida pelo autor (Tales, 15/12/2026), uso autorizado no site: AP da pelve com fratura do ramo púbico
   ESQUERDO (à direita da imagem; o "D" fica embaixo à esquerda). Cortada só nas bordas pretas laterais (926×739).
   Sem esfera nem régua: escala estimada pela cabeça femoral (~44 mm). Teto íntegro, sem ponto de fratura ou arco acetabular. */
const RAMO = { w: 926, h: 739 }
/** O traço do ramo púbico: o laudo só lê "ramo púbico esquerdo/direito marcado"; o lado vem da posição (o paciente fica de frente). */
function cartaoRamo(p: Record<string, Vec>): Medida {
  const x = (p.ramoA.x + p.ramoB.x) / 2, meio = (p.sinfD.x + p.sinfE.x) / 2
  return { rot: 'Traço do ramo', val: x > meio ? 'esquerdo' : 'direito', ajuda: ajA('ramo-pubico'),
    nota: 'só marca a fratura do ramo púbico; a classe do anel é sua', mais: 'sem valor de referência · o lado sai da posição em relação à sínfise (a direita do paciente fica à esquerda da imagem)' }
}
const RAMO_INICIAL: Record<string, Vec> = {
  calA: vec(360, 700), calB: vec(431, 700), // 71 px ≈ 25 mm (cabeça de ~44 mm, ~116 px): só a escala estimada
  // o lado do traço é o esquerdo do paciente (à direita da imagem): cabeça, gota e sacroilíaca "D" são dele
  gotaD: vec(612, 503), gotaE: vec(291, 489), sacro: vec(452, 230),
  sinfD: vec(440, 545), sinfE: vec(452, 545), siD: vec(577, 272), siE: vec(325, 262),
  // traço do ramo púbico esquerdo: a quebra do ramo superior e do inferior, ao lado do forame obturado
  ramoA: vec(528, 552), ramoB: vec(520, 604),
}

export const CFG_R14: Record<string, Config> = {
  ...CFG_R14_BASE,
  'acetabulo:ramo-pubico': {
    ...CFG_R14_BASE.acetabulo, largura: RAMO.w, altura: RAMO.h, inicial: RAMO_INICIAL, versao: 'ramo-v2', credito: 'RX: cedida pelo autor (Tales), uso autorizado',
    creditoLongo: 'Radiografia cedida pelo autor (Tales, OrtoQuestões), uso autorizado no site; sem identificação (só o marcador D); desenho por cima',
    imagens: [{ url: ativo('casos/ramo-pubico-esquerda-autor-ap.webp'), x: 0, w: RAMO.w, h: RAMO.h }],
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é estimada (≈0,35 mm/px, pela cabeça femoral com cerca de 44 mm). Os ângulos valem; os milímetros são aproximados.',
    rotulos: { ...CFG_R14_BASE.acetabulo.rotulos, ramoA: 'traço do ramo, superior', ramoB: 'traço do ramo, inferior', gotaD: 'gota de lágrima, direita da imagem', gotaE: 'gota de lágrima, esquerda da imagem',
      sinfD: 'sínfise, borda esquerda', sinfE: 'sínfise, borda direita', siD: 'sacroilíaca, direita da imagem', siE: 'sacroilíaca, esquerda da imagem' },
    controlesMarcar: () => <EvidenciaPelve anel />,
    classificacoes: CLASS_PELVE.filter(c => c.nome === 'Young e Burgess'),
    etapas: [...CFG_R14_BASE.acetabulo.etapas.slice(0, -1).filter(e => e.marcos.every(id => id in RAMO_INICIAL)),
      { titulo: 'Traço do ramo', acao: 'Dois pontos sobre a linha da fratura do ramo púbico: um no ramo superior e outro no inferior. O lado vem da posição.', marcos: ['ramoA', 'ramoB'] },
      CONFERIR],
    linhas: [...CFG_R14_BASE.acetabulo.linhas.filter(([a, b]) => a in RAMO_INICIAL && b in RAMO_INICIAL), ['ramoA', 'ramoB', COR.traco]],
    medidas: (p, mmPx, m, o) => [...medidasPelve(p, mmPx, m, o), cartaoRamo(p)],
    foco: (e) => (e.titulo === 'Traço do ramo' ? { x: 400, y: 470, w: 260, h: 200 } : e.titulo === 'Cabeça e teto' || e.titulo === 'Ilioisquiática' ? { x: 520, y: 340, w: 280, h: 240 } : e.titulo === 'Sacroilíacas' ? { x: 240, y: 180, w: 460, h: 260 }
      : e.titulo === 'Linha média' ? { x: 340, y: 200, w: 220, h: 440 } : undefined),
    focoConferir: 'tudo',
  },
}

export const TITULO_R14: Record<string, string> = { 'acetabulo:ramo-pubico': 'Acetábulo e anel pélvico: ramo púbico', acetabulo: 'Acetábulo e anel pélvico', ombro: 'Ombro: acrômio e glenoide', coluna: 'Coluna: espondilolistese', 'coluna:cobb': 'Coluna: Cobb', 'coluna:cobb-terminais': 'Cobb · comparar terminais' }
