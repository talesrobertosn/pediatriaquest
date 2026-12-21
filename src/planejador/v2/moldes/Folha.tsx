/**
 * Folha de conferência dos moldes (#/moldes, fora do menu): todos os implantes da biblioteca única lado a lado,
 * na mesma escala, junto com a placa do planalto como ela sai no módulo. Serve para ver se tudo é da mesma família.
 */
import { esc, soma, sub, unit, vec } from '../../nucleo/geometria'
import { montarPlacaAnatomica, parafusosDaPlaca } from '../../nucleo/placaAnatomica'
import { CASO_KITCHEN, escalaPlanalto } from '../../modulos/casoSchatzkerReal'
import { MOLDE } from '../VisorSvg'
import { BarrilMolde, FuroPerfil, HasteMolde, Parafuso, PlacaMolde, placaRetaPerfil, type TipoParafuso } from './implantes'

const S = 4 // px por mm na folha
const MM = 1 / S // mm por px

function Rot({ x, y, t }: { x: number; y: number; t: string }) {
  return <text x={x} y={y} fontSize={12} fill="#c9d2d6" fontFamily="system-ui, sans-serif">{t}</text>
}

function PlanaltoNaFolha({ x, y, escalaS }: { x: number; y: number; escalaS: number }) {
  const C = CASO_KITCHEN
  const { pl, pm } = C.marcos
  const mmPx = escalaPlanalto(pm, pl, 77)
  const placa = montarPlacaAnatomica({ cortical: C.corticalLateral, ladoDoOsso: pm, mmPx, topoY: pl.y + 9 / mmPx, direcaoCabeca: unit(sub(pm, pl)), bloqueada: true })
  const { geos } = parafusosDaPlaca(placa, { tipo: 'bloqueada', osso: C.osso, mmPx, margemMm: 2, alturaImg: C.img.altura })
  const f = mmPx * escalaS, k = 1 / f
  const xs = placa.contorno.map((p) => p.x), ys = placa.contorno.map((p) => p.y)
  const x0 = Math.min(...xs, ...geos.map((g) => g.g.ponta.x)), y0 = Math.min(...ys)
  return (
    <g transform={`translate(${x} ${y}) scale(${f}) translate(${-x0} ${-y0})`}>
      <PlacaMolde contorno={placa.contorno} k={k} />
      {placa.furos.filter((h) => !geos.some((g) => g.s.id === h.id)).map((h) => <FuroPerfil key={h.id} externo={h.centro} interno={h.interno} diamMm={3.6} mmPx={mmPx} k={k} />)}
      {geos.map(({ s, g }) => <Parafuso key={s.id} a={g.entrada} b={g.ponta} diamMm={s.diametroMm} mmPx={mmPx} k={k} tipo={s.tipo === 'bloqueado' ? 'bloqueado' : 'cortical'} />)}
    </g>
  )
}

