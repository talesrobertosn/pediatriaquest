/**
 * Rodada 13: escafoide e metacarpos (colo do 5º, o "boxer") na mesma tela das fraturas da v2 (Fratura.tsx).
 * Só interface e desenho: as medidas vêm do núcleo do PC (nucleo/escafoide, maoFraturas e as reaproveitadas do
 * rádio distal e da supracondiliana), sem recalcular nada aqui. Valores de referência só com a fonte do núcleo e o
 * selo "conferir". Classificações como ajuda (critérios); quem escolhe é a pessoa. A rotação do dedo não se mede
 * na radiografia: entra só como observação clínica, contada pelo núcleo.
 *
 * Moldes do modelo educacional, sem fonte e sem marca (DIM_MAO): o canulado sem cabeça do escafoide, os fios e a
 * placa do metacarpo. As dimensões servem só para o desenho ficar na escala.
 */
import { SegP } from './SegPergunta'
import { EvidenciaEscafoide } from './EvidenciaEscafoide'
import { dist, esc, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import {
  REFERENCIAS_ESCAFOIDE, comprimentoParafusoEscafoide, desvioDoEixoCentral, localizacaoNoEscafoide, type Terco,
} from '../../nucleo/escafoide'
import {
  REFERENCIAS_MAO_FRATURAS, anguloEntreFragmentos, comprimentoOsso, contarRotacaoClinica,
} from '../../nucleo/maoFraturas'
import { anguloEntreEixoELinha } from '../../nucleo/supracondiliana'
import { compararContralateral, degrauEGap } from '../../nucleo/radioDistal'
import { ativo } from '../../ativos'
import { Passo, Seg, type Medida } from '../Tela'
import { Etiqueta, Molde, MOLDE, Traco, caminhoCirculo } from '../VisorSvg'
import { aj, RotAjuda } from '../ajuda'
import { COR, f1, fs } from '../joelho/comum'
import { FioMolde, Parafuso } from '../moldes/implantes'
import { Campo } from './r12b'
import type { Config, Etapa, Implante, Opcoes } from './Fratura'
import { CATALOGO_ESCAFOIDE, planejarEscafoide } from '../../nucleo/autoImplante'
import { vizinhosFuros } from './vizinhos'
import { comPlanejar, escolhaReducao, HojeReduzido, type Planejador } from './ladoSao'
import { EvidenciaMetacarpo } from './EvidenciaMetacarpo'
import { DIM_MC, fmt0, planejarFiosMetacarpo, reduzirMetacarpo } from '../../nucleo/autoFraturas'

const g = (v: number) => (Number.isFinite(v) ? `${f1(v)}` : '—')
const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f1(v)}` : '—')
const faixa = (f: readonly number[] | null) => (f ? f.map((v) => f1(v).replace(/,0$/, '')).join(' a ') : '—')
const inteiro = (v: number) => f1(v).replace(/,0$/, '')

/** Dimensões do molde educacional (mm), sem fonte: só para o desenho ficar na escala. */
export const DIM_MAO = {
  parafusoEscafoide: { diamMm: 3 },
  placaMetacarpo: { largMm: 6, passoMm: 6, furoMm: 2 },
}

const CONFERIR: Etapa = { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] }
const CALIBRAR: Etapa = { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] }

/* ======================================================================================================
   ESCAFOIDE
   ====================================================================================================== */

const RE = REFERENCIAS_ESCAFOIDE
const ajE = (id: string) => aj('escafoide', id)
const TERCO: Record<Terco, string> = { proximal: 'Terço proximal', medio: 'Terço médio', distal: 'Terço distal', fora: 'Fora dos polos' }

function medidasEscafoide(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const loc = localizacaoNoEscafoide(p.deanProx, p.deanDist, p.traco)
  const dg = degrauEGap(p.corA, p.corB, p.bDist, p.bProx, mmPx)
  const componente = (rot: string, id: string, mm: number, sentido: string): Medida => ({
    rot, val: g(mm), un: 'mm', ajuda: ajE(id),
    atencao: medido && Number.isFinite(mm) && mm > RE.desvioInstabilidadeMm.valor,
    nota: !Number.isFinite(mm) ? 'confira os dois pontos da cortical' : medido ? sentido : 'escala de exemplo',
    mais: 'Projeção na PA. O Green descreve desvio acima de 1 mm como sinal de instabilidade. Confira a TC e o padrão da fratura. Green, 7ª ed., p. 593 · conferir',
  })
  return [
    { rot: 'Traço', val: TERCO[loc.terco], destaque: true, ajuda: ajE('2.1-localizacao-traco'),
      nota: loc.terco !== 'fora' ? `a ${inteiro(loc.t * 100)}% do polo proximal` : 'confira os polos e o traço',
      mais: 'Posição projetada no eixo longo. Confirme a região anatômica. Dean et al., 2018, figuras 1 e 2 · conferir' },
    componente('Degrau no foco', '2.2-desvio-foco', dg.degrauMm, 'perpendicular à cortical'),
    componente('Afastamento no foco', '2.2-afastamento-foco', dg.gapMm, 'paralelo à cortical'),
    { rot: 'Comprimento', val: g(comprimentoOsso(p.poloProx, p.poloDist, mmPx).mm), un: 'mm', nota: 'de polo a polo', mais: 'reta entre as pontas dos polos, no PA · sem valor com fonte' },
  ]
}

function extrasEscafoide(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = dist(p.corA, p.corB) > 0 ? unit(sub(p.corB, p.corA)) : null
  return <>
    {(passo !== 'marcar' || etapa === 'Eixo longo' || etapa === 'Traço') && <Traco a={p.deanProx} b={p.deanDist} k={k} cor="#fff" larg={1} tracejado />}
    {u && (passo !== 'marcar' || etapa === 'Cortical radial' || etapa === 'Bordas do traço') && <Traco a={soma(p.corA, esc(u, -40 * k))} b={soma(p.corB, esc(u, dist(p.corB, p.bProx) + 30 * k))} k={k} cor={COR.eixo} larg={1} tracejado />}
    {(passo !== 'marcar' || etapa === 'Eixo central') && <Traco a={p.cProx} b={p.cDist} k={k} cor={COR.marco} larg={1.2} tracejado />}
  </>
}

/** ponta do parafuso: da entrada, na direção da cortical oposta (fim do fio-guia), com o comprimento escolhido */
const pontaParafuso = (p: Record<string, Vec>, mmPx: number, comp: number) => soma(p.pE, esc(unit(sub(p.pS, p.pE)), comp / mmPx))

const PLANO_ESC: Planejador = {
  chaves: ['poloProx', 'poloDist', 'cProx', 'cDist'],
  reduzir: (p, mm) => {
    const t = sub(p.bDist, p.bProx), valor = fs(dist(p.bDist, p.bProx) * mm, 1)
    return {
      p: { ...p, poloProx: soma(p.poloProx, t), cProx: soma(p.cProx, t) },
      escolha: escolhaReducao(valor + ' mm', 'O fragmento proximal translada até fechar o degrau na cortical radial.'),
      resumo: { rot: 'Redução', val: valor, un: 'mm', nota: 'degrau fechado na cortical radial' },
    }
  },
  planejar: (p, mm, _o, _sao, ctx) => {
    if ((ctx.propria && !ctx.medido) || !(mm > 0) || !dist(p.cProx, p.cDist)) return null
    // Intacto ou já reduzido pelo adaptador. Bordas juntas evitam uma segunda translação.
    const r = planejarEscafoide({ poloProx: p.poloProx, poloDist: p.poloDist, cProx: p.cProx, cDist: p.cDist, bProx: p.cDist, bDist: p.cDist }, mm)
    if (!(r.comprimentoMm >= CATALOGO_ESCAFOIDE.minMm)) return null
    return {
      impl: { pE: r.entrada, pS: r.saida }, opcoes: { comp: r.comprimentoMm },
      escolhas: r.escolhas.filter(e => e.rot !== 'Redução'), avisos: r.avisos,
      resumo: [{ rot: 'Parafuso', tamanho: 'escafoide-parafuso' as const, val: String(r.comprimentoMm), un: 'mm', destaque: true, nota: 'Fio no osso ' + fs(r.fioMm, 0) + ' mm, menos pelo menos ' + CATALOGO_ESCAFOIDE.subtrairMm + ' mm' }],
    }
  },
  reducao: (p, q, k) => <HojeReduzido a={p.cProx} b={p.poloProx} ra={q.cProx} rb={q.poloProx} k={k} />,
  rotuloSao: p => p.poloDist,
}

const IMPL_ESC: Implante = {
  inicial: { pE: vec(436, 278), pS: vec(580, 690) }, marcos: ['pE', 'pS'], opcoes: { comp: 22 }, foco: { x: 300, y: 180, w: 440, h: 600 },
  frase: 'Arraste o fio-guia pelo eixo central, até a cortical oposta.',
  controles: (o, set) => <Passo rot={<RotAjuda item={ajE('2.8-comprimento-parafuso')!}>Parafuso</RotAjuda>} val={`${o.comp} mm`} menos={() => set({ ...o, comp: Math.max(12, o.comp - 1) })} mais={() => set({ ...o, comp: Math.min(34, o.comp + 1) })} />,
  desenho: (p, mmPx, k, o) => <>
    <Etiqueta referencia={['escafoide', '2.8-comprimento-parafuso']} p={soma(p.pE, vec(8 * k, -8 * k))} k={k}>{o.comp} mm</Etiqueta>
    <Traco a={p.pE} b={p.pS} k={k} cor="#fff" larg={0.8} tracejado />
    <Parafuso a={p.pE} b={pontaParafuso(p, mmPx, o.comp)} diamMm={DIM_MAO.parafusoEscafoide.diamMm} mmPx={mmPx} k={k} tipo="semCabeca" />
  </>,
  medidas: (p, mmPx, o) => {
    const fio = comprimentoParafusoEscafoide(p.pE, p.pS, mmPx, RE.parafusoSubtrairMm.valor ?? 4)
    const d = desvioDoEixoCentral(p.cProx, p.cDist, p.pE, pontaParafuso(p, mmPx, o.comp), mmPx)
    return [
      { rot: 'Fio-guia no osso', tamanho: 'escafoide-fio' as const, val: g(fio.medidoMm), un: 'mm', destaque: true, ajuda: ajE('2.8-comprimento-parafuso'),
        nota: `a fonte descreve ${g(fio.descritoPelaFonteMm)} mm (menos ${RE.parafusoSubtrairMm.valor})`, mais: `${RE.parafusoSubtrairMm.fonte} · via palmar: ${faixa(RE.parafusoSubtrairViaPalmarMm.faixa)} mm (GR16 p. 602 e 603) · conferir` },
      { rot: 'Parafuso', val: String(o.comp), un: 'mm', nota: 'escolhido por você',
        mais: `RW44: ${faixa(RE.parafusoComprimentoHomemMm.faixa)} mm (homens), ${faixa(RE.parafusoComprimentoMulherMm.faixa)} mm (mulheres) · canulado sem cabeça de ${f1(DIM_MAO.parafusoEscafoide.diamMm)} mm (molde, sem fonte) · conferir` },
      { rot: 'Longe do eixo central', val: g(d.maxMm), un: 'mm', ajuda: ajE('2.7-parafuso-eixo-central'), nota: `ângulo ${g(d.anguloGraus)}°`,
        mais: `entrada ${g(d.entradaMm)} mm, ponta ${g(d.pontaMm)} mm · o ponto ideal é o centro (GR16 p. 595 e 596, Trumble) · sem valor com fonte` },
    ]
  },
  aviso: (p, mmPx, o) => (o.comp > comprimentoParafusoEscafoide(p.pE, p.pS, mmPx).medidoMm ? 'O parafuso escolhido passa do fim do fio-guia marcado.' : null),
}

// Caso real: PA do punho, fratura da cintura do escafoide (Wikimedia Commons, CC BY 3.0). Sem marcador de lado nem
// régua. A seta vermelha da fonte foi apagada (pintada com o fundo). Imagem inteira, 1027×1374. Pontos postos
// olhando a imagem ampliada e com contraste.
const EP = { w: 1027, h: 1374 }
const EP_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 420 px = 25 mm só como escala de exemplo (≈0,06 mm/px, escafoide de cerca de 28 mm)
  calA: vec(60, 1330), calB: vec(480, 1330),
  poloDist: vec(425, 262), poloProx: vec(592, 703),
  // Eixo de Dean para localização, separado das extremidades corticais usadas no molde.
  deanDist: vec(411, 307), deanProx: vec(615, 701), traco: vec(497, 473),
  corA: vec(388, 380), corB: vec(393, 470), bDist: vec(396, 503), bProx: vec(399, 515),
  cDist: vec(436, 318), cProx: vec(548, 655),
}
const ETAPAS_ESC: Etapa[] = [
  CALIBRAR,
  { titulo: 'Eixo longo', acao: 'PA do escafoide em desvio ulnar. Ligue o centro do tubérculo distal ao canto proximal ulnar.', marcos: ['deanDist', 'deanProx'] },
  { titulo: 'Traço', acao: 'Marque onde o traço cruza o eixo longo tracejado.', marcos: ['traco'] },
  { titulo: 'Cortical radial', acao: 'Dois pontos na cortical radial (a de fora) do fragmento distal.', marcos: ['corA', 'corB'] },
  { titulo: 'Bordas do traço', acao: 'Na cortical radial: a borda do fragmento distal e a do proximal.', marcos: ['bDist', 'bProx'] },
  { titulo: 'Polos', acao: 'Para o comprimento, marque os extremos corticais distal e proximal.', marcos: ['poloDist', 'poloProx'] },
  { titulo: 'Eixo central', acao: 'O centro do polo distal e o centro do polo proximal.', marcos: ['cDist', 'cProx'] },
  CONFERIR,
]
const ROT_ESC: Record<string, string> = {
  poloDist: 'ponta do polo distal', poloProx: 'ponta do polo proximal',
  deanDist: 'centro do tubérculo distal', deanProx: 'canto proximal ulnar', traco: 'cruzamento do traço com o eixo', corA: 'cortical radial, ponto 1', corB: 'cortical radial, ponto 2',
  bDist: 'borda do fragmento distal', bProx: 'borda do fragmento proximal', cDist: 'centro do polo distal', cProx: 'centro do polo proximal',
  pE: 'parafuso, entrada', pS: 'fim do fio-guia (cortical oposta)',
}
const CLASS_ESC = [
  { nome: 'Herbert', ajuda: ajE('2.1-localizacao-traco'), pergunta: 'Pelo traço, pelo desvio (medido acima) e pelo tempo de fratura. A e B são agudas; C e D, retardo e pseudartrose.', opcoes: [
    { v: 'A1', criterio: 'tubérculo' }, { v: 'A2', criterio: 'cintura, incompleta' },
    { v: 'B1', criterio: 'oblíqua do terço distal' }, { v: 'B2', criterio: 'cintura, completa' }, { v: 'B3', criterio: 'polo proximal' },
    { v: 'B4', criterio: 'com luxação perilunar (transescafoperilunar)' },
    { v: 'C', criterio: 'retardo de consolidação' }, { v: 'D', criterio: 'pseudartrose (fibrosa ou esclerótica)' }] },
  { nome: 'Pela região', ajuda: ajE('2.1-localizacao-traco'), pergunta: 'Onde está o traço? A medida "Traço" mostra o terço ao longo do osso.', opcoes: [
    { v: 'Tubérculo', criterio: 'extra-articular, no tubérculo distal' }, { v: 'Distal', criterio: 'terço distal' },
    { v: 'Cintura', criterio: 'terço médio' }, { v: 'Proximal', criterio: 'polo proximal' }] },
]

// Pós-operatório real (outra pessoa, PA): pseudartrose tratada com parafuso de Herbert (Wikimedia Commons, CC BY-SA
// 3.0). A fonte junta antes e depois: aqui só o depois (colunas 620 a 1371, linhas 0 a 951), sem redução.
const EH = { w: 752, h: 952 }
const EH_INICIAL: Record<string, Vec> = {
  calA: vec(484, 296), calB: vec(496, 304), cDist: vec(556, 236), cProx: vec(440, 378), pE: vec(532, 238), pP: vec(447, 368),
}
function medidasEscPos(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const d = desvioDoEixoCentral(p.cProx, p.cDist, p.pE, p.pP, mmPx)
  const un = medido ? 'mm' : 'diâm.', num = (v: number) => (medido ? g(v) : fs(v, 1))
  return [
    { rot: 'Longe do eixo central', val: num(d.maxMm), un, destaque: true, ajuda: ajE('2.7-parafuso-eixo-central'), nota: 'o mais longe das duas pontas',
      mais: `entrada ${num(d.entradaMm)}, ponta ${num(d.pontaMm)} ${un} · o ponto ideal é o centro (GR16 p. 595 e 596, Trumble) · sem valor com fonte` },
    { rot: 'Parafuso × eixo central', val: g(d.anguloGraus), un: '°', nota: 'projeção na PA · confira o perfil' },
    { rot: 'Parafuso', val: num(dist(p.pE, p.pP) * mmPx), un, nota: 'comprimento projetado na PA' },
  ]
}

/* ======================================================================================================
   METACARPOS (colo do 5º)
   ====================================================================================================== */

const RM = REFERENCIAS_MAO_FRATURAS
const ajM = (id: string) => aj('metacarpos-falanges', id)
const eixoPA = (p: Record<string, Vec>) => ({ prox: p.diaA, dist: p.diaB })
const ROTACAO = [
  { k: 'rotS', rot: 'Dedos se cruzam ao fechar' },
  { k: 'rotU', rot: 'Unha fora do plano das outras' },
  { k: 'rotE', rot: 'Não aponta para o escafoide' },
]
/** -1 = não sei, 0 = não, 1 = sim (o núcleo conta só os "sim" e os "não sei") */
const simNao = (v: number | undefined) => (v === 1 ? true : v === 0 ? false : null)

function medidasMetacarpo(p: Record<string, Vec>, mmPx: number, _m: boolean, o: Opcoes): Medida[] {
  const ang = anguloEntreFragmentos(p.oDiaA, p.oDiaB, p.oColo, p.oCab)
  const comp = comprimentoOsso(p.base, p.cabeca, mmPx).mm
  const rot = contarRotacaoClinica({ sobreposicao: simNao(o.rotS), planoUnhas: simNao(o.rotU), naoApontaEscafoide: simNao(o.rotE) })
  const m: Medida[] = [
    { rot: 'Colo na oblíqua', val: g(ang), un: '°', destaque: true, ajuda: ajM('colo-obliqua'), nota: 'projeção oblíqua · confira o perfil',
      mais: 'Em fraturas consolidadas com deformidade, a diferença absoluta média entre observadores foi 4,09° (DP 2,90°). Qiu et al., tabela 3 · conferir' },
    { rot: 'Comprimento', val: g(comp), un: 'mm', ajuda: ajM('2.3-encurtamento-metacarpo'), nota: 'da base à cabeça, no PA', mais: 'digite o do outro lado para ver o encurtamento · sem valor com fonte para o comprimento' },
  ]
  if (o.contraC > 0) m.push({ rot: 'Diferença entre lados', val: sinal(-compararContralateral({ v: comp }, { v: o.contraC }).v), un: 'mm', ajuda: ajM('2.3-encurtamento-metacarpo'),
    nota: `outro lado ${f1(o.contraC)} mm`, mais: '+ significa mais curto. Compare PAs calibradas na mesma posição. A diferença inclui a assimetria natural.' })
  m.push({ rot: 'Rotação (exame)', val: `${rot.sim} de 3`, ajuda: ajM('2.4-rotacao'), nota: rot.desconhecidos ? `${rot.desconhecidos} sem resposta` : 'marcada por você',
    mais: `não se mede na radiografia: conta só o que você marcou no exame · ${RM.rotacaoToleradaGraus.fonte} · conferir` })
  return m
}

function extrasMetacarpo(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = unit(sub(p.oDiaB, p.oDiaA)), w = unit(sub(p.oCab, p.oColo)), d = unit(sub(p.diaB, p.diaA)), n = vec(-d.y, d.x)
  return <>
    {(passo !== 'marcar' || etapa === 'Diáfise (oblíqua)' || etapa === 'Cabeça (oblíqua)') && <Traco a={p.oDiaA} b={soma(p.oDiaB, esc(u, dist(p.oDiaB, p.oCab) * 1.1))} k={k} cor={COR.eixo} larg={1} tracejado />}
    {(passo !== 'marcar' || etapa === 'Cabeça (oblíqua)') && <Traco a={soma(p.oColo, esc(w, -dist(p.oColo, p.oDiaB) * 0.9))} b={p.oCab} k={k} cor={COR.marco} larg={1} tracejado />}
    {/* nível do traço no PA: perpendicular ao eixo */}
    {(passo !== 'marcar' || etapa === 'Eixo e traço (PA)') && <Traco a={soma(p.traco, esc(n, -40 * k))} b={soma(p.traco, esc(n, 40 * k))} k={k} cor={COR.traco} larg={1.2} tracejado />}
  </>
}

/** placa de frente (vista no PA): contorno arredondado e furos a cada passo, de plA para plB */
function geoPlacaMc(p: Record<string, Vec>, mmPx: number, furos: number) {
  const P = DIM_MAO.placaMetacarpo, d = unit(sub(p.plB, p.plA)), n = vec(-d.y, d.x), h = P.largMm / mmPx / 2
  const L = (furos * P.passoMm) / mmPx
  const centros = Array.from({ length: furos }, (_, i) => soma(p.plA, esc(d, ((i + 0.5) * P.passoMm) / mmPx)))
  const A = p.plA, B = soma(p.plA, esc(d, L)), a1 = soma(A, esc(n, h)), a2 = soma(A, esc(n, -h)), b1 = soma(B, esc(n, h)), b2 = soma(B, esc(n, -h))
  const contorno = `M${a1.x} ${a1.y}L${b1.x} ${b1.y}A${h} ${h} 0 0 1 ${b2.x} ${b2.y}L${a2.x} ${a2.y}A${h} ${h} 0 0 1 ${a1.x} ${a1.y}Z`
  return { d, centros, contorno }
}

const IMPL_MC: Implante = {
  inicial: { f1E: vec(522, 858), f1P: vec(590, 626), f2E: vec(546, 862), f2P: vec(572, 622), plA: vec(566, 846), plB: vec(578, 640) },
  marcos: ['f1E', 'f1P', 'f2E', 'f2P', 'plA', 'plB'], opcoes: { tipoM: 0, diamF: 12, furosM: 7 }, foco: { x: 380, y: 520, w: 380, h: 420 },
  vizinhos: vizinhosFuros('furosM', 4, 10, (o) => o.tipoM === 1),
  ocultos: (o) => (o.tipoM === 1 ? ['f1E', 'f1P', 'f2E', 'f2P'] : ['plA', 'plB']),
  frase: (o) => (o.tipoM === 1 ? 'Arraste as pontas da placa sobre o metacarpo, no PA.' : 'Arraste a entrada e a ponta de cada fio.'),
  controles: (o, set) => <>
    <SegP cheio pergunta="Qual implante?" opcoes={[{ v: 0, r: 'Dois fios' }, { v: 1, r: 'Placa' }]} valor={o.tipoM} aoMudar={(v) => set({ ...o, tipoM: v })} />
    {o.tipoM === 0
      ? <SegP cheio pergunta="Qual diâmetro do fio?" opcoes={[{ v: 10, r: '1,0 mm' }, { v: 12, r: '1,2 mm' }, { v: 16, r: '1,6 mm' }]} valor={o.diamF} aoMudar={(v) => set({ ...o, diamF: v })} />
      : <Passo rot={<RotAjuda item={ajM('2.9-fixacao')!}>Furos da placa</RotAjuda>} val={String(o.furosM)} menos={() => set({ ...o, furosM: Math.max(4, o.furosM - 1) })} mais={() => set({ ...o, furosM: Math.min(10, o.furosM + 1) })} />}
  </>,
  desenho: (p, mmPx, k, o) => {
    if (o.tipoM === 1) {
      const G = geoPlacaMc(p, mmPx, o.furosM), r = DIM_MAO.placaMetacarpo.furoMm / mmPx / 2
      return <><Molde d={G.contorno} k={k} cor={MOLDE.ciano} veu={0.05} />{G.centros.map((c, i) => <Molde key={i} d={caminhoCirculo(c, r)} k={k} cor={MOLDE.ciano} veu={0} larg={0.9} />)}</>
    }
    const c = (a: Vec, b: Vec) => fs(dist(a, b) * mmPx, 0)
    return <>
      <FioMolde a={p.f1E} b={p.f1P} diamMm={o.diamF / 10} mmPx={mmPx} k={k} />
      <FioMolde a={p.f2E} b={p.f2P} diamMm={o.diamF / 10} mmPx={mmPx} k={k} />
      <Etiqueta referencia="sem" p={vec(Math.max(p.f1P.x, p.f2P.x) + 12 * k, (p.f1P.y + p.f2P.y) / 2)} k={k} cor={MOLDE.ciano}>Fios Ø {f1(o.diamF / 10)} · {c(p.f1E, p.f1P)} e {c(p.f2E, p.f2P)} mm</Etiqueta>
    </>
  },
  medidas: (p, mmPx, o) => {
    if (o.tipoM === 1) {
      const G = geoPlacaMc(p, mmPx, o.furosM), P = DIM_MAO.placaMetacarpo
      // de que lado do traço fica cada furo (proximal = para o lado da base)
      const prox = G.centros.filter((c) => ponto(sub(c, p.traco), unit(sub(p.base, p.cabeca))) > 0).length
      return [
        { rot: 'Placa', tamanho: 'placa-molde' as const, val: inteiro(o.furosM * P.passoMm), un: 'mm', destaque: true, ajuda: ajM('2.9-fixacao'), nota: `${prox} furos proximais, ${o.furosM - prox} distais`,
          mais: `furos a cada ${P.passoMm} mm (molde, sem fonte) · ${RM.placaCorticaisMinimoPorLado.fonte}: no mínimo ${RM.placaCorticaisMinimoPorLado.valor} corticais de cada lado · conferir` },
      ]
    }
    const e = eixoPA(p)
    return [
      { rot: 'Fios × eixo do metacarpo', val: [anguloEntreEixoELinha(e, p.f1E, p.f1P), anguloEntreEixoELinha(e, p.f2E, p.f2P)].map((v) => fs(v, 0)).join(' · '), un: '°', destaque: true, ajuda: ajM('2.9-fixacao'),
        nota: 'fio 1 / fio 2, no PA', mais: 'ângulo agudo entre cada fio e o eixo da diáfise · sem ângulo com fonte para o metacarpo' },
      { rot: 'Fio', val: f1(o.diamF / 10), un: 'mm', nota: 'escolhido por você', mais: 'diâmetros do molde, sem fonte' },
      { rot: 'Comprimento dos fios', tamanho: 'mao-fios' as const, val: [fs(dist(p.f1E, p.f1P) * mmPx, 0), fs(dist(p.f2E, p.f2P) * mmPx, 0)].join(' · '), un: 'mm', nota: 'fio 1 / fio 2, da entrada à ponta (o mesmo do desenho)', mais: 'medido no desenho; regra do modelo, sem fonte' },
    ]
  },
}

/** Planejar sozinho do metacarpo: a mão tem um 5º só nesta imagem, então o plano vai no reduzido (reserva). */
const PLANEJADOR_MC: Planejador = {
  chaves: [],
  reduzir: (p) => {
    const r = reduzirMetacarpo(p)
    return { p: r.p, escolha: escolhaReducao(`${fs(Math.abs(r.graus), 0)}° na oblíqua`, 'a angulação do colo é volar: na oblíqua, a cabeça gira em torno do meio do colo até continuar o eixo da diáfise; no PA os fios vão à cabeça como está'),
      resumo: { rot: 'Redução', val: fs(Math.abs(r.graus), 0), un: '°', nota: 'angulação da cabeça, na oblíqua' } }
  },
  planejar: (q, mmPx) => {
    if (!q.base || !q.cabeca || !(mmPx > 0)) return null
    const r = planejarFiosMetacarpo(q, mmPx)
    return {
      impl: { f1E: r.f1.e, f1P: r.f1.p, f2E: r.f2.e, f2P: r.f2.p }, opcoes: { tipoM: 0, diamF: DIM_MC.fioMm * 10 }, escolhas: r.escolhas,
      resumo: [{ rot: 'Fios', tamanho: 'mao-fios' as const, val: `${fmt0(r.c1)} · ${fmt0(r.c2)}`, un: 'mm', destaque: true, nota: `2 × Ø ${f1(DIM_MC.fioMm)} mm, da base à cabeça` }],
    }
  },
  reducao: (hoje, red, k) => <HojeReduzido a={hoje.oColo} b={hoje.oCab} ra={red.oColo} rb={red.oCab} k={k} />,
  rotuloSao: (q) => vec(q.base.x - 40, q.base.y + 40),
}

// Caso real: PA e oblíqua da mão, fratura subcapital do 5º metacarpo com desvio volar e encurtamento (Hellerhoff,
// Wikimedia Commons, CC BY-SA 4.0). Sem marcador de lado nem régua. Imagem inteira, 1456×1122: o PA à esquerda
// (colunas 0 a 740) e a oblíqua à direita. Pontos postos olhando a imagem ampliada e com contraste.
const MC = { w: 1456, h: 1122 }
const MC_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 130 px = 25 mm só como escala de exemplo (≈0,19 mm/px, 3º metacarpo de cerca de 65 mm)
  calA: vec(30, 1090), calB: vec(160, 1090),
  base: vec(525, 862), cabeca: vec(582, 611), diaA: vec(557, 760), diaB: vec(571, 700), traco: vec(585, 662),
  oDiaA: vec(1317, 640), oDiaB: vec(1334, 580), oColo: vec(1358, 534), oCab: vec(1330, 467),
}
const ETAPAS_MC: Etapa[] = [
  CALIBRAR,
  { titulo: 'Comprimento (PA)', acao: 'No PA: o meio da base do 5º metacarpo e a ponta da cabeça.', marcos: ['base', 'cabeca'], vista: 'PA' },
  { titulo: 'Eixo e traço (PA)', acao: 'No PA: dois pontos no meio da diáfise e um no traço.', marcos: ['diaA', 'diaB', 'traco'], vista: 'PA' },
  { titulo: 'Diáfise (oblíqua)', acao: 'Na oblíqua: dois pontos no meio da diáfise do 5º, abaixo do traço.', marcos: ['oDiaA', 'oDiaB'], vista: 'oblíqua' },
  { titulo: 'Cabeça (oblíqua)', acao: 'Na oblíqua, marque o centro do canal no traço e o ponto mais distal da cabeça.', marcos: ['oColo', 'oCab'], vista: 'oblíqua' },
  CONFERIR,
]
const ROT_MC: Record<string, string> = {
  base: 'base do 5º metacarpo', cabeca: 'ponta da cabeça', diaA: 'diáfise no PA, proximal', diaB: 'diáfise no PA, distal', traco: 'traço no PA',
  oDiaA: 'diáfise na oblíqua, proximal', oDiaB: 'diáfise na oblíqua, distal', oColo: 'centro do canal no traço', oCab: 'ponta distal da cabeça',
  f1E: 'fio 1, entrada', f1P: 'fio 1, ponta', f2E: 'fio 2, entrada', f2P: 'fio 2, ponta', plA: 'placa, ponta proximal', plB: 'placa, direção',
}
const controlesMc = (o: Opcoes, set: (o: Opcoes) => void) => <>
  <EvidenciaMetacarpo />
  <Campo rot="Comprimento na PA contralateral calibrada" val={o.contraC ?? 0} un="mm" max={90} aoMudar={(v) => set({ ...o, contraC: v })} />
  <div className="v-rotacao"><RotAjuda item={ajM('2.4-rotacao')!}>Rotação no exame</RotAjuda>
    {ROTACAO.map((x) => <div key={x.k} className="v-rotacao-item"><span>{x.rot}</span>
      <Seg rotulo={x.rot} opcoes={[{ v: -1, r: '?' }, { v: 0, r: 'Não' }, { v: 1, r: 'Sim' }]} valor={o[x.k] ?? -1} aoMudar={(v) => set({ ...o, [x.k]: v })} /></div>)}
  </div>
</>

// Pós-operatório real (outra pessoa, PA): fio intramedular no 5º metacarpo (Wikimedia Commons, CC BY-SA 3.0).
// Imagem inteira, 678×1084, sem redução.
const MF = { w: 678, h: 1084 }
const MF_INICIAL: Record<string, Vec> = {
  calA: vec(556, 800), calB: vec(567, 800), diaA: vec(568, 850), diaB: vec(567, 752), oColo: vec(575, 700), oCab: vec(566, 640), f1E: vec(568, 957), f1P: vec(554, 627),
}
function medidasMcPos(p: Record<string, Vec>): Medida[] {
  return [
    { rot: 'Angulação no PA', val: g(anguloEntreFragmentos(p.diaA, p.diaB, p.oColo, p.oCab)), un: '°', destaque: true, ajuda: ajM('colo-pa'),
      nota: 'diáfise × cabeça, no plano do PA', mais: 'O PA mostra o plano frontal. Para o desvio volar, confira o perfil verdadeiro.' },
    { rot: 'Fio × eixo', val: g(anguloEntreEixoELinha({ prox: p.diaA, dist: p.diaB }, p.f1E, p.f1P)), un: '°', nota: 'não depende da escala', mais: 'sem ângulo com fonte para o metacarpo' },
  ]
}

/* ======================================================================================================
   CONFIGURAÇÕES
   ====================================================================================================== */

export const CFG_MAO: Record<string, Config> = {
  escafoide: {
    rota: 'escafoide', largura: EP.w, altura: EP.h, inicial: EP_INICIAL, credito: 'RX: Gilo1969, Wikimedia Commons, CC BY 3.0', versao: 'esc-r2',
    creditoLongo: 'Radiografia: Gilo1969, "X-ray of scaphoid fracture.png", Wikimedia Commons (commons.wikimedia.org), CC BY 3.0; seta da fonte apagada e desenho por cima',
    imagens: [{ url: ativo('casos/escafoide-pa.jpg'), x: 0, w: EP.w, h: EP.h }],
    etapas: ETAPAS_ESC, rotulos: ROT_ESC,
    linhas: [['calA', 'calB', COR.calib], ['corA', 'corB', COR.eixo], ['bDist', 'bProx', COR.traco], ['cDist', 'cProx', COR.marco]],
    medidas: medidasEscafoide, extras: extrasEscafoide, implante: comPlanejar(IMPL_ESC, PLANO_ESC),
    outroLado: { chaves: PLANO_ESC.chaves, acao: 'No outro punho em PA, marque as pontas dos polos proximal e distal e depois os centros, na mesma ordem.' },
    controlesMarcar: () => <EvidenciaEscafoide />,
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,06 mm/px, supondo o escafoide com cerca de 28 mm). O terço do traço e os ângulos valem; os milímetros são aproximados.',
    orientacao: [{ p: vec(40, 1350), texto: 'PA do punho' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.titulo === 'Cortical radial' || e.titulo === 'Bordas do traço' ? { x: 300, y: 330, w: 260, h: 260 } : { x: 300, y: 180, w: 440, h: 600 }),
    curto: (t) => t.replace('Cortical radial', 'Cortical').replace('Bordas do traço', 'Bordas').replace('Eixo central', 'Eixo'),
    comparar: { href: '#/escafoide?caso=herbert-pos', rot: 'Comparar com um pós-operatório real (parafuso sem cabeça)' }, classificacoes: CLASS_ESC,
  },
  'escafoide:herbert-pos': {
    rota: 'escafoide', largura: EH.w, altura: EH.h, inicial: EH_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 3.0',
    creditoLongo: 'Radiografia: Hellerhoff, "Scaphoid-Pseudarthrose1.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; cortada (só o pós-operatório) e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/escafoide-herbert-pos.jpg'), x: 0, w: EH.w, h: EH.h }],
    escalaParafuso: { frase: 'Leve os pontos azuis às bordas do parafuso e digite o diâmetro dele.', nota: 'Diâmetro na descrição cirúrgica. Sem ele, as distâncias saem em diâmetros do parafuso; os ângulos valem.' },
    etapas: [
      { titulo: 'Calibrar', acao: 'Bordas do parafuso.', marcos: ['calA', 'calB'] },
      { titulo: 'Eixo central', acao: 'O centro do polo distal e o centro do polo proximal.', marcos: ['cDist', 'cProx'] },
      { titulo: 'Parafuso', acao: 'As duas pontas do parafuso: a da cauda (distal) e a da rosca (proximal).', marcos: ['pE', 'pP'] }, CONFERIR],
    rotulos: { calA: 'parafuso, borda 1', calB: 'parafuso, borda 2', cDist: 'centro do polo distal', cProx: 'centro do polo proximal', pE: 'parafuso, cauda', pP: 'parafuso, ponta' },
    linhas: [['calA', 'calB', COR.calib], ['cDist', 'cProx', COR.marco], ['pE', 'pP', MOLDE.ciano]],
    medidas: medidasEscPos, focoConferir: { x: 330, y: 140, w: 330, h: 320 },
    foco: (e) => (e.titulo === 'Calibrar' ? { x: 430, y: 250, w: 120, h: 110 } : { x: 330, y: 140, w: 330, h: 320 }),
    curto: (t) => t.replace('Eixo central', 'Eixo'),
    comparar: { href: '#/escafoide', rot: 'Voltar ao caso pré-operatório (planejar)' },
  },
  metacarpo: {
    rota: 'metacarpo', largura: MC.w, altura: MC.h, inicial: MC_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', versao: 'n18-mc',
    creditoLongo: 'Radiografia: Hellerhoff, "Boxer-Fraktur Mittelhandknochen 5 subkapital 35M - CR - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/metacarpo-boxer-pa-obliqua.jpg'), x: 0, w: MC.w, h: MC.h }],
    etapas: ETAPAS_MC, rotulos: ROT_MC,
    linhas: [['calA', 'calB', COR.calib], ['base', 'cabeca', COR.marco], ['diaA', 'diaB', COR.marco], ['oDiaA', 'oDiaB', COR.marco], ['oColo', 'oCab', COR.marco]],
    medidas: medidasMetacarpo, extras: extrasMetacarpo, opcoes: { contraC: 0, rotS: -1, rotU: -1, rotE: -1 }, controlesMarcar: controlesMc, implante: comPlanejar(IMPL_MC, PLANEJADOR_MC, { x: 0, y: 0, w: MC.w, h: MC.h }),
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,19 mm/px, supondo o 3º metacarpo com cerca de 65 mm). O ângulo é da oblíqua. Os milímetros são aproximados.',
    orientacao: [{ p: vec(30, 40), texto: 'PA' }, { p: vec(1430, 40), texto: 'Oblíqua', fim: true }],
    seloOrientacao: { vista: 'oblíqua', texto: 'Oblíqua da mão' },
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.vista === 'oblíqua' ? { x: 1190, y: 400, w: 260, h: 340 } : { x: 400, y: 560, w: 300, h: 360 }),
    curto: (t) => t.replace('Comprimento (PA)', 'Comprimento').replace('Eixo e traço (PA)', 'Eixo PA').replace('Diáfise (oblíqua)', 'Diáfise obl.').replace('Cabeça (oblíqua)', 'Cabeça obl.'),
    comparar: { href: '#/metacarpo?caso=fio-pos', rot: 'Comparar com um pós-operatório real (fio intramedular)' },
  },
  'metacarpo:fio-pos': {
    rota: 'metacarpo', largura: MF.w, altura: MF.h, inicial: MF_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 3.0',
    creditoLongo: 'Radiografia: Hellerhoff, "Boxerfraktur mit K-Draht.png", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/metacarpo-fio-pos.jpg'), x: 0, w: MF.w, h: MF.h }],
    escalaParafuso: { frase: 'Leve os pontos azuis às bordas do fio e digite o diâmetro dele.', nota: 'Diâmetro na descrição cirúrgica. Sem ele, nada de milímetro: só os ângulos.', nome: 'fio' },
    etapas: [
      { titulo: 'Calibrar', acao: 'Bordas do fio.', marcos: ['calA', 'calB'] },
      { titulo: 'Diáfise', acao: 'Dois pontos no meio da diáfise do 5º metacarpo.', marcos: ['diaA', 'diaB'] },
      { titulo: 'Cabeça', acao: 'O meio do colo e o centro da cabeça.', marcos: ['oColo', 'oCab'] },
      { titulo: 'Fio', acao: 'A entrada e a ponta do fio.', marcos: ['f1E', 'f1P'] }, CONFERIR],
    rotulos: { calA: 'fio, borda 1', calB: 'fio, borda 2', diaA: 'diáfise, proximal', diaB: 'diáfise, distal', oColo: 'meio do colo', oCab: 'centro da cabeça', f1E: 'fio, entrada', f1P: 'fio, ponta' },
    linhas: [['calA', 'calB', COR.calib], ['diaA', 'diaB', COR.marco], ['oColo', 'oCab', COR.marco], ['f1E', 'f1P', MOLDE.ciano]],
    medidas: (p) => medidasMcPos(p), focoConferir: { x: 440, y: 560, w: 238, h: 440 },
    foco: (e) => (e.titulo === 'Calibrar' ? { x: 520, y: 760, w: 90, h: 80 } : { x: 440, y: 560, w: 238, h: 440 }),
    curto: (t) => t,
    comparar: { href: '#/metacarpo', rot: 'Voltar ao caso pré-operatório (planejar)' },
  },
}

export const TITULO_MAO: Record<string, string> = {
  escafoide: 'Escafoide', 'escafoide:herbert-pos': 'Escafoide · pós-operatório com parafuso sem cabeça',
  metacarpo: 'Metacarpo (colo do 5º)', 'metacarpo:fio-pos': 'Metacarpo · pós-operatório com fio',
}

