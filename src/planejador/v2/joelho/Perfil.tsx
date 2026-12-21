import { linhasReferencia } from '../linhasReferencia'
/**
 * Joelho em perfil na v2: altura patelar (Insall-Salvati, Caton-Deschamps, Blackburne-Peel) e slope tibial.
 * Só interface: as medidas e as faixas (com fonte) vêm de nucleo/perfilJoelho; o caso, de
 * modulos/casoJoelhoPerfil. Índices são razões e o slope é ângulo: não há milímetros, então não há Calibrar.
 */
import { useMemo, useRef, useState } from 'react'
import { dist, esc, projetarNaReta, soma, sub, unit, vec, type Vec } from '../../nucleo/geometria'
import { FAIXAS_ALTURA_PATELAR, medirPerfil } from '../../nucleo/perfilJoelho'
import { A_PERFIL, CREDITO_PERFIL, INICIAL_PERFIL, L_PERFIL, f2, type ChPerfil } from '../../modulos/casoJoelhoPerfil'
import { escalarPontos, lerRadiografia, type RxPropria } from '../arquivo'
import { AvisoMarcar, OPACIDADE_SUGESTAO, RESUMO_MARCAR, semMarcos } from '../sugestao'
import { exportarPng, type FormatoLaudo, relatorioDoPng } from '../exportar'
import { useArraste } from '../../modulos/ui'
import { nomeMarco } from '../../modulos/nomesMarcos'
import { ativo } from '../../ativos'
import { Cartoes, Dock, Instrucao, Tela, Termo, type Ferramenta, type Medida, useFeitos } from '../Tela'
import { Laudo, linhasDoLaudo, textoDoLaudo } from '../laudo/Laudo'
import { Marco, Traco, VisorSvg, type Regiao } from '../VisorSvg'
import { Icone } from '../icones'
import { useTinyRoma } from '../motor/useTinyRoma'
import { useRoma } from '../motor/useRoma'
import { COR, f1 } from './comum'
import { AnelAlvo, cap, RotulosMarcar } from '../fraturas/coresMarcar'
import { AvisoToque, PainelAlvo, useEnterAceita } from '../fraturas/PainelAlvo'
import { usePontosVoltar } from '../voltarMarcacao'
import { useTutorial } from '../tutorial/Tutorial'
import { fonteDeEtapas } from '../tutorial/fontes'
import { useMiraManual } from '../fraturas/MiraManual'

const PASSOS = ['Marcar patela', 'Marcar tíbia', 'Conferir']
/** Calibrar fica na barra, desativado, para a numeração ser a mesma dos outros módulos */
const LACUNAS = [{ antes: 0, rot: 'Calibrar', motivo: 'Sem escala: os índices são razões e o slope é um ângulo.' }]
const CREDITO = 'RX: Mikael Häggström, Wikimedia Commons, CC0'
const ETAPAS: { id: string; rot: string; frase: string; marcos: ChPerfil[] }[][] = [
  [
    { id: 'diag', rot: 'Patela', frase: 'Use o perfil verdadeiro com os côndilos sobrepostos. Marque os dois polos da maior diagonal óssea da patela.', marcos: ['patelaSup', 'patelaInf'] },
    { id: 'art', rot: 'Articular', frase: 'Siga a face articular posterior de cima para baixo. Pare onde ela termina, antes da ponta óssea.', marcos: ['articularSup', 'articularInf'] },
    { id: 'tub', rot: 'Tuberosidade', frase: 'Siga a borda profunda do tendão até a inserção na tuberosidade. Depois marque o canto anterossuperior do planalto.', marcos: ['tuberosidade', 'cantoTibia'] },
  ],
  [
    { id: 'plan', rot: 'Planalto', frase: 'Siga o planalto medial da frente para trás. A perpendicular tracejada mostra a altura de Blackburne-Peel.', marcos: ['planaltoA', 'planaltoP'] },
    { id: 'eixo', rot: 'Eixo', frase: 'Marque dois centros entre as corticais da diáfise tibial, primeiro o proximal e depois o distal.', marcos: ['eixoProx', 'eixoDist'] },
  ],
]
const COR_P: Record<ChPerfil, string> = {
  patelaSup: COR.marco, patelaInf: COR.marco, articularSup: COR.corte, articularInf: COR.corte, tuberosidade: '#ffb347', cantoTibia: '#ffb347',
  planaltoA: '#5fd0a0', planaltoP: '#5fd0a0', eixoProx: COR.calib, eixoDist: COR.calib,
}
const DICA = {
  is: 'Tendão patelar (polo inferior à tuberosidade) dividido pela maior diagonal da patela. Pede cerca de 30° de flexão.',
  cd: 'Do polo inferior da superfície articular ao canto anterossuperior da tíbia, dividido pela superfície articular.',
  bp: 'Altura do polo inferior da superfície articular sobre a linha do planalto, dividida pela superfície articular.',
  slope: 'Ângulo da tangente ao planalto medial com a perpendicular ao eixo proximal; positivo desce para trás.',
}

