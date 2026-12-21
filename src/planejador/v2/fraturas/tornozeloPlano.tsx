/**
 * Tornozelo: molde plano da placa terço de tubo no maléolo lateral e do parafuso de sindesmose (AP), com o tamanho de
 * cada parafuso escrito no desenho, e o "Planejar sozinho" (lado são ou fíbula reduzida). Docs: PLANEJAR-SOZINHO.md.
 */
import { SegP } from './SegPergunta'
import { vec, type Vec } from '../../nucleo/geometria'
import { DIM_TZ, fmt0, parafusosTornozelo, planejarTornozelo, reduzirFibula, type FuroTZ, type MarcosTornozelo } from '../../nucleo/autoFraturas'
import { REFERENCIAS_TORNOZELO, parafusoSindesmose, type Plafond } from '../../nucleo/tornozelo'
import { Passo, type Medida } from '../Tela'
import { SeletorImplante } from '../moldes/SeletorImplante'
import { anatomica, catalogoFibula, fonteFibula, fonteTubular, moldeFibula, tubular } from './placasFibula'
import { Etiqueta, MOLDE, Molde } from '../VisorSvg'
import { fs } from '../joelho/comum'
import { Parafuso, PlacaMolde, placaRetaPerfil } from '../moldes/implantes'
import type { Implante, Opcoes } from './Fratura'
import { comPlanejar, escolhaReducao, HojeReduzido, type Planejador } from './ladoSao'
import { vizinhosFuros } from './vizinhos'
import { placaConv, textoRef } from '../../nucleo/implantes/convencionais'

/** A 1/3 de cano convencional do catálogo com fonte: espessura (AO), largura, espaçamento e comprimento por furos. */
const TUBO = placaConv('tercoTubo35')
const ESP_TUBO = TUBO.espessuraMm.valor ?? DIM_TZ.espMm
const FONTE_TUBO = 'espessura 1 mm: ' + textoRef(TUBO.espessuraMm.refs[0]) + ' · comprimento: conta pelos extremos publicados (Wheeless) · conferir'

type P = Record<string, Vec>
const plafond = (p: P): Plafond => ({ lat: p.plafondA, med: p.plafondB })
const nFuros = (o: Opcoes) => tubular(o.modeloFibula) ? o.modeloFibula : Math.min(DIM_TZ.furosMax, Math.max(DIM_TZ.furosMin, o.furos ?? 6))

function geo(p: P, mmPx: number, o: Opcoes) {
  const r = parafusosTornozelo(p as MarcosTornozelo, p.placaA, p.placaB, nFuros(o), mmPx, false)
  // o furo por onde passa o parafuso de sindesmose (a menos de 3 mm da entrada dele) não leva parafuso da placa
  if (o.sind === 1 && p.sindA) for (const f of r.furos) if (Math.hypot(f.c.x - p.sindA.x, f.c.y - p.sindA.y) * mmPx < 3) f.sindesmose = true
  // comprimento da 1/3 de cano convencional (conta com fonte); os furos ficam onde o núcleo os põe (a 5 mm da
  // ponta marcada, de 12 em 12): a placa começa antes da ponta marcada o que a ponta real tem a mais que 5 mm
  const comprMm = TUBO.comprimento(nFuros(o)).valor ?? (nFuros(o) - 1) * DIM_TZ.espacoMm + 2 * DIM_TZ.pontaMm
  const recuo = (comprMm - (nFuros(o) - 1) * DIM_TZ.espacoMm) / 2 - DIM_TZ.pontaMm
  const d = { x: p.placaB.x - p.placaA.x, y: p.placaB.y - p.placaA.y }, L = Math.hypot(d.x, d.y) || 1
  const ini = vec(p.placaA.x - (d.x / L) * recuo / mmPx, p.placaA.y - (d.y / L) * recuo / mmPx)
  return { r, comprMm, ini, fim: vec(ini.x + (d.x / L) * comprMm / mmPx, ini.y + (d.y / L) * comprMm / mmPx) }
}

