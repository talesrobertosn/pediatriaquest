/**
 * Rádio distal: molde plano da placa volar no perfil e o "Planejar sozinho" dele (lado são ou reduzido).
 * Os tamanhos ficam escritos no desenho: cada parafuso distal (até a cortical dorsal − 2 mm) e cada um da diáfise
 * (de cortical a cortical + 2 mm). Docs: docs/planejador/PLANEJAR-SOZINHO.md.
 */
import { dist, esc, ponto, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { REFERENCIAS_RADIO_DISTAL, inclinacaoRadial, tiltVolar } from '../../nucleo/radioDistal'
import { DIM_VOLAR, FONTES_FRATURAS, escolhasVolar, fmt0, parafusosVolar, placaVolarPadrao, reduzirRadio, type MarcosRadio } from '../../nucleo/autoFraturas'
import { SeletorImplante } from '../moldes/SeletorImplante'
import { ANGULOS_APTUS, CATALOGO_APTUS, PARAFUSOS_APTUS, PLACAS_VOLARES, placaVolar, type PlacaVolar } from '../../nucleo/implantes/catalogo/medartisVolar'
import type { Medida } from '../Tela'
import { Etiqueta, MOLDE, Traco } from '../VisorSvg'
import { f1, fs } from '../joelho/comum'
import { Parafuso } from '../moldes/implantes'
import type { Implante, Opcoes } from './Fratura'
import { comPlanejar, escolhaReducao, HojeReduzido, type Planejador } from './ladoSao'

type P = Record<string, Vec>
const R = REFERENCIAS_RADIO_DISTAL
const ALVO = { tilt: R.tiltVolarGraus.valor, incl: R.inclinacaoRadialGraus.valor }
const medir = {
  tilt: (a: Vec, b: Vec, eA: Vec, eB: Vec) => tiltVolar({ prox: eA, dist: eB }, a, b),
  incl: (c: Vec, e: Vec, eA: Vec, eB: Vec) => inclinacaoRadial({ prox: eA, dist: eB }, c, e),
}
// O nível transversal é marcado no perfil. A projeção não diagnostica a linha anatômica nem o grau de Soong.
const proximal = (p: P) => unit(sub(p.eixoLA, p.eixoLB))
export const LINHA_PENDENTE = 'No passo Placa volar, arraste o ponto para um limite proximal à linha d’água e confirme. Se não puder identificá-la, não planeje a placa.'
const nivelValido = (p: P) => !!(p.aguaVolar && p.eixoLA && p.eixoLB && p.bordaVolar && p.corVol &&
  ponto(sub(p.aguaVolar, p.bordaVolar), proximal(p)) > 0 && ponto(sub(p.corVol, p.aguaVolar), proximal(p)) > 0)
export const limiteVolarConfirmado = (p: P, o: Opcoes) => nivelValido(p) &&
  ((o.aguaX === p.aguaVolar.x && o.aguaY === p.aguaVolar.y) ||
    (p.aguaVolar === p.aguaVolarC && o.aguaXC === p.aguaVolar.x && o.aguaYC === p.aguaVolar.y))

function LimiteVolar({ p, k, confirmado }: { p: P; k: number; confirmado: boolean }) {
  if (!p.aguaVolar || !p.eixoLA || !p.eixoLB) return null
  const u = proximal(p), v = esc(vec(-u.y, u.x), 47 * k)
  return <g pointerEvents="none">
    <Traco a={sub(p.aguaVolar, v)} b={soma(p.aguaVolar, v)} k={k} cor={MOLDE.ambar} larg={2} tracejado />
    <Etiqueta referencia={confirmado ? ['radio-distal', 'limite-agua-volar'] : null} p={vec(p.aguaVolar.x + 52 * k, p.aguaVolar.y - 5 * k)} k={k} cor={MOLDE.ambar}>{confirmado ? 'Limite marcado' : 'Marque o limite'}</Etiqueta>
  </g>
}

/** A corda liga o extremo distal ao apoio proximal. Os dois marcos dão a posição e a rotação, nunca a escala. */
export function geometriaVolar(p: P, mmPx: number, o: Opcoes) {
  const placa = placaVolar(o.placaV)
  const d = unit(sub(p.pvB, p.pvA)), n = vec(-d.y, d.x)
  const volar = ponto(n, sub(p.corDor, p.pvA)) > 0 ? esc(n, -1) : n
  const e = unit(soma(esc(d, placa.comprimentoMm), esc(volar, placa.topo)))
  const v = unit(sub(esc(volar, placa.comprimentoMm), esc(d, placa.topo)))
  const u = proximal(p)
  // Os perfis publicados aqui são polígonos de segmentos retos. Limitar todos os vértices protege também a cabeça ao girar.
  const vertices = placa.contorno.perfil.slice(1, -1).split(' ').map(par => {
    const [x, y] = par.split(',').map(Number)
    return soma(esc(v, x - placa.topo), esc(e, y))
  })
  const minimo = Math.min(...vertices.map(t => ponto(t, u)))
  const limiteMm = Math.max(DIM_VOLAR.bordaMinMm, ponto(sub(p.aguaVolar, p.bordaVolar), u) * mmPx)
  const correcaoMm = Math.max(0, limiteMm - ponto(sub(p.pvA, p.bordaVolar), u) * mmPx - minimo)
  const topo = soma(p.pvA, esc(u, correcaoMm / mmPx))
  const origem = sub(topo, esc(v, placa.topo / mmPx))
  const em = (x: number, y: number) => soma(origem, esc(soma(esc(v, x), esc(e, y)), 1 / mmPx))
  const fim = em(0, placa.comprimentoMm)
  const matriz = [v.x / mmPx, v.y / mmPx, e.x / mmPx, e.y / mmPx, origem.x, origem.y].join(' ')
  const r = parafusosVolar(p as MarcosRadio, topo, soma(topo, e), mmPx, placa.diafise.length, {
    distais: placa.fileiras.map(([x, y]) => em(x, y)),
    diafise: placa.diafise.map(y => em(0, y)), catalogo: PARAFUSOS_APTUS,
  })
  // Distância mínima do contorno projetada no eixo do antebraço.
  r.bordaMm = ponto(sub(topo, p.bordaVolar), u) * mmPx + minimo
  for (const s of [...r.distais, ...r.diafise]) {
    if (!PARAFUSOS_APTUS.includes(s.comprimentoMm)) s.comprimentoMm = NaN
  }
  return { fim, r, matriz, placa, topo, correcaoMm, limiteMm }
}

function Catalogo({ placa, escolher }: { placa: PlacaVolar; escolher: (id: number) => void }) {
  const cat = CATALOGO_APTUS + '#page=' + placa.pagina
  const ang = ANGULOS_APTUS + '#page=' + placa.paginaAngulos
  return <>
    <SeletorImplante titulo="Placa volar" itens={PLACAS_VOLARES} valor={placa.id}
      aoMudar={id => escolher(placaVolar(id).codigoD === placa.codigoD ? id : placaVolar(id).codigoD - Number(placa.esquerda))} />
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 14 }}>
      <svg width="85" height="154" role="img" aria-label={'Vista frontal · ' + placa.titulo} viewBox={`-1 -1 ${placa.larguraMm + 2} 52`} style={{ flexShrink: 0 }}>
        <path d={placa.contorno.frente} transform={placa.esquerda ? `translate(${placa.larguraMm} 0) scale(-1 1)` : undefined}
          fill="#99d5ed" stroke="#164665" strokeWidth={0.3} fillRule="evenodd" />
        {placa.centrosDistais.map((fila, i) => fila.map(([x, y], j) =>
          <g key={i + '-' + j} data-fileira={i + 1} transform={`translate(${placa.esquerda ? placa.larguraMm - x : x} ${y})`}>
            <title>{`Parafuso distal · fileira ${i + 1}, furo ${j + 1}`}</title>
            <circle r={1.25} fill={i ? '#075985' : '#92400e'} />
            <path d="M-.7 0H.7" stroke="white" strokeWidth={0.3} />
          </g>))}
      </svg>
      <div>
        <strong>Confira o lado operado</strong><br />
        {placa.distais} posições distais · {placa.diafise.length} na diáfise<br />
        {placa.centrosDistais.map((fila, i) => <div key={i} style={{ color: i ? '#075985' : '#92400e' }}>{i + 1}ª fileira · {fila.length} parafusos</div>)}
        Espessura de {placa.espessuraMm} mm · Ø 2,5 mm<br />
        <a href={cat} target="_blank" rel="noreferrer">Catálogo Medartis, p. {placa.pagina}</a>
      </div>
    </div>
    <p className="v-nota" data-crit="">Molde aproximado pelas dimensões publicadas. Confira com o molde oficial do fabricante.
      {placa.esquerda && ' Vista esquerda espelhada.'} Cabeças esquemáticas em vista frontal. No perfil, uma estimativa por fileira, sem definir o comprimento individual.</p>
    <details style={{ fontSize: 14 }}>
      <summary>Ângulos, parafusos e limites do molde</summary>
      <p>Direita A-4750.{placa.codigoD} sem bloco, da ulna ao rádio. A angulação pode variar ±15°.
        {placa.esquerda && ' A figura publicada é da direita. Confira a esquerda no guia.'}</p>
      {placa.angulos.map((fila, i) => <p key={i}>{i + 1}ª fileira · {fila.map(([d, r]) =>
        Math.abs(d) + '° ' + (d < 0 ? 'proximal' : 'distal') + ' / ' + Math.abs(r) + '° ' + (r < 0 ? 'ulnar' : 'radial')).join(' · ')}</p>)}
      <a href={ang} target="_blank" rel="noreferrer">Guia Medartis, p. {placa.paginaAngulos}</a>
      <p>TriLock A-5750 e cortical A-5700, Ø 2,5 mm · {PARAFUSOS_APTUS.join(', ')} mm.
        {' '}<a href={CATALOGO_APTUS + '#page=42'} target="_blank" rel="noreferrer">Catálogo, p. 42</a></p>
      <p>Contorno e centros aproximados pelo modelo 3D. Espaçamentos sem cotas. Os parafusos no perfil são esquemáticos.
        O cálculo 2D não reproduz os ângulos individuais. Traço indica medida indisponível ou fora do catálogo.</p>
    </details>
  </>
}

