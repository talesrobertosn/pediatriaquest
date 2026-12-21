/**
 * HTO (Miniaci) e filosofias de alinhamento da ATJ sobre a panorâmica REAL em carga (a mesma da aba
 * Panorâmica: marcos e calibração vêm de casoPanoramica.ts). Na HTO, o segmento distal da própria
 * tíbia da radiografia é recortado (clipPath) e gira em torno da dobradiça; o resto da imagem fica
 * fixo e a cunha aberta aparece como o vão entre os dois recortes. Todo número vem do núcleo.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { useId, useMemo, useState } from 'react'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { avaliarAlinhamento, type MarcosMembro } from '../nucleo/membro'
import { planejarATJ, type Filosofia } from '../nucleo/atj'
import { alturaCunha, contornoSegmentoDistal, girarEmTorno, miniaci, pontoNoPlanalto, type CaixaImagem } from '../nucleo/osteotomia'
import { CASOS, res, sugerirCortes, type Caso, type ChaveM, type Lado } from './casoPanoramica'
import { useNumeroSessao, Alca, BarraDesfazer, DuasVistas, Linha, Painel, f1, pts, useArraste, LegendasDaImagem, Rotulo } from './ui'
import { nomeMarco } from './nomesMarcos'
import { BarraExportar } from '../ui/BarraExportar'
import { dadosAtj, dadosHto } from '../ui/dadosExportacao'

const Q = new URLSearchParams(location.search)
const ROT: Partial<Record<ChaveM, string>> = { quadril: 'cabeça femoral', tornozelo: 'tornozelo' }
const corMarco = (c: string) => (c === 'dobradica' || c === 'entrada' ? 'var(--erro)' : c.startsWith('joelho') ? 'var(--verdete-claro)' : 'var(--ouro)')
const lin = (p: Vec, q: Vec, cls: string, ext = 0) => {
  const d = unit(sub(q, p)), A = soma(p, esc(d, -ext)), B = soma(q, esc(d, ext))
  return <line className={cls} x1={A.x} y1={A.y} x2={B.x} y2={B.y} />
}

/** Caixa que isola o membro operado do outro (o recorte gira só a tíbia deste lado). */
function caixaDoLado(caso: Caso, lado: Lado): CaixaImagem {
  const xs = (Object.values(caso.lados) as Record<ChaveM, Vec>[]).map((l) => l.quadril.x)
  const meio = xs.length > 1 ? (Math.min(...xs) + Math.max(...xs)) / 2 : null
  const meu = caso.lados[lado]!.quadril.x
  if (meio === null) return { xMin: 0, xMax: caso.largura, yMax: caso.altura }
  return meu < meio ? { xMin: 0, xMax: meio, yMax: caso.altura } : { xMin: meio, xMax: caso.largura, yMax: caso.altura }
}

/** Seleção de caso/lado e escala (calibração do caso; sem marcador, estimativa rotulada). */
function usaCaso() {
  const caso = CASOS.find((c) => c.id === Q.get('caso')) ?? CASOS[0]
  const lados = Object.keys(caso.lados) as Lado[]
  const [lado, setLado] = useState<Lado>(lados.includes(Q.get('lado') as Lado) ? (Q.get('lado') as Lado) : lados[0])
  return { caso, lados, lado, setLado }
}

function PainelCaso({ caso, lados, lado, setLado, mmPx, mmManual, setMmManual }: {
  caso: Caso; lados: Lado[]; lado: Lado; setLado: (l: Lado) => void; mmPx: number; mmManual: number; setMmManual: (n: number) => void
}) {
  return (
    <Painel titulo="Radiografia real · panorâmica em carga">
      {lados.length > 1 && <div className="seg">{lados.map((l) => <button key={l} className={l === lado ? 'on' : ''} onClick={() => setLado(l)}>{l === 'D' ? 'Membro direito' : 'Membro esquerdo'}</button>)}</div>}
      <p className="nota">{caso.descricao}</p>
      {caso.regua
        ? <Linha k="Calibração pela régua" v={`${mmPx.toFixed(3).replace('.', ',')} mm/px`} nota={caso.regua.texto} />
        : <><p className="aviso">{caso.avisoEscala}</p><label className="campo">Escala <input type="number" step={0.01} value={mmManual} onChange={(e) => setMmManual(+e.target.value)} /> mm/px</label></>}
    </Painel>
  )
}

