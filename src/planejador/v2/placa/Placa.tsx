import { checklistPlaca } from '../checklist/placa'
import { comReferencia, linhasReferencia } from '../linhasReferencia'
import { useEscalaDoArquivo } from '../calibrarImagem'
import { ReguaImplante, RotulosParafusos } from '../moldes/LegendaImplante'
import { avisoTrauLocking, linhasPlaca } from '../../nucleo/implantes/placasPlanalto'
import { useCatalogoPlaca } from '../placa/CatalogoPlaca'
/**
 * Placa e parafusos no planalto tibial (v2). Só interface: a placa, os parafusos, os alertas e a lista de
 * materiais vêm de nucleo/placaAnatomica; as medidas, de modulos/casoSchatzkerReal. Abre já em molde.
 */
import { SEM_REFERENCIA } from '../laudo/referencias'
import { AVISO_AFUNDAMENTO } from '../laudo/criteriosPlanalto'
import { SugestoesPlanalto } from '../fraturas/SugestoesTamanho'
import { cartaoErro, incertezaDuasPontas } from '../calibracao'
import { useMemo, useState } from 'react'
import { escalarPontos, lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, OPACIDADE_SUGESTAO, RESUMO_MARCAR, semMarcos, useToqueProprio } from '../sugestao'
import { baixarPdfEmEscala, exportarPng, type FormatoLaudo, exportarRelatorio, montarImagem } from '../exportar'
import { ImprimirEscala, useAmpliacao } from '../escala'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { anatomicaForaDoCampo, montarPlacaAnatomica, parafusosDaPlaca } from '../../nucleo/placaAnatomica'
import { DEFINICAO_JANGADA, projecaoPlanalto, alargamentoExibido, anguloComInterlinha, distanciaSubcondral } from '../../nucleo/planaltoTibial'
import { CASO_KITCHEN, afundamentoMm, alargamentoMm, escalaPlanalto, type CasoRealPlaca } from '../../modulos/casoSchatzkerReal'
import { CASO_AFUNDAMENTO } from '../../modulos/casoPlanaltoAfundamento'
import { useArraste, useNumeroSessao } from '../../modulos/ui'
import { PLACA, useEtapasMedidas } from '../etapasMedidas'
import { nomeMarco } from '../../modulos/nomesMarcos'
import { PlacaAnatomicaSVG } from '../../modulos/PlacaAnatomicaSVG'
import { ativo } from '../../ativos'
import { Cartoes, Instrucao, Passo, Seg, Tela, Termo, useFeitos, type Medida } from '../Tela'
import { ConsultaSuprimed } from '../fraturas/ConsultaSuprimed'
import { Etiqueta, Marco, MOLDE, Traco, VisorSvg } from '../VisorSvg'
import { FuroPerfil, Parafuso, PlacaMolde } from '../moldes/implantes'
import { Icone } from '../icones'
import { CenaAlinhar, PainelAlinhar, PosAlinhado, useAlinhamento } from '../alinhar'
import { aj } from '../ajuda'
import { COR, f1, fs } from '../joelho/comum'
import { Laudo, linhasDoLaudo, textoDoLaudo } from '../laudo/Laudo'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteDeEtapas } from '../tutorial/fontes'
import { PainelPlanejar, useEstadoPlano, type PlanoTela } from '../planejarSozinho'
import { FONTES_FRATURAS, JANGADA_ALVO_MM, SEM_FONTE, alturaPelaJangada } from '../../nucleo/autoFraturas'
import { useMedirTreino } from '../motor/MedirTreino'

const PASSOS = ['Calibrar', 'Marcar', 'Placa', 'Parafusos', 'Conferir']
const FRASES = [
  'Leve os pontos dourados às bordas do planalto e confira a largura.',
  'Vermelho: nível íntegro e fundo do afundamento. Azul: côndilos.',
  'A placa aparece de perfil, fina, por fora da cortical. Ajuste tipo e altura.',
  'Confira o comprimento de cada parafuso até a cortical oposta.',
  'Compare com o pós-operatório e veja a lista de materiais.',
]
const DESLOC_POS = 900
/**
 * Ponto inicial da altura da cabeça da placa abaixo do rebordo (geometria de exemplo, não regra clínica): 4 mm deixa
 * a jangada logo abaixo do osso subcondral, como no pós-operatório real do caso (antes 9 mm, C1 a ~14 mm).
 */
const ALTURA_PADRAO_MM = 4
const DICA = {
  bloqueada: 'Bloqueada: o parafuso trava na placa (ângulo fixo). Convencional: o parafuso só comprime a placa no osso.',
  altura: 'Distância do topo da cabeça da placa até o rebordo do planalto lateral.',
  margem: 'Quanto o parafuso fica antes da cortical oposta.',
  afund: 'Profundidade do afundamento articular em relação ao planalto íntegro.',
  alarg: 'Largura tibial menos largura femoral, com zero quando não há excesso. Não equivale ao transbordamento de uma borda.',
}

/** Rótulo das regras sem fonte (especificação do planalto, seções 0 e 5). */
const SemFonte = () => <span className="v-semfonte" title="Regra do modelo educacional, sem fonte: aguarda revisão">regra do modelo educacional, sem fonte</span>

function contornoParafuso(a: Vec, b: Vec, larguraPx: number): string {
  const d = unit(sub(b, a)), n = vec(-d.y, d.x), h = larguraPx / 2
  const p = [soma(a, esc(n, h)), soma(b, esc(n, h * 0.7)), soma(b, esc(n, -h * 0.7)), soma(a, esc(n, -h))]
  return p.map((q) => `${q.x},${q.y}`).join(' ')
}