export function cartoesVolar(r: ReturnType<typeof parafusosVolar>): Medida[] {
  const grupo = (rot: string, parafusos: { comprimentoMm: number; medida: number }[], distal: boolean): Medida => {
    const detalhe = parafusos.map(({ comprimentoMm, medida }, i) => {
      if (!Number.isFinite(comprimentoMm) || !Number.isFinite(medida)) return `Furo ${i + 1} sem medida. Confira as corticais.`
      return `Furo ${i + 1} (medido ${f1(medida)} mm) → ${fmt0(comprimentoMm)} mm`
    })
    return {
      rot, ...(distal ? { tamanho: 'rd-distais' as const } : { tamanho: 'rd-diafise' as const }), destaque: true, val: parafusos.map(s => fmt0(s.comprimentoMm)).join(' · '), un: 'mm',
      faixa: 'aptus-volar-parafuso', nota: 'regra do modelo, sem fonte · conferir',
      mais: [`Como calculamos. Medida ${distal ? 'menos 2 mm de folga' : 'mais 2 mm além da cortical'}. Arredondamos ${distal ? 'para baixo' : 'para cima'} para o tamanho disponível (regra do modelo, sem fonte).`, ...detalhe].join(' · '),
    }
  }
  return [
    grupo('Estimativa por fileira distal', r.distais.map(s => ({ comprimentoMm: s.comprimentoMm, medida: s.medidaMm })), true),
    grupo('Estimativa na diáfise', r.diafise.map(s => ({ comprimentoMm: s.comprimentoMm, medida: s.larguraMm })), false),
  ]
}

