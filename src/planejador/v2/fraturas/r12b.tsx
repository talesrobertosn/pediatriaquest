import { avaliarClavicula } from '../laudo/criteriosClavicula'
/**
 * Rodada 12b: clavícula (diáfise), olécrano, supracondiliana infantil e calcâneo, na mesma tela das fraturas da v2
 * (Fratura.tsx). Só interface e desenho: as medidas vêm do núcleo do PC (nucleo/clavicula, olecrano, supracondiliana,
 * calcaneo e as reaproveitadas do rádio distal), sem recalcular nada aqui. Valores de referência só com a fonte do
 * núcleo e o selo "conferir". Classificações como ajuda (critérios); quem escolhe é a pessoa.
 *
 * Os moldes (fios e cerclagem, fios da supracondiliana, parafusos da
 * tuberosidade) são do modelo educacional, sem fonte e sem marca: as dimensões em DIM_R12B servem só para o desenho
 * ficar na escala. Diâmetros que vêm de uma fonte (fio de 1,6 mm, canulado de 6,5 mm) saem das REFERENCIAS do núcleo.
 */
import { SeletorImplante } from '../moldes/SeletorImplante'
import { CATALOGO_CLAVICULA, PAGINA_CLAVICULA, PARAFUSOS_CLAVICULA } from '../../nucleo/implantes/catalogo/medartisClavicula'
import { ITENS_CLAV, assentarPlaca, corticalSuperiorReduzida, faixaLateralReduzida, modeloClav } from './claviculaPlaca'
import { FONTE_PENNOCK, resumoPennock } from '../laudo/criterios'
import { BotaoOutroLadoLarguras, cartaoLarguras } from '../contralateral/Larguras'
import { SegP } from './SegPergunta'
import { ajustarCirculo, dist, esc, medio, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import {
  REFERENCIAS_CLAVICULA, anguloEntreFragmentos, desvioEmLarguras, encurtamentoHill, encurtamentoLazarides, encurtamentoSilva,
} from '../../nucleo/clavicula'
import { REFERENCIAS_OLECRANO, distanciaAReta, distanciaAoLongoDoEixoAteReta, fiosBandaTensao, fracaoIncisura } from '../../nucleo/olecrano'
import {
  REFERENCIAS_SUPRACONDILIANA, anguloBaumann, cruzamentoDosFios, diferencaContralateral, fiosNoFoco, linhaRadiocapitelar, linhaUmeralAnterior, type ZonaLUA,
} from '../../nucleo/supracondiliana'
import { LiteraturaCalcaneo } from './LiteraturaCalcaneo'
import { REFERENCIAS_CALCANEO, alturaCalcaneo, anguloBohler, anguloGissane, desvioMm, larguraPerpendicularAoEixo } from '../../nucleo/calcaneo'
import { CatalogoOlecrano, DesenhoPlacaOle } from './CatalogoOlecrano'
import { placaOle, PLACA_OLE_INICIAL } from '../../nucleo/implantes/placasOlecrano'
import { compararContralateral, degrauEGap } from '../../nucleo/radioDistal'
import { ativo } from '../../ativos'
import { Passo, type Medida } from '../Tela'
import { Etiqueta, Molde, MOLDE, Traco, caminhoCirculo } from '../VisorSvg'
import { aj, RotAjuda } from '../ajuda'
import { COR, f1, fs } from '../joelho/comum'
import { CerclagemMolde, FioMolde, FuroPerfil, Parafuso, PlacaMolde, placaRetaPerfil } from '../moldes/implantes'
import type { Config, Etapa, Implante, Opcoes } from './Fratura'
import { MOLDES_PROJECAO } from './moldesProjecao'
import { comPlanejar, escolhaReducao, HojeReduzido, type Planejador } from './ladoSao'
import { DIM_BANDA, fmt0, planejarBanda, planejarClavicula, reduzirClavicula, reduzirOlecrano } from '../../nucleo/autoFraturas'

const g = (v: number) => (Number.isFinite(v) ? `${f1(v)}` : '—')
const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f1(v)}` : '—')
const faixa = (f: readonly number[] | null) => (f ? f.map((v) => f1(v).replace(/,0$/, '')).join(' a ') : '—')
const inteiro = (v: number) => f1(v).replace(/,0$/, '')

/** Dimensões do molde educacional (mm), sem fonte: só para o desenho ficar na escala. */
export const DIM_R12B = {
  cerclagem: { furoMm: 2 },
}

/** Campo numérico opcional do painel (o valor do outro lado, digitado). */
export function Campo({ rot, val, un, max, aoMudar }: { rot: string; val: number; un: string; max: number; aoMudar: (v: number) => void }) {
  return <label className="v-campo v-medida-opcional"><span style={{ fontWeight: 600 }}>{rot}</span>
    <span><input type="number" inputMode="decimal" step={1} min={0} max={max} placeholder="—" value={val > 0 ? val : ''}
      onChange={(ev) => { const v = ev.target.value === '' ? 0 : +ev.target.value; aoMudar(v > 0 && v <= max ? v : 0) }} /> {un}</span></label>
}

/** círculo pelos pontos (só desenho: o núcleo mede; aqui é a linha de construção sobre a imagem) */
function circulo(pts: Vec[]) {
  try { const c = ajustarCirculo(pts); return c.raio > 0 && Number.isFinite(c.raio) ? c : null } catch { return null }
}

/* ======================================================================================================
   CLAVÍCULA (diáfise)
   ====================================================================================================== */

const RC = REFERENCIAS_CLAVICULA
const ajC = (id: string) => aj('clavicula', id)
// eixos orientados de medial para lateral (convenção do núcleo)
const fragMedial = (p: Record<string, Vec>) => ({ prox: p.medA, dist: p.medB })
const fragLateral = (p: Record<string, Vec>) => ({ prox: p.latA, dist: p.latB })
const COMINUICAO = ['Simples', 'Uma borboleta', 'Mais de 3 fragmentos ou segmentar']

function medidasClavicula(p: Record<string, Vec>, mmPx: number, _m: boolean, o: Opcoes): Medida[] {
  const hill = encurtamentoHill(fragMedial(p), p.pontaMed, p.pontaLat, mmPx)
  const silva = encurtamentoSilva(fragMedial(p), fragLateral(p), p.pontaMed, p.pontaLat, mmPx)
  const d = desvioEmLarguras(p.csA, p.csB, p.csLat, p.largA, p.largB, mmPx)
  const [enc, desloc] = avaliarClavicula(hill.mm, d.larguras, _m)
  const ang = anguloEntreFragmentos(fragMedial(p), fragLateral(p))
  return [
    { rot: 'Encurtamento (Hill)', val: sinal(hill.mm), un: 'mm', destaque: true, ajuda: ajC('2.1-encurtamento-hill'), atencao: !!enc.fora,
      nota: `Bissetriz ${sinal(silva.mm)} mm · regra do modelo, sem fonte · conferir`, mais: `${enc.avaliado ? '> 20 mm é fator relativo (RW34, p. 1208)' : 'Calibre para comparar em mm'} · erro padrão entre leitores de 5,7 mm (Thorsmark, tab. 1) · conferir` },
    { rot: 'Desvio', val: Number.isFinite(d.larguras) ? fs(d.larguras, 1) : '—', un: 'larguras', ajuda: ajC('2.4-desvio-larguras'), atencao: !!desloc.fora,
      nota: `${g(d.translacaoMm)} mm de translação`, mais: `RW34: mais de ${RC.desvioEmLargurasDiafise.valor} largura = desviada · só a AP · conferir` },
    { rot: 'Angulação', val: g(ang), un: '°', ajuda: ajC('2.5-angulacao'), nota: 'entre os fragmentos', mais: 'entre os eixos dos fragmentos · sem limiar com fonte' },
    { rot: 'Cominuição', val: COMINUICAO[o.com ?? 0], ajuda: ajC('2.6-cominuicao'), nota: 'marcada por você', mais: 'RW34: mais de 3 fragmentos ou segmentar entra nas indicações relativas · conferir' },
  ]
}

function extrasClavicula(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  if (!dist(p.csB, p.csA)) return null
  const u = unit(sub(p.csB, p.csA))
  return <>
    {/* cortical superior do fragmento medial prolongada até o fragmento lateral: o desvio é a distância até ela */}
    {(passo !== 'marcar' || etapa === 'Cortical superior') && <Traco a={p.csA} b={soma(p.csB, esc(u, dist(p.csB, p.csLat) * 1.2))} k={k} cor={COR.eixo} larg={1} tracejado />}
    {(passo !== 'marcar' || etapa === 'Pontas') && <Traco a={p.pontaMed} b={p.pontaLat} k={k} cor="#fff" larg={1} tracejado />}
  </>
}

/** A AP mostra o perfil da placa superior. A curvatura no plano axial aparece na vista superior do painel. */
export function geoPlacaClav(p: Record<string, Vec>, mmPx: number, o: Opcoes) {
  const modelo = modeloClav(o.placaClav), d = unit(sub(p.placaB, p.placaA))
  const em = (mm: number) => soma(p.placaA, esc(d, mm / mmPx))
  const fim = em(modelo.comprimentoMm)
  const placa = placaRetaPerfil(p.placaA, fim, p.largB, modelo.espessuraMm, mmPx)
  const centrosMm = modelo.centros.map(x => o.inverterClav ? modelo.comprimentoMm - x : x)
  const centros = centrosMm.map(em)
  // Envelope com o comprimento nominal completo, sem prolongar as extremidades.
  const contorno = [p.placaA, fim, placa.externo(fim), placa.externo(p.placaA)]
  return { d, placa, modelo, contorno, centros, centrosMm, dentro: esc(placa.fora, -1) }
}

/**
 * A placa assentada na cortical superior reduzida (curva pelos marcos), quando os marcos da redução existem; sem eles
 * fica a placa reta do geoPlacaClav.
 */
export function placaClavAssentada(p: Record<string, Vec>, mmPx: number, o: Opcoes) {
  const G = geoPlacaClav(p, mmPx, o)
  const red = corticalSuperiorReduzida(p, mmPx)
  if (!red) return { G, curva: null, a: null, red: null }
  const osso = p.medB ?? p.largA
  const a = assentarPlaca(red.curva, p.placaA, p.placaB, G.modelo.comprimentoMm, G.centrosMm, G.modelo.espessuraMm, mmPx, osso)
  return { G, curva: red.curva, a, red: red.reduzido }
}

const IMPL_CLAV: Implante = {
  inicial: { placaA: vec(470, 214), placaB: vec(1090, 226) }, marcos: ['placaA', 'placaB'], opcoes: { placaClav: 28, paraf: 16 }, foco: { x: 330, y: 40, w: 900, h: 470 },
  frase: 'Confira o lado, escolha o tamanho e arraste a placa sobre a cortical superior reduzida. O segundo ponto orienta a placa.',
  controles: (o, set) => {
    const m = modeloClav(o.placaClav)
    const i = m.parafusos.indexOf(o.paraf)
    const trocar = (placaClav: number) => {
      const n = modeloClav(placaClav), lista = n.parafusos
      const paraf = lista.includes(o.paraf) ? o.paraf : lista.reduce((b, x) => Math.abs(x - o.paraf) < Math.abs(b - o.paraf) ? x : b, lista[0])
      set({ ...o, placaClav, paraf })
    }
    return <>
      <SeletorImplante titulo="Placa superior da clavícula" itens={ITENS_CLAV} valor={m.id} aoMudar={trocar} />
      <div style={{ fontSize: 14 }}>
        <strong>Vista superior · {m.lado}{m.conv ? '' : ' · confira o lado'}</strong>
        <svg role="img" aria-label={m.titulo} width="100%" height="98" viewBox={`-1 -1 ${m.comprimentoMm + 2} 30`}>
          <path d={m.contorno} fill="#99d5ed" stroke="#164665" strokeWidth={0.35} fillRule="evenodd"
            transform={o.inverterClav ? `translate(${m.comprimentoMm} 28) rotate(180)` : undefined} />
        </svg>
        <label><input type="checkbox" checked={!!o.inverterClav} onChange={e => set({ ...o, inverterClav: Number(e.currentTarget.checked) })} /> Inverter as extremidades</label>
        {m.conv
          ? <>
            <p className="v-nota">Espessura de {fs(m.espessuraMm, 1)} mm · {m.fonte}</p>
            <p className="v-nota">Placa reta: na cirurgia ela é moldada à curva da clavícula. O AO lembra que a de reconstrução pode deformar na clavícula. <a href="#/implantes?aba=convencionais">Ver medidas e onde se aplica</a></p>
          </>
          : <>
            <p className="v-nota">Espessura de 3,4 mm · <a href={CATALOGO_CLAVICULA + '#page=108'} target="_blank" rel="noreferrer">Catálogo Medartis, p. 108</a></p>
            <p className="v-nota">Molde aproximado pelas dimensões publicadas. Confira com o molde oficial do fabricante. A AP mostra apenas o perfil. Confira o sentido da placa e a posição dos furos.</p>
          </>}
      </div>
      <Passo rot={<RotAjuda item={ajC('2.9-comprimento-parafuso')!}>Parafusos {m.rotParafuso}</RotAjuda>} val={i < 0 ? '—' : o.paraf + ' mm'}
        menos={() => set({ ...o, paraf: m.parafusos[Math.max(0, i - 1)] })}
        mais={() => set({ ...o, paraf: m.parafusos[Math.min(m.parafusos.length - 1, i + 1)] })} />
      <details style={{ fontSize: 14 }}>
        <summary>Parafusos, ângulos e limites</summary>
        {m.conv
          ? <p>Cortical 3,5 · {m.parafusos.join(', ')} mm · {m.fonteParafuso}. Broca 2,5 e macho 3,5.</p>
          : <>
            <p>TriLock A-5850 e cortical A-5800 de Ø 2,8 mm · {PARAFUSOS_CLAVICULA.join(', ')} mm.
              {' '}<a href={CATALOGO_CLAVICULA + '#page=105'} target="_blank" rel="noreferrer">Catálogo, p. 105</a></p>
            <p>O <a href={PAGINA_CLAVICULA} target="_blank" rel="noreferrer">fabricante</a> informa variação de ±15° no bloqueio TriLock.
              Os ângulos nominais por furo e as larguras não têm cotas nas fontes consultadas. Os centros foram estimados pela figura.</p>
          </>}
        <p>A placa assenta na cortical superior já reduzida (linha tracejada) e segue a curva dela. Parafusos esquemáticos,
          perpendiculares à placa. A simulação usa uma única medida para todos e deixa livre a região entre as pontas marcadas.
          Confira cada trajetória e comprimento.</p>
      </details>
    </>
  },
  desenho: (p, mmPx, k, o) => {
    if (!(mmPx > 0) || !Number.isFinite(mmPx) || !p.placaA || !p.placaB || !p.largB || !dist(p.placaA, p.placaB)) return null
    const { G, curva, a, red } = placaClavAssentada(p, mmPx, o), m = G.modelo
    const temParaf = m.parafusos.includes(o.paraf)
    const eixo = a ? unit(sub(a.fim, a.inicio)) : G.d
    const ocupado = (c: Vec) => {
      if (!temParaf || !p.pontaMed || !p.pontaLat) return false
      const ref = red?.pontaLat ?? p.pontaLat
      const x = ponto(sub(c, p.pontaMed), eixo) * mmPx, y = ponto(sub(c, ref), eixo) * mmPx
      return Math.min(x, y) > m.diametroMm / 2 || Math.max(x, y) < -m.diametroMm / 2
    }
    const rotulo = m.conv ? `${m.linha} · ${m.furos} furos · ${m.comprimentoMm} mm` : `Medartis APTUS 2,8 · ${m.comprimentoMm} mm · ${m.lado} · A-4851.${m.id}`
    const parafRot = `${m.conv ? 'Cortical 3,5' : 'Ø 2,8'} × ${o.paraf} mm · conferir`
    if (!a || !curva || !red) {
      return <>
        <PlacaMolde contorno={G.contorno} k={k} />
        {G.centros.map((c, i) => ocupado(c)
          ? <Parafuso key={i} a={G.placa.externo(c)} b={soma(c, esc(G.dentro, o.paraf / mmPx))} diamMm={m.diametroMm} mmPx={mmPx} k={k} tipo="cortical" />
          : <FuroPerfil key={i} externo={G.placa.externo(c)} interno={c} diamMm={m.diametroMm} mmPx={mmPx} k={k} />)}
        <Etiqueta referencia={['clavicula', 'aptus-clavicula']} p={soma(p.placaA, esc(G.placa.fora, G.placa.esp + 10 * k))} k={k} cor={MOLDE.ciano}>{rotulo}</Etiqueta>
        {temParaf && <Etiqueta referencia={['clavicula', 'aptus-parafuso']} p={soma(p.placaA, esc(G.dentro, o.paraf / mmPx + 20 * k))} k={k} cor={MOLDE.ciano}>{parafRot}</Etiqueta>}
      </>
    }
    const faixa = faixaLateralReduzida(red, p.largA && p.largB ? dist(p.largA, p.largB) : 0, a.fora)
    const cx = curva.pts.filter((_, i) => i % 3 === 0)
    return <>
      {/* osso reduzido: a cortical superior que a placa toca e a silhueta do fragmento lateral já no lugar */}
      <path d={'M' + cx.map(q => `${q.x},${q.y}`).join('L')} fill="none" stroke="#fde68a" strokeWidth={1.6 * k} strokeDasharray={`${6 * k} ${4 * k}`} opacity={0.9} />
      {faixa && <path d={'M' + faixa.map(q => `${q.x},${q.y}`).join('L') + 'Z'} fill="#fde68a" fillOpacity={0.12} stroke="#fde68a" strokeWidth={1.2 * k} strokeDasharray={`${5 * k} ${4 * k}`} />}
      <PlacaMolde contorno={a.contorno} k={k} />
      {a.centros.map((c, i) => ocupado(c.c)
        ? <Parafuso key={i} a={c.externo} b={soma(c.c, esc(c.dentro, o.paraf / mmPx))} diamMm={m.diametroMm} mmPx={mmPx} k={k} tipo="cortical" />
        : <FuroPerfil key={i} externo={c.externo} interno={c.c} diamMm={m.diametroMm} mmPx={mmPx} k={k} />)}
      <Etiqueta referencia={['clavicula', 'aptus-clavicula']} p={soma(a.inicio, esc(a.fora, m.espessuraMm / mmPx + 10 * k))} k={k} cor={MOLDE.ciano}>{rotulo}</Etiqueta>
      {faixa && <Etiqueta referencia={null} p={soma(faixa[1], esc(a.fora, -dist(faixa[1], faixa[2]) - 12 * k))} k={k} cor="#fde68a">lateral reduzido</Etiqueta>}
      {temParaf && <Etiqueta referencia={['clavicula', 'aptus-parafuso']} p={soma(a.centros[0]?.c ?? a.inicio, esc(a.centros[0]?.dentro ?? esc(a.fora, -1), o.paraf / mmPx + 20 * k))} k={k} cor={MOLDE.ciano}>{parafRot}</Etiqueta>}
    </>
  },
  medidas: (p, mmPx, o) => {
    if (!(mmPx > 0) || !Number.isFinite(mmPx) || !p.placaA || !p.placaB || !p.largB || !dist(p.placaA, p.placaB)) return []
    const G = geoPlacaClav(p, mmPx, o), m = G.modelo
    const foco = medio(p.pontaMed, p.pontaLat), uMed = unit(sub(p.medA, p.medB))
    const med = G.centros.filter(c => ponto(sub(c, foco), uMed) > 0).length
    const temParaf = m.parafusos.includes(o.paraf)
    return [
      m.conv
        ? { rot: 'Convencional · ' + m.linha, val: m.furos + ' furos', destaque: true, nota: m.fonte }
        : { rot: 'Medartis ' + m.linha + ' · ' + m.lado, val: 'A-4851.' + m.id, destaque: true, nota: 'Catálogo Medartis, p. 108' },
      { rot: 'Placa superior · ' + m.furos + ' furos', tamanho: 'clav-placa' as const, val: String(m.comprimentoMm), un: 'mm', nota: `${med} furos mediais, ${m.furos - med} laterais · conferir` },
      { rot: 'Parafusos ' + m.rotParafuso, tamanho: 'catalogo-parafuso' as const, val: temParaf ? String(o.paraf) : '—', un: 'mm', ajuda: ajC('2.9-comprimento-parafuso'),
        nota: 'simulação · conferir', mais: `a fonte descreve ${faixa(RC.parafusoSuperiorMulherMm.faixa)} mm (mulher) e ${faixa(RC.parafusoSuperiorHomemMm.faixa)} mm (homem) · RW34 · conferir` },
      { rot: 'Zona de risco', val: `< ${inteiro((RC.veiaSubclaviaDaCorticalPosteriorMm.valor ?? NaN) / 10)}`, un: 'cm', nota: 'veia subclávia, metade medial', mais: 'distância da veia subclávia à cortical posterior, na metade medial (RW34): broca sem mergulhar · conferir' },
    ]
  },
}

/** Planejar sozinho da clavícula: no lado são (marcos C) ou com o fragmento lateral reduzido (reserva). */
const PLANEJADOR_CLAV: Planejador = {
  chaves: ['medA', 'medB', 'latA', 'latB', 'csA', 'csB', 'csLat', 'largA', 'largB'],
  levar: ['pontaMed', 'pontaLat'],
  reduzir: (p, mmPx) => {
    const r = reduzirClavicula(p, mmPx)
    return { p: r.p, escolha: escolhaReducao(`${fs(Math.abs(r.graus), 0)}° · ${fs(r.translacaoMm, 0)} mm`, `o fragmento lateral gira até continuar o eixo do medial e encosta ponta com ponta (encurtamento de hoje ≈${fs(r.encurtamentoMm, 0)} mm)`),
      resumo: { rot: 'Redução', val: fs(r.translacaoMm, 0), un: 'mm', nota: `${fs(Math.abs(r.graus), 0)}° de giro · ponta com ponta` } }
  },
  planejar: (q, mmPx, o) => {
    if (!q.csA || !q.largA || !(mmPx > 0)) return null
    const m = modeloClav(o.placaClav), r = planejarClavicula(q, mmPx, m)
    if (!m.parafusos.includes(r.paraf)) return null
    if (m.conv) r.escolhas[0] = { ...r.escolhas[0], fonte: m.fonte }
    return {
      impl: { placaA: r.placaA, placaB: r.placaB }, opcoes: { placaClav: m.id, paraf: r.paraf }, escolhas: r.escolhas, avisos: r.avisos,
      resumo: [
        m.conv
          ? { rot: 'Convencional · ' + m.linha, val: m.furos + ' furos', destaque: true, nota: m.comprimentoMm + ' mm (conta) · conferir' }
          : { rot: 'Medartis APTUS 2,8 · ' + m.lado, val: 'A-4851.' + m.id, destaque: true, nota: m.comprimentoMm + ' mm · ' + m.furos + ' furos · conferir' },
        { rot: 'Parafusos', tamanho: 'clav-parafusos' as const, val: fmt0(r.paraf), un: 'mm', destaque: true, nota: `altura ${fs(r.alturaMm, 1)} mm + 2 · bicorticais` },
      ],
    }
  },
  reducao: (hoje, red, k) => <HojeReduzido a={hoje.latB} b={hoje.latA} ra={red.latB} rb={red.latA} k={k} />,
  rotuloSao: (q) => vec(q.latB.x - 60, q.latB.y + 260),
}

// Caso real: AP da clavícula, fratura do terço médio com encurtamento e fragmentos pequenos inclinados (Hellerhoff).
// Sem marcador de lado nem régua: lateral (acrômio e úmero) à esquerda da imagem, medial (coluna) à direita.
// Imagem inteira, reduzida de 1741×618 para 1600×568. Pontos postos olhando a imagem ampliada.
const CL = { w: 1600, h: 568 }
const CL_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 156 px = 25 mm só como escala de exemplo (≈0,16 mm/px, altura da diáfise de cerca de 12 mm)
  calA: vec(60, 530), calB: vec(216, 530),
  medA: vec(1050, 258), medB: vec(850, 210), latA: vec(720, 310), latB: vec(500, 258),
  pontaMed: vec(772, 178), pontaLat: vec(820, 350),
  csA: vec(1000, 207), csB: vec(805, 162), csLat: vec(780, 290), largA: vec(840, 168), largB: vec(840, 248),
}
const ETAPAS_CLAV: Etapa[] = [
  { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] },
  { titulo: 'Fragmento medial', acao: 'Dois pontos no meio do fragmento medial (do esterno): o segundo perto do foco.', marcos: ['medA', 'medB'] },
  { titulo: 'Fragmento lateral', acao: 'Dois pontos no meio do fragmento lateral: o primeiro perto do foco.', marcos: ['latA', 'latB'] },
  { titulo: 'Pontas', acao: 'A ponta do fragmento medial e a do lateral, no foco.', marcos: ['pontaMed', 'pontaLat'] },
  { titulo: 'Cortical superior', acao: 'Cortical superior do fragmento medial (dois pontos) e a do lateral junto ao foco.', marcos: ['csA', 'csB', 'csLat'] },
  { titulo: 'Altura no foco', acao: 'Corticais superior e inferior do fragmento medial, no foco.', marcos: ['largA', 'largB'] },
  { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
]
const ROT_CLAV: Record<string, string> = {
  medA: 'fragmento medial, ponto medial', medB: 'fragmento medial, junto ao foco', latA: 'fragmento lateral, junto ao foco', latB: 'fragmento lateral, ponto lateral',
  pontaMed: 'ponta do fragmento medial', pontaLat: 'ponta do fragmento lateral', csA: 'cortical superior medial, ponto 1', csB: 'cortical superior medial, ponto 2',
  csLat: 'cortical superior do fragmento lateral', largA: 'altura no foco: cortical superior', largB: 'altura no foco: cortical inferior', placaA: 'placa, ponta lateral', placaB: 'placa, direção',
}
const controlesClav = (o: Opcoes, set: (o: Opcoes) => void) => <><p className="v-nota">AP em pé com toda a clavícula, se possível. Confira em AP inclinada para cima. Use Hill se o fragmento medial estiver acima do lateral. O encurtamento varia com a posição e o leitor.</p><SegP cheio pergunta="Quanta cominuição há? (você marca)" opcoes={COMINUICAO.map((r, v) => ({ v, r: v === 2 ? 'Mais de 3 ou segmentar' : r }))} valor={o.com ?? 0} aoMudar={(v) => set({ ...o, com: v })} /></>

const CLASS_CLAV = [
  { nome: 'Robinson', pergunta: 'Diáfise = tipo 2. Pelo desvio medido (confirme visualmente o contato das corticais) e pela cominuição que você marcou.', opcoes: [
    { v: '2A1', criterio: 'alinhamento cortical mantido, sem desvio' }, { v: '2A2', criterio: 'alinhamento cortical mantido, angulada' },
    { v: '2B1', criterio: 'desviada, simples ou com uma borboleta' }, { v: '2B2', criterio: 'desviada, segmentar ou cominuta' }] },
  { nome: 'Allman', pergunta: 'Onde está o traço? A divisão em terços é visual; Allman não considera desvio, cominuição nem encurtamento.', opcoes: [
    { v: 'I', criterio: 'terço médio' }, { v: 'II', criterio: 'terço distal (lateral)' }, { v: 'III', criterio: 'terço proximal (medial)' }] },
  { nome: 'AO/OTA 15.2', pergunta: 'Diáfise, pelo traço e pelos fragmentos.', opcoes: [
    { v: 'A', criterio: 'simples' }, { v: 'B', criterio: 'em cunha' }, { v: 'C', criterio: 'multifragmentar' }] },
]

// Panorâmica com as duas clavículas (Lazarides): sem radiografia aberta boa, abre vazio pedindo a do usuário.
const PANO_INICIAL: Record<string, Vec> = { calA: vec(60, 760), calB: vec(216, 760), lesEst: vec(700, 420), lesAcr: vec(150, 300), sadEst: vec(900, 420), sadAcr: vec(1450, 300) }

/* ======================================================================================================
   OLÉCRANO
   ====================================================================================================== */

const RO = REFERENCIAS_OLECRANO
const ajO = (id: string) => aj('olecrano', id)
const eixoUlna = (p: Record<string, Vec>) => ({ prox: p.ulA, dist: p.ulB })
const incisura = (p: Record<string, Vec>) => [p.inc1, p.inc2, p.inc3, p.inc4]

function medidasOlecrano(p: Record<string, Vec>, mmPx: number, _m: boolean, o: Opcoes): Medida[] {
  const dg = degrauEGap(p.supA, p.supB, p.bDist, p.bProx, mmPx)
  const arco = fracaoIncisura(incisura(p), p.bDist)
  const fi = arco && arco.fracao >= 0 && arco.fracao <= 1 ? arco : null
  return [
    { rot: 'Afastamento articular', val: g(dg.gapMm), un: 'mm', destaque: true, ajuda: ajO('2.1-gap-degrau'),
      nota: `degrau ${g(dg.degrauMm)} mm`, mais: 'Mayo I sem desvio, II e III desviadas. Concordância entre observadores no RX de κ 0,32 (Harbrecht et al., 2024). Confira estabilidade e cominuição.' },
    { rot: 'Incisura no fragmento proximal', val: fi ? inteiro(fi.fracao * 100) : '—', un: '%', ajuda: ajO('2.2-fracao-incisura'), atencao: !fi,
      nota: fi ? 'fração angular no perfil' : 'confira a ordem do arco e a borda distal do traço', mais: 'O arco projetado não mede a quantidade de osso removido. Confira o perfil, a estabilidade e o mecanismo extensor.' },
    { rot: 'Cominuição', val: o.com === 1 ? 'Sim' : o.com === 0 ? 'Não' : 'A conferir', ajuda: ajO('2.3-cominuicao'), nota: 'avaliação manual', mais: 'Mayo A (não) ou B (sim)' },
    { rot: 'Umeroulnar', val: o.inst === 1 ? 'Instável' : o.inst === 0 ? 'Estável' : 'A conferir', ajuda: ajO('2.4-estabilidade-umeroulnar'), nota: 'avaliação manual', mais: 'Mayo III = instável (RW40)' },
  ]
}

function extrasOlecrano(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const c = circulo(incisura(p))
  const u = unit(sub(p.supB, p.supA))
  return <>
    {c && (passo !== 'marcar' || etapa === 'Incisura') && <Molde d={caminhoCirculo(c.centro, c.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}
    {(passo !== 'marcar' || etapa === 'Superfície articular' || etapa === 'Bordas do traço') && <Traco a={soma(p.supA, esc(u, -dist(p.supA, p.bProx) * 1.3))} b={p.supB} k={k} cor={COR.eixo} larg={1} tracejado />}
    {(passo !== 'marcar' || etapa === 'Traço posterior') && <Traco a={p.tPost} b={p.bDist} k={k} cor={COR.traco} larg={1.2} tracejado />}
  </>
}

/** Os fios (1, 2) cujo trajeto passa dentro do círculo da incisura marcada (na projeção, intra-articular). */
export function fiosNaIncisura(p: Record<string, Vec>): number[] {
  const c = circulo(incisura(p))
  if (!c) return []
  const dentro = (a: Vec, b: Vec) => {
    const ab = sub(b, a), t = Math.max(0, Math.min(1, ponto(sub(c.centro, a), ab) / (ponto(ab, ab) || 1)))
    return dist(c.centro, soma(a, esc(ab, t))) < c.raio
  }
  return [[p.f1E, p.f1P], [p.f2E, p.f2P]].flatMap(([a, b], i) => (a && b && dentro(a, b) ? [i + 1] : []))
}
const DIAM_FIO = RO.diametroFioMm.valor ?? 1.6

/** Planejar sozinho da banda de tensão: no lado são, ou com o fragmento proximal reduzido (reserva). */
const PLANEJADOR_OLE: Planejador = {
  chaves: ['ponta', 'inc1', 'inc2', 'inc3', 'inc4', 'ulA', 'ulB', 'cantA', 'cantB', 'cpA', 'cpB'],
  levar: ['tPost', 'bDist'],
  reduzir: (p, mmPx) => {
    const r = reduzirOlecrano(p, mmPx)
    return { p: r.p, escolha: escolhaReducao(`${fs(r.translacaoMm, 0)} mm`, 'o fragmento proximal translada até a borda articular dele encontrar a do fragmento distal'),
      resumo: { rot: 'Redução', val: fs(r.translacaoMm, 0), un: 'mm', nota: 'borda proximal sobre a distal' } }
  },
  planejar: (q, mmPx) => {
    const c = circulo(incisura(q))
    if (!c || !q.ponta || !(mmPx > 0)) return null
    const r = planejarBanda(q, mmPx, c, RO.furoDaCorticalPosteriorMm.valor ?? 5)
    if (!r) return null
    return {
      impl: { f1E: r.f1.e, f1P: r.f1.p, f2E: r.f2.e, f2P: r.f2.p, furo: r.furo }, opcoes: { tipo: 0 }, escolhas: r.escolhas,
      resumo: [
        { rot: 'Fios', tamanho: 'banda-fios' as const, val: `${fmt0(r.f1.comprimentoMm)} · ${fmt0(r.f2.comprimentoMm)}`, un: 'mm', destaque: true, nota: `2 × Ø ${fs(DIAM_FIO, 1)} mm, saindo na cortical anterior` },
        { rot: 'Furo', tamanho: 'banda-furo' as const, val: String(DIM_BANDA.furoAoTracoMm), un: 'mm', destaque: true, nota: `do traço · Ø ${fs(DIM_BANDA.furoMm, 1)} · cerclagem ${DIM_BANDA.cerclagemGauge} G em oito` },
      ],
    }
  },
  reducao: (hoje, red, k) => {
    const c = circulo(incisura(red))
    return <>
      {c && <Molde d={caminhoCirculo(c.centro, c.raio)} k={k} cor={MOLDE.ambar} larg={1.2} veu={0} tracejado />}
      <HojeReduzido a={hoje.inc1} b={hoje.bProx} ra={red.inc1} rb={red.bProx} k={k} />
    </>
  },
  rotuloSao: (q) => vec(q.cpA.x + 40, q.cpA.y + 70),
}
/** o furo do caso pronto, pela mesma regra do Planejar sozinho (furoDaBanda nos marcos e na escala de exemplo do caso) */
export const FURO_OLE_EXEMPLO = vec(479, 1137)
const IMPL_OLE: Implante = {
  inicial: {
    // fios posteriores à incisura (fora do círculo dela, ~3 mm), do olécrano até passar da cortical anterior distal, como no pós real
    f1E: vec(215, 1050), f1P: vec(930, 1085), f2E: vec(225, 1075), f2P: vec(990, 1093),
    // furo a 20 mm distal ao traço posterior (DIM_BANDA.furoAoTracoMm, Rockwood) e 5 mm dentro da cortical posterior: furoDaBanda no caso (AB-12)
    furo: FURO_OLE_EXEMPLO,
    placaA: vec(206, 1132), placaB: vec(945, 1193),
  },
  marcos: ['f1E', 'f1P', 'f2E', 'f2P', 'furo', 'placaA', 'placaB'], opcoes: { tipo: 0, placaOleId: PLACA_OLE_INICIAL, larguraSao1: 0, larguraSao2: 0 }, foco: { x: 60, y: 640, w: 1000, h: 640 },
  ocultos: (o) => (o.tipo === 1 ? ['f1E', 'f1P', 'f2E', 'f2P', 'furo'] : ['placaA', 'placaB']),
  frase: (o) => (o.tipo === 1 ? 'Marque o início proximal da placa e ajuste a direção na face dorsal da ulna.' : 'Arraste a entrada e a ponta dos fios e o furo da cerclagem.'),
  controles: (o, set) => <>
    <SegP cheio pergunta="Qual implante?" opcoes={[{ v: 0, r: 'Banda de tensão' }, { v: 1, r: 'Placa dorsal' }]} valor={o.tipo} aoMudar={(v) => set({ ...o, tipo: v })} />
    {o.tipo === 1 && <CatalogoOlecrano valor={o.placaOleId ?? PLACA_OLE_INICIAL} aoMudar={(id) => set({ ...o, placaOleId: id, larguraSao1: 0, larguraSao2: 0 })} />}
    {o.tipo === 1 && <BotaoOutroLadoLarguras o={o} set={set} osso="ulna" niveis={2} />}
  </>,
  desenho: (p, mmPx, k, o) => {
    if (o.tipo === 1) return <DesenhoPlacaOle p={p} id={o.placaOleId} mmPx={mmPx} k={k} />
    // cerclagem em oito: das pontas dobradas dos fios, cruzando na face dorsal, até o furo transverso
    const m = medio(p.f1E, p.f2E), x = medio(m, p.furo)
    const L = (a: Vec, b: Vec) => fmt0(dist(a, b) * mmPx)
    return <>
      <FioMolde a={p.f1E} b={p.f1P} diamMm={DIAM_FIO} mmPx={mmPx} k={k} gancho />
      <FioMolde a={p.f2E} b={p.f2P} diamMm={DIAM_FIO} mmPx={mmPx} k={k} gancho />
      <CerclagemMolde pts={[p.f1E, x, soma(p.furo, vec(0, -2 / mmPx)), soma(p.furo, vec(0, 2 / mmPx)), x, p.f2E]} furo={p.furo} furoMm={DIM_R12B.cerclagem.furoMm} mmPx={mmPx} k={k} />
      {/* os tamanhos no desenho */}
      <Etiqueta referencia="sem" p={vec(medio(p.f1E, p.f1P).x, medio(p.f1E, p.f1P).y - 10 * k)} k={k} cor={MOLDE.ciano}>Fio {fs(DIAM_FIO, 1)} × {L(p.f1E, p.f1P)} mm</Etiqueta>
      <Etiqueta referencia="sem" p={vec(medio(p.f2E, p.f2P).x, medio(p.f2E, p.f2P).y + 20 * k)} k={k} cor={MOLDE.ciano}>Fio {fs(DIAM_FIO, 1)} × {L(p.f2E, p.f2P)} mm</Etiqueta>
      <Etiqueta referencia="sem" p={vec(p.furo.x + 10 * k, p.furo.y + 22 * k)} k={k} cor={MOLDE.ambar}>Furo Ø {fs(DIM_R12B.cerclagem.furoMm, 1)} · cerclagem {DIM_BANDA.cerclagemGauge} G</Etiqueta>
    </>
  },
  medidas: (p, mmPx, o) => {
    if (o.tipo === 1) {
      const item = placaOle(o.placaOleId)
      if (!item) return []
      return [...cartaoLarguras(o, 2), {
        rot: 'Placa dorsal', tamanho: 'catalogo-comprimento' as const, val: inteiro(item.comprimento), un: 'mm', destaque: true,
        nota: `${item.codigo} · ${item.furos} furos · ${item.lado} · ${item.perfil ? 'perfil 3D' : 'só comprimento'}`,
        mais: `Medartis APTUS TriLock 2,8 · ${item.modelo} · comprimento nominal do catálogo, p. ${item.pagina} · conferir`,
      }]
    }
    const r = fiosBandaTensao({ entrada: p.f1E, ponta: p.f1P }, { entrada: p.f2E, ponta: p.f2P }, eixoUlna(p), p.cantA, p.cantB, p.cpA, mmPx)
    const aoTraco = distanciaAoLongoDoEixoAteReta(p.furo, eixoUlna(p), p.tPost, p.bDist, mmPx)
    const aPost = distanciaAReta(p.furo, p.cpA, p.cpB, mmPx)
    return [
      { rot: 'Paralelismo dos fios', val: g(r.paralelismoGraus), un: '°', destaque: true, ajuda: ajO('2.6-fios-banda-tensao'), nota: `${g(r.separacaoMm)} mm entre eles na entrada`, mais: 'AOSR: paralelos e perto da articulação · conferir' },
      { rot: 'Comprimento dos fios', tamanho: 'banda-fios' as const, val: [fs(dist(p.f1E, p.f1P) * mmPx, 0), fs(dist(p.f2E, p.f2P) * mmPx, 0)].join(' · '), un: 'mm', nota: 'fio 1 / fio 2, da entrada à ponta (o mesmo do desenho)', mais: 'medido no desenho; regra do modelo, sem fonte' },
      { rot: 'Fios × eixo da ulna', val: r.anguloComEixo.map((v) => fs(v, 0)).join(' · '), un: '°', nota: 'fio 1 / fio 2', mais: 'sem ângulo ideal com fonte' },
      { rot: 'Ponta além da cortical anterior', val: r.alemDaCorticalMm.map((v) => fs(v, 0)).join(' · '), un: 'mm', nota: 'fio 1 / fio 2', mais: '+ = a ponta passou da cortical anterior · AOSR: penetrar a cortical anterior · sem limite com fonte' },
      // o núcleo dá negativo quando o furo está distal ao traço: o cartão mostra a distância distal como positiva
      { rot: 'Furo ao traço', val: aoTraco ? sinal(-aoTraco.mm) : '—', un: 'mm', ajuda: ajO('2.7-furo-cerclagem'), nota: '+ = distal ao traço', mais: `medido ao longo da ulna · Rockwood: cerca de ${DIM_BANDA.furoAoTracoMm} mm (2 cm; o AOSR cita ${RO.furoDistalAoTracoMm.valor} mm) · conferir` },
      { rot: 'Furo à cortical posterior', val: g(aPost.mm), un: 'mm', ajuda: ajO('2.7-furo-cerclagem'), nota: 'face dorsal da ulna', mais: `AOSR: ${RO.furoDaCorticalPosteriorMm.valor} mm · conferir` },
    ]
  },
  aviso: (p, _mmPx, o) => {
    if (o.tipo === 1) return null
    const cruza = fiosNaIncisura(p)
    if (cruza.length) return `${cruza.map((i) => `Fio ${i}`).join(' e ')} cruza o círculo da incisura: na projeção, dentro da articulação. Leve o fio para trás da incisura, ao longo da ulna.`
    const fi = fracaoIncisura(incisura(p), p.bDist)
    if (!fi || fi.fracao < 0 || fi.fracao > 1) return 'Confira o contorno da incisura e o ponto articular do traço.'
    return o.com === 1 || fi.fracao > 0.5 ? 'A fonte descreve banda de tensão para traço simples, sem cominuição, proximal ao coronoide (RW40); placa nas cominutivas e nas oblíquas distais ao meio da incisura (Wiegand 2012).' : null
  },
}

// Caso real: perfil do cotovelo direito ("R" da imagem), olécrano com o fragmento proximal puxado pelo tríceps.
// A fonte junta pré e pós-operatório numa imagem; aqui só o pré (colunas 0–1118, linhas 0–1599), sem redução.
const OL = { w: 1119, h: 1600 }
const OL_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 167 px = 25 mm só como escala de exemplo (≈0,15 mm/px, ulna de cerca de 18 mm)
  calA: vec(60, 1540), calB: vec(227, 1540),
  supA: vec(385, 1010), supB: vec(470, 1060), bDist: vec(365, 995), bProx: vec(325, 960),
  inc1: vec(300, 790), inc2: vec(312, 900), inc3: vec(430, 1050), inc4: vec(575, 990),
  ulA: vec(550, 1105), ulB: vec(1000, 1150), cantA: vec(680, 1068), cantB: vec(1000, 1100), cpA: vec(450, 1168), cpB: vec(950, 1205), tPost: vec(345, 1140),
  // ponta (proximal) do olécrano, onde entram os fios: lida na imagem ampliada
  ponta: vec(172, 1010),
}
const ETAPAS_OLE: Etapa[] = [
  { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] },
  { titulo: 'Superfície articular', acao: 'Reta tangente à superfície articular do fragmento distal, junto ao traço.', marcos: ['supA', 'supB'] },
  { titulo: 'Bordas do traço', acao: 'As duas bordas articulares do traço: a do fragmento distal e a do proximal.', marcos: ['bDist', 'bProx'] },
  { titulo: 'Incisura', acao: 'Contorno da incisura, em ordem: da ponta articular do olécrano à ponta do coronoide.', marcos: ['inc1', 'inc2', 'inc3', 'inc4'] },
  { titulo: 'Eixo da ulna', acao: 'Dois pontos no meio da ulna, distal ao coronoide.', marcos: ['ulA', 'ulB'] },
  { titulo: 'Corticais', acao: 'Cortical anterior (dois pontos) e posterior, a dorsal (dois pontos), distal ao traço.', marcos: ['cantA', 'cantB', 'cpA', 'cpB'] },
  { titulo: 'Traço posterior', acao: 'Onde o traço sai na cortical posterior do fragmento distal.', marcos: ['tPost'] },
  { titulo: 'Ponta do olécrano', acao: 'A ponta proximal do olécrano: onde entram os fios.', marcos: ['ponta'] },
  { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
]
const ROT_OLE: Record<string, string> = {
  supA: 'superfície articular, ponto 1', supB: 'superfície articular, ponto 2', bDist: 'borda articular do fragmento distal', bProx: 'borda articular do fragmento proximal',
  inc1: 'incisura: ponta do olécrano', inc2: 'incisura, ponto 2', inc3: 'incisura, ponto 3', inc4: 'incisura: ponta do coronoide', ulA: 'eixo da ulna, proximal', ulB: 'eixo da ulna, distal',
  cantA: 'cortical anterior, ponto 1', cantB: 'cortical anterior, ponto 2', cpA: 'cortical posterior, ponto 1', cpB: 'cortical posterior, ponto 2', tPost: 'traço na cortical posterior', ponta: 'ponta do olécrano',
  f1E: 'fio 1, entrada', f1P: 'fio 1, ponta', f2E: 'fio 2, entrada', f2P: 'fio 2, ponta', furo: 'furo da cerclagem', placaA: 'placa, ponta proximal', placaB: 'placa, direção',
}
const controlesOle = (o: Opcoes, set: (o: Opcoes) => void) => <>
  <SegP cheio pergunta="Há cominuição? (você marca)" opcoes={[{ v: -1, r: 'Conferir' }, { v: 0, r: 'Não' }, { v: 1, r: 'Sim' }]} valor={o.com ?? -1} aoMudar={(v) => set({ ...o, com: v })} />
  <SegP cheio pergunta="A articulação umeroulnar está estável? (você marca)" opcoes={[{ v: -1, r: 'Conferir' }, { v: 0, r: 'Estável' }, { v: 1, r: 'Instável' }]} valor={o.inst ?? -1} aoMudar={(v) => set({ ...o, inst: v })} />
</>
const CLASS_MAYO = [{ nome: 'Mayo', ajuda: ajO('2.1-gap-degrau'), pergunta: 'Pelo desvio (medido acima), pela estabilidade umeroulnar e pela cominuição que você marcou. Reprodutibilidade discutida (Wiegand 2012).', opcoes: [
  { v: 'IA', criterio: 'sem desvio, sem cominuição' }, { v: 'IB', criterio: 'sem desvio, cominuta' },
  { v: 'IIA', criterio: 'desviada, umeroulnar estável, sem cominuição' }, { v: 'IIB', criterio: 'desviada, estável, cominuta' },
  { v: 'IIIA', criterio: 'desviada e instável, sem cominuição' }, { v: 'IIIB', criterio: 'desviada e instável, cominuta' }] }]

// Pós-operatório real (o mesmo paciente, perfil): banda de tensão com dois fios intramedulares e cerclagem.
// Colunas 1120–2237 da fonte, linhas 0–1599, sem redução. Medidas sobre os fios reais, em diâmetros do fio até a
// pessoa digitar o diâmetro.
const OP = { w: 1118, h: 1600 }
const OP_INICIAL: Record<string, Vec> = {
  calA: vec(586, 1245), calB: vec(572, 1255), ulA: vec(525, 1150), ulB: vec(760, 1450), cantA: vec(640, 1150), cantB: vec(870, 1450), cpA: vec(300, 1250),
  f1E: vec(228, 775), f1P: vec(680, 1357), f2E: vec(262, 760), f2P: vec(885, 1522),
}
function medidasOlePos(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  const r = fiosBandaTensao({ entrada: p.f1E, ponta: p.f1P }, { entrada: p.f2E, ponta: p.f2P }, eixoUlna(p), p.cantA, p.cantB, p.cpA, mmPx)
  const un = medido ? 'mm' : 'diâm.', num = (v: number) => (medido ? g(v) : fs(v, 1))
  return [
    { rot: 'Paralelismo dos fios', val: g(r.paralelismoGraus), un: '°', destaque: true, ajuda: ajO('2.6-fios-banda-tensao'), nota: 'ângulo entre os fios', mais: 'não depende da escala' },
    { rot: 'Fios × eixo da ulna', val: r.anguloComEixo.map((v) => fs(v, 0)).join(' · '), un: '°', nota: 'fio 1 / fio 2', mais: 'sem ângulo ideal com fonte' },
    { rot: 'Separação na entrada', val: num(r.separacaoMm), un },
    { rot: 'Ponta × cortical anterior', val: r.alemDaCorticalMm.map((v) => num(v)).join(' · '), un,
      nota: 'fio 1 / fio 2', mais: `+ = além da cortical (transcortical); negativo = dentro do canal (intramedular) · Wiegand 2012: instabilidade do fio ${RO.fioIntramedularInstabilidadePercentual.valor}% intramedular × ${RO.fioTranscorticalInstabilidadePercentual.valor}% transcortical · conferir` },
  ]
}

/* ======================================================================================================
   SUPRACONDILIANA INFANTIL
   ====================================================================================================== */

const RS = REFERENCIAS_SUPRACONDILIANA
const ajS = (id: string) => aj('supracondiliana-infantil', id)
const ZONA: Record<ZonaLUA, string> = {
  linha_atras_do_capitulo: 'Atrás do capítulo', terco_posterior: 'Terço posterior', terco_medio: 'Terço médio', terco_anterior: 'Terço anterior', linha_a_frente_do_capitulo: 'À frente do capítulo',
}
const capitulo = (p: Record<string, Vec>) => [p.cap1, p.cap2, p.cap3]

function medidasSupraPerfil(p: Record<string, Vec>, mmPx: number): Medida[] {
  const l = linhaUmeralAnterior(p.corA, p.corB, p.post, capitulo(p), mmPx)
  const r = linhaRadiocapitelar(p.radA, p.radB, capitulo(p), mmPx)
  return [
    { rot: 'Linha umeral anterior', val: l ? ZONA[l.zona] : '—', destaque: true, ajuda: ajS('2.4-linha-umeral-anterior'), atencao: !!l && (l.fracao < 0 || l.fracao > 1),
      nota: l ? (l.fracao < 0 || l.fracao > 1 ? 'não cruza o núcleo · confira o perfil' : `${inteiro(l.fracao * 100)}% desde a borda posterior. De 0% atrás a 100% à frente.`) : 'confira a cortical, o lado posterior e o núcleo', mais: 'Antes dos 4 anos, a linha pode cruzar o terço anterior ou médio. Confira idade e rotação (Herman et al., 2009).' },
    { rot: 'Linha radiocapitelar', val: r ? g(r.distanciaMm) : '—', un: 'mm', ajuda: ajS('2.5-radiocapitelar'),
      nota: r ? `${r.cruzaCapitulo ? 'cruza' : 'não cruza'} o capítulo` : 'marque o capítulo e o rádio', mais: r ? `${fs(r.razaoRaio, 2)} do raio · 5% das linhas ficaram fora em crianças sem lesão. Confira o perfil (Kunkel et al., 2011).` : undefined },
  ]
}
function extrasSupraPerfil(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const c = circulo(capitulo(p)), u = unit(sub(p.corB, p.corA)), w = unit(sub(p.radB, p.radA))
  const ate = c ? Math.max(dist(p.corB, c.centro) + c.raio * 1.6, 40 * k) : 200 * k
  return <>
    {c && (passo !== 'marcar' || etapa !== 'Cortical anterior') && <Molde d={caminhoCirculo(c.centro, c.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}
    {/* linha umeral anterior prolongada pelo capítulo */}
    {(passo !== 'marcar' || etapa === 'Cortical anterior' || etapa === 'Capítulo') && <Traco a={p.corA} b={soma(p.corB, esc(u, ate))} k={k} cor={COR.marco} larg={1.3} tracejado />}
    {c && (passo !== 'marcar' || etapa === 'Rádio') && <Traco a={p.radA} b={soma(p.radB, esc(w, dist(p.radB, c.centro) * 1.3))} k={k} cor="#fff" larg={1} tracejado />}
  </>
}

const umero = (p: Record<string, Vec>) => ({ prox: p.umA, dist: p.umB })
function medidasBaumann(p: Record<string, Vec>, o: Opcoes): Medida[] {
  const b = anguloBaumann(umero(p), p.fiseA, p.fiseB)
  const m: Medida[] = [{ rot: 'Baumann', val: g(b.comPerpendicular), un: '°', destaque: true, ajuda: ajS('2.1-baumann'),
    nota: `perpendicular · referência de ${faixa(RS.baumannContraPerpendicularGraus.faixa)}°`, mais: `${g(b.comEixo)}° contra o eixo (Williamson, 64 a 81°). Silva et al. (2010) observaram concordância de pelo menos 4 de 5 leitores com tolerância de 7°. Confira a rotação.` }]
  if (o.contra > 0) m.push({ rot: 'Baumann × outro lado', val: sinal(diferencaContralateral(b.comPerpendicular, o.contra)), un: '°', ajuda: ajS('2.11-comparacao-sadio'),
    nota: `outro lado ${f1(o.contra)}° contra a perpendicular`, mais: 'o outro lado é digitado por você · menor que o do outro lado sugere varo ou cominuição medial (RWC14) · conferir' })
  return m
}
type Fio = { entrada: Vec; ponta: Vec }
function medidasFios(p: Record<string, Vec>, mmPx: number, fios: Fio[], cruzado: { medial: Fio; lateral: Fio } | null, calibrado = false): Medida[] {
  const f = fiosNoFoco(p.focoA, p.focoB, p.largA, p.largB, fios, mmPx)
  const m: Medida[] = [
    { rot: 'Separação no foco', val: g(f.separacaoMm), un: 'mm', destaque: true, ajuda: ajS('2.9-fios-foco'),
      nota: `${Number.isFinite(f.fracaoLargura) ? inteiro(f.fracaoLargura * 100) : '—'}% da largura`, mais: `${resumoPennock(f.pennock, calibrado)} ${FONTE_PENNOCK.titulo}, p. ${FONTE_PENNOCK.pagina} · ${RS.pennockSeparacaoMm.valor} mm ou 1/3 da largura · conferir` },
    { rot: 'Fios que cruzam o foco', val: `${f.cruzamFoco} de ${fios.length}`, nota: `divergência ${g(f.divergenciaMaxGraus)}°` },
  ]
  if (cruzado) {
    const x = cruzamentoDosFios(cruzado.medial, cruzado.lateral, p.focoA, p.focoB, umero(p), mmPx)
    m.push({ rot: 'Cruzamento × traço', val: x ? sinal(x.proximalAoFocoMm) : '—', un: 'mm', ajuda: ajS('2.10-fios-cruzados'), nota: '+ = acima do traço', mais: '+ = os fios se cruzam acima do traço · sem valor com fonte' })
  }
  return m
}
function extrasBaumann(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = unit(sub(p.umB, p.umA)), f = unit(sub(p.fiseB, p.fiseA))
  return <>
    {(passo !== 'marcar' || etapa === 'Eixo do úmero' || etapa === 'Fise lateral') && <Traco a={p.umA} b={soma(p.umB, esc(u, dist(p.umB, p.fiseA) * 1.1))} k={k} cor={COR.eixo} larg={1} tracejado />}
    {(passo !== 'marcar' || etapa === 'Fise lateral') && <Traco a={soma(p.fiseA, esc(f, -30 * k))} b={soma(p.fiseB, esc(f, 30 * k))} k={k} cor={COR.marco} larg={1.2} tracejado />}
  </>
}

// Planejar no AP: sem radiografia aberta boa do AP pré-operatório, abre vazio pedindo a do usuário.
// Pontos de partida em proporção de um AP vertical do cotovelo (1000×1300), levados à imagem da pessoa ao abrir.
const SAP_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1240), calB: vec(220, 1240), umA: vec(500, 120), umB: vec(500, 620),
  fiseA: vec(440, 935), fiseB: vec(650, 880), focoA: vec(320, 800), focoB: vec(690, 790), largA: vec(315, 770), largB: vec(695, 760),
}
const SAP_IMPL: Record<string, Vec> = {
  aE: vec(700, 960), aP: vec(370, 560), bE: vec(725, 905), bP: vec(450, 520), cE: vec(690, 1010), cP: vec(300, 640), mE: vec(300, 930), mP: vec(640, 560),
}
const ETAPAS_SAP: Etapa[] = [
  { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] },
  { titulo: 'Eixo do úmero', acao: 'Dois pontos no meio da diáfise do úmero.', marcos: ['umA', 'umB'] },
  { titulo: 'Fise lateral', acao: 'As duas pontas da fise do côndilo lateral (linha de Baumann).', marcos: ['fiseA', 'fiseB'] },
  { titulo: 'Traço', acao: 'As duas pontas do traço, nas colunas medial e lateral.', marcos: ['focoA', 'focoB'] },
  { titulo: 'Largura no foco', acao: 'Bordas medial e lateral do úmero no nível do traço.', marcos: ['largA', 'largB'] },
  { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
]
const ROT_SAP: Record<string, string> = {
  umA: 'eixo do úmero, proximal', umB: 'eixo do úmero, distal', fiseA: 'fise lateral, ponta 1', fiseB: 'fise lateral, ponta 2', focoA: 'traço, ponta 1', focoB: 'traço, ponta 2',
  largA: 'largura no foco, borda 1', largB: 'largura no foco, borda 2', aE: 'fio lateral 1, entrada', aP: 'fio lateral 1, ponta', bE: 'fio lateral 2, entrada', bP: 'fio lateral 2, ponta',
  cE: 'fio lateral 3, entrada', cP: 'fio lateral 3, ponta', mE: 'fio medial, entrada', mP: 'fio medial, ponta',
}
const fiosDaConfig = (p: Record<string, Vec>, cfg: number): Fio[] => {
  const F = (e: string, q: string) => ({ entrada: p[e], ponta: p[q] })
  return cfg === 2 ? [F('aE', 'aP'), F('mE', 'mP')] : cfg === 1 ? [F('aE', 'aP'), F('bE', 'bP'), F('cE', 'cP')] : [F('aE', 'aP'), F('bE', 'bP')]
}
const IMPL_SUPRA: Implante = {
  inicial: SAP_IMPL, marcos: ['aE', 'aP', 'bE', 'bP', 'cE', 'cP', 'mE', 'mP'], opcoes: { cfg: 0, diam: 16 },
  ocultos: (o) => (o.cfg === 2 ? ['bE', 'bP', 'cE', 'cP'] : o.cfg === 1 ? ['mE', 'mP'] : ['cE', 'cP', 'mE', 'mP']),
  frase: (o) => (o.cfg === 2 ? 'Arraste a entrada e a ponta de cada fio: um lateral e um medial.' : 'Arraste a entrada e a ponta de cada fio, pelo côndilo lateral.'),
  controles: (o, set) => <>
    <SegP cheio pergunta="Qual configuração dos fios?" opcoes={[{ v: 0, r: '2 laterais' }, { v: 1, r: '3 laterais' }, { v: 2, r: 'Cruzados' }]} valor={o.cfg} aoMudar={(v) => set({ ...o, cfg: v })} />
    <SegP cheio pergunta="Qual diâmetro do fio?" opcoes={[{ v: 16, r: '1,6 mm' }, { v: 20, r: '2,0 mm' }]} valor={o.diam} aoMudar={(v) => set({ ...o, diam: v })} />
  </>,
  desenho: (p, mmPx, k, o) => <>{fiosDaConfig(p, o.cfg).map((f, i) => <g key={i}><Etiqueta referencia="sem" p={soma(f.ponta, vec(6 * k, -8 * k))} k={k}>Ø {f1(o.diam / 10)} × {f1(dist(f.entrada, f.ponta) * mmPx)} mm</Etiqueta><FioMolde a={f.entrada} b={f.ponta} diamMm={o.diam / 10} mmPx={mmPx} k={k} cor={o.cfg === 2 && i === 1 ? MOLDE.ambar : MOLDE.ciano} /></g>)}</>,
  medidas: (p, mmPx, o) => {
    const fios = fiosDaConfig(p, o.cfg)
    return [...medidasFios(p, mmPx, fios, o.cfg === 2 ? { lateral: fios[0], medial: fios[1] } : null),
      { rot: 'Fio', val: f1(o.diam / 10), un: 'mm', nota: 'escolhido por você', mais: `RWC14: ${f1(RS.diametroFioMm.valor ?? NaN)} mm (0,062 pol.) é o mais usado · conferir` }]
  },
  aviso: (_p, _m, o) => (o.cfg === 2 ? `Fio medial: a fonte cita lesão do nervo ulnar em ${faixa(RS.lesaoUlnarFioMedialPercentual.faixa)}% (RWC14) · conferir.` : null),
}
const CLASS_GARTLAND = [{ nome: 'Gartland modificada', ajuda: ajS('2.4-linha-umeral-anterior'), pergunta: 'Confira o perfil, a cortical posterior, a rotação e o contato. Barton et al. (2001) observaram κ de 0,74 entre leitores. A AO pediátrica usa outra classificação.', opcoes: [
  { v: 'I', criterio: 'desvio menor que 2 mm; a linha umeral anterior cruza o capítulo' },
  { v: 'IIA', criterio: 'cortical posterior íntegra (dobradiça), só extensão' }, { v: 'IIB', criterio: 'cortical posterior íntegra, com rotação ou translação' },
  { v: 'III', criterio: 'sem contato cortical efetivo (posteromedial ou posterolateral)' },
  { v: 'IV', criterio: 'instável em flexão e em extensão, visto sob anestesia (Leitch)' }] }]
const controlesBaumann = (o: Opcoes, set: (o: Opcoes) => void) => <Campo rot="Outro lado · Baumann contra a perpendicular" val={o.contra ?? 0} un="°" max={60} aoMudar={(v) => set({ ...o, contra: v })} />

// Caso real (perfil): criança, supracondiliana em extensão com o fragmento distal para trás (Heilman). Sem marcador
// de lado nem régua; anterior à esquerda da imagem (o antebraço fletido), olécrano à direita. Imagem inteira.
const SP = { w: 669, h: 660 }
const SP_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 147 px = 25 mm só como escala de exemplo (≈0,17 mm/px, diáfise de cerca de 14 mm)
  calA: vec(24, 622), calB: vec(171, 622),
  corA: vec(347, 160), corB: vec(343, 226), post: vec(445, 190), cap1: vec(342, 355), cap2: vec(372, 399), cap3: vec(410, 372), radA: vec(60, 375), radB: vec(290, 352),
}
// Pós-operatório real (outra criança, AP): fios cruzados, três semanas depois, com reação periosteal. Imagem inteira.
const SF = { w: 525, h: 649 }
const SF_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 167 px = 25 mm só como escala de exemplo (≈0,15 mm/px)
  calA: vec(18, 626), calB: vec(185, 626),
  umA: vec(205, 15), umB: vec(198, 140), fiseA: vec(160, 330), fiseB: vec(250, 298), focoA: vec(100, 262), focoB: vec(262, 232), largA: vec(95, 270), largB: vec(264, 240),
  aE: vec(75, 300), aP: vec(248, 103), mE: vec(250, 352), mP: vec(146, 128),
}

/* ======================================================================================================
   CALCÂNEO
   ====================================================================================================== */

const RK = REFERENCIAS_CALCANEO
const ajK = (id: string) => aj('calcaneo', id)
const faixas = (f: readonly { fonte: string; min: number; max: number }[]) => f.map((x) => `${x.fonte.split(' ')[0].replace(/[;(,]/g, '')} ${x.min} a ${x.max}°`).join(' · ')

function medidasCalcaneo(p: Record<string, Vec>, mmPx: number, medido: boolean, o: Opcoes): Medida[] {
  const plantar = medio(p.plA, p.plB)
  const b = anguloBohler(p.procAnt, p.facPost, p.tuber, plantar)
  const gi = anguloGissane(p.gisV, p.gisP, p.gisA)
  const h = alturaCalcaneo(p.facPost, p.plA, p.plB, mmPx)
  const minB = Math.min(...RK.bohlerGraus.faixas.map((x) => x.min))
  const m: Medida[] = [
    { rot: 'Böhler', val: g(b), un: '°', destaque: true, ajuda: ajK('2.1-bohler'), atencao: Number(b.toFixed(1)) < minB, nota: '20 a menos de 25° divide as referências. Compare com o outro lado.', mais: `${faixas(RK.bohlerGraus.faixas)} (fontes divergem) · conferir` },
    { rot: 'Gissane', val: g(gi), un: '°', ajuda: ajK('2.2-gissane'), nota: 'Baixa concordância entre leitores. Confira o sulco e as duas corticais.', mais: `${faixas(RK.gissaneGraus.faixas)} (fontes divergem) · conferir` },
    { rot: 'Altura', val: g(h.mm), un: 'mm', ajuda: ajK('2.3-altura-calcaneo'), nota: 'faceta posterior ao plantar', mais: 'da faceta posterior à tangente plantar · sem valor com fonte: compare com o outro lado' },
  ]
  if (o.contraB > 0 && Number.isFinite(b)) m.push({ rot: 'Böhler × outro lado', val: sinal(compararContralateral({ v: b }, { v: o.contraB }).v), un: '°', nota: `outro lado ${f1(o.contraB)}°`, mais: 'o outro lado é digitado por você · RW67: parecido com o outro lado' })
  if (medido && o.contraH > 0 && Number.isFinite(h.mm)) m.push({ rot: 'Altura × outro lado', val: sinal(compararContralateral({ v: h.mm }, { v: o.contraH }).v), un: 'mm', nota: `outro lado ${f1(o.contraH)} mm`, mais: 'o outro lado é digitado por você' })
  return m
}
function extrasCalcaneo(p: Record<string, Vec>, _mmPx: number, k: number, passo: string, etapa: string) {
  const u = unit(sub(p.plB, p.plA))
  return <>
    {(passo !== 'marcar' || etapa === 'Böhler') && <><Traco a={p.procAnt} b={p.facPost} k={k} cor={COR.marco} larg={1.3} /><Traco a={p.facPost} b={p.tuber} k={k} cor={COR.marco} larg={1.3} /></>}
    {(passo !== 'marcar' || etapa === 'Gissane') && <><Traco a={p.gisV} b={p.gisP} k={k} cor={COR.eixo} larg={1.3} /><Traco a={p.gisV} b={p.gisA} k={k} cor={COR.eixo} larg={1.3} /></>}
    {(passo !== 'marcar' || etapa === 'Plantar') && <Traco a={soma(p.plA, esc(u, -120 * k))} b={soma(p.plB, esc(u, 120 * k))} k={k} cor="#fff" larg={1} tracejado />}
  </>
}
const DIAM_CANULADO = RK.parafusoTuberosidadeMm.valor ?? 6.5
const IMPL_CALC: Implante = {
  inicial: { s1E: vec(1440, 440), s1P: vec(720, 545), s2E: vec(1430, 610), s2P: vec(700, 660) }, marcos: ['s1E', 's1P', 's2E', 's2P'], opcoes: { n: 2 }, foco: { x: 300, y: 150, w: 1250, h: 900 },
  ocultos: (o) => (o.n === 1 ? ['s2E', 's2P'] : []),
  frase: 'Arraste cada parafuso da tuberosidade para a frente, abaixo da faceta posterior.',
  controles: (o, set) => <SegP cheio pergunta="Quantos parafusos na tuberosidade?" opcoes={[{ v: 1, r: '1 parafuso' }, { v: 2, r: '2 parafusos' }]} valor={o.n} aoMudar={(v) => set({ ...o, n: v })} />,
  desenho: (p, mmPx, k, o) => <>
    <Etiqueta referencia="sem" p={soma(p.s1P, vec(6 * k, -8 * k))} k={k}>Ø {f1(DIAM_CANULADO)} × {f1(dist(p.s1E, p.s1P) * mmPx)} mm</Etiqueta>
    {o.n === 2 && <Etiqueta referencia="sem" p={soma(p.s2P, vec(6 * k, -8 * k))} k={k}>Ø {f1(DIAM_CANULADO)} × {f1(dist(p.s2E, p.s2P) * mmPx)} mm</Etiqueta>}
    <Parafuso a={p.s1E} b={p.s1P} diamMm={DIAM_CANULADO} mmPx={mmPx} k={k} tipo="canulado" />
    {o.n === 2 && <Parafuso a={p.s2E} b={p.s2P} diamMm={DIAM_CANULADO} mmPx={mmPx} k={k} tipo="canulado" />}
  </>,
  medidas: (p, mmPx, o) => [
    { rot: 'Parafusos', val: [desvioMm(p.s1E, p.s1P, mmPx).mm, ...(o.n === 2 ? [desvioMm(p.s2E, p.s2P, mmPx).mm] : [])].map((v) => fs(v, 0)).join(' · '), un: 'mm', destaque: true, ajuda: ajK('2.9-parafusos'),
      nota: `canulado de ${f1(DIAM_CANULADO)} mm`, mais: 'Essex-Lopresti modificada por Tornetta (RW67) · conferir' },
  ],
}
const CLASS_CALC = [
  { nome: 'Essex-Lopresti', ajuda: ajK('2.1-bohler'), pergunta: 'No perfil: o traço passa pela faceta posterior? Por onde sai o traço secundário?', opcoes: [
    { v: 'Extra-articular', criterio: 'o traço não passa pela faceta posterior' },
    { v: 'Depressão articular', criterio: 'o traço secundário sai atrás da faceta, separando-a da tuberosidade' },
    { v: 'Língua', criterio: 'o traço secundário sai pela tuberosidade; a faceta fica presa a ela (pele posterior ameaçada)' }] },
  { nome: 'Sanders (TC)', ajuda: ajK('2.6-degrau-faceta-posterior'), pergunta: 'Sanders é da tomografia (corte coronal na parte mais larga da faceta posterior): não se mede na radiografia. Responda pela sua TC.', opcoes: [
    { v: 'I', criterio: 'nenhum fragmento articular desviado' }, { v: 'II', criterio: 'dois fragmentos articulares (traço A, B ou C)' },
    { v: 'III', criterio: 'três fragmentos (AB, AC ou BC)' }, { v: 'IV', criterio: 'quatro ou mais: cominutiva' }] },
]

// Caso real: perfil do calcâneo direito ("R" da imagem) após queda de 2,4 m (Heilman). Foto da tela: recortada no
// filme (sem a legenda "50 mm" de fora, que não dá para conferir), reduzida para 1600×1414, tons de cinza.
const CA = { w: 1600, h: 1414 }
const CA_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 333 px = 25 mm só como escala de exemplo (≈0,075 mm/px, calcâneo de cerca de 80 mm)
  calA: vec(60, 1380), calB: vec(393, 1380),
  procAnt: vec(440, 485), facPost: vec(760, 350), tuber: vec(1380, 300),
  gisA: vec(480, 472), gisV: vec(625, 478), gisP: vec(745, 356), plA: vec(600, 860), plB: vec(1150, 925),
}
const controlesCalc = (o: Opcoes, set: (o: Opcoes) => void) => <>
  <LiteraturaCalcaneo />
  <Campo rot="Böhler do outro lado (opcional)" val={o.contraB ?? 0} un="°" max={60} aoMudar={(v) => set({ ...o, contraB: v })} />
  <Campo rot="Altura do outro lado (opcional)" val={o.contraH ?? 0} un="mm" max={80} aoMudar={(v) => set({ ...o, contraH: v })} />
</>

/* ======================================================================================================
   CONFIGURAÇÕES
   ====================================================================================================== */

const CONFERIR: Etapa = { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] }
const CALIBRAR: Etapa = { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] }

export const CFG_R12B: Record<string, Config> = {
  ...MOLDES_PROJECAO,
  clavicula: {
    rota: 'clavicula', largura: CL.w, altura: CL.h, inicial: CL_INICIAL, credito: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0', versao: 'r12b',
    creditoLongo: 'Radiografia: Hellerhoff, "Typische mittlere Klavikulafraktur mit verkippten Kleinfragmenten 39W - CR - 001", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; reduzida e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/clavicula-diafise-ap.jpg'), x: 0, w: CL.w, h: CL.h }],
    etapas: ETAPAS_CLAV, rotulos: ROT_CLAV,
    linhas: [['calA', 'calB', COR.calib], ['medA', 'medB', COR.marco], ['latA', 'latB', COR.marco], ['csA', 'csB', COR.eixo], ['largA', 'largB', COR.marco]],
    medidas: medidasClavicula, extras: extrasClavicula, opcoes: { com: 0 }, controlesMarcar: controlesClav, implante: comPlanejar(IMPL_CLAV, PLANEJADOR_CLAV, { x: 0, y: 0, w: CL.w, h: CL.h }),
    outroLado: { chaves: PLANEJADOR_CLAV.chaves, acao: 'Na outra clavícula: o eixo (2 + 2 pontos), a cortical superior e a altura. O molde é feito nela.' },
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,16 mm/px, supondo a diáfise com cerca de 12 mm de altura). Os ângulos e as larguras valem; os milímetros são aproximados.',
    orientacao: [{ p: vec(20, 548), texto: '◀ lateral · AP · medial ▶' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : { x: 180, y: 20, w: 1240, h: 520 }),
    curto: (t) => t.replace('Fragmento medial', 'Medial').replace('Fragmento lateral', 'Lateral').replace('Cortical superior', 'Cortical').replace('Altura no foco', 'Altura'),
    comparar: { href: '#/clavicula?caso=panoramica', rot: 'Comparar com o outro lado (panorâmica, Lazarides)' }, classificacoes: CLASS_CLAV,
  },
  'clavicula:panoramica': {
    rota: 'clavicula', largura: 1600, altura: 800, inicial: PANO_INICIAL, credito: '', imagens: [],
    semImagem: { titulo: 'Abra a panorâmica das duas clavículas', texto: 'O método de Lazarides compara o comprimento das duas clavículas na mesma imagem, com a mesma ampliação. Abra a sua, de preferência com régua.', frase: 'Abra uma AP com as duas clavículas inteiras.' },
    etapas: [CALIBRAR,
      { titulo: 'Lado fraturado', acao: 'Extremidades articulares da clavícula fraturada: a do esterno e a do acrômio.', marcos: ['lesEst', 'lesAcr'] },
      { titulo: 'Outro lado', acao: 'As mesmas extremidades da clavícula do outro lado.', marcos: ['sadEst', 'sadAcr'] }, CONFERIR],
    rotulos: { lesEst: 'lado fraturado: esterno', lesAcr: 'lado fraturado: acrômio', sadEst: 'outro lado: esterno', sadAcr: 'outro lado: acrômio' },
    linhas: [['calA', 'calB', COR.calib], ['lesEst', 'lesAcr', COR.traco], ['sadEst', 'sadAcr', COR.marco]],
    medidas: (p, mmPx) => [{ rot: 'Encurtamento (Lazarides)', val: sinal(encurtamentoLazarides(p.sadEst, p.sadAcr, p.lesEst, p.lesAcr, mmPx).mm), un: 'mm', destaque: true, ajuda: ajC('2.3-encurtamento-lazarides'),
      nota: '+ = lado fraturado mais curto', mais: `corda reta, de ponta a ponta · assimetria ≥ 5 mm em 30% de 100 adultos na TC (Hoogervorst, 2018) · erro padrão entre leitores na panorâmica de 3,5 mm (Thorsmark, tab. 1) · conferir` }],
    semMarcador: 'Sem régua: leve os pontos azuis a algo de tamanho conhecido e digite a medida.',
    foco: () => undefined, curto: (t) => t.replace('Lado fraturado', 'Fraturado'),
    comparar: { href: '#/clavicula', rot: 'Voltar ao caso da diáfise (placa em molde)' },
  },
  olecrano: {
    rota: 'olecrano', largura: OL.w, altura: OL.h, inicial: OL_INICIAL, credito: 'RX: M. Müller-Hillebrand, Wikimedia Commons, CC BY 3.0', versao: 'r12b',
    creditoLongo: 'Radiografia: Michael Müller-Hillebrand, "Fracture of Olecranon pre and post typical surgery", Wikimedia Commons (commons.wikimedia.org), CC BY 3.0; cortada (só o pré-operatório) e com desenho por cima',
    imagens: [{ url: ativo('casos/olecrano-direito-perfil-pre.jpg'), x: 0, w: OL.w, h: OL.h }],
    etapas: ETAPAS_OLE, rotulos: ROT_OLE,
    linhas: [['calA', 'calB', COR.calib], ['supA', 'supB', COR.eixo], ['bDist', 'bProx', COR.traco], ['ulA', 'ulB', COR.marco], ['cantA', 'cantB', COR.marco], ['cpA', 'cpB', COR.marco]],
    medidas: medidasOlecrano, extras: extrasOlecrano, opcoes: { com: -1, inst: -1 }, controlesMarcar: controlesOle, implante: comPlanejar(IMPL_OLE, PLANEJADOR_OLE, { x: 0, y: 0, w: OL.w, h: OL.h }),
    outroLado: { chaves: PLANEJADOR_OLE.chaves, acao: 'No outro cotovelo: a ponta do olécrano, a incisura (4 pontos), o eixo da ulna e as corticais. O molde é feito nele.' },
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,15 mm/px, supondo a ulna com cerca de 18 mm). Os ângulos e a fração da incisura valem; os milímetros são aproximados.',
    orientacao: [{ p: vec(300, 1570), texto: 'Perfil · cotovelo direito' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.titulo === 'Eixo da ulna' || e.titulo === 'Corticais' ? { x: 200, y: 860, w: 919, h: 440 } : { x: 120, y: 700, w: 560, h: 520 }),
    curto: (t) => t.replace('Superfície articular', 'Superfície').replace('Bordas do traço', 'Bordas').replace('Eixo da ulna', 'Ulna').replace('Traço posterior', 'Traço'),
    comparar: { href: '#/olecrano?caso=banda-pos', rot: 'Comparar com o pós-operatório real (banda de tensão)' }, classificacoes: CLASS_MAYO,
    // a mesma fonte junta o pré e o pós deste paciente lado a lado, mas o cotovelo está em outra flexão: a cortina do
    // Conferir alinha a ulna por dois pares postos olhando as duas imagens (o centro da tróclea, eixo do giro, e um
    // ponto do eixo da ulna a ~600 px dele). A ponta do olécrano não serve: no pré ela está no fragmento desviado.
    posReal: { url: ativo('casos/olecrano-banda-tensao-pos.jpg'), w: OP.w, h: OP.h,
      alinhar: { nomes: ['centro da tróclea', 'eixo da ulna, distal'], pre: [vec(520, 845), vec(1000, 1150)], pos: [vec(535, 790), vec(682, 1357)] } },
  },
  'olecrano:banda-pos': {
    rota: 'olecrano', largura: OP.w, altura: OP.h, inicial: OP_INICIAL, credito: 'RX: M. Müller-Hillebrand, Wikimedia Commons, CC BY 3.0',
    creditoLongo: 'Radiografia: Michael Müller-Hillebrand, "Fracture of Olecranon pre and post typical surgery", Wikimedia Commons (commons.wikimedia.org), CC BY 3.0; cortada (só o pós-operatório) e com desenho por cima',
    imagens: [{ url: ativo('casos/olecrano-banda-tensao-pos.jpg'), x: 0, w: OP.w, h: OP.h }],
    escalaParafuso: { frase: 'Leve os pontos azuis às bordas de um fio e digite o diâmetro dele.', nota: 'Diâmetro na descrição cirúrgica. Sem ele, as distâncias saem em diâmetros do fio; os ângulos valem.', nome: 'fio' },
    etapas: [
      { titulo: 'Calibrar', acao: 'Bordas de um dos fios.', marcos: ['calA', 'calB'] },
      { titulo: 'Eixo da ulna', acao: 'Dois pontos no meio da ulna.', marcos: ['ulA', 'ulB'] },
      { titulo: 'Cortical anterior', acao: 'Dois pontos na cortical anterior da ulna (a do lado do rádio) e um na face dorsal.', marcos: ['cantA', 'cantB', 'cpA'] },
      { titulo: 'Fios', acao: 'Entrada (onde o fio entra no osso) e ponta dos dois fios.', marcos: ['f1E', 'f1P', 'f2E', 'f2P'] }, CONFERIR],
    rotulos: { calA: 'fio, borda 1', calB: 'fio, borda 2', ulA: 'eixo da ulna, proximal', ulB: 'eixo da ulna, distal', cantA: 'cortical anterior, ponto 1', cantB: 'cortical anterior, ponto 2', cpA: 'face dorsal da ulna',
      f1E: 'fio 1, entrada', f1P: 'fio 1, ponta', f2E: 'fio 2, entrada', f2P: 'fio 2, ponta' },
    linhas: [['calA', 'calB', COR.calib], ['ulA', 'ulB', COR.marco], ['cantA', 'cantB', COR.marco], ['f1E', 'f1P', MOLDE.ciano], ['f2E', 'f2P', MOLDE.ciano]],
    medidas: medidasOlePos, focoConferir: { x: 100, y: 640, w: 1000, h: 960 },
    foco: (e) => (e.titulo === 'Calibrar' ? { x: 470, y: 1150, w: 220, h: 200 } : { x: 100, y: 640, w: 1000, h: 960 }),
    curto: (t) => t.replace('Eixo da ulna', 'Ulna').replace('Cortical anterior', 'Cortical'),
    comparar: { href: '#/olecrano', rot: 'Voltar ao caso pré-operatório (planejar)' },
  },
  supracondiliana: {
    rota: 'supracondiliana', largura: SP.w, altura: SP.h, inicial: SP_INICIAL, credito: 'RX: James Heilman, MD, Wikimedia Commons, CC BY-SA 4.0', versao: 'r12b',
    creditoLongo: 'Radiografia: James Heilman, MD, "Supracondylarfrac.png", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 4.0; convertida para JPEG e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/supracondiliana-perfil.jpg'), x: 0, w: SP.w, h: SP.h }],
    etapas: [CALIBRAR,
      { titulo: 'Cortical anterior', acao: 'Dois pontos na cortical anterior do úmero, acima do traço, e um atrás do úmero (lado do olécrano).', marcos: ['corA', 'corB', 'post'] },
      { titulo: 'Capítulo', acao: 'Três pontos no contorno do núcleo do capítulo.', marcos: ['cap1', 'cap2', 'cap3'] },
      { titulo: 'Rádio', acao: 'No perfil verdadeiro, marque o centro do colo do rádio em dois níveis.', marcos: ['radA', 'radB'] }, CONFERIR],
    rotulos: { corA: 'cortical anterior, ponto 1', corB: 'cortical anterior, ponto 2', post: 'atrás do úmero para definir o lado posterior', cap1: 'capítulo 1', cap2: 'capítulo 2', cap3: 'capítulo 3', radA: 'eixo do rádio, distal', radB: 'eixo do rádio, colo' },
    linhas: [['calA', 'calB', COR.calib], ['corA', 'corB', COR.marco], ['radA', 'radB', COR.marco]],
    medidas: (p, mmPx) => medidasSupraPerfil(p, mmPx), extras: extrasSupraPerfil,
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,17 mm/px). A linha umeral anterior não depende da escala; os milímetros são aproximados.',
    orientacao: [{ p: vec(14, 22), texto: 'Perfil · anterior ◀' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.titulo === 'Rádio' ? { x: 0, y: 200, w: 520, h: 300 } : { x: 230, y: 120, w: 300, h: 320 }),
    curto: (t) => t.replace('Cortical anterior', 'Cortical'),
    comparar: { href: '#/supracondiliana?caso=ap', rot: 'Planejar os fios no AP (sua radiografia)' }, classificacoes: CLASS_GARTLAND,
  },
  'supracondiliana:ap': {
    rota: 'supracondiliana', largura: 1000, altura: 1300, inicial: SAP_INICIAL, credito: '', imagens: [],
    semImagem: { titulo: 'Abra o AP do cotovelo', texto: 'O app ainda não tem um AP pré-operatório aberto da supracondiliana. Abra o seu: úmero distal de frente, de preferência com régua.', frase: 'Abra um AP do cotovelo da criança.' },
    etapas: ETAPAS_SAP, rotulos: ROT_SAP,
    linhas: [['calA', 'calB', COR.calib], ['umA', 'umB', COR.marco], ['focoA', 'focoB', COR.traco], ['largA', 'largB', COR.marco]],
    medidas: (p, _mmPx, _m, o) => medidasBaumann(p, o), extras: extrasBaumann, opcoes: { contra: 0 }, controlesMarcar: controlesBaumann, implante: IMPL_SUPRA,
    semMarcador: 'Sem régua: leve os pontos azuis a algo de tamanho conhecido e digite a medida.',
    foco: (e) => (e.titulo === 'Eixo do úmero' ? undefined : { x: 200, y: 600, w: 600, h: 500 }), curto: (t) => t.replace('Eixo do úmero', 'Úmero').replace('Fise lateral', 'Fise').replace('Largura no foco', 'Largura'),
    comparar: { href: '#/supracondiliana?caso=fios-pos', rot: 'Ver um pós-operatório real (fios cruzados)' }, classificacoes: CLASS_GARTLAND,
  },
  'supracondiliana:fios-pos': {
    rota: 'supracondiliana', largura: SF.w, altura: SF.h, inicial: SF_INICIAL, credito: 'RX: Lindsay Davidson, Wikimedia Commons, CC BY-SA 3.0',
    creditoLongo: 'Radiografia: Lindsay Davidson, "Healing supracondylar fracture.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; desenho por cima sob a mesma licença',
    imagens: [{ url: ativo('casos/supracondiliana-fios-pos-ap.jpg'), x: 0, w: SF.w, h: SF.h }],
    etapas: [...ETAPAS_SAP.slice(0, -1), { titulo: 'Fios', acao: 'Entrada e ponta dos dois fios: o da esquerda da imagem e o da direita.', marcos: ['aE', 'aP', 'mE', 'mP'] }, CONFERIR],
    rotulos: { ...ROT_SAP, aE: 'fio da esquerda, entrada', aP: 'fio da esquerda, ponta', mE: 'fio da direita, entrada', mP: 'fio da direita, ponta' },
    linhas: [['calA', 'calB', COR.calib], ['umA', 'umB', COR.marco], ['focoA', 'focoB', COR.traco], ['largA', 'largB', COR.marco], ['aE', 'aP', MOLDE.ciano], ['mE', 'mP', MOLDE.ciano]],
    medidas: (p, mmPx, medido, o) => [...medidasBaumann(p, o), ...medidasFios(p, mmPx, [{ entrada: p.aE, ponta: p.aP }, { entrada: p.mE, ponta: p.mP }], { lateral: { entrada: p.aE, ponta: p.aP }, medial: { entrada: p.mE, ponta: p.mP } }, medido)],
    extras: extrasBaumann, opcoes: { contra: 0 }, controlesMarcar: controlesBaumann,
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,15 mm/px). Os ângulos e a fração da largura valem; os milímetros são aproximados. Sem marcador: o lado medial e o lateral não são afirmados.',
    focoConferir: 'tudo', foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : { x: 20, y: 0, w: 320, h: 420 }),
    curto: (t) => t.replace('Eixo do úmero', 'Úmero').replace('Fise lateral', 'Fise').replace('Largura no foco', 'Largura'),
    comparar: { href: '#/supracondiliana', rot: 'Voltar ao caso pré-operatório (perfil)' },
  },
  calcaneo: {
    rota: 'calcaneo', largura: CA.w, altura: CA.h, inicial: CA_INICIAL, credito: 'RX: James Heilman, MD, Wikimedia Commons, CC BY-SA 3.0', versao: 'r12b',
    creditoLongo: 'Radiografia: James Heilman, MD, "FracturedCal2008.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; foto da tela recortada no filme, reduzida e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/calcaneo-direito-perfil.jpg'), x: 0, w: CA.w, h: CA.h }],
    etapas: [CALIBRAR,
      { titulo: 'Böhler', acao: 'Os três pontos mais altos: processo anterior, faceta posterior e tuberosidade.', marcos: ['procAnt', 'facPost', 'tuber'] },
      { titulo: 'Gissane', acao: 'Marque a rampa anterior, o fundo do sulco sob o tálus e a rampa da faceta posterior, nessa ordem.', marcos: ['gisA', 'gisV', 'gisP'] },
      { titulo: 'Plantar', acao: 'Marque dois pontos afastados na mesma tangente plantar. Ela orienta Böhler e serve de base para a altura.', marcos: ['plA', 'plB'] }, CONFERIR],
    rotulos: { procAnt: 'processo anterior, ponto mais alto', facPost: 'faceta posterior, ponto mais alto', tuber: 'tuberosidade, ponto mais alto', gisA: 'Gissane: cortical anterior', gisV: 'Gissane: vértice', gisP: 'Gissane: faceta posterior',
      plA: 'plantar, ponto 1', plB: 'plantar, ponto 2', s1E: 'parafuso 1, entrada', s1P: 'parafuso 1, ponta', s2E: 'parafuso 2, entrada', s2P: 'parafuso 2, ponta' },
    linhas: [['calA', 'calB', COR.calib]],
    medidas: medidasCalcaneo, extras: extrasCalcaneo, opcoes: { contraB: 0, contraH: 0 }, controlesMarcar: controlesCalc, implante: IMPL_CALC,
    semMarcador: 'Esta radiografia não tem esfera nem régua (é a foto de uma tela): a escala é de exemplo (≈0,075 mm/px). Confira a projeção antes de usar os ângulos. A altura em mm é aproximada.',
    orientacao: [{ p: vec(20, 1395), texto: 'Perfil · pé direito' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : { x: 80, y: 40, w: 1500, h: 1130 }),
    curto: (t) => t,
    comparar: { href: '#/calcaneo?caso=axial', rot: 'Largura na axial de Harris (sua radiografia)' }, classificacoes: CLASS_CALC,
  },
  'calcaneo:axial': {
    rota: 'calcaneo', largura: 1000, altura: 1300, inicial: { calA: vec(60, 1240), calB: vec(220, 1240), eixA: vec(500, 180), eixB: vec(520, 1100), bMed: vec(330, 700), bLat: vec(690, 700) }, credito: '', imagens: [],
    controlesMarcar: () => <LiteraturaCalcaneo axial />,
    semImagem: { titulo: 'Abra a axial de Harris', texto: 'A largura do calcâneo se mede na axial (Harris), que o caso de exemplo não tem. Abra a sua, de preferência com régua.', frase: 'Abra uma axial de Harris do calcâneo.' },
    etapas: [CALIBRAR,
      { titulo: 'Eixo da tuberosidade', acao: 'Dois pontos no meio da tuberosidade, de trás para a frente.', marcos: ['eixA', 'eixB'] },
      { titulo: 'Largura', acao: 'No ponto mais largo do corpo, marque as paredes medial e lateral no mesmo nível, perpendicular ao eixo.', marcos: ['bMed', 'bLat'] }, CONFERIR],
    rotulos: { eixA: 'eixo da tuberosidade, ponto 1', eixB: 'eixo da tuberosidade, ponto 2', bMed: 'borda medial', bLat: 'borda lateral' },
    linhas: [['calA', 'calB', COR.calib], ['eixA', 'eixB', COR.eixo], ['bMed', 'bLat', COR.marco]],
    medidas: (p, mmPx) => [{ rot: 'Largura', val: g(larguraPerpendicularAoEixo({ prox: p.eixA, dist: p.eixB }, p.bMed, p.bLat, mmPx).mm), un: 'mm', destaque: true, ajuda: ajK('2.4-largura-calcaneo'),
      nota: 'perpendicular ao eixo', mais: 'perpendicular ao eixo da tuberosidade · sem valor com fonte: compare com o outro lado' }],
    semMarcador: 'Sem régua: leve os pontos azuis a algo de tamanho conhecido e digite a medida.',
    foco: () => undefined, curto: (t) => t.replace('Eixo da tuberosidade', 'Eixo'),
    comparar: { href: '#/calcaneo', rot: 'Voltar ao perfil (Böhler e Gissane)' },
  },
}

// RWC14 exige entrada e ponta definidas pela pessoa. A prévia conserva esses quatro pontos.
CFG_R12B['supracondiliana:laterais'] = {
  ...CFG_R12B['supracondiliana:ap'],
  semImagem: { titulo: 'AP do cotovelo da criança', texto: 'Use uma imagem calibrável com o foco e as duas colunas na posição reduzida. Aqui você escolheu dois fios laterais. Marque cada entrada e ponta.' },
  inicial: { ...SAP_INICIAL, ent1: SAP_IMPL.aE, fim1: SAP_IMPL.aP, ent2: SAP_IMPL.bE, fim2: SAP_IMPL.bP },
  rotulos: { ...ROT_SAP, ent1: 'entrada do primeiro fio', fim1: 'ponta do primeiro fio', ent2: 'entrada do segundo fio', fim2: 'ponta do segundo fio' },
  etapas: [...ETAPAS_SAP.slice(0, -1),
    { titulo: 'Primeiro fio', acao: 'Na posição reduzida, marque a entrada lateral e a ponta do primeiro fio.', marcos: ['ent1', 'fim1'] },
    { titulo: 'Segundo fio', acao: 'Marque a entrada lateral e a ponta do segundo fio.', marcos: ['ent2', 'fim2'] }, CONFERIR],
  implante: {
    ...IMPL_SUPRA,
    frase: o => o.marcado ? 'Confira o comprimento projetado e ajuste as pontas.' : 'Gere a prévia para conferir os dois fios que você marcou.',
    ocultos: o => o.marcado ? IMPL_SUPRA.ocultos!({ ...o, cfg: 0 }) : IMPL_SUPRA.marcos,
    desenho: (p, mm, k, o) => !!o.marcado && IMPL_SUPRA.desenho(p, mm, k, o),
    medidas: (p, mm, o) => o.marcado ? IMPL_SUPRA.medidas(p, mm, o) : [],
    controles: (o, set) => <SegP cheio pergunta="Qual diâmetro do fio?" opcoes={[{ v: 16, r: '1,6 mm' }, { v: 20, r: '2,0 mm' }]} valor={o.diam} aoMudar={v => set({ ...o, diam: v })} />,
    planejar: (p, mm, o, ctx) => {
      if (!ctx.medido || !(mm > 0) || !Number.isFinite(mm)) return null
      if (!['ent1', 'fim1', 'ent2', 'fim2', 'umA', 'umB', 'focoA', 'focoB', 'largA', 'largB'].every(c => Number.isFinite(p[c]?.x) && Number.isFinite(p[c]?.y))) return null
      if (!dist(p.ent1, p.fim1) || !dist(p.ent2, p.fim2) || !dist(p.focoA, p.focoB) || !dist(p.largA, p.largB) || !dist(p.umA, p.umB)) return null
      const pontos = { aE: p.ent1, aP: p.fim1, bE: p.ent2, bP: p.fim2 }
      return {
        pontos, opcoes: { ...o, cfg: 0, marcado: 1 },
        resumo: medidasFios(p, mm, fiosDaConfig(pontos, 0), null),
        escolhas: [{ rot: 'Fios laterais', valor: 'Dois, marcados por você', fonte: 'RWC14, Skaggs 2004 e Pennock 2014', regra: 'Medir a separação no foco e a divergência dos fios já desenhados. O AP não confirma a inclinação no perfil.' }],
        avisos: ['Confira as duas colunas e a fixação bicortical. O trajeto foi marcado por você no AP reduzido.'],
      }
    },
  },
}

export const TITULO_R12B: Record<string, string> = {
  'cotovelo:umero-distal': 'Úmero distal · dupla placa paralela',
  'calcaneo:lingua': 'Calcâneo · língua, molde de Tornetta',
  'acetabulo:molde': 'Acetábulo · placa de reconstrução',
  'supracondiliana:laterais': 'Supracondiliana · dois fios laterais',
  clavicula: 'Clavícula', 'clavicula:panoramica': 'Clavícula · panorâmica (Lazarides)', olecrano: 'Olécrano', 'olecrano:banda-pos': 'Olécrano · pós-operatório com banda de tensão',
  supracondiliana: 'Supracondiliana (criança)', 'supracondiliana:ap': 'Supracondiliana · AP e fios', 'supracondiliana:fios-pos': 'Supracondiliana · pós-operatório com fios',
  calcaneo: 'Calcâneo', 'calcaneo:axial': 'Calcâneo · axial de Harris',
}
