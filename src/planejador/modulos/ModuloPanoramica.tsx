/**
 * Panorâmica real de membros inferiores (acervo do Tales, anonimizado). Marcos iniciais lidos
 * em grade e corrigíveis arrastando. Mostra alinhamento + CPAK, osteotomia pela linha de carga
 * (tíbia ou fêmur distal), plano de ATJ coronal e, no caso com pós-operatório, a comparação do
 * plano com o resultado real. Todo número vem do núcleo determinístico.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { useMemo, useState } from 'react'
import { dist, esc, soma, sub, unit, vec, type Vec } from '../nucleo/geometria'
import { avaliarAlinhamento, type MarcosMembro } from '../nucleo/membro'
import { planejarATJ, type Filosofia } from '../nucleo/atj'
import { alturaCunha, corrigirPorLinhaDeCarga, girarEmTorno, type NivelOsteotomia } from '../nucleo/osteotomia'
import { CASOS, res, sugerirCortes, type Caso, type ChaveM, type Lado } from './casoPanoramica'
import { useNumeroSessao, Alca, BarraDesfazer, DuasVistas, Linha, Painel, f1, useArraste, LegendasDaImagem } from './ui'
import { nomeMarco } from './nomesMarcos'
import { BarraExportar } from '../ui/BarraExportar'
import { dadosPanoramica } from '../ui/dadosExportacao'
import { chaveDaImagem } from './chaveImagem'

/** Panorâmica aberta pela pessoa: fica só neste aparelho (endereço local do navegador, nada é enviado). */
function casoDoArquivo(id: string, url: string, largura: number, altura: number, nome: string): Caso {
  const P = (x: number, y: number) => vec(x * largura, y * altura)
  return {
    id, nome: `Sua imagem · ${nome}`, arquivo: url, largura, altura, vista: `0 0 ${largura} ${altura}`,
    mmPorPxPadrao: 1, avisoEscala: 'Imagem sua, sem calibração: informe a escala (mm por pixel) a partir de um objeto de tamanho conhecido. Sem isso, só os ângulos valem.',
    descricao: 'Os marcos começam numa posição genérica. Arraste cada um para o ponto certo antes de ler qualquer número.',
    lados: {
      D: { quadril: P(0.3, 0.1), joelhoFemur: P(0.32, 0.55), joelhoTibia: P(0.32, 0.565), tornozelo: P(0.33, 0.95), condiloLateral: P(0.25, 0.555), condiloMedial: P(0.39, 0.555), planaltoLateral: P(0.25, 0.57), planaltoMedial: P(0.39, 0.57) },
      E: { quadril: P(0.7, 0.1), joelhoFemur: P(0.68, 0.55), joelhoTibia: P(0.68, 0.565), tornozelo: P(0.67, 0.95), condiloMedial: P(0.61, 0.555), condiloLateral: P(0.75, 0.555), planaltoMedial: P(0.61, 0.57), planaltoLateral: P(0.75, 0.57) },
    },
  }
}

/**
 * Imagens abertas do aparelho nesta aba, cada uma com o seu trabalho (marcos, escala, desfazer), pela
 * chave do conteúdo: abrir outra não apaga a anterior (as duas ficam no seletor) e reabrir a mesma
 * reencontra o trabalho. O arquivo fica só na memória da página (para conferir um plano reaberto; nunca é salvo).
 */
const proprios = new Map<string, { caso: Caso; arquivo: File }>()
/** caso aberto por último: voltar à rota (glossário, outra aba) reabre o mesmo, não o exemplo */
let ultimoCaso: string | undefined
const porId = (id: string) => proprios.get(id)?.caso || CASOS.find((c) => c.id === id) || CASOS[0]
const Q = new URLSearchParams(location.search)

const ROT: Record<ChaveM, string> = { quadril: 'cabeça femoral', joelhoFemur: '', joelhoTibia: '', tornozelo: 'tornozelo', condiloMedial: '', condiloLateral: '', planaltoMedial: '', planaltoLateral: '' }

export function ModuloPanoramica() {
  const [casoId, setCasoIdEstado] = useState(() => (ultimoCaso && (proprios.has(ultimoCaso) || CASOS.some((c) => c.id === ultimoCaso)) ? ultimoCaso : Q.get('caso') ?? CASOS[0].id))
  const setCasoId = (id: string) => { ultimoCaso = id; setCasoIdEstado(id) }
  const caso = porId(casoId)
  const lados = Object.keys(caso.lados) as Lado[]
  const [lado, setLado] = useState<Lado>((Q.get('lado') as Lado) ?? 'D')
  const ladoOk = lados.includes(lado) ? lado : lados[0]
  return <Painelado key={caso.id + ladoOk} caso={caso} lado={ladoOk} setCaso={setCasoId} setLado={setLado} lados={lados} />
}

