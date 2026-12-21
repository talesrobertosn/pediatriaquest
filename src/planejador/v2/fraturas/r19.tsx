/**
 * Rodada 19: medidas clássicas da radiografia simples que faltavam, na mesma tela das fraturas da v2 (Fratura.tsx).
 * Só interface e desenho: toda medida vem do núcleo (quadrilAdulto, escafoide.angulosCarpais, carpo, blount,
 * cervical), sem recalcular aqui. O Wiberg e o Sharp saem de avaliar() (plano.ts), o mesmo cálculo da ATQ.
 * Referências só com a fonte do núcleo e o selo "conferir"; classificações só como ajuda (a pessoa escolhe).
 *
 * Radiografias reais do Wikimedia Commons (registro em docs/planejador/ORIGEM-IMAGENS.md), sem régua: a escala é de
 * exemplo até a pessoa calibrar (ângulos e razões não dependem dela). Pontos de partida postos olhando cada imagem
 * ampliada e com contraste realçado: conferir.
 */
import { ajustarCirculo, esc, medio, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { alertaCame, MORFOLOGIA_CAME } from '../laudo/criteriosQuadrilAdulto'
import { REFERENCIAS_QUADRIL_ADULTO, arcoFemoralValido, anguloAlfa, indiceExtrusaoCirculo, indiceTonnis, wibergESharp } from '../../nucleo/quadrilAdulto'
import { REFERENCIAS_ESCAFOIDE, angulosCarpais } from '../../nucleo/escafoide'
import { REFERENCIAS_CARPO, alturaCarpo, intervaloEscafossemilunar, razaoAlturaCarpo } from '../../nucleo/carpo'
import { nivelDrennan } from '../laudo/criteriosBlount'
import { REFERENCIAS_BLOUNT, drennanEmVaro } from '../../nucleo/blount'
import { REFERENCIAS_CERVICAL, intervaloAtlantodental, torgPavlov } from '../../nucleo/cervical'
import { ativo } from '../../ativos'
import type { Medida } from '../Tela'
import { Traco } from '../VisorSvg'
import { aj } from '../ajuda'
import { COR, f1 } from '../joelho/comum'
import type { Config, Etapa } from './Fratura'

const g = (v: number) => (Number.isFinite(v) ? f1(v) : '—')
const r2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2).replace('.', ',') : '—')
const CONFERIR: Etapa = { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] }
const calibrar = (nota: string): Etapa => ({ titulo: 'Calibrar', acao: `Algo de tamanho conhecido (opcional: ${nota}).`, marcos: ['calA', 'calB'] })
/** prolonga a reta a→b além das duas pontas (só desenho) */
const longa = (a: Vec, b: Vec, f = 0.6): [Vec, Vec] => [vec(a.x - (b.x - a.x) * f, a.y - (b.y - a.y) * f), vec(b.x + (b.x - a.x) * f, b.y + (b.y - a.y) * f)]
const circulo = (pts: Vec[]) => { try { return arcoFemoralValido(pts) ? ajustarCirculo(pts) : null } catch { return null } }

/* ======================================================================================================
   QUADRIL ADULTO: COBERTURA E IMPACTO (AP da bacia)
   Caso real: Hellerhoff, "CAM-Impingement und Coxarthrose 50W" (came à esquerda = direita da imagem).
   ====================================================================================================== */
const RQ = REFERENCIAS_QUADRIL_ADULTO
const ajQ = (id: string) => aj('quadril-adulto', id)
const QA = { w: 1535, h: 1356 }
const QA_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1310), calB: vec(150, 1310), // 90 px ≈ 25 mm (cabeça de cerca de 50 mm): só a escala de exemplo
  lagD: vec(480, 818), lagE: vec(1070, 808),
  cD1: vec(263, 705), cD2: vec(345, 651), cD3: vec(439, 745), bordaD: vec(284, 636), ossoD: vec(265, 629), smD: vec(385, 640),
  cE1: vec(1097, 745), cE2: vec(1180, 653), cE3: vec(1240, 682), bordaE: vec(1251, 633), ossoE: vec(1276, 634), smE: vec(1150, 640),
}
const cab = (p: Record<string, Vec>, l: 'D' | 'E') => [p[`c${l}1`], p[`c${l}2`], p[`c${l}3`]]

