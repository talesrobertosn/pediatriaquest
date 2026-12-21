import { useId } from 'react'
import { matrizPlaca, type PlacaTemplate, type PosePlaca } from '../nucleo/placas'
import { dist, type Vec } from '../nucleo/geometria'

/**
 * Aparência dos implantes desenhados sobre a radiografia. Molde (padrão, pedido do Tales em 13/12/2026: "nunca
 * mostrar de cara a placa em 3D") é o contorno fino da transparência do fabricante, sem volume nem sombra.
 */
export type ModoImplante = 'molde' | 'metal' | 'radiografico'
/** cor do traço do molde (o mesmo nos parafusos e na placa) */
export const COR_MOLDE = '#8fd3ff'

/** Perfil do assento combinado em mm. A parte circular mantém o eixo do parafuso em (0, 0). */
const combinado = 'M 1.35 -1.75 C 2 -1.35 2.4 -1.55 3.1 -1.55 A 1.55 1.55 0 0 1 3.1 1.55 C 2.4 1.55 2 1.35 1.35 1.75 A 2.21 2.21 0 1 1 1.35 -1.75 Z'

/** A face usinada arredonda os encontros. A borda externa continua no polígono do template. */
function faceSuavizada(pontos: Vec[]) {
  const aproximar = (vertice: Vec, vizinho: Vec) => {
    const t = Math.min(.25, .95 / (dist(vertice, vizinho) || 1))
    return `${vertice.x + t * (vizinho.x - vertice.x)} ${vertice.y + t * (vizinho.y - vertice.y)}`
  }
  return pontos.map((p, i) => {
    const anterior = pontos[(i + pontos.length - 1) % pontos.length]
    const proximo = pontos[(i + 1) % pontos.length]
    return `${i ? 'L' : 'M'}${aproximar(p, anterior)} Q${p.x} ${p.y} ${aproximar(p, proximo)}`
  }).join(' ') + ' Z'
}

export function PlacaSVG({ template, pose, mmPorPx, modo = 'molde' }: {
  template: PlacaTemplate; pose: PosePlaca; mmPorPx: number; modo?: ModoImplante
}) {
  const id = useId()
  const url = (nome: string) => `url(#${id}-${nome})`
  const rx = modo === 'radiografico'
  const { a, b, c, d, e, f } = matrizPlaca(pose, mmPorPx)
  const contorno = template.contornoMm.map(p => `${p.x},${p.y}`).join(' ')
  const face = faceSuavizada(template.contornoMm)
  const fios = template.furosDeFioMm ?? []
  if (modo === 'molde') return <g aria-hidden="true" transform={`matrix(${a} ${b} ${c} ${d} ${e} ${f})`} fill="none" stroke={COR_MOLDE} strokeWidth=".3">
    <polygon points={contorno} fill="rgba(143,211,255,.1)" />
    {template.furos.map(({ id: nome, centroMm: p }) => <circle key={nome} cx={p.x} cy={p.y} r="2.35" />)}
    {fios.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r=".87" />)}
  </g>
  // O recorte conserva a silhueta nominal. O bisel e seus cantos ficam para dentro dela.
  return <g aria-hidden="true" transform={`matrix(${a} ${b} ${c} ${d} ${e} ${f})`}>
    <defs>
      <clipPath id={`${id}-limite`}><polygon points={contorno} /></clipPath>
      <linearGradient id={`${id}-face`} x1="0" y1="0" x2=".12" y2="1">
        <stop stopColor="#667079"/><stop offset=".16" stopColor="#c2c6c5"/>
        <stop offset=".36" stopColor="#e4e3da"/><stop offset=".65" stopColor="#b7b9b5"/>
        <stop offset="1" stopColor="#76818a"/>
      </linearGradient>
      <linearGradient id={`${id}-bisel`} x2=".2" y2="1">
        <stop stopColor="#f5f3e8"/><stop offset=".45" stopColor="#a5acaf"/><stop offset="1" stopColor="#4a525a"/>
      </linearGradient>
      <linearGradient id={`${id}-rebaixo`} x2=".35" y2="1">
        <stop stopColor="#444e55"/><stop offset=".42" stopColor="#818788"/><stop offset=".82" stopColor="#eeeae0"/><stop offset="1" stopColor="#b2babd"/>
      </linearGradient>
      <filter id={`${id}-escovado`}><feTurbulence baseFrequency=".09 3" numOctaves="2" seed="4"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <filter id={`${id}-sombra`} x="-15%" y="-30%" width="130%" height="160%">
        <feDropShadow dx=".25" dy=".45" stdDeviation=".36" floodOpacity=".45"/>
      </filter>
      <mask id={`${id}-aberturas`}>
        <polygon points={contorno} fill="white"/>
        {template.furos.map(({ id: nome, centroMm: p, tipo }) =>
          <g key={nome} transform={`translate(${p.x} ${p.y})`} fill="black">
            {tipo === 'combinado' ? <path d={combinado} transform="scale(-.76 .76)"/> : <circle r="1.65"/>}
          </g>)}
        {fios.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r=".68" fill="black"/>)}
      </mask>
    </defs>
    <g filter={rx ? undefined : url('sombra')}>
      <g mask={url('aberturas')} clipPath={url('limite')}>
        <polygon points={contorno} fill={rx ? '#b4b7b8' : url('bisel')}/>
        <path d={face} fill={rx ? '#f7f7f6' : url('face')}/>
        {!rx && <polygon points={contorno} filter={url('escovado')} opacity=".12"/>}
        <path d={face} fill="none" stroke={rx ? '#b4b7b8' : url('bisel')} strokeWidth={rx ? '.38' : '1.25'} strokeLinejoin="round"/>
        {template.furos.map(({ id: nome, centroMm: p, tipo }) =>
          <g key={nome} transform={`translate(${p.x} ${p.y})`} fill={rx ? '#d5d6d5' : url('rebaixo')} stroke={rx ? '#a3a6a6' : '#676f74'} strokeWidth=".12">
            {tipo === 'combinado' ? <path d={combinado} transform="scale(-1 1)"/> : <circle r="2.35"/>}
            {tipo !== 'convencional' && [1.78, 2.02].map(r =>
              <circle key={r} r={r} fill="none" stroke={rx ? '#b6b9b8' : '#59636a'} strokeWidth=".13" strokeDasharray={tipo === 'combinado' ? '9 4' : undefined} transform="scale(-1 1) rotate(40)"/>)}
          </g>)}
        {fios.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r=".87" fill={rx ? '#bbbdbd' : url('rebaixo')}/>)}
      </g>
    </g>
  </g>
}
