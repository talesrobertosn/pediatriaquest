/**
 * Rodada 18: pé com carga (hálux valgo e bunionete no AP; pé plano e pé cavo no perfil), na mesma tela das fraturas
 * da v2 (Fratura.tsx). Só interface e desenho: toda medida vem do núcleo (nucleo/pe), sem recalcular nada aqui.
 * Referências só com a fonte do núcleo e o selo "conferir". Gradações (Coughlin e Mann, Hardy e Clapham, padrão do
 * perfil) só como ajuda: a pessoa escolhe; o app não classifica nem sugere cirurgia.
 *
 * Radiografias reais do Wikimedia Commons (registro em docs/planejador/ORIGEM-IMAGENS.md), sem régua nem esfera: a
 * escala é de exemplo até a pessoa calibrar (os ângulos não dependem dela). Os pontos de partida foram postos olhando
 * cada imagem ampliada; eixos pelo meio da diáfise, em dois pontos, como a literatura descreve.
 */
import { esc, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import {
  REFERENCIAS_PE, GRAUS_HALUX_VALGO, SESAMOIDES_HARDY_CLAPHAM, alturaAcimaDoSolo, anguloComSinal, anguloCostaBartani, anguloEntreEixos, anguloHaluxValgo,
  anguloHibbs, anguloInterfalangico, anguloIntermetatarsal, anguloMeary, coberturaTalonavicular, comprimentoRelativoM1M2, declinacaoTalus,
  desvioLateralQuinto, dmaa, eixoCurtoDemais, pitchCalcaneo, talocalcaneoPerfil, type FaixaFonte,
} from '../../nucleo/pe'
import { LiteraturaHalux } from './LiteraturaHalux'
import { ativo } from '../../ativos'
import type { Medida } from '../Tela'
import { Traco } from '../VisorSvg'
import { aj } from '../ajuda'
import { COR, f1 } from '../joelho/comum'
import type { Config, Etapa } from './Fratura'

const g = (v: number) => (Number.isFinite(v) ? f1(v) : '—')
const abs = (v: number) => (Number.isFinite(v) ? f1(Math.abs(v)) : '—')
const R = REFERENCIAS_PE
const ajP = (id: string) => aj('pe', id)
const CONFERIR: Etapa = { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] }
const CALIBRAR: Etapa = { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido (opcional: os ângulos não precisam).', marcos: ['calA', 'calB'] }
const SEM_REGUA = (mmPx: string, base: string) => `Sem régua nem esfera: a escala é de exemplo (≈${mmPx} mm/px, ${base}). Os ângulos valem; os milímetros são aproximados.`
/** prolonga a reta a→b além das duas pontas (só desenho) */
const longa = (a: Vec, b: Vec, f = 0.6): [Vec, Vec] => [vec(a.x - (b.x - a.x) * f, a.y - (b.y - a.y) * f), vec(b.x + (b.x - a.x) * f, b.y + (b.y - a.y) * f)]
/** texto curto da faixa citada ("abaixo de 15°", "20 a 30°") */
function faixaTxt(f: FaixaFonte, un = '°') {
  if (f.min !== null && f.max !== null) return `${f1(f.min).replace(/,0$/, '')} a ${f1(f.max).replace(/,0$/, '')}${un}`
  if (f.max !== null) return `abaixo de ${f1(f.max).replace(/,0$/, '')}${un}`
  if (f.min !== null) return `acima de ${f1(f.min).replace(/,0$/, '')}${un}`
  return ''
}
const fora = (v: number, f: FaixaFonte) => Number.isFinite(v) && ((f.max !== null && v > f.max) || (f.min !== null && v < f.min))
/** No antepé, compare com a mesma casa decimal que chega ao laudo. */
function foraAP(v: number, f: FaixaFonte, exclusivo = false) {
  const valor = Number(v.toFixed(1))
  return fora(valor, f) || (exclusivo && valor === f.max)
}

/* ======================================================================================================
   AP COM CARGA: HÁLUX VALGO E BUNIONETE
   Caso real: pé direito (marcador "R"), hálux valgo com o 2º dedo cavalgando (Hellerhoff). Hálux à esquerda.
   ====================================================================================================== */

const AP = { w: 1040, h: 1470 }
const AP_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1420), calB: vec(196, 1420), // 136 px ≈ 25 mm (cabeça do 1º com cerca de 22 mm): só a escala de exemplo
  // falange distal do hálux (conferida com zoom em 15/12/2026): desviada para lateral e coberta em parte pelo 2º dedo
  // (digitus superductus). Base no centro da superfície articular proximal; ponta no centro do tufo; eixo dentro do osso.
  m1A: vec(298, 895), m1B: vec(236, 720), f1A: vec(196, 440), f1B: vec(233, 245), m2A: vec(486, 940), m2B: vec(468, 680),
  artM: vec(116, 524), artL: vec(236, 500), f2A: vec(244, 210), f2B: vec(303, 95), ponta1: vec(172, 490), ponta2: vec(472, 458),
  m4A: vec(690, 1000), m4B: vec(710, 800), m5A: vec(778, 1060), m5B: vec(808, 960), c5A: vec(826, 898), c5B: vec(848, 832),
}
const eixo = (p: Record<string, Vec>, a: string, b: string) => ({ prox: p[a], dist: p[b] })
/** do 1º para o 2º metatarso (perto das cabeças): o lado lateral, qualquer que seja o pé ou o espelhamento */
const lateralAP = (p: Record<string, Vec>) => sub(p.m2B, p.m1B)