function Painelado({ caso, lado, setCaso, setLado, lados }: { caso: Caso; lado: Lado; setCaso: (s: string) => void; setLado: (l: Lado) => void; lados: Lado[] }) {
  const m0 = caso.lados[lado]!
  // nível inicial pela origem da deformidade: o osso cujo ângulo mais se afasta do normal (mLDFA 87,5°, mMPTA 87°; Paley)
  const al0 = avaliarAlinhamento(m0 as MarcosMembro)
  const nivelIni: NivelOsteotomia = (Q.get('nivel') as NivelOsteotomia) ?? (Math.abs(al0.mLDFA - 87.5) > Math.abs(al0.mMPTA - 87) ? 'femur' : 'tibia')
  const cortes0 = sugerirCortes(m0 as MarcosMembro, nivelIni)
  const marcos0 = { ...m0, ...cortes0, reguaA: caso.regua?.a ?? vec(-99, -99), reguaB: caso.regua?.b ?? vec(-99, -99) }
  const a = useArraste<ChaveM | 'dobradica' | 'entrada' | 'reguaA' | 'reguaB'>(marcos0, `pan:${caso.id}:${lado}`)
  const alvo0 = Number(Q.get('alvo') ?? (al0.desvioHka < 0 ? 62.5 : 50))
  const fil0 = (Q.get('filosofia') as Filosofia) ?? 'mecanico'
  const [nivel, setNivel] = useState<NivelOsteotomia>(nivelIni)
  const [alvo, setAlvo] = useState(alvo0)
  const [fil, setFil] = useState<Filosofia>(fil0)
  const [mmManual, setMmManual] = useNumeroSessao(`pan:${caso.id}:escala`, caso.mmPorPxPadrao)
  const secao0 = (Q.get('secao') as 'osteo' | 'atj') ?? 'osteo'
  const [secao, setSecao] = useState<'osteo' | 'atj'>(secao0)
  const imagemLocal = caso.id.startsWith('proprio-')
  const esperadoPlano = {
    modulo: 'panoramica', nomeModulo: 'Panorâmica', caso: imagemLocal ? `imagem-local-${caso.largura}x${caso.altura}` : caso.id, nomeCaso: imagemLocal ? 'sua imagem' : caso.nome,
    lado, marcos: Object.keys(marcos0), numeros: { escala: [0.01, 5] as [number, number], alvo: [0, 100] as [number, number] },
    opcoes: { nivel: ['tibia', 'femur'], filosofia: ['mecanico', 'anatomico', 'cinematico', 'cinematico-restrito'], secao: ['osteo', 'atj'] }, imagem: { largura: caso.largura, altura: caso.altura }, imagemLocal,
    ensaio: (mm: Record<string, { x: number; y: number }>, n: Record<string, number>) => avaliarAlinhamento(mm as unknown as MarcosMembro, n.escala), 
    segmentos: [...[['quadril', 'joelhoFemur'], ['joelhoTibia', 'tornozelo'], ['condiloMedial', 'condiloLateral'], ['planaltoMedial', 'planaltoLateral']], ['dobradica', 'entrada'], ...(caso.regua ? [['reguaA', 'reguaB']] : [])] as [string, string][],
  }
  const m: MarcosMembro = { quadril: a.p.quadril, joelhoFemur: a.p.joelhoFemur, joelhoTibia: a.p.joelhoTibia, tornozelo: a.p.tornozelo, condiloMedial: a.p.condiloMedial, condiloLateral: a.p.condiloLateral, planaltoMedial: a.p.planaltoMedial, planaltoLateral: a.p.planaltoLateral }
  const mmPx = caso.regua ? caso.regua.mm / dist(a.p.reguaA, a.p.reguaB) : mmManual
  const al = useMemo(() => avaliarAlinhamento(m, mmPx), [JSON.stringify(m), mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const osteo = useMemo(() => {
    try {
      const c = corrigirPorLinhaDeCarga(m, a.p.dobradica, alvo / 100, nivel)
      const cunha = alturaCunha(a.p.entrada, a.p.dobradica, c.anguloGraus)
      // a cunha abre se o lado distal do corte, junto à entrada, se afasta do proximal
      const desce = unit(sub(m.tornozelo, m.joelhoTibia ?? m.joelhoFemur))
      const pDist = soma(a.p.entrada, esc(desce, 5))
      const d = sub(girarEmTorno(pDist, a.p.dobradica, c.rotacaoGraus), pDist)
      const abre = d.x * desce.x + d.y * desce.y > 0
      return { c, cunha, abre, depois: avaliarAlinhamento(c.marcos, mmPx) }
    } catch (e) { return { erro: (e as Error).message } }
  }, [JSON.stringify(m), a.p.dobradica, a.p.entrada, alvo, nivel, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const plano = useMemo(() => planejarATJ(m, { filosofia: fil, espessuraFemoralDistalMm: 9, espessuraTibialMm: 10 }, mmPx), [JSON.stringify(m), fil, mmPx]) // eslint-disable-line react-hooks/exhaustive-deps
  const posCaso = caso.pos ? porId(caso.pos.caso) : undefined
  const posAl = posCaso?.lados[lado] ? avaliarAlinhamento(posCaso.lados[lado] as MarcosMembro) : undefined

  const ln = (p: Vec, q: Vec, cls: string, ext = 0) => { const d = unit(sub(q, p)); const A = soma(p, esc(d, -ext)), B = soma(q, esc(d, ext)); return <line className={cls} x1={A.x} y1={A.y} x2={B.x} y2={B.y} /> }
  const marcosVisiveis = (Object.keys(a.p) as (keyof typeof a.p)[]).filter((c) => (c.startsWith('regua') ? !!caso.regua : (c === 'dobradica' || c === 'entrada') ? secao === 'osteo' : true))
  const joelho = m.joelhoTibia ?? m.joelhoFemur
  const dados = dadosPanoramica({
    lado, calibrado: !!caso.regua, mmPx, caso: caso.nome, al, secao, nivel, alvoPct: alvo,
    osteo: 'c' in osteo && osteo.c ? { anguloGraus: osteo.c.anguloGraus, abre: osteo.abre, alturaMm: osteo.cunha.alturaPx * mmPx, comprimentoMm: osteo.cunha.comprimentoOsteotomiaPx * mmPx, depois: osteo.depois } : undefined,
    atj: { fil, plano },
  })

  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={joelho} geral={caso.vista} meia={90} kZoom={0.32} chave="joelho-panoramica" proximo="confira se cada ponto está no marco certo (cabeça do fêmur, centro do joelho, tornozelo e linhas articulares) e arraste o que estiver fora. Depois leia HKA, MAD e os ângulos no painel." cena={(k) => <>
        <image href={caso.arquivo} x={0} y={0} width={caso.largura} height={caso.altura} />
        {ln(m.quadril, m.tornozelo, 'eixo')}
        {ln(m.quadril, m.joelhoFemur, 'eixo-f')}
        {ln(joelho, m.tornozelo, 'eixo-f')}
        {ln(m.condiloMedial, m.condiloLateral, 'articular', 15)}
        {ln(m.planaltoMedial, m.planaltoLateral, 'articular', 15)}
        {secao === 'osteo' && 'c' in osteo && osteo.c && <g>
          {ln(osteo.c.marcos.quadril, osteo.c.marcos.tornozelo, 'miniaci')}
          {ln(a.p.entrada, a.p.dobradica, 'osteotomia')}
          <circle cx={osteo.c.marcos.tornozelo.x} cy={osteo.c.marcos.tornozelo.y} r={7 * k} className="novo" />
          {nivel === 'femur' && ln(osteo.c.marcos.planaltoMedial, osteo.c.marcos.planaltoLateral, 'articular novo-art', 10)}
        </g>}
        {secao === 'atj' && <>
          <line className="corte" x1={plano.femur.a.x} y1={plano.femur.a.y} x2={plano.femur.b.x} y2={plano.femur.b.y} />
          <line className="corte" x1={plano.tibia.a.x} y1={plano.tibia.a.y} x2={plano.tibia.b.x} y2={plano.tibia.b.y} />
        </>}
        {caso.regua && <>{ln(a.p.reguaA, a.p.reguaB, 'regua')}</>}
        {marcosVisiveis.map((c) => <Alca key={c} k={k} p={a.p[c]} onDown={a.pegar(c)} nome={nomeMarco(c)} aoTeclado={a.teclar(c)}
          rotulo={k === 1 ? (c === 'reguaA' ? 'régua' : c in ROT ? ROT[c as ChaveM] || undefined : undefined) : (c === 'dobradica' ? 'dobradiça' : c === 'entrada' ? 'entrada' : undefined)}
          cor={c === 'dobradica' || c === 'entrada' ? 'var(--erro)' : c.startsWith('regua') ? '#7fd3ff' : c.startsWith('joelho') ? 'var(--verdete-claro)' : 'var(--ouro)'} />)}
      </>} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano esperado={esperadoPlano} chaveSessao={`pan:${caso.id}:${lado}`}
          valores={() => ({ marcos: a.p, numeros: { escala: mmManual, alvo }, opcoes: { nivel, filosofia: fil, secao } })}
          padrao={{ marcos: marcos0, numeros: { escala: caso.mmPorPxPadrao, alvo: alvo0 }, opcoes: { nivel: nivelIni, filosofia: fil0, secao: secao0 } }}
          marcos={a} bytesImagem={imagemLocal ? async () => { const x = proprios.get(caso.id); return x ? await x.arquivo.arrayBuffer() : null } : undefined}
          aplicarValores={(p) => { setMmManual(p.numeros.escala); setAlvo(p.numeros.alvo); setNivel(p.opcoes.nivel as NivelOsteotomia); setFil(p.opcoes.filosofia as Filosofia); setSecao(p.opcoes.secao as 'osteo' | 'atj') }} />
        <BarraDesfazer a={a} />
        <Painel titulo="Radiografia real · panorâmica em carga">
          <select className="campo-sel" value={caso.id} onChange={(e) => setCaso(e.target.value)}>
            {CASOS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            {[...proprios.values()].map((x, i, todos) => <option key={x.caso.id} value={x.caso.id}>{x.caso.nome}{todos.filter((y) => y.caso.nome === x.caso.nome).length > 1 ? ` (${todos.filter((y, j) => j <= i && y.caso.nome === x.caso.nome).length})` : ''}</option>)}
          </select>
          <label className="botao">Abrir minha panorâmica<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => {
            const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
            const url = URL.createObjectURL(f); const img = new Image()
            img.onload = () => { void chaveDaImagem(f, img.naturalWidth, img.naturalHeight).then((k) => {
              const id = `proprio-${k}`
              if (!proprios.has(id)) proprios.set(id, { caso: casoDoArquivo(id, url, img.naturalWidth, img.naturalHeight, f.name), arquivo: f })
              else URL.revokeObjectURL(url)
              setCaso(id)
            }) }
            img.src = url
          }} /></label>
          {lados.length > 1 && <div className="seg">{lados.map((l) => <button key={l} className={l === lado ? 'on' : ''} onClick={() => setLado(l)}>{l === 'D' ? 'Membro direito' : 'Membro esquerdo'}</button>)}</div>}
          <p className="nota">{caso.descricao}</p>
          {caso.regua
            ? <Linha k="Calibração pela régua" v={`${mmPx.toFixed(3).replace('.', ',')} mm/px`} nota={caso.regua.texto} />
            : <><p className="aviso">{caso.avisoEscala}</p><label className="campo">Escala <input type="number" step={0.01} value={mmManual} onChange={(e) => setMmManual(+e.target.value)} /> mm/px</label></>}
        </Painel>
        <Painel titulo="Alinhamento">
          <Linha k="HKA" v={`${f1(al.hka180)}°`} nota={al.desvioHka < 0 ? `varo ${f1(-al.desvioHka)}°` : `valgo ${f1(al.desvioHka)}°`} />
          <Linha k="mLDFA · mMPTA" v={`${f1(al.mLDFA)}° · ${f1(al.mMPTA)}°`} />
          <Linha k="JLCA" v={`${f1(al.JLCA)}°`} />
          <Linha k="MAD" estimada={!caso.regua} v={`${f1(Math.abs(al.madMm!))} mm`} nota={al.madMm! > 0 ? 'eixo medial ao joelho' : 'eixo lateral ao joelho'} />
          <Linha k="Linha de carga" v={`${f1(al.wblPct)}%`} nota="da borda medial do planalto" />
          <Linha k="CPAK" v={`tipo ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][al.cpak.tipo - 1]}`} nota={`aHKA ${f1(al.aHKA)}° · JLO ${f1(al.JLO)}° (MacDessi 2021)`} />
        </Painel>
        <div className="seg">
          <button className={secao === 'osteo' ? 'on' : ''} onClick={() => setSecao('osteo')}>Osteotomia</button>
          <button className={secao === 'atj' ? 'on' : ''} onClick={() => setSecao('atj')}>Artroplastia</button>
        </div>
        {secao === 'osteo' && (
          <Painel titulo="Osteotomia pela linha de carga">
            <div className="seg">
              <button className={nivel === 'tibia' ? 'on' : ''} onClick={() => { setNivel('tibia'); const s = sugerirCortes(m, 'tibia'); a.setP((o) => ({ ...o, ...s })) }}>Tíbia proximal</button>
              <button className={nivel === 'femur' ? 'on' : ''} onClick={() => { setNivel('femur'); const s = sugerirCortes(m, 'femur'); a.setP((o) => ({ ...o, ...s })) }}>Fêmur distal</button>
            </div>
            <label className="campo">Alvo no planalto <input type="range" min={30} max={70} step={0.5} value={alvo} onChange={(e) => setAlvo(+e.target.value)} /> {f1(alvo)}%</label>
            <p className="nota">O alvo é decisão do cirurgião: 50% neutraliza; 62–66% é uma das referências para varo medial, não regra universal. No valgo, a correção costuma ser femoral quando o mLDFA é a origem.</p>
            {'erro' in osteo ? <p className="aviso">{osteo.erro}</p> : <>
              <Linha k="Ângulo de correção" v={`${f1(osteo.c.anguloGraus)}°`} />
              <Linha k={osteo.abre ? 'Cunha de abertura' : 'Cunha de fechamento'} estimada={!caso.regua} v={`${f1(osteo.cunha.alturaPx * mmPx)} mm`} nota={`osteotomia de ${f1(osteo.cunha.comprimentoOsteotomiaPx * mmPx)} mm`} />
              <Linha k="Depois: HKA" v={`${f1(osteo.depois.hka180)}°`} />
              <Linha k="Depois: mLDFA · mMPTA" v={`${f1(osteo.depois.mLDFA)}° · ${f1(osteo.depois.mMPTA)}°`} />
              <Linha k="Depois: JLO (MacDessi)" v={`${f1(osteo.depois.JLO)}°`} nota={Math.abs(osteo.depois.JLO - 180) > 4 ? 'obliquidade articular fora da faixa usual' : undefined} />
              <p className="nota">Origem da deformidade (Paley): mLDFA {f1(al.mLDFA)}° (normal 85–90) · mMPTA {f1(al.mMPTA)}° (normal 85–90). Corrigir no osso que está fora da faixa evita obliquidade da interlinha.</p>
            </>}
          </Painel>
        )}
        {secao === 'atj' && (
          <Painel titulo="ATJ: cortes coronais">
            <div className="seg">
              {(['mecanico', 'anatomico', 'cinematico', 'cinematico-restrito'] as Filosofia[]).map((x) => (
                <button key={x} className={fil === x ? 'on' : ''} onClick={() => setFil(x)}>{{ mecanico: 'Mecânico', anatomico: 'Anatômico', cinematico: 'Cinemático', 'cinematico-restrito': 'Cin. restrito' }[x]}</button>
              ))}
            </div>
            <Linha k="Fêmur" v={`M ${res(plano.femur.ressecaoMedialMm)} · L ${res(plano.femur.ressecaoLateralMm)}`} nota={`componente a mLDFA ${f1(plano.femur.anguloComponente)}°`} />
            <Linha k="Tíbia" v={`M ${res(plano.tibia.ressecaoMedialMm)} · L ${res(plano.tibia.ressecaoLateralMm)}`} nota={`componente a mMPTA ${f1(plano.tibia.anguloComponente)}°`} />
            <Linha k="HKA previsto" v={`${f1(plano.hkaPrevisto)}°`} nota="supõe espaços equilibrados" />
            {posAl && <>
              <h3>Comparação com o pós-operatório real</h3>
              <Linha k="HKA antes → previsto → real" v={`${f1(al.hka180)}° → ${f1(plano.hkaPrevisto)}° → ${f1(posAl.hka180)}°`} nota={caso.pos!.nota} />
              <Linha k="Componentes reais" v={`mLDFA ${f1(posAl.mLDFA)}° · mMPTA ${f1(posAl.mMPTA)}°`} />
            </>}
            {[plano.femur.ressecaoMedialMm, plano.femur.ressecaoLateralMm, plano.tibia.ressecaoMedialMm, plano.tibia.ressecaoLateralMm].some((v) => v < 0) && <p className="aviso">O plano não toca um dos compartimentos: há defeito ósseo nesse lado na projeção AP (no valgo, típico no côndilo e no planalto laterais). Confira na TC ou no intraoperatório.</p>}
            {plano.alertas.map((t, i) => <p key={i} className="nota">{t}</p>)}
          </Painel>
        )}
        <p className="nota">Radiografia do acervo do OrtoQuestões, sem identificação. Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}
