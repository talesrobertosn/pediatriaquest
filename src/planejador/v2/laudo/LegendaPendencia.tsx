import { legendaPendente } from './disporEtiquetas'

export function LegendaPendencia({ k }: { k: number }) {
  return <text data-legenda="" visibility="hidden" className="c-rot" fontSize={12 * k} fill="#fff" stroke="#0b0c0d" strokeWidth={3.2 * k} paintOrder="stroke" fontWeight={650} fontFamily="system-ui, sans-serif" style={{ pointerEvents: 'none' }}>{legendaPendente}</text>
}