function medidasAP(p: Record<string, Vec>, mmPx: number): Medida[] {
  const lat = lateralAP(p)
  const m1 = eixo(p, 'm1A', 'm1B'), m2 = eixo(p, 'm2A', 'm2B'), f1x = eixo(p, 'f1A', 'f1B')
  const hva = anguloHaluxValgo(m1, f1x, lat)
  const ima = anguloIntermetatarsal(m1, m2, lat)
  const d = dmaa(m1, p.artM, p.artL, lat)
  const f2x = eixo(p, 'f2A', 'f2B')
  const hvia = anguloInterfalangico(f1x, f2x, lat)
  const curtaDistal = eixoCurtoDemais(f2x, f1x, 0.25)
  const comp = comprimentoRelativoM1M2(m1, m2, p.ponta1, p.ponta2, mmPx)
  const lat45 = sub(p.m5B, p.m4B)
  const im45 = anguloIntermetatarsal(eixo(p, 'm4A', 'm4B'), eixo(p, 'm5A', 'm5B'), lat45)
  const lda = desvioLateralQuinto(eixo(p, 'm5A', 'm5B'), eixo(p, 'c5A', 'c5B'), lat45)
  const [fH, fI, fD, fV, f45] = [R.hvaGraus.faixas[0], R.imaGraus.faixas[0], R.dmaaGraus.faixas[0], R.hviaGraus.faixas[0], R.im45Graus.faixas[0]]
  const sinal = (v: number, mais: string, menos: string) => (!Number.isFinite(v) ? '' : v >= 0 ? mais : menos)
  return [
    { rot: 'Hálux valgo (HVA)', val: g(hva), un: '°', destaque: true, ajuda: ajP('hva'), atencao: foraAP(hva, fH, true),
      nota: `ref.: ${faixaTxt(fH)} · variação entre observadores de cerca de 6°`, mais: `${sinal(hva, 'falange para lateral (valgo)', 'falange para medial (varo)')} · ${fH.fonte} · conferir` },
    { rot: 'Intermetatarsal 1–2 (IMA)', val: g(ima), un: '°', ajuda: ajP('ima'), atencao: foraAP(ima, fI, true),
      nota: `ref.: ${faixaTxt(fI)} · variação entre observadores de cerca de 4°`, mais: `${sinal(ima, 'divergentes', 'convergentes')} · ${fI.fonte} · conferir` },
    { rot: 'DMAA', val: g(d), un: '°', ajuda: ajP('dmaa'), atencao: foraAP(d, fD),
      nota: `ref.: ${faixaTxt(fD).replace('abaixo de', 'até')} · baixa concordância, conferir`, mais: `${sinal(d, 'superfície articular voltada para lateral', 'superfície articular voltada para medial')} · ${fD.fonte} · conferir` },
    { rot: 'Interfalângico (HVIA)', val: g(hvia), un: '°', ajuda: ajP('hvia'), atencao: foraAP(hvia, fV),
      nota: curtaDistal ? 'pontos da falange distal muito próximos: valor instável' : `ref.: ${faixaTxt(fV).replace('abaixo de', 'até')}`, mais: `${fV.fonte} · conferir` },
    { rot: '1º × 2º metatarso', val: g(comp.projecao.mm), un: 'mm', ajuda: ajP('comprimento-m1-m2'),
      nota: Number.isFinite(comp.projecao.mm) ? (comp.projecao.mm >= 0 ? '1º mais longo' : '1º mais curto') : 'eixos degenerados',
      mais: `projeção no eixo do 2º · Hardy e Clapham (arcos): ${g(comp.hardyClapham.mm)} mm · ${R.comprimentoM1M2Mm.faixas[0].fonte} · conferir` },
    { rot: 'Intermetatarsal 4–5', val: g(im45), un: '°', ajuda: ajP('im45'), atencao: foraAP(im45, f45),
      nota: `${faixaTxt(f45).replace('abaixo de', 'até')} · regra do modelo, sem fonte · conferir`, mais: `${f45.fonte} · conferir` },
    { rot: 'Desvio lateral do 5º', val: g(lda), un: '°', ajuda: ajP('desvio-lateral-5'),
      nota: 'cabeça × diáfise', mais: `${R.desvioLateral5Graus.faixas[0].fonte} · conferir` },
  ]
}