function medidasQA(p: Record<string, Vec>): Medida[] {
  const ws = wibergESharp({ lagrimaD: p.lagD, lagrimaE: p.lagE, cabecaD: cab(p, 'D'), cabecaE: cab(p, 'E'), bordaD: p.bordaD, bordaE: p.bordaE, ossoD: p.ossoD, ossoE: p.ossoE })
  const lado = (l: 'D' | 'E', nome: string): Medida[] => {
    const [mesma, outra] = l === 'D' ? [p.lagD, p.lagE] : [p.lagE, p.lagD]
    const w = ws[l].wiberg, s = p[`osso${l}`] ? ws[l].sharp : NaN
    const t = indiceTonnis(p[`sm${l}`], p[`borda${l}`], p.lagD, p.lagE)
    const x = indiceExtrusaoCirculo(cab(p, l), p[`osso${l}`], mesma, outra)
    return [
      { rot: `Centro-borda ${nome}`, val: g(w), un: '°', destaque: true, ajuda: ajQ('wiberg'), atencao: Number.isFinite(w) && w < RQ.wibergGraus.displasia,
        nota: 'até o fim da zona de carga · entre leitores, −3° a +6° (Boel, tabela 1)', mais: `${RQ.wibergGraus.fonte} · conferir` },
      { rot: `Tönnis ${nome}`, val: g(t), un: '°', ajuda: ajQ('tonnis'), atencao: Number.isFinite(t) && (t > RQ.tonnisGraus.max || t < RQ.tonnisGraus.min),
        nota: `ref.: ${RQ.tonnisGraus.min} a ${RQ.tonnisGraus.max}°`, mais: `${RQ.tonnisGraus.fonte} · conferir` },
      { rot: `Sharp ${nome}`, val: g(s), un: '°', ajuda: ajQ('sharp'), atencao: Number.isFinite(s) && s > RQ.sharpGraus.max,
        nota: 'até a borda óssea · cortes publicados divergem', mais: `${RQ.sharpGraus.fonte} · conferir` },
      { rot: `Extrusão ${nome.slice(0, 3)}.`, val: g(x), un: '%', ajuda: ajQ('extrusao'), atencao: Number.isFinite(x) && x >= RQ.extrusaoPct.max,
        nota: 'borda óssea · entre leitores, −8 a +9 pontos percentuais (Boel, tabela 1)', mais: `${RQ.extrusaoPct.fonte} · conferir` },
    ]
  }
  return [...lado('D', 'direito'), ...lado('E', 'esquerdo')]
}

function extrasQA(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = unit(sub(p.lagE, p.lagD))
  const cima = vec(u.y, -u.x)
  const [h1, h2] = longa(p.lagD, p.lagE, 0.5)
  const ver = (t: string) => passo !== 'marcar' || etapa === t
  const lado = (l: 'D' | 'E') => {
    const c = circulo(cab(p, l))
    if (!c) return null
    // a vertical pelo centro aponta para o lado do teto
    const up = ((p[`borda${l}`].x - c.centro.x) * cima.x + (p[`borda${l}`].y - c.centro.y) * cima.y) >= 0 ? cima : esc(cima, -1)
    return <g key={l}>
      <circle cx={c.centro.x} cy={c.centro.y} r={c.raio} fill="none" stroke={COR.articular} strokeWidth={1.4 * k} strokeDasharray={`${5 * k} ${4 * k}`} />
      {(ver(`Cabeça ${l === 'D' ? 'direita' : 'esquerda'}`) || ver(`Teto ${l === 'D' ? 'direito' : 'esquerdo'}`)) && <>
        <Traco a={c.centro} b={soma(c.centro, esc(up, c.raio * 1.6))} k={k} cor="#ffffff" larg={1} tracejado />
        <Traco a={c.centro} b={p[`borda${l}`]} k={k} cor={COR.marco} larg={1.2} />
      </>}
    </g>
  }
  return <>
    <Traco a={h1} b={h2} k={k} cor="#ffffff" larg={1} tracejado />
    {lado('D')}{lado('E')}
  </>
}

const CLASS_QA = [
  { nome: 'Cruzamento', ajuda: ajQ('cruzamento'), pergunta: 'A borda da parede anterior cruza a da posterior antes da borda lateral do teto? Só vale com a bacia sem rotação.', opcoes: [
    { v: 'Ausente', criterio: 'a parede anterior fica medial à posterior até a borda lateral' },
    { v: 'Presente', criterio: 'a anterior cruza a posterior. Confira rotação e inclinação pélvica antes de interpretar' }] },
  { nome: 'Parede posterior', ajuda: ajQ('cruzamento'), pergunta: 'A borda da parede posterior passa pelo centro da cabeça?', opcoes: [
    { v: 'Normal', criterio: 'passa pelo centro da cabeça ou por fora dele' },
    { v: 'Sinal presente', criterio: 'passa medial ao centro: parede posterior deficiente' }] },
  { nome: 'Artrose', ajuda: ajQ('tonnis'), pergunta: 'Tönnis: pelo espaço articular, esclerose, cistos e osteófitos.', opcoes: [
    { v: '0', criterio: 'sem sinais de artrose' },
    { v: '1', criterio: 'esclerose maior, pouca redução do espaço' },
    { v: '2', criterio: 'cistos pequenos, redução moderada do espaço' },
    { v: '3', criterio: 'cistos grandes, espaço muito reduzido, cabeça deformada' }] },
]
const CRED_QA = 'Radiografia: Hellerhoff, "CAM-Impingement und Coxarthrose 50W - CR Beckenuebersicht pa - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0'

/* ======================================================================================================
   CARPO NO PERFIL E NO PA
   Casos reais: Mikael Häggström, "X-ray of normal wrist by lateral projection" e "... by dorsoplantar projection",
   CC0; punho esquerdo ("Sin"), recortados (só o punho) e ampliados.
   ====================================================================================================== */