/** O caso de exemplo levado à radiografia do usuário: contorno do osso e pontos de partida proporcionais (o usuário arrasta). */
export function casoProprio(C: CasoRealPlaca, rx: RxPropria): CasoRealPlaca {
  const sx = rx.w / C.img.largura, sy = rx.h / C.img.altura
  const e = escalarPontos(C, sx, sy)
  return { ...e, img: { arquivo: rx.url, largura: rx.w, altura: rx.h }, imgPos: undefined, sessao: 'propria',
    janela: { x: C.janela.x * sx, y: C.janela.y * sy, largura: C.janela.largura * sx }, credito: { ...C.credito, curto: 'Sua radiografia', exportacao: 'Sua radiografia' } }
}

export function Placa({ caso: id }: { caso?: string }) {
  const [rx, setRx] = useState<RxPropria | null>(null)
  const base = id === 'afundamento' ? CASO_AFUNDAMENTO : CASO_KITCHEN
  const C = useMemo(() => (rx ? casoProprio(base, rx) : base), [rx, base])
  return <PlacaTela key={rx?.url ?? 'caso'} C={C} exemplo={base} incidencia={rx?.incidencia} propria={!!rx} mmDicom={rx?.dicomCalibradoNoPaciente ? rx.mmPorPx : undefined} aoAbrir={async (f) => setRx(await lerRadiografia(f))} />
}