function extrasAP(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const ver = (t: string) => passo === 'marcar' && etapa === t
  // eixo do 1º prolongado pela cabeça e pelos sesamoides (leitura de Hardy e Clapham) e o do 2º
  const [a1, b1] = longa(p.m1A, p.m1B, 1.4)
  const [a2, b2] = longa(p.m2A, p.m2B, 0.8)
  const u2 = unit(sub(p.m2B, p.m2A)), n2 = vec(-u2.y, u2.x)
  const perp = (q: Vec) => [soma(q, esc(n2, -260)), soma(q, esc(n2, 260))] as const
  return <>
    {(ver('1º metatarso') || ver('Falange proximal') || ver('2º metatarso') || ver('Cabeça do 1º') || passo === 'conferir') && <Traco a={a1} b={b1} k={k} cor={COR.eixo} larg={1} tracejado />}
    {(ver('2º metatarso') || passo === 'conferir') && <Traco a={a2} b={b2} k={k} cor={COR.eixo} larg={1} tracejado />}
    {ver('Comprimento') && <>{[p.ponta1, p.ponta2].map((q, i) => { const [x, y] = perp(q); return <Traco key={i} a={x} b={y} k={k} cor="#fff" larg={1} tracejado /> })}</>}
    {ver('Cabeça do 1º') && Number.isFinite(p.artM.x) && (() => { const u = unit(sub(p.m1B, p.m1A)), c = vec((p.artM.x + p.artL.x) / 2, (p.artM.y + p.artL.y) / 2), n = vec(-u.y, u.x)
      return <Traco a={soma(c, esc(n, -90))} b={soma(c, esc(n, 90))} k={k} cor="#fff" larg={1} tracejado /> })()}
  </>
}

const ETAPAS_AP: Etapa[] = [CALIBRAR,
  { titulo: '1º metatarso', acao: 'Dois pontos no meio da diáfise do 1º metatarso: perto da base e perto do colo.', marcos: ['m1A', 'm1B'] },
  { titulo: 'Falange proximal', acao: 'Dois pontos no meio da falange proximal do hálux: o centro da base e o centro da cabeça.', marcos: ['f1A', 'f1B'] },
  { titulo: '2º metatarso', acao: 'Marque o meio da diáfise do 2º metatarso perto da base e depois perto do colo.', marcos: ['m2A', 'm2B'] },
  { titulo: 'Cabeça do 1º', acao: 'Na cabeça do 1º metatarso, marque os limites medial e lateral da superfície articular. Exclua a eminência medial.', marcos: ['artM', 'artL'] },
  { titulo: 'Falange distal', acao: 'Dois pontos no meio da falange distal do hálux: o centro da superfície articular da base e o centro do tufo da ponta. No hálux valgo a falange distal pode estar sob o 2º dedo: siga a cortical.', marcos: ['f2A', 'f2B'] },
  { titulo: 'Comprimento', acao: 'A ponta distal da cabeça do 1º e a do 2º metatarso.', marcos: ['ponta1', 'ponta2'] },
  { titulo: '4º e 5º', acao: 'Dois pontos no meio da diáfise do 4º e dois no do 5º metatarso.', marcos: ['m4A', 'm4B', 'm5A', 'm5B'] },
  { titulo: 'Cabeça do 5º', acao: 'O meio do colo e o centro da cabeça do 5º metatarso.', marcos: ['c5A', 'c5B'] },
  CONFERIR]
