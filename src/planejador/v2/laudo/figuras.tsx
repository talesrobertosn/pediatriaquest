/**
 * Figuras das classes dos seletores "escolha pela imagem" do laudo (Tales, 15/12/2026): cada classe mostra como ela é.
 * Primeiro vale a ilustração ou a radiografia do livro de radiologia (Greenspan, recortada em
 * planejador/public/classificacoes/); onde o livro não traz a classe, um esquema nosso em SVG, rotulado
 * "esquema OrtoQuestões, baseado em [fonte do critério]". Procedência de cada arquivo: docs/planejador/ORIGEM-IMAGENS.md.
 */
import { useId, type ReactNode } from 'react'
import { ativo } from '../../ativos'

export type FiguraClasse =
  | { tipo: 'img'; arquivo: string; fonte: string }
  | { tipo: 'svg'; svg: (id: string) => ReactNode }

const G = 'Greenspan, Radiologia Ortopédica, 6ª ed.'
const livro = (pag: number, fig: string, nota = '') => `${G}, arquivo p. ${pag}, fig. ${fig}${nota ? ` (${nota})` : ''}`
const img = (arquivo: string, fonte: string): FiguraClasse => ({ tipo: 'img', arquivo: `classificacoes/greenspan-${arquivo}.webp`, fonte })

const LIVRO: Record<string, FiguraClasse> = {}
const lote = (def: string, pag: number, fig: string, pares: [string, string][], nota?: string) => {
  for (const [classe, arq] of pares) LIVRO[`${def}/${classe}`] = img(arq, livro(pag, fig, nota))
}
lote('garden', 556, '8.40', [['I', 'garden-I'], ['II', 'garden-II'], ['III', 'garden-III'], ['IV', 'garden-IV']], 'Garden, modificada')
lote('schatzker', 609, '9.27', ['I', 'II', 'III', 'IV', 'V', 'VI'].map((c) => [c, `schatzker-${c}`] as [string, string]), 'Schatzker, modificada')
lote('weber', 750, '10.62', ['A', 'B', 'C'].map((c) => [c, `weber-${c}`] as [string, string]), 'Weber')
lote('neer', 265, '5.32', [['1', 'neer-1'], ['2', 'neer-2'], ['3', 'neer-3'], ['4', 'neer-4']], 'Neer, quadro de quatro segmentos')
lote('hawkins', 770, '10.89', ['I', 'II', 'III'].map((c) => [c, `hawkins-${c}`] as [string, string]), 'Hawkins')
lote('rockwood', 315, '5.90', ['I', 'II', 'III', 'IV', 'V', 'VI'].map((c) => [c, `rockwood-${c}`] as [string, string]))
lote('bado', 377, '6.46', ['I', 'II', 'III', 'IV'].map((c) => [c, `bado-${c}`] as [string, string]), 'Bado, fratura-luxação de Monteggia')
lote('meyerding', 907, '11.87', [['I', 'meyerding-1'], ['II', 'meyerding-2'], ['III', 'meyerding-3'], ['IV', 'meyerding-4']], 'Meyerding')
lote('mayo', 367, '6.36', [['IA', 'mayo-IA'], ['IB', 'mayo-IB'], ['IIA', 'mayo-IIA'], ['IIB', 'mayo-IIB'], ['IIIA', 'mayo-IIIA']], 'olécrano, Horne e Tanzer')
LIVRO['ao-ota/A1'] = img('intertroc-duas', livro(560, '8.44', 'duas partes, linear'))
LIVRO['ao-ota/A2'] = img('intertroc-menor', livro(560, '8.44', 'cominuição do trocanter menor'))
LIVRO['ao-ota/A3'] = img('boyd-IV', livro(560, '8.45', 'Boyd e Griffin tipo IV, extensão subtrocantérica'))
LIVRO['estabilidade/estavel'] = LIVRO['ao-ota/A1']
LIVRO['estabilidade/instavel'] = img('intertroc-dois', livro(560, '8.44', 'cominuição dos dois trocanteres'))

