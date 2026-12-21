import { checklistJoelho } from '../checklist/plano'
import { SEM_REFERENCIA } from '../laudo/referencias'
import { comReferencia, linhasReferencia } from '../linhasReferencia'
import { direcaoHka, textoHka, valgoAnatomico } from './eixo'
import { useEscalaDoArquivo } from '../calibrarImagem'
/**
 * Joelho em radiografia curta (AP com carga, sem quadril nem tornozelo) na v2. Só interface: os números vêm de
 * nucleo/membro (marcosDeFilmeCurto, avaliarAlinhamento) e nucleo/atj (planejarATJ); o caso, de
 * modulos/casoJoelhoCurto. HKA e mLDFA são estimativas pelo ângulo valgo (VCA), como no módulo anterior.
 */
import { useMemo, useState } from 'react'
import { esc, soma, sub, unit, type Vec } from '../../nucleo/geometria'
import { avaliarAlinhamento, marcosDeFilmeCurto, type MarcosFilmeCurto } from '../../nucleo/membro'
import { cortesProntuario } from './cortesProntuario'
import { planejarATJ, type Filosofia } from '../../nucleo/atj'
import { CREDITO_RX, ESCALA_RX, IMG_RX, MARCOS_RX } from '../../modulos/casoJoelhoCurto'
import { escalarPontos, lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, RESUMO_MARCAR, semMarcos, useToqueProprio } from '../sugestao'
import { exportarPng, type FormatoLaudo, relatorioDoPng } from '../exportar'
import { medidasEmTexto } from '../laudo/Laudo'
import { textoProntuarioGenerico } from '../laudo/prontuario'
import { useArraste, useNumeroSessao } from '../../modulos/ui'
import { nomeMarco } from '../../modulos/nomesMarcos'
import { ativo } from '../../ativos'
import { Cartoes, Instrucao, Passo, Seg, Tela, Termo, useFeitos, type Medida } from '../Tela'
import { Marco, Traco, VisorSvg } from '../VisorSvg'
import { EvidenciaATJ } from './EvidenciaJoelho'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteDeEtapas } from '../tutorial/fontes'
import { Icone } from '../icones'
import { COR, DICA_J, f1, fs, focoJoelho, linhaLonga } from './comum'
import { useJoelhoAP } from '../motor/useJoelhoAP'
import { CURTO, useEtapasMedidas } from '../etapasMedidas'

type Ch = keyof MarcosFilmeCurto
// ordem do guia "Como marcar": fêmur, joelho, tíbia
const PASSOS = ['Calibrar', 'Marcar', 'Plano', 'Conferir']
const FIL: { v: Filosofia; r: string }[] = [{ v: 'mecanico', r: 'Mecânico' }, { v: 'cinematico', r: 'Cinemático' }, { v: 'cinematico-restrito', r: 'Restrito' }]
const CREDITO = 'RX: Ptrump16, Wikimedia Commons, CC BY-SA 4.0'
const DICA = {
  vca: 'Ângulo entre o eixo anatômico e o mecânico do fêmur. Sem o quadril na imagem, o eixo mecânico sai dele.',
  afta: 'Ângulo entre os eixos anatômicos do fêmur e da tíbia.',
  aldfa: 'Ângulo lateral entre o eixo anatômico do fêmur (o terço distal que aparece) e a linha dos côndilos.',
}

export function Curto() {
  const [rx, setRx] = useState<RxPropria | null>(null)
  return <CurtoTela key={rx?.url ?? 'caso'} rx={rx} aoAbrir={async (f) => setRx(await lerRadiografia(f))} />
}

