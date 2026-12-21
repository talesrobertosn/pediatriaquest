import { SEM_REFERENCIA } from '../laudo/referencias'
import { comReferencia } from '../linhasReferencia'
import { direcaoHka, textoHka } from './eixo'
import { useEscalaDoArquivo } from '../calibrarImagem'
import { avisarCorrecao, CORRECAO_GRANDE, descreverCunha, FUJISAWA } from './planejamentoTibial'
/**
 * Osteotomia tibial alta na v2 (Miniaci sobre a panorâmica real). Só interface: miniaci, alturaCunha,
 * girarEmTorno, contornoSegmentoDistal e pontoNoPlanalto vêm de nucleo/osteotomia; o eixo, de nucleo/membro.
 */
import { avisoMargem, cartaoErro, incertezaDuasPontas } from '../calibracao'
import { EscalaTamanhoCtx } from '../ExplicaTamanho'
import { useEstadoSessao } from '../salvos'
import { useEffect, useId, useMemo, useState } from 'react'
import { dist, esc, soma, sub, unit, vec } from '../../nucleo/geometria'
import { avaliarAlinhamento, type MarcosMembro } from '../../nucleo/membro'
import { alturaCunha, bloqueioHto, contornoSegmentoDistal, girarEmTorno, miniaci, pontoNoPlanalto, type CaixaImagem } from '../../nucleo/osteotomia'
import { CASOS, sugerirCortes, type Caso, type ChaveM, type Lado } from '../../modulos/casoPanoramica'
import { lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, RESUMO_MARCAR, semMarcos, useToqueProprio } from '../sugestao'
import { exportarPng, type FormatoLaudo, relatorioDoPng } from '../exportar'
import { medidasEmTexto } from '../laudo/Laudo'
import { textoProntuarioGenerico } from '../laudo/prontuario'
import { useArraste } from '../../modulos/ui'
import { EvidenciaEixo, EvidenciaHTO } from './EvidenciaJoelho'
import { fraseEspecifica } from '../tutorial/frases'
import { PANORAMICA, useEtapasMedidas } from '../etapasMedidas'
import { nomeMarco } from '../../modulos/nomesMarcos'
import { Cartoes, Instrucao, Tela, Termo, useFeitos, type Medida } from '../Tela'
import { Etiqueta, Marco, Traco, VisorSvg } from '../VisorSvg'
import { Icone } from '../icones'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteJoelho } from '../tutorial/fontes'
import { PreviaGiro, mascaraDoFragmento } from './previaGiro'
import { COR, CREDITO, DICA_J, casoProprio, f1, fs, focoJoelho, linhaLonga } from './comum'
import { useMedirTreino } from '../motor/MedirTreino'

const PASSOS = ['Calibrar', 'Marcar', 'Alvo', 'Corte', 'Conferir']
/** limiares só para avisar (modelo educacional, sem fonte) */
const CUNHA_GRANDE_MM = 15
/**
 * Alvo do caso pronto (AB-01): a panorâmica de exemplo tem varo quase todo na tíbia (mMPTA 78°); levar a carga a
 * 62,5% daria 22° de correção e mMPTA perto de 100°, o que o plano bloqueia. 38% dá cerca de 16° e mMPTA abaixo de 95°.
 * Na radiografia própria o ponto de partida segue 62,5% (Ryu, figura 2A).
 */
export const ALVO_EXEMPLO_HTO = 38
export const ALVO_PROPRIA_HTO = FUJISAWA

/** Caixa que isola o membro operado do outro (o recorte gira só a tíbia deste lado). */
function caixaDoLado(caso: Caso, lado: Lado): CaixaImagem {
  const xs = (Object.values(caso.lados) as Record<ChaveM, { x: number }>[]).map((l) => l.quadril.x)
  if (xs.length < 2) return { xMin: 0, xMax: caso.largura, yMax: caso.altura }
  const meio = (Math.min(...xs) + Math.max(...xs)) / 2
  return caso.lados[lado]!.quadril.x < meio ? { xMin: 0, xMax: meio, yMax: caso.altura } : { xMin: meio, xMax: caso.largura, yMax: caso.altura }
}