/* ---------------- esquemas nossos (SVG 100×100) ---------------- */
const OSSO = { fill: '#efe9dc', stroke: '#6b7a7c', strokeWidth: 1.4, strokeLinejoin: 'round' as const }
const FRAT = { stroke: '#c4452b', strokeWidth: 2.4, strokeLinecap: 'round' as const, fill: 'none' }
const CHAVE = '#1F6B5A'
const REF = { stroke: CHAVE, strokeWidth: 1.2, strokeDasharray: '3 2.5', fill: 'none' }

/** fêmur proximal (AP, lado direito: cabeça para a direita da imagem) */
const FEMUR = 'M34,98 L34,66 Q33,54 29,47 Q25,42 26,33 Q26,23 36,22 Q43,22 46,34.7 L60,24.4 A14,14 0 1 1 69.4,37.2 L50,51.5 Q53,60 56,68 L56,98 Z'
const EIXO_COLO = { ax: 44, ay: 46, cx: 74, cy: 24 }

function Pauwels({ graus }: { graus: number }) {
  const id = useId(), r = (graus * Math.PI) / 180, P = { x: 59, y: 35 }
  const c = Math.cos(r), s = Math.sin(r)
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <clipPath id={id}><path d={FEMUR} /></clipPath>
    <path d={FEMUR} {...OSSO} />
    <line x1={36} x2={92} y1={P.y} y2={P.y} {...REF} />
    <line x1={P.x - 26 * c} y1={P.y - 26 * s} x2={P.x + 26 * c} y2={P.y + 26 * s} {...FRAT} clipPath={`url(#${id})`} />
    <path d={`M${P.x + 15},${P.y} A15,15 0 0 1 ${P.x + 15 * c},${P.y + 15 * s}`} fill="none" stroke={CHAVE} strokeWidth={1.4} />
  </svg>
}

function LocalizacaoColo({ t }: { t: number }) {
  const id = useId(), { ax, ay, cx, cy } = EIXO_COLO
  const Q = { x: ax + (cx - ax) * t, y: ay + (cy - ay) * t }, n = { x: 0.591, y: 0.806 }
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <clipPath id={id}><path d={FEMUR} /></clipPath>
    <path d={FEMUR} {...OSSO} />
    <line x1={Q.x - 18 * n.x} y1={Q.y - 18 * n.y} x2={Q.x + 18 * n.x} y2={Q.y + 18 * n.y} {...FRAT} clipPath={`url(#${id})`} />
  </svg>
}

function Hardy({ medialX }: { medialX: number }) {
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M42,2 L58,2 L60,42 Q69,49 67,59 Q61,70 50,70 Q39,70 33,59 Q31,49 40,42 Z" {...OSSO} />
    <path d="M38,88 Q50,84 62,88 L60,100 L40,100 Z" {...OSSO} />
    <ellipse cx={medialX} cy={77} rx={5.5} ry={7.5} fill="#cfe7df" stroke={CHAVE} strokeWidth={1.8} />
    <ellipse cx={medialX + 17} cy={77} rx={5.5} ry={7.5} {...OSSO} />
    <line x1={50} x2={50} y1={0} y2={100} {...REF} stroke="#c4452b" />
  </svg>
}