/** Ordena pela posição na imagem sem alterar a numeração geométrica da placa. */
export function parafusosPorAltura(furos: FuroTZ[], sindMm?: number): Medida {
  const serie = [...furos].sort((a, b) => a.c.y - b.c.y).map(f => {
    const mm = f.sindesmose ? sindMm : f.comprimentoMm
    const valor = mm !== undefined && Number.isFinite(mm) ? `${fmt0(mm)} mm` : 'conferir'
    return f.sindesmose ? `Sindesmose · ${valor}` : valor
  })
  return { rot: 'Parafusos de cima para baixo', tamanho: 'tz-parafusos', val: serie.join(', '), serie, destaque: true,
    nota: 'Na ordem da radiografia', mais: 'Bicorticais com acréscimo de 2 mm. No maléolo, unicorticais com 2 mm de folga.' }
}

const BASE: Implante = {
  inicial: { placaA: vec(150, 760), placaB: vec(200, 330), sindA: vec(180, 484), sindB: vec(620, 484) },
  marcos: ['placaA', 'placaB', 'sindA', 'sindB'], opcoes: { furos: 6, sind: 1 }, foco: { x: 40, y: 180, w: 700, h: 760 },
  ocultos: o => anatomica(o.modeloFibula) ? ['sindA', 'sindB'] : [],
  vizinhos: (o) => o.modeloFibula ? [] : vizinhosFuros('furos', DIM_TZ.furosMin, DIM_TZ.furosMax)(o).map((x) => ({ ...x, sind: 0 })),
  frase: 'Marque a ponta distal e a direção da placa na cortical lateral da fíbula.',
  controles: (o, set) => <>
    <SeletorImplante titulo="Placa de fíbula" itens={catalogoFibula} valor={o.modeloFibula ?? 0}
      aoMudar={id => set({ ...o, modeloFibula: id })} />
    {anatomica(o.modeloFibula) ? <p className="v-nota" data-crit="">
      Confira o lado. Placa de 93 × 23 mm, espessura de 1,6 a 2,5 mm. São 14 furos, 5 na diáfise. {fonteFibula}.
      Perfil do modelo direito{o.modeloFibula === 51 && ' espelhado como aproximação para o esquerdo'}. Sem simulação dos parafusos.
    </p> : <>
    <p className="v-nota" data-crit="">{tubular(o.modeloFibula) && <>Código e furos segundo {fonteTubular}; a ficha não dá as medidas, então o desenho usa as da 1/3 de cano convencional. </>}1/3 de cano convencional: 1 mm de espessura, 9 mm de largura, 12 mm entre furos ({FONTE_TUBO}). Trajetórias dos parafusos simuladas.</p>
    {!tubular(o.modeloFibula) && <Passo rot="Furos da placa" val={String(nFuros(o))} menos={() => set({ ...o, furos: Math.max(DIM_TZ.furosMin, nFuros(o) - 1) })} mais={() => set({ ...o, furos: Math.min(DIM_TZ.furosMax, nFuros(o) + 1) })} />}
    <SegP cheio pergunta="Fixar também a sindesmose?" opcoes={[{ v: 0, r: 'Só a placa' }, { v: 1, r: '+ Sindesmose' }]} valor={o.sind} aoMudar={(v) => set({ ...o, sind: v })} />
    </>}
  </>,
  desenho: (p, mmPx, k, o) => {
    if (!(mmPx > 0) || !p.placaA || !p.placaB) return null
    if (anatomica(o.modeloFibula)) {
      if (!p.tibMed) return null
      const m = moldeFibula(p.placaA, p.placaB, p.tibMed, mmPx)
      if (!m) return null
      return <>
        <g transform={`matrix(${m.matriz.join(' ')}) translate(-3 0)`}>
          <Molde d={m.perfil} k={k * mmPx} cor={MOLDE.ciano} />
        </g>
        <Etiqueta referencia={['tornozelo', 'aptus-fibula']} p={m.fim} k={k} cor={MOLDE.ciano}>Medartis A-4954.{o.modeloFibula} · 93 mm · APTUS p. 132</Etiqueta>
      </>
    }
    const { r, fim, ini } = geo(p, mmPx, o)
    const dentro = r.furos[0] ? vec(r.furos[0].b.x - r.furos[0].a.x, r.furos[0].b.y - r.furos[0].a.y) : vec(1, 0)
    const pl = placaRetaPerfil(ini, fim, vec(ini.x + dentro.x, ini.y + dentro.y), ESP_TUBO, mmPx)
    const comp = Math.round(Math.hypot(p.sindB.x - p.sindA.x, p.sindB.y - p.sindA.y) * mmPx)
    return <>
      <PlacaMolde contorno={pl.contorno} k={k} />
      {r.furos.map((f, i) => Number.isFinite(f.comprimentoMm) && !f.sindesmose && <Parafuso key={i} a={pl.externo(f.c)} b={f.b} diamMm={DIM_TZ.parafusoMm} mmPx={mmPx} k={k} tipo={f.unicortical ? 'esponjosa' : 'cortical'} cor={MOLDE.ciano} />)}
      {r.furos.map((f, i) => Number.isFinite(f.comprimentoMm) && !f.sindesmose && <Etiqueta referencia="sem" key={`r${i}`} p={vec(pl.externo(f.c).x - 8 * k, f.c.y + 4 * k)} k={k} cor={MOLDE.ciano} fim>{fmt0(f.comprimentoMm)} mm</Etiqueta>)}
      {o.sind === 1 && <Parafuso a={p.sindA} b={p.sindB} diamMm={DIM_TZ.parafusoMm} mmPx={mmPx} k={k} tipo="cortical" cor={MOLDE.ambar} />}
      {o.sind === 1 && <Etiqueta referencia="sem" p={vec(p.sindA.x + 40 * k, p.sindA.y - 12 * k)} k={k} cor={MOLDE.ambar}>Sindesmose {comp} mm</Etiqueta>}
      <Etiqueta referencia={tubular(o.modeloFibula) ? ['tornozelo', 'tubular-fibula'] : 'sem'} p={vec(fim.x + (fim.x < 166 * k ? 8 : -8) * k, Math.max(16 * k, fim.y - 8 * k))} k={k} cor={MOLDE.ciano} fim={fim.x >= 166 * k}>{tubular(o.modeloFibula) ? 'Traumédica' : 'Convencional'} · 1/3 de cano · {nFuros(o)} furos</Etiqueta>
    </>
  },
  medidas: (p, mmPx, o) => {
    if (!p.placaA || !p.placaB) return []
    if (anatomica(o.modeloFibula)) return [{
      rot: 'Medartis TriLock A-4954.' + o.modeloFibula, tamanho: 'catalogo-comprimento' as const, val: '93', un: 'mm', destaque: true,
      nota: (o.modeloFibula === 51 ? 'Esquerda · projeção aproximada' : 'Direita') + ' · 14 furos · ' + fonteFibula,
    }]
    const { r, comprMm } = geo(p, mmPx, o)
    const s = o.sind === 1 ? parafusoSindesmose(p.sindA, p.sindB, plafond(p), mmPx, p.tfB) : null
    const m: Medida[] = [
      { rot: tubular(o.modeloFibula) ? 'Traumédica 0801' + String(o.modeloFibula).padStart(2, '0') : 'Placa terço de tubo', tamanho: 'catalogo-furos' as const, val: String(nFuros(o)), un: 'furos', destaque: true, nota: (tubular(o.modeloFibula) ? fonteTubular + ' · ' : '') + `1/3 de cano convencional · ${fs(comprMm, 0)} mm (conta) · ${r.acima} acima e ${nFuros(o) - r.acima} abaixo do traço · conferir` },
      parafusosPorAltura(r.furos, s?.comprimentoMm),
    ]
    if (s) {
      m.push({ rot: 'Sindesmose', tamanho: 'tz-sindesmose-manual' as const, val: fmt0(s.comprimentoMm), un: 'mm', destaque: true, nota: `${fs(s.alturaMm, 0)} mm acima do plafond · ${fs(s.anguloComPlafond, 0)}° com ele` })
    }
    return m
  },
  aviso: (p, mmPx, o) => {
    if (anatomica(o.modeloFibula)) return 'Confira o lado e a escala. Posicione a placa manualmente.'
    if (!p.placaA || !p.placaB || !p.tracoA) return null
    const { r } = geo(p, mmPx, o)
    if (r.acima < DIM_TZ.furosAcima) return `Só ${r.acima} furo${r.acima === 1 ? '' : 's'} acima do traço: a regra pede três (seis corticais; AO, a conferir).`
    return null
  },
}

