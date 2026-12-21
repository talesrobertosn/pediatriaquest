/**
 * Marca do OrtoQuestões Surgical Planner: o ladrilho das alternativas (símbolo oficial do
 * OrtoQuestões, mesmo desenho do favicon) seguido do nome do produto. Clicar volta ao início.
 */
export function Ladrilho({ tamanho = 28 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7.7" fill="#14655E" />
      <g transform="scale(.32)">
        <g fill="#F6EEDB" opacity=".5">
          <circle cx="30" cy="30" r="6.5" /><rect x="43" y="25.5" width="34" height="9" rx="4.5" />
          <circle cx="30" cy="70" r="6.5" /><rect x="43" y="65.5" width="26" height="9" rx="4.5" />
        </g>
        <circle cx="30" cy="50" r="9" fill="#F4CF7C" /><rect x="43" y="45" width="40" height="10" rx="5" fill="#F4CF7C" />
        <path d="M25.8 50.2l2.9 3 5.6-6" fill="none" stroke="#14655E" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

export function Marca({ modulo }: { modulo?: string }) {
  return (
    <a className="marca-sp" href="#/" title="Início do planejador">
      <Ladrilho />
      <span className="marca-sp-nome"><b>OrtoQuestões</b> <span>Surgical Planner</span></span>
      {modulo && <span className="marca-sp-modulo">{modulo}</span>}
    </a>
  )
}