export function CurtoTela({ rx, aoAbrir }: { rx: RxPropria | null; aoAbrir: (f: File) => Promise<void> }) {
  const L = rx?.w ?? IMG_RX.largura, A = rx?.h ?? IMG_RX.altura
  const inicial = useMemo(() => (rx ? escalarPontos(MARCOS_RX, rx.w / IMG_RX.largura, rx.h / IMG_RX.altura) : MARCOS_RX), [rx])
  // radiografia própria: os 10 pontos do exemplo são só sugestão até a pessoa pôr cada um
  const a = useArraste<Ch>(inicial, rx ? undefined : 'v2:joelho-curto:marcos', !!rx)
  const idsMarcar = Object.keys(MARCOS_RX) as Ch[]
  const incompativel = !!rx?.incidencia && rx.incidencia !== 'ap' && rx.incidencia !== 'nao-sei'
  const faltamMarcar = a.faltam(idsMarcar), pronto = !incompativel && faltamMarcar.length === 0
  const avisoMarcar = incompativel ? <p role="alert" className="v-aviso">Abra uma AP de um joelho para marcar.</p> : !pronto && <AvisoMarcar faltam={faltamMarcar.length} total={idsMarcar.length} />
  const ver = pronto ? (x: Medida[]) => x : semMarcos
  const escala0 = rx ? (rx.mmPorPx ?? ESCALA_RX * Math.sqrt((IMG_RX.largura * IMG_RX.altura) / (rx.w * rx.h))) : ESCALA_RX
  const [mmBruto, setMmPx] = useNumeroSessao(rx ? undefined : 'v2:joelho-curto:escala', escala0)
  const [vca, setVca] = useNumeroSessao(rx ? 'v2:joelho-curto:propria:vca' : 'v2:joelho-curto:vca', 6)
  const [passo, setPasso] = useState(rx ? 0 : 3)
  const escala = useEscalaDoArquivo(() => setPasso(1), rx?.dicomCalibradoNoPaciente ? rx.mmPorPx : undefined)
  const semMm = !!rx && !escala.mm
  const mmPx = escala.mm ?? (Number.isFinite(mmBruto) && mmBruto > 0 ? mmBruto : escala0)
  const medidaAtual = useEtapasMedidas(CURTO, a, !!rx, incompativel)
  const auto = useJoelhoAP(incompativel ? null : rx,
    'curto', a.postos, medidaAtual.falta, (id, p) => { if (id === 'joelhoFemur' || id === 'joelhoTibia') a.por({ [id]: p }) })
  const sugeridos: Partial<Record<Ch, Vec>> = auto.sugestoes
  const { pontosVoltar } = medidaAtual
  const toque = useToqueProprio<Ch>({ ativo: !!rx && passo === 1 && !incompativel, ids: medidaAtual.ids, numero: medidaAtual.numero, cor: medidaAtual.cor, postos: a.postos, por: a.por, nome: nomeMarco, largura: L, altura: A , vista: 'de frente (AP)' })
  const feitos = useFeitos()
  const [fil, setFil] = useState<Filosofia>('mecanico')
  const m = useMemo(() => marcosDeFilmeCurto(a.p, vca), [a.p, vca])
  const al = useMemo(() => avaliarAlinhamento(m, mmPx), [m, mmPx])
  const espF = 9, espT = 10
  const plano = useMemo(() => planejarATJ(m, { filosofia: fil, espessuraFemoralDistalMm: espF, espessuraTibialMm: espT }, mmPx), [m, fil, mmPx])
  const foco = passo === 3 ? focoJoelho(m) : undefined
  const dicom = !!rx?.mmPorPx

  const cena = (k: number) => {
    if (passo === 1) return <><image href={rx?.url ?? ativo(IMG_RX.url)} x={0} y={0} width={L} height={A} />{medidaAtual.cena(k, sugeridos)}</>
    const proj = (p: Vec, c: { a: Vec; b: Vec }) => { const d = unit(sub(c.b, c.a)); const t = (p.x - c.a.x) * d.x + (p.y - c.a.y) * d.y; return soma(c.a, esc(d, t)) }
    const fM = proj(a.p.condiloMedial, plano.femur), fL = proj(a.p.condiloLateral, plano.femur), tM = proj(a.p.planaltoMedial, plano.tibia), tL = proj(a.p.planaltoLateral, plano.tibia)
    return <>
      <image href={rx?.url ?? ativo(IMG_RX.url)} x={0} y={0} width={L} height={A} />
      {rx && passo === 0 && escala.desenho(k)}
      {passo >= 1 && <g>
        {toque.ok('femurDiafiseDistal', 'femurDiafiseProximal') && linhaLonga(a.p.femurDiafiseDistal, a.p.femurDiafiseProximal, 300, k, '#e8ecea')}
        {toque.ok('tibiaDiafiseProximal', 'tibiaDiafiseDistal') && linhaLonga(a.p.tibiaDiafiseProximal, a.p.tibiaDiafiseDistal, 300, k, '#e8ecea')}
        {passo >= 2 && pronto && <Traco a={m.joelhoFemur} b={m.quadril} k={k} cor={COR.eixo} tracejado />}
        {toque.ok('condiloMedial', 'condiloLateral') && linhaLonga(a.p.condiloMedial, a.p.condiloLateral, 20, k, COR.articular)}
        {toque.ok('planaltoMedial', 'planaltoLateral') && linhaLonga(a.p.planaltoMedial, a.p.planaltoLateral, 20, k, COR.articular)}
      </g>}
      {passo === 3 && pronto && !semMm && <>
        <polygon points={[a.p.condiloMedial, a.p.condiloLateral, fL, fM].map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(244,207,124,.32)" style={{ pointerEvents: 'none' }} />
        <polygon points={[a.p.planaltoMedial, a.p.planaltoLateral, tL, tM].map((p) => `${p.x},${p.y}`).join(' ')} fill="rgba(244,207,124,.32)" style={{ pointerEvents: 'none' }} />
        <Traco a={plano.femur.a} b={plano.femur.b} k={k} cor={COR.corte} larg={2.2} />
        <Traco a={plano.tibia.a} b={plano.tibia.b} k={k} cor={COR.corte} larg={2.2} />
      </>}
      {passo >= 1 && (Object.keys(a.p) as Ch[]).filter(toque.mostra).map((c) => (
        <g key={c}><Marco p={a.p[c]} k={k} nome={nomeMarco(c)} onDown={(ev) => { toque.pegar(); a.pegar(c)(ev) }} aoTeclado={a.teclar(c)} ativo={a.alvo === c} apagado={passo === 3 && c.includes('Diafise')}
          cor={c.startsWith('joelho') ? COR.eixo : c.includes('Diafise') ? '#e8ecea' : COR.marco} /></g>
      ))}
    </>
  }

  const selo = <span className={`v-selo v-selo-escala${escala.mm ? '' : ' alerta'}`}><i />{rx ? escala.resumo : dicom ? `${fs(mmPx, 2)} mm/px · DICOM · ${SEM_REFERENCIA}` : 'Escala de exemplo, não medida'}</span>
  const visor = <VisorSvg largura={L} altura={A} foco={foco} cena={cena} aoMover={a.mover} aoSoltar={() => { toque.soltar(); a.soltar() }} aoCancelar={a.cancelar} somenteFundo={passo === 1} aoTocar={rx && passo === 0 ? escala.tocar : a.alvo ? (q) => { a.colocarAlvo(q, { largura: L, altura: A }) } : toque.aoTocar}
    sobre={<>{toque.aviso}{selo}{passo === 1 && medidaAtual.dockCom(auto)}<span className="v-credito">{rx ? 'Sua radiografia' : CREDITO}</span></>} />

  // tutorial "Como marcar": os 10 pontos do caso pronto; na radiografia própria, o guia ao lado
  const fonteTut = useMemo(() => fonteDeEtapas({
    ferramenta: 'joelho-curto', titulo: 'Joelho em radiografia curta', url: ativo(IMG_RX.url), largura: IMG_RX.largura, altura: IMG_RX.altura, marcos: MARCOS_RX, credito: CREDITO_RX, escalaExemplo: true,
    etapas: [
      { titulo: 'Fêmur', marcos: ['femurDiafiseProximal', 'femurDiafiseDistal'], frase: 'Meio da diáfise do fêmur, um ponto alto e outro baixo: a linha é o eixo.' },
      { titulo: 'Joelho', marcos: ['joelhoFemur', 'joelhoTibia', 'condiloMedial', 'condiloLateral'], frase: 'Centro do joelho e a parte mais baixa de cada côndilo.' },
      { titulo: 'Tíbia', marcos: ['planaltoMedial', 'planaltoLateral', 'tibiaDiafiseProximal', 'tibiaDiafiseDistal'], frase: 'Bordas do planalto tibial e meio da diáfise da tíbia.' },
    ],
  }), [])
  const tut = useTutorial(fonteTut, { passo, propria: !!rx, ...(passo === 1 && medidaAtual.guia), rotMedir: rx ? 'Marcar a minha' : 'Ir ao Marcar', aoMedir: () => setPasso(1) })
  const varoValgo = direcaoHka(al.hka180)
  const valgo = valgoAnatomico(a.p, m.aFTA)
  const anatomico = direcaoHka(180 + valgo)
  let painel: React.ReactNode
  if (passo === 0 && rx) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase="Escolha uma referência de tamanho na radiografia." />
    {escala.painel}
  </>
  else if (passo === 0) painel = <>
    <Instrucao n={1} titulo="Calibrar" frase={dicom ? 'A escala veio do DICOM.' : 'Sem régua nesta imagem: a escala é de exemplo, não medida. Os ângulos não dependem dela.'} />
    <Cartoes itens={[{ rot: 'Escala', val: fs(mmPx, 2), un: 'mm/px', destaque: !!dicom, nota: dicom ? 'do arquivo' : 'de exemplo, não medida: só para os milímetros dos cortes' }]} />
    <Passo rot="Ajustar a escala" val={`${fs(mmPx, 2)}`} menos={() => setMmPx(Math.max(0.01, +(mmPx - 0.01).toFixed(3)))} mais={() => setMmPx(Math.min(5, +(mmPx + 0.01).toFixed(3)))} />
  </>
  else if (passo === 1) painel = <>
    {medidaAtual.painel}
    {auto.painel(pronto)}
    {avisoMarcar}
    <Cartoes itens={ver([{ rot: <Termo t="Femorotibial anatômico" dica={DICA.afta} />, val: `${f1(180 - m.aFTA)}°`, nota: anatomico, destaque: true }])} />
    {pronto && Number.isFinite(valgo) && <div className="v-bloco">
      <p className="v-nota">Referência de 5 a 7° de valgo · {valgo < 5 ? 'abaixo da faixa' : valgo > 7 ? 'acima da faixa' : 'na faixa'}.</p>
      <meter aria-label="Valgo anatômico em graus" style={{ width: '100%' }} min={Math.min(0, valgo)} max={Math.max(10, valgo)} low={5} high={7} optimum={6} value={valgo} />
      <small>Rockwood e Green, cap. 62, Mechanism · conferir</small>
    </div>}
  </>
  else if (passo === 2) painel = <>
    <Instrucao n={3} titulo="Plano" frase="Ângulos do filme curto: sem quadril nem tornozelo, o eixo do membro é só estimativa." />
    {avisoMarcar}
    <Cartoes itens={ver([
      { rot: <Termo t="Fêmur (aLDFA)" dica={DICA.aldfa} />, val: f1(al.aLDFA!), un: '°', destaque: true, nota: 'eixo anatômico curto' },
      { rot: <Termo t="Tíbia (MPTA)" dica={DICA_J.mpta} />, val: f1(al.mMPTA), un: '°' },
      { rot: <Termo t="Abertura (JLCA)" dica={DICA_J.jlca} />, val: f1(al.JLCA), un: '°' },
      { rot: <Termo t="Femorotibial" dica={DICA.afta} />, val: f1(180 - m.aFTA), nota: anatomico, un: '°' },
    ])} />
    <div className="v-bloco"><h3>Eixo mecânico estimado</h3>
      <Passo rot={<Termo t="Ângulo valgo (VCA)" dica={DICA.vca} />} val={`${f1(vca)}°`} menos={() => setVca(Math.max(0, vca - 0.5))} mais={() => setVca(Math.min(15, vca + 0.5))} />
      <Cartoes itens={ver([
        { rot: <Termo t="HKA" dica={DICA_J.hka} />, val: f1(al.hka180), un: '°', nota: `estimado · ${varoValgo}` },
        { rot: <Termo t="mLDFA" dica={DICA_J.ldfa} />, val: f1(al.mLDFA), un: '°', nota: 'estimado' },
      ])} />
      <p className="v-nota">Confirme na panorâmica em carga.</p>
    </div>
  </>
  else if (semMm) painel = <>
    <Instrucao n={4} titulo="Conferir" frase="Os cortes precisam de uma referência de tamanho." />
    {escala.aviso}
    <button type="button" className="v-btn borda largo" onClick={() => setPasso(0)}>Voltar a Calibrar</button>
  </>
  else painel = <>
    <Instrucao n={4} titulo="Conferir" frase="Escolha a filosofia e confira a prótese: as linhas vermelhas são os cortes." />
    <p className="v-aviso">O filme curto estima os eixos mecânicos. Confira a panorâmica AP em carga, do quadril ao tornozelo.</p>
    {pronto && <EvidenciaATJ plano={plano} />}
    <Seg rotulo="Filosofia de alinhamento" cheio opcoes={FIL.map((x) => ({ v: x.v, r: x.r }))} valor={fil} aoMudar={setFil} />
    {avisoMarcar}
    <Cartoes itens={ver([
      { rot: 'Fêmur', val: `${f1(plano.femur.ressecaoMedialMm)} / ${f1(plano.femur.ressecaoLateralMm)}`, un: 'mm', destaque: true, nota: `medial / lateral · corte a ${f1(90 - (plano.femur.anguloComponente - vca))}° de valgo do eixo anatômico` },
      { rot: 'Tíbia', val: `${f1(plano.tibia.ressecaoMedialMm)} / ${f1(plano.tibia.ressecaoLateralMm)}`, un: 'mm', nota: 'medial / lateral' },
    ])} />
    <p className="v-nota">Componentes de 9 mm (fêmur) e 10 mm (tíbia). Partes moles e estabilidade não se avaliam em radiografia estática.</p>
  </>

  const rodape = passo === 1 && medidaAtual.avancar ? medidaAtual.avancar : rx && passo === 0 ? null : passo < 3
    ? <button type="button" className="v-btn primario" onClick={() => { feitos.marcar(passo); setPasso(passo + 1) }}>{PASSOS[passo + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn borda" href="#/joelho">Próximo: Panorâmica em carga<Icone nome="seta" tam={18} /></a>
  const dadosPng = (): Parameters<typeof exportarPng>[0] => ({ largura: L, altura: A, cena, nome: 'planejamento-joelho-curto', credito: rx ? 'Imagem: sua radiografia' : CREDITO_RX,
    cores: { 'Eixo do membro estimado': COR.eixo, Femorotibial: COR.eixo, VCA: COR.eixo, aLDFA: COR.articular, MPTA: COR.articular, JLCA: COR.articular, Cortes: COR.corte, Componentes: COR.molde, Escala: COR.calib },
    linhas: [`OrtoQuestões Planejador · Joelho em radiografia curta · ${PASSOS[passo].toLowerCase()} · uso educacional`,
      ...(pronto ? linhasReferencia('joelho', [
        { rot: 'aLDFA', val: f1(al.aLDFA!), un: '°' },
        { rot: 'MPTA', val: f1(al.mMPTA), un: '°', id: 'mpta' },
        { rot: 'JLCA', val: f1(al.JLCA), un: '°', id: 'jlca' },
        { rot: 'Femorotibial', val: f1(180 + valgo), un: '°' },
        { rot: 'HKA estimado', val: textoHka(al.hka180), id: 'hka-interno' },
        { rot: 'VCA', val: f1(vca), un: '°' },
      ]) : [RESUMO_MARCAR]),
      ...(passo === 3 && pronto && !semMm ? [comReferencia(`Componentes do plano: fêmur distal ${espF} mm, tíbia ${espT} mm`, 'joelho'),
        comReferencia(`Cortes (${FIL.find((x) => x.v === fil)!.r.toLowerCase()}): fêmur M ${f1(plano.femur.ressecaoMedialMm)} / L ${f1(plano.femur.ressecaoLateralMm)} mm · tíbia M ${f1(plano.tibia.ressecaoMedialMm)} / L ${f1(plano.tibia.ressecaoLateralMm)} mm`, 'joelho')] : []),
      rx ? escala.resumo : comReferencia(`Escala ${fs(mmPx, 2)} mm/px (${'de exemplo, não medida'})`, 'joelho')] })
  const exportar = (f?: FormatoLaudo) => exportarPng(dadosPng(), f)
  const resumo = rx && (semMm || passo === 0) ? escala.resumo : passo === 0 ? comReferencia(`Escala ${fs(mmPx, 2)} mm/px`, 'joelho') : !pronto ? RESUMO_MARCAR : passo === 3 ? comReferencia(`Fêmur M ${f1(plano.femur.ressecaoMedialMm)} / L ${f1(plano.femur.ressecaoLateralMm)} mm`, 'joelho') : [
    comReferencia(`aLDFA ${f1(al.aLDFA!)}°`, 'joelho'),
    comReferencia(`MPTA ${f1(al.mMPTA)}°`, 'joelho', { id: 'mpta', un: '°' }),
  ].join('\n')
  // prontuário: texto puro com as medidas e o plano de cortes da filosofia escolhida (módulo sem faixas de referência)
  const textoPront = () => textoProntuarioGenerico({ data: new Date(), titulo: 'joelho em radiografia curta', incidencia: 'AP',
    medidas: pronto ? medidasEmTexto('joelho-eixo', [
      { rot: 'aLDFA', val: f1(al.aLDFA!), un: '°' },
      { rot: 'MPTA', faixa: 'mpta', val: f1(al.mMPTA), un: '°' },
      { rot: 'JLCA', faixa: 'jlca', val: f1(al.JLCA), un: '°' },
      { rot: 'Femorotibial anatômico', val: f1(180 - m.aFTA), un: '°' },
      { rot: 'Eixo do membro estimado', faixa: 'hka-interno', val: f1(al.hka180), un: '°' },
      { rot: 'VCA', val: f1(vca), un: '°' },
    ]) : [],
    extras: pronto && !semMm ? cortesProntuario(plano, FIL.find((x) => x.v === fil)!.r, false) : undefined,
    escala: rx ? escala.resumo : 'escala de exemplo, milímetros aproximados; os ângulos não dependem dela' })
  return <><Tela
    qualidade={rx ? { incidencia: rx.incidencia, largura: L, altura: A, escala: semMm ? 'sem' : 'medida',
      pontos: Array.from(a.postos, k => a.p[k]) } : undefined}
    checklist={!semMm && passo === 3 && pronto ? () => checklistJoelho(!!escala.mm || dicom, espF, espT) : undefined}
      prontuario={{ texto: textoPront, botao: true }} exemplo={!rx && passo > 0 && !feitos.feito(passo - 1)} rota="joelho-curto" resumo={resumo} tituloProprio={rx ? 'Sua radiografia' : undefined} exportar={[{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: () => relatorioDoPng(dadosPng()) }]} abrirArquivo={aoAbrir}
    passos={PASSOS.map((x, i) => ({ rot: x, feito: feitos.feito(i) }))} passo={passo} aoPasso={setPasso} visor={visor} painel={<>{tut.cartao}{passo === 1 && toque.painel}{passo === 1 && tut.guia}{painel}</>} rodape={rodape}
    desfazer={a.desfazer} refazer={a.refazer} podeDesfazer={a.podeDesfazer} podeRefazer={a.podeRefazer} pontos={pontosVoltar} acoesExtras={tut.botao} aoTeclaT={tut.alternar}
    recomecar={{ aplicar: a.restaurar, desfazer: a.desfazer }} /><>{tut.dialogo}</></>
}