const PLANEJADOR_TZ: Planejador = {
  chaves: ['plafondA', 'plafondB', 'fibLatP', 'fibLat', 'malLat', 'tfA', 'tfB', 'fibMed', 'tibMed'],
  levar: ['tracoA', 'tracoB'],
  reduzir: (p, mmPx) => {
    const r = reduzirFibula(p as MarcosTornozelo, mmPx, REFERENCIAS_TORNOZELO.espacoClaroTibiofibularMm.valor)
    return { p: r.p, escolha: escolhaReducao(`${fs(r.translacaoMm, 1)} mm para medial`, `o fragmento distal da fíbula translada ao longo do plafond só o que passa do espaço claro tibiofibular normal (hoje ${fs(r.espacoHojeMm, 1)} mm; normal ≈${r.normalMm} mm, ${REFERENCIAS_TORNOZELO.espacoClaroTibiofibularMm.fonte.split(';')[0]}); comprimento e rotação da fíbula não se veem numa AP só: confira`),
      resumo: { rot: 'Redução', val: fs(r.translacaoMm, 1), un: 'mm', nota: `espaço tibiofibular ${fs(r.espacoHojeMm, 1)} mm → até ${r.normalMm}; comprimento e rotação: conferir` } }
  },
  planejar: (q, mmPx, o) => {
    // O algoritmo automático estima uma placa reta. Não aplique o plano a um produto diferente.
    if (o.modeloFibula) return null
    if (!q.fibLatP || !q.tibMed || !q.fibMed || !(mmPx > 0)) return null
    const pl = planejarTornozelo(q as MarcosTornozelo, mmPx, o.sind !== 0)
    if (pl.r.furos.some((f) => !Number.isFinite(f.comprimentoMm))) return null
    const s = pl.r.sind
    return {
      impl: { placaA: pl.placaA, placaB: pl.placaB, ...(s ? { sindA: s.a, sindB: s.b } : {}) },
      opcoes: { furos: pl.furos, sind: s ? 1 : 0 }, escolhas: pl.escolhas,
      resumo: [
        { rot: 'Terço de tubo', tamanho: 'tz-placa' as const, val: String(pl.furos), un: 'furos', destaque: true, nota: `${pl.r.acima} acima do traço` },
        parafusosPorAltura(pl.r.furos, s?.comprimentoMm),
        ...(s ? [{ rot: 'Sindesmose', tamanho: 'tz-sindesmose' as const, val: fmt0(s.comprimentoMm), un: 'mm', destaque: true, nota: `a ${fmt0(s.alturaMm)} mm do plafond · 4 corticais` }] : []),
      ],
    }
  },
  reducao: (hoje, red, k) => <HojeReduzido a={hoje.fibLat} b={hoje.malLat} ra={red.fibLat} rb={red.malLat} k={k} />,
  rotuloSao: (q) => vec(q.fibLatP.x + 30, q.fibLatP.y - 40),
}

export const IMPL_TZ_PLANO: Implante = comPlanejar(BASE, PLANEJADOR_TZ)
export const TZ_CORTICAIS = { fibLatP: vec(213, 300), tibMed: vec(612, 480) }
export const TZ_ROT_CORTICAIS = { fibLatP: 'cortical lateral da fíbula, bem acima do traço', tibMed: 'cortical medial da tíbia, 2 a 3 cm acima do plafond' }
