/**
 * Esquema do perfil do rádio distal (Tales, 15/12/2026): onde fica a gota de lágrima, o que é o tilt e a distância AP.
 * Desenho próprio em SVG: o osso de perfil com a volar à direita e a dorsal à esquerda,
 * o eixo da diáfise e, por cima, a medida em foco, nas mesmas cores das linhas na radiografia (etapas do Marcar).
 * É ilustração: as medidas continuam saindo só dos pontos marcados. Os números são os do núcleo (REFERENCIAS_RADIO_DISTAL).
 */
import { useState } from 'react'
import foto from './referenciaGota.json'
import { REFERENCIAS_RADIO_DISTAL as R } from '../../nucleo/radioDistal'

export type QualFiguraRD = 'gota' | 'bordas'

/** as cores das etapas do Marcar no rádio distal (as mesmas do traço na radiografia) */
export const COR_FIG = { eixo: '#b48cff', bordas: '#ff8c42', gota: '#2ee6d6', ang: '#ffd23f', osso: '#b9c3c8', texto: '#e8ecea' } as const

const graus = (a: number) => (a * Math.PI) / 180

/** Texto de cada figura (a legenda sob o desenho): uma frase por ponto, com a mesma numeração da radiografia. */
export const LEGENDA_FIG: Record<QualFiguraRD, { pontos: string[]; norma: string }> = {
  gota: {
    pontos: ['Marque o centro da gota no lado mais proximal do U, junto à palma.', 'Marque o ápice distal do lábio volar da faceta do semilunar.'],
    norma: `A linha entre os pontos deve acompanhar o osso sob a cartilagem do lábio volar. O ângulo com o eixo do rádio é de cerca de ${R.anguloGotaLagrimaGraus.valor}° no perfil normal. Valores abaixo de 45° foram associados a degrau e afastamento na tomografia. Confira o contorno antes de medir.`,
  },
  bordas: {
    pontos: ['Borda volar: o ápice distal do lábio volar (lado da palma).', 'Borda dorsal: o ápice distal do lábio dorsal (lado do dorso).'],
    norma: `Tilt: o ângulo da linha entre as bordas com a perpendicular ao eixo, normal ≈ ${R.tiltVolarGraus.valor}° volar. Distância AP: o comprimento dessa linha, normal ≈ ${R.distanciaApMm.valor} mm.`,
  },
}

function Num({ x, y, n, cor }: { x: number; y: number; n: number; cor: string }) {
  return <g><circle cx={x} cy={y} r={9} fill="#14191b" stroke={cor} strokeWidth={2} /><text x={x} y={y + 3.6} textAnchor="middle" fontSize={n > 9 ? 9.5 : 10.5} fontWeight={800} fill={cor} fontFamily="system-ui, sans-serif">{n}</text></g>
}

// A imagem do artigo só é solicitada ao abrir a referência. O esquema funciona também sem rede.
function ReferenciaGota() {
  const [aberta, abrir] = useState(false)
  const [falhou, falhar] = useState(false)
  return <div style={{ marginTop: 8, fontSize: 13 }}>
    <button type="button" className="v-btn borda largo" aria-expanded={aberta}
      onClick={() => { falhar(false); abrir(!aberta) }}>
      {aberta ? 'Ocultar radiografia' : 'Ver gota em radiografia publicada'}
    </button>
    {aberta && <>
      <p>Neste outro perfil, a palma fica à esquerda. O tracejado contorna a gota na primeira imagem. Na segunda, os eixos se cruzam debaixo da articulação.</p>
      {falhou ? <p>Não foi possível carregar a radiografia. Consulte a figura no artigo.</p> :
        <div style={{ overflow: 'hidden', aspectRatio: `${foto.largura} / ${foto.alturaPainelSuperior}` }}>
          <img src={foto.url} alt="Perfil do punho com a gota contornada e o ângulo entre os eixos da gota e do rádio."
            width={foto.largura} height={foto.altura} style={{ display: 'block', width: '100%', height: 'auto' }}
            referrerPolicy="no-referrer" onError={() => falhar(true)} />
        </div>}
      <a href={foto.artigo} target="_blank" rel="noreferrer">{foto.autores} · figura {foto.figura}</a>
    </>}
  </div>
}