export function Osteotomia() {
  const [rx, setRx] = useState<RxPropria | null>(null)
  const caso = useMemo(() => (rx ? casoProprio(CASOS[0], rx) : CASOS[0]), [rx])
  return <OsteotomiaTela key={rx?.url ?? 'caso'} caso={caso} propria={!!rx} mmDicom={rx?.dicomCalibradoNoPaciente ? rx.mmPorPx : undefined} incidencia={rx?.incidencia} aoAbrir={async (f) => setRx(await lerRadiografia(f))} />
}

// ordem do guia "Como marcar": quadril, joelho, tornozelo

export function OsteotomiaTela({ caso, propria, mmDicom, incidencia, aoAbrir }: { caso: Caso; propria: boolean; mmDicom?: number; incidencia?: RxPropria['incidencia']; aoAbrir: (f: File) => Promise<void> }) {
  const lado: Lado = 'D'
  const m0 = caso.lados[lado]! as MarcosMembro
  // radiografia própria: os pontos do exemplo são só sugestão até a pessoa pôr cada um
  const a = useArraste<ChaveM | 'dobradica' | 'entrada'>({ ...caso.lados[lado]!, ...sugerirCortes(m0, 'tibia') }, propria ? undefined : `v2:hto:${caso.id}:${lado}`, propria)
  const idsMarcar = Object.keys(caso.lados[lado]!) as ChaveM[]
  const incompativel = propria && incidencia !== undefined && incidencia !== 'nao-sei' && incidencia !== 'ap'
  const faltamMarcar = a.faltam(idsMarcar), pronto = !incompativel && faltamMarcar.length === 0
  const avisoMarcar = incompativel ? <p role="alert" className="v-aviso">Abra uma panorâmica frontal isolada do membro para medir o eixo.</p> : !pronto && <AvisoMarcar faltam={faltamMarcar.length} total={idsMarcar.length} />
  // marcos da pessoa prontos: o corte sugerido sai da anatomia dela (não do exemplo)
  const cortePosto = a.faltam(['dobradica', 'entrada']).length === 0
  useEffect(() => { if (pronto && !cortePosto) a.setP((o) => ({ ...o, ...sugerirCortes(o as MarcosMembro, 'tibia') })) }, [pronto, cortePosto]) // eslint-disable-line react-hooks/exhaustive-deps
  const [etapa, setEtapa] = useState(propria ? 0 : 4)
  const escala = useEscalaDoArquivo(() => setEtapa(1), mmDicom)
  const semMm = !!propria && !escala.mm
  const feitos = useFeitos()
  const medidaAtual = useEtapasMedidas(PANORAMICA, a, propria, incompativel)
  const { pontosVoltar } = medidaAtual
  const toque = useToqueProprio<ChaveM>({ ativo: propria && etapa === 1 && !incompativel, ids: medidaAtual.ids as readonly ChaveM[], numero: medidaAtual.numero, cor: medidaAtual.cor, postos: a.postos as ReadonlySet<ChaveM>, por: a.por, nome: nomeMarco, largura: caso.largura, altura: caso.altura , vista: 'de frente (AP)' })
  const passo = etapa - 1
  const treino = useMedirTreino(passo === 0)
  const alvoPadrao = propria ? ALVO_PROPRIA_HTO : ALVO_EXEMPLO_HTO
  const [alvo, setAlvo] = useEstadoSessao(propria ? undefined : `v2:hto:${caso.id}:${lado}:alvo2`, { pct: alvoPadrao })
  const alvoPct = Number.isFinite(alvo.pct) && alvo.pct >= 30 && alvo.pct <= 75 ? alvo.pct : alvoPadrao
  const id = useId().replace(/:/g, '')
  const mmPx = escala.mm ?? (caso.regua ? caso.regua.mm / dist(caso.regua.a, caso.regua.b) : caso.mmPorPxPadrao)
  const m = a.p as MarcosMembro
  // ideia 9: falta de margem (centro do quadril com a cabeça de ~25 mm de raio; tornozelo com ~15 mm de tálus abaixo)
  const margem = semMm || (propria && !pronto) ? null : avisoMargem([{ nome: 'o centro do quadril', p: m.quadril, alemMm: 25 }, { nome: 'o centro do tornozelo', p: m.tornozelo, alemMm: 15 }], caso.largura, caso.altura, mmPx)
  const antes = useMemo(() => avaliarAlinhamento(m, mmPx), [a.p, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const caixa = useMemo(() => caixaDoLado(caso, lado), [caso, lado])
  const r = useMemo(() => {
    try {
      const alvo = pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, alvoPct / 100)
      const mi = miniaci(m.quadril, m.tornozelo, a.p.dobradica, alvo)
      const rot = mi.sentido * mi.anguloGraus
      const cunha = alturaCunha(a.p.entrada, a.p.dobradica, mi.anguloGraus)
      contornoSegmentoDistal(a.p.entrada, a.p.dobradica, caixa) // valida a linha de corte (lança se vertical)
      return { alvo, mi, rot, cunha, contorno: mascaraDoFragmento(m, a.p.entrada, a.p.dobradica), depois: avaliarAlinhamento(m, mmPx, mi.tornozeloNovo) }
    } catch (e) { return { erro: (e as Error).message } }
  }, [a.p, alvoPct, caixa, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const ok = pronto && cortePosto && 'mi' in r && r.mi
  // Mesma medida na explicação do tamanho e no texto do prontuário.
  const medidaCunha = { rot: 'Cunha planejada', tamanho: 'osteo-cunha' as const, val: ok ? f1(r.cunha.alturaPx * mmPx) : '—', un: 'mm' }
  // avisos de desenho do caso (limiares do modelo educacional, sem fonte): não mudam o cálculo
  const descricao = ok ? descreverCunha(m, a.p.entrada, a.p.dobradica, r.rot) : ''
  const avisos: string[] = []
  if (ok && avisarCorrecao(r.mi.anguloGraus)) avisos.push(`Correção grande, acima de ${CORRECAO_GRANDE}°. Alerta da especificação UX2-18. Confira o alvo e os níveis da deformidade.`)
  if (ok && !semMm && r.cunha.alturaPx * mmPx > CUNHA_GRANDE_MM) avisos.push(`Cunha de ${f1(r.cunha.alturaPx * mmPx)} mm, acima de ${CUNHA_GRANDE_MM} mm.`)
  // AB-01: correção acima de 20° ou mMPTA final acima de 95° BLOQUEIA o plano (sem prontuário, sem exportar)
  const bloqueio = ok ? bloqueioHto(r.mi.anguloGraus, r.depois.mMPTA) : { bloqueado: false, motivos: [] as string[] }
  const Bloqueio = () => bloqueio.bloqueado ? <div role="alert" className="v-bloqueio"><b>Plano bloqueado</b><span>{bloqueio.motivos.join('; ')}.</span><span>A tíbia sozinha não resolve: reduza o alvo ou planeje osteotomia femoral ou de duplo nível. Este plano não vai para o prontuário nem para a exportação.</span></div> : null
  const Avisos = () => <><Bloqueio />{avisos.length ? <p className="v-aviso">{avisos.join(' ')} <span className="v-semfonte">regra do modelo, sem fonte</span> <span className="v-conferir">conferir</span> <span className="v-semfonte">referência: sem fonte cadastrada</span></p> : null}</>
  const foco = !pronto || passo <= 0 || passo === 3 ? undefined : focoJoelho(m)
  const giroPlano = passo >= 2 && ok
  // cortina antes × depois (Conferir): o lado "antes" é a radiografia com o eixo de antes, sem corte nem giro
  const [cortina, setCortina] = useState(false)
  const comCortina = cortina && etapa === 4 && !!ok

  const cena = (k: number, antes = false) => {
    const { largura: W, altura: H } = caso
    const giro = giroPlano && !antes
    const img = <image href={caso.arquivo} x={0} y={0} width={W} height={H} />
    if (etapa === 1) return <>{img}{medidaAtual.cena(k)}</>
    if (etapa === 0 && propria) return <>{img}{escala.desenho(k)}</>
    return <>
      <rect x={0} y={0} width={W} height={H} fill="#000" />
      {giro ? <>
        {img}
        <PreviaGiro id={id} img={img} largura={W} altura={H} contorno={r.contorno} entrada={a.p.entrada} centro={a.p.dobradica} rot={r.rot} larguraPlanalto={dist(m.planaltoMedial, m.planaltoLateral)} />
      </> : img}
      {etapa === 0 && caso.regua && <><Traco a={caso.regua.a} b={caso.regua.b} k={k} cor={COR.calib} larg={3} /><Etiqueta referencia="sem" p={vec(caso.regua.a.x - 70 * k, (caso.regua.a.y + caso.regua.b.y) / 2)} k={k} cor={COR.calib}>{caso.regua.mm} mm</Etiqueta></>}
      {/* eixo de antes (tracejado) e, com o corte, o novo eixo de carga */}
      {toque.ok('quadril', 'tornozelo') && <Traco a={m.quadril} b={m.tornozelo} k={k} cor={COR.carga} larg={1.6} tracejado={!!giro || !pronto} />}
      {ok && passo >= 1 && !antes && <>
        <Traco a={m.quadril} b={giro ? r.mi.tornozeloNovo : soma(m.quadril, esc(unit(sub(r.alvo, m.quadril)), dist(m.quadril, m.tornozelo)))} k={k} cor={COR.eixo} larg={2.2} />
        <circle cx={r.alvo.x} cy={r.alvo.y} r={6 * k} fill="none" stroke={COR.eixo} strokeWidth={2.4 * k} />
      </>}
      {toque.ok('planaltoMedial', 'planaltoLateral') && linhaLonga(m.planaltoMedial, m.planaltoLateral, 10, k, COR.articular)}
      {passo >= 2 && ok && !antes && <>
        <Traco a={a.p.entrada} b={a.p.dobradica} k={k} cor={COR.corte} larg={2.2} />
        <Traco a={a.p.dobradica} b={girarEmTorno(a.p.entrada, a.p.dobradica, r.rot)} k={k} cor={COR.corte} larg={1.4} tracejado />
        {!semMm && <Etiqueta referencia="sem" p={vec(a.p.entrada.x + 10 * k, a.p.entrada.y + 22 * k)} k={k} cor="#ffd0d6">{f1(r.cunha.alturaPx * mmPx)} mm</Etiqueta>}
      </>}
      {(Object.keys(a.p) as (ChaveM | 'dobradica' | 'entrada')[]).filter((c) => (passo >= 2 ? true : c !== 'dobradica' && c !== 'entrada') && (c === 'dobradica' || c === 'entrada' || toque.mostra(c as ChaveM))).map((c) => (
        <g key={c}><Marco p={a.p[c]} k={k} cor={c === 'dobradica' || c === 'entrada' ? COR.corte : c.startsWith('joelho') ? COR.eixo : COR.marco} nome={nomeMarco(c)} onDown={(ev) => { toque.pegar(); a.pegar(c)(ev) }} aoTeclado={a.teclar(c)}
          apagado={passo >= 2 && c !== 'dobradica' && c !== 'entrada'} ativo={(passo === 2 && (c === 'dobradica' || c === 'entrada')) || a.alvo === c}
          rotulo={passo === 2 && c === 'dobradica' ? 'dobradiça' : passo === 2 && c === 'entrada' ? 'entrada' : undefined} rotuloEsq={a.p[c].x > caso.largura * 0.6} /></g>
      ))}
    </>
  }

  const visor = (
    <VisorSvg largura={caso.largura} altura={caso.altura} foco={foco} enquadrarPasso={String(etapa)} lupa={etapa > 0 && pronto ? { regiao: focoJoelho(m), titulo: 'Joelho ampliado' } : undefined} cena={cena} cortina={comCortina ? { a: (k) => cena(k, true), rotA: 'Antes', rotB: 'Depois', fechar: () => setCortina(false) } : undefined} aoMover={a.mover} aoSoltar={() => { toque.soltar(); a.soltar() }} aoCancelar={a.cancelar} somenteFundo={etapa === 1} aoTocar={propria && !incompativel && etapa === 0 ? escala.tocar : a.alvo ? (q) => { a.colocarAlvo(q, caso) } : toque.aoTocar}
      sobre={<>{toque.aviso}<span className={`v-selo v-selo-escala${escala.mm || caso.regua ? '' : ' alerta'}`}><i />{propria ? escala.resumo : caso.regua ? `${fs(mmPx, 2)} mm/px · régua da imagem · ${SEM_REFERENCIA}` : 'Escala de exemplo, não medida'}</span>{etapa === 1 && medidaAtual.dockCom(treino)}<span className="v-credito">{propria ? 'Sua radiografia' : CREDITO}</span></>} />
  )
  // tutorial "Como marcar": os 8 pontos do caso pronto; na radiografia própria, o guia ao lado
  const fonteTut = useMemo(() => fonteJoelho(CASOS[0], lado, { ferramenta: 'osteotomia', titulo: 'Osteotomia da tíbia' }), [])
  const tut = useTutorial(fonteTut, { passo: etapa, propria, ...(etapa === 1 && medidaAtual.guia), rotMedir: propria ? 'Marcar a minha' : 'Ir ao Marcar', aoMedir: () => setEtapa(1) })

  let painel: React.ReactNode
  if (etapa === 0 && propria) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase="Escolha uma referência de tamanho na radiografia." />
    {incompativel ? avisoMarcar : escala.painel}
  </>
  else if (etapa === 0) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={caso.regua ? 'A régua da própria radiografia já dá a escala. Confira as pontas.' : 'Sem régua nesta imagem: a escala é de exemplo, não medida. Os ângulos não dependem dela.'} />
    <Cartoes chave="joelho" itens={[{ rot: 'Escala', val: fs(mmPx, 2), un: 'mm/px', destaque: !!caso.regua, nota: caso.regua ? `régua de ${caso.regua.mm} mm` : 'de exemplo, não medida' },
      ...(caso.regua ? [cartaoErro(incertezaDuasPontas(caso.regua.a, caso.regua.b, caso.regua.mm))] : [])]} />
    {margem && <p className="v-aviso">{margem} <span className="v-semfonte">regra do modelo educacional, sem fonte</span></p>}
  </>
  else if (passo === 0) painel = <>
    {medidaAtual.painel}
    {treino.bloco}
    {avisoMarcar}
    <EvidenciaEixo />
    <Cartoes chave="joelho" itens={(pronto ? (x: Medida[]) => x : semMarcos)([{ rot: <Termo t="Eixo do membro" dica={DICA_J.hka} />, faixa: 'hka-interno', val: `${f1(antes.hka180)}°`, destaque: true, nota: direcaoHka(antes.hka180) }, { rot: <Termo t="Linha de carga" dica={DICA_J.wbl} />, val: f1(antes.wblPct), un: '%' }, { rot: <Termo t="Tíbia (mMPTA)" dica={DICA_J.mpta} />, faixa: 'mpta', val: f1(antes.mMPTA), un: '°' }])} />
    {margem && <p className="v-aviso">{margem} <span className="v-semfonte">regra do modelo educacional, sem fonte</span></p>}
  </>
  else if (passo === 1) painel = <>
    <Instrucao n={3} titulo="Alvo" frase={<>Escolha por onde a nova <Termo t="linha de carga" dica={DICA_J.wbl} /> deve passar.</>} />
    <label className="v-campo"><span style={{ fontWeight: 600, minWidth: 54 }}><Termo t="Alvo" dica={DICA_J.alvo} /></span>
      <input type="range" aria-label="Alvo da linha de carga" list={id + '-alvos'} min={30} max={75} step={0.5} value={alvoPct} onChange={(e) => setAlvo({ pct: +e.target.value })} />
      <b style={{ minWidth: 56, textAlign: 'right' }}>{f1(alvoPct)}%</b></label>
    <datalist id={id + '-alvos'}><option value={FUJISAWA} label="Fujisawa" /></datalist>
    <button type="button" className="v-btn borda largo" aria-pressed={alvoPct === FUJISAWA} onClick={() => setAlvo({ pct: FUJISAWA })}>Ponto de Fujisawa · {f1(FUJISAWA)}%</button>
    <p className="v-nota">A linha vai de 0% na borda medial a 100% na lateral. {!propria && <>Nesta panorâmica, o alvo inicial de {ALVO_EXEMPLO_HTO}% evita o bloqueio do plano. É uma escolha do exemplo. </>}O alvo de 62,5% é um exemplo de simulação (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8495530/" target="_blank" rel="noreferrer">Ryu, fig. 2</a>). A mudança da interlinha em carga pode alterar a correção real.</p>
    {avisoMarcar}
    {ok && <Cartoes chave="joelho" itens={[
      { rot: 'Correção', val: f1(r.mi.anguloGraus), un: '°', destaque: true, nota: 'ângulo da cunha' },
      { ...medidaCunha, rot: 'Cunha', nota: descricao },
      { rot: 'Linha de carga depois', faixa: 'wbl', val: f1(r.depois.wblPct), un: '%', nota: `antes ${f1(antes.wblPct)}%` },
    ]} />}
    <Avisos />
  </>
  else if (passo === 2) painel = <>
    <Instrucao n={4} titulo="Corte" frase={<>Arraste a <Termo t="dobradiça" dica={DICA_J.dobradica} /> e a entrada. A tíbia gira junto.</>} />
    <p className="v-nota">{fraseEspecifica('osteotomia', 'dobradica')} {fraseEspecifica('osteotomia', 'entrada')}</p>
    {ok && semMm ? <><Cartoes chave="joelho" itens={[{ rot: 'Abertura', val: f1(r.mi.anguloGraus), un: '°' }]} />{escala.aviso}</> : ok ? <Cartoes chave="joelho" itens={[
      { ...medidaCunha, rot: <Termo t="Cunha" dica={DICA_J.cunha} />, destaque: true, nota: `${descricao} · ${f1(r.mi.anguloGraus)}°` },
      { rot: 'Corte', tamanho: 'osteo-corte' as const, val: f1(r.cunha.comprimentoOsteotomiaPx * mmPx), un: 'mm', nota: 'comprimento' },
      { rot: 'HKA depois', faixa: 'hka-interno', val: `${f1(r.depois.hka180)}°`, nota: `${direcaoHka(r.depois.hka180)} · antes ${textoHka(antes.hka180)}` },
    ]} /> : !pronto ? avisoMarcar : <p className="v-aviso">{'erro' in r ? r.erro : ''}</p>}
    {ok && <EvidenciaHTO mpta={r.depois.mMPTA} />}
    <Avisos />
  </>
  else painel = <>
    <Instrucao n={5} titulo="Conferir" frase="Compare o eixo e a tíbia antes e depois." />
    {ok ? <>
      <Cartoes chave="joelho" itens={[
        { rot: <Termo t="Eixo do membro" dica={DICA_J.hka} />, faixa: 'hka-interno', val: `${f1(r.depois.hka180)}°`, destaque: true, nota: `${direcaoHka(r.depois.hka180)} · antes ${textoHka(antes.hka180)}` },
        { rot: <Termo t="Linha de carga" dica={DICA_J.wbl} />, val: f1(r.depois.wblPct), un: '%', nota: `antes ${f1(antes.wblPct)}%` },
        { rot: <Termo t="Tíbia (mMPTA)" dica={DICA_J.mpta} />, faixa: 'mpta', val: f1(r.depois.mMPTA), un: '°', nota: `antes ${f1(antes.mMPTA)}°` },
        ...(semMm ? [] : [{ ...medidaCunha, rot: <Termo t="Cunha" dica={DICA_J.cunha} />, nota: descricao }]),
      ]} />
      <button type="button" className={`v-btn ${cortina ? 'primario' : 'borda'} largo`} aria-pressed={cortina} onClick={() => setCortina((v) => !v)}><Icone nome="cortina" tam={18} />Antes × depois</button>
      <EvidenciaHTO mpta={r.depois.mMPTA} />
      <Avisos />
      {semMm ? escala.aviso : <p className="v-nota">Altura medida na radiografia. O alvo é decisão do cirurgião.</p>}
    </> : !pronto ? avisoMarcar : <p className="v-aviso">{'erro' in r ? r.erro : ''}</p>}
  </>

  const rodape = etapa === 1 && medidaAtual.avancar ? medidaAtual.avancar : propria && etapa === 0 ? null : etapa < 4
    ? <button type="button" className="v-btn primario" onClick={() => { feitos.marcar(etapa); setEtapa(etapa + 1) }}>{PASSOS[etapa + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn borda" href="#/joelho">Próximo: Eixo e prótese do joelho<Icone nome="seta" tam={18} /></a>
  const dadosPng = (): Parameters<typeof exportarPng>[0] => ({ largura: caso.largura, altura: caso.altura, cena, nome: 'planejamento-osteotomia', credito: `Imagem: ${propria ? 'sua radiografia' : CREDITO}`,
    cores: { 'Eixo do membro': COR.eixo, 'Linha de carga': COR.carga, Alvo: COR.eixo, Correção: COR.corte, Cunha: COR.corte },
    linhas: [`OrtoQuestões Planejador · Osteotomia da tíbia (abertura medial) · uso educacional`,
      ...(ok ? [
        comReferencia(`Alvo ${f1(alvoPct)}% do planalto`, 'osteotomia'),
        comReferencia(`Correção ${f1(r.mi.anguloGraus)}°`, 'osteotomia'),
        comReferencia(`${descricao} ${f1(r.cunha.alturaPx * mmPx)} mm`, 'osteotomia'),
        comReferencia(`HKA ${textoHka(antes.hka180)} → ${textoHka(r.depois.hka180)}`, 'joelho', { id: 'hka-interno' }),
        comReferencia(`Linha de carga ${f1(antes.wblPct)}% → ${f1(r.depois.wblPct)}%`, 'joelho', { id: 'wbl', un: '%' }),
        propria ? escala.resumo : caso.regua ? comReferencia(`Escala ${fs(mmPx, 2)} mm/px (régua da imagem)`, 'osteotomia') : 'Escala de exemplo, não medida',
      ] : ['Sem correção calculada', !pronto ? RESUMO_MARCAR : comReferencia(`Eixo do membro ${f1(antes.hka180)}°`, 'joelho', { id: 'hka-interno' })])] })
  const exportar = (f?: FormatoLaudo) => exportarPng(dadosPng(), f)
  // prontuário: texto puro com o eixo antes e depois e a osteotomia planejada
  const textoPront = () => textoProntuarioGenerico({ data: new Date(), titulo: 'osteotomia tibial', incidencia: 'panorâmica em carga',
    medidas: pronto ? medidasEmTexto('joelho-eixo', [
      { rot: 'Eixo do membro', faixa: 'hka-interno', val: `${f1(antes.hka180)}°${ok ? ` antes, ${f1(r.depois.hka180)}° depois` : ''}` },
      { rot: 'Linha de carga', faixa: 'wbl', val: `${f1(antes.wblPct)}%${ok ? ` antes, ${f1(r.depois.wblPct)}% depois` : ''}` },
      { rot: 'mMPTA', faixa: 'mpta', val: `${f1(antes.mMPTA)}°${ok ? ` antes, ${f1(r.depois.mMPTA)}° depois` : ''}` },
    ]) : [],
    extras: ok ? medidasEmTexto('osteotomia', [
      { rot: 'Alvo planejado no planalto', val: f1(alvoPct), un: '%' },
      { rot: 'Correção planejada', val: f1(r.mi.anguloGraus), un: '°' },
      { ...medidaCunha, rot: descricao },
    ], !escala.mm && !caso.regua) : undefined,
    escala: propria ? escala.resumo : caso.regua ? 'escala da régua da imagem' : 'escala de exemplo, milímetros aproximados' })
  return <EscalaTamanhoCtx.Provider value={propria ? { estado: semMm ? 'desconhecida' : 'medida', incertezaRel: escala.incertezaRel } : caso.regua ? { estado: 'medida', incertezaRel: incertezaDuasPontas(caso.regua.a, caso.regua.b, caso.regua.mm) } : { estado: 'exemplo' }}><Tela
    qualidade={propria ? { incidencia, largura: caso.largura, altura: caso.altura, escala: semMm ? 'sem' : 'medida',
      pontos: Array.from(a.postos, k => a.p[k]) } : undefined}
    prontuario={semMm || bloqueio.bloqueado ? undefined : { texto: textoPront, botao: true }} exemplo={!propria && etapa > 0 && !feitos.feito(etapa - 1)} rota="osteotomia" resumo={semMm ? escala.resumo : etapa === 0 ? comReferencia(`Escala ${fs(mmPx, 2)} mm/px`, 'osteotomia') : !pronto ? RESUMO_MARCAR : !ok || passo <= 0 ? comReferencia(`Eixo do membro ${f1(antes.hka180)}°`, 'joelho', { id: 'hka-interno', un: '°' }) : passo === 1 ? comReferencia(`Correção ${f1(r.mi.anguloGraus)}°`, 'osteotomia') : [
    comReferencia(`Cunha ${f1(r.cunha.alturaPx * mmPx)} mm`, 'osteotomia'),
    comReferencia(`Eixo ${f1(antes.hka180)}° → ${f1(r.depois.hka180)}°`, 'joelho', { id: 'hka-interno', un: '°' }),
  ].join('\n')} tituloProprio={propria ? 'Sua radiografia' : undefined} exportar={semMm || incompativel || bloqueio.bloqueado ? undefined : [{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: () => relatorioDoPng(dadosPng()) }]} abrirArquivo={aoAbrir} passos={PASSOS.map((x, i) => ({ rot: x, feito: feitos.feito(i) }))} passo={etapa} aoPasso={setEtapa} visor={visor} painel={<>{tut.cartao}{etapa === 1 && toque.painel}{etapa === 1 && tut.guia}{painel}</>} rodape={rodape} acoesExtras={tut.botao} aoTeclaT={tut.alternar} recomecar={{ aplicar: a.restaurar, desfazer: a.desfazer }}
    desfazer={a.desfazer} refazer={a.refazer} podeDesfazer={a.podeDesfazer} podeRefazer={a.podeRefazer} pontos={pontosVoltar} />{tut.dialogo}</EscalaTamanhoCtx.Provider>
}