function Tonnis({ grau }: { grau: number }) {
  const folga = [5, 3.5, 2, 0.4][grau], R = 22
  const cab = grau === 3 ? { rx: 24, ry: 17.5 } : grau === 2 ? { rx: 22.5, ry: 20.5 } : { rx: 22, ry: 22 }
  const cy = 60
  const teto = (r: number) => `M${50 - r * Math.cos(0.45)},${cy - r * Math.sin(0.45)} A${r},${r} 0 0 1 ${50 + r * Math.cos(0.45)},${cy - r * Math.sin(0.45)}`
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M30,80 L24,100 M70,80 L76,100" stroke="#6b7a7c" strokeWidth={1.4} fill="none" />
    <ellipse cx={50} cy={cy} rx={cab.rx} ry={cab.ry} {...OSSO} />
    <path d={teto(R + folga + 1.5)} fill="none" stroke="#6b7a7c" strokeWidth={grau === 0 ? 2.4 : 4.4} strokeLinecap="round" />
    {grau >= 1 && <>
      <path d="M72,70 l6,2 l-3,5 Z M28,70 l-6,2 l3,5 Z M84,44 l-2,-6 l-5,3 Z" fill="#6b7a7c" />
    </>}
    {grau === 2 && <><circle cx={44} cy={52} r={3} fill="#fff" stroke="#6b7a7c" /><circle cx={58} cy={48} r={2.4} fill="#fff" stroke="#6b7a7c" /></>}
    {grau === 3 && <><circle cx={42} cy={54} r={5.5} fill="#fff" stroke="#6b7a7c" /><circle cx={60} cy={52} r={4.6} fill="#fff" stroke="#6b7a7c" /><circle cx={52} cy={70} r={3.4} fill="#fff" stroke="#6b7a7c" /></>}
  </svg>
}

/** tornozelo AP, fíbula à esquerda (lado lateral) */
const TIBIA = 'M44,0 L72,0 L72,42 Q74,52 76,62 L77,72 Q77,79 71,79 L67,74 L66,64 Q55,60 46,63 L44,56 Z'
const FIBULA = 'M28,0 L39,0 L39,50 L41,62 L41,74 Q40,82 33,82 Q27,80 27,70 L29,50 Z'
const TALO = 'M45,67 Q55,64 64,67 L64,80 Q64,92 56,95 L50,95 Q44,92 44,80 Z'
type Tr = [number, number][]
const linha = (p: Tr) => `M${p.map((q) => q.join(',')).join(' L')}`
function Tornozelo({ fib, med, ref, folga }: { fib?: Tr[]; med?: Tr[]; ref?: boolean; folga?: boolean }) {
  const a = useId(), b = useId()
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <clipPath id={a}><path d={FIBULA} /></clipPath><clipPath id={b}><path d={TIBIA} /></clipPath>
    <path d={FIBULA} {...OSSO} /><path d={TIBIA} {...OSSO} /><path d={TALO} {...OSSO} />
    {ref && <line x1={14} x2={90} y1={63} y2={63} {...REF} />}
    {fib?.map((p, i) => <path key={i} d={linha(p)} {...FRAT} clipPath={`url(#${a})`} />)}
    {med?.map((p, i) => <path key={i} d={linha(p)} {...FRAT} clipPath={`url(#${b})`} />)}
    {folga && <path d="M41.5,56 L44,56 M41.5,60 L44,60" stroke="#c4452b" strokeWidth={2} />}
  </svg>
}