/** `numeros`: o número de cada ponto na radiografia (o 1º e o 2º do esquema), para a figura e a radiografia dizerem o mesmo */
export function FiguraPerfilRD({ qual, compacta = false, numeros = [1, 2] }: { qual: QualFiguraRD; compacta?: boolean; numeros?: [number, number] }) {
  // geometria do esquema (viewBox 280×225): dorsal à esquerda, volar à direita, distal em cima
  const D = { x: 64, y: 44 }, V = { x: 162, y: 66 }         // lábios dorsal e volar
  const eixoX = 110
  // O U fica no lábio volar. Só o prolongamento do seu eixo encontra o eixo da diáfise.
  const ang = R.anguloGotaLagrimaGraus.valor
  const u = { x: Math.sin(graus(ang)), y: -Math.cos(graus(ang)) }
  const T = V
  const B = { x: T.x - 31 * u.x, y: T.y - 31 * u.y }
  const C = { x: eixoX, y: T.y - (T.x - eixoX) * u.y / u.x }
  const gota = `M${B.x - 4} ${B.y - 7} Q${T.x} ${T.y - 11} ${T.x} ${T.y} Q${T.x + 1} ${T.y + 10} ${B.x + 4} ${B.y + 9}`
  // O arco começa no eixo do rádio, na interseção das retas, longe do primeiro marcador.
  const ra = 12, a0 = { x: C.x, y: C.y - ra }, a1 = { x: C.x + u.x * ra, y: C.y + u.y * ra }
  const grad = qual === 'gota'
  const bordasAtiva = qual === 'bordas'
  // tilt: a perpendicular ao eixo pelo lábio volar e o arco até a linha das bordas
  const tiltRad = Math.atan2(V.y - D.y, V.x - D.x)
  const rt = 40, t1 = { x: V.x - rt, y: V.y }, t2 = { x: V.x - rt * Math.cos(tiltRad), y: V.y - rt * Math.sin(tiltRad) }
  // distância AP: cota paralela à linha das bordas, deslocada para o lado distal
  const nl = { x: Math.sin(tiltRad), y: -Math.cos(tiltRad) }, off = 20
  const c1 = { x: D.x + nl.x * off, y: D.y + nl.y * off }, c2 = { x: V.x + nl.x * off, y: V.y + nl.y * off }
  const leg = LEGENDA_FIG[qual]
  const titulo = grad ? 'Esquema do perfil: gota de lágrima' : 'Esquema do perfil: bordas volar e dorsal'
  return <figure className={`fig-rd${compacta ? ' compacta' : ''}`} style={{ margin: 0 }}>
    <svg viewBox="0 0 280 215" role="img" aria-label={`${titulo}. ${leg.pontos.map((t, i) => `${numeros[i]}: ${t}`).join(' ')} ${leg.norma}`} style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 12, background: '#14191b' }}>
      <text x={14} y={22} fontSize={11} fontWeight={700} letterSpacing=".05em" fill="#9fb2ae" fontFamily="system-ui, sans-serif">DORSAL</text>
      <text x={266} y={22} fontSize={11} fontWeight={700} letterSpacing=".05em" fill="#9fb2ae" textAnchor="end" fontFamily="system-ui, sans-serif">VOLAR</text>
      <g transform="translate(0 20)">
      {/* o rádio distal de perfil (distal em cima) */}
      <path d={`M84 225 L84 136 C84 108 66 88 ${D.x} ${D.y} Q102 88 ${V.x} ${V.y} C170 92 136 112 136 136 L136 225`} fill="#cfd8d6" fillOpacity={0.16} stroke={COR_FIG.osso} strokeWidth={1.8} strokeLinejoin="round" />
      <text x={20} y={150} fontSize={10.5} fill="#9fb2ae" fontFamily="system-ui, sans-serif">rádio</text>
      {/* eixo da diáfise */}
      <line x1={eixoX} y1={222} x2={eixoX} y2={18} stroke={COR_FIG.eixo} strokeWidth={1.6} strokeDasharray="6 4" />
      <text x={eixoX + 6} y={190} fontSize={10.5} fontWeight={700} fill={COR_FIG.eixo} fontFamily="system-ui, sans-serif">eixo do rádio</text>
      {/* linha das bordas: a medida em foco ou, na figura da gota, só de apoio */}
      <line x1={D.x} y1={D.y} x2={V.x} y2={V.y} stroke={COR_FIG.bordas} strokeWidth={bordasAtiva ? 2.6 : 1.4} strokeOpacity={bordasAtiva ? 1 : 0.55} />
      {grad && <>
        <path d={gota} fill={COR_FIG.gota} fillOpacity={0.32} stroke={COR_FIG.gota} strokeWidth={2.2} strokeLinejoin="round" />
        <line x1={C.x} y1={C.y} x2={B.x} y2={B.y} stroke={COR_FIG.gota} strokeWidth={1.4} strokeDasharray="3 3" />
        <line x1={B.x} y1={B.y} x2={T.x} y2={T.y} stroke={COR_FIG.gota} strokeWidth={2} />
        <path d={`M${a0.x} ${a0.y} A${ra} ${ra} 0 0 1 ${a1.x} ${a1.y}`} fill="none" stroke={COR_FIG.ang} strokeWidth={2} />
        <text x={C.x + 5} y={C.y - 41} fontSize={13} fontWeight={800} fill={COR_FIG.ang} stroke="#14191b" strokeWidth={3} paintOrder="stroke" fontFamily="system-ui, sans-serif">≈ {ang}°</text>
        {/* Marcadores fora do U para não esconder o contorno ao exibir números de dois algarismos. */}
        <line x1={B.x} y1={B.y} x2={B.x - 9} y2={B.y + 27} stroke={COR_FIG.gota} />
        <line x1={T.x} y1={T.y} x2={T.x + 23} y2={T.y - 18} stroke={COR_FIG.gota} />
        <circle cx={B.x} cy={B.y} r={3} fill={COR_FIG.gota} /><circle cx={T.x} cy={T.y} r={3} fill={COR_FIG.gota} />
        <Num x={B.x - 9} y={B.y + 27} n={numeros[0]} cor={COR_FIG.gota} /><Num x={T.x + 23} y={T.y - 18} n={numeros[1]} cor={COR_FIG.gota} />
        <text x={170} y={104} fontSize={11.5} fontWeight={800} fill={COR_FIG.gota} fontFamily="system-ui, sans-serif">gota de lágrima</text>
        <text x={170} y={118} fontSize={10.5} fill="#9fb2ae" fontFamily="system-ui, sans-serif">borda volar da</text>
        <text x={170} y={131} fontSize={10.5} fill="#9fb2ae" fontFamily="system-ui, sans-serif">faceta do semilunar</text>
        <line x1={168} y1={100} x2={T.x + 5} y2={T.y + 6} stroke={COR_FIG.gota} strokeWidth={1.2} />
      </>}
      {bordasAtiva && <>
        <line x1={V.x - 54} y1={V.y} x2={V.x + 14} y2={V.y} stroke="#e8ecea" strokeWidth={1.2} strokeDasharray="3 3" strokeOpacity={0.8} />
        <path d={`M${t1.x} ${t1.y} A${rt} ${rt} 0 0 1 ${t2.x} ${t2.y}`} fill="none" stroke={COR_FIG.ang} strokeWidth={2} />
        <text x={V.x + 20} y={V.y + 4} fontSize={10.5} fill="#e8ecea" fontFamily="system-ui, sans-serif">perpendicular</text>
        <text x={V.x + 20} y={V.y + 16} fontSize={10.5} fill="#e8ecea" fontFamily="system-ui, sans-serif">ao eixo</text>
        <text x={V.x + 20} y={V.y + 34} fontSize={13} fontWeight={800} fill={COR_FIG.ang} stroke="#14191b" strokeWidth={3} paintOrder="stroke" fontFamily="system-ui, sans-serif">tilt ≈ {R.tiltVolarGraus.valor}° volar</text>
        <line x1={c1.x} y1={c1.y} x2={c2.x} y2={c2.y} stroke="#e8ecea" strokeWidth={1.2} />
        <line x1={D.x} y1={D.y} x2={c1.x} y2={c1.y} stroke="#e8ecea" strokeWidth={0.8} strokeOpacity={0.6} /><line x1={V.x} y1={V.y} x2={c2.x} y2={c2.y} stroke="#e8ecea" strokeWidth={0.8} strokeOpacity={0.6} />
        <text x={(c1.x + c2.x) / 2 - 28} y={(c1.y + c2.y) / 2 - 8} fontSize={11.5} fontWeight={800} fill="#e8ecea" stroke="#14191b" strokeWidth={3} paintOrder="stroke" fontFamily="system-ui, sans-serif">AP ≈ {R.distanciaApMm.valor} mm</text>
        <Num x={V.x} y={V.y} n={numeros[0]} cor={COR_FIG.bordas} /><Num x={D.x} y={D.y} n={numeros[1]} cor={COR_FIG.bordas} />
      </>}
      </g>
    </svg>
    {!compacta && <figcaption style={{ marginTop: 8 }}>
      <ol className="fig-rd-leg" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 4 }}>
        {leg.pontos.map((t, i) => <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.35 }}>
          <b aria-hidden="true" style={{ flex: '0 0 22px', height: 22, borderRadius: 11, background: '#14191b', color: grad ? COR_FIG.gota : COR_FIG.bordas, display: 'grid', placeItems: 'center', fontSize: 11 }}>{numeros[i]}</b><span>{t}</span></li>)}
      </ol>
      <p style={{ margin: '6px 0 0', fontSize: 12.5, lineHeight: 1.4, opacity: 0.85 }}>{leg.norma} <i>Esquema didático, não é uma radiografia.</i></p>
      {grad && <ReferenciaGota />}
    </figcaption>}
  </figure>
}

/** Qual esquema ilustra o ponto (só no rádio distal, perfil). */
export function figuraDoPonto(rota: string, marco: string): QualFiguraRD | undefined {
  if (rota !== 'radio-distal') return undefined
  if (marco === 'gotaBase' || marco === 'gotaPonta') return 'gota'
  if (marco === 'bordaVolar' || marco === 'bordaDorsal') return 'bordas'
  return undefined
}
