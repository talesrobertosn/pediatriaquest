import { avaliarAC } from '../laudo/criteriosAcromioclavicular'
/**
 * Rodada 20: lesões com medida na radiografia simples, na mesma tela das fraturas da v2 (Fratura.tsx):
 * acromioclavicular, cotovelo (cabeça do rádio e coronoide) e trauma do tornozelo e do pé (Lisfranc, base do 5º
 * metatarso, colo do tálus e pilão tibial). Só interface e desenho: toda medida vem do núcleo (nucleo/acromioclavicular,
 * cotovelo, peTrauma e as reaproveitadas), sem recalcular nada aqui. Referências só com a fonte do núcleo e o selo
 * "conferir"; Rockwood, Mason, Regan e Morrey, Hawkins, as zonas do 5º e Rüedi-Allgöwer só como ajuda (a pessoa escolhe).
 *
 * Radiografias reais do Wikimedia Commons (registro em docs/planejador/ORIGEM-IMAGENS.md), sem régua nem esfera: a
 * escala é de exemplo até a pessoa calibrar. Pontos de partida postos olhando cada imagem ampliada e com contraste
 * realçado. Sem radiografia aberta boa (colo do tálus, pilão), o caso abre vazio pedindo a do usuário.
 */
import { LiteraturaPeTrauma } from './LiteraturaPeTrauma'
import { CRITERIOS_LISFRANC, CRITERIOS_QUINTO } from '../laudo/criteriosPeTrauma'
import { dist, esc, medio, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { REFERENCIAS_AC, comparacaoCC, desvioVerticalAC, larguraArticularAC } from '../../nucleo/acromioclavicular'
import { REFERENCIAS_COTOVELO, alturaCoronoide, degrauEGap, fracaoSuperficie, linhaRadiocapitelar } from '../../nucleo/cotovelo'
import { inclinacaoContraEixo } from '../../nucleo/radioDistal'
import {
  LDTA, REFERENCIAS_PE_TRAUMA, alinhamentoSegundoMetatarso, anguloEntreFragmentos, degrauArticularMm, diastaseLisfranc, distanciaAoLongo,
  tracoQuintoMetatarso,
} from '../../nucleo/peTrauma'
import { ativo } from '../../ativos'
import type { Medida } from '../Tela'
import { Molde, MOLDE, Traco, caminhoCirculo } from '../VisorSvg'
import { aj } from '../ajuda'
import { COR, f1 } from '../joelho/comum'
import type { Config, Etapa, Implante } from './Fratura'

const g = (v: number) => (Number.isFinite(v) ? f1(v) : '—')
const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f1(v)}` : '—')
const pct = (v: number) => (Number.isFinite(v) ? `${Math.round(v)}` : '—')
const CONFERIR: Etapa = { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] }
const calibrar = (frase = 'Algo de tamanho conhecido (opcional: ângulos e % não precisam).'): Etapa => ({ titulo: 'Calibrar', acao: frase, marcos: ['calA', 'calB'] })
const SEM_REGUA = (mmPx: string, base: string) => `Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈${mmPx} mm/px, ${base}). Ângulos e porcentagens valem; os milímetros são aproximados.`
const WIKI = 'Wikimedia Commons (commons.wikimedia.org)'

/* ======================================================================================================
   ACROMIOCLAVICULAR
   ====================================================================================================== */

const RA = REFERENCIAS_AC
const ajAC = (id: string) => aj('acromioclavicular', id)
const AC = { w: 1532, h: 668 }
// AP panorâmica dos dois ombros: lesão à esquerda do paciente (direita da imagem). 0,25 mm/px supondo a clavícula
// com cerca de 11 mm de largura junto da articulação (a distância coracoclavicular do lado sadio sai ≈ 11 mm).
const AC_INICIAL: Record<string, Vec> = {
  calA: vec(40, 640), calB: vec(140, 640),
  clSup: vec(1415, 195), clInf: vec(1415, 240), acSup: vec(1455, 268), pontaCl: vec(1435, 216), acMed: vec(1446, 282),
  ccClL: vec(1300, 232), ccCoL: vec(1300, 328), ccClS: vec(225, 300), ccCoS: vec(225, 346),
}

function medidasAC(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const cc = comparacaoCC(p.ccClL, p.ccCoL, p.ccClS, p.ccCoS, mmPx)
  const dv = desvioVerticalAC(p.clSup, p.clInf, p.acSup, mmPx)
  const esp = larguraArticularAC(p.pontaCl, p.acMed, mmPx)
  const [baixo, alto, aumento] = avaliarAC(cc.lesado.mm, cc.aumentoPct, medido)
  const [c1, c2] = RA.distanciaCCMm.faixa
  return [
    { rot: 'Aumento coracoclavicular', val: Number.isFinite(cc.aumentoPct) ? `${cc.aumentoPct > 0 ? '+' : ''}${pct(cc.aumentoPct)}` : '—', un: '%', destaque: true, ajuda: ajAC('aumento-cc'),
      atencao: !!aumento.fora, nota: 'sobre o outro lado', mais: `Sobreposição em 100%. Verifique a direção e o exame clínico · tipo III ${RA.aumentoTipo3Pct.faixa.join(' a ')}%, tipo V ${RA.aumentoTipo5Pct.faixa.join(' a ')}% (Rockwood e Green) · conferir` },
    { rot: 'Desvio vertical', val: pct(dv.larguras * 100), un: '%', destaque: true, ajuda: ajAC('desvio-vertical'),
      nota: `${g(dv.mm)} mm · em larguras da clavícula`, mais: '100% equivale a uma espessura da clavícula. O desvio vertical não define o tipo de Rockwood. Confira o aumento coracoclavicular e a direção · conferir' },
    { rot: 'Coracoclavicular lesado', val: g(cc.lesado.mm), un: 'mm', ajuda: ajAC('distancia-cc'), atencao: !!baixo.fora || !!alto.fora, nota: `outro lado ${g(cc.sadio.mm)} mm`, mais: `ref. ${c1} a ${c2} mm (${RA.distanciaCCMm.fonte}) · conferir` },
    { rot: 'Espaço da AC', val: g(esp.mm), un: 'mm', ajuda: ajAC('espaco-ac'),
      nota: `usual 1 a 3 mm (RW32, p. 1104) · só com faces opostas`, mais: `${RA.larguraArticularMaxMm.fonte} · conferir` },
  ]
}

function extrasAC(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  // a horizontal da borda superior do acrômio, perpendicular à largura da clavícula: o desvio aparece como a distância a ela
  if (!dist(p.clInf, p.clSup)) return null
  const u = unit(sub(p.clInf, p.clSup)), n = vec(-u.y, u.x)
  const ver = passo !== 'marcar' || etapa === 'Clavícula e acrômio'
  const guia = (cl: Vec, co: Vec) => cl.x !== co.x && <Traco tracejado a={cl} b={vec(cl.x, co.y)} k={k} cor={COR.eixo} larg={2} />
  return <>
    {(passo !== 'marcar' || etapa === 'Coracoclavicular lesado') && guia(p.ccClL, p.ccCoL)}
    {(passo !== 'marcar' || etapa === 'Outro lado') && guia(p.ccClS, p.ccCoS)}
    {ver && <>
    <Traco a={soma(p.acSup, esc(n, -90))} b={soma(p.acSup, esc(n, 60))} k={k} cor={COR.eixo} larg={1} tracejado />
    <Traco a={soma(p.clSup, esc(n, -90))} b={soma(p.clSup, esc(n, 60))} k={k} cor={COR.marco} larg={1} tracejado />
    </>}
  </>
}

/** botão (molde educacional, sem marca): 10 × 3,5 mm, perpendicular ao fio */
const BOTAO = { compMm: 10, altMm: 3.5 }
function caminhoBotao(c: Vec, d: Vec, mmPx: number) {
  const n = vec(-d.y, d.x), a = BOTAO.compMm / mmPx / 2, b = BOTAO.altMm / mmPx / 2
  const q = [soma(soma(c, esc(n, a)), esc(d, b)), soma(soma(c, esc(n, -a)), esc(d, b)), soma(soma(c, esc(n, -a)), esc(d, -b)), soma(soma(c, esc(n, a)), esc(d, -b))]
  return `M${q.map((x) => `${x.x} ${x.y}`).join('L')}Z`
}
const IMPL_AC: Implante = {
  inicial: { btA: vec(1302, 188), btB: vec(1297, 342) }, marcos: ['btA', 'btB'], opcoes: {}, foco: { x: 1150, y: 120, w: 382, h: 330 },
  frase: 'Arraste o botão de cima (na clavícula) e o de baixo (sob o coracoide).',
  controles: () => null,
  desenho: (p, mmPx, k) => {
    const d = unit(sub(p.btB, p.btA))
    return <>
      <Traco a={p.btA} b={p.btB} k={k} cor={MOLDE.ambar} larg={1.6} />
      <Molde d={caminhoBotao(p.btA, d, mmPx)} k={k} cor={MOLDE.ciano} veu={0.2} />
      <Molde d={caminhoBotao(p.btB, d, mmPx)} k={k} cor={MOLDE.ciano} veu={0.2} />
    </>
  },
  medidas: (p, mmPx) => [
    { rot: 'Do botão de cima ao de baixo', val: g(dist(p.btA, p.btB) * mmPx), un: 'mm', destaque: true, ajuda: ajAC('botoes'), nota: 'trajeto do fio', mais: 'molde educacional, sem marca nem tamanho de catálogo · conferir com a técnica do implante' },
    { rot: 'Túnel à ponta da clavícula', val: g(dist(p.btA, p.pontaCl) * mmPx), un: 'mm', ajuda: ajAC('botoes'), nota: 'da entrada à ponta lateral', mais: 'sem número com fonte confirmada aqui · conferir com a técnica do implante' },
  ],
}

const CLASS_AC = [
  { nome: 'Rockwood', ajuda: ajAC('aumento-cc'), pergunta: 'Pelo desvio, pela distância coracoclavicular e pela direção (o perfil axilar mostra o tipo IV).', opcoes: [
    { v: 'I', criterio: 'radiografia normal' },
    { v: 'II', criterio: 'AC alargada; coracoclavicular normal' },
    { v: 'III', criterio: 'coracoclavicular 25 a 100% maior' },
    { v: 'IV', criterio: 'clavícula posterior (perfil axilar)' },
    { v: 'V', criterio: 'coracoclavicular 100 a 300% maior' },
    { v: 'VI', criterio: 'clavícula abaixo do acrômio ou do coracoide' }] },
]

const CRED_AC = `Radiografia: Hellerhoff, "AC-Gelenksprengung links in der Panoramaaufnahme 69M - CR ap - 001", ${WIKI}, CC BY-SA 4.0`

/* ======================================================================================================
   COTOVELO: CABEÇA DO RÁDIO E CORONOIDE
   ====================================================================================================== */

const RC = REFERENCIAS_COTOVELO
const ajC = (id: string) => aj('cotovelo', id)
const CR = { w: 1600, h: 1077 }
// AP (esquerda) e perfil (direita) do mesmo cotovelo direito, Mason III com o fragmento desviado. 0,16 mm/px supondo
// o cotovelo com cerca de 12 cm na largura do AP.
const CR_INICIAL: Record<string, Vec> = {
  calA: vec(800, 1040), calB: vec(956, 1040),
  rA: vec(1440, 668), rB: vec(1295, 681), cap1: vec(1133, 606), cap2: vec(1196, 660), cap3: vec(1178, 722),
  cabA: vec(1190, 522), cabB: vec(1343, 492), fragA: vec(1190, 522), fragB: vec(1343, 492),
  colo: vec(1248, 678), frag: vec(1262, 625),
  rapA: vec(310, 780), rapB: vec(304, 645), capA1: vec(262, 540), capA2: vec(300, 587), capA3: vec(340, 570),
}

function radiocapitelar(eA: Vec, eB: Vec, c: Vec[], mmPx: number, nome: string, dest: boolean): Medida {
  const l = linhaRadiocapitelar(eA, eB, c, mmPx)
  return { rot: `Radiocapitelar (${nome})`, val: l ? (l.cruza ? 'passa' : 'fora') : '—', destaque: dest, ajuda: ajC('radiocapitelar'), atencao: !!l && !l.cruza,
    nota: l ? `a ${g(l.desvioMm)} mm do centro · ${g(l.fracaoRaio * 100)}% do raio` : 'marque o eixo e o capítulo', mais: `${RC.radiocapitelar.fonte} · conferir` }
}

function medidasCR(p: Record<string, Vec>, mmPx: number): Medida[] {
  const dg = degrauEGap(p.cabA, p.cabB, p.colo, p.frag, mmPx)
  const sup = fracaoSuperficie(p.fragA, p.fragB, p.cabA, p.cabB)
  const incl = Math.abs(inclinacaoContraEixo(p.fragA, p.fragB, { prox: p.rA, dist: p.rB }))
  return [
    radiocapitelar(p.rA, p.rB, [p.cap1, p.cap2, p.cap3], mmPx, 'perfil', true),
    radiocapitelar(p.rapA, p.rapB, [p.capA1, p.capA2, p.capA3], mmPx, 'AP', false),
    { rot: 'Desvio do fragmento', val: g(dist(p.colo, p.frag) * mmPx), un: 'mm', destaque: true, ajuda: ajC('desvio-fragmento'),
      nota: `perpendicular ${g(dg.degrauMm)} · paralelo ${g(dg.gapMm)} mm`, mais: `Projeções em relação à linha da cabeça. Pontos no colo não medem degrau articular. Confira o bloqueio da rotação e a estabilidade (Rockwood 10ª ed., cap. 41).` },
    { rot: 'Largura relativa do fragmento', val: pct(sup), un: '%', ajuda: ajC('superficie'), nota: Math.round(sup) >= 100 ? 'confira as bordas e a projeção' : 'largura ÷ diâmetro da cabeça', mais: 'Razão linear. O critério de 30% se refere à área articular. Mason no RX tem concordância limitada (κ entre observadores 0,33, Ayyaswamy et al., 2019). Confira.' },
    { rot: 'Inclinação do fragmento', val: g(incl), un: '°', ajuda: ajC('inclinacao-fragmento'), nota: 'contra a perpendicular ao eixo', mais: 'sem número de corte com fonte: para comparar antes e depois da redução' },
  ]
}

function circuloDe(c: Vec[]) {
  const l = linhaRadiocapitelar(vec(0, 0), vec(0, 1), c, 1)
  return l ? { centro: l.centro, raio: l.raio } : null
}
function extrasCR(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const reta = (a: Vec, b: Vec, alcance: Vec) => { const u = unit(sub(b, a)); return [a, soma(b, esc(u, dist(b, alcance) * 1.25))] as const }
  const [p1, p2] = reta(p.rA, p.rB, medio(p.cap1, p.cap3))
  const [q1, q2] = reta(p.rapA, p.rapB, medio(p.capA1, p.capA3))
  const cP = circuloDe([p.cap1, p.cap2, p.cap3]), cA = circuloDe([p.capA1, p.capA2, p.capA3])
  const perfil = passo !== 'marcar' || etapa === 'Rádio (perfil)' || etapa === 'Capítulo (perfil)'
  const ap = passo !== 'marcar' || etapa === 'Rádio e capítulo (AP)'
  return <>
    {perfil && <><Traco a={p1} b={p2} k={k} cor={COR.marco} larg={1.2} tracejado />{cP && <Molde d={caminhoCirculo(cP.centro, cP.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}</>}
    {ap && <><Traco a={q1} b={q2} k={k} cor={COR.marco} larg={1.2} tracejado />{cA && <Molde d={caminhoCirculo(cA.centro, cA.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}</>}
  </>
}

const CLASS_MASON = [
  { nome: 'Mason (modificada)', ajuda: ajC('desvio-fragmento'), pergunta: 'Confira a área articular e o desvio (Broberg e Morrey). Avalie bloqueio e estabilidade. A largura no perfil não determina a área.', opcoes: [
    { v: 'I', criterio: 'fissura ou fratura marginal com desvio mínimo' },
    { v: 'II', criterio: 'marginal, desvio acima de 2 mm e ao menos 30% da área articular' },
    { v: 'III', criterio: 'cominutiva, a cabeça toda' },
    { v: 'IV', criterio: 'com luxação do cotovelo' }] },
]

// Monteggia (criança): AP à esquerda e perfil à direita, cabeça do rádio fora do capítulo e fratura da diáfise da ulna.
// 0,2 mm/px supondo a cabeça do rádio com ≈ 15 mm. Pontos postos olhando a imagem; núcleos de ossificação: conferir.
const MO = { w: 1530, h: 1420 }
const MO_INICIAL: Record<string, Vec> = {
  calA: vec(1100, 1360), calB: vec(1175, 1360),
  rA: vec(1190, 1150), rB: vec(1145, 600), cap1: vec(1186, 440), cap2: vec(1210, 425), cap3: vec(1228, 462),
  rapA: vec(444, 900), rapB: vec(415, 700), capA1: vec(305, 585), capA2: vec(345, 557), capA3: vec(392, 580),
  ulPA: vec(1245, 540), ulPB: vec(1250, 900), ulDA: vec(1262, 960), ulDB: vec(1300, 1220),
}
function medidasMO(p: Record<string, Vec>, mmPx: number): Medida[] {
  const ang = anguloEntreFragmentos(p.ulPA, p.ulPB, p.ulDA, p.ulDB)
  return [
    radiocapitelar(p.rA, p.rB, [p.cap1, p.cap2, p.cap3], mmPx, 'perfil', true),
    radiocapitelar(p.rapA, p.rapB, [p.capA1, p.capA2, p.capA3], mmPx, 'AP', false),
    { rot: 'Angulação da ulna', val: g(ang), un: '°', ajuda: ajC('monteggia'), nota: 'entre os eixos dos fragmentos (perfil)', mais: 'sem número de corte com fonte aqui: para comparar antes e depois da redução' },
  ]
}
const CLASS_BADO = [
  { nome: 'Bado', ajuda: ajC('monteggia'), pergunta: 'Pela direção da cabeça do rádio (e se o rádio também quebrou).', opcoes: [
    { v: 'I', criterio: 'cabeça anterior, ulna angulada para a frente' },
    { v: 'II', criterio: 'cabeça posterior' },
    { v: 'III', criterio: 'cabeça lateral (metáfise da ulna)' },
    { v: 'IV', criterio: 'cabeça anterior e fratura do rádio também' }] },
]
const CRED_MO = `Radiografia: Hellerhoff, "Monteggia-Fraktur - Roe ap und seitlich", ${WIKI}, CC BY-SA 3.0`

const CO = { w: 1264, h: 950 }
// perfil do cotovelo com fratura da ponta do coronoide (CC0). 0,1 mm/px supondo a tróclea e o capítulo com ≈ 27 mm.
const CO_INICIAL: Record<string, Vec> = {
  calA: vec(60, 910), calB: vec(310, 910),
  baseA: vec(595, 705), baseB: vec(830, 668), ponta: vec(648, 428), traco: vec(662, 492),
}
function medidasCO(p: Record<string, Vec>, mmPx: number): Medida[] {
  const a = alturaCoronoide(p.baseA, p.baseB, p.ponta, p.traco, mmPx)
  return [
    { rot: 'Fragmento do coronoide', val: pct(a.pct), un: '%', destaque: true, ajuda: ajC('coronoide'), atencao: a.pct > RC.coronoideReganMorreyPct.valor,
      nota: Number.isFinite(a.pct) ? 'da altura do coronoide' : 'confira a base e o traço entre a ponta e a base', mais: `${RC.coronoideReganMorreyPct.fonte} · κ entre observadores na TC 2D de 0,40 (Lindenhovius et al., 2009). Confira a estabilidade.` },
    { rot: 'Altura do fragmento', val: g(a.fragmentoMm), un: 'mm', ajuda: ajC('coronoide'), nota: `coronoide ${g(a.alturaMm)} mm` },
  ]
}
function extrasCO(p: Record<string, Vec>, _mmPx: number, k: number) {
  const u = unit(sub(p.baseB, p.baseA))
  // as duas alturas: retas paralelas à base, pela ponta e pelo traço
  const par = (q: Vec): [Vec, Vec] => [soma(q, esc(u, -80)), soma(q, esc(u, 80))]
  const [t1, t2] = par(p.traco), [s1, s2] = par(p.ponta)
  const pe = (q: Vec) => soma(p.baseA, esc(u, (q.x - p.baseA.x) * u.x + (q.y - p.baseA.y) * u.y))
  return <>
    <Traco a={soma(p.baseA, esc(u, -60))} b={soma(p.baseB, esc(u, 60))} k={k} cor={COR.eixo} larg={1} tracejado />
    <Traco a={s1} b={s2} k={k} cor={COR.marco} larg={1} tracejado />
    <Traco a={t1} b={t2} k={k} cor={COR.traco} larg={1} tracejado />
    <Traco a={p.ponta} b={pe(p.ponta)} k={k} cor="#fff" larg={1} tracejado />
  </>
}
const CLASS_RM = [
  { nome: 'Regan e Morrey', ajuda: ajC('coronoide'), pergunta: 'Pela altura do fragmento em relação à altura do coronoide.', opcoes: [
    { v: 'I', criterio: 'avulsão da ponta' },
    { v: 'II', criterio: 'até 50% da altura' },
    { v: 'III', criterio: 'mais de 50% da altura' }] },
]

/* ======================================================================================================
   TORNOZELO E PÉ: LISFRANC, BASE DO 5º, COLO DO TÁLUS, PILÃO
   ====================================================================================================== */

const RP = REFERENCIAS_PE_TRAUMA
// As medidas lineares do exemplo servem para treinar o traçado. Só há comparação com escala confirmada.
function conferirEscala(itens: Medida[], medido: boolean): Medida[] {
  return medido ? itens : itens.map(m => m.un?.startsWith('mm')
    ? { ...m, atencao: false, nota: 'Escala de exemplo. Calibre antes de interpretar.' } : m)
}

const ajP = (id: string) => aj('pe-trauma', id)

const LI = { w: 686, h: 1562 }
// AP do pé esquerdo (hálux à direita da imagem), luxação-fratura de Lisfranc. 0,12 mm/px supondo a diáfise do 1º
// metatarso com cerca de 14 mm.
const LI_INICIAL: Record<string, Vec> = {
  calA: vec(30, 1500), calB: vec(238, 1500),
  m2A: vec(318, 840), m2B: vec(360, 440), m1Lat: vec(440, 832), m2Med: vec(352, 845), cunMed: vec(443, 905),
}
function medidasLI(p: Record<string, Vec>, mmPx: number): Medida[] {
  const eixo = { prox: p.m2A, dist: p.m2B }
  // o lateral: do 1º para o 2º (o 2º é sempre lateral ao 1º)
  const lateral = soma(p.m2A, sub(p.m2A, p.m1Lat))
  const d = dist(p.m2A, p.m2B) > 0 ? diastaseLisfranc(p.m1Lat, p.m2Med, eixo, mmPx) : { mm: NaN }
  const al = alinhamentoSegundoMetatarso(p.m2Med, p.cunMed, eixo, lateral, mmPx)
  return [
    { rot: 'Diástase 1º–2º', val: g(d.mm), un: 'mm', destaque: true, ajuda: ajP('diastase-lisfranc'), atencao: Number(d.mm.toFixed(1)) >= RP.diastaseLisfrancMm.valor,
      nota: `M1–M2 a partir de ${RP.diastaseLisfrancMm.valor} mm merece revisão. Compare os dois pés.`, mais: `${RP.diastaseLisfrancMm.fonte} · conferir` },
    { rot: 'Borda medial do 2º', val: g(Math.abs(al.mm)), un: al.mm < 0 ? 'mm medial' : al.mm > 0 ? 'mm lateral' : 'mm', destaque: true, ajuda: ajP('alinhamento-segundo'), atencao: Number(Math.abs(al.mm).toFixed(1)) >= CRITERIOS_LISFRANC.criterios[0].limite,
      nota: 'C2–M2 · bordas mediais', mais: `contra a borda medial do cuneiforme intermédio · ${RP.alinhamentoSegundoMm.fonte} · conferir` },
  ]
}
function extrasLI(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = unit(sub(p.m2B, p.m2A))
  const ver = passo !== 'marcar' || etapa === 'Cuneiforme intermédio' || etapa === 'Bases'
  return <>
    {(passo !== 'marcar' || etapa === '2º metatarso') && <Traco a={soma(p.m2A, esc(u, -120))} b={p.m2B} k={k} cor={COR.marco} larg={1} tracejado />}
    {/* a continuação da borda medial do cuneiforme intermédio, paralela ao eixo do 2º: a base do 2º deveria estar nela */}
    {ver && <Traco a={soma(p.cunMed, esc(u, -60))} b={soma(p.cunMed, esc(u, 200))} k={k} cor={COR.eixo} larg={1} tracejado />}
  </>
}

const Q5 = { w: 1245, h: 1600 }
// oblíqua do pé, avulsão da tuberosidade do 5º (zona 1). 0,08 mm/px supondo a diáfise do 5º com cerca de 10 mm.
const Q5_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1560), calB: vec(372, 1560),
  q5A: vec(920, 720), q5B: vec(956, 240), art45: vec(795, 730), traco: vec(930, 940), dDia: vec(992, 940), dFrag: vec(976, 975),
}
function medidasQ5(p: Record<string, Vec>, mmPx: number): Medida[] {
  const eixo = { prox: p.q5A, dist: p.q5B }
  const t = tracoQuintoMetatarso(eixo, p.art45, p.traco, mmPx)
  const desvio = dist(p.dDia, p.dFrag) * mmPx
  // desvio pelo eixo do 5º: afastamento = ao longo do eixo; translação = de lado
  const dg = degrauEGap(p.q5A, p.q5B, p.dDia, p.dFrag, mmPx)
  return [
    { rot: 'Traço × articulação 4–5', val: sinal(t.mm), un: 'mm', destaque: true, ajuda: ajP('traco-quinto'), nota: '− = proximal · + = distal',
      mais: 'zonas de Lawrence e Botte só como ajuda: proximal à articulação = zona 1, atinge a articulação = zona 2, distal = zona 3 · conferir' },
    { rot: 'Desvio projetado', val: g(desvio), un: 'mm', destaque: true, ajuda: ajP('desvio-quinto'), atencao: Number(desvio.toFixed(1)) > CRITERIOS_QUINTO.criterios[0].limite,
      nota: `afastamento ${g(dg.gapMm)} mm · translação ${g(dg.degrauMm)} mm`, mais: `${RP.desvioQuintoMm.fonte} · conferir` },
  ]
}
function extrasQ5(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = unit(sub(p.q5B, p.q5A)), n = vec(-u.y, u.x)
  // nível da articulação 4–5, perpendicular ao eixo do 5º
  const proj = soma(p.q5A, esc(u, (p.art45.x - p.q5A.x) * u.x + (p.art45.y - p.q5A.y) * u.y))
  const ver = passo !== 'marcar' || etapa === 'Articulação 4–5' || etapa === 'Traço'
  return <>
    {(passo !== 'marcar' || etapa === '5º metatarso') && <Traco a={soma(p.q5A, esc(u, -300))} b={p.q5B} k={k} cor={COR.marco} larg={1} tracejado />}
    {ver && <Traco a={soma(proj, esc(n, -140))} b={soma(proj, esc(n, 220))} k={k} cor={COR.eixo} larg={1} tracejado />}
  </>
}
const CLASS_Q5 = [
  { nome: 'Zona (Lawrence e Botte)', ajuda: ajP('traco-quinto'), pergunta: 'Siga o traço completo até a articulação 4–5. O centro do traço isolado não define a zona.', opcoes: [
    { v: 'Zona 1', criterio: 'tuberosidade, proximal à articulação 4–5' },
    { v: 'Zona 2', criterio: 'traço atinge a articulação 4–5 (Jones)' },
    { v: 'Zona 3', criterio: 'diáfise proximal, distal à articulação' }] },
]

// colo do tálus: sem radiografia aberta boa, caso vazio
const TA_INICIAL: Record<string, Vec> = {
  calA: vec(80, 940), calB: vec(330, 940), corA: vec(300, 520), corB: vec(470, 470), colA: vec(560, 470), colB: vec(760, 520), tracoCorpo: vec(510, 440), tracoColo: vec(535, 455),
}
function medidasTA(p: Record<string, Vec>, mmPx: number): Medida[] {
  const ang = anguloEntreFragmentos(p.corA, p.corB, p.colA, p.colB)
  const dg = degrauEGap(p.colA, p.colB, p.tracoCorpo, p.tracoColo, mmPx)
  return [
    { rot: 'Desvio no traço', val: g(dist(p.tracoCorpo, p.tracoColo) * mmPx), un: 'mm', destaque: true, ajuda: ajP('colo-talus'),
      nota: `degrau ${g(dg.degrauMm)} · afastamento ${g(dg.gapMm)} mm`, mais: `${RP.desvioColoTalusMm.fonte} · conferir` },
    { rot: 'Corpo × colo', val: g(ang), un: '°', ajuda: ajP('angulo-corpo-colo'), nota: 'ângulo entre os dois eixos', mais: 'compare com o outro pé; sem número de corte com fonte aqui' },
  ]
}
const CLASS_HAWKINS = [
  { nome: 'Hawkins', ajuda: ajP('colo-talus'), pergunta: 'Pelas articulações que perderam a congruência (Canale acrescentou o IV).', opcoes: [
    { v: 'I', criterio: 'sem desvio' },
    { v: 'II', criterio: 'subtalar subluxada ou luxada' },
    { v: 'III', criterio: 'subtalar e tibiotalar luxadas' },
    { v: 'IV', criterio: 'e também a talonavicular' }] },
]

// pilão tibial: sem radiografia aberta boa, caso vazio
const PI_INICIAL: Record<string, Vec> = {
  calA: vec(80, 1140), calB: vec(330, 1140), tA: vec(500, 150), tB: vec(500, 650), pM: vec(380, 860), pL: vec(620, 860),
  intA: vec(400, 862), intB: vec(470, 862), frag: vec(560, 885), fib: vec(700, 960),
}
function medidasPI(p: Record<string, Vec>, mmPx: number): Medida[] {
  const ldta = LDTA(p.tA, p.tB, p.pM, p.pL)
  const deg = degrauArticularMm(p.intA, p.intB, p.frag, mmPx)
  const fib = distanciaAoLongo({ prox: p.tA, dist: p.tB }, medio(p.pM, p.pL), p.fib, mmPx)
  return [
    { rot: 'Degrau articular', val: g(deg), un: 'mm', destaque: true, ajuda: ajP('degrau-pilao'), nota: 'Confira o desnível na TC. Sem corte isolado validado.', mais: `${RP.degrauPilaoMm.fonte} · conferir` },
    { rot: 'LDTA anatômico', val: g(ldta), un: '°', destaque: true, ajuda: ajP('ldta'), nota: 'Eixo curto da diáfise. Confira o alinhamento no membro inteiro.', mais: 'A referência mecânica exige o centro do joelho. Conferir.' },
    { rot: 'Ponta da fíbula × plafond', val: sinal(fib.mm), un: 'mm', ajuda: ajP('encurtamento'), nota: '+ = ponta distal ao plafond', mais: 'compare com o outro tornozelo na mesma incidência e só com a fíbula íntegra · conferir' },
  ]
}
const CLASS_RA = [
  { nome: 'Rüedi e Allgöwer', ajuda: ajP('degrau-pilao'), pergunta: 'Pelo desvio e pela cominuição da superfície articular.', opcoes: [
    { v: 'I', criterio: 'sem desvio articular' },
    { v: 'II', criterio: 'desvio articular sem cominuição' },
    { v: 'III', criterio: 'cominuição e impacção articular' }] },
]

/* ======================================================================================================
   CONFIGURAÇÕES
   ====================================================================================================== */

const CRED_CR = `Radiografia: Hellerhoff, "Subcapitale Radiuskoepfchenfraktur Mason III mit Dislokation 33M - CR - 001", ${WIKI}, CC BY-SA 4.0`
const CRED_CO = `Radiografia: Jmarchn, "Fracture of ulnar coronoid process, X-ray, L", ${WIKI}, CC0`
const CRED_LI = `Radiografia: Hellerhoff, "Lisfranc-Luxationsfraktur 22M - CR und Volumen Rendering aus CT-Datensatz - 001", ${WIKI}, CC BY-SA 4.0`
const CRED_Q5 = `Radiografia: Hellerhoff, "Pseudo-Jones-Fraktur 19M - CR schraeg - 001", ${WIKI}, CC BY-SA 4.0`
const curtoPadrao = (t: string) => t

export const CFG_R20: Record<string, Config> = {
  acromioclavicular: {
    rota: 'acromioclavicular', largura: AC.w, altura: AC.h, inicial: AC_INICIAL, versao: 'r20',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_AC}; com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/acromioclavicular-ap.jpg'), x: 0, w: AC.w, h: AC.h }],
    etapas: [
      calibrar(),
      { titulo: 'Clavícula e acrômio', acao: 'No lado lesado: bordas superior e inferior da clavícula junto da AC e o topo do acrômio.', marcos: ['clSup', 'clInf', 'acSup'] },
      { titulo: 'Articulação', acao: 'A ponta da clavícula e a borda medial do acrômio.', marcos: ['pontaCl', 'acMed'] },
      { titulo: 'Coracoclavicular lesado', acao: 'Borda inferior da clavícula e o topo do coracoide, do lado lesado.', marcos: ['ccClL', 'ccCoL'] },
      { titulo: 'Outro lado', acao: 'Os mesmos dois pontos no ombro sadio.', marcos: ['ccClS', 'ccCoS'] },
      CONFERIR,
    ],
    rotulos: { clSup: 'clavícula, borda superior', clInf: 'clavícula, borda inferior', acSup: 'acrômio, borda superior', pontaCl: 'ponta da clavícula', acMed: 'acrômio, borda medial',
      ccClL: 'clavícula sobre o coracoide (lesado)', ccCoL: 'topo do coracoide (lesado)', ccClS: 'clavícula sobre o coracoide (sadio)', ccCoS: 'topo do coracoide (sadio)' },
    linhas: [['calA', 'calB', COR.calib], ['clSup', 'clInf', COR.marco], ['pontaCl', 'acMed', COR.traco], ['ccClL', 'ccCoL', COR.eixo], ['ccClS', 'ccCoS', COR.eixo]],
    controlesMarcar: () => <p className="v-nota">Use AP bilateral ou Zanca bilateral nivelada. Alinhe os pontos na vertical. A AP isolada não confirma desvio posterior. A distinção IIIA/IIIB varia entre leitores (κ de 0,215 e 0,473, Velasquez Garcia, tab. 3). Conferir.</p>,
    medidas: medidasAC, extras: extrasAC, implante: IMPL_AC, rotImplante: 'Botões', classificacoes: CLASS_AC,
    semMarcador: SEM_REGUA('0,25', 'supondo a clavícula com cerca de 11 mm de largura junto da AC'),
    orientacao: [{ p: vec(20, AC.h - 20), texto: 'AP dos ombros · lesado à direita da imagem' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo === 'Outro lado' ? { x: 0, y: 60, w: 760, h: 540 } : { x: 772, y: 40, w: 760, h: 540 }),
    curto: (t) => t.replace('Clavícula e acrômio', 'Desvio').replace('Coracoclavicular lesado', 'CC lesado').replace('Articulação', 'AC'),
  },
  cotovelo: {
    rota: 'cotovelo', largura: CR.w, altura: CR.h, inicial: CR_INICIAL, versao: 'r20',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_CR}; reduzida para 1600 px e com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/cabeca-radio-ap-perfil.jpg'), x: 0, w: CR.w, h: CR.h }],
    etapas: [
      calibrar(),
      { titulo: 'Rádio (perfil)', acao: 'No perfil verdadeiro, siga o centro do colo do rádio em dois níveis.', marcos: ['rA', 'rB'], vista: 'perfil' },
      { titulo: 'Capítulo (perfil)', acao: 'Três pontos na borda do capítulo.', marcos: ['cap1', 'cap2', 'cap3'], vista: 'perfil' },
      { titulo: 'Cabeça', acao: 'As duas bordas da superfície articular da cabeça (o diâmetro).', marcos: ['cabA', 'cabB'], vista: 'perfil' },
      { titulo: 'Fragmento', acao: 'As bordas da superfície do fragmento (aqui, a cabeça toda).', marcos: ['fragA', 'fragB'], vista: 'perfil' },
      { titulo: 'Desvio', acao: 'Um ponto no colo, no traço, e o ponto correspondente no fragmento.', marcos: ['colo', 'frag'], vista: 'perfil' },
      { titulo: 'Rádio e capítulo (AP)', acao: 'No AP: dois pontos no eixo do rádio e três na borda do capítulo.', marcos: ['rapA', 'rapB', 'capA1', 'capA2', 'capA3'], vista: 'AP' },
      CONFERIR,
    ],
    rotulos: { rA: 'colo, distal', rB: 'colo, proximal', cap1: 'capítulo 1', cap2: 'capítulo 2', cap3: 'capítulo 3', cabA: 'cabeça, borda 1', cabB: 'cabeça, borda 2',
      fragA: 'fragmento, borda 1', fragB: 'fragmento, borda 2', colo: 'colo no traço', frag: 'fragmento no traço', rapA: 'rádio no AP, diáfise', rapB: 'rádio no AP, colo',
      capA1: 'capítulo no AP 1', capA2: 'capítulo no AP 2', capA3: 'capítulo no AP 3' },
    linhas: [['calA', 'calB', COR.calib], ['cabA', 'cabB', COR.articular], ['fragA', 'fragB', COR.traco], ['colo', 'frag', '#ffffff']],
    medidas: (p, mmPx) => medidasCR(p, mmPx), extras: extrasCR, classificacoes: CLASS_MASON,
    semMarcador: SEM_REGUA('0,16', 'supondo o cotovelo com cerca de 12 cm de largura no AP'),
    orientacao: [{ p: vec(20, CR.h - 20), texto: 'AP e perfil · cotovelo direito' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.vista === 'AP' ? { x: 60, y: 380, w: 520, h: 480 } : { x: 960, y: 420, w: 560, h: 380 }),
    curto: (t) => t.replace(' (perfil)', '').replace('Rádio e capítulo (AP)', 'AP'),
    comparar: { href: '#/cotovelo?caso=coronoide', rot: 'Coronoide: altura do fragmento (perfil real)' },
  },
  'cotovelo:coronoide': {
    rota: 'cotovelo', largura: CO.w, altura: CO.h, inicial: CO_INICIAL, versao: 'r20',
    credito: 'RX: Jmarchn, Wikimedia Commons, CC0', creditoLongo: `${CRED_CO}; ampliada 2×`,
    imagens: [{ url: ativo('casos/coronoide-perfil.jpg'), x: 0, w: CO.w, h: CO.h }],
    etapas: [
      calibrar(),
      { titulo: 'Base', acao: 'Dois pontos na base do coronoide: a reta de onde se mede a altura.', marcos: ['baseA', 'baseB'] },
      { titulo: 'Ponta e traço', acao: 'A ponta do coronoide e onde o traço sai na superfície articular.', marcos: ['ponta', 'traco'] },
      CONFERIR,
    ],
    rotulos: { baseA: 'base, anterior', baseB: 'base, fundo da incisura', ponta: 'ponta do coronoide', traco: 'traço na superfície' },
    linhas: [['calA', 'calB', COR.calib]],
    medidas: (p, mmPx) => medidasCO(p, mmPx), extras: extrasCO, classificacoes: CLASS_RM,
    semMarcador: SEM_REGUA('0,1', 'supondo a tróclea com cerca de 27 mm'),
    orientacao: [{ p: vec(20, CO.h - 20), texto: 'Perfil do cotovelo' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : { x: 460, y: 340, w: 460, h: 420 }),
    curto: curtoPadrao,
    comparar: { href: '#/cotovelo?caso=monteggia', rot: 'Monteggia: a radiocapitelar fora (criança)' },
  },
  'cotovelo:monteggia': {
    rota: 'cotovelo', largura: MO.w, altura: MO.h, inicial: MO_INICIAL, versao: 'r20',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 3.0', creditoLongo: `${CRED_MO}; em tons de cinza e com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/monteggia-ap-perfil.jpg'), x: 0, w: MO.w, h: MO.h }],
    etapas: [
      calibrar(),
      { titulo: 'Rádio (perfil)', acao: 'No perfil verdadeiro, siga o centro do colo do rádio em dois níveis.', marcos: ['rA', 'rB'], vista: 'perfil' },
      { titulo: 'Capítulo (perfil)', acao: 'Três pontos na borda do núcleo do capítulo.', marcos: ['cap1', 'cap2', 'cap3'], vista: 'perfil' },
      { titulo: 'Ulna (perfil)', acao: 'Dois pontos no meio de cada fragmento da ulna.', marcos: ['ulPA', 'ulPB', 'ulDA', 'ulDB'], vista: 'perfil' },
      { titulo: 'Rádio e capítulo (AP)', acao: 'No AP: dois pontos no eixo do rádio e três na borda do capítulo.', marcos: ['rapA', 'rapB', 'capA1', 'capA2', 'capA3'], vista: 'AP' },
      CONFERIR,
    ],
    rotulos: { rA: 'colo, distal', rB: 'colo, proximal', cap1: 'capítulo 1', cap2: 'capítulo 2', cap3: 'capítulo 3', ulPA: 'ulna proximal, acima', ulPB: 'ulna proximal, no traço',
      ulDA: 'ulna distal, no traço', ulDB: 'ulna distal, abaixo', rapA: 'rádio no AP, diáfise', rapB: 'rádio no AP, colo', capA1: 'capítulo no AP 1', capA2: 'capítulo no AP 2', capA3: 'capítulo no AP 3' },
    linhas: [['calA', 'calB', COR.calib], ['ulPA', 'ulPB', COR.marco], ['ulDA', 'ulDB', COR.marco]],
    medidas: (p, mmPx) => medidasMO(p, mmPx), extras: extrasCR, classificacoes: CLASS_BADO,
    semMarcador: SEM_REGUA('0,2', 'supondo a cabeça do rádio com cerca de 15 mm'),
    orientacao: [{ p: vec(20, MO.h - 20), texto: 'AP e perfil · cotovelo de criança' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.vista === 'AP' ? { x: 120, y: 360, w: 520, h: 640 } : e.titulo === 'Ulna (perfil)' ? { x: 1000, y: 450, w: 450, h: 850 } : { x: 960, y: 330, w: 460, h: 460 }),
    curto: (t) => t.replace(' (perfil)', '').replace('Rádio e capítulo (AP)', 'AP'),
    comparar: { href: '#/cotovelo', rot: 'Voltar à cabeça do rádio' },
  },
  'pe-trauma': {
    rota: 'pe-trauma', largura: LI.w, altura: LI.h, inicial: LI_INICIAL, versao: 'r20',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_LI}; recortada (só o AP), ampliada 1,4× e com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/lisfranc-ap.jpg'), x: 0, w: LI.w, h: LI.h }],
    etapas: [
      calibrar(),
      { titulo: '2º metatarso', acao: 'Dois pontos no meio da diáfise do 2º metatarso.', marcos: ['m2A', 'm2B'] },
      { titulo: 'Bases', acao: 'A borda lateral da base do 1º e a borda medial da base do 2º.', marcos: ['m1Lat', 'm2Med'] },
      { titulo: 'Cuneiforme intermédio', acao: 'Na articulação com o 2º metatarso, marque o canto medial do cuneiforme intermédio.', marcos: ['cunMed'] },
      CONFERIR,
    ],
    rotulos: { m2A: '2º metatarso, base', m2B: '2º metatarso, colo', m1Lat: '1º metatarso, borda lateral da base', m2Med: '2º metatarso, borda medial da base', cunMed: 'cuneiforme intermédio, borda medial' },
    linhas: [['calA', 'calB', COR.calib], ['m1Lat', 'm2Med', COR.traco]],
    controlesMarcar: () => <LiteraturaPeTrauma caso="lisfranc" />,
    medidas: (p, mmPx, medido) => conferirEscala(medidasLI(p, mmPx), medido), extras: extrasLI,
    semMarcador: SEM_REGUA('0,12', 'supondo a diáfise do 1º metatarso com cerca de 14 mm'),
    orientacao: [{ p: vec(20, LI.h - 20), texto: 'AP · pé esquerdo · hálux à direita' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : { x: 0, y: 160, w: 686, h: 1120 }),
    curto: (t) => t.replace('Cuneiforme intermédio', 'Cuneiforme').replace('2º metatarso', '2º MT'),
    comparar: { href: '#/pe-trauma?caso=quinto', rot: 'Base do 5º metatarso (oblíqua real)' },
  },
  'pe-trauma:quinto': {
    rota: 'pe-trauma', largura: Q5.w, altura: Q5.h, inicial: Q5_INICIAL, versao: 'r20',
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_Q5}; reduzida para 1600 px e com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/quinto-metatarso-base-obliqua.jpg'), x: 0, w: Q5.w, h: Q5.h }],
    etapas: [
      calibrar(),
      { titulo: '5º metatarso', acao: 'Dois pontos no meio da diáfise do 5º metatarso.', marcos: ['q5A', 'q5B'] },
      { titulo: 'Articulação 4–5', acao: 'Marque a extremidade distal da articulação entre as bases do 4º e do 5º metatarsos.', marcos: ['art45'] },
      { titulo: 'Traço', acao: 'O meio do traço da fratura.', marcos: ['traco'] },
      { titulo: 'Desvio', acao: 'A mesma borda dos dois lados do traço: na diáfise e no fragmento.', marcos: ['dDia', 'dFrag'] },
      CONFERIR,
    ],
    rotulos: { q5A: '5º metatarso, base', q5B: '5º metatarso, diáfise', art45: 'articulação 4–5', traco: 'meio do traço', dDia: 'borda na diáfise', dFrag: 'borda no fragmento' },
    linhas: [['calA', 'calB', COR.calib], ['dDia', 'dFrag', COR.traco]],
    controlesMarcar: () => <LiteraturaPeTrauma caso="quinto" />,
    medidas: (p, mmPx, medido) => conferirEscala(medidasQ5(p, mmPx), medido), extras: extrasQ5, classificacoes: CLASS_Q5,
    semMarcador: SEM_REGUA('0,08', 'supondo a diáfise do 5º com cerca de 10 mm'),
    orientacao: [{ p: vec(20, Q5.h - 20), texto: 'Oblíqua do pé · base do 5º' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : { x: 190, y: 90, w: 1055, h: 1200 }),
    curto: (t) => t.replace('5º metatarso', '5º MT').replace('Articulação 4–5', '4–5'),
    comparar: { href: '#/pe-trauma', rot: 'Voltar ao Lisfranc' },
  },
  'pe-trauma:talus': {
    rota: 'pe-trauma', largura: 1000, altura: 1000, inicial: TA_INICIAL, credito: '', imagens: [],
    semImagem: { titulo: 'Abra o perfil ou a Canale do tálus', texto: 'O colo do tálus se mede no perfil e na incidência de Canale. Não há radiografia aberta boa no app: abra a sua.', frase: 'Abra o perfil do tornozelo ou a Canale.' },
    etapas: [
      calibrar(),
      { titulo: 'Corpo', acao: 'Dois pontos no eixo do corpo do tálus.', marcos: ['corA', 'corB'] },
      { titulo: 'Colo e cabeça', acao: 'Dois pontos no eixo do colo e da cabeça.', marcos: ['colA', 'colB'] },
      { titulo: 'Traço', acao: 'A mesma cortical dos dois lados do traço.', marcos: ['tracoCorpo', 'tracoColo'] },
      CONFERIR,
    ],
    rotulos: { corA: 'corpo, posterior', corB: 'corpo, anterior', colA: 'colo', colB: 'cabeça', tracoCorpo: 'cortical no corpo', tracoColo: 'cortical no colo' },
    linhas: [['calA', 'calB', COR.calib], ['corA', 'corB', COR.marco], ['colA', 'colB', COR.eixo], ['tracoCorpo', 'tracoColo', COR.traco]],
    controlesMarcar: () => <LiteraturaPeTrauma caso="talus" />,
    medidas: (p, mmPx, medido) => conferirEscala(medidasTA(p, mmPx), medido), classificacoes: CLASS_HAWKINS,
    semMarcador: 'Calibre pela esfera ou pela régua da sua radiografia: sem isso os milímetros são de exemplo.',
    foco: () => undefined, curto: (t) => t.replace('Colo e cabeça', 'Colo'),
    comparar: { href: '#/pe-trauma', rot: 'Voltar ao Lisfranc' },
  },
  'pe-trauma:pilao': {
    rota: 'pe-trauma', largura: 1000, altura: 1200, inicial: PI_INICIAL, credito: '', imagens: [],
    semImagem: { titulo: 'Abra o AP do tornozelo', texto: 'Degrau, LDTA e a fíbula como régua se medem no AP do tornozelo (com a tíbia distal inteira). Não há radiografia aberta boa no app: abra a sua.', frase: 'Abra o AP do tornozelo.' },
    etapas: [
      calibrar(),
      { titulo: 'Eixo da tíbia', acao: 'Dois pontos no meio da diáfise da tíbia, longe do traço.', marcos: ['tA', 'tB'] },
      { titulo: 'Plafond', acao: 'As bordas medial e lateral do plafond.', marcos: ['pM', 'pL'] },
      { titulo: 'Degrau', acao: 'Dois pontos na superfície articular íntegra e um no fragmento desviado.', marcos: ['intA', 'intB', 'frag'] },
      { titulo: 'Fíbula', acao: 'A ponta do maléolo lateral.', marcos: ['fib'] },
      CONFERIR,
    ],
    rotulos: { tA: 'tíbia, proximal', tB: 'tíbia, distal', pM: 'plafond, medial', pL: 'plafond, lateral', intA: 'superfície íntegra 1', intB: 'superfície íntegra 2', frag: 'fragmento', fib: 'ponta da fíbula' },
    linhas: [['calA', 'calB', COR.calib], ['tA', 'tB', COR.marco], ['pM', 'pL', COR.eixo], ['intA', 'intB', COR.articular]],
    controlesMarcar: () => <LiteraturaPeTrauma caso="pilao" />,
    medidas: (p, mmPx, medido) => conferirEscala(medidasPI(p, mmPx), medido), classificacoes: CLASS_RA,
    semMarcador: 'Calibre pela esfera ou pela régua da sua radiografia: sem isso os milímetros são de exemplo.',
    foco: () => undefined, curto: (t) => t.replace('Eixo da tíbia', 'Tíbia'),
    comparar: { href: '#/pe-trauma', rot: 'Voltar ao Lisfranc' },
  },
}

export const TITULO_R20: Record<string, string> = {
  acromioclavicular: 'Acromioclavicular · AP dos dois ombros',
  cotovelo: 'Cotovelo · cabeça do rádio (AP e perfil)', 'cotovelo:coronoide': 'Cotovelo · coronoide (perfil)', 'cotovelo:monteggia': 'Cotovelo · Monteggia (AP e perfil)',
  'pe-trauma': 'Pé · Lisfranc (AP)', 'pe-trauma:quinto': 'Pé · base do 5º metatarso (oblíqua)', 'pe-trauma:talus': 'Pé · colo do tálus', 'pe-trauma:pilao': 'Tornozelo · pilão tibial (AP)',
}
