/**
 * Rodada 18: quadril infantil na AP da bacia (displasia do desenvolvimento): índice acetabular, linhas de Hilgenreiner
 * e Perkin com o quadrante, e o índice de migração de Reimers, dos dois lados. Só interface e desenho: toda medida
 * vem do núcleo (nucleo/quadrilInfantil). Referências com a fonte e o selo "conferir"; a gradação de Tönnis da
 * luxação aparece só como ajuda (a pessoa escolhe; o app não classifica nem indica tratamento).
 *
 * Radiografia real do Wikimedia Commons (registro em docs/planejador/ORIGEM-IMAGENS.md): displasia grave à direita
 * (esquerda da imagem). Ângulos e % não dependem da escala: Calibrar é opcional. Pontos de partida postos olhando a
 * imagem ampliada e com contraste realçado; o teto displásico tem a borda lateral pouco nítida: conferir.
 */
import { esc, medio, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { REFERENCIAS_QUADRIL_INFANTIL, anguloSouthwick, diferencaKlein, indiceAcetabular, linhaDeKlein, migracaoReimers, quadrantePerkin, type Quadrante } from '../../nucleo/quadrilInfantil'
import { ativo } from '../../ativos'
import type { Medida } from '../Tela'
import { Traco } from '../VisorSvg'
import { aj } from '../ajuda'
import { COR, f1 } from '../joelho/comum'
import laudoQuadril from '../../../../docs/planejador/conteudo/laudo/quadril-infantil.json'
import type { Config, Opcoes } from './Fratura'
import type { Incidencia } from '../catalogo/entrega'
import { alertaMigracao, AVISO_IA, AVISO_KLEIN, AVISO_PC, AVISO_PERFIL, VIGILANCIA_PC } from '../laudo/criteriosQuadrilInfantil'

const R = REFERENCIAS_QUADRIL_INFANTIL
const ajQ = (id: string) => aj('quadril-infantil', id)
const g = (v: number) => (Number.isFinite(v) ? f1(v) : '—')
const QUAD: Record<Quadrante, string> = { inferomedial: 'inferomedial', inferolateral: 'inferolateral', superomedial: 'superomedial', superolateral: 'superolateral' }
// Tachdjian, p. 438. As médias não são cortes diagnósticos por idade.
const IA = laudoQuadril.medidas['indice-acetabular']
const medias = IA.mediasPorIdade
const escolherIdade: Config['controlesMarcar'] = (o, set) => <label className="v-campo">
  Idade no exame
  <select style={{ minWidth: 0, maxWidth: '60%' }} value={o.idadeIA ?? 0} onChange={e => set({ ...o, idadeIA: Number(e.target.value) })}>
    <option value={0}>Outra ou desconhecida</option>
    {medias.map((m, i) => <option key={m.idade} value={i + 1}>{m.idade}</option>)}
  </select>
</label>
const FAIXA_IA = R.indiceAcetabularGraus.faixas.map((f) => `${String(f.media).replace('.', ',')}° ${f.idade}`).join(', ')

const W = 1360
const H = 1029
const INICIAL: Record<string, Vec> = {
  calA: vec(40, 1000), calB: vec(200, 1000),
  triD: vec(419, 544), triE: vec(944, 563), tetoD: vec(378, 509), tetoE: vec(1123, 499),
  // lado direito sem núcleo nítido: bordas da metáfise; lado esquerdo: núcleo da cabeça
  cdM: vec(315, 580), cdL: vec(165, 575), ceM: vec(1037, 627), ceL: vec(1138, 625),
}

/** um ponto do lado caudal de Hilgenreiner: o teto fica sempre acima da trirradiada, então o oposto dele é caudal */
const caudal = (tri: Vec, teto: Vec) => vec(2 * tri.x - teto.x, 2 * tri.y - teto.y)

function lado(p: Record<string, Vec>, d: boolean, nucleo: boolean) {
  const [tri, outra, teto, m, l] = d ? [p.triD, p.triE, p.tetoD, p.cdM, p.cdL] : [p.triE, p.triD, p.tetoE, p.ceM, p.ceL]
  return {
    ia: indiceAcetabular(tri, outra, teto),
    reimers: nucleo ? migracaoReimers(tri, outra, teto, m, l) : NaN,
    quad: quadrantePerkin(medio(m, l), tri, outra, teto, caudal(tri, teto)),
  }
}

const DDH = { nucleoD: 0, nucleoE: 1 }
const PERTHES = { nucleoD: 1, nucleoE: 1 }

function medidas(p: Record<string, Vec>, o: Opcoes): Medida[] {
  const d = lado(p, true, o.nucleoD === 1)
  const e = lado(p, false, o.nucleoE === 1)
  const media = medias[(o.idadeIA ?? 0) - 1]
  const iaM = (x: number, nome: string): Medida => ({
    rot: `Índice acetabular ${nome}`, val: g(x), un: '°', destaque: true, ajuda: ajQ('indice-acetabular'),
    nota: media ? `${media.idade} · média ${g(media.media)}°` : 'Sem média para a idade', mais: `Médias de ${FAIXA_IA} (Tachdjian, p. 438). ${AVISO_IA} · conferir`,
  })
  const reM = (x: number, nome: string): Medida => ({
    rot: `Reimers ${nome}`, val: g(x), un: '%', ajuda: ajQ('reimers'), atencao: alertaMigracao(x, o.pc === 1),
    nota: !Number.isFinite(x) ? 'Requer núcleo visível' : alertaMigracao(x, o.pc === 1) ? 'Acima de 30% na vigilância da paralisia cerebral' : 'Parte lateral a Perkin',
    mais: `${AVISO_PC} · conferir`,
  })
  const quM = (q: Quadrante | null, nome: string, nucleo: number): Medida => ({
    rot: `Quadrante ${nome} (${nucleo === 1 ? 'núcleo' : 'ponto H'})`, val: q ? QUAD[q] : '—', un: '', ajuda: ajQ('perkin'),
    nota: nucleo === 1 ? 'Centro estimado do núcleo' : 'Ponto H da metáfise',
    mais: 'O ponto H é o meio da borda superior da metáfise. Tönnis requer núcleo visível (Narayanan, figs. 1–2) · conferir',
  })
  const dif = d.ia - e.ia
  return [
    iaM(d.ia, 'direito'), iaM(e.ia, 'esquerdo'),
    { rot: 'Diferença D − E', val: Number.isFinite(dif) ? `${dif > 0 ? '+' : ''}${f1(dif)}` : '—', un: '°', nota: 'índice acetabular, entre os lados' },
    quM(d.quad, 'direito', o.nucleoD), quM(e.quad, 'esquerdo', o.nucleoE),
    reM(d.reimers, 'direito'), reM(e.reimers, 'esquerdo'),
  ]
}

const controlesAP: Config['controlesMarcar'] = (o, set, propria) => <>
  {escolherIdade(o, set, propria)}
  <p className="v-nota">Use AP de bacia com os dois quadris, forames obturatórios simétricos e fêmures em posição neutra. {AVISO_IA}</p>
  {propria ? <div className="v-bloco">
    <h3>Marque onde vê o núcleo ossificado</h3>
    {['D', 'E'].map(l => <label key={l} className="v-campo">
      <input type="checkbox" checked={o['nucleo' + l] === 1} onChange={ev => set({ ...o, ['nucleo' + l]: Number(ev.target.checked) })} />
      Núcleo {l === 'D' ? 'direito' : 'esquerdo'} visível
    </label>)}
    <p className="v-nota">Sem núcleo, marque as pontas da borda superior da metáfise para localizar o ponto H. Reimers fica indisponível nesse lado.</p>
    <label className="v-campo"><input type="checkbox" checked={o.pc === 1} onChange={ev => set({ ...o, pc: Number(ev.target.checked) })} />Vigilância na paralisia cerebral</label>
    {o.pc === 1 && <p className="v-aviso">Com migração acima de 30% ou abdução abaixo de 30°, a <a href={VIGILANCIA_PC.fonte.url} target="_blank" rel="noreferrer">AACPDM</a> orienta encaminhar à ortopedia pediátrica. Em arco gótico, a referência muda. Use o meio do arco para Perkin e repita o índice acetabular com a borda óssea. {AVISO_PC} · conferir</p>}
  </div> : <p className="v-nota">{o.nucleoD === 1 ? 'O núcleo direito está fragmentado. Confira se as extremidades estão nítidas.' : 'À direita, o núcleo não está nítido. As marcas mostram a metáfise. Não calcule Reimers nem gradue Tönnis nesse lado.'}</p>}
</>

function extras(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  if (p.triE.x === p.triD.x && p.triE.y === p.triD.y) return null
  const u = unit(sub(p.triE, p.triD))
  const n = vec(-u.y, u.x)
  const l = Math.hypot(W, H)
  // Hilgenreiner na largura toda; Perkin perpendicular pela borda de cada teto
  const h1 = soma(p.triD, esc(u, -l)), h2 = soma(p.triD, esc(u, l))
  const perk = (t: Vec): [Vec, Vec] => [soma(t, esc(n, -260)), soma(t, esc(n, 360))]
  const [pd1, pd2] = perk(p.tetoD)
  const [pe1, pe2] = perk(p.tetoE)
  const verPerkin = passo !== 'marcar' || etapa !== 'Hilgenreiner'
  return <>
    <Traco a={h1} b={h2} k={k} cor="#ffffff" larg={1} tracejado />
    {verPerkin && <><Traco a={pd1} b={pd2} k={k} cor={COR.eixo} larg={1} tracejado /><Traco a={pe1} b={pe2} k={k} cor={COR.eixo} larg={1} tracejado /></>}
  </>
}

const CLASS = [
  { nome: 'Tönnis (luxação)', ajuda: ajQ('perkin'), pergunta: 'Só no lado com núcleo visível. Compare seu centro com Perkin e a altura da borda lateral do teto.', opcoes: [
    { v: 'Grau 1', criterio: 'núcleo medial à linha de Perkin' },
    { v: 'Grau 2', criterio: 'lateral a Perkin, abaixo da borda lateral do teto' },
    { v: 'Grau 3', criterio: 'na altura da borda lateral do teto' },
    { v: 'Grau 4', criterio: 'acima da borda lateral do teto' }] },
]

const CRED = 'Radiografia: OrthoPat, "Rö-schwere HD-re", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0'

export const CFG_QUADRIL_INFANTIL: Record<string, Config> = {
  'quadril-infantil': {
    rota: 'quadril-infantil', largura: W, altura: H, inicial: INICIAL, versao: 'n18-ddh',
    credito: 'RX: OrthoPat, Wikimedia Commons, CC BY-SA 3.0', creditoLongo: `${CRED}; ampliada 1,6× e com desenho por cima, sob a mesma licença`,
    imagens: [{ url: ativo('casos/quadril-infantil-ddh-ap.jpg'), x: 0, w: W, h: H }],
    etapas: [
      { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido (opcional: ângulos e % não precisam).', marcos: ['calA', 'calB'] },
      { titulo: 'Hilgenreiner', acao: 'Na AP da bacia, marque o topo de cada cartilagem trirradiada, junto ao ílio.', marcos: ['triD', 'triE'] },
      { titulo: 'Teto', acao: 'A borda lateral do teto ossificado, de cada lado. Perkin sai daí.', marcos: ['tetoD', 'tetoE'] },
      { titulo: 'Cabeça direita', acao: 'Sem núcleo nítido, marque os extremos da borda superior da metáfise.', marcos: ['cdM', 'cdL'] },
      { titulo: 'Cabeça esquerda', acao: 'Bordas medial e lateral do núcleo da cabeça.', marcos: ['ceM', 'ceL'] },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    rotulos: { triD: 'trirradiada direita', triE: 'trirradiada esquerda', tetoD: 'teto direito, borda lateral', tetoE: 'teto esquerdo, borda lateral',
      cdM: 'cabeça direita, borda medial', cdL: 'cabeça direita, borda lateral', ceM: 'cabeça esquerda, borda medial', ceL: 'cabeça esquerda, borda lateral' },
    linhas: [['calA', 'calB', COR.calib], ['triD', 'tetoD', COR.marco], ['triE', 'tetoE', COR.marco], ['cdM', 'cdL', COR.traco], ['ceM', 'ceL', COR.traco]],
    medidas: (p, _m, _med, o = DDH) => medidas(p, o), opcoes: DDH, controlesMarcar: controlesAP, extras, classificacoes: CLASS,
    semMarcador: 'Sem régua: ângulos e porcentagens não dependem da escala.',
    orientacao: [{ p: vec(20, H - 20), texto: 'AP da bacia · criança · direita à esquerda da imagem' }],
    foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo === 'Cabeça direita' ? { x: 35, y: 280, w: 680, h: 570 } : e.titulo === 'Cabeça esquerda' ? { x: 660, y: 280, w: 680, h: 570 } : { x: 200, y: 300, w: 1060, h: 480 }),
    curto: (t) => t.replace('Hilgenreiner', 'Hilgenr.').replace('Cabeça direita', 'Cabeça D').replace('Cabeça esquerda', 'Cabeça E'),
    comparar: { href: '#/quadril-infantil?caso=perthes', rot: 'Ver um Perthes real (mesmas linhas)' },
  },
}

/* ======================================================================================================
   PERTHES (rodada 19): mesma AP da bacia e as mesmas linhas; Herring, Catterall e Waldenström só como ajuda.
   Caso real: Hellerhoff, "Morbus Perthes rechts 6W - CR ap - 001" (fragmentação à direita = esquerda da imagem).
   ====================================================================================================== */
const PW = 1560
const PH = 1223
const P_INICIAL: Record<string, Vec> = {
  calA: vec(40, 1190), calB: vec(200, 1190),
  triD: vec(420, 640), triE: vec(1130, 640), tetoD: vec(258, 585), tetoE: vec(1300, 549),
  cdM: vec(392, 676), cdL: vec(252, 662), ceM: vec(1170, 636), ceL: vec(1340, 668),
}
const CLASS_PERTHES = [
  { nome: 'Waldenström', ajuda: ajQ('perthes'), pergunta: 'Pela aparência do núcleo da cabeça na AP.', opcoes: [
    { v: 'Inicial', criterio: 'núcleo denso e menor, espaço medial alargado' },
    { v: 'Fragmentação', criterio: 'núcleo em fragmentos, áreas claras' },
    { v: 'Reossificação', criterio: 'osso novo voltando da periferia' },
    { v: 'Residual', criterio: 'cabeça remodelada, forma final' }] },
  { nome: 'Herring', ajuda: ajQ('herring'), pergunta: 'Pela altura do pilar lateral (terço lateral do núcleo) na fragmentação, contra o outro lado.', opcoes: [
    { v: 'A', criterio: 'pilar com altura normal' },
    { v: 'B', criterio: 'pilar com mais de 50% da altura' },
    { v: 'B/C', criterio: 'pilar muito estreito ou pouco ossificado com mais de 50%, ou deprimido com exatamente 50%' },
    { v: 'C', criterio: 'pilar com menos de 50% da altura' }] },
  { nome: 'Catterall', ajuda: ajQ('herring'), pergunta: 'Pela parte da cabeça comprometida, na AP e no perfil.', opcoes: [
    { v: 'I', criterio: 'só a parte anterior' },
    { v: 'II', criterio: 'anterior, com sequestro central' },
    { v: 'III', criterio: 'quase toda; só um pouco poupado' },
    { v: 'IV', criterio: 'a cabeça inteira' }] },
]
const CRED_P = 'Radiografia: Hellerhoff, "Morbus Perthes rechts 6W - CR ap - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0'

/* ======================================================================================================
   EPIFISIÓLISE (rodada 19): Southwick no perfil. Klein exige uma AP bilateral própria.
   Caso real: Mikir (en.wikipedia), "SCFE FROG B&W", domínio público; perfil de rã de um quadril com escorregamento.
   As linhas finas de lápis do filme foram apagadas (eram a própria linha de Klein).
   ====================================================================================================== */
const EW = 1536
const EH = 1152
const E_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1110), calB: vec(285, 1110),
  fiseA: vec(800, 348), fiseB: vec(575, 700), diafA: vec(1075, 920), diafB: vec(1500, 1010),
}
const RS = R.southwickGraus
function medidasEpif(p: Record<string, Vec>): Medida[] {
  const s = anguloSouthwick(p.diafA, p.diafB, p.fiseA, p.fiseB)
  return [{ rot: 'Cabeça e diáfise · perfil', val: g(s), un: '°', destaque: true, ajuda: ajQ('southwick'),
    nota: 'Ângulo isolado, sem graduação', mais: 'Para Southwick, subtraia o ângulo do lado sadio em perfil equivalente. Variação entre observadores de ±8,80° (Green, 2009) · conferir' }]
}
function extrasEpif(p: Record<string, Vec>, _mmPx: number, k: number) {
  if (p.fiseA.x === p.fiseB.x && p.fiseA.y === p.fiseB.y) return null
  const f = unit(sub(p.fiseB, p.fiseA))
  const m = medio(p.fiseA, p.fiseB)
  return <>
    <Traco a={soma(m, esc(vec(-f.y, f.x), -600))} b={soma(m, esc(vec(-f.y, f.x), 600))} k={k} cor={COR.eixo} larg={1} tracejado />
  </>
}
const orientacaoEpif = <p className="v-aviso">{AVISO_PERFIL}</p>
const CRED_E = 'Radiografia: Mikir (en.wikipedia), "SCFE FROG B&W", Wikimedia Commons (commons.wikimedia.org), domínio público'

