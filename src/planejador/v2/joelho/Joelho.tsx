import { checklistJoelho } from '../checklist/plano'
import { SEM_REFERENCIA } from '../laudo/referencias'
import { comReferencia, linhasReferencia } from '../linhasReferencia'
import { direcaoHka, textoHka } from './eixo'
import { useEscalaDoArquivo } from '../calibrarImagem'
/**
 * Joelho na v2: panorâmica real em carga → eixo do membro → cortes da ATJ. Só interface: os números vêm de
 * nucleo/membro (avaliarAlinhamento) e nucleo/atj (planejarATJ), com o caso de modulos/casoPanoramica.
 */
import { useEstadoSessao } from '../salvos'
import { avisoMargem, cartaoErro, incertezaDuasPontas } from '../calibracao'
import { useMemo, useState } from 'react'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { avaliarAlinhamento, type MarcosMembro } from '../../nucleo/membro'
import { cortesProntuario } from './cortesProntuario'
import { planejarATJ, type Filosofia } from '../../nucleo/atj'
import { CASOS, type Caso, type ChaveM } from '../../modulos/casoPanoramica'
import { lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, RESUMO_MARCAR, semMarcos, useToqueProprio } from '../sugestao'
import { exportarPng, type FormatoLaudo, relatorioDoPng } from '../exportar'
import { useArraste } from '../../modulos/ui'
import { PANORAMICA, useEtapasMedidas } from '../etapasMedidas'
import { diferencasMedidas, distanciasAoGabarito } from '../ensino/porMarco'
import { BotaoProva, fraseProva, resumoProva, LegendaGabarito, PontoGabarito, posto, ResultadoProva, useProva } from '../ensino/Prova'
import type { Medida } from '../Tela'
import { nomeMarco } from '../../modulos/nomesMarcos'
import { Cartoes, Instrucao, Passo, Seg, Tela, Termo, useFeitos } from '../Tela'
import { Laudo, linhasDoLaudo, textoDoLaudo } from '../laudo/Laudo'
import { Etiqueta, Marco, Traco, VisorSvg, type Regiao } from '../VisorSvg'
import { Icone } from '../icones'
import { EvidenciaATJ, EvidenciaEixo } from './EvidenciaJoelho'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteJoelho } from '../tutorial/fontes'
import { COR, CREDITO, DICA_J, casoProprio, f1, fs, focoJoelho, focoMedida, linhaLonga } from './comum'
import { useJoelhoAP } from '../motor/useJoelhoAP'

const PASSOS = ['Calibrar', 'Marcar', 'Plano', 'Conferir']
const FIL: { v: Filosofia; r: string }[] = [{ v: 'mecanico', r: 'Mecânico' }, { v: 'anatomico', r: 'Anatômico' }, { v: 'cinematico', r: 'Cinemático' }, { v: 'cinematico-restrito', r: 'Restrito' }]
const DICA_FIL: Record<Filosofia, string> = {
  mecanico: 'Cortes perpendiculares aos eixos mecânicos: membro reto (180°).',
  anatomico: 'Linha articular com 3° de varo em relação ao eixo do membro, membro reto.',
  cinematico: 'Usa as linhas articulares marcadas. O desgaste pode afastá-las da anatomia original.',
  'cinematico-restrito': 'Limita cada osso a ±5° e o membro a ±3°. Preserva a anatomia femoral quando possível.',
}

export function Joelho() {
  const [rx, setRx] = useState<RxPropria | null>(null)
  const caso = useMemo(() => (rx ? casoProprio(CASOS[0], rx) : CASOS[0]), [rx])
  return <JoelhoTela key={rx?.url ?? 'caso'} caso={caso} propria={!!rx} mmDicom={rx?.dicomCalibradoNoPaciente ? rx.mmPorPx : undefined} incidencia={rx?.incidencia} aoAbrir={async (f) => setRx(await lerRadiografia(f))} />
}