function caixa(pts: Vec[], folga: number): Regiao {
  const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), f = Math.max(x1 - x0, y1 - y0) * folga
  return { x: x0 - f, y: y0 - f, w: x1 - x0 + 2 * f, h: y1 - y0 + 2 * f }
}

export function Perfil() {
  const [rx, setRx] = useState<RxPropria | null>(null)
  return <PerfilTela key={rx?.url ?? 'caso'} rx={rx} aoAbrir={async (f) => setRx(await lerRadiografia(f))} />
}

export function PerfilTela({ rx, aoAbrir }: { rx: RxPropria | null; aoAbrir: (f: File) => Promise<void> }) {
  const L = rx?.w ?? L_PERFIL, A = rx?.h ?? A_PERFIL
  const inicial = useMemo(() => (rx ? escalarPontos(INICIAL_PERFIL, rx.w / L_PERFIL, rx.h / A_PERFIL) : INICIAL_PERFIL), [rx])
  // radiografia própria: os pontos do exemplo são só sugestão até a pessoa pôr cada um
  const a = useArraste<ChPerfil>(inicial as Record<ChPerfil, Vec>, rx ? undefined : 'v2:joelho-perfil:marcos', !!rx)
  const idsMarcar = Object.keys(INICIAL_PERFIL) as ChPerfil[]
  const incompativel = !!rx?.incidencia && rx.incidencia !== 'perfil' && rx.incidencia !== 'nao-sei'
  const faltamMarcar = a.faltam(idsMarcar), pronto = !incompativel && faltamMarcar.length === 0
  const avisoMarcar = incompativel ? <p role="alert" className="v-aviso">As medidas exigem um perfil isolado do joelho. Abra uma radiografia só em perfil.</p> : !pronto && <AvisoMarcar faltam={faltamMarcar.length} total={idsMarcar.length} umDeCada={!!rx} />
  const [passo, setPasso] = useState(rx ? 0 : 2)
  const roma = useRoma(rx)
  const tiny = useTinyRoma(roma.painel ? null : rx)
  // botão Medir sozinho sempre visível: na radiografia própria roda o Tiny RoMa; no caso pronto não há outra referência
  const [msgMedir, setMsgMedir] = useState('')
  const medirSozinho = () => {
    if (!rx) setMsgMedir('Este é o único caso de joelho em perfil do app: não há outra radiografia de referência para comparar. Nenhum ponto com confiança suficiente nesta imagem. Marque à mão, ou abra a sua radiografia para o Tiny RoMa sugerir os pontos.')
    else if (!tiny.disponivel) setMsgMedir('Este módulo mede sozinho só um joelho isolado em perfil. Marque à mão nesta imagem.')
    else { setMsgMedir(''); void tiny.iniciar() }
  }
  const feitos = useFeitos()
  const [sub1, setSub1] = useState(0)
  const p = a.p
  const r = useMemo(() => medirPerfil(p), [p])
  const F = FAIXAS_ALTURA_PATELAR
  const etapas = passo < 2 ? ETAPAS[passo] : []
  const e = etapas[sub1]
  const editaveis = new Set<ChPerfil>(passo < 2 ? etapas.flatMap((x) => x.marcos) : [])
  // Marcar: uma medida de cada vez (a etapa atual e as já feitas), cada uma na sua cor
  const ordem = ETAPAS.flat().map((x) => x.id)
  const atual = passo < 2 ? (passo === 0 ? 0 : ETAPAS[0].length) + sub1 : Infinity
  const ve = (id: string) => ordem.indexOf(id) <= atual
  const veMarco = (c: ChPerfil) => { const x = ETAPAS.flat().find((y) => y.marcos.includes(c)); return !x || ve(x.id) }
  const corDe = (x?: { marcos: ChPerfil[] }) => (x ? COR_P[x.marcos[0]] : undefined)
  const foco: Regiao = passo === 0 ? caixa([p.patelaSup, p.patelaInf, p.tuberosidade, p.cantoTibia], 0.3)
    : passo === 1 ? caixa([p.planaltoA, p.planaltoP, p.eixoProx, p.eixoDist], 0.12) : caixa(Object.values(p), 0.1)

  // radiografia própria (Tales, 15/12/2026): o ponto ainda não posto não aparece na posição do exemplo (cai em
  // anatomia errada); um aviso diz onde tocar e o toque o põe ali. Linhas só entre pontos postos.
  const sugerido = e?.marcos.find(c => !a.postos.has(c) && tiny.pontos.has(c))
  const exibidos = sugerido ? { ...p, [sugerido]: tiny.pontos.get(sugerido)! } : p
  const mostra = (c: ChPerfil) => a.postos.has(c)
  const ok = (...cs: ChPerfil[]) => cs.every(mostra)
  const kToque = rx && passo < 2 && e && !sugerido ? e.marcos.find((c) => !a.postos.has(c)) : undefined
  // o número é o do ponto no módulo inteiro (o mesmo do guia "Como marcar" e da bolinha), não o da etapa
  const ordemGuia = ETAPAS.flat().flatMap((x) => x.marcos).filter((k) => k in (INICIAL_PERFIL as object))
  const pontoToque = kToque && e ? { n: ordemGuia.indexOf(kToque) + 1, nome: cap(nomeMarco(kToque)) } : undefined
  const pontosVoltar = usePontosVoltar(a, ordemGuia as ChPerfil[], (k) => cap(nomeMarco(k)))
  const corToque = kToque ? COR_P[kToque] : COR.marco
  const pegou = useRef(false)
  const colocar = (c: ChPerfil, q: Vec) => {
    a.por({ [c]: vec(q.x, q.y) })
    if (e.marcos.every(k => k === c || a.postos.has(k)) && sub1 < etapas.length - 1) setSub1(sub1 + 1)
  }
  const aceitar = sugerido ? () => colocar(sugerido, exibidos[sugerido]) : null
  useEnterAceita(aceitar)
  const tocar = (q: Vec) => {
    if (pegou.current) { pegou.current = false; return }
    if (!kToque || !e || q.x < 0 || q.y < 0 || q.x > L || q.y > A) return
    colocar(kToque, q)
  }
  const ext = (q: Vec, s: Vec, e2: number) => {
    if (dist(s, q) < 1e-9) return [q, s] as const
    const d = unit(sub(s, q))
    return [soma(q, esc(d, -e2)), soma(s, esc(d, e2))] as const
  }
  const mira = useMiraManual(kToque, L, A, tocar)
  const cena = (k: number) => {
    const pe = ve('plan') && ok('articularInf', 'planaltoA', 'planaltoP') && dist(p.planaltoA, p.planaltoP) >= 1e-9
      ? projetarNaReta(p.articularInf, p.planaltoA, p.planaltoP) : null
    const [pa, pb] = ext(p.planaltoA, p.planaltoP, pe ? Math.max(65, dist(pe, p.planaltoA)) : 65)
    const [ea, eb] = ext(p.eixoProx, p.eixoDist, 42)
    return <>
      <image href={rx?.url ?? ativo('casos/joelho-real-perfil-cc0.jpg')} x={0} y={0} width={L} height={A} />
      <g opacity={pronto ? undefined : OPACIDADE_SUGESTAO}>
      {ve('diag') && ok('patelaSup', 'patelaInf') && <Traco a={p.patelaSup} b={p.patelaInf} k={k} cor={COR.marco} larg={e?.id === 'diag' ? 2.6 : 1.8} />}
      {ve('tub') && ok('patelaInf', 'tuberosidade') && <Traco a={p.patelaInf} b={p.tuberosidade} k={k} cor={COR.marco} larg={1.4} tracejado />}
      {ve('art') && ok('articularSup', 'articularInf') && <Traco a={p.articularSup} b={p.articularInf} k={k} cor={COR.corte} larg={e?.id === 'art' ? 2.6 : 1.8} />}
      {ve('tub') && ok('articularInf', 'cantoTibia') && <Traco a={p.articularInf} b={p.cantoTibia} k={k} cor="#ffb347" larg={e?.id === 'tub' ? 2.2 : 1.4} tracejado />}
      {ve('plan') && ok('planaltoA', 'planaltoP') && <Traco a={pa} b={pb} k={k} cor="#5fd0a0" larg={e?.id === 'plan' ? 2.6 : 1.6} />}
      {pe && <Traco a={p.articularInf} b={pe} k={k} cor="#5fd0a0" larg={1.6} tracejado />}
      {ve('eixo') && ok('eixoProx', 'eixoDist') && <Traco a={ea} b={eb} k={k} cor={COR.calib} larg={e?.id === 'eixo' ? 2.6 : 1.6} />}
      </g>
      {e && e.marcos.filter(c => mostra(c) || c === sugerido).map((c) => <AnelAlvo key={`alvo-${c}`} p={exibidos[c]} k={k} cor={COR_P[c]} falta={!a.postos.has(c)} />)}
      <RotulosMarcar k={k} vista={{ x: 0, y: 0, w: L, h: A }} pontos={e ? e.marcos.filter(c => mostra(c) || c === sugerido).map((c) => ({ p: exibidos[c], cor: COR_P[c], nome: cap(nomeMarco(c)) })) : []}
        linhas={[...(ve('diag') && ok('patelaSup', 'patelaInf') ? [{ a: p.patelaSup, b: p.patelaInf, texto: 'Patela', cor: COR.marco }] : []), ...(ve('art') && ok('articularSup', 'articularInf') ? [{ a: p.articularSup, b: p.articularInf, texto: 'Articular', cor: COR.corte }] : []),
          ...(ve('plan') && ok('planaltoA', 'planaltoP') ? [{ a: pa, b: pb, texto: 'Planalto', cor: '#5fd0a0' }] : []), ...(ve('eixo') && ok('eixoProx', 'eixoDist') ? [{ a: ea, b: eb, texto: 'Eixo', cor: COR.calib }] : [])]} />
      {(Object.keys(p) as ChPerfil[]).filter((c) => veMarco(c) && (mostra(c) || c === sugerido)).map((c) => (
        <g key={c} opacity={a.postos.has(c) || c === sugerido ? undefined : OPACIDADE_SUGESTAO}><Marco p={exibidos[c]} k={k} cor={COR_P[c]} nome={a.postos.has(c) ? nomeMarco(c) : `${nomeMarco(c)} (sugestão, a confirmar)`} onDown={(ev) => { pegou.current = true; a.pegar(c, new Set(idsMarcar.filter(k => mostra(k) || k === sugerido)), exibidos)(ev) }} aoTeclado={a.teclar(c, exibidos)}
          apagado={!editaveis.has(c)} ativo={(!!e && e.marcos.includes(c)) || a.alvo === c} /></g>
      ))}
    </>
  }

  const medidas: Medida[] = [
    { rot: <Termo t="Insall-Salvati" dica={DICA.is} />, faixa: 'insall-salvati', val: f2(r.insallSalvati), destaque: passo === 0, nota: 'Confira a inserção do tendão. A faixa depende da população.' },
    { rot: <Termo t="Caton-Deschamps" dica={DICA.cd} />, faixa: 'caton-deschamps', val: f2(r.catonDeschamps), nota: 'Confira o canto tibial. As fontes divergem no limite inferior.' },
    { rot: <Termo t="Blackburne-Peel" dica={DICA.bp} />, faixa: 'blackburne-peel', val: f2(r.blackburnePeel), nota: 'Confira a perpendicular ao planalto e a flexão do joelho.' },
    { rot: <Termo t="Slope tibial" dica={DICA.slope} />, faixa: 'slope', val: f1(r.slopeGraus), un: '°', destaque: passo === 1, nota: 'sem faixa: varia com método e população' },
  ]
  const ordenadas0 = passo === 1 ? [medidas[3], medidas[2]] : passo === 0 ? medidas.slice(0, 3) : medidas
  const ordenadas = pronto ? ordenadas0 : semMarcos(ordenadas0)
  const dock: (Ferramenta | '|')[] = [...(passo < 2 ? [{ id: 'medir-sozinho', rot: 'Medir sozinho', icone: 'varinha', destaque: true, desligada: tiny.lendo, dica: 'Ler a radiografia e propor os pontos' } as Ferramenta] : []), ...etapas.map((x, i) => ({ id: x.id, rot: x.rot, nome: x.id === 'eixo' ? 'Eixo da tíbia' : x.rot, frase: x.frase, icone: 'linha', feito: i < sub1, cor: corDe(x) }))]
  const guia = passo === 0 ? roma.ponto : null
  const visor = <VisorSvg largura={L} altura={A} foco={rx || guia ? { x: 0, y: 0, w: L, h: A } : foco} cena={(k) => <>
    {cena(k)}
    {mira.desenhar(k)}
    {guia && <circle cx={guia.x} cy={guia.y} r={14 * k} fill="none" stroke="#65e9ff" strokeWidth={3 * k} strokeDasharray={`${5 * k} ${3 * k}`} pointerEvents="none" />}
  </>} aoMover={a.mover} aoSoltar={() => { pegou.current = false; a.soltar() }} aoCancelar={a.cancelar} aoTocar={a.alvo ? (q) => { a.colocarAlvo(q, { largura: L, altura: A }) } : kToque ? tocar : undefined}
    sobre={<><AvisoToque ponto={pontoToque} cor={corToque} /><span className="v-selo"><i />Razões e ângulo · sem escala</span>
      <Dock itens={dock} ativa={e?.id} aoEscolher={(id) => (id === 'medir-sozinho' ? medirSozinho() : setSub1(etapas.findIndex((x) => x.id === id)))} />
      <span className="v-credito">{rx ? 'Sua radiografia' : CREDITO}</span></>} />

  const navega = etapas.length > 1 && (
    <div style={{ display: 'flex', gap: 8 }}>
      <button type="button" className="v-btn borda" style={{ flex: 1 }} disabled={sub1 === 0} onClick={() => setSub1(sub1 - 1)}><Icone nome="voltar" tam={18} />Anterior</button>
      <button type="button" className="v-btn borda" style={{ flex: 1 }} disabled={sub1 === etapas.length - 1} onClick={() => setSub1(sub1 + 1)}>Próximo<Icone nome="seta" tam={18} /></button>
    </div>
  )
  // tutorial "Como marcar": os 10 pontos do caso pronto; na radiografia própria, o guia ao lado
  const fonteTut = useMemo(() => fonteDeEtapas({
    ferramenta: 'joelho-perfil', titulo: 'Joelho em perfil', url: ativo('casos/joelho-real-perfil-cc0.jpg'), largura: L_PERFIL, altura: A_PERFIL, marcos: INICIAL_PERFIL as unknown as Record<string, Vec>, credito: CREDITO_PERFIL,
    etapas: ETAPAS.flat().map((x) => ({ titulo: x.rot, marcos: x.marcos, frase: x.frase.replace(/^[^:]*:\s*/, '') })),
  }), [])
  const tut = useTutorial(fonteTut, { passo, propria: !!rx, ids: passo < 2 ? e?.marcos : undefined, corDe: (id) => COR_P[id as ChPerfil], rotMedir: rx ? 'Marcar a minha' : 'Ir ao Marcar', aoMedir: () => { setPasso(0); setSub1(0) } })
  const cartoesLaudo = [
      { rot: 'Insall-Salvati', val: f2(r.insallSalvati), ajuda: { id: 'insall-salvati' } }, { rot: 'Caton-Deschamps', val: f2(r.catonDeschamps), ajuda: { id: 'caton-deschamps' } },
      { rot: 'Blackburne-Peel', val: f2(r.blackburnePeel), ajuda: { id: 'blackburne-peel' } }, { rot: 'Slope tibial', val: f1(r.slopeGraus), un: '°', ajuda: { id: 'slope' } },
    ]
  const conferir = pronto && <>
    {(!Number.isFinite(r.slopeGraus) || !Number.isFinite(r.insallSalvati) || !Number.isFinite(r.catonDeschamps)) &&
      <p role="alert" className="v-aviso">Há pontos coincidentes. Separe os extremos da linha para recuperar a medida.</p>}
    <p className="v-nota">Conferir · A posição da tangente altera Blackburne-Peel. Em 108 adultos, a concordância entre leitores foi menor nesse índice (CCC 0,392) do que em Insall-Salvati (0,612) e Caton-Deschamps (0,449). Günaydin et al., 2024, tabela 2.</p>
  </>
  const painel = passo < 2 ? <>
    <Instrucao n={passo + 1} titulo={e.rot} frase={e.frase} cor={corDe(e)} />
    {navega}
    {pontoToque && <PainelAlvo cor={corToque} toque={pontoToque} />}
    {sugerido && aceitar && <div className="v-alvo-painel">
      <p className="v-alvo-linha"><b className="v-alvo-n" style={{ ['--cor-etapa' as string]: COR_P[sugerido] }}>{e.marcos.indexOf(sugerido) + 1}</b>
        {cap(nomeMarco(sugerido))} · conferir</p>
      <button type="button" className="v-btn primario largo" onClick={aceitar}>Aceitar este ponto <kbd>Enter</kbd></button>
    </div>}
    {(!rx || !tiny.disponivel) && <div className="v-auto v-medir" role="group" aria-label="Medir sozinho">
      <button type="button" className="v-btn primario largo" onClick={medirSozinho}><Icone nome="varinha" tam={18} />Medir sozinho</button>
      {msgMedir && <p className="v-nota" role="status">{msgMedir}</p>}
    </div>}
    {tiny.painel}
    {mira.botao}
    {rx && tiny.disponivel && msgMedir && <p className="v-nota" role="status">{msgMedir}</p>}
    {passo === 0 && roma.painel}
    {avisoMarcar}
    <Cartoes itens={ordenadas} />
    {conferir}
  </> : <>
    <Instrucao n={3} titulo="Conferir" frase="Confira a flexão da imagem antes de comparar com as faixas." />
    {avisoMarcar}
    {conferir}
    {pronto && <Laudo chave="joelho-perfil" cartoes={cartoesLaudo} />}
    <details className="v-mais"><summary>Fontes das faixas</summary><div><ul className="v-nota" style={{ paddingLeft: 18, margin: 0 }}>
      <li>Insall-Salvati: {F.insallSalvati.fonte}</li><li>Caton-Deschamps: {F.catonDeschamps.fonte}</li><li>Blackburne-Peel: {F.blackburnePeel.fonte}</li>
    </ul><p className="v-nota" style={{ marginTop: 8 }}>Blackburne e Peel usaram flexão acima de 30° (p. 241). Confira a flexão antes de aplicar a faixa. Em crianças, confira a ossificação dos marcos.</p></div></details>
  </>

  const rodape = passo < 2
    ? <button type="button" className="v-btn primario" onClick={() => { feitos.marcar(passo); setPasso(passo + 1); setSub1(0) }}>{PASSOS[passo + 1]}<Icone nome="seta" tam={18} /></button>
    : <a className="v-btn borda" href="#/joelho">Próximo: Panorâmica em carga<Icone nome="seta" tam={18} /></a>
  const dadosPng = (): Parameters<typeof exportarPng>[0] => ({ largura: L, altura: A, cena, nome: 'planejamento-joelho-perfil', credito: rx ? 'Imagem: sua radiografia' : CREDITO_PERFIL,
    cores: { 'Insall-Salvati': COR_P.patelaSup, 'Caton-Deschamps': COR_P.cantoTibia, 'Blackburne-Peel': COR_P.planaltoA, 'Slope tibial': COR_P.eixoProx },
    linhas: ['OrtoQuestões Planejador · Joelho em perfil · altura patelar e slope · uso educacional', ...(pronto ? linhasReferencia('joelho-perfil', cartoesLaudo) : [RESUMO_MARCAR]),
      ...(pronto && passo === 2 ? linhasDoLaudo('joelho-perfil', cartoesLaudo, false, false) : [])] })
  const exportar = (f?: FormatoLaudo) => exportarPng(dadosPng(), f)
  const resumo = !pronto ? RESUMO_MARCAR : linhasReferencia('joelho-perfil', passo === 1 ? cartoesLaudo.slice(3, 4) : cartoesLaudo.slice(0, 2)).join('\n')
  return <><Tela
    qualidade={rx ? { incidencia: rx.incidencia, largura: L, altura: A, escala: 'dispensada',
      pontos: Array.from(a.postos, k => a.p[k]) } : undefined}
    prontuario={pronto ? { texto: () => textoDoLaudo('joelho-perfil', cartoesLaudo, false, { incidencia: 'joelho em perfil' }) } : undefined} rota="joelho-perfil" passoMarcar={0} lacunas={LACUNAS} recomecar={{ aplicar: a.restaurar, desfazer: a.desfazer }} acoesExtras={tut.botao} aoTeclaT={tut.alternar} resumo={resumo} tituloProprio={rx ? 'Sua radiografia' : undefined} exportar={[{ rot: 'Imagem com laudo (PNG)', acao: () => void exportar('png') }, { rot: 'Imagem (JPEG)', acao: () => void exportar() }, { rot: 'Relatório (PDF)', acao: () => void exportar('pdf') }, { rot: 'Relatório (texto)', acao: () => relatorioDoPng(dadosPng()) }]} abrirArquivo={aoAbrir}
    passos={PASSOS.map((x, i) => ({ rot: x, feito: feitos.feito(i) }))} passo={passo} aoPasso={(i) => { setPasso(i); setSub1(0) }} visor={visor} painel={<>{tut.cartao}{passo < 2 && tut.guia}{painel}</>} rodape={rodape}
    desfazer={a.desfazer} refazer={a.refazer} podeDesfazer={a.podeDesfazer} podeRefazer={a.podeRefazer} pontos={pontosVoltar} passosMarcar={[0, 1]} />{tut.dialogo}</>
}