/** rádio distal PA (lado radial à esquerda), partido em fragmentos que se deslocam */
const RADIO = 'M40,0 L62,0 L63,42 Q64,56 76,72 L78,82 L32,82 L33,72 Q38,56 39,42 Z'
function Cooney({ intra, desvio }: { intra: boolean; desvio: boolean }) {
  const p = useId(), r = useId(), u = useId()
  const cut = (id: string, d: string) => <clipPath id={id}><path d={d} /></clipPath>
  // proximal: acima da linha y=58 (só quando extra-articular ou com traço transverso); distais: radial e ulnar
  const proximal = intra && !desvio ? 'M0,0 L100,0 L100,100 L0,100 Z' : 'M0,0 L100,0 L100,58 L0,58 Z'
  const radial = intra ? (desvio ? 'M0,58 L57,58 L57,100 L0,100 Z' : '') : 'M0,58 L100,58 L100,100 L0,100 Z'
  const ulnar = intra && desvio ? 'M57,58 L100,58 L100,100 L57,100 Z' : ''
  const dx = desvio && !intra ? -5 : desvio ? -4 : 0, dy = desvio && !intra ? -1 : 0, rot = desvio && !intra ? -14 : desvio ? -9 : 0
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    {cut(p, proximal)}{radial && cut(r, radial)}{ulnar && cut(u, ulnar)}
    {intra && !desvio ? <path d={RADIO} {...OSSO} /> : <g clipPath={`url(#${p})`}><path d={RADIO} {...OSSO} /></g>}
    {radial && <g transform={`translate(${dx} ${dy}) rotate(${rot} 50 66)`}><g clipPath={`url(#${r})`}><path d={RADIO} {...OSSO} /></g></g>}
    {ulnar && <g transform={`translate(2 3)`}><g clipPath={`url(#${u})`}><path d={RADIO} {...OSSO} /></g></g>}
    {!desvio && !intra && <line x1={30} x2={72} y1={58} y2={58} {...FRAT} />}
    {!desvio && intra && <line x1={57} x2={57} y1={52} y2={80} {...FRAT} />}
    {desvio && !intra && <><line x1={28} x2={70} y1={58} y2={56} {...FRAT} /></>}
    {desvio && intra && <><line x1={28} x2={72} y1={58} y2={58} {...FRAT} /><line x1={57} x2={57} y1={59} y2={82} {...FRAT} /></>}
    <path d="M24,86 Q34,84 44,88 L42,98 L26,98 Z M52,86 Q62,84 76,88 L74,98 L54,98 Z" {...OSSO} />
  </svg>
}

/** quadril infantil: linhas de Hilgenreiner (horizontal) e Perkin (vertical) e o núcleo da cabeça */
function Quadrante({ q }: { q: 'inferomedial' | 'inferolateral' | 'superolateral' }) {
  const [nx, ny] = q === 'inferomedial' ? [58, 72] : q === 'inferolateral' ? [26, 74] : [26, 40]
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M70,60 Q52,52 40,46 L40,40 L96,40 L96,60 Z" fill="#efe9dc" stroke="#6b7a7c" strokeWidth={1.2} />
    <line x1={2} x2={98} y1={60} y2={60} {...REF} /><line x1={40} x2={40} y1={4} y2={98} {...REF} />
    <circle cx={nx} cy={ny} r={8} fill="#cfe7df" stroke={CHAVE} strokeWidth={1.8} />
    <path d={`M${nx - 12},${ny + 12} L${nx + 12},${ny + 12} L${nx + 12},${ny + 16} L${nx - 12},${ny + 16} Z`} {...OSSO} />
  </svg>
}

/** cotovelo de perfil (criança): ombro para cima, a frente para a direita */
function Gartland({ grau }: { grau: number }) {
  const rot = [0, 0, 20, 30][grau - 1] ?? 0, dx = grau >= 3 ? -8 : 0, dy = grau >= 3 ? -8 : 0
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M36,0 L60,0 L60,62 L36,62 Z" {...OSSO} />
    <g transform={`translate(${dx} ${dy}) rotate(${rot} 36 62)`}>
      <path d="M36,62 L60,62 Q70,70 70,82 Q64,95 52,95 Q38,95 34,84 Q32,72 36,62 Z" {...OSSO} />
      <circle cx={56} cy={84} r={8} fill="none" stroke="#6b7a7c" strokeWidth={1.2} />
    </g>
    <line x1={60} y1={0} x2={54} y2={100} {...REF} />
    {grau === 1 ? <line x1={36} x2={60} y1={62} y2={62} {...FRAT} strokeDasharray="2 3" /> : grau === 2 ? <line x1={60} x2={60} y1={62} y2={62} {...FRAT} /> : <line x1={36} x2={60} y1={62} y2={62} {...FRAT} />}
    {grau === 4 && <path d="M84,34 L84,50 M80,38 L84,32 L88,38 M80,46 L84,52 L88,46" stroke="#c4452b" strokeWidth={1.8} fill="none" strokeLinecap="round" />}
  </svg>
}