const ROT_AP: Record<string, string> = {
  m1A: '1º metatarso, perto da base', m1B: '1º metatarso, perto do colo', f1A: 'falange proximal, base', f1B: 'falange proximal, cabeça', m2A: '2º metatarso, proximal', m2B: '2º metatarso, distal',
  artM: 'superfície articular do 1º, borda medial', artL: 'superfície articular do 1º, borda lateral', f2A: 'falange distal, base (superfície articular)', f2B: 'falange distal, ponta (tufo)', ponta1: 'ponta da cabeça do 1º', ponta2: 'ponta da cabeça do 2º',
  m4A: '4º metatarso, proximal', m4B: '4º metatarso, distal', m5A: '5º metatarso, proximal', m5B: '5º metatarso, distal', c5A: 'colo do 5º', c5B: 'centro da cabeça do 5º',
}
const CLASS_AP = [
  { nome: 'Gravidade (Coughlin)', ajuda: ajP('gravidade-hv'), pergunta: 'Pelo HVA e pelo IMA medidos. Normal: HVA abaixo de 15° e IMA abaixo de 9°.',
    opcoes: GRAUS_HALUX_VALGO.map((x) => ({ v: x.grau, criterio: `HVA ${x.hva}; IMA ${x.ima}` })) },
  { nome: 'Sesamoides (Hardy e Clapham)', ajuda: ajP('sesamoides'), pergunta: 'Olhe o sesamoide medial contra a linha tracejada do eixo do 1º metatarso.',
    opcoes: SESAMOIDES_HARDY_CLAPHAM.map((x) => ({ v: x.pos, criterio: x.criterio })) },
]

/* ======================================================================================================
   AP DO PÉ INTEIRO: RETROPÉ E MEDIOPÉ (Kite, talo–1º metatarso, cobertura talonavicular)
   Sem radiografia aberta boa (no AP do adulto o tornozelo cobre o retropé): abre vazio pedindo a da pessoa.
   ====================================================================================================== */

const RP_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1240), calB: vec(220, 1240), talA: vec(470, 1000), talB: vec(440, 720), clA: vec(560, 1080), clB: vec(640, 760),
  m1A: vec(390, 600), m1B: vec(330, 300), tnM: vec(380, 700), tnL: vec(520, 700), nvM: vec(400, 680), nvL: vec(540, 690),
}
function medidasRP(p: Record<string, Vec>): Medida[] {
  const tal = eixo(p, 'talA', 'talB'), cal = eixo(p, 'clA', 'clB')
  const lat = sub(p.clB, p.talB)
  const kite = anguloEntreEixos(tal, cal)
  // Greenspan, figura 32.54. O núcleo é positivo para lateral e o laudo, para medial.
  const tm1 = -anguloComSinal(tal, eixo(p, 'm1A', 'm1B'), lat)
  const cob = coberturaTalonavicular(p.tnM, p.tnL, p.nvM, p.nvL)
  const fK = R.talocalcaneoApGraus.faixas[0]
  return [
    { rot: 'Talocalcâneo (Kite)', val: g(kite), valorExato: kite, un: '°', destaque: true, ajuda: ajP('kite-ap'), atencao: fora(kite, fK),
      nota: 'Confira a idade e a borda lateral do calcâneo.', mais: 'Concordância menor na AP juvenil. Hamel et al., 2020, p. 6, tabela 3. Conferir.' },
    { rot: 'Talo–1º metatarso (AP)', val: g(tm1), valorExato: tm1, un: '°', ajuda: ajP('talo-m1-ap'),
      nota: !Number.isFinite(tm1) ? '—' : Math.abs(tm1) < 0.05 ? 'eixos alinhados' : tm1 < 0 ? 'abdução (lateral)' : 'adução (medial)',
      mais: 'Adução positiva e abdução negativa. Confira o lado do hálux.' },
    { rot: 'Cobertura talonavicular', val: g(cob.angulo), un: '°', ajuda: ajP('cobertura-tn'), nota: 'ângulo entre as faces articulares' },
    { rot: 'Descoberta medial do tálus', val: g(cob.descobertoPct), un: '%', faixa: 'descoberta-tn',
      nota: 'projeção da margem medial do navicular', mais: 'Conferir na AP com carga. A cobertura angular é outra medida.' },
  ]
}