const Alcas = ({ a, k, ocultar = [] }: { a: ReturnType<typeof useArraste<string>>; k: number; ocultar?: string[] }) => (
  <>{Object.keys(a.p).filter((c) => !ocultar.includes(c)).map((c) => (
    <Alca key={c} k={k} p={a.p[c]} onDown={a.pegar(c)} nome={nomeMarco(c)} aoTeclado={a.teclar(c)} cor={corMarco(c)}
      rotulo={k === 1 ? ROT[c as ChaveM] : c === 'dobradica' ? 'dobradiça' : c === 'entrada' ? 'entrada' : undefined} />
  ))}</>
)

// ------------------------------------------------------------------ HTO
export function ModuloHTOReal() {
  const { caso, lados, lado, setLado } = usaCaso()
  return <HTO key={caso.id + lado} caso={caso} lados={lados} lado={lado} setLado={setLado} />
}

function HTO({ caso, lados, lado, setLado }: { caso: Caso; lados: Lado[]; lado: Lado; setLado: (l: Lado) => void }) {
  const m0 = caso.lados[lado]! as MarcosMembro
  const marcos0 = { ...caso.lados[lado]!, ...sugerirCortes(m0, 'tibia') }
  const a = useArraste<ChaveM | 'dobradica' | 'entrada'>(marcos0, `hto:${caso.id}:${lado}`)
  const alvo0 = Number(Q.get('alvo') ?? 62.5)
  const [alvoPct, setAlvoPct] = useState(alvo0)
  const [mmManual, setMmManual] = useNumeroSessao(`hto:${caso.id}:escala`, caso.mmPorPxPadrao)
  const mmPx = caso.regua ? caso.regua.mm / dist(caso.regua.a, caso.regua.b) : mmManual
  const id = useId().replace(/:/g, '')
  const m: MarcosMembro = { ...a.p, joelhoTibia: a.p.joelhoTibia }
  const antes = useMemo(() => avaliarAlinhamento(m, mmPx), [a.p, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const caixa = useMemo(() => caixaDoLado(caso, lado), [caso, lado])
  const r = useMemo(() => {
    try {
      const alvo = pontoNoPlanalto(m.planaltoMedial, m.planaltoLateral, alvoPct / 100)
      const mi = miniaci(m.quadril, m.tornozelo, a.p.dobradica, alvo)
      const rot = mi.sentido * mi.anguloGraus
      const cunha = alturaCunha(a.p.entrada, a.p.dobradica, mi.anguloGraus)
      const desce = unit(sub(m.tornozelo, m.joelhoTibia ?? m.joelhoFemur))
      const pDist = soma(a.p.entrada, esc(desce, 5))
      const abre = sub(girarEmTorno(pDist, a.p.dobradica, rot), pDist)
      return {
        alvo, mi, rot, cunha, abre: abre.x * desce.x + abre.y * desce.y > 0,
        entradaNova: girarEmTorno(a.p.entrada, a.p.dobradica, rot),
        contorno: contornoSegmentoDistal(a.p.entrada, a.p.dobradica, caixa),
        depois: avaliarAlinhamento(m, mmPx, mi.tornozeloNovo),
      }
    } catch (e) { return { erro: (e as Error).message } }
  }, [a.p, alvoPct, caixa, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const joelho = m.joelhoTibia ?? m.joelhoFemur
  const centro = vec((a.p.entrada.x + a.p.dobradica.x) / 2, (a.p.entrada.y + a.p.dobradica.y) / 2 - 30)
  const calibrado = !!caso.regua
  const dados = dadosHto({
    lado, calibrado, mmPx, alvoPct, antes,
    osteo: 'mi' in r && r.mi ? { anguloGraus: r.mi.anguloGraus, abre: r.abre, alturaMm: r.cunha.alturaPx * mmPx, comprimentoMm: r.cunha.comprimentoOsteotomiaPx * mmPx, depois: r.depois } : undefined,
    erro: 'erro' in r ? r.erro : undefined,
  })

  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={centro} geral={caso.vista} meia={110} kZoom={0.4} chave="hto" proximo="arraste a dobradiça e a entrada da osteotomia: a tíbia distal gira até o eixo cruzar o alvo do painel (o alvo é decisão do cirurgião)." cena={(k) => {
        const cid = `${id}-${k}`
        const { largura: W, altura: H } = caso
        const imagem = <image href={caso.arquivo} x={0} y={0} width={W} height={H} />
        return <>
          <rect x={0} y={0} width={W} height={H} fill="#000" />
          {'mi' in r && r.mi ? <>
            <defs>
              {/* parado: tudo menos o segmento distal */}
              <clipPath id={`fixo-${cid}`}><path clipRule="evenodd" d={`M0 0H${W}V${H}H0Z M${r.contorno.map((p) => `${p.x} ${p.y}`).join('L')}Z`} /></clipPath>
              <clipPath id={`dist-${cid}`}><polygon points={pts(r.contorno)} /></clipPath>
            </defs>
            <g opacity={0.22}>{imagem}</g>{/* sombra da posição original: o vão da cunha fica escuro */}
            <g clipPath={`url(#fixo-${cid})`}>{imagem}</g>
            <g transform={`rotate(${r.rot} ${a.p.dobradica.x} ${a.p.dobradica.y})`}><g clipPath={`url(#dist-${cid})`}>{imagem}</g></g>
          </> : imagem}
          {lin(m.quadril, m.tornozelo, 'eixo')}
          {lin(m.condiloMedial, m.condiloLateral, 'articular', 15)}
          {lin(m.planaltoMedial, m.planaltoLateral, 'articular', 15)}
          {'mi' in r && r.mi && <g>
            {lin(m.quadril, r.mi.tornozeloNovo, 'miniaci')}
            {lin(joelho, m.tornozelo, 'miniaci fino')}
            <polygon className="cunha" points={pts([a.p.dobradica, a.p.entrada, r.entradaNova])} />
            {lin(a.p.entrada, a.p.dobradica, 'osteotomia')}
            <circle cx={r.alvo.x} cy={r.alvo.y} r={4 * k} className="alvo" />
            <circle cx={r.mi.tornozeloNovo.x} cy={r.mi.tornozeloNovo.y} r={7 * k} className="novo" />
          </g>}
          <Alcas a={a as never} k={k} />
        </>
      }} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano chaveSessao={`hto:${caso.id}:${lado}`} esperado={{ modulo: 'osteotomia-tibial-alta', nomeModulo: 'Osteotomia tibial alta', caso: caso.id, nomeCaso: caso.nome, lado, marcos: Object.keys(marcos0), numeros: { alvo: [0, 100], escala: [0.01, 5] }, opcoes: {}, imagem: { largura: caso.largura, altura: caso.altura }, ensaio: (mm, n) => avaliarAlinhamento(mm as unknown as MarcosMembro, n.escala), segmentos: [...[['quadril', 'joelhoFemur'], ['joelhoTibia', 'tornozelo'], ['condiloMedial', 'condiloLateral'], ['planaltoMedial', 'planaltoLateral']], ['dobradica', 'entrada']] as [string, string][] }}
          valores={() => ({ marcos: a.p, numeros: { alvo: alvoPct, escala: mmManual }, opcoes: {} })}
          padrao={{ marcos: marcos0, numeros: { alvo: alvo0, escala: caso.mmPorPxPadrao }, opcoes: {} }}
          marcos={a} aplicarValores={(p) => { setAlvoPct(p.numeros.alvo); setMmManual(p.numeros.escala) }} />
        <BarraDesfazer a={a} />
        <PainelCaso caso={caso} lados={lados} lado={lado} setLado={setLado} mmPx={mmPx} mmManual={mmManual} setMmManual={setMmManual} />
        <Painel titulo="Antes">
          <Linha k="HKA" v={`${f1(antes.hka180)}°`} nota={antes.desvioHka < 0 ? `varo ${f1(-antes.desvioHka)}°` : `valgo ${f1(antes.desvioHka)}°`} />
          <Linha k="Linha de carga" v={`${f1(antes.wblPct)}%`} nota="da borda medial do planalto" />
          <Linha k="mMPTA" v={`${f1(antes.mMPTA)}°`} />
        </Painel>
        <Painel titulo="HTO (Miniaci) sobre a radiografia">
          <label className="campo">Alvo na linha de carga <input type="range" min={45} max={70} step={0.5} value={alvoPct} onChange={(e) => setAlvoPct(+e.target.value)} /> {f1(alvoPct)}%</label>
          <p className="nota">O alvo é decisão do cirurgião. 62,5% (Fujisawa) é só uma referência, não obrigatória; 50% neutraliza o eixo. Arraste a dobradiça e a entrada: a tíbia distal gira de verdade em torno da dobradiça.</p>
          {'erro' in r ? <p className="aviso">{r.erro}</p> : <>
            <Linha k="Ângulo de correção" v={`${f1(r.mi.anguloGraus)}°`} nota="Miniaci: gira o tornozelo em torno da dobradiça até o eixo cruzar o alvo" />
            <Linha estimada={!calibrado} k={r.abre ? 'Cunha de abertura (córtex de entrada)' : 'Cunha de fechamento (córtex de entrada)'}
              v={`${calibrado ? '' : '≈ '}${f1(r.cunha.alturaPx * mmPx)} mm`}
              nota={calibrado ? `osteotomia de ${f1(r.cunha.comprimentoOsteotomiaPx * mmPx)} mm` : `estimativa: escala ${f1(mmPx)} mm/px sem marcador; osteotomia ≈ ${f1(r.cunha.comprimentoOsteotomiaPx * mmPx)} mm`} />
            <h3>Depois</h3>
            <Linha k="Eixo resultante: HKA" v={`${f1(r.depois.hka180)}°`} />
            <Linha k="Linha de carga" v={`${f1(r.depois.wblPct)}%`} />
            <Linha k="mMPTA" v={`${f1(r.depois.mMPTA)}°`} nota="a dobradiça fora do centro muda um pouco" />
            <p className="nota">A abertura em mm vale na projeção AP: a cunha real depende da inclinação da osteotomia no perfil e do slope.</p>
          </>}
        </Painel>
        <p className="nota">Radiografia do acervo do OrtoQuestões, sem identificação. Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}

// ------------------------------------------------------------------ ATJ
const NOMES_FIL: Record<Filosofia, string> = { mecanico: 'Mecânico', anatomico: 'Anatômico', cinematico: 'Cinemático', 'cinematico-restrito': 'Cin. restrito' }

export function ModuloATJReal() {
  const { caso, lados, lado, setLado } = usaCaso()
  return <ATJ key={caso.id + lado} caso={caso} lados={lados} lado={lado} setLado={setLado} />
}

/** Projeção de p na reta (a, b). */
function projetar(p: Vec, a: Vec, b: Vec): Vec {
  const u = unit(sub(b, a)), t = (p.x - a.x) * u.x + (p.y - a.y) * u.y
  return soma(a, esc(u, t))
}

function ATJ({ caso, lados, lado, setLado }: { caso: Caso; lados: Lado[]; lado: Lado; setLado: (l: Lado) => void }) {
  const a = useArraste<ChaveM>(caso.lados[lado]!, `atj:${caso.id}:${lado}`)
  const fil0 = (Q.get('filosofia') as Filosofia) ?? 'cinematico'
  const [fil, setFil] = useState<Filosofia>(fil0)
  const [espF, setEspF] = useState(9)
  const [espT, setEspT] = useState(10)
  const [mmManual, setMmManual] = useNumeroSessao(`hto:${caso.id}:escala`, caso.mmPorPxPadrao)
  const mmPx = caso.regua ? caso.regua.mm / dist(caso.regua.a, caso.regua.b) : mmManual
  const m = a.p as MarcosMembro
  const al = useMemo(() => avaliarAlinhamento(m, mmPx), [a.p, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const plano = useMemo(() => planejarATJ(m, { filosofia: fil, espessuraFemoralDistalMm: espF, espessuraTibialMm: espT }, mmPx), [a.p, fil, espF, espT, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const joelho = m.joelhoTibia ?? m.joelhoFemur
  const medialDir = m.condiloMedial.x > m.condiloLateral.x ? 1 : -1 // lado medial na imagem
  const calibrado = !!caso.regua
  const dados = dadosAtj({ lado, calibrado, mmPx, fil, espessuraFemurMm: espF, espessuraTibiaMm: espT, al, plano })
  const tag = (p: Vec, lat: 'M' | 'L', mm: number, _k: number, acima: boolean) => (
    <Rotulo ancora={p} dx={(lat === 'M' ? medialDir : -medialDir) * 6} dy={acima ? -7 : 14} fim={(lat === 'M' ? medialDir : -medialDir) < 0}>{lat} {mm < 0 ? 'defeito ' : ''}{f1(Math.abs(mm))} mm</Rotulo>
  )
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={joelho} geral={caso.vista} meia={95} kZoom={0.34} chave="alinhamento-atj" proximo="confira os pontos do quadril, do joelho e do tornozelo e escolha a filosofia no painel. As linhas de corte e a espessura de cada ressecção aparecem na imagem." cena={(k) => {
        const fM = projetar(m.condiloMedial, plano.femur.a, plano.femur.b), fL = projetar(m.condiloLateral, plano.femur.a, plano.femur.b)
        const tM = projetar(m.planaltoMedial, plano.tibia.a, plano.tibia.b), tL = projetar(m.planaltoLateral, plano.tibia.a, plano.tibia.b)
        return <>
          <image href={caso.arquivo} x={0} y={0} width={caso.largura} height={caso.altura} />
          {lin(m.quadril, m.tornozelo, 'eixo')}
          {lin(m.quadril, m.joelhoFemur, 'eixo-f')}
          {lin(joelho, m.tornozelo, 'eixo-f')}
          {lin(m.condiloMedial, m.condiloLateral, 'articular', 15)}
          {lin(m.planaltoMedial, m.planaltoLateral, 'articular', 15)}
          <polygon points={pts([m.condiloMedial, m.condiloLateral, fL, fM])} fill="rgba(244,207,124,.30)" />
          <polygon points={pts([m.planaltoMedial, m.planaltoLateral, tL, tM])} fill="rgba(244,207,124,.30)" />
          <line className="corte" x1={plano.femur.a.x} y1={plano.femur.a.y} x2={plano.femur.b.x} y2={plano.femur.b.y} />
          <line className="corte" x1={plano.tibia.a.x} y1={plano.tibia.a.y} x2={plano.tibia.b.x} y2={plano.tibia.b.y} />
          {k < 1 && <>{tag(fM, 'M', plano.femur.ressecaoMedialMm, k, true)}{tag(fL, 'L', plano.femur.ressecaoLateralMm, k, true)}
          {tag(tM, 'M', plano.tibia.ressecaoMedialMm, k, false)}{tag(tL, 'L', plano.tibia.ressecaoLateralMm, k, false)}</>}
          <Alcas a={a as never} k={k} />
        </>
      }} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano chaveSessao={`atj:${caso.id}:${lado}`} esperado={{ modulo: 'alinhamento-atj', nomeModulo: 'Alinhamento da prótese', caso: caso.id, nomeCaso: caso.nome, lado, marcos: Object.keys(caso.lados[lado]!), numeros: { espessuraFemoral: [0, 30], espessuraTibial: [0, 30], escala: [0.01, 5] }, opcoes: { filosofia: ['mecanico', 'anatomico', 'cinematico', 'cinematico-restrito'] }, imagem: { largura: caso.largura, altura: caso.altura }, ensaio: (mm, n) => avaliarAlinhamento(mm as unknown as MarcosMembro, n.escala), segmentos: [['quadril', 'joelhoFemur'], ['joelhoTibia', 'tornozelo'], ['condiloMedial', 'condiloLateral'], ['planaltoMedial', 'planaltoLateral']] as [string, string][] }}
          valores={() => ({ marcos: a.p, numeros: { espessuraFemoral: espF, espessuraTibial: espT, escala: mmManual }, opcoes: { filosofia: fil } })}
          padrao={{ marcos: caso.lados[lado]!, numeros: { espessuraFemoral: 9, espessuraTibial: 10, escala: caso.mmPorPxPadrao }, opcoes: { filosofia: fil0 } }}
          marcos={a} aplicarValores={(p) => { setEspF(p.numeros.espessuraFemoral); setEspT(p.numeros.espessuraTibial); setMmManual(p.numeros.escala); setFil(p.opcoes.filosofia as Filosofia) }} />
        <BarraDesfazer a={a} />
        <PainelCaso caso={caso} lados={lados} lado={lado} setLado={setLado} mmPx={mmPx} mmManual={mmManual} setMmManual={setMmManual} />
        <Painel titulo="Alinhamento nativo">
          <Linha k="HKA" v={`${f1(al.hka180)}°`} nota={al.desvioHka < 0 ? `varo ${f1(-al.desvioHka)}°` : `valgo ${f1(al.desvioHka)}°`} />
          <Linha k="mLDFA · mMPTA" v={`${f1(al.mLDFA)}° · ${f1(al.mMPTA)}°`} />
          <Linha k="JLCA" v={`${f1(al.JLCA)}°`} />
          <Linha k="CPAK" v={`tipo ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][al.cpak.tipo - 1]}`} nota={`aHKA ${f1(al.aHKA)}° · JLO ${f1(al.JLO)}°`} />
        </Painel>
        <Painel titulo="Filosofia de alinhamento e cortes">
          <div className="seg">
            {(Object.keys(NOMES_FIL) as Filosofia[]).map((x) => <button key={x} className={fil === x ? 'on' : ''} onClick={() => setFil(x)}>{NOMES_FIL[x]}</button>)}
          </div>
          <label className="campo">Fêmur distal <input type="number" step={0.5} value={espF} onChange={(e) => setEspF(+e.target.value)} /> mm</label>
          <label className="campo">Tíbia (base + inserto) <input type="number" step={0.5} value={espT} onChange={(e) => setEspT(+e.target.value)} /> mm</label>
          <Linha k="Corte femoral" v={`mLDFA ${f1(plano.femur.anguloComponente)}°`} nota={`M ${res(plano.femur.ressecaoMedialMm)} · L ${res(plano.femur.ressecaoLateralMm)}`} />
          <Linha k="Corte tibial" v={`mMPTA ${f1(plano.tibia.anguloComponente)}°`} nota={`M ${res(plano.tibia.ressecaoMedialMm)} · L ${res(plano.tibia.ressecaoLateralMm)}`} />
          <Linha k="HKA previsto" v={`${f1(plano.hkaPrevisto)}°`} nota="supõe espaços retangulares (JLCA 0)" />
          {!calibrado && <p className="aviso">Milímetros estimados: escala {f1(mmPx)} mm/px sem marcador de calibração. Os ângulos não dependem dela.</p>}
          {plano.restricaoAplicada && <p className="aviso">A restrição limitou os ângulos do cinemático.</p>}
          {plano.alertas.map((t, i) => <p key={i} className="nota">{t}</p>)}
        </Painel>
        <p className="nota">Radiografia do acervo do OrtoQuestões, sem identificação. Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}
