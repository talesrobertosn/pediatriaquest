import { dist } from '../../nucleo/geometria'
import type { ReguaFuro, TabelaParafusos } from '../../nucleo/reguaParafusos'

const numero = (n: number) => n.toFixed(1).replace('.', ',')

export function avisoRegua(r: ReguaFuro) {
  switch (r.estado) {
    case 'fora': return 'Estimativa fora da tabela. Confira a escala e as corticais.'
    case 'contato': return 'Possível penetração articular. A projeção toca a linha marcada. Confira em outra incidência.'
    case 'curto': return 'A ponta não alcança a cortical oposta.'
    case 'sem-intersecao': return 'Sem cruzamento na projeção. Isso não exclui penetração articular.'
    case 'sem-contorno': return 'Articulação não avaliada. Confira em outra incidência.'
  }
}

export function DesenhoRegua({ r, k }: { r: ReguaFuro; k: number }) {
  const { entrada: a, oposta: b, ponta: p } = r
  const cor = r.mm === null ? '#ff8173' : '#72ddff'
  const angulo = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
  const fim = p ? dist(a, p) : 0, largura = dist(a, b)
  return <g pointerEvents="none" aria-hidden="true" transform={`translate(${a.x} ${a.y}) rotate(${angulo})`}>
    <path d={`M0 0 H${largura}`} stroke="#ffb347" strokeWidth={2 * k} strokeDasharray={`${4 * k} ${3 * k}`} />
    {p && <>
      <path d={`M0 ${-6 * k} V${6 * k} M0 0 H${fim}`} stroke="#000" strokeWidth={5 * k} opacity={0.8} />
      <path d={`M0 ${-6 * k} V${6 * k} M0 0 H${fim}`} stroke={cor} strokeWidth={2.5 * k} />
      <circle cx={fim} r={3.5 * k} fill={cor} stroke="#111" strokeWidth={k} />
    </>}
    <path d={`M${largura} ${-7 * k} v${14 * k}`} stroke="#ffb347" strokeWidth={2 * k} />
  </g>
}

export function PainelRegua({ r, tabela, alterar }: { r: ReguaFuro; tabela: TabelaParafusos; alterar: (mm?: number) => void }) {
  const { lista } = tabela
  return <div style={{ borderTop: '1px solid #546168', padding: '10px 0', lineHeight: 1.45 }}>
    <strong>Furo {r.id} · corticais a {numero(r.largura)} mm</strong>
    {r.nominal !== null && <>
      <div>{r.manual ? 'Simulação manual' : 'Estimativa do modelo'} · <b>{r.nominal} mm</b></div>
      <input aria-label={'Comprimento comercial do furo ' + r.id} type="range" style={{ width: '100%', minHeight: 36 }}
        min={0} max={lista.length - 1} step={1} value={lista.indexOf(r.nominal)} aria-valuetext={r.nominal + ' mm'}
        onChange={e => alterar(lista[Number(e.target.value)])} />
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{lista[0]} mm</span>
        <button type="button" disabled={!r.manual} onClick={() => alterar()}>Usar estimativa</button>
        <span>{lista[lista.length - 1]} mm</span>
      </div>
      <div>Ponta a {numero(Math.abs(r.sobra))} mm {r.sobra < 0 ? 'antes' : 'além'} da cortical oposta.</div>
    </>}
    <div role={r.mm === null ? 'alert' : 'status'} style={{ color: r.mm === null ? '#ffad9e' : '#ffdf9a' }}>{avisoRegua(r)}</div>
  </div>
}