CFG_QUADRIL_INFANTIL['quadril-infantil:perthes'] = {
  rota: 'quadril-infantil', largura: PW, altura: PH, inicial: P_INICIAL, versao: 'r19',
  credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', creditoLongo: `${CRED_P}; ampliada 1,2× e com desenho por cima, sob a mesma licença`,
  imagens: [{ url: ativo('casos/quadril-infantil-perthes-ap.jpg'), x: 0, w: PW, h: PH }],
  etapas: [
    { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido (opcional: ângulos e % não precisam).', marcos: ['calA', 'calB'] },
    { titulo: 'Hilgenreiner', acao: 'Na AP da bacia, marque o topo de cada cartilagem trirradiada, junto ao ílio.', marcos: ['triD', 'triE'] },
    { titulo: 'Teto', acao: 'A borda lateral do teto, de cada lado. Perkin sai daí.', marcos: ['tetoD', 'tetoE'] },
    { titulo: 'Cabeça direita', acao: 'Bordas medial e lateral do núcleo, mesmo fragmentado.', marcos: ['cdM', 'cdL'] },
    { titulo: 'Cabeça esquerda', acao: 'Bordas medial e lateral do núcleo da cabeça.', marcos: ['ceM', 'ceL'] },
    { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
  ],
  rotulos: CFG_QUADRIL_INFANTIL['quadril-infantil'].rotulos,
  linhas: CFG_QUADRIL_INFANTIL['quadril-infantil'].linhas,
  medidas: (p, _m, _med, o = PERTHES) => medidas(p, o), opcoes: PERTHES, controlesMarcar: controlesAP, extras, classificacoes: CLASS_PERTHES,
  semMarcador: 'Sem régua: ângulos e porcentagens não dependem da escala.',
  orientacao: [{ p: vec(20, PH - 20), texto: 'AP da bacia · 6 anos · direita à esquerda da imagem' }],
  foco: (e) => (e.titulo === 'Calibrar' ? undefined : e.titulo === 'Cabeça direita' ? { x: 20, y: 350, w: 740, h: 560 } : e.titulo === 'Cabeça esquerda' ? { x: 800, y: 350, w: 740, h: 560 } : { x: 120, y: 420, w: 1360, h: 420 }),
  curto: CFG_QUADRIL_INFANTIL['quadril-infantil'].curto,
  comparar: { href: '#/quadril-infantil?caso=epifisiolise', rot: 'Ver uma epifisiólise real (Southwick)' },
}

CFG_QUADRIL_INFANTIL['quadril-infantil:epifisiolise'] = {
  rota: 'quadril-infantil', largura: EW, altura: EH, inicial: E_INICIAL, versao: 'n18-perfil',
  credito: 'RX: Mikir, Wikimedia Commons, domínio público', creditoLongo: `${CRED_E}; linhas de lápis do filme apagadas, ampliada 1,5× e com desenho por cima`,
  imagens: [{ url: ativo('casos/quadril-infantil-epifisiolise.jpg'), x: 0, w: EW, h: EH }],
  etapas: [
    { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido (opcional: o ângulo não precisa).', marcos: ['calA', 'calB'] },
    { titulo: 'Fise', acao: 'No perfil de rã, una as margens anterior e posterior da fise.', marcos: ['fiseA', 'fiseB'] },
    { titulo: 'Diáfise', acao: 'Marque dois centros da diáfise, afastados entre si, entre as corticais.', marcos: ['diafA', 'diafB'] },
    { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
  ],
  rotulos: { fiseA: 'fise, uma margem', fiseB: 'fise, margem oposta', diafA: 'diáfise, proximal', diafB: 'diáfise, distal' },
  linhas: [['calA', 'calB', COR.calib], ['fiseA', 'fiseB', COR.traco], ['diafA', 'diafB', COR.marco]],
  medidas: medidasEpif, extras: extrasEpif,
  controlesMarcar: () => <>{orientacaoEpif}<p className="v-nota">Use o perfil de rã de um quadril estável. A graduação depende da diferença para o lado sadio. O Tachdjian usa {RS.leve}° e {RS.grave}° (p. 582). A variação entre observadores foi de ±8,80° (Green, 2009). Para Klein, abra uma AP bilateral.</p></>,
  semMarcador: 'O ângulo dispensa calibração. A radiografia não tem marcador de escala.',
  orientacao: [{ p: vec(20, EH - 20), texto: 'Perfil de rã · quadril com escorregamento' }],
  foco: (e) => e.titulo === 'Calibrar' ? undefined : { x: 230, y: 70, w: 1306, h: 1082 },
  curto: (t) => t,
  comparar: { href: '#/quadril-infantil?caso=perthes', rot: 'Ver um Perthes real (pilar lateral)' },
}

export const TITULO_QUADRIL_INFANTIL: Record<string, string> = { 'quadril-infantil': 'Quadril infantil · displasia (AP da bacia)', 'quadril-infantil:perthes': 'Quadril infantil · Perthes (AP da bacia)', 'quadril-infantil:epifisiolise': 'Quadril infantil · epifisiólise (AP para Klein e perfil para Southwick)' }

export const VISTAS_EPIFISE: { v: Incidencia; r: string }[] = [
  { v: 'ap', r: 'AP bilateral · Klein' }, { v: 'perfil', r: 'Perfil de rã · Southwick' },
]

const marcosKlein = ['coloA', 'coloB', 'dentro', 'epif']
const lados = ['D', 'E']
const nomeLado = (l: string) => l === 'D' ? 'direito' : 'esquerdo'

function medidasKlein(p: Record<string, Vec>, escala: number, medido: boolean): Medida[] {
  const mm = medido ? escala : NaN
  const [d, e] = lados.map(l => linhaDeKlein(p['coloA' + l], p['coloB' + l], p['dentro' + l], p['epif' + l], mm))
  const dif = diferencaKlein(d.mm, e.mm)
  const sinal = (x: number) => !Number.isFinite(x) ? '—' : x > 0 ? 'corta' : 'não corta'
  return [
    { rot: 'Klein direito', val: sinal(d.px), un: '', nota: 'Tangente na AP' },
    { rot: 'Klein esquerdo', val: sinal(e.px), un: '', nota: 'Tangente na AP' },
    { rot: 'Diferença de Klein', val: g(dif), un: 'mm', destaque: true, ajuda: ajQ('klein'),
      nota: Number.isFinite(dif) ? 'Diferença das larguras laterais' : 'Confira as linhas e calibre a AP',
      mais: `${R.kleinDiferencaMm.fonte}. ${AVISO_KLEIN} · conferir` },
  ]
}

/** Só na imagem carregada. O perfil da aula não oferece gabarito para a AP bilateral. */
export function configurarInfantil(c: Config, incidencia?: Incidencia): Config {
  if (!c.inicial.fiseA) {
    return { ...c, opcoes: { nucleoD: 0, nucleoE: 0, pc: 0 },
      etapas: c.etapas.map(e => e.titulo.startsWith('Cabeça') ? { ...e,
        acao: 'Se o núcleo for visível, confirme abaixo e marque seus extremos. Sem núcleo, use a borda superior da metáfise.' } : e) }
  }
  if (incidencia !== 'ap') return c
  // O arraste exige todas as chaves, mas numa imagem própria nenhum destes pontos nasce confirmado.
  const vazios = Object.fromEntries(lados.flatMap(l => marcosKlein.map(id => [id + l, vec(0, 0)])))
  return {
    ...c, inicial: { calA: c.inicial.calA, calB: c.inicial.calB, ...vazios }, foco: undefined,
    etapas: [
      { titulo: 'Calibrar', acao: 'Use um marcador de tamanho conhecido para comparar os lados em mm.', marcos: ['calA', 'calB'] },
      ...lados.flatMap(l => [
        { titulo: `Colo ${nomeLado(l)}`, acao: 'Marque dois pontos da cortical superior do colo e outro no interior do colo.', vista: 'AP', marcos: ['coloA' + l, 'coloB' + l, 'dentro' + l] },
        { titulo: `Epífise ${l}`, acao: 'Marque o extremo da epífise na perpendicular à linha, no sentido oposto ao interior do colo.', vista: 'AP', marcos: ['epif' + l] },
      ]),
      { titulo: 'Conferir', acao: 'Compare as linhas de Klein.', marcos: [] },
    ],
    rotulos: Object.fromEntries(lados.flatMap(l => [
      ['coloA' + l, `colo ${l}, cortical superior perto da fise`], ['coloB' + l, `colo ${l}, cortical superior perto do trocânter`],
      ['dentro' + l, `interior do colo ${l}`], ['epif' + l, `epífise ${l}, extremo lateral à linha`],
    ])),
    linhas: [['calA', 'calB', COR.calib], ['coloAD', 'coloBD', COR.marco], ['coloAE', 'coloBE', COR.marco]],
    medidas: medidasKlein,
    extras: (p, _m, k) => <>{lados.map(l => {
      const a = p['coloA' + l], b = p['coloB' + l]
      if (a.x === b.x && a.y === b.y) return null
      const u = unit(sub(b, a))
      const t = Math.hypot(c.largura, c.altura)
      return <Traco key={l} a={soma(a, esc(u, -t))} b={soma(b, esc(u, t))} k={k} cor={COR.eixo} larg={1.2} tracejado />
    })}</>,
    controlesMarcar: () => <>{orientacaoEpif}<p className="v-nota">Use os dois quadris na mesma AP calibrada. Confira o lado pelo marcador. {AVISO_KLEIN}</p></>,
  }
}
