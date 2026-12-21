/**
 * A silhueta do corpo com a região marcada (Etapa C, 04/12/2026): no cartão de abertura, enquanto a região monta, e
 * em miniatura no menu de regiões. Desenho próprio, feito de traços grossos e redondos; o corpo está de frente, então
 * o lado direito do paciente fica à esquerda de quem olha (as regiões são do lado direito).
 */

/** Onde fica cada região na silhueta (viewBox 0 0 100 200) e o tamanho da marca. */
const PONTOS: Record<string, { x: number; y: number; r: number }> = {
  ombro: { x: 33, y: 42, r: 7 },
  cotovelo: { x: 25, y: 72, r: 6 },
  punho: { x: 21, y: 100, r: 6 },
  mao: { x: 20, y: 108, r: 6 },
  coxa: { x: 42, y: 122, r: 8 },
  perna: { x: 40, y: 166, r: 7 },
  pe: { x: 40, y: 193, r: 6 },
  quadril: { x: 40, y: 99, r: 7 },
  'quadril-bebe': { x: 40, y: 99, r: 7 },
  joelho: { x: 41, y: 146, r: 7 },
  tornozelo: { x: 40, y: 186, r: 6 },
  pescoco: { x: 50, y: 33, r: 6 },
  abdome: { x: 50, y: 70, r: 11 },
  pelve: { x: 50, y: 94, r: 9 },
  efast: { x: 50, y: 64, r: 16 },
  obstetricia: { x: 50, y: 80, r: 12 },
}

export function SilhuetaDaRegiao({ id, grande = false }: { id: string; grande?: boolean }) {
  const p = PONTOS[id] ?? PONTOS.ombro
  const gravida = id === 'obstetricia'
  return (
    <svg className={`us-silhueta${grande ? ' us-silhueta--grande' : ''}`} viewBox="0 0 100 200" aria-hidden="true" focusable="false">
      <g className="us-silhueta__corpo" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="50" cy="17" r="11" />
        <path d="M50 26 V36" strokeWidth="9" fill="none" />
        <path d={gravida ? 'M33 38 Q50 34 67 38 L68 62 Q78 80 66 96 L64 102 L36 102 Q34 88 32 70 Z' : 'M33 38 Q50 34 67 38 L68 70 Q66 88 64 102 L36 102 Q34 88 32 70 Z'} />
        <path d="M35 41 L26 72 L21 100" strokeWidth="9" fill="none" />
        <path d="M65 41 L74 72 L79 100" strokeWidth="9" fill="none" />
        <path d="M43 100 L41 146 L40 188" strokeWidth="12" fill="none" />
        <path d="M57 100 L59 146 L60 188" strokeWidth="12" fill="none" />
      </g>
      <circle className="us-silhueta__halo" cx={p.x} cy={p.y} r={p.r * 1.9} />
      <circle className="us-silhueta__marca" cx={p.x} cy={p.y} r={p.r} />
    </svg>
  )
}