function resultado({ placa, r }: ReturnType<typeof geometriaVolar>) {
  return [
    { rot: 'Placa volar · ' + placa.fabricante + ' ' + placa.linha, val: 'A-4750.' + placa.id, destaque: true, nota: 'Catálogo Medartis, p. ' + placa.pagina },
    { rot: placa.lado + ' · largura × comprimento', tamanho: 'rd-placa' as const, val: placa.larguraMm + ' × ' + placa.comprimentoMm, un: 'mm', nota: `contorno a ${fs(r.bordaMm, 1)} mm da borda volar` },
    ...cartoesVolar(r),
  ]
}

const valido = (p: P, mmPx: number) => p.pvA && p.pvB && p.corDor && p.bordaVolar && p.bordaDorsal && p.eixoLA && p.eixoLB &&
  dist(p.pvA, p.pvB) > 0 && mmPx > 0 && Number.isFinite(mmPx)

const autorizado = (p: P, mmPx: number, o: Opcoes) => valido(p, mmPx) && limiteVolarConfirmado(p, o) &&
  (!!o.reducao || !!o.ladoBom && !o.espelhar) && ponto(sub(p.pvB, p.pvA), proximal(p)) > 0

const IMPL_RD_BASE: Implante = {
  inicial: { pvA: vec(1086, 672), pvB: vec(1087, 1100) }, marcos: ['aguaVolar', 'pvA', 'pvB'], opcoes: { placaV: 105, reducao: 1 },
  ocultos: o => o.aguaX != null ? ['aguaVolar'] : ['pvA', 'pvB'],
  foco: { x: 790, y: 560, w: 440, h: 760 },
  frase: o => o.aguaX != null ? 'Molde no perfil reduzido. Arraste o topo e gire pela ponta. Confira o lado e a escala.' : LINHA_PENDENTE,
  controles: (o, set, p) => {
    const confirmado = limiteVolarConfirmado(p, o)
    const { aguaX, aguaY, aguaXC, aguaYC, faltaLimite, ...resto } = o
    const reabrir = () => set({ ...resto, ladoBom: 0, espelhar: 0 })
    const faltaOutro = o.outro && !nivelValido({ aguaVolar: p.aguaVolarC, eixoLA: p.eixoLAC, eixoLB: p.eixoLBC, bordaVolar: p.bordaVolarC, corVol: p.corVolC })
    return <>
      <div style={{ fontSize: 14 }}>
        <strong>Linha d’água · perfil</strong>
        <p className="v-nota">O ponto indica o limite escolhido por você. Os 3 mm da borda articular não localizam a linha d’água. A proteção em 2D não avalia a proeminência volar de Soong.</p>
        <label><input type="checkbox" checked={confirmado} disabled={!confirmado && (!nivelValido(p) || !!faltaLimite || !!faltaOutro)}
          onChange={ev => {
            if (!ev.target.checked) return reabrir()
            set({ ...resto, reducao: 1, aguaX: p.aguaVolar.x, aguaY: p.aguaVolar.y,
              ...(o.outro && p.aguaVolarC ? { aguaXC: p.aguaVolarC.x, aguaYC: p.aguaVolarC.y } : {}) })
          }} />Confirmei o limite proximal no perfil{o.outro ? ' dos dois punhos' : ''}</label>
        {!!faltaOutro && <p>Marque o limite do outro punho em Marcar.</p>}
        {!confirmado && o.aguaX != null && <button className="v-btn borda" type="button" onClick={reabrir}>Reposicionar limite</button>}
        <details><summary>Fontes e limites</summary><p>{FONTES_FRATURAS.radioBorda}</p><p>{FONTES_FRATURAS.radioVolar}</p>
          <p>A linha transversal é uma referência de desenho. O perfil reduzido é simulado sobre o RX original. Confira a posição e a escala.</p></details>
      </div>
      <Catalogo placa={placaVolar(o.placaV)} escolher={placaV => set({ ...o, placaV, faltaLimite: 0 })} />
    </>
  },
  desenho: (p, mmPx, k, o) => {
    if (!valido(p, mmPx)) return null
    const limite = <LimiteVolar p={p} k={k} confirmado={limiteVolarConfirmado(p, o)} />
    if (!autorizado(p, mmPx, o)) return limite
    const { fim, r, matriz, placa } = geometriaVolar(p, mmPx, o)
    const lado = (s: { b: Vec }) => (s.b.x < p.pvA.x ? -1 : 1)
    return <>
      {limite}
      <path transform={`matrix(${matriz})`} d={placa.contorno.perfil} fill="rgba(95,212,255,.3)" stroke={MOLDE.ciano} strokeWidth={k * mmPx * 1.7} strokeLinejoin="round" />
      {[...r.distais, ...r.diafise].map((s, i) => {
        if (!Number.isFinite(s.comprimentoMm)) return null
        const distal = i < r.distais.length, cor = distal ? MOLDE.ambar : MOLDE.ciano
        return <g key={i}>
          <Parafuso a={s.a} b={s.b} diamMm={2.5} mmPx={mmPx} k={k} tipo={distal ? 'bloqueado' : 'cortical'} cor={cor} />
          <Etiqueta referencia={['radio-distal', 'aptus-volar-parafuso']} p={vec(s.b.x + lado(s) * 8 * k, s.b.y + (distal && i === 0 ? -4 : 5) * k)} k={k} cor={cor} fim={lado(s) < 0}>≈ {fmt0(s.comprimentoMm)} mm</Etiqueta>
        </g>
      })}
      <Etiqueta referencia={['radio-distal', placa.pagina === 45 ? 'aptus-adaptive' : 'aptus-fpl']} p={vec(fim.x + 10 * k, fim.y + 22 * k)} k={k} cor={MOLDE.ciano} fim>Medartis {placa.modelo} · {placa.larguraMm} × 50 mm</Etiqueta>
      <Etiqueta referencia={null} p={vec(fim.x + 10 * k, fim.y + 40 * k)} k={k} cor={MOLDE.ciano} fim>{placa.lado} · A-4750.{placa.id} · p. {placa.pagina}</Etiqueta>
    </>
  },
  medidas: (p, mmPx, o) => autorizado(p, mmPx, o) ? resultado(geometriaVolar(p, mmPx, o)) : [],
  aviso: (p, mmPx, o) => {
    if (!valido(p, mmPx)) return 'Confira escala, marcos e direção da placa.'
    if (!limiteVolarConfirmado(p, o)) return LINHA_PENDENTE
    if (!autorizado(p, mmPx, o)) return 'Use o perfil reduzido e oriente a ponta da placa para a diáfise.'
    const { r, correcaoMm } = geometriaVolar(p, mmPx, o)
    if (correcaoMm > 1e-8) return `Placa recuada ${fs(correcaoMm, 1)} mm para respeitar o limite marcado e a borda articular. Confira o encaixe.`
    if ([...r.distais, ...r.diafise].some(s => !Number.isFinite(s.comprimentoMm))) return 'Estimativa fora do catálogo ou sem cruzamento com a cortical. Confira escala e marcos.'
    return null
  },
}