const RE = REFERENCIAS_ESCAFOIDE
const RC = REFERENCIAS_CARPO
const ajC = (id: string) => aj('carpo', id)
const CP = { w: 894, h: 1600 }
const CP_INICIAL: Record<string, Vec> = {
  calA: vec(40, 1560), calB: vec(373, 1560), // 333 px ≈ 25 mm (capitato com cerca de 22 mm): só a escala de exemplo
  radA: vec(550, 1560), radB: vec(546, 1300),
  escP: vec(312, 852), escD: vec(197, 715), lunV: vec(330, 862), lunD: vec(597, 838), capA: vec(516, 790), capB: vec(486, 590),
}
const faixa = (f: readonly number[] | null) => (f ? `${f[0]} a ${f[1]}°` : '')

function medidasCP(p: Record<string, Vec>): Medida[] {
  const a = angulosCarpais({ prox: p.radA, dist: p.radB }, p.escP, p.escD, p.lunV, p.lunD, p.capA, p.capB)
  const fl = (v: number, f: readonly number[] | null) => Number.isFinite(v) && !!f && (v < f[0] || v > f[1])
  const cl = a.cl ?? Number.NaN
  return [
    { rot: 'Escafossemilunar', val: g(a.sl), un: '°', destaque: true, ajuda: ajC('escafossemilunar'), atencao: fl(a.sl, RE.escafossemilunarGraus.faixa),
      nota: `ref.: ${faixa(RE.escafossemilunarGraus.faixa)}`, mais: `Em 75 punhos normais, 36 a 66° (Larsen et al., p. 888). Compare com a inclinação do semilunar. ${RE.escafossemilunarGraus.fonte} · conferir` },
    { rot: 'Radiossemilunar', val: g(a.rl), un: '°', destaque: true, ajuda: ajC('radiossemilunar'), atencao: fl(a.rl, RE.radiossemilunarGraus.faixa),
      nota: '+ = semilunar estendido (dorsal)', mais: `Referência de ${faixa(RE.radiossemilunarGraus.faixa)}. Em 11 construções angulares, o desvio padrão entre observadores variou de 2,60 a 18,15° conforme os eixos. Larsen et al., p. 893 · conferir` },
    { rot: 'Capitatossemilunar', val: g(cl), un: '°', ajuda: ajC('capitatossemilunar'), atencao: fl(cl, RE.capitossemilunarGraus.faixa),
      nota: 'até 15° pelo laudo', mais: `Rockwood e Green, cap. 44, p. 1876 do arquivo. Há outra referência de ${faixa(RE.capitossemilunarGraus.faixa)}. ${RE.capitossemilunarGraus.fonte} · conferir` },
  ]
}
function extrasCP(p: Record<string, Vec>, _mmPx: number, k: number) {
  const m = medio(p.lunV, p.lunD)
  const h = unit(sub(p.lunD, p.lunV))
  let n = vec(-h.y, h.x)
  const u = unit(sub(p.radB, p.radA))
  if (n.x * u.x + n.y * u.y < 0) n = esc(n, -1)
  const [e1, e2] = longa(p.escP, p.escD, 0.5)
  const [r1, r2] = longa(p.radA, p.radB, 0.15)
  return <>
    <Traco a={r1} b={r2} k={k} cor={COR.eixo} larg={1} tracejado />
    <Traco a={e1} b={e2} k={k} cor="#ffffff" larg={1} tracejado />
    <Traco a={soma(m, esc(n, -200))} b={soma(m, esc(n, 260))} k={k} cor={COR.articular} larg={1} tracejado />
  </>
}
const CLASS_CP = [
  { nome: 'Padrão do carpo', ajuda: ajC('escafossemilunar'), pergunta: 'Confira o perfil neutro e o conjunto dos ângulos. Um ângulo isolado não confirma lesão ligamentar.', opcoes: [
    { v: 'Normal', criterio: 'escafossemilunar 30 a 60°, semilunar alinhado ao rádio' },
    { v: 'DISI', criterio: 'semilunar estendido; escafossemilunar acima de 60°' },
    { v: 'VISI', criterio: 'semilunar fletido; escafossemilunar abaixo de 30°' }] },
]

