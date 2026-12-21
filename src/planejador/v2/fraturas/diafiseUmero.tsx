/**
 * Rodada 10: diáfises (haste intramedular de fêmur e tíbia) e úmero proximal (placa bloqueada), na mesma tela das
 * fraturas da v2 (Fratura.tsx). Só interface e desenho: as medidas vêm do núcleo do PC (nucleo/diafise.ts e
 * nucleo/umeroProximal.ts), sem recalcular nada aqui. Valores de referência só com a fonte do núcleo e o selo
 * "conferir". Classificações como ajuda (critérios); quem escolhe é a pessoa.
 *
 * DIM_R10 só vale para simulações genéricas. O comprimento das placas PHILOS vem do catálogo do fabricante.
 */
import { fimPhilos, FONTE_PHILOS, PHILOS, placaPhilos, type PlacaPhilos } from '../../nucleo/philos'
import { ExtensaoPhilos, SeletorPhilos } from '../moldes/PlacaPhilos'
import { useState, type ReactNode } from 'react'
import { OutroLado } from '../contralateral/OutroLado'
import { BotaoOutroLadoLarguras, cartaoLarguras } from '../contralateral/Larguras'
import { LiteraturaUmero } from './LiteraturaUmero'
import { ConfiabilidadeDiafise } from './ConfiabilidadeDiafise'
import { SegP } from './SegPergunta'
import { dist, esc, girar, medio, ponto, radianos, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import {
  REFERENCIAS_DIAFISE, anguloTracoComPerpendicular, comprimentoHasteMm, desvioAngular, desvioEntradaFemurMm, diametroIstmoMm, distanciaAoTracoMm,
  encurtamentoMm, entradaTibiaAP, tamanhosVizinhos,
} from '../../nucleo/diafise'
import {
  REFERENCIAS_UMERO_PROXIMAL, alturaCabecaTuberculo, angulacaoNeer, acdPeloArco, normalArticular, cabecaPorCirculo, comprimentoDescritoPelaFonte,
  distanciaPlacaTuberculo, distanciaPontaSubcondral, parafusoCalcar, type Eixo,
} from '../../nucleo/umeroProximal'
import type { Circulo } from '../../nucleo/geometria'
import { ativo } from '../../ativos'
import { Passo, type Medida } from '../Tela'
import { Etiqueta, Molde, MOLDE, Traco, caminhoCirculo } from '../VisorSvg'
import { aj, RotAjuda } from '../ajuda'
import { COR, f1, fs } from '../joelho/comum'
import { FuroPerfil, HasteMolde, Parafuso, PlacaMolde, placaRetaPerfil } from '../moldes/implantes'
import type { Config, Implante, Opcoes } from './Fratura'
import { comPlanejar, escolhaReducao, HojeReduzido, type Planejador } from './ladoSao'
import { FONTES_FRATURAS, SEM_FONTE, ateSubcondral, catalogoHaste, fmt0, fmt1, parafusoBicortical, planejarHaste, reduzirDiafise, reduzirUmero, tamanhoHastePadrao, type MarcosDiafise } from '../../nucleo/autoFraturas'
import { comprimentoComercial, ROTULO_COMERCIAL } from '../../nucleo/comercial'
import type { Escolha } from '../../nucleo/autoImplante'

const g = (v: number) => (Number.isFinite(v) ? `${f1(v)}` : '—')
const sinal = (v: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f1(v)}` : '—')

/** Dimensões do molde educacional (mm), sem fonte: só para o desenho ficar na escala. */
export const DIM_R10 = {
  haste: { proxMm: 13, transicaoMm: 15, segProxMm: 80, bloqueioMm: 5, distalEntreMm: 15, furoMm: 5.2 },
  /* os comprimentos e diâmetros da haste saem do catálogo de cada osso (catalogoHaste, nucleo/autoFraturas; AB-02) */
  placaUmero: { espMm: 3.5, comprMm: 90, cabecaMm: [5, 11, 17], calcarMm: 30, diafiseMm: [55, 67, 79], parafusoMm: 3.5, furoMm: 3.5 },
}

/* ---------------- diáfises ---------------- */

const RD = REFERENCIAS_DIAFISE
const ajD = (id: string) => aj('diafises-haste', id)
/** vetor "lateral" informado pela pessoa (1 = lateral à direita da imagem); o lado nunca é inferido */
const lateral = (o: Opcoes) => vec(o.lat === 0 ? -1 : 1, 0)
const ISTMO: [string, string][] = [['ist1a', 'ist1b'], ['ist2a', 'ist2b'], ['ist3a', 'ist3b']]
// Cada par pertence ao mesmo fragmento escolhido. Uma reta que cruza a fratura muda com a translação.
const istmo = (p: Record<string, Vec>, mmPx: number, o: Opcoes) => diametroIstmoMm(
  ISTMO.map(([a, b]) => [p[a], p[b]] as [Vec, Vec]),
  o.istmoDistal ? p.distA : p.proxA, o.istmoDistal ? p.distB : p.proxB, mmPx,
)
/** comprimento medido: da entrada ao alvo distal, em linha reta na AP (núcleo: poligonal de 2 pontos) */
const compMedido = (p: Record<string, Vec>, mmPx: number) => comprimentoHasteMm([p.entrada, p.alvo], mmPx)

function medidasDiafise(tibia: boolean) {
  return (p: Record<string, Vec>, mmPx: number, _m: boolean, o: Opcoes): Medida[] => {
    const da = desvioAngular(p.proxA, p.proxB, p.distA, p.distB, lateral(o))
    const ref = tibia ? RD.desvioAngularTibiaAPGraus.valor : RD.desvioAngularFemurGraus.valor
    const H = catalogoHaste(tibia), ist = istmo(p, mmPx, o), comp = compMedido(p, mmPx), viz = tamanhosVizinhos(comp, [...H.comprimentos])
    const traco = anguloTracoComPerpendicular(p.tracoA, p.tracoB, p.proxA, p.proxB)
    const m: Medida[] = [
      { rot: 'Comprimento entrada-alvo', val: g(comp), un: 'mm', destaque: true, ajuda: ajD('2.1-comprimento-haste'),
        nota: `catálogo ${H.nome}: ${viz.abaixo ?? '—'} ou ${viz.acima ?? '—'} mm · conferir` },
      { rot: 'Canal no istmo', val: g(ist.mm), un: 'mm', ajuda: ajD('2.2-diametro-istmo'), nota: ist.indice >= 0 ? `menor largura no fragmento ${o.istmoDistal ? 'distal' : 'proximal'} (nível ${ist.indice + 1}) · só a AP` : 'marque os 3 níveis' },
      { rot: 'Desvio angular (AP)', val: g(da.graus), un: '°', ajuda: ajD('2.4-desvio-angular'), atencao: tibia ? da.graus >= ref : da.graus > ref,
        nota: `${da.apice === 'positivo' ? 'ápice lateral (varo)' : da.apice === 'negativo' ? 'ápice medial (valgo)' : 'sem ápice'} · após haste ${tibia ? '≥' : '>'} ${ref}° (${tibia ? 'Freedman' : 'Ricci'}) · conferir` },
      { rot: 'Traço × perpendicular', val: g(traco), un: '°', nota: 'AO/OTA: 30° separa oblíqua de transversa' },
    ]
    if (tibia) {
      // borda lateral = a do lado informado (lateral à esquerda ou à direita da imagem)
      const aLat = (o.lat === 0) === (p.bordaA.x < p.bordaB.x)
      const e = entradaTibiaAP(p.entrada, aLat ? p.bordaA : p.bordaB, aLat ? p.bordaB : p.bordaA, mmPx)
      m.splice(1, 0, { rot: 'Entrada × meio do platô', val: sinal(e.mmLateralAMedia), un: 'mm', ajuda: ajD('2.3-ponto-entrada'),
        nota: `+ = lateral · ${g(e.pctDoLateral)}% do platô a partir da borda lateral · média anatômica de Tornetta ${f1(RD.zonaSeguraTibiaLateralMm.valor)} mm lateral · conferir` })
    } else {
      m.splice(1, 0, { rot: 'Entrada × eixo do canal', val: sinal(desvioEntradaFemurMm(p.entrada, p.proxA, p.proxB, mmPx, lateral(o))), un: 'mm', ajuda: ajD('2.3-ponto-entrada'),
        nota: '+ = lateral à reta do canal proximal prolongada' })
    }
    if (o.contra > 0) {
      const en = encurtamentoMm(comp, o.contra)
      m.push({ rot: 'Diferença entrada-alvo', val: sinal(en), un: 'mm', ajuda: ajD('2.5-encurtamento'), nota: `outro lado ${f1(o.contra)} mm (digitado) · + = trajeto mais curto na AP · conferir` })
    }
    return m
  }
}

function extrasDiafise(tibia: boolean) {
  return (p: Record<string, Vec>, mmPx: number, k: number, passo: string, etapa: string, _m: boolean, o: Opcoes): ReactNode => {
    const ist = istmo(p, mmPx, o)
    const u = unit(sub(p.proxB, p.proxA))
    return <>
      {/* reta do canal proximal prolongada até a entrada */}
      {(passo !== 'marcar' || etapa === 'Entrada' || etapa === 'Fragmento proximal') && <Traco a={soma(p.proxA, esc(u, -dist(p.proxA, p.entrada) * 1.1))} b={p.proxB} k={k} cor={COR.eixo} larg={1} tracejado />}
      {ist.indice >= 0 && (passo !== 'marcar' || etapa === 'Istmo') && (() => { const [a, b] = ISTMO[ist.indice]; const m = medio(p[a], p[b])
        return <Etiqueta referencia={['diafise', '2.2-diametro-istmo']} p={vec(Math.max(p[a].x, p[b].x) + 10 * k, m.y + 4 * k)} k={k} cor={COR.marco}>{f1(ist.mm)} mm</Etiqueta> })()}
      {tibia && _m && Number.isFinite(mmPx) && mmPx > 0 && (passo !== 'marcar' || etapa === 'Platô' || etapa === 'Entrada') && (() => {
        // linha de referência da fonte (Tornetta 1999): 9,1 mm lateral ao meio do platô; só desenho, conferir
        const meio = medio(p.bordaA, p.bordaB), w = unit(sub(p.bordaB, p.bordaA)), lat = Math.sign(ponto(w, lateral(o))) || 1
        const q = soma(meio, esc(w, (lat * (RD.zonaSeguraTibiaLateralMm.valor ?? 0)) / mmPx)), n = vec(-w.y, w.x)
        return <><Traco a={soma(q, esc(n, -30 * k))} b={soma(q, esc(n, 30 * k))} k={k} cor={MOLDE.ambar} larg={1.2} tracejado />
          <Etiqueta referencia={null} p={vec(q.x + 6 * k, q.y - 34 * k)} k={k} cor={MOLDE.ambar}>Média de Tornetta, 1999 · conferir</Etiqueta></>
      })()}
    </>
  }
}

/**
 * Tamanho em uso: o que a pessoa escolheu ou, antes disso (0), a MESMA regra do Planejar sozinho (AB-02): o maior
 * comprimento do catálogo do osso que não passa do alvo e o maior diâmetro que não passa do canal no istmo. Só o
 * ponto de partida dos botões; quem escolhe é a pessoa. Escolha de fora do catálogo do osso volta ao padrão.
 */
function tamanho(p: Record<string, Vec>, mmPx: number, o: Opcoes, tibia: boolean) {
  const H = catalogoHaste(tibia), padrao = tamanhoHastePadrao(tibia, compMedido(p, mmPx), istmo(p, mmPx, o).mm)
  return { comp: o.comp > 0 && H.comprimentos.includes(o.comp) ? o.comp : padrao.comp, diam: o.diam > 0 && H.diametros.includes(o.diam) ? o.diam : padrao.diam }
}
/** o vizinho do catálogo (sentido +1 ou −1), parando nas pontas */
function vizinhoCat(lista: readonly number[], atual: number, sentido: 1 | -1) {
  const i = lista.indexOf(atual)
  return lista[Math.min(lista.length - 1, Math.max(0, (i < 0 ? 0 : i) + sentido))]
}

/** Haste no caminho entrada → curva → alvo: a curva do proximal (trocantérica/Herzog) é um ângulo do molde, editável. */
function caminhoHaste(p: Record<string, Vec>, mmPx: number, o: Opcoes, tibia: boolean) {
  const d = unit(sub(p.alvo, p.entrada)), L1 = DIM_R10.haste.segProxMm / mmPx
  const lado = Math.sign(ponto(lateral(o), vec(-d.y, d.x))) || 1
  // o segmento proximal entra inclinado a partir do lado lateral (ângulo 0 = haste reta, piriforme)
  const curva = o.ang ? soma(p.entrada, esc(girar(d, radianos(-lado * o.ang)), L1)) : soma(p.entrada, esc(d, L1))
  const total = comprimentoHasteMm([p.entrada, curva, p.alvo], mmPx)
  // a haste escolhida (comprimento da lista) sai da entrada; a ponta fica antes ou depois do alvo
  const dd = unit(sub(p.alvo, curva))
  const ponta = soma(curva, esc(dd, (tamanho(p, mmPx, o, tibia).comp - DIM_R10.haste.segProxMm) / mmPx))
  return { curva, ponta, total, dd }
}

/** Texto da via de entrada (pedido do Tales, 15/12/2026): onde entra, onde fica o alvo e onde ficam os bloqueios. Descrição de técnica do modelo, sem página de livro local: conferir. */
const ENTRADA_HASTE = (tibia: boolean, via: number) => tibia
  ? (via ? 'Suprapatelar: mesmo alvo ósseo (centro da epífise distal); só muda o acesso. Conferir.' : 'Infrapatelar: entrada no platô, a um dedo do tubérculo; alvo no centro da epífise distal. Conferir.')
  : (via
    ? 'Retrógrada (Rockwood e Green 10ª ed., p. 2832-2833, PDF): na AP o ponto de entrada fica em linha com o canal, em geral a 5 a 9° da superfície articular distal; no perfil, no ápice da linha de Blumensaat, logo à frente da confluência do sulco. A ponta sobe até logo depois do trocânter menor. Marque a entrada no joelho e o alvo no nível do trocânter menor. Bloqueios distais nos côndilos, proximal na diáfise. Conferir.'
    : 'Anterógrada (Rockwood e Green 10ª ed., p. 2827-2828, PDF): entrada na fossa trocantérica (piriforme); no nó trocantérico, em até 70% dos casos o ponto fica logo medial à ponta do trocânter, e o molde do quadril do outro lado ajuda. Alvo acima da cicatriz fisária distal. Bloqueio proximal no trocânter, distais nos côndilos. Conferir.')

/** Sugestão de tamanhos no lado são (outro lado digitado) ou, na reserva, no lado fraturado reduzido (Tales, 15/12/2026). */
function sugestaoHaste(tibia: boolean, p: Record<string, Vec>, mmPx: number, o: Opcoes): Medida[] {
  const istSao = o.istmoSao > 0, ist = istSao ? o.istmoSao : istmo(p, mmPx, o).mm
  if (!Number.isFinite(ist) || !Number.isFinite(mmPx)) return []
  const q = o.contra > 0 ? p : reduzirDiafise(p as MarcosDiafise, mmPx, !!o.istmoDistal).p as Record<string, Vec>
  const r = planejarHaste(q as MarcosDiafise, mmPx, { tibia, istmoMm: ist, contraMm: o.contra })
  const b1 = o.bloqSao1 > 0 ? o.bloqSao1 : r.bp.comprimentoMm, b2 = o.bloqSao2 > 0 ? o.bloqSao2 : r.bd.comprimentoMm, bSao = o.bloqSao1 > 0 || o.bloqSao2 > 0
  const origem = o.contra > 0 ? `do outro lado (${f1(o.contra)} mm, ${istSao ? 'medido na segunda imagem' : 'digitado'})` : 'do lado fraturado reduzido (reserva)'
  const via = tibia ? (o.via ? 'suprapatelar' : 'infrapatelar') : (o.via ? 'retrógrada' : 'anterógrada')
  return [
    { rot: 'Haste sugerida', tamanho: 'haste-conjunto' as const, val: `${r.comp} × ${r.diam}`, un: 'mm', destaque: true, prioridade: 1,
      nota: `${origem} · via ${via}`, mais: `comprimento: o maior do catálogo que não passa de ${fs(r.baseMm, 0)} mm (entrada-alvo ${origem}); diâmetro: o maior que cabe no istmo (${f1(ist)} mm${istSao ? ', do lado são' : ', do lado fraturado: só o diâmetro vem dele'}) · regra do modelo, sem fonte` },
    { rot: 'Bloqueios sugeridos', tamanho: 'haste-bloqueio' as const, val: o.distais === 1 ? `${b1} · ${b2}` : (!tibia && o.via) ? `${b1} · ${b1} · ${b2}` : `${b1} · ${b2} · ${b2}`, un: 'mm', destaque: true, prioridade: 1,
      nota: o.distais === 1 ? '1 junto à entrada · 1 junto à ponta · Ø 5' : (!tibia && o.via) ? '2 junto à entrada (côndilos) · 1 junto à ponta (diáfise proximal) · Ø 5' : 'proximal · 2 distais · Ø 5', mais: `${bSao ? 'largura do osso do lado são (segunda imagem) em cada furo' : 'largura do osso em cada furo'} + 2 mm, arredondada ao comercial · regra do modelo, sem fonte` },
    ...(o.contra > 0 ? [] : [{ rot: 'Planejado no lado fraturado', val: 'reserva', prioridade: 1 as const, nota: 'menos confiável: peça o outro lado', mais: 'sem o outro lado o comprimento vem do fragmento reduzido: digite o comprimento entrada-alvo do outro lado em Marcar' }]),
  ]
}

/** "Subir o outro lado": a segunda imagem, com calibração própria, devolve entrada-alvo e istmo do lado são ao plano; ou o valor digitado. */
function BotaoOutroLado({ o, set, tibia }: { o: Opcoes; set: (o: Opcoes) => void; tibia: boolean }) {
  const [aberto, setAberto] = useState(false)
  return <>
    {o.contra <= 0 && <p className="v-nota">Para planejar, suba a radiografia do outro lado (osso inteiro, mesma incidência e mesma ampliação): os tamanhos passam a vir do lado são.</p>}
    <button type="button" className="v-painel-acao" onClick={() => setAberto(true)}>{o.contra > 0 ? 'Trocar a radiografia do outro lado' : 'Subir o outro lado'}</button>
    {aberto && <OutroLado nomeOsso={tibia ? 'tíbia' : 'fêmur'} aoFechar={() => setAberto(false)}
      aoUsar={(m) => set({ ...o, contra: Math.round(m.entradaAlvoMm), istmoSao: Math.round(m.istmoMm * 10) / 10, bloqSao1: m.bloqueiosMm[0] ?? 0, bloqSao2: m.bloqueiosMm[1] ?? 0 })} />}
    <label className="v-campo"><span style={{ flex: 1, fontWeight: 600 }}>Outro lado, entrada-alvo</span>
      <input type="number" inputMode="decimal" step={1} min={0} max={600} placeholder="mm" value={o.contra > 0 ? o.contra : ''}
        onChange={(ev) => { const v = ev.target.value === '' ? 0 : +ev.target.value; set({ ...o, contra: v > 0 && v <= 600 ? v : 0, istmoSao: 0, bloqSao1: 0, bloqSao2: 0 }) }} /> mm</label>
  </>
}

function implanteDiafise(tibia: boolean, foco: { x: number; y: number; w: number; h: number }, inicial: Record<string, Vec>): Implante {
  return {
    inicial, marcos: ['bpA', 'bpB', 'bdA', 'bdB'], opcoes: { comp: 0, diam: 0, ang: 0, distais: 2, via: 0, istmoSao: 0, bloqSao1: 0, bloqSao2: 0 }, foco,
    frase: 'Escolha comprimento e diâmetro; arraste as pontas dos parafusos de bloqueio.',
    controles: (o, set, p, mmPx) => {
      const { comp, diam } = tamanho(p, mmPx, o, tibia), H = catalogoHaste(tibia)
      return <>
        {!tibia && !o.via && <SegP cheio pergunta="Por onde entra a haste?" opcoes={[{ v: 0, r: 'Fossa piriforme' }, { v: 1, r: 'Trocantérica' }]} valor={o.ang ? 1 : 0} aoMudar={(v) => set({ ...o, ang: v ? 5 : 0 })} />}
        {!tibia && <SegP cheio pergunta="Entrada da haste: por onde?" opcoes={[{ v: 0, r: 'Anterógrada' }, { v: 1, r: 'Retrógrada' }]} valor={o.via} aoMudar={(v) => set({ ...o, via: v, ang: v ? 0 : o.ang })} />}
        <p className="v-nota">{ENTRADA_HASTE(tibia, o.via)}</p>
        {tibia && <SegP cheio pergunta="Por qual via entra a haste?" opcoes={[{ v: 0, r: 'Infrapatelar' }, { v: 1, r: 'Suprapatelar' }]} valor={o.via} aoMudar={(v) => set({ ...o, via: v })} />}
        <Passo rot={<RotAjuda item={ajD('2.1-comprimento-haste')!}>Comprimento</RotAjuda>} val={`${comp} mm`} menos={() => set({ ...o, comp: vizinhoCat(H.comprimentos, comp, -1) })} mais={() => set({ ...o, comp: vizinhoCat(H.comprimentos, comp, 1) })} />
        <Passo rot={<RotAjuda item={ajD('2.2-diametro-istmo')!}>Diâmetro</RotAjuda>} val={`${diam} mm`} menos={() => set({ ...o, diam: vizinhoCat(H.diametros, diam, -1) })} mais={() => set({ ...o, diam: vizinhoCat(H.diametros, diam, 1) })} />
        <p className="v-nota">Catálogo {H.nome}, de {H.comprimentos[0]} a {H.comprimentos[H.comprimentos.length - 1]} mm e Ø {H.diametros[0]} a {H.diametros[H.diametros.length - 1]} mm. {H.fonte ? '' : 'Genérico (forma aproximada), sem fonte. '}<span className="v-selo-conferir">conferir</span></p>
        {(o.ang > 0) && <Passo rot="Curva proximal do molde" val={`${o.ang}°`} menos={() => set({ ...o, ang: Math.max(1, o.ang - 1) })} mais={() => set({ ...o, ang: Math.min(15, o.ang + 1) })} />}
        <BotaoOutroLado o={o} set={set} tibia={tibia} />
        <SegP cheio pergunta="Quantos bloqueios distais?" opcoes={[{ v: 1, r: '1 distal' }, { v: 2, r: '2 distais' }]} valor={o.distais} aoMudar={(v) => set({ ...o, distais: v })} />
      </>
    },
    desenho: (p, mmPx, k, o) => {
      const h = caminhoHaste(p, mmPx, o, tibia), t = tamanho(p, mmPx, o, tibia)
      const bloq = bloqueios(p, mmPx, o, !tibia && o.via === 1)
      return <>
        <HasteMolde topo={p.entrada} curva={h.curva} ponta={h.ponta} proxMm={Math.max(t.diam, DIM_R10.haste.proxMm)} distMm={t.diam} transicaoMm={DIM_R10.haste.transicaoMm} mmPx={mmPx} k={k}
          furos={bloq.map((b) => ({ centro: medio(b.a, b.b), dir: unit(sub(b.b, b.a)), diamMm: DIM_R10.haste.furoMm }))} />
        {bloq.map((b, i) => <Parafuso key={i} a={b.a} b={b.b} diamMm={DIM_R10.haste.bloqueioMm} mmPx={mmPx} k={k} tipo="cortical" cor={MOLDE.ambar} />)}
        <circle cx={p.alvo.x} cy={p.alvo.y} r={3 * k} fill="#fff" style={{ pointerEvents: 'none' }} />
        {/* os tamanhos no próprio desenho: a haste junto à ponta, cada bloqueio junto à cabeça dele */}
        <Etiqueta referencia="sem" p={vec(h.ponta.x + 14 * k, h.ponta.y + 4 * k)} k={k} cor={MOLDE.ciano}>Haste {t.comp} × Ø {t.diam} mm</Etiqueta>
        {bloq.map((b, i) => { const e = b.a.x >= b.b.x; return <Etiqueta referencia="sem" key={`r${i}`} p={vec(b.a.x + (e ? 10 : -10) * k, b.a.y + (i === 2 ? -14 : i === 1 ? 10 : -6) * k)} k={k} cor={MOLDE.ambar} fim={!e}>{i === 0 ? 'Bloqueio ' : ''}{comprimentoComercial(dist(b.a, b.b) * mmPx, 'usual', 'perto')} mm</Etiqueta> })}
      </>
    },
    medidas: (p, mmPx, o) => {
      const comp = compMedido(p, mmPx), ist = istmo(p, mmPx, o), bloq = bloqueios(p, mmPx, o, !tibia && o.via === 1), t = tamanho(p, mmPx, o, tibia), H = catalogoHaste(tibia)
      const viz = tamanhosVizinhos(comp, [...H.comprimentos]), vizD = tamanhosVizinhos(ist.mm, [...H.diametros])
      const dTraco = bloq.map((b) => distanciaAoTracoMm(medio(b.a, b.b), p.tracoA, p.tracoB, mmPx))
      const ponta = caminhoHaste(p, mmPx, o, tibia).ponta, dAlvo = (ponto(sub(ponta, p.alvo), caminhoHaste(p, mmPx, o, tibia).dd)) * mmPx
      return [
        ...sugestaoHaste(tibia, p, mmPx, o),
        { rot: 'Haste escolhida', tamanho: 'haste-conjunto' as const, val: `${t.comp} × ${t.diam}`, un: 'mm', destaque: true, nota: `medido ${g(comp)} mm (vizinhos ${viz.abaixo ?? '—'} e ${viz.acima ?? '—'}) · istmo ${g(ist.mm)} mm (vizinhos ${vizD.abaixo ?? '—'} e ${vizD.acima ?? '—'})`, ajuda: ajD('2.1-comprimento-haste') },
        { rot: 'Canal no istmo', val: g(ist.mm), un: 'mm', nota: `vizinhos de diâmetro ${vizD.abaixo ?? '—'} e ${vizD.acima ?? '—'}`, ajuda: ajD('2.2-diametro-istmo') },
        { rot: 'Ponta × alvo', val: sinal(dAlvo), un: 'mm', atencao: dAlvo > 0.5, mais: 'Alerta de desenho acima de 0,5 mm além do alvo. Regra do modelo, sem fonte · conferir', nota: `+ = a ponta passa do alvo ${!tibia && o.via ? 'proximal' : 'distal'}${tibia ? ` · via ${o.via ? 'suprapatelar' : 'infrapatelar'}: mesmo alvo ósseo` : o.ang ? ` · entrada trocantérica, curva de ${o.ang}° do molde (sem fonte)` : ''}` },
        { rot: 'Haste × istmo', val: sinal(t.diam - ist.mm), un: 'mm', atencao: t.diam > ist.mm, nota: `diferença no molde · confira a ampliação e a técnica do fabricante`, ajuda: ajD('2.2-diametro-istmo') },
        { rot: 'Bloqueio ao traço', val: dTraco.map((v) => fs(v, 0)).join(' · '), un: 'mm', nota: 'entrada · ponta · sem distância mínima com fonte', ajuda: ajD('2.8-bloqueios') },
        { rot: 'Parafusos de bloqueio', tamanho: 'haste-bloqueio-manual' as const, val: bloq.map((b) => String(comprimentoComercial(dist(b.a, b.b) * mmPx, 'usual', 'perto'))).join(' · '), un: 'mm', nota: `de ponta a ponta do molde (${bloq.map((b) => fs(dist(b.a, b.b) * mmPx, 0)).join(' · ')} mm) · ${ROTULO_COMERCIAL}` },
      ]
    },
    aviso: (p, mmPx, o) => {
      const ist = istmo(p, mmPx, o)
      return tamanho(p, mmPx, o, tibia).diam > ist.mm ? 'O diâmetro escolhido é maior que o canal medido no istmo.' : null
    },
  }
}

/** parafusos de bloqueio: o proximal e o distal arrastáveis; o segundo distal é paralelo, a 15 mm (molde) */
function bloqueios(p: Record<string, Vec>, mmPx: number, o: Opcoes, retro = false) {
  const lista = [{ a: p.bpA, b: p.bpB }, { a: p.bdA, b: p.bdB }]
  if (o.distais === 2) {
    const d = unit(sub(p.alvo, p.entrada))
    // anterógrada: o segundo bloqueio é paralelo ao distal (junto à ponta, nos côndilos). Retrógrada: a ponta fica no
    // fêmur proximal e os côndilos ficam junto à ENTRADA, então o segundo bloqueio é o paralelo ao da entrada
    // (o `bp`), 15 mm adiante em direção ao alvo (molde, sem fonte).
    if (retro) { const s = esc(d, DIM_R10.haste.distalEntreMm / mmPx); lista.splice(1, 0, { a: soma(p.bpA, s), b: soma(p.bpB, s) }) }
    else { const s = esc(d, -DIM_R10.haste.distalEntreMm / mmPx); lista.push({ a: soma(p.bdA, s), b: soma(p.bdB, s) }) }
  }
  return lista
}

/**
 * Via retrógrada do fêmur: a haste entra pelo joelho e a ponta sobe até o trocânter menor ou acima, então a entrada é a
 * intercondilar (Rockwood e Green 10ª ed., p. 2832-2833, PDF) e o "alvo" é proximal. Os bloqueios que eram "proximal" e
 * "distais" passam a ser "junto à entrada" (côndilos) e "junto à ponta" (diáfise). Só rótulos e frases; o motor é o mesmo.
 */
function viaRetrograda(c: Config, via: number): Config {
  if (!via) return c
  const etapas = c.etapas.map((e) => e.titulo === 'Entrada' ? { ...e, acao: 'Entrada intercondilar: no perfil, no ápice da linha de Blumensaat; na AP, em linha com o canal (em geral a 5 a 9° da superfície articular distal).' }
    : e.titulo === 'Alvo distal' ? { ...e, titulo: 'Alvo proximal', acao: 'Onde a ponta da haste deve ficar: no nível do trocânter menor ou logo acima.' }
    : e.titulo === 'Bloqueios' ? { ...e, acao: 'As corticais de fora a fora onde vão os bloqueios: junto à entrada, nos côndilos (2 pontos), e junto à ponta, na diáfise proximal (2 pontos).' } : e)
  return { ...c, etapas, rotulos: { ...c.rotulos, entrada: 'entrada intercondilar (joelho)', alvo: 'alvo proximal da ponta (trocânter menor ou acima)',
    lpA: 'bloqueio junto à entrada (côndilos): cortical de entrada', lpB: 'bloqueio junto à entrada (côndilos): cortical oposta', ldA: 'bloqueio junto à ponta (diáfise proximal): cortical de entrada', ldB: 'bloqueio junto à ponta (diáfise proximal): cortical oposta' } }
}

const CLASS_DIAFISE = (tibia: boolean) => [
  { nome: tibia ? 'AO/OTA 42' : 'AO/OTA 32', ajuda: ajD('2.4-desvio-angular'), pergunta: 'Pelo traço (ângulo medido acima) e pelos fragmentos.', opcoes: [
    { v: 'A1', criterio: 'simples, espiral' }, { v: 'A2', criterio: 'simples, oblíqua: 30° ou mais' }, { v: 'A3', criterio: 'simples, transversa: menos de 30°' },
    { v: 'B', criterio: 'em cunha (B2 intacta, B3 fragmentada)' }, { v: 'C', criterio: 'multifragmentar (C2 segmentar intacta, C3 fragmentada)' }] },
  ...(tibia ? [] : [{ nome: 'Winquist-Hansen', pergunta: 'Pela cominuição e pelo contato entre os fragmentos principais (cortes em % a conferir).', opcoes: [
    { v: '0', criterio: 'sem cominuição' }, { v: 'I', criterio: 'pequena borboleta' }, { v: 'II', criterio: 'borboleta, contato cortical de 50% ou mais' },
    { v: 'III', criterio: 'borboleta grande, contato abaixo de 50%' }, { v: 'IV', criterio: 'cominuição segmentar, sem contato' }] }]),
]

/** escolhas do passo Marcar: lado lateral (informado, nunca inferido) e o comprimento do outro lado, se houver */
const controlesDiafise = (tibia: boolean) => (o: Opcoes, set: (o: Opcoes) => void, propria: boolean) => <>
  <SegP cheio pergunta="Para que lado a imagem está virada?" opcoes={[{ v: 0, r: '◀ Lateral à esq.' }, { v: 1, r: 'Lateral à dir. ▶' }]} valor={o.lat} aoMudar={(v) => set({ ...o, lat: v })} />
  {propria && <p className="v-nota">Confira o lado pelo marcador da sua radiografia.</p>}
  <SegP cheio pergunta="Em qual fragmento estão os três níveis do istmo?" opcoes={[{ v: 0, r: 'Proximal' }, { v: 1, r: 'Distal' }]} valor={o.istmoDistal ?? 0} aoMudar={(v) => set({ ...o, istmoDistal: v })} />
  <ConfiabilidadeDiafise tibia={tibia} />
  <BotaoOutroLado o={o} set={set} tibia={tibia} />
</>

// Fêmur: caso real (rodada 10). AP do fêmur esquerdo, marcador "L" da imagem; lateral à direita da imagem.
// Recorte nenhum: a imagem inteira reduzida a 1310×1600. Régua de 4 cm do visualizador no canto direito (152 px).
// Pontos postos olhando a imagem ampliada: pontos de partida, a pessoa confere e arrasta.
const FEMUR = { w: 1310, h: 1600 }
const FEMUR_INICIAL: Record<string, Vec> = {
  calA: vec(1297, 702), calB: vec(1297, 854),
  proxA: vec(720, 350), proxB: vec(789, 700), distA: vec(858, 1000), distB: vec(845, 1380),
  tracoA: vec(900, 780), tracoB: vec(805, 1235), entrada: vec(662, 40), alvo: vec(850, 1440),
  ist1a: vec(705, 440), ist1b: vec(772, 440), ist2a: vec(740, 580), ist2b: vec(800, 580), ist3a: vec(755, 680), ist3b: vec(815, 680),
  // corticais de fora a fora nos bloqueios (lateral → medial), lidas na imagem ampliada: abaixo do trocânter menor e na metáfise distal
  lpA: vec(792, 231), lpB: vec(632, 231), ldA: vec(918, 1340), ldB: vec(792, 1340),
}
const FEMUR_IMPL = { bpA: vec(800, 150), bpB: vec(640, 232), bdA: vec(925, 1395), bdB: vec(762, 1395) }
const ETAPAS_DIAF = (tibia: boolean, regua: boolean) => [
  { titulo: 'Calibrar', acao: regua ? 'Pontas da régua de 4 cm.' : 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] },
  ...(tibia ? [{ titulo: 'Platô', acao: 'Bordas lateral e medial do platô tibial.', marcos: ['bordaA', 'bordaB'] }] : []),
  { titulo: 'Fragmento proximal', acao: 'Dois pontos no meio do canal do fragmento proximal.', marcos: ['proxA', 'proxB'] },
  { titulo: 'Fragmento distal', acao: 'Dois pontos no meio do canal do fragmento distal.', marcos: ['distA', 'distB'] },
  { titulo: 'Traço', acao: 'As duas pontas do traço de fratura.', marcos: ['tracoA', 'tracoB'] },
  { titulo: 'Entrada', acao: tibia ? 'Ponto de entrada: logo medial à espinha tibial lateral.' : 'Ponto de entrada: fossa piriforme ou ponta do trocânter.', marcos: ['entrada'] },
  { titulo: 'Alvo distal', acao: tibia ? 'Marque o alvo no centro ou pouco lateral ao centro da epífise distal da tíbia. Confira no perfil.' : 'Na AP, marque o alvo entre o polo superior da patela e a cicatriz fisária distal. Confira no perfil.', marcos: ['alvo'] },
  { titulo: 'Istmo', acao: 'Escolha o fragmento e marque três larguras internas ao redor do trecho mais estreito, sem cruzar o traço.', marcos: ['ist1a', 'ist1b', 'ist2a', 'ist2b', 'ist3a', 'ist3b'] },
  { titulo: 'Bloqueios', acao: 'As corticais de fora a fora onde vão os bloqueios: proximal (2 pontos) e distal (2 pontos).', marcos: ['lpA', 'lpB', 'ldA', 'ldB'] },
  { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
]
const ROT_DIAF: Record<string, string> = {
  proxA: 'canal proximal, ponto 1', proxB: 'canal proximal, ponto 2', distA: 'canal distal, ponto 1', distB: 'canal distal, ponto 2', entrada: 'ponto de entrada', alvo: 'alvo distal da ponta',
  ist1a: 'istmo, nível 1, borda 1', ist1b: 'istmo, nível 1, borda 2', ist2a: 'istmo, nível 2, borda 1', ist2b: 'istmo, nível 2, borda 2', ist3a: 'istmo, nível 3, borda 1', ist3b: 'istmo, nível 3, borda 2',
  bordaA: 'platô, borda 1', bordaB: 'platô, borda 2', lpA: 'bloqueio proximal: cortical de entrada', lpB: 'bloqueio proximal: cortical oposta', ldA: 'bloqueio distal: cortical de entrada', ldB: 'bloqueio distal: cortical oposta', bpA: 'bloqueio proximal, ponta 1', bpB: 'bloqueio proximal, ponta 2', bdA: 'bloqueio distal, ponta 1', bdB: 'bloqueio distal, ponta 2',
}
const LINHAS_DIAF = (tibia: boolean): [string, string, string][] => [['calA', 'calB', COR.calib], ['proxA', 'proxB', COR.marco], ['distA', 'distB', COR.marco], ['tracoA', 'tracoB', COR.traco],
  ['ist1a', 'ist1b', COR.marco], ['ist2a', 'ist2b', COR.marco], ['ist3a', 'ist3b', COR.marco], ['lpA', 'lpB', CINZA_D], ['ldA', 'ldB', CINZA_D], ...(tibia ? [['bordaA', 'bordaB', COR.eixo] as [string, string, string]] : [])]
const CINZA_D = '#b9c3c8'

/**
 * Planejar sozinho da haste (fêmur e tíbia): no lado são quando a imagem tem o outro lado (entrada, alvo, istmo e as
 * corticais dos bloqueios); sem ele, no fragmento distal alinhado ao proximal (reserva). Docs: PLANEJAR-SOZINHO.md.
 */
function planejadorDiafise(tibia: boolean): Planejador {
  return {
    chaves: ['entrada', 'alvo', 'ist2a', 'ist2b', 'lpA', 'lpB', 'ldA', 'ldB'],
    fonteLadoBom: tibia ? FONTES_FRATURAS.ladoBomTibia : FONTES_FRATURAS.ladoBomFemur,
    opcoesSao: (o) => ({ ...o, lat: o.lat === 0 ? 1 : 0 }),
    reduzir: (p, mmPx, o) => {
      const r = reduzirDiafise(p as MarcosDiafise, mmPx, !!o.istmoDistal)
      return { p: r.p, escolha: escolhaReducao(`${fs(r.graus, 0)}° · ${fs(r.translacaoMm, 0)} mm`, 'o fragmento distal gira e translada até o eixo dele cair no eixo do proximal, pelo meio do traço; o comprimento só volta com o outro lado (marcado ou digitado)'),
        resumo: { rot: 'Redução', val: fs(r.graus, 0), un: '°', nota: `eixo distal alinhado · ${fs(r.translacaoMm, 0)} mm de translação` } }
    },
    planejar: (q, mmPx, o, sao) => {
      const ist = o.istmoSao > 0 ? o.istmoSao : sao ? diametroIstmoMm([[q.ist2a, q.ist2b]], q.entrada, q.alvo, mmPx).mm : istmo(q, mmPx, o).mm
      if (!Number.isFinite(ist) || !Number.isFinite(mmPx)) return null
      const r = planejarHaste(q as MarcosDiafise, mmPx, { tibia, istmoMm: ist, contraMm: o.contra, sao })
      return {
        impl: { bpA: r.bp.a, bpB: r.bp.b, bdA: r.bd.a, bdB: r.bd.b },
        opcoes: { comp: r.comp, diam: r.diam, distais: 2 }, escolhas: r.escolhas,
        avisos: r.avisos,
        resumo: [
          { rot: 'Haste', tamanho: 'haste-conjunto' as const, val: `${r.comp} × ${r.diam}`, un: 'mm', destaque: true, nota: `${r.usaContra ? (o.istmoSao > 0 ? 'segunda imagem' : 'outro lado digitado') : sao ? 'lado são' : 'reduzido'}: ${fs(r.baseMm, 0)} mm · istmo ${f1(ist)} mm` },
          { rot: 'Bloqueios', tamanho: 'haste-bloqueio' as const, val: (!tibia && o.via) ? `${r.bp.comprimentoMm} · ${r.bp.comprimentoMm} · ${r.bd.comprimentoMm}` : `${r.bp.comprimentoMm} · ${r.bd.comprimentoMm} · ${r.bd.comprimentoMm}`, un: 'mm', destaque: true, nota: (!tibia && o.via) ? '2 junto à entrada · 1 junto à ponta · Ø 5' : 'proximal · 2 distais · Ø 5' },
        ],
      }
    },
    reducao: (hoje, red, k) => <HojeReduzido a={hoje.distA} b={hoje.alvo} ra={red.distA} rb={red.alvo} k={k} />,
    rotuloSao: (q) => vec(q.entrada.x - 100, q.entrada.y + 130),
  }
}

const CURTO_DIAF = (t: string) => ({ 'Fragmento proximal': 'Proximal', 'Fragmento distal': 'Distal', 'Alvo distal': 'Alvo' } as Record<string, string>)[t] ?? t

// Tíbia: sem radiografia real boa (as abertas achadas não mostram o platô): abre vazio, pedindo a AP da perna inteira.
// Pontos de partida em proporção de uma AP vertical (1000×1600), levados à imagem da pessoa ao abrir.
const TIBIA_INICIAL: Record<string, Vec> = {
  calA: vec(60, 1500), calB: vec(160, 1500), bordaA: vec(380, 140), bordaB: vec(640, 140),
  proxA: vec(510, 300), proxB: vec(505, 650), distA: vec(500, 950), distB: vec(495, 1350), tracoA: vec(450, 800), tracoB: vec(560, 860),
  entrada: vec(525, 130), alvo: vec(495, 1440), ist1a: vec(470, 700), ist1b: vec(535, 700), ist2a: vec(468, 820), ist2b: vec(532, 820), ist3a: vec(466, 940), ist3b: vec(530, 940),
  lpA: vec(395, 262), lpB: vec(625, 262), ldA: vec(440, 1380), ldB: vec(562, 1380),
}
const TIBIA_IMPL = { bpA: vec(420, 260), bpB: vec(600, 260), bdA: vec(410, 1380), bdB: vec(590, 1380) }

/* ---------------- úmero proximal ---------------- */

const RU = REFERENCIAS_UMERO_PROXIMAL
const ajU = (id: string) => aj('umero-proximal', id)
const eixoU = (p: Record<string, Vec>): Eixo => ({ prox: p.diafA, dist: p.diafB })
const circuloU = (p: Record<string, Vec>, mmPx: number) => cabecaPorCirculo([p.cab1, p.cab2, p.cab3], mmPx)

function medidasUmero(p: Record<string, Vec>, mmPx: number): Medida[] {
  const c = circuloU(p, mmPx)
  const acd = acdU(p)
  const ng = angulacaoNeer(acd, RU.anguloCabecaDiafiseGraus.valor)
  const act = alturaCabecaTuberculo(eixoU(p), p.topoCab, p.topoTub, mmPx)
  return [
    { rot: 'Cabeça-diáfise', val: g(acd), un: '°', destaque: true, ajuda: ajU('2.1-acd'), nota: Number.isFinite(acd) ? `${RU.anguloCabecaDiafiseGraus.faixa.join(' a ')}° · Rockwood, seção de anatomia · conferir` : 'Confira o eixo, os extremos do colo e os três pontos no mesmo arco articular.' },
    { rot: 'Angulação (Neer)', val: g(ng.graus), un: '°', ajuda: ajU('2.2-angulacao-neer'), atencao: ng.graus >= RU.neerAngulacaoGraus.valor,
      nota: Number.isFinite(ng.graus) ? `${ng.sentido} contra ${RU.anguloCabecaDiafiseGraus.valor}° · Neer ≥ ${RU.neerAngulacaoGraus.valor}° · conferir` : 'Sem ângulo válido.' },
    { rot: 'Cabeça-tubérculo', val: sinal(act.mm), un: 'mm', ajuda: ajU('2.3-altura-cabeca-tuberculo'), nota: `+ = tubérculo abaixo do topo · referência ${RU.alturaCabecaTuberculoMm.valor} mm · conferir` },
    { rot: 'Raio da cabeça', val: c ? g(c.raioMm) : '—', un: 'mm', ajuda: ajU('2.11-raio-cabeca'), nota: c ? `referência ${RU.raioCabecaMm.valor} mm · conferir` : 'os 3 pontos não fecham um círculo' },
  ]
}

function extrasUmero(p: Record<string, Vec>, mmPx: number, k: number, passo: string, etapa: string) {
  const c = circuloU(p, mmPx)
  const u = unit(sub(p.diafB, p.diafA))
  const n = normalArticular(p.coloSup, p.coloInf, [p.cab1, p.cab2, p.cab3])
  const centroColo = medio(p.coloSup, p.coloInf)
  return <>
    {n && (passo === 'conferir' || (passo === 'marcar' && etapa === 'Colo anatômico')) &&
      <Traco a={centroColo} b={soma(centroColo, esc(n, dist(p.coloSup, p.coloInf) / 2))} k={k} cor={COR.eixo} larg={1.5} tracejado />}
    {c && (passo !== 'marcar' || etapa === 'Cabeça' || etapa === 'Colo anatômico') && <Molde d={caminhoCirculo(c.circulo.centro, c.circulo.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado />}
    {/* eixo da diáfise prolongado até a cabeça */}
    {(passo !== 'marcar' || etapa === 'Diáfise') && <Traco a={soma(p.diafA, esc(u, -dist(p.diafA, p.topoCab)))} b={p.diafB} k={k} cor={COR.eixo} larg={1} tracejado />}
  </>
}

/** furos da placa: ponto na face óssea a `mm` do topo, ao longo da placa */
function geoPlacaU(p: Record<string, Vec>, mmPx: number, c: Circulo | null) {
  const P = DIM_R10.placaUmero, d = unit(sub(p.placaB, p.placaA))
  const fim = soma(p.placaA, esc(d, P.comprMm / mmPx))
  const placa = placaRetaPerfil(p.placaA, fim, c ? c.centro : p.cortMed, P.espMm, mmPx)
  const em = (mm: number) => soma(p.placaA, esc(d, mm / mmPx))
  return { d, fim, placa, em, dentro: esc(placa.fora, -1) }
}
/** saída do raio pelo círculo (o lado de lá), para medir até o subcondral ao longo do parafuso */
function saidaCirculo(o: Vec, d: Vec, c: Circulo): Vec | null {
  const w = sub(o, c.centro), b = ponto(w, d), q = ponto(w, w) - c.raio * c.raio, disc = b * b - q
  if (!(disc >= 0)) return null
  return soma(o, esc(d, -b + Math.sqrt(disc)))
}
/**
 * parafusos da cabeça: dos furos proximais, em leque para o centro da cabeça; comprimento único (`comprMm`) ou, sem ele,
 * cada um até o subcondral − 4 mm (Rockwood, a conferir), de 2 em 2 mm
 */
function parafusosCabeca(p: Record<string, Vec>, mmPx: number, c: Circulo | null, comprMm: number | null) {
  const G = geoPlacaU(p, mmPx, c)
  if (!c) return []
  const u = unit(sub(p.diafB, p.diafA)), n = DIM_R10.placaUmero.cabecaMm.length
  return DIM_R10.placaUmero.cabecaMm.map((mm, i) => {
    const a = G.placa.externo(G.em(mm))
    const alvo = soma(c.centro, esc(u, (i - (n - 1) / 2) * 0.45 * c.raio))
    const d = unit(sub(alvo, a)), s = ateSubcondral(a, d, c.centro, c.raio, mmPx, RU.descontoParafusoMm.valor)
    const L = comprMm ?? s.comprimentoMm
    return { a, b: soma(a, esc(d, (Number.isFinite(L) ? L : 0) / mmPx)), d, comprimentoMm: L, medidaMm: s.medidaMm }
  })
}
const comprCab = (o: Opcoes) => (o.cabAuto === 0 ? o.cab : null)
/** parafusos da diáfise: bicorticais, perpendiculares à placa, até a reta da cortical medial (paralela ao eixo) + 2 mm */
function parafusosDiafiseU(p: Record<string, Vec>, mmPx: number, c: Circulo | null) {
  const G = geoPlacaU(p, mmPx, c), u = unit(sub(p.diafB, p.diafA))
  return DIM_R10.placaUmero.diafiseMm.map((mm) => {
    const f = G.em(mm), a = G.placa.externo(f)
    const t = ponto(sub(p.cortMed, f), G.dentro) - ponto(sub(p.cortMed, f), u) * ponto(u, G.dentro)
    const larguraMm = t * mmPx, comprimentoMm = parafusoBicortical(larguraMm)
    return { a, b: soma(f, esc(G.dentro, (Number.isFinite(comprimentoMm) ? comprimentoMm : 0) / mmPx)), larguraMm, comprimentoMm }
  })
}

const dadosPhilos = (placa: PlacaPhilos): Medida => ({
  rot: 'DePuy Synthes · ' + placa.linha, faixa: placa.linha.includes('Long') ? 'philos-long' : 'philos', tamanho: 'catalogo-comprimento' as const, val: String(placa.comprimento), un: 'mm', destaque: true,
  nota: placa.codigo + ' · ' + placa.furos + ' furos · ' + FONTE_PHILOS,
})

function implanteUmero(inicial: Record<string, Vec>, foco: { x: number; y: number; w: number; h: number }): Implante {
  return {
    inicial, marcos: ['placaA', 'placaB', 'calcP'], opcoes: { cab: 44, cabAuto: 1, philos: PHILOS[0].id, larguraSao1: 0, larguraSao2: 0 }, foco,
    ocultos: o => placaPhilos(o.philos) ? ['calcP'] : [],
    frase: o => placaPhilos(o.philos)
      ? 'Posicione o topo na cortical lateral. O segundo ponto orienta o eixo da placa.'
      : 'Genérico (forma aproximada). Arraste o topo da placa e a ponta do parafuso do calcar.',
    controles: (o, set) => <>
      <SeletorPhilos valor={placaPhilos(o.philos)?.id ?? 0} aoMudar={philos => set({ ...o, philos, larguraSao1: 0, larguraSao2: 0 })} />
      <BotaoOutroLadoLarguras o={o} set={set} osso="úmero" niveis={2} />
      {!placaPhilos(o.philos) && <>
      <SegP cheio pergunta="Como ajustar os parafusos da cabeça?" opcoes={[{ v: 1, r: 'Cada um: subcondral − 4' }, { v: 0, r: 'Todos iguais' }]} valor={o.cabAuto === 0 ? 0 : 1} aoMudar={(v) => set({ ...o, cabAuto: v })} />
      {o.cabAuto === 0 && <Passo rot={<RotAjuda item={ajU('2.12-parafuso-subcondral')!}>Comprimento</RotAjuda>} val={`${o.cab} mm`} menos={() => set({ ...o, cab: Math.max(20, o.cab - 2) })} mais={() => set({ ...o, cab: Math.min(70, o.cab + 2) })} />}
      </>}
    </>,
    desenho: (p, mmPx, k, o) => {
      const placa = placaPhilos(o.philos)
      if (placa) return <ExtensaoPhilos placa={placa} a={p.placaA} b={p.placaB} mmPx={mmPx} k={k} />
      const c = circuloU(p, mmPx)?.circulo ?? null, G = geoPlacaU(p, mmPx, c), P = DIM_R10.placaUmero
      const calcE = G.placa.externo(G.em(P.calcarMm))
      const diaf = parafusosDiafiseU(p, mmPx, c), cab = parafusosCabeca(p, mmPx, c, comprCab(o))
      const fora = G.placa.fora, rot = (q: Vec, dy = 0) => vec(q.x + fora.x * 14 * k, q.y + fora.y * 14 * k + dy * k)
      const usados = [...P.cabecaMm, P.calcarMm, ...P.diafiseMm]
      const vazios = Array.from({ length: Math.floor((P.comprMm - 8) / 12) }, (_, i) => 8 + i * 12 + 36).filter((mm) => mm < P.comprMm - 4 && usados.every((x) => Math.abs(x - mm) > 6))
      return <>
        <PlacaMolde contorno={G.placa.contorno} k={k} />
        {vazios.map((mm) => <FuroPerfil key={mm} externo={G.placa.externo(G.em(mm))} interno={G.em(mm)} diamMm={P.furoMm} mmPx={mmPx} k={k} />)}
        {cab.map((s, i) => <Parafuso key={i} a={s.a} b={s.b} diamMm={P.parafusoMm} mmPx={mmPx} k={k} tipo="bloqueado" />)}
        <Parafuso a={calcE} b={p.calcP} diamMm={P.parafusoMm} mmPx={mmPx} k={k} tipo="bloqueado" cor={MOLDE.ambar} />
        {diaf.map((s, i) => Number.isFinite(s.comprimentoMm) && <Parafuso key={i} a={s.a} b={s.b} diamMm={P.parafusoMm} mmPx={mmPx} k={k} tipo="bloqueado" />)}
        {/* os tamanhos no desenho: do lado de fora da placa, na altura de cada furo */}
        {cab.map((s, i) => <Etiqueta referencia="sem" key={`rc${i}`} p={rot(s.a, (i - 1) * 13)} k={k} cor={MOLDE.ciano}>{fmt0(s.comprimentoMm)} mm</Etiqueta>)}
        <Etiqueta referencia="sem" p={rot(calcE, 4)} k={k} cor={MOLDE.ambar}>calcar {comprimentoComercial(dist(calcE, p.calcP) * mmPx, 'usual', 'baixo')} mm</Etiqueta>
        {diaf.map((s, i) => <Etiqueta referencia="sem" key={`rd${i}`} p={rot(s.a, 4)} k={k} cor={MOLDE.ciano}>{fmt0(s.comprimentoMm)} mm</Etiqueta>)}
        <Etiqueta referencia="sem" p={rot(G.fim, 14)} k={k} cor={MOLDE.ciano}>Genérico (forma aproximada) · {P.comprMm} mm</Etiqueta>
      </>
    },
    medidas: (p, mmPx, o) => {
      const placa = placaPhilos(o.philos)
      if (placa) {
        const h = distanciaPlacaTuberculo(eixoU(p), p.topoTub, p.placaA, mmPx)
        return [dadosPhilos(placa), ...cartaoLarguras(o, 2), { rot: 'Placa × tubérculo maior', val: sinal(h.mm), un: 'mm',
          ref: `pelo menos ${RU.placaAbaixoTuberculoMm.valor} mm abaixo do topo do tubérculo maior`, fonte: 'Rockwood e Green 10ª ed., p. 1369 (PDF)', nota: 'Positivo abaixo do topo · conferir' }]
      }
      const cc = circuloU(p, mmPx), c = cc?.circulo ?? null, G = geoPlacaU(p, mmPx, c), P = DIM_R10.placaUmero
      const pt = distanciaPlacaTuberculo(eixoU(p), p.topoTub, p.placaA, mmPx)
      const calcE = G.placa.externo(G.em(P.calcarMm))
      const cal = c ? parafusoCalcar(c, eixoU(p), calcE, p.calcP, mmPx) : null
      const cab = parafusosCabeca(p, mmPx, c, comprCab(o)), diaf = parafusosDiafiseU(p, mmPx, c)
      const dPontas = c ? cab.map((s) => distanciaPontaSubcondral(c, s.b, mmPx).mm) : []
      const sai = c && cab[0] ? saidaCirculo(cab[0].a, cab[0].d, c) : null
      const ateSub = sai ? dist(cab[0].a, sai) * mmPx : NaN
      return [
        ...cartaoLarguras(o, 2),
        { rot: 'Placa × tubérculo maior', val: sinal(pt.mm), un: 'mm', destaque: true,
          ref: `${RU.placaAbaixoTuberculoMm.faixa.join(' a ')} mm abaixo do topo do tubérculo maior`, fonte: RU.placaAbaixoTuberculoMm.fonte, nota: 'Positivo abaixo do topo · conferir', atencao: pt.mm < RU.placaAbaixoTuberculoMm.valor },
        { rot: 'Comprimento da placa', tamanho: 'placa-molde' as const, val: String(P.comprMm), un: 'mm', nota: 'placa bloqueada do molde (o mesmo do desenho)', mais: 'tamanho do molde, sem fonte' },
        { rot: 'Calcar: ponta ao subcondral', val: cal ? g(cal.distanciaSubcondralMm) : '—', un: 'mm', ajuda: ajU('2.12-parafuso-subcondral'),
          nota: cal ? `${cal.inferomedial ? 'no quadrante inferomedial' : 'fora do quadrante inferomedial'} · Gardner: menos de ${RU.calcarSubcondralMm.valor} mm · conferir · na projeção` : 'marque a cabeça' },
        { rot: 'Cabeça: ponta mais perto', val: dPontas.length ? g(Math.min(...dPontas)) : '—', un: 'mm', ajuda: ajU('2.12-parafuso-subcondral'),
          atencao: dPontas.some((v) => v < 0), nota: `do subcondral, na projeção (negativo = além) · ${dPontas.map((v) => fs(v, 0)).join(' · ')}` },
        { rot: 'Até o subcondral', val: g(ateSub), un: 'mm', nota: `parafuso de cima, da placa ao subcondral · a fonte descreve descontar ${RU.descontoParafusoMm.valor} mm: ${g(comprimentoDescritoPelaFonte(ateSub, false))} mm · conferir` },
        { rot: 'Parafusos · genérico (forma aproximada)', tamanho: 'umero-parafusos' as const, val: [...cab.map((s) => fmt0(s.comprimentoMm)), String(comprimentoComercial(dist(calcE, p.calcP) * mmPx, 'usual', 'baixo')), ...diaf.map((s) => fmt0(s.comprimentoMm))].join(' · '), un: 'mm', destaque: true,
          nota: 'cabeça (3) · calcar · diáfise (3, de cortical a cortical + 2)' },
      ]
    },
    aviso: (p, mmPx, o) => {
      const placa = placaPhilos(o.philos)
      if (placa) {
        const fim = fimPhilos(p.placaA, p.placaB, mmPx, placa)
        if (!fim) return 'Confira a escala e separe os pontos do eixo da placa.'
        return null
      }
      const c = circuloU(p, mmPx)?.circulo
      if (!c) return 'Os três pontos da cabeça não fecham um círculo.'
      return parafusosCabeca(p, mmPx, c, comprCab(o)).some((s) => distanciaPontaSubcondral(c, s.b, mmPx).px < 0) ? 'Algum parafuso da cabeça passa do subcondral na projeção: encurte.' : null
    },
  }
}

/**
 * Planejar sozinho do úmero proximal (placa bloqueada): no lado são, ou na cabeça reduzida (reserva). A placa na face
 * lateral (do tubérculo à diáfise, molde plano), com o topo entre 5 e 8 mm abaixo do topo do tubérculo maior; cada
 * parafuso da cabeça e o do calcar até o subcondral − 4 mm; três bicorticais na diáfise (Rockwood, a conferir).
 */
const ABAIXO_TUB_MM = (RU.placaAbaixoTuberculoMm.faixa[0] + RU.placaAbaixoTuberculoMm.faixa[1]) / 2
const acdU = (q: Record<string, Vec>) => acdPeloArco(eixoU(q), q.coloSup, q.coloInf, [q.cab1, q.cab2, q.cab3])
const PLANEJADOR_UMERO: Planejador = {
  chaves: ['diafA', 'diafB', 'cab1', 'cab2', 'cab3', 'topoCab', 'coloSup', 'coloInf', 'topoTub', 'cortMed', 'cortLat', 'tubLat'],
  reduzir: (p) => {
    const r = reduzirUmero(p, RU.anguloCabecaDiafiseGraus.valor, acdU)
    return { p: r.p, escolha: escolhaReducao(`${fs(r.hoje, 0)}° → ${RU.anguloCabecaDiafiseGraus.valor}°`, `a cabeça, com o tubérculo, gira em torno da ponta inferior do colo anatômico até o ângulo cabeça-diáfise de referência (${RU.anguloCabecaDiafiseGraus.valor}°, ${RU.anguloCabecaDiafiseGraus.fonte.split(';')[0]}, a conferir)`),
      resumo: { rot: 'Redução', val: fs(Math.abs(r.graus), 0), un: '°', nota: `cabeça-diáfise ${fs(r.hoje, 0)}° → ${RU.anguloCabecaDiafiseGraus.valor}°` } }
  },
  planejar: (q, mmPx, o): ReturnType<Planejador['planejar']> => {
    const c = circuloU(q, mmPx)?.circulo
    if (!c || !q.cortLat || !q.tubLat || !(mmPx > 0) || !Number.isFinite(acdU(q))) return null
    const d = unit(sub(q.cortLat, q.tubLat)), P = DIM_R10.placaUmero
    const topo = soma(q.tubLat, esc(d, ponto(sub(q.topoTub, q.tubLat), d)))
    const placaA = soma(topo, esc(d, ABAIXO_TUB_MM / mmPx)), placaB = soma(placaA, esc(d, 40 / mmPx))
    const placa = placaPhilos(o.philos)
    if (placa) {
      if (!fimPhilos(placaA, placaB, mmPx, placa)) return null
      return {
        impl: { placaA, placaB }, opcoes: { philos: placa.id },
        escolhas: [
          { rot: 'Modelo selecionado', valor: placa.linha + ' · ' + placa.tamanho + ' · ' + placa.codigo, fonte: FONTE_PHILOS,
            regra: 'Comprimento de catálogo. O modelo e o tamanho são escolhidos no seletor.' },
          { rot: 'Topo da placa', valor: fs(ABAIXO_TUB_MM, 1) + ' mm abaixo do tubérculo', fonte: FONTES_FRATURAS.umeroPlaca,
            regra: 'Posição inicial no meio da faixa. Regra do modelo, sem fonte. Conferir.' },
        ], resumo: [dadosPhilos(placa)],
      }
    }
    const pi = { ...q, placaA, placaB }, G = geoPlacaU(pi, mmPx, c)
    const calcE = G.placa.externo(G.em(P.calcarMm))
    const dc = unit(sub(soma(c.centro, esc(unit(sub(q.coloInf, c.centro)), 0.9 * c.raio)), calcE))
    const sc = ateSubcondral(calcE, dc, c.centro, c.raio, mmPx, RU.descontoParafusoMm.valor)
    if (!Number.isFinite(sc.comprimentoMm)) return null
    const calcP = soma(calcE, esc(dc, sc.comprimentoMm / mmPx))
    const cab = parafusosCabeca(pi, mmPx, c, null), diaf = parafusosDiafiseU(pi, mmPx, c)
    const escolhas: Escolha[] = [
      { rot: 'Genérico (forma aproximada)', valor: `topo ${fs(ABAIXO_TUB_MM, 1)} mm abaixo do tubérculo`, fonte: FONTES_FRATURAS.umeroPlaca, regra: `o meio da faixa de ${RU.placaAbaixoTuberculoMm.faixa.join(' a ')} mm abaixo do topo do tubérculo maior; na face lateral, do tubérculo à diáfise (a reta: ${SEM_FONTE})` },
      { rot: 'Cabeça', valor: cab.map((x) => fmt0(x.comprimentoMm)).join(' · ') + ' mm', fonte: FONTES_FRATURAS.umeroPlaca, regra: `cada um até o subcondral (${cab.map((x) => fmt1(x.medidaMm)).join(' · ')} mm) − ${RU.descontoParafusoMm.valor} mm, de 2 em 2 mm (o passo: ${SEM_FONTE})` },
      { rot: 'Calcar', valor: `${fmt0(sc.comprimentoMm)} mm`, fonte: FONTES_FRATURAS.umeroPlaca, regra: `para a parte inferomedial da cabeça, apoiando o calcar; até o subcondral (${fmt1(sc.medidaMm)} mm) − ${RU.descontoParafusoMm.valor} mm` },
      { rot: 'Diáfise', valor: diaf.map((x) => fmt0(x.comprimentoMm)).join(' · ') + ' mm', fonte: FONTES_FRATURAS.umeroPlaca, regra: `três bloqueados bicorticais (a fonte pede pelo menos dois): de cortical a cortical (${diaf.map((x) => fmt1(x.larguraMm)).join(' · ')} mm) + 2 mm (o +2: ${SEM_FONTE})` },
    ]
    return {
      impl: { placaA, placaB, calcP }, opcoes: { cabAuto: 1 }, escolhas,
      resumo: [
        { rot: 'Cabeça', tamanho: 'umero-cabeca' as const, val: cab.map((x) => fmt0(x.comprimentoMm)).join(' · '), un: 'mm', destaque: true, nota: 'subcondral − 4' },
        { rot: 'Calcar', val: fmt0(sc.comprimentoMm), un: 'mm', destaque: true, nota: 'inferomedial' },
        { rot: 'Diáfise', tamanho: 'umero-diafise' as const, val: diaf.map((x) => fmt0(x.comprimentoMm)).join(' · '), un: 'mm', nota: 'bicorticais + 2' },
      ],
    }
  },
  reducao: (hoje, red, k) => {
    const c = cabecaPorCirculo([red.cab1, red.cab2, red.cab3], 1)
    return <>
      {c && <Molde d={caminhoCirculo(c.circulo.centro, c.circulo.raio)} k={k} cor={MOLDE.ambar} larg={1.2} veu={0} tracejado />}
      <HojeReduzido a={hoje.coloSup} b={hoje.coloInf} ra={red.coloSup} rb={red.coloInf} k={k} />
    </>
  },
  rotuloSao: (q) => vec(q.cortMed.x - 60, q.cortMed.y + 140),
}

// Úmero proximal: caso real (rodada 10), AP da fratura subcapital (colo cirúrgico), sem marcador de lado nem régua.
// Imagem inteira, 1024×1285 (só convertida para JPEG sem metadados). Pontos postos olhando a imagem ampliada.
const UM = { w: 1024, h: 1285 }
const UM_INICIAL: Record<string, Vec> = {
  // sem esfera nem régua: 169 px = 25 mm só como escala de exemplo (≈0,15 mm/px, raio da cabeça de exemplo)
  calA: vec(60, 1240), calB: vec(229, 1240),
  diafA: vec(709, 970), diafB: vec(773, 1200), cab1: vec(430, 470), cab2: vec(500, 345), cab3: vec(660, 325), topoCab: vec(598, 315),
  coloSup: vec(745, 392), coloInf: vec(460, 585), topoTub: vec(758, 405), cortMed: vec(632, 900),
  // face lateral (planejar sozinho: onde a placa assenta), lidas na imagem ampliada
  tubLat: vec(788, 470), cortLat: vec(765, 900),
}
const UM_IMPL = { placaA: vec(793, 455), placaB: vec(781, 960), calcP: vec(505, 575) }

// Pós-operatório real (outro paciente, mesmo autor): placa bloqueada proximal; incidência oblíqua (placa de frente).
// Reduzida de 1317×1783 para 1182×1600, sem recorte. Medidas sobre o implante real, em diâmetros do parafuso até
// a pessoa digitar o diâmetro.
const UP = { w: 1182, h: 1600 }
const UP_INICIAL: Record<string, Vec> = {
  calA: vec(594, 215), calB: vec(606, 243), cab1: vec(425, 208), cab2: vec(321, 350), cab3: vec(354, 492),
  diafA: vec(738, 1182), diafB: vec(851, 1537), p1: vec(517, 192), p2: vec(429, 250), p3: vec(358, 350), p4: vec(450, 421), p5: vec(471, 471), e5: vec(650, 542),
}
function medidasUmeroPos(p: Record<string, Vec>, mmPx: number, medido: boolean): Medida[] {
  // sem o diâmetro digitado, mmPx já vale 1 / largura do parafuso (Fratura.tsx): as distâncias saem em diâmetros
  const esc1 = mmPx
  const c = cabecaPorCirculo([p.cab1, p.cab2, p.cab3], esc1)
  const un = medido ? 'mm' : 'diâm.', num = (v: number) => (medido ? g(v) : fs(v, 2))
  if (!c) return [{ rot: 'Cabeça', val: '—', nota: 'os 3 pontos não fecham um círculo' }]
  const pontas = ['p1', 'p2', 'p3', 'p4', 'p5'].map((k) => distanciaPontaSubcondral(c.circulo, p[k], esc1).mm)
  const cal = parafusoCalcar(c.circulo, eixoU(p), p.e5, p.p5, esc1)
  return [
    { rot: 'Ponta mais perto do subcondral', val: num(Math.min(...pontas)), un, destaque: true, ajuda: ajU('2.12-parafuso-subcondral'),
      nota: `na projeção, de cima para baixo: ${pontas.map((v) => num(v)).join(' · ')}`, atencao: pontas.some((v) => v < 0) },
    { rot: 'Parafuso de baixo (calcar)', val: num(cal.distanciaSubcondralMm), un, nota: `${cal.inferomedial ? 'no quadrante inferomedial' : 'fora do quadrante inferomedial'} · na projeção` },
    { rot: 'Raio da cabeça', val: num(c.raioMm), un, ajuda: ajU('2.11-raio-cabeca'), nota: medido ? `referência ${RU.raioCabecaMm.valor} mm · conferir` : 'em diâmetros do parafuso' },
  ]
}

const CLASS_NEER = [{ nome: 'Neer', ajuda: ajU('2.13-partes-neer'), pergunta: 'Conte segmentos desviados, não traços. Confira translação ≥ 1 cm ou angulação ≥ 45° por segmento (Rockwood, fig. 36-12). A concordância é limitada.', opcoes: [
  { v: '1 parte', criterio: 'nenhum segmento desviado' }, { v: '2 partes', criterio: 'um segmento desviado (colo cirúrgico, colo anatômico ou um tubérculo)' },
  { v: '3 partes', criterio: 'colo cirúrgico e um tubérculo desviados' }, { v: '4 partes', criterio: 'cabeça, os dois tubérculos e a diáfise separados' },
  { v: 'Luxação', criterio: 'a cabeça saiu da glenoide (perfil em Y ou axilar)' }] }]

export const CFG_R10: Record<string, Config> = {
  diafise: {
    rota: 'diafise', largura: FEMUR.w, altura: FEMUR.h, inicial: FEMUR_INICIAL, credito: 'RX: Nevit Dilmen, Wikimedia Commons, CC BY-SA 3.0',
    creditoLongo: 'Radiografia: Nevit Dilmen, "Medical X-Ray imaging IYN05 nevit.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; reduzida e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/femur-diafise-esquerdo-ap.jpg'), x: 0, w: FEMUR.w, h: FEMUR.h }],
    regua: { frase: 'Leve os pontos azuis às pontas da régua do canto direito e digite a medida escrita nela.', rot: 'Régua da imagem', nota: 'A régua é a do visualizador (4 cm no plano do detector): não corrige a ampliação do osso. Até você digitar, os milímetros são de exemplo.', mm: 40 },
    etapas: ETAPAS_DIAF(false, true), rotulos: { ...ROT_DIAF, calA: 'régua, ponta 1', calB: 'régua, ponta 2' }, linhas: LINHAS_DIAF(false),
    adaptarVia: viaRetrograda,
    medidas: medidasDiafise(false), extras: extrasDiafise(false), opcoes: { lat: 1, contra: 0, istmoDistal: 0 }, controlesMarcar: controlesDiafise(false),
    implante: comPlanejar(implanteDiafise(false, { x: 520, y: 0, w: 560, h: 1600 }, FEMUR_IMPL), planejadorDiafise(false), { x: 0, y: 0, w: FEMUR.w, h: FEMUR.h }),
    outroLado: { chaves: planejadorDiafise(false).chaves, acao: 'No outro fêmur: entrada, alvo distal, o canal no istmo (2 pontos) e as corticais dos bloqueios (proximal e distal). O molde é feito nele.' },
    // um rótulo só (dois se sobrepunham no celular com a imagem inteira à vista)
    orientacao: [{ p: vec(536, 1584), texto: 'AP · fêmur esquerdo · lateral ▶' }],
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.titulo === 'Entrada' ? { x: 500, y: 0, w: 420, h: 420 } : e.titulo === 'Istmo' ? { x: 560, y: 360, w: 360, h: 400 }
      : e.titulo === 'Alvo distal' ? { x: 620, y: 1150, w: 460, h: 450 } : e.titulo === 'Traço' ? { x: 600, y: 700, w: 420, h: 620 } : { x: 520, y: 0, w: 560, h: 1600 }),
    curto: CURTO_DIAF, classificacoes: CLASS_DIAFISE(false), versao: 'r10b',
  },
  'diafise:tibia': {
    rota: 'diafise', largura: 1000, altura: 1600, inicial: TIBIA_INICIAL, credito: '', imagens: [],
    semImagem: { titulo: 'Abra a AP da perna inteira', texto: 'O app ainda não tem uma radiografia aberta da tíbia com o platô e o tornozelo. Abra a sua: do joelho ao tornozelo, de preferência com régua.', frase: 'Abra uma AP da perna inteira, do joelho ao tornozelo.' },
    etapas: ETAPAS_DIAF(true, false), rotulos: ROT_DIAF, linhas: LINHAS_DIAF(true),
    medidas: medidasDiafise(true), extras: extrasDiafise(true), opcoes: { lat: 1, contra: 0, istmoDistal: 0 }, controlesMarcar: controlesDiafise(true),
    implante: comPlanejar(implanteDiafise(true, { x: 300, y: 0, w: 400, h: 1600 }, TIBIA_IMPL), planejadorDiafise(true), { x: 0, y: 0, w: 1000, h: 1600 }),
    outroLado: { chaves: planejadorDiafise(true).chaves, acao: 'Na outra tíbia: entrada, alvo distal, o canal no istmo (2 pontos) e as corticais dos bloqueios (proximal e distal). O molde é feito nele.' },
    semMarcador: 'Sem régua: leve os pontos azuis a algo de tamanho conhecido e digite a medida.',
    foco: (e) => (e.titulo === 'Platô' || e.titulo === 'Entrada' ? { x: 250, y: 0, w: 500, h: 450 } : undefined),
    curto: CURTO_DIAF, classificacoes: CLASS_DIAFISE(true),
  },
  'umero-proximal': {
    rota: 'umero-proximal', largura: UM.w, altura: UM.h, inicial: UM_INICIAL, credito: 'RX: THWZ, Wikimedia Commons, CC BY-SA 3.0',
    creditoLongo: 'Radiografia: THWZ (Thomas Zimmermann), "Subcap1.png", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0; convertida para JPEG e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/umero-proximal-subcapital-ap.jpg'), x: 0, w: UM.w, h: UM.h }],
    etapas: [
      { titulo: 'Calibrar', acao: 'Algo de tamanho conhecido.', marcos: ['calA', 'calB'] },
      { titulo: 'Diáfise', acao: 'Na AP verdadeira, marque dois centros bem separados da diáfise íntegra, abaixo do traço.', marcos: ['diafA', 'diafB'] },
      { titulo: 'Cabeça', acao: 'Distribua três pontos pelo arco articular preservado, sem incluir o tubérculo. Marque o topo da cabeça.', marcos: ['cab1', 'cab2', 'cab3', 'topoCab'] },
      { titulo: 'Colo anatômico', acao: 'Una os extremos da superfície articular, do tubérculo ao calcar. A perpendicular deve apontar para a cabeça.', marcos: ['coloSup', 'coloInf'] },
      { titulo: 'Tubérculo maior', acao: 'Marque o topo do tubérculo maior na direção do eixo da diáfise.', marcos: ['topoTub'] },
      { titulo: 'Cortical medial', acao: 'Um ponto na cortical medial da diáfise: até onde vão os parafusos da placa.', marcos: ['cortMed'] },
      { titulo: 'Face lateral', acao: 'A face lateral do tubérculo maior e a cortical lateral da diáfise: onde a placa assenta.', marcos: ['tubLat', 'cortLat'] },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    outroLado: { chaves: PLANEJADOR_UMERO.chaves, acao: 'No outro ombro: diáfise, cabeça (3 pontos e o topo), colo anatômico, tubérculo maior e as corticais. O molde é feito nele.' },
    rotulos: { diafA: 'diáfise, ponto proximal', diafB: 'diáfise, ponto distal', cab1: 'contorno da cabeça 1', cab2: 'contorno da cabeça 2', cab3: 'contorno da cabeça 3', topoCab: 'topo da cabeça',
      coloSup: 'colo anatômico, em cima', coloInf: 'colo anatômico, embaixo', topoTub: 'topo do tubérculo maior', cortMed: 'cortical medial da diáfise', tubLat: 'face lateral do tubérculo maior', cortLat: 'cortical lateral da diáfise', placaA: 'topo da placa', placaB: 'placa, direção', calcP: 'parafuso do calcar, ponta' },
    linhas: [['calA', 'calB', COR.calib], ['diafA', 'diafB', COR.marco], ['coloSup', 'coloInf', COR.eixo]],
    controlesMarcar: () => <LiteraturaUmero />,
    medidas: (p, mmPx) => medidasUmero(p, mmPx), extras: extrasUmero, implante: comPlanejar(implanteUmero(UM_IMPL, { x: 330, y: 220, w: 600, h: 900 }), PLANEJADOR_UMERO, { x: 0, y: 0, w: UM.w, h: UM.h }),
    semMarcador: 'Esta radiografia não tem esfera nem régua: a escala é de exemplo (≈0,15 mm/px, supondo o raio da cabeça com cerca de 25 mm). Os ângulos dependem da rotação. Os milímetros são aproximados.',
    foco: (e) => (e.marcos.some((k) => k === 'calA') ? undefined : e.titulo === 'Diáfise' || e.titulo === 'Cortical medial' || e.titulo === 'Face lateral' ? { x: 380, y: 300, w: 620, h: 985 } : { x: 330, y: 220, w: 560, h: 520 }),
    curto: (t) => t.replace('Colo anatômico', 'Colo').replace('Tubérculo maior', 'Tubérculo').replace('Cortical medial', 'Medial'),
    comparar: { href: '#/umero-proximal?caso=placa-pos', rot: 'Ver um pós de outro caso (placa bloqueada)' },
    classificacoes: CLASS_NEER, versao: 'philos-v1',
  },
  'umero-proximal:placa-pos': {
    rota: 'umero-proximal', largura: UP.w, altura: UP.h, inicial: UP_INICIAL, credito: 'RX: THWZ, Wikimedia Commons, CC BY-SA 3.0 DE',
    creditoLongo: 'Radiografia: Thomas Zimmermann (THWZ), "Humerus proximal winkstab 01a.jpg", Wikimedia Commons (commons.wikimedia.org), CC BY-SA 3.0 DE; reduzida e com desenho por cima, sob a mesma licença',
    imagens: [{ url: ativo('casos/umero-proximal-placa-pos.jpg'), x: 0, w: UP.w, h: UP.h }],
    escalaParafuso: { frase: 'Leve os pontos azuis às bordas do parafuso de cima e digite o diâmetro dele.', nota: 'Sem o diâmetro, as distâncias saem em diâmetros do parafuso. Incidência oblíqua: a placa aparece de frente.' },
    etapas: [
      { titulo: 'Calibrar', acao: 'Bordas do parafuso de cima.', marcos: ['calA', 'calB'] },
      { titulo: 'Cabeça', acao: 'Três pontos no contorno da cabeça, longe dos parafusos.', marcos: ['cab1', 'cab2', 'cab3'] },
      { titulo: 'Diáfise', acao: 'Dois pontos no meio da diáfise.', marcos: ['diafA', 'diafB'] },
      { titulo: 'Pontas', acao: 'Marque as cinco pontas na cabeça, de cima para baixo. Uma vista não exclui perfuração.', marcos: ['p1', 'p2', 'p3', 'p4', 'p5'] },
      { titulo: 'Calcar', acao: 'Onde o parafuso de baixo sai da placa.', marcos: ['e5'] },
      { titulo: 'Conferir', acao: 'Confira e exporte.', marcos: [] },
    ],
    rotulos: { calA: 'parafuso de cima, borda 1', calB: 'parafuso de cima, borda 2', cab1: 'contorno da cabeça 1', cab2: 'contorno da cabeça 2', cab3: 'contorno da cabeça 3', diafA: 'diáfise, ponto proximal', diafB: 'diáfise, ponto distal',
      p1: 'ponta do parafuso 1', p2: 'ponta do parafuso 2', p3: 'ponta do parafuso 3', p4: 'ponta do parafuso 4', p5: 'ponta do parafuso 5 (calcar)', e5: 'parafuso 5, saída da placa' },
    linhas: [['calA', 'calB', COR.calib], ['diafA', 'diafB', COR.marco], ['e5', 'p5', MOLDE.ciano]],
    controlesMarcar: () => <LiteraturaUmero pos />,
    medidas: medidasUmeroPos, focoConferir: { x: 200, y: 100, w: 700, h: 700 },
    extras: (p, mmPx, k) => { const c = circuloU(p, mmPx); return c ? <Molde d={caminhoCirculo(c.circulo.centro, c.circulo.raio)} k={k} cor={COR.eixo} larg={1} veu={0} tracejado /> : null },
    foco: (e) => (e.titulo === 'Diáfise' ? { x: 300, y: 300, w: 800, h: 1300 } : { x: 200, y: 100, w: 700, h: 700 }),
    curto: (t) => t,
    comparar: { href: '#/umero-proximal', rot: 'Voltar ao caso pré-operatório (planejar)' },
  },
}

export const TITULO_R10: Record<string, string> = { diafise: 'Diáfise do fêmur', 'diafise:tibia': 'Diáfise da tíbia', 'umero-proximal': 'Úmero proximal', 'umero-proximal:placa-pos': 'Úmero proximal · pós-operatório com placa' }
