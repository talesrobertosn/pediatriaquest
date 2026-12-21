import { posicionarRotulos, reguaDoVisor } from './regua'
import { Etiqueta, MOLDE } from '../VisorSvg'
import './legendaImplante.css'

type EscalaRegua = 'medida' | 'estimada' | 'exemplo'

export function ReguaImplante({ mmPx, zoom, escala }: { mmPx: number; zoom: number; escala: EscalaRegua }) {
  const r = reguaDoVisor(mmPx, zoom)
  if (!r) return null
  return <span className="imp-regua">
    <i aria-hidden="true" style={{ width: r.largura }} />
    {r.mm.toLocaleString('pt-BR', { maximumSignificantDigits: 3 })} mm{escala === 'exemplo' ? ' de exemplo' : escala === 'estimada' ? ' (escala estimada)' : ''}
  </span>
}

export function LegendaAtq({ cupula, haste, vizinhos, mmPx, zoom, escala }: {
  cupula?: string; haste?: string; vizinhos: boolean; mmPx: number; zoom: number; escala: EscalaRegua
}) {
  if (!cupula && !haste) return null
  return <div className="imp-legenda" role="group" aria-label="Tamanhos no desenho">
    {cupula && <span style={{ color: MOLDE.ciano }}>Cúpula · {cupula}</span>}
    {haste && <span style={{ color: MOLDE.ambar }}>Haste · tam. {haste}</span>}
    {vizinhos && <span>Tracejado · tamanhos vizinhos</span>}
    <ReguaImplante mmPx={mmPx} zoom={zoom} escala={escala} />
    <span>referência: sem fonte cadastrada</span>
  </div>
}

export function RotulosParafusos({ pontas, k, largura, altura }: {
  pontas: Parameters<typeof posicionarRotulos>[0]; k: number; largura: number; altura: number
}) {
  return <g className="c-rot">{posicionarRotulos(pontas, k, largura, altura).map(t => <g key={t.id}>
    <line x1={t.p.x} y1={t.p.y} x2={t.x + (t.esquerda ? 3 : -3) * k} y2={t.y} stroke={MOLDE.ciano} strokeWidth={k} />
    <Etiqueta referencia="sem" k={k} cor={MOLDE.ciano} fim={t.esquerda} p={{ x: t.x, y: t.y + 4 * k }}>{t.id} · {t.mm} mm</Etiqueta>
  </g>)}</g>
}