/* ======================================================================================================
   PERFIL COM CARGA: PÉ PLANO, NORMAL E CAVO
   Três casos reais no mesmo fluxo: o pé do hálux valgo (mesmo paciente do AP), um pé plano e um pé cavo.
   ====================================================================================================== */

const ETAPAS_PERFIL: Etapa[] = [CALIBRAR,
  { titulo: 'Solo', acao: 'Use perfil com carga do pé inteiro. Marque a tuberosidade e o sesamoide medial na face plantar. A linha estima o apoio.', marcos: ['soloA', 'soloB'] },
  { titulo: 'Calcâneo', acao: 'O ponto mais baixo da parte anterior do calcâneo, junto ao cuboide.', marcos: ['calcAnt'] },
  { titulo: 'Tálus', acao: 'Una o centro do corpo ao centro da cabeça do tálus. Repita o mesmo eixo ao comparar.', marcos: ['talA', 'talB'] },
  { titulo: '1º metatarso', acao: 'Dois pontos no meio da diáfise do 1º metatarso: base e colo.', marcos: ['m1A', 'm1B'] },
  { titulo: 'Arco medial', acao: 'Marque a face plantar da cabeça do tálus, depois o navicular e o cuboide, nos pontos mais baixos.', marcos: ['tn', 'nav', 'cub'] },
  CONFERIR]
const ROT_PERFIL: Record<string, string> = {
  soloA: 'tuberosidade, ponto mais baixo', soloB: 'sesamoide medial, ponto mais baixo', calcAnt: 'calcâneo anterior, ponto mais baixo', talA: 'tálus, meio do corpo', talB: 'tálus, centro da cabeça',
  m1A: '1º metatarso, base', m1B: '1º metatarso, colo', tn: 'cabeça do tálus, ponto mais plantar', nav: 'navicular, ponto mais baixo', cub: 'cuboide, ponto mais baixo',
}

function medidasPerfil(p: Record<string, Vec>, mmPx: number): Medida[] {
  const tal = eixo(p, 'talA', 'talB'), m1 = eixo(p, 'm1A', 'm1B')
  // plantar: do tálus para a linha do solo (perpendicular a ela, do lado do solo)
  const u = sub(p.soloB, p.soloA), n = vec(-u.y, u.x)
  const lado = Math.sign(n.x * (p.soloA.x - p.talA.x) + n.y * (p.soloA.y - p.talA.y))
  const plantar = esc(n, lado)
  const meary = anguloMeary(tal, m1, plantar)
  const pitch = pitchCalcaneo(p.soloA, p.calcAnt, p.soloA, p.soloB)
  const cb = anguloCostaBartani(p.tn, p.soloA, p.soloB)
  const hibbs = anguloHibbs(p.soloA, p.calcAnt, m1)
  const tc = talocalcaneoPerfil(tal, p.soloA, p.calcAnt)
  const dec = declinacaoTalus(tal, p.soloA, p.soloB)
  const escala = Number.isFinite(mmPx) && mmPx > 0 ? mmPx : NaN
  const hNav = alturaAcimaDoSolo(p.nav, p.soloA, p.soloB, p.talA, escala)
  const hCub = alturaAcimaDoSolo(p.cub, p.soloA, p.soloB, p.talA, escala)
  const [fM, fT] = [R.mearyGraus.faixas[0], R.talocalcaneoPerfilGraus.faixas[0]]
  const altura = (v: number) => !Number.isFinite(escala) ? 'calibre a imagem' : !Number.isFinite(v) ? 'confira a linha de apoio' : v < 0 ? 'abaixo do apoio estimado' : v > 0 ? 'acima do apoio estimado' : 'na linha de apoio estimada'
  return [
    { rot: 'Meary', val: abs(meary), valorExato: meary, un: '°', destaque: true, ajuda: ajP('meary'), atencao: fora(meary, fM),
      nota: !Number.isFinite(meary) ? '—' : Math.abs(meary) < 0.05 ? 'eixos alinhados' : meary > 0 ? 'ápice dorsal' : 'ápice plantar',
      mais: 'Confira a carga. Trocar o método do eixo pode mudar o ângulo em até 10° (Stein et al., 2025, p. 7).' },
    { rot: 'Pitch do calcâneo (apoio ósseo)', val: g(pitch), un: '°', ajuda: ajP('pitch'), faixa: 'pitch-osseo',
      nota: 'apoio estimado entre calcâneo e sesamoide', mais: 'Confira o solo real antes de comparar. Bayer et al., 2026, figura 2A.' },
    { rot: 'Costa-Bartani', val: g(cb), un: '°', ajuda: ajP('costa-bartani'), nota: 'vértice na face plantar da cabeça do tálus' },
    { rot: 'Hibbs', val: g(hibbs), valorExato: hibbs, un: '°', ajuda: ajP('hibbs'), nota: 'ângulo suplementar ao do livro' },
    { rot: 'Talocalcâneo (perfil)', val: g(tc), valorExato: tc, un: '°', ajuda: ajP('talocalcaneo-perfil'), atencao: fora(tc, fT), nota: 'Confira a idade e a tangente plantar.' },
    { rot: 'Declinação do tálus', val: g(dec), un: '°', ajuda: ajP('declinacao-talus'), nota: 'tálus × apoio estimado' },
    { rot: 'Altura do navicular', val: g(hNav.mm), un: 'mm', ajuda: ajP('altura-navicular'), nota: altura(hNav.mm) },
    { rot: 'Altura do cuboide', val: g(hCub.mm), un: 'mm', ajuda: ajP('altura-cuboide'), nota: altura(hCub.mm) },
  ]
}

