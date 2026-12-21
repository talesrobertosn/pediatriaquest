import { direcaoHka } from '../joelho/eixo'
/**
 * Rodada 13: deformidade do membro inferior (CORA de Paley) sobre a mesma panorâmica real do joelho, na tela das
 * fraturas da v2 (Fratura.tsx). Só interface e desenho: CORA, bissetriz, nível, regra de Paley, cunha e translação
 * vêm do núcleo do PC (nucleo/deformidade e nucleo/osteotomia); os ângulos do joelho, de nucleo/membro. Nada é
 * recalculado aqui. A osteotomia é só a visualização do que o núcleo calcula (nível, ACA e giro), sem conduta.
 *
 * Não duplica a osteotomia tibial (joelho/Osteotomia.tsx, Miniaci pela linha de carga): aqui o ponto de partida é o
 * CORA dos eixos; lá, o alvo no planalto. As duas usam a mesma panorâmica e os mesmos marcos de partida.
 */
import { SegP } from './SegPergunta'
import { dist, esc, medio, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import {
  bissetrizCora, coraOrientado, foraDaFaixa, nivelAoLongoDoEixo, regraDePaley, tipoDeCunha, type Eixo,
} from '../../nucleo/deformidade'
import { alturaCunha, anguloOrientado, moverSegmentoDistal, translacaoNaOsteotomia } from '../../nucleo/osteotomia'
import { hka, mLDFA, mMPTA, type MarcosMembro } from '../../nucleo/membro'
import { CASOS, sugerirCortes } from '../../modulos/casoPanoramica'
import { norma } from '../../nucleo/geometria'
import { Passo, type Medida } from '../Tela'
import { SEM_REFERENCIA } from '../laudo/referencias'
import { Etiqueta, Molde, MOLDE, Traco, caminhoCirculo } from '../VisorSvg'
import { COR, f1, focoJoelho, focoMedida } from '../joelho/comum'
import { PreviaGiro, mascaraDoFragmento } from '../joelho/previaGiro'
import type { Config, Implante, Opcoes } from './Fratura'

const g = (v: number) => (Number.isFinite(v) ? `${f1(v)}` : '—')
const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f1(v)}` : '—')
const avisoInstavel = 'Eixos quase paralelos. Nível e giro suspensos por instabilidade geométrica. Regra do modelo, sem fonte · conferir.'
const fonteConfiabilidade = 'Feucht et al., 2021, tabela 2, p. 3303. Conferir.'

const CASO = CASOS[0]
const M0 = CASO.lados.D!
const CORTE = sugerirCortes(M0 as MarcosMembro, 'tibia')
/**
 * Pontos de partida do corte (rodada 14), postos olhando a imagem ampliada: a entrada na cortical medial da tíbia e
 * a cortical oposta na lateral, logo abaixo do planalto (a sugestão automática deixava a entrada nas partes moles).
 * O ACA continua a dobradiça sugerida, ~1 cm para dentro da cortical lateral. Só o ponto inicial: nada de conta muda.
 */
const CORTE_A = vec(162, 650), CORTE_B = vec(89, 635)

/** os eixos do CORA: mecânicos (quadril-joelho e joelho-tornozelo) ou anatômicos (meio das diáfises) */
function eixos(p: Record<string, Vec>, o: Opcoes): { prox: Eixo; distal: Eixo } {
  return o.eixos === 1
    ? { prox: { prox: p.fA, dist: p.fB }, distal: { prox: p.tA, dist: p.tB } }
    : { prox: { prox: p.quadril, dist: p.joelhoF }, distal: { prox: p.joelhoT, dist: p.tornozelo } }
}
const membro = (p: Record<string, Vec>): MarcosMembro => ({
  quadril: p.quadril, joelhoFemur: p.joelhoF, joelhoTibia: p.joelhoT, tornozelo: p.tornozelo,
  condiloMedial: p.condM, condiloLateral: p.condL, planaltoMedial: p.platM, planaltoLateral: p.platL,
})

/** giro do segmento distal no ACA que leva o eixo distal ao proximal (sinal da tela: positivo = horário) */
function giro(p: Record<string, Vec>, o: Opcoes) {
  const e = eixos(p, o), c = coraOrientado(e.prox, e.distal)
  if (!c || c.quaseParalelo) return null
  // Durante o arraste é possível sobrepor os pontos da máscara ou do corte.
  if (!(dist(p.platM, p.platL) > 0 && dist(p.joelhoT, p.tornozelo) > 0 &&
      dist(p.corteA, p.aca) > 0 && dist(p.corteA, p.corteB) > 0)) return null
  const u = sub(e.prox.dist, e.prox.prox), v0 = sub(e.distal.dist, e.distal.prox)
  if (!(norma(u) > 0) || !(norma(v0) > 0)) return null
  return { c, rot: anguloOrientado(c.invertido ? esc(v0, -1) : v0, u) }
}

function medidasCora(p: Record<string, Vec>, mmPx: number, _m: boolean, o: Opcoes): Medida[] {
  const e = eixos(p, o), c = coraOrientado(e.prox, e.distal)
  const m = membro(p)
  const temEscala = Number.isFinite(mmPx) && mmPx > 0
  // No modo anatômico, inverter os toques da diáfise não pode inverter o sinal do nível.
  const sentido = ponto(sub(e.distal.dist, e.distal.prox), sub(p.tornozelo, p.joelhoT))
  const eixoNivel = sentido < 0 ? { prox: e.distal.dist, dist: e.distal.prox } : e.distal
  const nivel = c && !c.quaseParalelo && temEscala && sentido !== 0
    ? nivelAoLongoDoEixo(c.ponto, p.platM, p.platL, eixoNivel, mmPx).mm
    : NaN
  // atan2(0, 0) devolve zero. Dois toques coincidentes não definem uma reta.
  const femur = dist(p.quadril, p.joelhoF) > 0 && dist(p.condM, p.condL) > 0 ? mLDFA(m) : NaN
  const tibia = dist(p.joelhoT, p.tornozelo) > 0 && dist(p.platM, p.platL) > 0 ? mMPTA(m) : NaN
  const completos = Number.isFinite(femur) && Number.isFinite(tibia)
  const fora = foraDaFaixa({ mLDFA: femur, MPTA: tibia })
  const anat = o.eixos === 1
  return [
    { rot: 'CORA', val: c ? g(c.magnitudeGraus) : '—', un: '°', destaque: true,
      nota: c ? (c.quaseParalelo ? avisoInstavel : anat ? 'eixos anatômicos do fêmur e da tíbia' : 'eixos mecânicos do fêmur e da tíbia') : 'confira os pontos e o paralelismo dos eixos',
      mais: 'Ângulo agudo da projeção, sem direção. O cruzamento entre ossos diferentes não localiza sozinho um ápice ósseo. ' +
        (anat ? 'O valgo anatômico pode ser fisiológico. ' : '') +
        (c?.invertido ? 'Um dos eixos foi invertido para ler a magnitude. ' : '') + 'Luís e Varatojo, 2021, figuras 2 e 3. Conferir.' },
    { rot: 'Nível do CORA', val: sinal(nivel), un: 'mm', nota: c?.quaseParalelo ? 'nível instável' : !temEscala ? 'calibre a imagem' : '+ abaixo e − acima do planalto',
      mais: 'Ao longo do eixo tibial. Verifique a orientação proximal para distal e a escala antes de interpretar.' },
    { rot: 'mLDFA', val: g(femur), valorExato: femur, un: '°', atencao: fora.some((x) => x.nome === 'mLDFA'), nota: 'fêmur distal',
      mais: 'Na panorâmica em carga, ICC intraobservador de 0,981 e interobservador de 0,965. ' + fonteConfiabilidade },
    { rot: 'mMPTA', val: g(tibia), valorExato: tibia, un: '°', atencao: fora.some((x) => x.nome === 'MPTA'), nota: 'tíbia proximal',
      mais: 'Na panorâmica em carga, ICC intraobservador de 0,991 e interobservador de 0,984. ' + fonteConfiabilidade },
    { rot: 'Ângulos fora da faixa', val: completos ? String(fora.length) : '—',
      nota: !completos ? 'revise os eixos e as linhas articulares' : fora.length ? fora.map((x) => (x.nome === 'MPTA' ? 'mMPTA' : x.nome)).join(' e ') : 'nenhum ângulo',
      mais: 'A contagem considera mLDFA e mMPTA. Um desvio do membro pode ocorrer mesmo com ambos na faixa. Feucht et al., 2021, figura 2. Conferir.' },
  ]
}

function extrasCora(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string, _medido: boolean, o: Opcoes) {
  const e = eixos(p, o), c = coraOrientado(e.prox, e.distal), b = bissetrizCora(e.prox, e.distal)
  const longa = (x: Eixo, ate: Vec | null) => {
    const L = dist(x.prox, x.dist)
    if (!(L > 0)) return null
    const u = unit(sub(x.dist, x.prox))
    const ext = ate ? Math.max(0, Math.abs((ate.x - x.prox.x) * u.x + (ate.y - x.prox.y) * u.y) - L) + 40 * k : 40 * k
    return { a: soma(x.prox, esc(u, -40 * k)), b: soma(x.dist, esc(u, ext)) }
  }
  const mostra = passo !== 'marcar' || etapa === 'Eixo do fêmur' || etapa === 'Eixo da tíbia' || (o.eixos === 1 && etapa === 'Diáfises')
  const centro = c && !c.quaseParalelo ? c.ponto : null
  const lp = longa(e.prox, centro), ld = longa({ prox: e.distal.dist, dist: e.distal.prox }, centro)
  return <>
    {mostra && lp && <Traco a={lp.a} b={lp.b} k={k} cor={COR.eixo} larg={1.2} tracejado />}
    {mostra && ld && <Traco a={ld.a} b={ld.b} k={k} cor={COR.eixo} larg={1.2} tracejado />}
    {mostra && centro && b && <Traco a={soma(b.ponto, esc(b.direcao, -70 * k))} b={soma(b.ponto, esc(b.direcao, 70 * k))} k={k} cor="#fff" larg={1} tracejado />}
    {mostra && c && !c.quaseParalelo && <>
      <Molde d={caminhoCirculo(c.ponto, 6 * k)} k={k} cor={COR.traco} veu={0.2} larg={1.4} />
      <Traco a={c.ponto} b={vec(c.ponto.x + 50 * k, c.ponto.y - 38 * k)} k={k} cor={COR.traco} larg={1.2} />
      <Etiqueta referencia={['cora', 'cora']} p={vec(c.ponto.x + 54 * k, c.ponto.y - 36 * k)} k={k} cor={COR.traco}>{f1(c.magnitudeGraus)}°</Etiqueta>
    </>}
  </>
}

const IMPL_CORA: Implante = {
  inicial: { corteA: CORTE_A, corteB: CORTE_B, aca: CORTE.dobradica }, marcos: ['corteA', 'corteB', 'aca'], opcoes: { tol: 5 },
  foco: { x: 0, y: 470, w: 314, h: 646 },
  frase: 'A tíbia gira na dobradiça escolhida. O giro apenas demonstra a geometria.',
  controles: (o, set) => <><Passo rot="Tolerância do eixo de correção" val={`${o.tol} mm`} menos={() => set({ ...o, tol: Math.max(1, o.tol - 1) })} mais={() => set({ ...o, tol: Math.min(20, o.tol + 1) })} />
    <p className="v-nota">Tolerância escolhida para a distância até a bissetriz e a linha de corte. Regra do modelo, sem fonte · conferir. {SEM_REFERENCIA}</p></>,
  // prévia da correção como na osteotomia pela linha de carga: só o fragmento distal (tíbia e fíbula abaixo do corte)
  // gira no ACA, pelo mesmo ângulo do núcleo; partes moles, régua e fêmur ficam parados
  fundo: (p, o, img, W, H) => {
    const gi = giro(p, o)
    if (!gi) return null
    const m = membro(p)
    return <PreviaGiro id="cora" img={img} largura={W} altura={H} contorno={mascaraDoFragmento(m, p.corteA, p.aca)}
      entrada={p.corteA} centro={p.aca} rot={gi.rot} larguraPlanalto={dist(p.platM, p.platL)} apagarOriginal={0.82} />
  },
  desenho: (p, _mmPx, k, o) => {
    const gi = giro(p, o)
    const e = eixos(p, o)
    const depois = gi ? moverSegmentoDistal([e.distal.prox, e.distal.dist, p.tornozelo], p.aca, gi.rot) : null
    return <>
      <Traco a={p.corteA} b={p.corteB} k={k} cor={MOLDE.ambar} larg={2} />
      {depois && <>
        <Traco a={depois[0]} b={depois[1]} k={k} cor={MOLDE.ciano} larg={1.4} tracejado />
        <Traco a={p.quadril} b={depois[2]} k={k} cor={MOLDE.ciano} larg={1.6} />
        <Molde d={caminhoCirculo(depois[2], 5 * k)} k={k} cor={MOLDE.ciano} veu={0.2} larg={1.2} />
        <Etiqueta referencia={null} p={vec(depois[2].x + 8 * k, depois[2].y - 6 * k)} k={k} cor={MOLDE.ciano}>depois</Etiqueta>
      </>}
    </>
  },
  medidas: (p, mmPx, o) => {
    const gi = giro(p, o), e = eixos(p, o)
    if (!gi) return [{ rot: 'Regra de Paley', val: '—', destaque: true,
      nota: coraOrientado(e.prox, e.distal)?.quaseParalelo ? avisoInstavel : 'revise os eixos, o planalto, o corte e a dobradiça' }]
    if (!(mmPx > 0 && Number.isFinite(mmPx))) return [{ rot: 'Regra de Paley', val: '—', nota: 'confira a escala da imagem' }]
    const r = regraDePaley(e.prox, e.distal, p.aca, p.corteA, p.corteB, o.tol / mmPx)
    const cunha = tipoDeCunha(p.corteA, p.aca, p.tornozelo, gi.rot)
    const alt = alturaCunha(p.corteA, p.aca, Math.abs(gi.rot))
    const t = translacaoNaOsteotomia(medio(p.corteA, p.corteB), p.aca, gi.rot)
    const novo = moverSegmentoDistal([p.tornozelo], p.aca, gi.rot)[0]
    const eixoMembro = (tornozelo: Vec) => dist(p.joelhoF, p.quadril) > 0 && dist(p.joelhoT, tornozelo) > 0 && dist(p.quadril, tornozelo) > 0
      ? hka(membro(p), tornozelo).hka180 : NaN
    const antes = eixoMembro(p.tornozelo), depois = eixoMembro(novo)
    const REGRA = { 1: 'ACA na bissetriz e na linha de corte', 2: 'ACA na bissetriz, fora da linha de corte', 3: 'ACA fora da bissetriz. O corte sofre translação.' } as const
    return [
      { rot: 'Regra de Paley', val: r ? String(r.regra) : '—', destaque: true, nota: r ? REGRA[r.regra] : 'corte ou eixos inválidos',
        mais: r ? 'O modelo compara a distância da dobradiça à bissetriz e à linha de corte com a tolerância escolhida. Regra do modelo, sem fonte · conferir.' : undefined },
      { rot: 'Giro no ACA', val: g(Math.abs(gi.rot)), un: '°', nota: 'leva o eixo distal ao proximal', mais: 'o mesmo valor do CORA, aplicado no ACA que você marcou' },
      { rot: 'Cunha', val: cunha && mmPx > 0 ? g(alt.alturaPx * mmPx) : '—', un: 'mm', nota: cunha ? `Cunha de ${cunha}` : 'confira a dobradiça', mais: 'tipo pela geometria do giro (núcleo); altura pela corda entre a entrada e o ACA' },
      { rot: 'Translação no corte', val: g(norma(t) * mmPx), un: 'mm', nota: 'no meio do corte', mais: 'Deslocamento do ponto médio pelo giro. Essa distância não identifica por si só a regra de Paley.' },
      { rot: 'HKA antes', faixa: 'hka-interno', val: g(antes), nota: direcaoHka(antes), valorExato: antes, un: '°' },
      { rot: 'HKA depois', faixa: 'hka-interno', val: g(depois), nota: direcaoHka(depois), valorExato: depois, un: '°', mais: 'quadril-joelho-tornozelo com o tornozelo girado no ACA · 180° é o membro reto' },
    ]
  },
  aviso: (p, mmPx, o) => {
    if (!giro(p, o) || !(mmPx > 0 && Number.isFinite(mmPx))) return null
    const e = eixos(p, o), r = regraDePaley(e.prox, e.distal, p.aca, p.corteA, p.corteB, o.tol / mmPx)
    return r?.regra === 3 ? 'Regra 3 de Paley. O eixo de correção (ACA) está fora da bissetriz e o corte sofre translação.' : null
  },
}

export const CFG_CORA: Record<string, Config> = {
  cora: {
    rota: 'cora', largura: CASO.largura, altura: CASO.altura, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 3.0', versao: 'r14',
    creditoLongo: 'Radiografia: Hellerhoff, panorâmica em carga com genu varo, Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; desenho por cima, sob a mesma licença',
    imagens: [{ url: CASO.arquivo, x: 0, w: CASO.largura, h: CASO.altura }],
    inicial: {
      calA: CASO.regua!.a, calB: CASO.regua!.b,
      quadril: M0.quadril, joelhoF: M0.joelhoFemur, joelhoT: M0.joelhoTibia, tornozelo: M0.tornozelo,
      condM: M0.condiloMedial, condL: M0.condiloLateral, platM: M0.planaltoMedial, platL: M0.planaltoLateral,
      // meio das diáfises, postos olhando a imagem ampliada (anatômicos)
      fA: vec(176, 260), fB: vec(148, 480), tA: vec(154, 720), tB: vec(180, 960),
    },
    regua: { frase: 'Leve os pontos azuis às marcas de 80 cm e 10 cm da régua da imagem e confirme a medida.', rot: 'Entre as marcas', mm: CASO.regua!.mm,
      nota: 'A régua vale no plano dela. Até você confirmar a medida, os milímetros são de exemplo, não medidos.' },
    etapas: [
      { titulo: 'Calibrar', acao: 'Use AP em carga, com quadril e tornozelo visíveis e patela centrada. Confira a régua.', marcos: ['calA', 'calB'] },
      { titulo: 'Eixo do fêmur', acao: 'Marque o centro da cabeça femoral e o centro da incisura intercondilar.', marcos: ['quadril', 'joelhoF'] },
      { titulo: 'Eixo da tíbia', acao: 'Marque o sulco entre as espinhas tibiais e o centro do domo do tálus.', marcos: ['joelhoT', 'tornozelo'] },
      { titulo: 'Linhas articulares', acao: 'Toque os pontos mais distais dos côndilos e as bordas subcondrais do planalto. Comece pelo lado medial em cada linha.', marcos: ['condM', 'condL', 'platM', 'platL'] },
      { titulo: 'Diáfises', acao: 'Dois pontos no meio da diáfise do fêmur e dois no da tíbia: os eixos anatômicos.', marcos: ['fA', 'fB', 'tA', 'tB'] },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    rotulos: {
      calA: 'régua, marca de 80 cm', calB: 'régua, marca de 10 cm', quadril: 'centro da cabeça femoral', joelhoF: 'centro da incisura intercondilar', joelhoT: 'sulco entre as espinhas tibiais', tornozelo: 'centro do tornozelo',
      condM: 'côndilo medial', condL: 'côndilo lateral', platM: 'planalto, borda medial', platL: 'planalto, borda lateral',
      fA: 'diáfise do fêmur, proximal', fB: 'diáfise do fêmur, distal', tA: 'diáfise da tíbia, proximal', tB: 'diáfise da tíbia, distal',
      corteA: 'corte, entrada', corteB: 'corte, cortical oposta', aca: 'ACA (eixo do giro)',
    },
    linhas: [['calA', 'calB', COR.calib], ['condM', 'condL', COR.marco], ['platM', 'platL', COR.marco], ['fA', 'fB', COR.marco], ['tA', 'tB', COR.marco]],
    medidas: medidasCora, extras: extrasCora, opcoes: { eixos: 0 }, implante: IMPL_CORA, rotImplante: 'Osteotomia',
    avisoImplante: 'Simulação educacional na AP. Alinhar os eixos femoral e tibial não define o alvo nem o local de uma osteotomia.',
    controlesMarcar: (o, set) => <SegP cheio pergunta="Quais eixos usar?" opcoes={[{ v: 0, r: 'Mecânicos' }, { v: 1, r: 'Anatômicos' }]} valor={o.eixos ?? 0} aoMudar={(v) => set({ ...o, eixos: v })} />,
    panoramica: (p, e) => ({ joelho: focoJoelho(membro(p)), medida: focoMedida(membro(p), e.marcos.map(id => p[id])) }),
    focoConferir: 'tudo',
    curto: (t) => t.replace('Eixo do fêmur', 'Fêmur').replace('Eixo da tíbia', 'Tíbia').replace('Linhas articulares', 'Articulares'),
    comparar: { href: '#/osteotomia', rot: 'Abrir a osteotomia pela linha de carga (Miniaci)' },
  },
}

export const TITULO_CORA: Record<string, string> = { cora: 'Deformidade: CORA' }