const PLANEJADOR_RD: Planejador = {
  chaves: ['eixoLA', 'eixoLB', 'bordaVolar', 'bordaDorsal', 'corVol', 'corDor', 'aguaVolar'],
  reduzir: (p) => {
    const r = reduzirRadio(p as MarcosRadio, ALVO, medir)
    return { p: r.p, escolha: escolhaReducao(`perfil ${fs(r.tiltHoje, 0)}° → ${ALVO.tilt}° volar · PA ${fs(r.inclHoje, 0)}° → ${ALVO.incl}°`,
      `o fragmento articular gira em torno da borda volar até a inclinação no perfil chegar ao normal (${ALVO.tilt}° volar) e, na PA, o estiloide gira em torno do canto ulnar até a inclinação radial normal (${ALVO.incl}°); normais de ${R.tiltVolarGraus.fonte.split(';')[0]}, a conferir`),
      resumo: { rot: 'Redução', val: `${fs(Math.abs(r.giroPerfil), 0)}`, un: '°', nota: `perfil ${fs(r.tiltHoje, 0)}° → ${ALVO.tilt}° volar · PA ${fs(r.inclHoje, 0)}° → ${ALVO.incl}°` } }
  },
  planejar: (q, mmPx, o) => {
    if (!q.corVol || !q.corDor || !(mmPx > 0) || !limiteVolarConfirmado(q, o)) return null
    const { pvA } = placaVolarPadrao(q as MarcosRadio, mmPx)
    const pvB = soma(pvA, esc(unit(sub(q.corVol, q.bordaVolar)), placaVolar(o.placaV).comprimentoMm / mmPx))
    const p = { ...q, pvA, pvB }
    if (!autorizado(p, mmPx, { ...o, reducao: 1 })) return null
    const g = geometriaVolar(p, mmPx, o)
    const { r, placa } = g
    if ([...r.distais, ...r.diafise].some(s => !Number.isFinite(s.comprimentoMm))) return null
    const escolhas = escolhasVolar(r)
    escolhas[0] = { ...escolhas[0], valor: placa.titulo, regra: `Modelo selecionado, conferir o lado. Catálogo Medartis p. ${placa.pagina}. Contorno a ${fs(r.bordaMm, 1)} mm da borda volar, respeitando o limite marcado no perfil.` }
    return {
      impl: { pvA: g.topo, pvB: g.fim }, opcoes: { placaV: placa.id }, escolhas, resumo: resultado(g),
      avisos: ['Molde aproximado. Confira o lado, o perfil e cada parafuso. As estimativas por fileira não reproduzem trajetórias 3D.'],
    }
  },
  reducao: (hoje, red, k) => <>
    <HojeReduzido a={hoje.bordaVolar} b={hoje.bordaDorsal} ra={red.bordaVolar} rb={red.bordaDorsal} k={k} />
    <HojeReduzido a={hoje.cantoUlnar} b={hoje.estiloide} ra={red.cantoUlnar} rb={red.estiloide} k={k} />
  </>,
  rotuloSao: (q) => vec(q.corDor.x - 40, q.corDor.y + 330),
}

const comPlano = comPlanejar(IMPL_RD_BASE, PLANEJADOR_RD)
export const IMPL_RD: Implante = {
  ...comPlano,
  planejar: (p, mmPx, o, ctx) => limiteVolarConfirmado(p, o) ? comPlano.planejar!(p, mmPx, o, ctx) : null,
}
export const RD_CORTICAIS = { aguaVolar: vec(1085, 647), corVol: vec(1086, 1000), corDor: vec(932, 1000) }
export const RD_ETAPA_CORTICAIS = { titulo: 'Corticais (perfil)', acao: 'No perfil, as corticais volar e dorsal da diáfise, no mesmo nível, acima do traço.', vista: 'perfil' as const, marcos: ['corVol', 'corDor'] }
export const RD_ROT_CORTICAIS = { aguaVolar: 'limite proximal à linha d’água (perfil)', corVol: 'cortical volar da diáfise (perfil)', corDor: 'cortical dorsal da diáfise (perfil)', pvA: 'placa volar, topo', pvB: 'placa volar, direção' }