function extrasPerfil(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const ver = (t: string) => passo !== 'marcar' || etapa === t
  const [s1, s2] = longa(p.soloA, p.soloB, 0.08)
  const [t1, t2] = longa(p.talA, p.talB, 1.6)
  const [m1, m2] = longa(p.m1A, p.m1B, 0.5)
  return <>
    {ver('Solo') && <Traco a={s1} b={s2} k={k} cor="#fff" larg={1} tracejado />}
    {(ver('Tálus') || ver('1º metatarso')) && <><Traco a={t1} b={t2} k={k} cor={COR.eixo} larg={1} tracejado /><Traco a={m1} b={m2} k={k} cor={COR.eixo} larg={1} tracejado /></>}
    {ver('Arco medial') && <><Traco a={p.tn} b={p.soloA} k={k} cor={COR.marco} larg={1} tracejado /><Traco a={p.tn} b={p.soloB} k={k} cor={COR.marco} larg={1} tracejado /></>}
  </>
}

const CLASS_PERFIL = [
  { nome: 'Padrão no perfil', ajuda: ajP('meary'), pergunta: 'Confira a carga, a idade e o conjunto das medidas. O apoio ósseo é estimado.', opcoes: [
    { v: 'Plano', criterio: 'Meary com ápice plantar, pitch baixo, Costa-Bartani alto, navicular perto do solo' },
    { v: 'Neutro', criterio: 'eixos do tálus e do 1º metatarso alinhados e arco preservado no perfil' },
    { v: 'Cavo', criterio: 'Meary com ápice dorsal, pitch alto, Costa-Bartani baixo' }] },
]

type Perfil = { img: string; w: number; h: number; inicial: Record<string, Vec>; credito: string; creditoLongo: string; ori: string; mmPx: string; outro: { href: string; rot: string } }
function cfgPerfil(c: Perfil): Config {
  return {
    rota: 'pe', largura: c.w, altura: c.h, inicial: c.inicial, credito: c.credito, creditoLongo: c.creditoLongo, versao: 'r18',
    imagens: [{ url: ativo(`casos/${c.img}`), x: 0, w: c.w, h: c.h }],
    etapas: ETAPAS_PERFIL, rotulos: ROT_PERFIL,
    linhas: [['calA', 'calB', COR.calib], ['soloA', 'soloB', '#ffffff'], ['soloA', 'calcAnt', COR.marco], ['talA', 'talB', COR.marco], ['m1A', 'm1B', COR.marco]],
    medidas: medidasPerfil, extras: extrasPerfil, classificacoes: CLASS_PERFIL,
    semMarcador: SEM_REGUA(c.mmPx, 'pé de cerca de 24 cm'),
    orientacao: [{ p: vec(20, c.h - 20), texto: c.ori }],
    foco: () => ({ x: 0, y: 0, w: c.w, h: c.h }), // O perfil inteiro mantém a linha de apoio visível ao ajustar o tálus.
    curto: (t) => t.replace('1º metatarso', '1º MT').replace('Arco medial', 'Arco'),
    comparar: c.outro,
  }
}