export function PlacaTela({ C, exemplo, propria, incidencia, mmDicom, aoAbrir }: { incidencia?: RxPropria['incidencia']; C: CasoRealPlaca; /** o caso de exemplo (a radiografia do guia "Como marcar"); sem ele, o próprio C */ exemplo?: CasoRealPlaca; propria: boolean; mmDicom?: number; aoAbrir: (f: File) => Promise<void> }) {
  const IMG = C.img
  const href = propria ? IMG.arquivo : ativo(IMG.arquivo)
  const [passo, setPasso] = useState(propria ? 0 : 4)
  const escala = useEscalaDoArquivo(() => setPasso(1), mmDicom)
  const semMm = !!propria && !escala.mm
  const treino = useMedirTreino(passo === 1)
  const feitos = useFeitos()
  const [tipo, setTipo] = useState<'convencional' | 'bloqueada'>('bloqueada')
  const [aparencia, setAparencia] = useState<'molde' | 'metal'>('molde')
  const [margem, setMargem] = useState(2)
  const [comparar, setComparar] = useState<'plano' | 'pos' | 'cortina'>('plano')
  const [larguraMm, setLarguraMm] = useNumeroSessao(propria ? undefined : `v2:${C.sessao}:largura`, 77)
  // 77 mm é uma largura típica, não medida: só vira escala de verdade quando a pessoa confirma que mediu
  const [medida, setMedida] = useNumeroSessao(propria ? undefined : `v2:${C.sessao}:largura-medida`, 0)
  const [alturaPlaca, setAlturaPlaca] = useNumeroSessao(`v2:${C.sessao}:altura-r6`, ALTURA_PADRAO_MM)
  // radiografia própria: os pontos do exemplo são só sugestão até a pessoa pôr cada um
  const ar = useArraste(C.marcos, propria ? undefined : `v2:${C.sessao}:marcos`, propria)
  type ChP = keyof typeof C.marcos
  const idsMarcar = Object.keys(C.marcos) as ChP[]
  const faltamMarcar = ar.faltam(idsMarcar), pronto = faltamMarcar.length === 0
  const medidaAtual = useEtapasMedidas(PLACA, ar, propria)
  const { pontosVoltar } = medidaAtual
  const toque = useToqueProprio<ChP>({ ativo: propria && passo === 1, ids: medidaAtual.ids, numero: medidaAtual.numero, cor: medidaAtual.cor, postos: ar.postos, por: ar.por, nome: nomeMarco, largura: IMG.largura, altura: IMG.altura , vista: 'de frente (AP)' })
  const avisoMarcar = !pronto && <AvisoMarcar faltam={faltamMarcar.length} total={idsMarcar.length} />
  // a escala só vale com as bordas do planalto postas pela pessoa
  const escalaReal = propria ? !!escala.mm : dist(ar.p.pm, ar.p.pl) > 0 && medida === 1 && ar.faltam(['pl', 'pm'] as ChP[]).length === 0
  // o contorno do osso e a cortical que moldam a placa são do caso de exemplo: na radiografia da pessoa,
  // placa e comprimentos de parafuso não valem (nenhum número do osso de outro paciente)
  const avisoSemOsso = propria && <p className="v-aviso">Na sua radiografia, o contorno do osso que molda a placa ainda seria o do exemplo. Por isso a placa e os comprimentos dos parafusos não aparecem aqui: use os casos prontos para treinar a placa.</p>
  const { pl, pm, nivel, af, fl, fm } = ar.p
  const mmPx = escala.mm ?? escalaPlanalto(pm, pl, larguraMm)
  const perpendicular = projecaoPlanalto(pm, pl, nivel, af, fl, mmPx)
  const afund = perpendicular?.mm ?? NaN
  // Até revisar o uso da perpendicular no planejamento, a prévia mantém o segmento entre os dois marcos.
  const deslocamento = afund > 0 ? afundamentoMm(nivel, af, mmPx) : NaN
  // AB-11: alargamento é zero ou positivo; a diferença negativa sai como 0, "sem alargamento"
  const alargE = alargamentoExibido(alargamentoMm(pm, pl, fm, fl, mmPx)), alarg = alargE.mm
  const notaLargura = alargE.sem ? 'sem excesso de largura total · a largura tibial não supera a femoral' : 'comparação das larguras totais'
  // planejar sozinho (Docs: docs/planejador/PLANEJAR-SOZINHO.md): a prévia usa a altura e o tipo do plano, sem mudar nada
  const ep = useEstadoPlano()
  const [antesPlano, setAntesPlano] = useState<{ tipo: typeof tipo; altura: number; margem: number } | null>(null)
  const previa = ep.estado === 'previa' && !!ep.plano
  const tipoUso = previa ? 'bloqueada' : tipo, alturaUso = previa ? ep.plano!.opcoes.altura : alturaPlaca, margemUso = previa ? ep.plano!.opcoes.margem : margem
  const invalidarPlano = () => { ep.limpar(); setAntesPlano(null) }
  const catalogoPlaca = useCatalogoPlaca(C.id, !propria, C.lateralidade, invalidarPlano)
  const referencia = tipoUso === 'bloqueada' ? catalogoPlaca.referencia : undefined
  const linhasCatalogo = tipoUso === 'bloqueada' ? catalogoPlaca.linhas : linhasPlaca()
  const montar = (altura: number, t: typeof tipo) => montarPlacaAnatomica({ cortical: C.corticalLateral, ladoDoOsso: pm, mmPx, topoY: pl.y + altura / mmPx, direcaoCabeca: unit(sub(pm, pl)), bloqueada: t === 'bloqueada', referencia: catalogoPlaca.referencia })
  const placa = montar(alturaUso, tipoUso)
  const { geos, alertas, bom } = parafusosDaPlaca(placa, { tipo: tipoUso, osso: C.osso, mmPx, margemMm: margemUso, alturaImg: IMG.altura })
  const planejar = () => {
    const jang = (h: number) => { const pg = parafusosDaPlaca(montar(h, 'bloqueada'), { tipo: 'bloqueada', osso: C.osso, mmPx, margemMm: 2, alturaImg: IMG.altura }).geos.find((x) => x.s.id === 'C1'); return pg ? distanciaSubcondral(pm, pl, pg.g.entrada, pg.g.ponta, mmPx) : null }
    const m = alturaPelaJangada(jang)
    if (!m) return
    const pg = parafusosDaPlaca(montar(m.altura, 'bloqueada'), { tipo: 'bloqueada', osso: C.osso, mmPx, margemMm: 2, alturaImg: IMG.altura }).geos
    const cab = pg.filter((x) => x.cabeca), corpo = pg.filter((x) => !x.cabeca)
    const plano: PlanoTela = {
      pontos: {}, opcoes: { altura: m.altura, margem: 2 },
      escolhas: [
        { rot: 'Molde', valor: 'reserva: lado fraturado reduzido', fonte: null, regra: 'a AP do joelho não traz o outro lado: o molde vai no planalto com o afundamento elevado ao nível íntegro (a seta âmbar)' },
        { rot: 'Redução', valor: afund > 0 ? `até o ponto de referência, ${f1(deslocamento)} mm` : 'conferir o nível íntegro', fonte: FONTES_FRATURAS.planaltoJangada, regra: 'o fragmento afundado sobe até o nível do planalto íntegro e é sustentado pelos parafusos subcondrais' },
        { rot: 'Altura da placa', valor: `${m.altura} mm`, fonte: FONTES_FRATURAS.planaltoJangada, regra: `a que deixa a jangada (C1) subcondral, a ${f1(m.mm)} mm da linha do planalto (alvo de ${JANGADA_ALVO_MM} mm: ${SEM_FONTE})` },
        { rot: 'Jangada', valor: cab.map((x) => x.s.comprimentoMm).join(' · ') + ' mm', fonte: FONTES_FRATURAS.planaltoJangada, regra: `bloqueados de ${fs(cab[0]?.s.diametroMm ?? 3.5, 1)} mm (vários finos melhor que dois de 6,5); cada um medido da placa até a cortical oposta, menos 5 mm e a folga, mínimo 30: ${SEM_FONTE}` },
        { rot: 'Corpo', valor: corpo.map((x) => x.s.comprimentoMm).join(' · ') + ' mm', fonte: null, regra: `bicorticais: medido até a cortical oposta mais a folga de 2 mm, de 2 em 2: ${SEM_FONTE}` },
      ],
      avisos: [...(catalogoPlaca.referencia ? catalogoPlaca.linhas : []), 'Sem o outro joelho na imagem: o molde vai no planalto reduzido (reserva). Confira.', ...(m.altura === 3 ? [`A placa já está na altura mínima (3 mm) e a jangada ficou a ${f1(m.mm)} mm do planalto: confira.`] : [])],
      resumo: [
        { rot: 'Altura', val: String(m.altura), un: 'mm', destaque: true, nota: `jangada a ${f1(m.mm)} mm do planalto` },
        { rot: 'Parafusos', val: String(pg.length), destaque: true, nota: `${cab.length} na jangada · ${corpo.length} no corpo` },
        { rot: 'Deslocamento', val: f1(deslocamento), un: 'mm', nota: 'Até o ponto íntegro, regra do modelo, sem fonte' },
      ],
      escala: escalaReal ? undefined : 'Escala de exemplo, não medida: tamanhos ilustrativos. Meça a largura para valer.',
    }
    ep.setPlano(plano); ep.setEstado('previa')
  }
  const aplicar = () => { if (!ep.plano) return; setAntesPlano({ tipo, altura: alturaPlaca, margem }); setTipo('bloqueada'); setAlturaPlaca(ep.plano.opcoes.altura); setMargem(ep.plano.opcoes.margem); ep.setEstado('aplicado') }
  const desfazerPlano = () => { if (antesPlano) { setTipo(antesPlano.tipo); setAlturaPlaca(antesPlano.altura); setMargem(antesPlano.margem) } ep.limpar() }
  const exemploIntacto = !propria && passo === 4 && !escalaReal && !ar.podeDesfazer && !previa &&
    alturaPlaca === ALTURA_PADRAO_MM && larguraMm === 77 && !antesPlano
  const fora = anatomicaForaDoCampo(placa.contorno, mmPx, IMG.altura)
  // jangada (especificação 2.11 e 2.12): o parafuso mais proximal da cabeça contra a linha das bordas do planalto
  const c1 = geos.find((x) => x.s.id === 'C1')
  const jangadaMm = c1 ? distanciaSubcondral(pm, pl, c1.g.entrada, c1.g.ponta, mmPx) : null
  const paralelo = c1 ? anguloComInterlinha(pm, pl, c1.g.entrada, c1.g.ponta) : NaN
  const comPlaca = passo >= 2 && !propria
  const comPos = !!C.imgPos && comparar === 'pos' && passo === 4
  // cortina: o pós-operatório real do mesmo paciente (mesmo enquadramento) sob o plano
  const comCortina = !!C.imgPos && comparar === 'cortina' && passo === 4
  // o pós é outra radiografia: alinhado ao pré por dois pares anatômicos (só a tela; nenhuma medida usa)
  const posImg = C.imgPos ? { url: ativo(C.imgPos.arquivo), w: C.imgPos.largura, h: C.imgPos.altura, alinhar: C.imgPos.alinhar } : null
  const alin = useAlinhamento(`placa:${C.id}`, posImg?.alinhar)
  const [alinhando, setAlinhando] = useState(false)
  const modoAlinhar = comCortina && alinhando && !!alin && !!posImg
  const j = C.janela
  const foco = { x: j.x, y: j.y, w: comPos ? DESLOC_POS + j.largura - j.x : j.largura, h: IMG.altura - j.y }

  const cena = (k: number) => propria && passo === 0
    ? <><image href={href} width={IMG.largura} height={IMG.altura} />{escala.desenho(k)}</>
    : passo === 1 ? <>
      <image href={href} width={IMG.largura} height={IMG.altura} />
      {medidaAtual.cena(k, {}, medidaAtual.ids.includes('nivel') ? (['pl','pm'].every(c => ar.postos.has(c as ChP)) && perpendicular ? perpendicular.alvo : null) : undefined)}
    </> : <>
    <defs><clipPath id={`v2-placa-${C.id}`}><rect width={IMG.largura} height={IMG.altura} /></clipPath></defs>
    <image href={href} width={IMG.largura} height={IMG.altura} />
    {comPos && C.imgPos && <>
      <image href={ativo(C.imgPos.arquivo)} x={DESLOC_POS} width={C.imgPos.largura} height={C.imgPos.altura} />
      <Etiqueta referencia={null} p={vec(DESLOC_POS + j.x + 16 * k, j.y + 28 * k)} k={k} cor={COR.marco}>Pós-operatório real</Etiqueta>
    </>}
    <g opacity={comPlaca ? 0.45 : pronto ? 1 : OPACIDADE_SUGESTAO} style={{ pointerEvents: 'none' }}>
      {!propria && <polygon points={C.areaAfundamento.map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(244,207,124,.18)" stroke={COR.marco} strokeWidth={1.2 * k} />}
      {!propria && C.traco && <polyline points={C.traco.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={COR.traco} strokeWidth={2 * k} />}
      {toque.ok('pm', 'pl') && <Traco a={pm} b={pl} k={k} cor={COR.marco} larg={1.5} />}
      {passo <= 1 && toque.ok('fm', 'fl') && <Traco a={fm} b={fl} k={k} cor={COR.articular} larg={1.5} />}
      {toque.ok('nivel', 'af') && perpendicular && <>
        <Traco a={nivel} b={perpendicular.alvo} k={k} cor={COR.corte} larg={1.5} tracejado />
        <Traco a={perpendicular.alvo} b={af} k={k} cor={COR.corte} larg={2} />
      </>}
    </g>
    {comPlaca && ep.estado !== 'nada' && perpendicular && Number.isFinite(afund) && afund > 0.5 && (() => {
      // reserva: o afundamento elevado ao nível íntegro (seta âmbar), só no plano automático
      const alvo = nivel
      return <g style={{ pointerEvents: 'none' }}><Traco a={af} b={alvo} k={k} cor={MOLDE.ambar} larg={1.6} tracejado /><Etiqueta referencia="sem" p={vec(af.x - 14 * k, af.y - 10 * k)} k={k} cor={MOLDE.ambar} fim>deslocar {f1(deslocamento)} mm</Etiqueta></g>
    })()}
    {comPlaca && <g className="c-impl" clipPath={`url(#v2-placa-${C.id})`} style={{ pointerEvents: 'none' }}>
      {aparencia === 'metal' ? <PlacaAnatomicaSVG placa={placa} mmPx={mmPx} modo="metal" parafusosNosFuros={new Set(geos.map((x) => x.s.id))} /> : <>
        {/* molde: só o contorno fino do perfil da placa e as passagens dos orifícios, no mesmo azul */}
        <PlacaMolde contorno={placa.contorno} k={k} />
        {placa.furos.filter((f) => !geos.some((x) => x.s.id === f.id)).map((f) => <FuroPerfil key={f.id} externo={f.centro} interno={f.interno} diamMm={3.6} mmPx={mmPx} k={k} />)}
      </>}
      {geos.map(({ s, g }) => <g key={s.id}>
          {aparencia === 'metal'
            ? <polygon points={contornoParafuso(g.entrada, g.ponta, s.diametroMm / mmPx)} fill="rgba(210,214,218,.85)" stroke="#5d646b" strokeWidth={1.2 * k} strokeLinejoin="round" />
            : <Parafuso a={g.entrada} b={g.ponta} diamMm={s.diametroMm} mmPx={mmPx} k={k} tipo={s.tipo === 'bloqueado' ? 'bloqueado' : 'cortical'} />}
        </g>)}
      <RotulosParafusos k={k} largura={IMG.largura} altura={IMG.altura}
        pontas={geos.map(({ s, g }) => ({ id: s.id, mm: s.comprimentoMm, p: g.ponta, esquerda: g.direcao.x < 0 }))} />
      {referencia ? <Etiqueta referencia={['planalto-tibial', 'traulocking-' + referencia.codigo]} p={vec(pl.x - 96 * k, pl.y - 26 * k)} k={k} cor={MOLDE.ciano}>{referencia.linha.nome} · {referencia.codigo} · {referencia.comprimentoMm} mm</Etiqueta> : (() => { const b = placa.contorno.reduce((m, q) => (q.y > m.y ? q : m), placa.contorno[0]); return b && <Etiqueta referencia="sem" p={vec(b.x + 10 * k, b.y)} k={k} cor={MOLDE.ciano}>{placa.template.nome} · {geos.length} parafusos</Etiqueta> })()}
    </g>}
    {passo <= 1 && (Object.keys(ar.p) as (keyof typeof ar.p)[]).filter((c) => (passo === 0 ? c === 'pl' || c === 'pm' : true) && toque.mostra(c)).map((c) => (
      <g key={c}><Marco p={ar.p[c]} k={k} nome={nomeMarco(c)} onDown={(ev) => { toque.pegar(); ar.pegar(c)(ev) }} aoTeclado={ar.teclar(c)} ativo={ar.alvo === c}
        cor={c === 'pl' || c === 'pm' ? COR.marco : c === 'nivel' || c === 'af' ? COR.corte : COR.articular} apagado={passo === 1 && (c === 'pl' || c === 'pm')} /></g>
    ))}
  </>

  const visor = <VisorSvg largura={comPos ? DESLOC_POS + (C.imgPos?.largura ?? 0) : IMG.largura} altura={IMG.altura} foco={propria && passo === 0 ? undefined : foco}
    cena={modoAlinhar ? (k: number) => <CenaAlinhar pre={<image href={href} width={IMG.largura} height={IMG.altura} />} img={posImg!} pares={alin!.pares} k={k} mover={alin!.mover} /> : cena}
    cortina={comCortina && posImg && !modoAlinhar ? { a: cena, b: () => <PosAlinhado img={posImg} pares={alin?.pares} />, rotA: 'Plano', rotB: 'Pós real', fechar: () => setComparar('plano') } : undefined} aoMover={ar.mover} aoSoltar={() => { toque.soltar(); ar.soltar() }} aoCancelar={ar.cancelar} somenteFundo={passo === 1} aoTocar={propria && passo === 0 ? escala.tocar : ar.alvo ? (q) => { ar.colocarAlvo(q, IMG) } : toque.aoTocar}
    sobre={zoom => <>{toque.aviso}
      {comPlaca && !comCortina && !comPos && <div className="imp-legenda">
        <span>Parafusos · código e comprimento</span>
        <ReguaImplante mmPx={mmPx} zoom={zoom} escala={escalaReal ? 'medida' : 'exemplo'} />
      </div>}
<span className={`v-selo v-selo-escala${escalaReal ? '' : ' alerta'}`}><i />{propria ? escala.resumo : escalaReal ? `${fs(mmPx, 3)} mm/px · largura medida (${larguraMm} mm) · ${SEM_REFERENCIA}` : 'Escala de exemplo, não medida'}</span>{fora && comPlaca && !exemploIntacto && <span className="v-borda-aviso"><i />Placa sai {Math.round(fora.mm)} mm da imagem</span>}{passo === 1 && medidaAtual.dockCom(treino)}<span className="v-credito">{C.credito.curto}</span></>} />

  const tabelaParafusos = (
    <table className="v-tabela">
      <thead><tr><th>Parafuso</th><th>Ø</th><th>mm</th></tr></thead>
      <tbody>{geos.map(({ s }) => <tr key={s.id}><td>{s.id} · {s.tipo}</td><td>{fs(s.diametroMm, 1)}</td><td><b>{s.comprimentoMm}</b></td></tr>)}</tbody>
    </table>
  )
  // molde em escala (PDF com régua de 100 mm): a janela do plano no tamanho real × a ampliação; só o papel muda
  const [amp, setAmp] = useAmpliacao()
  const imprimirEscala = async () => {
    const img = await montarImagem({ largura: IMG.largura, altura: IMG.altura, cena })
    baixarPdfEmEscala({ fonte: img, w: IMG.largura, h: IMG.altura, mmPx, regiao: { x: j.x, y: j.y, w: j.largura, h: IMG.altura - j.y }, amp, escalaMedida: escalaReal,
      titulo: `Placa e parafusos no planalto tibial · ${C.nome}`, credito: C.credito.exportacao, nome: `planejamento-placa-${C.id}` })
  }
  // prontuário: o laudo do planalto e, depois do passo da placa, a placa e os parafusos planejados
  const implantesPront = comPlaca ? [...linhasCatalogo, `placa ${placa.template.nome} ${tipoUso === 'bloqueada' ? 'bloqueada' : 'convencional'}, altura da cabeça ${alturaUso} mm · ${SEM_REFERENCIA}`, ...geos.map(({ s: sc }) => `parafuso ${sc.id} (${sc.tipo}) Ø ${fs(sc.diametroMm, 1)} × ${sc.comprimentoMm} mm · ${SEM_REFERENCIA}`)] : []
  // laudo: o afundamento e o alargamento da fratura e a posição planejada da jangada, com as faixas dos livros
  const cartoesLaudo = !pronto || semMm ? [] : [
    { rot: 'Afundamento', val: f1(afund), un: 'mm', ajuda: { id: '2.1-afundamento-articular' } }, { rot: 'Excesso de largura total', val: f1(alarg), un: 'mm', nota: notaLargura },
    ...(!propria && jangadaMm && !jangadaMm.cruza ? [{ rot: 'Jangada (C1)', val: f1(jangadaMm.mm), un: 'mm', nota: 'parafuso subcondral mais proximal até a linha do planalto', ajuda: { id: '2.11-parafuso-subcondral' } }] : []),
    ...(!propria && Number.isFinite(paralelo) ? [{ rot: 'Paralelismo', val: f1(Math.abs(paralelo)), un: '°', ajuda: { id: '2.12-paralelismo-parafuso' } }] : []),
  ]
  // tutorial "Como marcar": a radiografia de exemplo do módulo com os pontos do caso pronto, sempre ao lado no Marcar
  const ex = exemplo ?? C
  const fonteTut = useMemo(() => fonteDeEtapas({
    ferramenta: 'placa', titulo: 'Placa no planalto tibial', url: ativo(ex.img.arquivo), largura: ex.img.largura, altura: ex.img.altura, marcos: ex.marcos as unknown as Record<string, Vec>, credito: ex.credito.curto,
    etapas: [
      { titulo: 'Planalto', marcos: ['pl', 'pm'], frase: 'Bordas lateral e medial do planalto tibial, na linha articular.' },
      { titulo: 'Afundamento', marcos: ['nivel', 'af'], frase: 'O nível do planalto íntegro e o ponto mais afundado da superfície.' },
      { titulo: 'Côndilos', marcos: ['fl', 'fm'], frase: 'A parte mais lateral e a mais medial dos côndilos femorais.' },
    ],
  }), [ex])
  const tut = useTutorial(fonteTut, { passo, propria, ...(passo === 1 && medidaAtual.guia), rotMedir: propria ? 'Marcar a minha' : 'Ir ao Marcar', aoMedir: () => setPasso(1) })
  let painel: React.ReactNode
  if (passo === 0 && propria) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase="Escolha uma referência de tamanho na radiografia." />
    {escala.painel}
  </>
  else if (passo === 0) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={FRASES[0]} />
    <Passo rot="Largura do planalto" val={`${larguraMm} mm`} menos={() => setLarguraMm(Math.max(50, larguraMm - 1))} mais={() => setLarguraMm(Math.min(100, larguraMm + 1))} />
    <label className="v-linha" style={{ cursor: 'pointer' }}><span>Medi esta largura (TC ou outro joelho)</span>
      <input type="checkbox" checked={escalaReal} onChange={(e) => { setMedida(e.target.checked ? 1 : 0); if (e.target.checked) feitos.marcar(0) }} /></label>
    <Cartoes chave="placa" escalaExemplo={!escalaReal} itens={[{ rot: 'Escala', val: fs(mmPx, 3), un: 'mm/px', destaque: escalaReal, nota: escalaReal ? 'pela largura medida' : 'de exemplo: 77 mm é uma largura típica, sem fonte' },
      ...(escalaReal ? [cartaoErro(incertezaDuasPontas(pm, pl, larguraMm))] : [])]} />
    {propria && medida === 1 && !escalaReal && <p className="v-aviso">Leve as duas bordas do planalto aos lugares certos na sua radiografia: só então a largura medida vale como escala.</p>}
    {!escalaReal && <p className="v-nota">Sem régua na imagem. Até você informar uma largura medida, todos os milímetros são de exemplo.</p>}
  </>
  else if (passo === 1) painel = <>
    {medidaAtual.painel}
    {treino.bloco}
    {avisoMarcar}
    {semMm && escala.aviso}
    <p className="v-nota">Use o AP do joelho em extensão. Confira a projeção, regra do modelo, sem fonte. A perpendicular passa pelo fundo do fragmento e termina na linha paralela ao planalto pelo nível íntegro. Se o rebordo estiver deslocado, confira a referência na TC.</p>
    <Cartoes chave="placa" escalaExemplo={!escalaReal} itens={(pronto && !semMm ? (x: Medida[]) => x : semMarcos)([{ rot: <Termo t="Afundamento" dica={DICA.afund} />, faixa: '2.1-afundamento-articular', val: f1(afund), un: 'mm', destaque: true }, { rot: <Termo t="Excesso de largura total" dica={DICA.alarg} />, val: f1(alarg), un: 'mm', nota: notaLargura }])} />
  </>
  else if (propria && (passo === 2 || passo === 3)) painel = <>
    <Instrucao n={passo + 1} titulo={PASSOS[passo]} frase={FRASES[passo]} />
    {avisoSemOsso}
  </>
  else if (passo === 2) painel = <>
    <Instrucao n={3} titulo="Placa" frase={FRASES[2]} />
    <SugestoesPlanalto referencia={referencia} medido={escalaReal && pronto && afund >= 0} mmPx={mmPx}
      parafusos={geos.map(({ s, medidoMm }) => ({ id: s.id, largura: medidoMm, mm: s.comprimentoMm }))} />
    {tipoUso === 'bloqueada' ? catalogoPlaca.painel : <p className="v-nota">Genérico (forma aproximada)</p>}
    <PainelPlanejar plano={ep.plano} estado={ep.estado} planejar={planejar} aplicar={aplicar} descartar={ep.limpar} desfazer={desfazerPlano} />
    <div className="v-bloco"><h3><Termo t="Tipo" dica={DICA.bloqueada} /></h3>
      <Seg rotulo="Tipo de placa" cheio opcoes={[{ v: 'bloqueada' as const, r: 'Bloqueada' }, { v: 'convencional' as const, r: 'Convencional' }]} valor={tipo} aoMudar={t => { invalidarPlano(); setTipo(t) }} /></div>
    <Passo rot={<Termo t="Altura da cabeça" dica={DICA.altura} />} val={`${alturaPlaca} mm`} menos={() => setAlturaPlaca(Math.max(3, alturaPlaca - 1))} mais={() => setAlturaPlaca(Math.min(20, alturaPlaca + 1))} />
    <p className="v-nota">No AP a placa lateral é vista de lado: uma faixa de {fs(placa.espessuraMm, 1)} mm encostada na cortical. Altura e posição dos furos — <SemFonte /></p>
    <Cartoes chave="placa" escalaExemplo={!escalaReal} itens={[{ rot: 'Parafusos', val: String(geos.length), destaque: true, nota: placa.template.nome }, { rot: 'Afundamento', ajuda: aj('planalto-tibial', '2.1-afundamento-articular'), nota: 'Depressão da superfície articular', val: f1(afund), un: 'mm' }, { rot: 'Alertas', val: String(alertas.length), nota: 'Conflitos entre implante e osso' }]} />
    {tipo === 'bloqueada' && <ConsultaSuprimed tipo="placa" />}
    <div className="v-linha"><span>Aparência</span><Seg rotulo="Aparência do implante" opcoes={[{ v: 'molde' as const, r: 'Molde' }, { v: 'metal' as const, r: 'Metal' }]} valor={aparencia} aoMudar={setAparencia} /></div>
    <p className="v-nota">Molde mostra o contorno. Metal preenche a peça. As medidas são as mesmas.</p>
    <ImprimirEscala amp={amp} setAmp={setAmp} imprimir={() => void imprimirEscala()} />
  </>
  else if (passo === 3) painel = <>
    <Instrucao n={4} titulo="Parafusos" frase={FRASES[3]} />
    <Passo rot={<Termo t="Folga na cortical" dica={DICA.margem} />} val={`${margem} mm`} menos={() => setMargem(Math.max(0, margem - 1))} mais={() => setMargem(Math.min(10, margem + 1))} />
    {tabelaParafusos}
    <p className="v-nota">Medido da face externa da placa até a cortical oposta. Cabeça: medida menos 5 mm e a folga, mínimo 30 mm; corpo: medida mais a folga; no comprimento comercial (de 2 em 2 mm até 60, de 5 em 5 depois). <SemFonte /></p>
    <Cartoes chave="placa" escalaExemplo={!escalaReal} itens={[
      { rot: <Termo t="Jangada (C1)" dica={DEFINICAO_JANGADA} />, val: jangadaMm ? (jangadaMm.cruza ? 'cruza' : f1(jangadaMm.mm)) : '—', un: 'mm', destaque: true, nota: 'até a linha do planalto; alvo em mm sem fonte' },
      // o paralelismo só aparece quando mede algo: nesta construção a cabeça segue a linha do planalto (0°)
      ...(Math.abs(paralelo) >= 0.5 ? [{ rot: <Termo t="Paralelismo" dica="Ângulo entre o parafuso da jangada e a linha articular." />, val: f1(paralelo), un: '°', nota: 'com a linha articular' }] : []),
    ]} />
    {alertas.length > 0 && <details className="v-mais"><summary>Alertas ({alertas.length})</summary><div><ul className="v-nota" style={{ paddingLeft: 18, margin: 0 }}>{alertas.map((x) => <li key={x.parafusoId + x.texto}>{x.parafusoId}: {x.texto}</li>)}</ul></div></details>}
  </>
  else painel = <>
    <Instrucao n={5} titulo="Conferir" frase={FRASES[4]} />
    {avisoMarcar}
    {avisoSemOsso}
    {semMm && escala.aviso}
    {pronto && !(afund >= 0) && <p className="v-aviso">Confira o fundo, a referência íntegra e o côndilo lateral antes de interpretar a medida.</p>}
    {pronto && <p className="v-nota">{AVISO_AFUNDAMENTO} A diferença de larguras totais não mede o transbordamento lateral.</p>}
    {pronto && !semMm && <Laudo chave={`placa:${C.id}`} cartoes={cartoesLaudo} escalaExemplo={!escalaReal} incidencia="joelho AP, planalto tibial" implantes={implantesPront} />}
    {C.imgPos && <Seg rotulo="Comparar com o pós-operatório real" cheio opcoes={[{ v: 'plano' as const, r: 'Só o plano' }, { v: 'cortina' as const, r: 'Cortina' }, { v: 'pos' as const, r: 'Lado a lado' }]} valor={comparar} aoMudar={(v) => { setComparar(v); setAlinhando(false) }} />}
    {comCortina && alin && <PainelAlinhar ativo={modoAlinhar} pares={alin.pares} mudou={alin.mudou} alternar={() => setAlinhando((v) => !v)} restaurar={alin.restaurar} />}
    {!propria && <div className="v-bloco"><h3>Materiais</h3>
      <table className="v-tabela"><tbody>{bom.map((b) => <tr key={b.descricao}><td>{b.descricao}</td><td><b>{b.quantidade}</b></td></tr>)}</tbody></table></div>}
    <p className="v-nota">{referencia ? avisoTrauLocking : 'Genérico (forma aproximada).'} Comprimentos medidos nesta projeção.</p>
  </>

  const rodape = passo === 1 && medidaAtual.avancar ? medidaAtual.avancar : propria && passo === 0 ? null : passo < 4
    ? <button type="button" className="v-btn primario" onClick={() => { if (passo > 0 || escalaReal) feitos.marcar(passo); setPasso(passo + 1) }}>{PASSOS[passo + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn borda" href="#/">Voltar ao início<Icone nome="seta" tam={18} /></a>
  const medidasPng = linhasReferencia('planalto-tibial', cartoesLaudo, !escalaReal)
  const linhasPng = [`OrtoQuestões Planejador · Planalto tibial · placa ${tipoUso} · uso educacional`, ...(pronto ? medidasPng : [RESUMO_MARCAR]),
    ...(pronto && !propria && geos.length ? [comReferencia(`Parafusos (${geos.length}): ${geos.map(({ s }) => `${s.id} ${s.comprimentoMm} mm`).join(', ')}`, 'planalto-tibial')] : []),
    propria ? escala.resumo : comReferencia(escalaReal ? `Escala ${fs(mmPx, 3)} mm/px pela largura medida do planalto (${larguraMm} mm)` : `Escala de exemplo, não medida (largura típica de ${larguraMm} mm): os milímetros são ilustrativos`, 'planalto-tibial'), ...(comPlaca ? linhasCatalogo : [])]
  const exportar = (f?: FormatoLaudo) => exportarPng({ largura: IMG.largura, altura: IMG.altura, cena, nome: `planejamento-placa-${C.id}`, credito: C.credito.exportacao,
    cores: { Afundamento: MOLDE.ambar, Alargamento: COR.marco, Jangada: MOLDE.ciano, Paralelismo: MOLDE.ciano, Placa: MOLDE.ciano, Parafusos: MOLDE.ciano, Escala: COR.calib },
    linhas: [...linhasPng, ...(pronto && passo === 4 ? linhasDoLaudo(`placa:${C.id}`, cartoesLaudo, !escalaReal, false) : [])] }, f)
  const relatorio = () => exportarRelatorio({ nome: `planejamento-placa-${C.id}`, titulo: 'OrtoQuestões Planejador · Placa e parafusos no planalto tibial', credito: C.credito.exportacao,
    linhas: propria ? linhasPng.slice(1) : [...linhasPng.slice(1), '', 'Parafusos (medido → escolhido):', ...geos.map(({ s, medidoMm }) => comReferencia(`  ${s.id} · ${s.tipo} ${fs(s.diametroMm, 1)} mm · medido ${medidoMm === null ? '—' : f1(medidoMm)} → ${s.comprimentoMm} mm`, 'planalto-tibial')),
      ...(jangadaMm ? [comReferencia(`Jangada (C1) a ${jangadaMm.cruza ? '0 (cruza)' : f1(jangadaMm.mm)} mm da linha do planalto ${Math.abs(paralelo) >= 0.5 ? ` · ${f1(paralelo)}° com a linha articular` : ''}`, 'planalto-tibial')] : []),
      '', 'Materiais:', ...bom.map((b) => `  ${b.quantidade} × ${b.descricao}`), ...alertas.map((a) => `Alerta ${a.parafusoId}: ${a.texto}`),
      '', 'Posição da placa e dos parafusos, trajetórias e comprimentos sugeridos dos parafusos — regra do modelo educacional, sem fonte.', ...linhasDoLaudo(`placa:${C.id}`, cartoesLaudo, !escalaReal)] })
  const resumo = propria && (semMm || passo === 0) ? escala.resumo : passo === 0 ? comReferencia(`Escala ${fs(mmPx, 3)} mm/px`, 'planalto-tibial') : !pronto ? RESUMO_MARCAR : propria || passo === 1 ? medidasPng.slice(0, 2).join('\n')
    : passo === 2 ? `${geos.length} parafusos · ${medidasPng[0]}` : passo === 3 && !geos.length ? 'Sem parafusos mensuráveis' : passo === 3 ? comReferencia(`Parafusos de ${Math.min(...geos.map((x) => x.s.comprimentoMm))} a ${Math.max(...geos.map((x) => x.s.comprimentoMm))} mm`, 'planalto-tibial') : `${bom.reduce((n, b) => n + b.quantidade, 0)} itens na lista de materiais`
  const textoPront = () => textoDoLaudo(`placa:${C.id}`, cartoesLaudo, !escalaReal, { incidencia: 'joelho AP, planalto tibial', implantes: implantesPront })
  return <><Tela
    qualidade={propria ? { incidencia, largura: IMG.largura, altura: IMG.altura, escala: escalaReal ? 'medida' : 'sem',
      pontos: Array.from(ar.postos, k => ar.p[k]) } : undefined}
    checklist={!semMm && pronto && comPlaca && !previa ? () => checklistPlaca(escalaReal, C.lateralidade, tipoUso === 'bloqueada' ? catalogoPlaca.referencia : undefined, geos.map(x => x.s.comprimentoMm)) : undefined}
      prontuario={pronto && !semMm ? { texto: textoPront } : undefined} rota="placa" resumo={resumo} casoAtual={C.id} tituloProprio={propria ? 'Sua radiografia' : undefined} exportar={semMm ? undefined : [{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: relatorio }, ...(propria ? [] : [{ rot: `Molde em escala, com régua (PDF, ${amp}%)`, acao: () => void imprimirEscala() }])]} abrirArquivo={aoAbrir} passos={PASSOS.map((r, i) => ({ rot: r, feito: feitos.feito(i) || (i === 0 && escalaReal) }))} passo={passo} aoPasso={setPasso} visor={visor} painel={<>{tut.cartao}{passo === 1 && toque.painel}{passo === 1 && tut.guia}{painel}</>} rodape={rodape}
    desfazer={ar.desfazer} refazer={ar.refazer} podeDesfazer={ar.podeDesfazer} podeRefazer={ar.podeRefazer} pontos={pontosVoltar} recomecar={{ aplicar: () => { catalogoPlaca.limpar(); ar.restaurar() }, desfazer: ar.desfazer }} acoesExtras={tut.botao} aoTeclaT={tut.alternar} />{tut.dialogo}</>
}