const PA = { w: 1004, h: 1600 }
const PA_INICIAL: Record<string, Vec> = {
  calA: vec(40, 1560), calB: vec(373, 1560), // 333 px ≈ 25 mm (capitato com cerca de 22 mm): só a escala de exemplo
  slE: vec(595, 954), slS: vec(581, 954), baseM3: vec(554, 568), eixoM3: vec(528, 210),
  capP: vec(545, 884), capD: vec(568, 580), radio: vec(589, 1050),
}
function medidasPA(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const sl = intervaloEscafossemilunar(p.slE, p.slS, mmPx)
  const alt = alturaCarpo(p.baseM3, p.radio, p.eixoM3, p.baseM3)
  const cap = Math.hypot(p.capD.x - p.capP.x, p.capD.y - p.capP.y)
  const na = razaoAlturaCarpo(alt, cap)
  return [
    { rot: 'Intervalo escafossemilunar', val: g(sl.mm), un: 'mm', destaque: true, ajuda: ajC('intervalo-sl'), atencao: medido && Number.isFinite(sl.mm) && sl.mm > RC.intervaloSlMm.max,
      nota: medido ? `adulto · conferir se > ${RC.intervaloSlMm.max} mm` : 'calibre para interpretar', mais: `A rotação pode esconder o alargamento. Compare PAs neutras. Em crianças, a largura muda com a idade. Campbell et al., fig. 3 e Shaver et al., tabela 2 · conferir` },
    { rot: 'Altura do carpo ÷ capitato', val: r2(na), un: '', destaque: true, ajuda: ajC('nattrass'),
      nota: `Nattrass · média ${r2(RC.nattrass.media)} ± ${r2(RC.nattrass.dp)}`, mais: 'Em outra série de punhos saudáveis, média 1,46 e DP 0,08 na primeira leitura. ICC entre observadores de 0,930 e 0,920. Yıldız et al., tabelas 1 e 2. Compare com o lado sadio · conferir' },
    { rot: 'Altura do carpo', val: g(alt * mmPx), un: 'mm', ajuda: ajC('altura-carpo'), nota: 'no eixo do 3º metacarpo' },
  ]
}
function extrasPA(p: Record<string, Vec>, _mmPx: number, k: number) {
  const [a, b] = longa(p.eixoM3, p.baseM3, 1.5)
  const u = unit(sub(p.baseM3, p.eixoM3))
  const n = vec(-u.y, u.x)
  const t = (q: Vec): [Vec, Vec] => [soma(q, esc(n, -70)), soma(q, esc(n, 70))]
  const [r1, r2_] = t(p.radio), [m1, m2] = t(p.baseM3)
  return <>
    <Traco a={a} b={b} k={k} cor={COR.eixo} larg={1} tracejado />
    <Traco a={r1} b={r2_} k={k} cor="#ffffff" larg={1} />
    <Traco a={m1} b={m2} k={k} cor="#ffffff" larg={1} />
  </>
}
const CRED_CP = 'Radiografia: Mikael Häggström, "X-ray of normal wrist by lateral projection", Wikimedia Commons (commons.wikimedia.org), CC0 (domínio público)'
const CRED_PA = 'Radiografia: Mikael Häggström, "X-ray of normal wrist by dorsoplantar projection", Wikimedia Commons (commons.wikimedia.org), CC0 (domínio público)'

/* ======================================================================================================
   BLOUNT: DRENNAN NOS DOIS JOELHOS (AP)
   Caso real: Hellerhoff, "Morbus Blount 2W - CR ap - 001" (2 anos; direita à esquerda da imagem).
   ====================================================================================================== */
const RB = REFERENCIAS_BLOUNT
const ajB = (id: string) => aj('blount', id)
const BL = { w: 1315, h: 1123 }
const BL_INICIAL: Record<string, Vec> = {
  calA: vec(560, 1090), calB: vec(760, 1090),
  mdD: vec(441, 646), mlD: vec(204, 606), tdA: vec(250, 760), tdB: vec(307, 1089),
  mdE: vec(862, 646), mlE: vec(1092, 606), teA: vec(1074, 760), teB: vec(1012, 1089),
}
function medidasBL(p: Record<string, Vec>): Medida[] {
  const m = (v: number, nome: string): Medida => {
    const status = nivelDrennan(Number(v.toFixed(1)))
    return {
      rot: `Drennan ${nome}`, val: g(v), un: '°', destaque: true, ajuda: ajB('drennan'), status,
      nota: !status ? 'Confira os pontos, a ordem e o sentido do varo.'
        : status === 'limitrofe' ? 'Zona de incerteza. Compare com exames anteriores.'
        : status === 'alterado' ? 'Ângulo elevado. O valor isolado não confirma Blount.' : 'Faixa inferior. Avalie a evolução.',
      mais: `${RB.drennanZona.fonte}. Entre leitores, diferença média absoluta de 1,5° a 1,9° (Park et al., 2019, tabela 3). Conferir.`,
    }
  }
  return [m(drennanEmVaro(p.mdD, p.mlD, p.tdA, p.tdB), 'direito'), m(drennanEmVaro(p.mdE, p.mlE, p.teA, p.teB), 'esquerdo')]
}
function extrasBL(p: Record<string, Vec>, _mmPx: number, k: number) {
  const lado = (md: Vec, ml: Vec, a: Vec, b: Vec, key: string) => {
    const u = unit(sub(b, a))
    const n = vec(-u.y, u.x)
    const c = medio(md, ml)
    const [m1, m2] = longa(md, ml, 0.15)
    return <g key={key}>
      <Traco a={soma(a, esc(u, -200))} b={b} k={k} cor={COR.eixo} larg={1} tracejado />
      <Traco a={soma(c, esc(n, -170))} b={soma(c, esc(n, 170))} k={k} cor="#ffffff" larg={1} tracejado />
      <Traco a={m1} b={m2} k={k} cor={COR.marco} larg={1.2} />
    </g>
  }
  return <>{lado(p.mdD, p.mlD, p.tdA, p.tdB, 'd')}{lado(p.mdE, p.mlE, p.teA, p.teB, 'e')}</>
}
const CLASS_BL = [
  { nome: 'Langenskiöld', ajuda: ajB('langenskiold'), pergunta: 'Pela forma da metáfise e da epífise mediais da tíbia.', opcoes: [
    { v: 'I', criterio: 'bico metafisário medial, irregular' },
    { v: 'II', criterio: 'depressão em degrau da metáfise medial' },
    { v: 'III', criterio: 'degrau mais fundo; epífise medial em cunha' },
    { v: 'IV', criterio: 'epífise desce para dentro do degrau' },
    { v: 'V', criterio: 'fise dupla: epífise medial partida' },
    { v: 'VI', criterio: 'ponte óssea na fise medial' }] },
]
const CRED_BL = 'Radiografia: Hellerhoff, "Morbus Blount 2W - CR ap - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0'