// ordem do guia "Como marcar": quadril, joelho, tornozelo
const ORDEM_MARCAR_JOELHO: ChaveM[] = ['quadril', 'condiloMedial', 'condiloLateral', 'joelhoFemur', 'planaltoMedial', 'planaltoLateral', 'joelhoTibia', 'tornozelo']

export function JoelhoTela({ caso, propria, mmDicom, incidencia, aoAbrir }: { caso: Caso; propria: boolean; mmDicom?: number; incidencia?: RxPropria['incidencia']; aoAbrir: (f: File) => Promise<void> }) {
  const lado = 'D'
  const [passo, setPasso] = useState(propria ? 0 : 3)
  const escala = useEscalaDoArquivo(() => setPasso(1), mmDicom)
  const semMm = !!propria && !escala.mm
  // radiografia própria: os 8 pontos do exemplo são só sugestão até a pessoa pôr cada um
  const a0 = useArraste<ChaveM>(caso.lados[lado]!, propria ? undefined : `v2:joelho:${caso.id}:${lado}`, propria)
  const idsMarcar = ORDEM_MARCAR_JOELHO.filter(c => caso.lados[lado]![c])
  const incompativel = propria && incidencia !== undefined && incidencia !== 'nao-sei' && incidencia !== 'ap'
  const faltamMarcar = a0.faltam(idsMarcar), pronto = !incompativel && faltamMarcar.length === 0
  const medidaAtual = useEtapasMedidas(PANORAMICA, a0, propria, incompativel)
  const auto = useJoelhoAP(propria && !incompativel ? { url: caso.arquivo, w: caso.largura, h: caso.altura } : null,
    'panoramica', a0.postos, medidaAtual.falta, (id, p) => a0.por({ [id]: p }))
  const sugeridos: Partial<Record<ChaveM, Vec>> = auto.sugestoes
  const { pontosVoltar } = medidaAtual
  const toque = useToqueProprio<ChaveM>({ ativo: propria && passo === 1 && !incompativel, ids: medidaAtual.ids, numero: medidaAtual.numero, cor: medidaAtual.cor, postos: a0.postos, por: a0.por, nome: nomeMarco, largura: caso.largura, altura: caso.altura , vista: 'de frente (AP)' })
  const avisoMarcar = incompativel ? <p role="alert" className="v-aviso">Abra uma panorâmica frontal isolada do membro para medir o eixo.</p> : !pronto && <AvisoMarcar faltam={faltamMarcar.length} total={idsMarcar.length} />
  // modo prova: os 8 pontos somem e a pessoa marca sozinha; o gabarito é a marcação do exemplo
  const gabarito = caso.lados[lado]!
  const chavesProva = useMemo(() => Object.keys(gabarito) as ChaveM[], [gabarito])
  const prova = useProva(a0.p, chavesProva)
  const a = prova.ativa ? prova.b : a0
  const emProva = prova.ativa
  const tudoPosto = !emProva || prova.faltam.length === 0
  const feitos = useFeitos()
  const [cortes, setCortes] = useEstadoSessao(propria ? undefined : `v2:joelho:${caso.id}:${lado}:cortes`, { fil: 'mecanico' as Filosofia, espF: 9, espT: 10 })
  const fil = FIL.find((f) => f.v === cortes.fil)?.v ?? 'mecanico'
  const espessura = (n: number, padrao: number) => Number.isInteger(n) && n >= 4 && n <= 14 ? n : padrao
  const espF = espessura(cortes.espF, 9), espT = espessura(cortes.espT, 10)
  const setFil = (fil: Filosofia) => setCortes({ fil, espF, espT })
  const setEspF = (espF: number) => setCortes({ fil, espF, espT })
  const setEspT = (espT: number) => setCortes({ fil, espF, espT })
  const mmPx = escala.mm ?? (caso.regua ? caso.regua.mm / dist(caso.regua.a, caso.regua.b) : caso.mmPorPxPadrao)
  // na prova, enquanto falta marco, as contas usam os pontos de fora da prova (nada disso aparece até tudo estar posto)
  const m = (tudoPosto ? a.p : a0.p) as MarcosMembro
  // ideia 9: falta de margem (centro do quadril com a cabeça de ~25 mm de raio; tornozelo com ~15 mm de tálus abaixo)
  const margem = semMm || (propria && !pronto) ? null : avisoMargem([{ nome: 'o centro do quadril', p: m.quadril, alemMm: 25 }, { nome: 'o centro do tornozelo', p: m.tornozelo, alemMm: 15 }], caso.largura, caso.altura, mmPx)
  const al = useMemo(() => avaliarAlinhamento(m, semMm ? undefined : mmPx), [a.p, mmPx, semMm]) // eslint-disable-line react-hooks/exhaustive-deps
  const plano = useMemo(() => planejarATJ(m, { filosofia: fil, espessuraFemoralDistalMm: espF, espessuraTibialMm: espT }, mmPx), [a.p, fil, espF, espT, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const joelho = m.joelhoTibia ?? m.joelhoFemur
  const [selecionado, selecionar] = useState<ChaveM>()
  const ativo = passo === 1 && !emProva && (!propria || pronto) && selecionado && medidaAtual.ids.includes(selecionado) ? selecionado : undefined
  const foco: Regiao | undefined = ativo ? focoMedida(m, [m[ativo] ?? joelho]) : pronto && passo >= 3 ? focoJoelho(m) : undefined
  // tutorial "Como marcar" (P3): os 8 pontos do caso pronto; na radiografia própria, o guia ao lado
  const fonteTut = useMemo(() => fonteJoelho(CASOS[0], lado), [])
  const tut = useTutorial(fonteTut, { passo, propria, ...(passo === 1 && !emProva && medidaAtual.guia), rotMedir: propria ? 'Marcar a minha' : 'Fazer a prova', aoMedir: () => { setPasso(1); if (!propria) prova.comecar() } })

  const cena = (k: number) => {
    if (passo === 1 && !emProva) return <><image href={caso.arquivo} x={0} y={0} width={caso.largura} height={caso.altura} />{medidaAtual.cena(k, sugeridos)}</>
    const proj = (p: Vec, c: { a: Vec; b: Vec }) => { const d = unit(sub(c.b, c.a)); const t = (p.x - c.a.x) * d.x + (p.y - c.a.y) * d.y; return soma(c.a, esc(d, t)) }
    const fM = proj(m.condiloMedial, plano.femur), fL = proj(m.condiloLateral, plano.femur), tM = proj(m.planaltoMedial, plano.tibia), tL = proj(m.planaltoLateral, plano.tibia)
    const mostrarRotulos = Math.abs(tL.x - tM.x) / k > 60
    const medialDir = m.condiloMedial.x > m.condiloLateral.x ? 1 : -1
    return <>
      <image href={caso.arquivo} x={0} y={0} width={caso.largura} height={caso.altura} />
      {propria && passo === 0 && escala.desenho(k)}
      {passo === 0 && caso.regua && <>
        <Traco a={caso.regua.a} b={caso.regua.b} k={k} cor="var(--m-calib)" larg={3} />
        <Marco p={caso.regua.a} k={k} cor="var(--m-calib)" nome="régua, ponta 1" onDown={() => {}} />
        <Marco p={caso.regua.b} k={k} cor="var(--m-calib)" nome="régua, ponta 2" onDown={() => {}} />
        <Etiqueta referencia="sem" p={vec(caso.regua.a.x - 70 * k, (caso.regua.a.y + caso.regua.b.y) / 2)} k={k} cor="var(--m-calib)">{caso.regua.mm} mm</Etiqueta>
      </>}
      {passo >= 1 && tudoPosto && <g>
        {passo >= 2 && pronto && <Traco a={m.quadril} b={m.tornozelo} k={k} cor={COR.carga} larg={2} />}
        {toque.ok('quadril', 'joelhoFemur') && <Traco a={m.quadril} b={m.joelhoFemur} k={k} cor={COR.eixo} tracejado />}
        {toque.ok(m.joelhoTibia ? 'joelhoTibia' : 'joelhoFemur', 'tornozelo') && <Traco a={joelho} b={m.tornozelo} k={k} cor={COR.eixo} tracejado />}
        {toque.ok('condiloMedial', 'condiloLateral') && linhaLonga(m.condiloMedial, m.condiloLateral, 14, k, COR.articular)}
        {toque.ok('planaltoMedial', 'planaltoLateral') && linhaLonga(m.planaltoMedial, m.planaltoLateral, 14, k, COR.articular)}
      </g>}
      {passo === 3 && pronto && !semMm && <>
        <polygon points={[m.condiloMedial, m.condiloLateral, fL, fM].map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(244,207,124,.32)" style={{ pointerEvents: 'none' }} />
        <polygon points={[m.planaltoMedial, m.planaltoLateral, tL, tM].map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(244,207,124,.32)" style={{ pointerEvents: 'none' }} />
        <Traco a={plano.femur.a} b={plano.femur.b} k={k} cor={COR.corte} larg={2.2} />
        <Traco a={plano.tibia.a} b={plano.tibia.b} k={k} cor={COR.corte} larg={2.2} />
        {mostrarRotulos && <>
        <Etiqueta referencia="sem" fim={medialDir < 0} p={vec(fM.x + medialDir * 8 * k, fM.y - 36 * k)} k={k}>M {f1(plano.femur.ressecaoMedialMm)}</Etiqueta>
        <Etiqueta referencia="sem" fim={medialDir > 0} p={vec(fL.x - medialDir * 8 * k, fL.y - 36 * k)} k={k}>L {f1(plano.femur.ressecaoLateralMm)}</Etiqueta>
        <Etiqueta referencia="sem" fim={medialDir < 0} p={vec(tM.x + medialDir * 8 * k, tM.y + 18 * k)} k={k}>M {plano.tibia.ressecaoMedialMm < 0 ? `defeito ${f1(-plano.tibia.ressecaoMedialMm)}` : f1(plano.tibia.ressecaoMedialMm)}</Etiqueta>
        <Etiqueta referencia="sem" fim={medialDir > 0} p={vec(tL.x - medialDir * 8 * k, tL.y + 18 * k)} k={k}>L {f1(plano.tibia.ressecaoLateralMm)}</Etiqueta>
        </>}
      </>}
      {passo >= 1 && (Object.keys(a.p) as ChaveM[]).filter((c) => posto(a.p[c]) && (emProva || toque.mostra(c))).map((c) => (
        <g key={c}><Marco n={passo === 1 && !emProva ? idsMarcar.indexOf(c) + 1 : undefined} p={a.p[c]} k={k} cor={c.startsWith('joelho') ? COR.eixo : COR.marco} nome={nomeMarco(c)} onDown={(ev) => { toque.pegar(); a.pegar(c)(ev) }} aoTeclado={a.teclar(c)} ativo={(a0.alvo ?? ativo) === c}
          apagado={passo === 3 && (c === 'quadril' || c === 'tornozelo')} rotulo={passo === 1 && (c === 'quadril' || c === 'tornozelo') ? (c === 'quadril' ? 'quadril' : 'tornozelo') : undefined} rotuloEsq={a.p[c].x > caso.largura * 0.5} rotuloAbaixo={a.p[c].y < caso.altura * 0.12} /></g>
      ))}
      {prova.fase === 'gabarito' && passo === 1 && chavesProva.map((c) => <PontoGabarito key={`g-${c}`} g={gabarito[c]} sua={a.p[c]} k={k} />)}
    </>
  }

  const selo = <span className={`v-selo v-selo-escala${escala.mm || caso.regua ? '' : ' alerta'}`}><i />{propria ? escala.resumo : caso.regua ? `${fs(mmPx, 2)} mm/px · régua da imagem · ${SEM_REFERENCIA}` : 'Escala de exemplo, não medida'}</span>
  const visor = (
    <VisorSvg largura={caso.largura} altura={caso.altura} foco={foco} enquadrarPasso={ativo ?? String(passo)} cena={cena} aoMover={a.mover} aoSoltar={() => { toque.soltar(); a.soltar() }} aoCancelar={a.cancelar}
      somenteFundo={passo === 1 && !emProva} aoTocar={propria && !incompativel && passo === 0 ? escala.tocar : prova.fase === 'marcando' && passo === 1 ? (p) => { prova.tocar(p) } : !emProva && a0.alvo ? (p) => { a0.colocarAlvo(p, caso) } : toque.aoTocar}
      lupa={passo >= 1 && (!propria || pronto) ? { regiao: focoJoelho(tudoPosto ? m : gabarito as MarcosMembro), titulo: 'Joelho ampliado', legenda: passo === 1 && !emProva ? medidaAtual.ids.map((c, i) => `${i + 1}. ${nomeMarco(c)}`).join(' · ') : undefined } : undefined}
      sobre={<>{toque.aviso}{selo}{prova.fase === 'gabarito' && passo === 1 && <LegendaGabarito />}{passo === 1 && !emProva && medidaAtual.dockCom(auto)}<span className="v-credito">{propria ? 'Sua radiografia' : CREDITO}</span></>} />
  )

  const cpak = `${al.cpak.tipo}`
  const cartoesLaudo = [
      { rot: 'HKA', val: f1(al.desvioHka), un: '°', ajuda: { id: 'hka' } }, ...(semMm ? [] : [{ rot: 'MAD', val: al.madMm !== undefined ? f1(al.madMm) : '—', un: 'mm', ajuda: { id: 'mad' } }]),
      { rot: 'Linha de carga', val: f1(al.wblPct), un: '%', ajuda: { id: 'wbl' } }, { rot: 'mLDFA', val: f1(al.mLDFA), un: '°', ajuda: { id: 'mldfa' } },
      { rot: 'MPTA', val: f1(al.mMPTA), un: '°', ajuda: { id: 'mpta' } }, { rot: 'JLCA', val: f1(al.JLCA), un: '°', ajuda: { id: 'jlca' } },
      { rot: 'CPAK', val: cpak, nota: al.cpak.faixaAHKA, ajuda: { id: 'cpak' } },
    ]
  let painel: React.ReactNode
  if (passo === 0 && propria) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase="Escolha uma referência de tamanho na radiografia." />
    {incompativel ? avisoMarcar : escala.painel}
  </>
  else if (passo === 0) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={caso.regua ? 'A régua da própria radiografia já dá a escala. Confira as pontas.' : 'Sem régua nesta imagem: a escala é de exemplo, não medida. Os ângulos não dependem dela.'} />
    <Cartoes itens={[{ rot: 'Escala', val: fs(mmPx, 2), un: 'mm/px', destaque: !!caso.regua, nota: caso.regua ? `régua de ${caso.regua.mm} mm` : 'de exemplo, não medida' },
      ...(caso.regua ? [cartaoErro(incertezaDuasPontas(caso.regua.a, caso.regua.b, caso.regua.mm))] : [])]} />
    {margem && <p className="v-aviso">{margem} <span className="v-semfonte">regra do modelo educacional, sem fonte</span></p>}
  </>
  else if (passo === 1 && emProva) {
    const comparar = (x: ReturnType<typeof avaliarAlinhamento>): Medida[] => [
      { rot: 'Eixo do membro', faixa: 'hka-interno', val: f1(x.hka180), un: '°' }, { rot: 'Desvio do eixo', faixa: 'mad', val: x.madMm !== undefined ? f1(x.madMm) : '—', un: 'mm' },
      { rot: 'Linha de carga', faixa: 'wbl', val: f1(x.wblPct), un: '%' }, { rot: 'mLDFA', faixa: 'mldfa', val: f1(x.mLDFA), un: '°' }, { rot: 'mMPTA', faixa: 'mpta', val: f1(x.mMPTA), un: '°' }, { rot: 'JLCA', faixa: 'jlca', val: f1(x.JLCA), un: '°' }]
    painel = <>
      <Instrucao n={2} titulo="Modo prova" frase={fraseProva(prova.fase, prova.faltam[0] && nomeMarco(prova.faltam[0]))} />
      {prova.fase === 'gabarito' && <ResultadoProva chave="joelho" distancias={distanciasAoGabarito(a.p, gabarito, mmPx)} nomeDe={(k) => nomeMarco(k as ChaveM)} escalaExemplo={!escala.mm && !caso.regua}
        difs={diferencasMedidas(comparar(al), comparar(avaliarAlinhamento(gabarito as MarcosMembro, mmPx)))} />}
      <button type="button" className="v-btn borda largo" onClick={prova.sair}>Sair da prova</button>
    </>
  }
  else if (passo === 1) painel = <>
    {medidaAtual.painel}
    <p className="v-nota">Escolha um ponto da medida para enquadrar a região.</p>
    {(!propria || pronto) && <div role="group" aria-label="Pontos da panorâmica" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
      {medidaAtual.ids.map((c) => <button key={c} type="button" className="v-btn borda" aria-pressed={ativo === c} onClick={() => selecionar(ativo === c ? undefined : c)}>{medidaAtual.numero(c)}. {nomeMarco(c)}</button>)}
    </div>}
    {auto.painel(pronto)}
    {avisoMarcar}
    <EvidenciaEixo />
    <Cartoes itens={(pronto ? (x: Medida[]) => x : semMarcos)([{ rot: <Termo t="HKA" dica={DICA_J.hka} />, faixa: 'hka-interno', val: `${f1(al.hka180)}°`, destaque: true, nota: direcaoHka(al.hka180) }])} />
    {margem && <p className="v-aviso">{margem} <span className="v-semfonte">regra do modelo educacional, sem fonte</span></p>}
    {!propria && <BotaoProva aoComecar={prova.comecar} />}
  </>
  else if (passo === 2) painel = <>
    <Instrucao n={3} titulo="Plano" frase="HKA de 180° é neutro. Abaixo é varo e acima é valgo. A linha cheia mostra a carga." />
    {avisoMarcar}
    {pronto && <p className="v-nota">Confira o CPAK perto dos limites. Dois leitores discordaram em 20% dos casos (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12602010/" target="_blank" rel="noreferrer">Wynell-Mayow, fig. 7</a>).</p>}
    {pronto && <Laudo chave="joelho" escalaExemplo={!escala.mm && !caso.regua} cartoes={cartoesLaudo} />}
  </>
  else if (semMm) painel = <>
    <Instrucao n={4} titulo="Conferir" frase="Os cortes precisam de uma referência de tamanho." />
    {escala.aviso}
    <button type="button" className="v-btn borda largo" onClick={() => setPasso(0)}>Voltar a Calibrar</button>
  </>
  else painel = <>
    <Instrucao n={4} titulo="Conferir" frase="Escolha a filosofia e confira a prótese: as linhas vermelhas são os cortes." />
    <div className="v-bloco"><h3>Filosofia</h3>
      <Seg rotulo="Filosofia de alinhamento" grade opcoes={FIL.map((x) => ({ v: x.v, r: x.r }))} valor={fil} aoMudar={setFil} />
      <p className="v-nota">{DICA_FIL[fil]}</p>
    </div>
    {avisoMarcar}
    {pronto && plano.tibia.ressecaoMedialMm < 0 && <p className="v-aviso" role="status">
      <b>Defeito tibial medial de {f1(-plano.tibia.ressecaoMedialMm)} mm.</b> Falta osso nesse ponto. Confira o corte e a escala.
    </p>}
    {pronto && <Cartoes itens={[
      { rot: 'HKA depois', faixa: 'hka-interno', val: `${f1(plano.hkaPrevisto)}°`, destaque: true, nota: direcaoHka(plano.hkaPrevisto) },
      ...([['Fêmur medial', plano.femur.ressecaoMedialMm], ['Fêmur lateral', plano.femur.ressecaoLateralMm], ['Tíbia medial', plano.tibia.ressecaoMedialMm], ['Tíbia lateral', plano.tibia.ressecaoLateralMm]] as [string, number][])
        .map(([rot, v]) => ({ rot, val: f1(Math.abs(v)), un: 'mm', nota: v < 0 ? 'defeito a preencher' : 'ressecção' })),
    ]} />}
    {pronto && <EvidenciaATJ plano={plano} />}
    <div className="v-bloco"><h3>Espessura do corte</h3>
      <Passo rot="Fêmur distal" val={`${espF} mm`} menos={() => setEspF(Math.max(4, espF - 1))} mais={() => setEspF(Math.min(14, espF + 1))} />
      <Passo rot="Tíbia" val={`${espT} mm`} menos={() => setEspT(Math.max(4, espT - 1))} mais={() => setEspT(Math.min(14, espT + 1))} />
    </div>
    {pronto && plano.alertas.length > 0 && <details className="v-mais"><summary>Avisos ({plano.alertas.length})</summary><div><ul className="v-nota" style={{ paddingLeft: 18, margin: 0 }}>{plano.alertas.map((x) => <li key={x}>{x}</li>)}</ul></div></details>}
  </>

  const rodape = passo === 1 && !emProva && medidaAtual.avancar ? medidaAtual.avancar : propria && passo === 0 ? null : emProva && passo === 1
    ? (prova.fase === 'marcando'
      ? <button type="button" className="v-btn primario" disabled={prova.faltam.length > 0} onClick={prova.gabarito}>Ver gabarito</button>
      : <button type="button" className="v-btn primario" onClick={prova.comecar}>Tentar de novo</button>)
    : passo < 3
    ? <button type="button" className="v-btn primario" onClick={() => { feitos.marcar(passo); setPasso(passo + 1) }}>{PASSOS[passo + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn borda" href="#/osteotomia">Próximo: Osteotomia da tíbia<Icone nome="seta" tam={18} /></a>
  const dadosPng = (): Parameters<typeof exportarPng>[0] => ({ largura: caso.largura, altura: caso.altura, cena, nome: 'planejamento-joelho', credito: `Imagem: ${propria ? 'sua radiografia' : CREDITO}`,
    cores: { 'Eixo do membro': COR.eixo, 'Membro depois': COR.eixo, MAD: COR.carga, mLDFA: COR.articular, MPTA: COR.articular, JLCA: COR.articular, 'Linha de carga': COR.carga, Ressecção: COR.corte, Componentes: COR.molde, Escala: COR.calib },
    linhas: [`OrtoQuestões Planejador · Joelho · ${PASSOS[passo].toLowerCase()}${passo === 3 ? ` (${FIL.find((x) => x.v === fil)!.r.toLowerCase()})` : ''} · uso educacional`,
      ...(pronto ? linhasReferencia('joelho', [
        { rot: 'Eixo do membro', id: 'hka-interno', val: f1(al.hka180), un: '°' },
        ...cartoesLaudo.filter(m => m.ajuda.id !== 'hka'),
      ], !escala.mm && !caso.regua) : [RESUMO_MARCAR]),
      ...(passo === 3 && pronto && !semMm ? [
        comReferencia(`Componentes do plano: fêmur distal ${espF} mm, tíbia ${espT} mm`, 'joelho'),
        comReferencia(`HKA depois ${textoHka(plano.hkaPrevisto)}`, 'joelho', { id: 'hka-interno' }),
        comReferencia(`Ressecção femoral M ${f1(plano.femur.ressecaoMedialMm)} / L ${f1(plano.femur.ressecaoLateralMm)} mm`, 'joelho'),
        comReferencia(`Ressecção tibial M ${f1(plano.tibia.ressecaoMedialMm)} / L ${f1(plano.tibia.ressecaoLateralMm)} mm`, 'joelho'),
      ] : []),
      propria ? escala.resumo : caso.regua ? comReferencia(`Escala ${fs(mmPx, 2)} mm/px (régua da imagem)`, 'joelho') : 'Escala de exemplo, não medida',
      ...(pronto && passo === 3 ? linhasDoLaudo('joelho', cartoesLaudo, !escala.mm && !caso.regua, false) : [])] })
  const exportar = (f?: FormatoLaudo) => exportarPng(dadosPng(), f)
  // prontuário: o laudo do eixo e, no último passo, o plano de ressecção da filosofia escolhida
  const extrasPront = pronto && !semMm && passo === 3 ? cortesProntuario(plano, FIL.find((x) => x.v === fil)!.r, true) : undefined
  const textoPront = () => textoDoLaudo('joelho', cartoesLaudo, !escala.mm && !caso.regua, { incidencia: 'panorâmica em carga', extras: extrasPront })
  return <><Tela
    qualidade={propria ? { incidencia, largura: caso.largura, altura: caso.altura, escala: semMm ? 'sem' : 'medida',
      pontos: Array.from(a0.postos, k => a0.p[k]) } : undefined}
    checklist={!semMm && passo === 3 && pronto && !emProva ? () => checklistJoelho(!!escala.mm || !!caso.regua, espF, espT) : undefined}
      prontuario={emProva || !pronto ? undefined : { texto: textoPront, botao: passo === 3 }} exemplo={!emProva && !propria && passo > 0 && !feitos.feito(passo - 1)} rota="joelho" resumo={propria && (semMm || passo === 0) ? escala.resumo : emProva && passo === 1 ? resumoProva(prova.fase, prova.faltam.length, chavesProva.length, prova.fase === 'gabarito' ? distanciasAoGabarito(a.p, gabarito, mmPx) : undefined) : passo === 0 ? comReferencia(`Escala ${fs(mmPx, 2)} mm/px`, 'joelho') : !pronto ? RESUMO_MARCAR : comReferencia(passo === 3 ? `Membro depois ${f1(plano.hkaPrevisto)}° · antes ${f1(al.hka180)}°` : `Eixo do membro ${f1(al.hka180)}° (${al.desvioHka < -0.5 ? 'varo' : al.desvioHka > 0.5 ? 'valgo' : 'neutro'})`, 'joelho', { id: 'hka-interno', un: '°' })} tituloProprio={propria ? 'Sua radiografia' : undefined} exportar={incompativel || !tudoPosto ? undefined : [{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: () => relatorioDoPng(dadosPng()) }]} abrirArquivo={aoAbrir} passos={PASSOS.map((r, i) => ({ rot: r, feito: feitos.feito(i) }))} passo={passo} aoPasso={(i) => { if (i !== passo) prova.sair(); setPasso(i) }} visor={visor} painel={<>{!emProva && tut.cartao}{passo === 1 && !emProva && toque.painel}{passo === 1 && !emProva && tut.guia}{painel}</>} rodape={rodape}
    desfazer={a.desfazer} refazer={a.refazer} podeDesfazer={a.podeDesfazer} podeRefazer={a.podeRefazer} pontos={emProva ? undefined : pontosVoltar} recomecar={{ aplicar: a.restaurar, desfazer: a.desfazer }} acoesExtras={tut.botao} aoTeclaT={tut.alternar} />
    {tut.dialogo}</>
}