const ESQUEMAS: Record<string, FiguraClasse> = {}
const esq = (chave: string, svg: (id: string) => ReactNode) => { ESQUEMAS[chave] = { tipo: 'svg', svg } }
esq('sesamoides-hardy-clapham/1-3', () => <Hardy medialX={33} />)
esq('sesamoides-hardy-clapham/4', () => <Hardy medialX={50} />)
esq('sesamoides-hardy-clapham/5-7', () => <Hardy medialX={64} />)
esq('pauwels/I', () => <Pauwels graus={20} />)
esq('pauwels/II', () => <Pauwels graus={40} />)
esq('pauwels/III', () => <Pauwels graus={65} />)
esq('localizacao/subcapital', () => <LocalizacaoColo t={0.62} />)
esq('localizacao/transcervical', () => <LocalizacaoColo t={0.4} />)
esq('localizacao/basicervical', () => <LocalizacaoColo t={0.13} />)
for (const g of [0, 1, 2, 3]) esq(`tonnis-artrose/${g}`, () => <Tonnis grau={g} />)
esq('lauge-hansen/SA', () => <Tornozelo fib={[[[24, 72], [42, 72]]]} med={[[[65, 67], [75, 44]]]} />)
esq('lauge-hansen/SER', () => <Tornozelo fib={[[[25, 66], [42, 50]]]} med={[[[66, 74], [80, 72]]]} />)
esq('lauge-hansen/PA', () => <Tornozelo fib={[[[25, 42], [42, 48], [25, 53]]]} med={[[[64, 69], [80, 65]]]} />)
esq('lauge-hansen/PER', () => <Tornozelo fib={[[[26, 36], [42, 22]]]} med={[[[64, 69], [80, 65]]]} folga />)
esq('universal-cooney/I', () => <Cooney intra={false} desvio={false} />)
esq('universal-cooney/II', () => <Cooney intra={false} desvio />)
esq('universal-cooney/III', () => <Cooney intra desvio={false} />)
esq('universal-cooney/IV', () => <Cooney intra desvio />)
for (const q of ['inferomedial', 'inferolateral', 'superolateral'] as const) esq(`quadrante/${q}`, () => <Quadrante q={q} />)
for (const g of [1, 2, 3, 4]) esq(`gartland/${['I', 'II', 'III', 'IV'][g - 1]}`, () => <Gartland grau={g} />)

/** todas as chaves "classificação/classe" com figura (para o teste conferir contra os JSON do laudo) */
export const chavesDeFiguras = (): { chave: string; arquivo?: string }[] => [
  ...Object.entries(LIVRO).map(([chave, f]) => ({ chave, arquivo: f.tipo === 'img' ? f.arquivo : undefined })),
  ...Object.keys(ESQUEMAS).map((chave) => ({ chave })),
]

/** a figura da classe, ou null quando não há (nada é inventado: sem figura, só o nome e o critério) */
export function figuraDaClasse(defId: string, classeId: string): FiguraClasse | null {
  const k = `${defId}/${classeId}`
  return LIVRO[k] ?? ESQUEMAS[k] ?? null
}

/** "Fonte" sob a figura: do livro, ou "esquema OrtoQuestões, baseado em [fonte do critério]" */
export function fonteDaFigura(f: FiguraClasse, fonteCriterio: string): string {
  return f.tipo === 'img' ? f.fonte : `Esquema OrtoQuestões, baseado em ${fonteCriterio}`
}

export function Figura({ f, alt }: { f: FiguraClasse; alt: string }) {
  const id = useId()
  return f.tipo === 'img'
    ? <img className="l-fig-img" src={ativo(f.arquivo)} alt={alt} loading="lazy" decoding="async" />
    : <span className="l-fig-svg" role="img" aria-label={alt}>{f.svg(id)}</span>
}