/* ======================================================================================================
   COLUNA CERVICAL NO PERFIL: TORG-PAVLOV E INTERVALO ATLANTODENTAL
   Caso real: UC San Diego Health (departamento de radiologia), "X-ray of the cervical spine of a 20 year old male -
   lateral", domínio público; recortado (C1 a C7) e reduzido. Frente à esquerda da imagem.
   ====================================================================================================== */
const RV = REFERENCIAS_CERVICAL
const ajV = (id: string) => aj('coluna', id)
const CV = { w: 1440, h: 1500 }
const CV_INICIAL: Record<string, Vec> = {
  calA: vec(1100, 1440), calB: vec(1350, 1440), // 250 px ≈ 25 mm (corpo cervical com cerca de 16 mm): só a escala de exemplo
  arco: vec(452, 330), dente: vec(466, 330),
  corpoA: vec(385, 1055), corpoP: vec(538, 1055), lamina: vec(735, 1055),
}
function medidasCV(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const calibrado = medido && Number.isFinite(mmPx) && mmPx > 0
  const t = torgPavlov(p.corpoA, p.corpoP, p.lamina)
  const adi = intervaloAtlantodental(p.arco, p.dente, mmPx)
  return [
    { rot: 'Torg-Pavlov', val: r2(t.razao), un: '', destaque: true, ajuda: ajV('torg-pavlov'), atencao: Number.isFinite(t.razao) && t.razao < RV.torgPavlov.min,
      nota: `Triagem abaixo de ${r2(RV.torgPavlov.min)} · Meyer, p. 158`, mais: `${RV.torgPavlov.fonte} · não depende da ampliação · conferir` },
    { rot: 'Intervalo atlantodental', val: calibrado ? g(adi.mm) : '—', un: 'mm', destaque: true, ajuda: ajV('atlantodental'), status: !calibrado || !Number.isFinite(adi.mm) ? undefined
        : adi.mm < RV.intervaloAtlantodentalMm.adulto ? 'normal' : adi.mm <= RV.intervaloAtlantodentalMm.adultoAlteradoAcima ? 'limitrofe' : 'alterado',
      nota: calibrado ? 'Adultos · Campbell 15ª ed., p. 1880' : 'Calibre o perfil cervical para medir em mm', mais: `${RV.intervaloAtlantodentalMm.fonte} · conferir` },
    { rot: 'Canal sagital', val: calibrado ? g(t.canalPx * mmPx) : '—', un: 'mm', nota: 'no nível medido' },
  ]
}
function extrasCV(p: Record<string, Vec>, _mmPx: number, k: number) {
  const u = unit(sub(p.corpoP, p.corpoA))
  const n = vec(-u.y, u.x)
  const t = (q: Vec): [Vec, Vec] => [soma(q, esc(n, -60)), soma(q, esc(n, 60))]
  const [a1, a2] = t(p.corpoA), [b1, b2] = t(p.corpoP), [c1, c2] = t(p.lamina)
  return <>
    <Traco a={a1} b={a2} k={k} cor="#ffffff" larg={1} /><Traco a={b1} b={b2} k={k} cor="#ffffff" larg={1} /><Traco a={c1} b={c2} k={k} cor={COR.eixo} larg={1} />
  </>
}
const CRED_CV = 'Radiografia: Departamento de Radiologia da UC San Diego Health, "X-ray of the cervical spine of a 20 year old male - lateral", Wikimedia Commons (commons.wikimedia.org), domínio público'