export function FolhaMoldes() {
  const P = (x: number, y: number) => vec(x, y)
  const parafusos: { t: TipoParafuso; d: number; l: number; rot: string; cor?: string }[] = [
    { t: 'cortical', d: 3.5, l: 40, rot: 'Cortical 3,5 × 40' },
    { t: 'cortical', d: 4.5, l: 40, rot: 'Cortical 4,5 × 40' },
    { t: 'bloqueado', d: 3.5, l: 40, rot: 'Bloqueado 3,5 × 40 (cabeça rosqueada)' },
    { t: 'esponjosa', d: 6.5, l: 60, rot: 'Esponjosa 6,5 × 60, rosca 16' },
    { t: 'canulado', d: 7, l: 90, rot: 'Canulado 7,0 × 90, rosca 16', cor: MOLDE.ambar },
    { t: 'cefalico', d: 10.5, l: 95, rot: 'Cefálico 10,5 × 95', cor: MOLDE.ambar },
    { t: 'semCabeca', d: 3, l: 24, rot: 'Canulado sem cabeça 3,0 × 24 (escafoide)' },
  ]
  // terço de tubo de perfil com 6 furos e parafusos corticais
  const tA = P(80, 560), tB = P(80 + 70 * S, 560)
  const terco = placaRetaPerfil(tA, tB, P(200, 700), 2.5, MM)
  const centros = Array.from({ length: 6 }, (_, i) => soma(tA, vec((5 + i * 12) * S, 0)))
  // DHS: placa vertical, barril a 135°
  const dJ = P(930, 500), dd = unit(vec(0, 1)), w = unit(vec(1, -1))
  const dhs = placaRetaPerfil(sub(dJ, esc(dd, 15 * S)), soma(dJ, esc(dd, 76 * S)), soma(dJ, vec(50, 0)), 5.5, MM)
  return (
    <div style={{ background: '#101214', minHeight: '100vh', minWidth: 'max-content', color: '#e8ecea', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ padding: '14px 20px 0', fontSize: 14 }}>
        <b>Moldes lado a lado</b> · mesma escala (4 px/mm) · placa do planalto à direita, como sai no módulo · modelo educacional, sem fonte e sem marca
      </div>
      <svg width={1440} height={860} viewBox="0 0 1440 860" style={{ display: 'block' }}>
        {parafusos.map((q, i) => {
          const y = 40 + i * 56
          return <g key={q.rot}>
            <Rot x={80} y={y - 12} t={q.rot} />
            <Parafuso a={P(110, y + 10)} b={P(110 + q.l * S, y + 10)} diamMm={q.d} mmPx={MM} k={1} tipo={q.t} cor={q.cor} />
          </g>
        })}
        <Rot x={80} y={432} t="Terço de tubo, 6 furos, de perfil · corticais 3,5" />
        <PlacaMolde contorno={terco.contorno} k={1} />
        {centros.map((c, i) => <Parafuso key={i} a={terco.externo(c)} b={soma(c, vec(0, -(14 + (i % 2) * 4) * S))} diamMm={3.5} mmPx={MM} k={1} tipo="cortical" cor={MOLDE.ambar} />)}
        <Rot x={80} y={640} t="Furo vazio de perfil" />
        <PlacaMolde contorno={placaRetaPerfil(P(80, 690), P(80 + 30 * S, 690), P(150, 760), 3.5, MM).contorno} k={1} />
        <FuroPerfil externo={P(80 + 15 * S, 690 - 3.5 * S)} interno={P(80 + 15 * S, 690)} diamMm={3.6} mmPx={MM} k={1} />

        <Rot x={560} y={30} t="Haste cefalomedular curta 180 mm (15,5 / 10)" />
        <HasteMolde topo={P(640, 60)} curva={P(660, 60 + 75 * S)} ponta={P(660, 60 + 180 * S)} proxMm={15.5} distMm={10} transicaoMm={15} mmPx={MM} k={1}
          furos={[{ centro: P(660, 60 + 150 * S), dir: vec(1, 0), diamMm: 5.3 }]} />
        <Parafuso a={P(660 - 22 * S, 60 + 150 * S)} b={P(660 + 22 * S, 60 + 150 * S)} diamMm={5} mmPx={MM} k={1} tipo="cortical" cor={MOLDE.ambar} />
        <Parafuso a={P(640 - 16 * S, 60 + 40 * S)} b={P(640 + 62 * S, 60 - 2 * S)} diamMm={10.5} mmPx={MM} k={1} tipo="cefalico" cor={MOLDE.ambar} />

        <Rot x={960} y={845} t="DHS 135° (barril 12,5 × 38, placa 4 furos)" />
        <PlacaMolde contorno={dhs.contorno} k={1} />
        <BarrilMolde ini={soma(dJ, esc(w, -8 * S))} fim={soma(dJ, esc(w, 38 * S))} diamMm={12.5} canalMm={8.2} mmPx={MM} k={1} base={{ p: dhs.externo(dJ), d: dd }} />
        <Parafuso a={soma(dJ, esc(w, 24 * S))} b={soma(dJ, esc(w, 80 * S))} diamMm={10.5} mmPx={MM} k={1} tipo="cefalico" cor={MOLDE.ambar} />
        {[0, 1, 2, 3].map((i) => { const c = soma(dJ, esc(dd, (16 * (i + 1) + 4) * S)); return <Parafuso key={i} a={dhs.externo(c)} b={soma(c, vec(34 * S, 0))} diamMm={4.5} mmPx={MM} k={1} tipo="cortical" cor={MOLDE.ambar} /> })}

        <Rot x={1180} y={30} t="Placa do planalto (módulo)" />
        <PlanaltoNaFolha x={1180} y={50} escalaS={S} />
      </svg>
    </div>
  )
}
