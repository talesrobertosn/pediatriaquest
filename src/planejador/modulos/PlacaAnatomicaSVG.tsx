import { useId } from 'react'
import { esc, soma, vec, type Vec } from '../nucleo/geometria'
import type { PlacaAnatomica } from '../nucleo/placaAnatomica'
import { COR_MOLDE, type ModoImplante } from './PlacaSVG'

const caminho = (l: Vec[], fechar = false) => l.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + (fechar ? ' Z' : '')

/** Quadrilátero de largura `larg` (px) ao longo do segmento a→b: o orifício ou a cabeça do parafuso vistos de perfil. */
function faixa(a: Vec, b: Vec, larg: number): string {
  const d = vec(b.x - a.x, b.y - a.y), n = Math.hypot(d.x, d.y) || 1
  const m = esc(vec(-d.y / n, d.x / n), larg / 2)
  return caminho([soma(a, m), soma(b, m), soma(b, esc(m, -1)), soma(a, esc(m, -1))], true)
}

/**
 * Desenho da placa anatômica sobre a radiografia, em px da imagem. No AP a placa lateral aparece DE PERFIL:
 * uma faixa da espessura da placa por fora da cortical. Os orifícios aparecem como passagens atravessando a
 * espessura (da face externa à interna), com a cabeça do parafuso assentada quando ocupados.
 * Metal: aço escovado com sombra no osso e brilho ao longo da curva. Radiográfico: branco denso, como no RX.
 */
export function PlacaAnatomicaSVG({ placa, mmPx, modo, parafusosNosFuros }: {
  placa: PlacaAnatomica; mmPx: number; modo: ModoImplante; parafusosNosFuros: Set<string>
}) {
  const id = useId()
  const u = (n: string) => `url(#${id}-${n})`
  const px = (mm: number) => mm / mmPx
  const rx = modo === 'radiografico'
  const corpo = caminho(placa.contorno, true)
  const larg = px(1)
  // molde (padrão): só o contorno fino do perfil e as passagens dos orifícios, como a transparência sobre o RX
  if (modo === 'molde') return (
    <g aria-hidden="true" className="placa-anatomica molde" fill="none" stroke={COR_MOLDE} strokeWidth={1.2}>
      <path d={corpo} />
      {placa.furos.map((h) => <path key={h.id} d={faixa(h.centro, h.interno, px(3.6))} strokeWidth={0.8} />)}
    </g>
  )
  return (
    <g aria-hidden="true" className={`placa-anatomica ${modo}`}>
      <defs>
        <clipPath id={`${id}-corpo`}><path d={corpo} /></clipPath>
        <filter id={`${id}-sombra`} x="-20%" y="-10%" width="140%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation={px(0.6)} />
          <feOffset dx={-px(0.4)} dy={px(0.6)} result="s" />
          <feComponentTransfer><feFuncA type="linear" slope="0.65" /></feComponentTransfer>
          <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id={`${id}-desfoque`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={px(0.5)} /></filter>
        <filter id={`${id}-halo`} x="-20%" y="-10%" width="140%" height="120%"><feGaussianBlur stdDeviation={px(0.5)} /></filter>
      </defs>

      {rx ? (
        <>
          <path d={corpo} fill="#ffffff" opacity="0.35" filter={u('halo')} />
          <path d={corpo} fill="#f3f3f0" />
          <path d={corpo} fill="none" stroke="#d9dad6" strokeWidth={larg * 0.3} />
        </>
      ) : (
        <g filter={u('sombra')}>
          <path d={corpo} fill="#8f989d" />
          <g clipPath={u('corpo')}>
            {/* face interna mais escura, brilho perto da face externa, acompanhando a curva */}
            <path d={caminho(placa.bordaDentro)} stroke="#4b545a" strokeWidth={px(1.6)} fill="none" filter={u('desfoque')} />
            <path d={caminho(placa.linhaBrilho)} stroke="#e9e8df" strokeWidth={px(1)} fill="none" filter={u('desfoque')} />
            <path d={caminho(placa.linhaBrilho)} stroke="#ffffff" strokeWidth={px(0.35)} fill="none" opacity="0.75" />
          </g>
          <path d={caminho(placa.bordaFora)} stroke="#f2f1e8" strokeWidth={px(0.25)} fill="none" opacity="0.85" />
          <path d={corpo} fill="none" stroke="#3a4247" strokeWidth={px(0.2)} />
        </g>
      )}

      {placa.furos.map((h) => {
        const ocupado = parafusosNosFuros.has(h.id)
        // passagem do orifício (vazio) ou cabeça do parafuso assentada (ocupado), de perfil
        return ocupado
          ? <path key={h.id} d={faixa(h.centro, h.interno, px(5))} fill={rx ? '#fbfbf8' : '#c9cdcc'} stroke={rx ? 'none' : '#3a4247'} strokeWidth={px(0.15)} />
          : <path key={h.id} d={faixa(h.centro, h.interno, px(3.6))} fill={rx ? '#a9aba7' : '#4f585e'} stroke="none" />
      })}
    </g>
  )
}