/* ======================================================================================================
   CONFIGURAÇÕES
   ====================================================================================================== */

const CRED_HV = 'Radiografia: Hellerhoff, "Hallux valgus und Digitus superductus 53W - CR - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0'

export const CFG_PE: Record<string, Config> = {
  pe: {
    rota: 'pe', largura: AP.w, altura: AP.h, inicial: AP_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', versao: 'r18-falange',
    creditoLongo: `${CRED_HV}; recortado (só o AP), ampliado 2× e com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/pe-halux-valgo-ap.jpg'), x: 0, w: AP.w, h: AP.h }],
    etapas: ETAPAS_AP, rotulos: ROT_AP, controlesMarcar: () => <LiteraturaHalux />,
    linhas: [['calA', 'calB', COR.calib], ['m1A', 'm1B', COR.marco], ['f1A', 'f1B', COR.marco], ['m2A', 'm2B', COR.marco], ['artM', 'artL', COR.traco], ['f2A', 'f2B', COR.marco],
      ['m4A', 'm4B', COR.marco], ['m5A', 'm5B', COR.marco], ['c5A', 'c5B', COR.traco]],
    medidas: (p, mmPx) => medidasAP(p, mmPx), extras: extrasAP, classificacoes: CLASS_AP,
    semMarcador: SEM_REGUA('0,18', 'supondo a cabeça do 1º metatarso com cerca de 22 mm'),
    orientacao: [{ p: vec(20, 1450), texto: 'AP · pé direito · hálux à esquerda' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined
      : e.titulo === '4º e 5º' || e.titulo === 'Cabeça do 5º' ? { x: 300, y: 340, w: 740, h: 930 }
      : { x: 0, y: 0, w: 800, h: 1150 }),
    curto: (t) => t.replace('1º metatarso', '1º MT').replace('2º metatarso', '2º MT').replace('Falange proximal', 'Falange').replace('Falange distal', 'Distal').replace('Cabeça do 1º', 'Articulação').replace('Cabeça do 5º', '5º cabeça'),
    comparar: { href: '#/pe?caso=perfil', rot: 'O mesmo pé em perfil (arco: Meary e pitch)' },
    // "Medir sozinho" pelo motor do hálux (eixos pelas corticais); HVA e IMA valem assim que os pontos deles são confirmados
    motorMedir: 'halux',
    paresMedir: [['m1A', 'm1B'], ['f1A', 'f1B'], ['m2A', 'm2B'], ['m4A', 'm4B'], ['m5A', 'm5B']],
    parciais: {
      hva: ['m1A', 'm1B', 'f1A', 'f1B', 'm2B'], ima: ['m1A', 'm1B', 'm2A', 'm2B'],
      dmaa: ['m1A', 'm1B', 'artM', 'artL', 'm2B'], hvia: ['f1A', 'f1B', 'f2A', 'f2B', 'm1B', 'm2B'],
      im45: ['m4A', 'm4B', 'm5A', 'm5B'], 'desvio-lateral-5': ['m4B', 'm5A', 'm5B', 'c5A', 'c5B'],
    },
  },
  'pe:retrope': {
    rota: 'pe', largura: 1000, altura: 1300, inicial: RP_INICIAL, credito: '', imagens: [],
    semImagem: { titulo: 'Abra o AP do pé inteiro', texto: 'Kite, talo–1º metatarso e cobertura talonavicular pedem o AP com carga com o tálus, o calcâneo e o navicular à vista. Abra o seu.', frase: 'Abra um AP com carga do pé inteiro.' },
    etapas: [CALIBRAR,
      { titulo: 'Tálus', acao: 'Dois pontos no eixo do tálus: meio do colo e centro da cabeça.', marcos: ['talA', 'talB'] },
      { titulo: 'Calcâneo', acao: 'Dois pontos ao longo do eixo do calcâneo (paralelo à borda lateral).', marcos: ['clA', 'clB'] },
      { titulo: '1º metatarso', acao: 'Dois pontos no meio da diáfise do 1º metatarso.', marcos: ['m1A', 'm1B'] },
      { titulo: 'Talonavicular', acao: 'Na AP com carga, marque a borda medial e depois a lateral da cabeça do tálus. Repita no navicular.', marcos: ['tnM', 'tnL', 'nvM', 'nvL'] }, CONFERIR],
    rotulos: { talA: 'tálus, colo', talB: 'tálus, cabeça', clA: 'calcâneo, posterior', clB: 'calcâneo, anterior', m1A: '1º metatarso, base', m1B: '1º metatarso, colo',
      tnM: 'cabeça do tálus, borda medial', tnL: 'cabeça do tálus, borda lateral', nvM: 'navicular, borda medial', nvL: 'navicular, borda lateral' },
    linhas: [['calA', 'calB', COR.calib], ['talA', 'talB', COR.marco], ['clA', 'clB', COR.marco], ['m1A', 'm1B', COR.marco], ['tnM', 'tnL', COR.traco], ['nvM', 'nvL', COR.eixo]],
    medidas: (p) => medidasRP(p),
    semMarcador: 'Sem régua: os ângulos valem sem calibrar.',
    foco: () => undefined, curto: (t) => t.replace('Talonavicular', 'TN').replace('1º metatarso', '1º MT'),
    comparar: { href: '#/pe', rot: 'Voltar ao AP do hálux valgo' },
  },
  'pe:perfil': cfgPerfil({
    img: 'pe-perfil-carga.jpg', w: 1553, h: 574, mmPx: '0,16', ori: 'Perfil · pé direito · dedos à esquerda',
    inicial: { calA: vec(60, 556), calB: vec(211, 556), soloA: vec(1379, 480), soloB: vec(367, 521), calcAnt: vec(1078, 400), talA: vec(1162, 171), talB: vec(1012, 236),
      m1A: vec(790, 392), m1B: vec(430, 452), tn: vec(990, 325), nav: vec(955, 338), cub: vec(1000, 442) },
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_HV}; recortado (só o perfil), ampliado 1,4× e com desenho por cima, sob a mesma licença`,
    outro: { href: '#/pe?caso=plano', rot: 'Comparar com um pé plano real' },
  }),
  'pe:plano': cfgPerfil({
    img: 'pe-plano-perfil.jpg', w: 1600, h: 412, mmPx: '0,16', ori: 'Perfil com carga · pé plano · dedos à esquerda',
    inicial: { calA: vec(60, 398), calB: vec(215, 398), soloA: vec(1475, 347), soloB: vec(459, 333), calcAnt: vec(1114, 302), talA: vec(1176, 86), talB: vec(1051, 180),
      m1A: vec(729, 251), m1B: vec(439, 276), tn: vec(1020, 249), nav: vec(1004, 259), cub: vec(1059, 298) },
    credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0',
    creditoLongo: 'Radiografia: Hellerhoff, "Pes planus 28W - CR seitlich - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; reduzida e com desenho por cima, sob a mesma licença',
    outro: { href: '#/pe?caso=cavo', rot: 'Comparar com um pé cavo real' },
  }),
  'pe:cavo': cfgPerfil({
    img: 'pe-cavo-perfil.jpg', w: 1600, h: 814, mmPx: '0,16', ori: 'Perfil · pé cavo · dedos à esquerda',
    inicial: { calA: vec(60, 790), calB: vec(217, 790), soloA: vec(1356, 661), soloB: vec(433, 665), calcAnt: vec(1062, 545), talA: vec(1227, 258), talB: vec(1030, 298),
      m1A: vec(721, 429), m1B: vec(464, 524), tn: vec(1009, 386), nav: vec(965, 400), cub: vec(1005, 548) },
    credito: 'RX: Mikael Häggström, Wikimedia Commons, CC0',
    creditoLongo: 'Radiografia: Mikael Häggström, "Pes cavus and os peroneum on lateral foot X-ray", Wikimedia Commons (commons.wikimedia.org), CC0 (domínio público); texto do rodapé borrado, reduzida e com desenho por cima',
    outro: { href: '#/pe?caso=plano', rot: 'Comparar com um pé plano real' },
  }),
}

export const TITULO_PE: Record<string, string> = {
  pe: 'Pé · hálux valgo (AP)', 'pe:retrope': 'Pé · AP do retropé (Kite e talonavicular)', 'pe:perfil': 'Pé · perfil com carga',
  'pe:plano': 'Pé plano · perfil com carga', 'pe:cavo': 'Pé cavo · perfil',
}