export const CFG_R19: Record<string, Config> = {
  'quadril-adulto': {
    rota: 'quadril-adulto', largura: QA.w, altura: QA.h, inicial: QA_INICIAL, versao: 'r19-borda-ossea',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_QA}; com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/quadril-adulto-ap.jpg'), x: 0, w: QA.w, h: QA.h }],
    etapas: [calibrar('ângulos e % não precisam'),
      { vista: 'AP', titulo: 'Lágrimas', acao: 'AP da bacia em pé, sem rotação. Marque a ponta inferior de cada lágrima.', marcos: ['lagD', 'lagE'] },
      { vista: 'AP', titulo: 'Cabeça direita', acao: 'Três pontos na borda da cabeça: lateral, topo e medial.', marcos: ['cD1', 'cD2', 'cD3'] },
      { vista: 'AP', titulo: 'Teto direito', acao: 'Marque o fim lateral e o início medial da faixa branca de carga. Depois, o limite ósseo lateral, sem osteófitos.', marcos: ['bordaD', 'smD', 'ossoD'] },
      { vista: 'AP', titulo: 'Cabeça esquerda', acao: 'Três pontos na borda da cabeça: medial, topo e lateral.', marcos: ['cE1', 'cE2', 'cE3'] },
      { vista: 'AP', titulo: 'Teto esquerdo', acao: 'Marque o fim lateral e o início medial da faixa branca de carga. Depois, o limite ósseo lateral, sem osteófitos.', marcos: ['bordaE', 'smE', 'ossoE'] }, CONFERIR],
    rotulos: { lagD: 'lágrima direita', lagE: 'lágrima esquerda', cD1: 'cabeça direita, lateral', cD2: 'cabeça direita, topo', cD3: 'cabeça direita, medial',
      bordaD: 'direito, fim da faixa de carga', ossoD: 'direito, borda óssea', smD: 'teto direito, ponto medial', cE1: 'cabeça esquerda, medial', cE2: 'cabeça esquerda, topo', cE3: 'cabeça esquerda, lateral',
      bordaE: 'esquerdo, fim da faixa de carga', ossoE: 'esquerdo, borda óssea', smE: 'teto esquerdo, ponto medial' },
    linhas: [['calA', 'calB', COR.calib], ['smD', 'bordaD', COR.traco], ['smE', 'bordaE', COR.traco], ['lagD', 'ossoD', COR.eixo], ['lagE', 'ossoE', COR.eixo]],
    medidas: (p) => medidasQA(p), extras: extrasQA, classificacoes: CLASS_QA,
    semMarcador: 'Sem régua: ângulos e porcentagens não dependem da escala.',
    orientacao: [{ p: vec(20, QA.h - 20), texto: 'AP da bacia · adulto · direita à esquerda da imagem' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo.endsWith('direita') || e.titulo.endsWith('direito') ? { x: 120, y: 520, w: 460, h: 420 }
      : e.titulo.endsWith('esquerda') || e.titulo.endsWith('esquerdo') ? { x: 960, y: 520, w: 460, h: 420 } : { x: 150, y: 500, w: 1240, h: 460 }),
    curto: (t) => t.replace('Cabeça direita', 'Cabeça D').replace('Cabeça esquerda', 'Cabeça E').replace('Teto direito', 'Teto D').replace('Teto esquerdo', 'Teto E'),
    comparar: { href: '#/quadril-adulto?caso=dunn', rot: 'Ângulo alfa: abra a sua Dunn 45°' },
  },
  'quadril-adulto:dunn': {
    rota: 'quadril-adulto', largura: 1000, altura: 1000, credito: '', imagens: [],
    inicial: { calA: vec(60, 950), calB: vec(150, 950), c1: vec(380, 360), c2: vec(500, 300), c3: vec(600, 420), colo: vec(640, 560), saida: vec(600, 470) },
    semImagem: { titulo: 'Abra a sua Dunn 45°', texto: 'Abra o perfil de Dunn a 45° do quadril, com a cabeça inteira e a transição anterior para o colo visível.', frase: 'Abra uma Dunn 45° do quadril.' },
    etapas: [calibrar('o ângulo não precisa'),
      { vista: 'perfil', titulo: 'Cabeça', acao: 'Distribua três pontos no arco esférico da cabeça. Evite a saliência e os osteófitos.', marcos: ['c1', 'c2', 'c3'] },
      { vista: 'perfil', titulo: 'Colo', acao: 'O meio do colo, na parte mais estreita.', marcos: ['colo'] },
      { vista: 'perfil', titulo: 'Saída', acao: 'Siga a borda anterior da cabeça em direção ao colo. Marque a primeira saída do círculo.', marcos: ['saida'] }, CONFERIR],
    rotulos: { c1: 'cabeça, borda 1', c2: 'cabeça, borda 2', c3: 'cabeça, borda 3', colo: 'meio do colo', saida: 'saída do círculo' },
    linhas: [['calA', 'calB', COR.calib]],
    medidas: (p) => {
      const a = anguloAlfa([p.c1, p.c2, p.c3], p.colo, p.saida)
      return [{ rot: 'Ângulo alfa', val: g(a), un: '°', destaque: true, ajuda: ajQ('alfa'), atencao: alertaCame(a),
        nota: '60° ou mais descreve morfologia tipo came · conferir', mais: MORFOLOGIA_CAME.aplicacao }]
    },
    extras: (p, _m, k) => {
      const c = circulo([p.c1, p.c2, p.c3])
      if (!c) return null
      return <>
        <circle cx={c.centro.x} cy={c.centro.y} r={c.raio} fill="none" stroke={COR.articular} strokeWidth={1.4 * k} strokeDasharray={`${5 * k} ${4 * k}`} />
        <Traco a={c.centro} b={p.colo} k={k} cor={COR.eixo} larg={1.2} /><Traco a={c.centro} b={p.saida} k={k} cor={COR.marco} larg={1.2} />
      </>
    },
    semMarcador: 'Sem régua: o ângulo vale sem calibrar.',
    foco: () => undefined, curto: (t) => t,
    comparar: { href: '#/quadril-adulto', rot: 'Voltar à AP da bacia (Wiberg, Tönnis)' },
  },
  carpo: {
    rota: 'carpo', largura: CP.w, altura: CP.h, inicial: CP_INICIAL, versao: 'r19',
    credito: 'RX: Mikael Häggström, Wikimedia Commons, CC0', creditoLongo: `${CRED_CP}; recortado (só o punho), ampliado 1,6× e com desenho por cima`,
    imagens: [{ url: ativo('casos/carpo-perfil.jpg'), x: 0, w: CP.w, h: CP.h }],
    etapas: [calibrar('os ângulos não precisam'),
      { titulo: 'Rádio', acao: 'Perfil neutro. Marque o centro do canal a 5 e 2 cm da articulação. Sem escala, os níveis são aproximados.', marcos: ['radA', 'radB'] },
      { titulo: 'Semilunar', acao: 'As pontas dos cornos volar e dorsal do semilunar.', marcos: ['lunV', 'lunD'] },
      { titulo: 'Escafoide', acao: 'Tangente às duas convexidades palmares: proximal e distal.', marcos: ['escP', 'escD'] },
      { titulo: 'Capitato', acao: 'Centro da cabeça e centro da superfície distal do capitato.', marcos: ['capA', 'capB'] }, CONFERIR],
    rotulos: { radA: 'rádio, proximal', radB: 'rádio, distal', lunV: 'semilunar, corno volar', lunD: 'semilunar, corno dorsal',
      escP: 'escafoide, palmar proximal', escD: 'escafoide, palmar distal', capA: 'capitato, cabeça', capB: 'capitato, distal' },
    linhas: [['calA', 'calB', COR.calib], ['radA', 'radB', COR.marco], ['lunV', 'lunD', COR.traco], ['escP', 'escD', COR.marco], ['capA', 'capB', COR.marco]],
    medidas: (p) => medidasCP(p), extras: extrasCP, classificacoes: CLASS_CP,
    semMarcador: 'Sem régua: os ângulos valem sem calibrar.',
    orientacao: [{ p: vec(20, 40), texto: 'Perfil · punho esquerdo · volar à esquerda' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo === 'Rádio' ? { x: 200, y: 900, w: 600, h: 700 } : { x: 120, y: 520, w: 640, h: 560 }),
    curto: (t) => t,
    comparar: { href: '#/carpo?caso=pa', rot: 'O carpo no PA (intervalo e altura)' },
  },
  'carpo:pa': {
    rota: 'carpo', largura: PA.w, altura: PA.h, inicial: PA_INICIAL, versao: 'n18-carpo',
    credito: 'RX: Mikael Häggström, Wikimedia Commons, CC0', creditoLongo: `${CRED_PA}; recortado (só o punho), ampliado 1,45× e com desenho por cima`,
    imagens: [{ url: ativo('casos/carpo-pa.jpg'), x: 0, w: PA.w, h: PA.h }],
    etapas: [calibrar('a razão não precisa; os milímetros sim'),
      { titulo: 'Escafossemilunar', acao: 'Na PA neutra, marque as duas bordas opostas no meio da articulação.', marcos: ['slE', 'slS'] },
      { titulo: '3º metacarpo', acao: 'Marque o meio da base e o centro da diáfise, longe da base.', marcos: ['baseM3', 'eixoM3'] },
      { titulo: 'Rádio', acao: 'Onde o eixo do 3º metacarpo encontra a superfície articular do rádio.', marcos: ['radio'] },
      { titulo: 'Capitato', acao: 'Marque as duas extremidades do maior comprimento do capitato.', marcos: ['capP', 'capD'] }, CONFERIR],
    rotulos: { slE: 'escafoide, borda ulnar', slS: 'semilunar, borda radial', baseM3: 'base do 3º metacarpo', eixoM3: 'diáfise do 3º metacarpo', capD: 'capitato, extremidade distal', capP: 'capitato, polo proximal', radio: 'rádio, superfície articular' },
    linhas: [['calA', 'calB', COR.calib], ['slE', 'slS', COR.traco], ['capP', 'capD', COR.marco], ['baseM3', 'eixoM3', COR.eixo]],
    medidas: medidasPA, extras: extrasPA,
    semMarcador: 'Sem régua nem esfera: a escala é de exemplo (≈0,075 mm/px, supondo o capitato com cerca de 22 mm). A razão vale; os milímetros são aproximados.',
    orientacao: [{ p: vec(20, 40), texto: 'PA · punho esquerdo · rádio à direita' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo === 'Escafossemilunar' ? { x: 260, y: 500, w: 650, h: 750 } : { x: 170, y: 80, w: 720, h: 1160 }),
    curto: (t) => t.replace('Escafossemilunar', 'Esc.-semilunar'),
    comparar: { href: '#/radio-distal', rot: 'Variância ulnar: no rádio distal' },
  },
  blount: {
    rota: 'blount', largura: BL.w, altura: BL.h, inicial: BL_INICIAL, versao: 'blount-cortical-v1',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_BL}; com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/blount-ap.jpg'), x: 0, w: BL.w, h: BL.h }],
    etapas: [calibrar('os ângulos não precisam'),
      { titulo: 'Metáfise direita', vista: 'AP', acao: 'AP em pé do quadril ao tornozelo, patelas à frente. Marque o bico medial e depois o lateral da tíbia.', marcos: ['mdD', 'mlD'] },
      { titulo: 'Tíbia direita', vista: 'AP', acao: 'Siga a borda lateral da diáfise da tíbia, junto à fíbula. Marque de cima para baixo.', marcos: ['tdA', 'tdB'] },
      { titulo: 'Metáfise esquerda', vista: 'AP', acao: 'AP em pé do quadril ao tornozelo, patelas à frente. Marque o bico medial e depois o lateral da tíbia.', marcos: ['mdE', 'mlE'] },
      { titulo: 'Tíbia esquerda', vista: 'AP', acao: 'Siga a borda lateral da diáfise da tíbia, junto à fíbula. Marque de cima para baixo.', marcos: ['teA', 'teB'] }, CONFERIR],
    rotulos: { mdD: 'metáfise direita, bico medial', mlD: 'metáfise direita, bico lateral', tdA: 'tíbia direita, cortical lateral proximal', tdB: 'tíbia direita, cortical lateral distal',
      mdE: 'metáfise esquerda, bico medial', mlE: 'metáfise esquerda, bico lateral', teA: 'tíbia esquerda, cortical lateral proximal', teB: 'tíbia esquerda, cortical lateral distal' },
    linhas: [['calA', 'calB', COR.calib], ['tdA', 'tdB', COR.marco], ['teA', 'teB', COR.marco]],
    medidas: (p) => medidasBL(p), extras: extrasBL, classificacoes: CLASS_BL,
    semMarcador: 'Sem régua: os ângulos valem sem calibrar.',
    orientacao: [{ p: vec(20, BL.h - 20), texto: 'AP dos joelhos · 2 anos · direita à esquerda da imagem' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo.endsWith('direita') ? { x: 40, y: 480, w: 560, h: 643 } : e.titulo.endsWith('esquerda') ? { x: 715, y: 480, w: 560, h: 643 } : undefined),
    curto: (t) => t.replace('Metáfise direita', 'Metáfise D').replace('Metáfise esquerda', 'Metáfise E').replace('Tíbia direita', 'Tíbia D').replace('Tíbia esquerda', 'Tíbia E'),
  },
  'coluna:cervical': {
    rota: 'coluna', largura: CV.w, altura: CV.h, inicial: CV_INICIAL, versao: 'r19',
    credito: 'RX: UC San Diego Health, Wikimedia Commons, domínio público', creditoLongo: `${CRED_CV}; recortado (C1 a C7), reduzido e com desenho por cima`,
    imagens: [{ url: ativo('casos/coluna-cervical-perfil.jpg'), x: 0, w: CV.w, h: CV.h }],
    etapas: [calibrar('a razão não precisa; os milímetros sim'),
      { vista: 'perfil', titulo: 'Atlas e dente', acao: 'No perfil cervical neutro, marque a face posterior do arco anterior de C1 e a face anterior do dente na mesma altura.', marcos: ['arco', 'dente'] },
      { vista: 'perfil', titulo: 'Corpo', acao: 'No meio de um corpo (C3 a C6): faces anterior e posterior.', marcos: ['corpoA', 'corpoP'] },
      { vista: 'perfil', titulo: 'Canal', acao: 'A linha espinolaminar, na mesma altura.', marcos: ['lamina'] }, CONFERIR],
    rotulos: { arco: 'atlas, arco anterior (face posterior)', dente: 'dente, face anterior', corpoA: 'corpo, face anterior', corpoP: 'corpo, face posterior', lamina: 'linha espinolaminar' },
    linhas: [['calA', 'calB', COR.calib], ['arco', 'dente', COR.traco], ['corpoA', 'corpoP', COR.marco], ['corpoP', 'lamina', COR.eixo]],
    medidas: medidasCV, extras: extrasCV,
    semMarcador: 'Sem escala, só a razão de Torg-Pavlov. Para as distâncias, calibre com uma referência conhecida na imagem.',
    orientacao: [{ p: vec(20, CV.h - 20), texto: 'Perfil da coluna cervical · frente à esquerda' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo === 'Atlas e dente' ? { x: 280, y: 180, w: 380, h: 300 } : { x: 300, y: 880, w: 560, h: 360 }),
    curto: (t) => t.replace('Atlas e dente', 'C1–C2'),
    comparar: { href: '#/coluna', rot: 'Coluna lombar: espondilolistese' },
  },
}

export const TITULO_R19: Record<string, string> = {
  'quadril-adulto': 'Quadril adulto · cobertura (AP da bacia)', 'quadril-adulto:dunn': 'Quadril adulto · ângulo alfa (Dunn 45°)',
  carpo: 'Carpo · perfil do punho', 'carpo:pa': 'Carpo · PA do punho', blount: 'Blount · Drennan (AP dos joelhos)', 'coluna:cervical': 'Coluna cervical · perfil',
}
