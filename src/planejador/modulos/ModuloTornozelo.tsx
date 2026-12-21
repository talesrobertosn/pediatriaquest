/**
 * Fratura do tornozelo: leitura guiada de uma AP do tornozelo, para o R1 treinar o traçado.
 *
 * Abre com o EXEMPLO REAL: AP de um tornozelo DIREITO (marcador "R" da imagem) com fratura da fíbula distal,
 * "Maessig dislozierte Weber-B-Fraktur 45W - CR ap - 001" (Hellerhoff, Wikimedia Commons, CC BY-SA 4.0); sem
 * esfera nem régua, a escala de partida é ESTIMADA. Ou abre uma radiografia da própria pessoa (fica só na
 * memória da aba; nada é enviado). O usuário calibra e marca, à mão, o plafond tibial, a cúpula do tálus, os dois
 * lados do espaço medial, os dois lados do espaço tibiofibular e o traço da fíbula. O núcleo só mede o que os
 * pontos definem: escala, ângulo entre a linha do plafond e a da cúpula do tálus e as duas distâncias.
 *
 * Fora de propósito, até revisão clínica: classificação (Weber, Lauge-Hansen, AO/OTA 44), valores de
 * referência ou limites dos espaços, estabilidade, indicação e escolha de implante. Nenhum valor tem faixa,
 * alvo ou recomendação. Numa imagem importada o lado não é inferido.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { BarraExportar } from '../ui/BarraExportar'
import { useMemo, useRef, useState } from 'react'
import { dist, vec, type Vec } from '../nucleo/geometria'
import { Alca, alcaMaisProxima, BarraDesfazer, DuasVistas, Linha, Painel, f1, useArraste, useNumeroSessao, LegendasDaImagem } from './ui'
import { ativo } from '../ativos'
import { chaveDaImagem } from './chaveImagem'
import { AVISO_LOCAL } from './ModuloFraturaRX'
import { dadosTornozelo, type MedidasTornozelo } from '../ui/dadosExportacao'
import { CreditoSobImagem, SobreImagem, URL_LICENCA_CC_BY_SA_4, infoExportacao, type ExemploReal } from './exemploReal'

export type ChTZ = 'calA' | 'calB' | 'plafondA' | 'plafondB' | 'domoA' | 'domoB' | 'cecA' | 'cecB' | 'tfA' | 'tfB' | 'tracoA' | 'tracoB'

/**
 * Marcos de partida na radiografia real do exemplo (822×1485, tornozelo DIREITO: fíbula e lado lateral à
 * esquerda da imagem). Leituras a olho, com grade e contraste realçado: o usuário confere e corrige. Os dois
 * pontos azuis não estão numa esfera (a imagem não tem): marcam 25 mm numa escala ESTIMADA de ≈0,11 mm/px, no
 * fundo escuro à direita da perna.
 */
export const INICIAL_TZ: Record<ChTZ, Vec> = {
  calA: vec(760, 500), calB: vec(760, 727),
  plafondA: vec(295, 711), plafondB: vec(580, 703), domoA: vec(296, 724), domoB: vec(548, 726),
  cecA: vec(567, 760), cecB: vec(581, 760), tfA: vec(302, 622), tfB: vec(324, 622),
  tracoA: vec(158, 552), tracoB: vec(283, 688),
}
const L0 = 822, A0 = 1485
export const EXEMPLO_REAL_TZ: ExemploReal = {
  lado: 'Direito', ladoNota: 'marcador "R" da imagem',
  descricao: 'Radiografia real em AP de um tornozelo direito (marcador "R" na própria imagem) com fratura da fíbula distal, sem identificação (sem nome, data nem instituição). O título da fonte a descreve como fratura de Weber B com desvio discreto; o módulo não classifica. Não há esfera nem régua: a escala é estimada e os milímetros são aproximados. Os pontos de partida são leituras aproximadas.',
  escala: 'sem esfera nem régua na imagem, os pontos azuis marcam uma distância suposta, pelo tamanho típico do tornozelo adulto',
  credito: {
    curto: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0',
    exportacao: 'Radiografia: Hellerhoff, "Maessig dislozierte Weber-B-Fraktur 45W - CR ap - 001", Wikimedia Commons, CC BY-SA 4.0',
    url: 'https://commons.wikimedia.org/wiki/File:Maessig_dislozierte_Weber-B-Fraktur_45W_-_CR_ap_-_001.jpg',
    licenca: 'CC BY-SA 4.0', licencaUrl: URL_LICENCA_CC_BY_SA_4,
    autoria: 'Hellerhoff', obra: '"Maessig dislozierte Weber-B-Fraktur 45W - CR ap - 001", Wikimedia Commons, imagem inteira',
  },
}
/** Primeira etapa no exemplo real, que não tem esfera: os pontos azuis marcam uma distância suposta. */
const TEXTO_CALIBRAR_REAL = 'esta radiografia não tem esfera nem régua: os dois pontos azuis marcam uma distância suposta (25 mm) numa escala estimada, e os milímetros saem aproximados. Na sua radiografia, leve-os às bordas opostas da esfera e informe o diâmetro dela.'

/** Etapas do exemplo guiado: `acao` cabe inteira no "Próximo passo" mesmo a 200%. */
export const ETAPAS_TZ: { titulo: string; acao: string; marcos: ChTZ[]; texto: string }[] = [
  { titulo: 'Calibrar', acao: 'Calibre pela esfera.', marcos: ['calA', 'calB'], texto: 'leve os dois pontos azuis às bordas opostas da esfera de calibração e confira o diâmetro dela no painel (no exemplo, 25 mm).' },
  { titulo: 'Plafond tibial', acao: 'Marque o plafond.', marcos: ['plafondA', 'plafondB'], texto: 'ponha um ponto em cada ponta da superfície articular da tíbia (a linha clara do teto da articulação), do lado lateral ao medial.' },
  { titulo: 'Cúpula do tálus', acao: 'Marque a cúpula.', marcos: ['domoA', 'domoB'], texto: 'ponha um ponto em cada ombro da cúpula do tálus, logo abaixo do plafond: o painel mostra o ângulo entre as duas linhas.' },
  { titulo: 'Espaço medial', acao: 'Marque o espaço medial.', marcos: ['cecA', 'cecB'], texto: 'na mesma altura, marque a borda medial do tálus e a face interna do maléolo medial: o painel mostra a distância entre os dois pontos.' },
  { titulo: 'Espaço tibiofibular', acao: 'Marque o espaço tibiofibular.', marcos: ['tfA', 'tfB'], texto: 'cerca de 1 cm acima do plafond, marque a borda medial da fíbula e o assoalho da incisura fibular da tíbia, na mesma altura: o painel mostra a distância entre eles.' },
  { titulo: 'Traço da fíbula', acao: 'Marque o traço.', marcos: ['tracoA', 'tracoB'], texto: 'leve os pontos vermelhos às duas pontas do traço da fíbula (só desenha a linha; não mede nem classifica).' },
  { titulo: 'Conferir e exportar', acao: 'Confira e exporte.', marcos: [], texto: 'leia as medidas no painel, salve o plano e exporte o PNG ou o relatório. A classificação e a conduta são suas.' },
]
const ETAPA_DO: Partial<Record<ChTZ, number>> = {}
ETAPAS_TZ.forEach((e, i) => e.marcos.forEach((m) => { ETAPA_DO[m] = i }))

const ROT: Record<ChTZ, string> = {
  calA: 'esfera, borda 1', calB: 'esfera, borda 2', plafondA: 'plafond, ponta lateral', plafondB: 'plafond, ponta medial',
  domoA: 'cúpula do tálus, lateral', domoB: 'cúpula do tálus, medial', cecA: 'borda medial do tálus', cecB: 'face interna do maléolo medial',
  tfA: 'borda medial da fíbula', tfB: 'assoalho da incisura fibular da tíbia', tracoA: 'traço da fíbula, ponta 1', tracoB: 'traço da fíbula, ponta 2',
}
const COR = (c: ChTZ) => c.startsWith('cal') ? '#7fd3ff' : c.startsWith('traco') ? 'var(--erro)' : c.startsWith('cec') || c.startsWith('tf') ? 'var(--ouro)' : 'var(--verdete-claro)'

/** Ângulo orientado da linha a→b, em graus. */
const direcao = (a: Vec, b: Vec) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI

/** Medidas que os pontos definem (sem alvo, faixa ou recomendação). */
export function medirTornozelo(p: Record<ChTZ, Vec>, marcadorMm: number): MedidasTornozelo {
  const dCal = dist(p.calA, p.calB)
  const mmPx = dCal > 0 ? marcadorMm / dCal : NaN
  let inclinacao = direcao(p.domoA, p.domoB) - direcao(p.plafondA, p.plafondB)
  while (inclinacao > 90) inclinacao -= 180
  while (inclinacao < -90) inclinacao += 180
  const degenerado = dist(p.plafondA, p.plafondB) === 0 || dist(p.domoA, p.domoB) === 0
  return {
    mmPx, marcadorMm,
    inclinacaoTalusGraus: degenerado ? NaN : Math.abs(inclinacao),
    espacoMedialMm: dist(p.cecA, p.cecB) * mmPx,
    espacoTibiofibularMm: dist(p.tfA, p.tfB) * mmPx,
  }
}

interface Imagem { url: string; largura: number; altura: number; nome: string; arquivo?: File; real?: ExemploReal; sessao: string }
export const EXEMPLO_TZ: Imagem = { url: ativo('casos/tornozelo-weber-b-direito-ap.jpg'), largura: L0, altura: A0, nome: 'exemplo real', real: EXEMPLO_REAL_TZ, sessao: 'tz:real-v1' }
const CHAVE_EXEMPLO = 'oq-sp-tz:exemplo-aberto'
let ultimaImagem: Imagem | null = null

export function ModuloTornozelo() {
  const [img, setImgEstado] = useState<Imagem | null>(() => {
    if (ultimaImagem) return ultimaImagem
    try { return sessionStorage.getItem(CHAVE_EXEMPLO) === '0' ? null : EXEMPLO_TZ } catch { return EXEMPLO_TZ }
  })
  const setImg = (i: Imagem) => {
    ultimaImagem = i; setImgEstado(i)
    try { sessionStorage.setItem(CHAVE_EXEMPLO, i.real ? '1' : '0') } catch { /* sem sessão */ }
  }
  const [erro, setErro] = useState<string | null>(null)
  const abrir = (f: File) => {
    const url = URL.createObjectURL(f); const el = new Image()
    el.onload = () => { void chaveDaImagem(f, el.naturalWidth, el.naturalHeight).then((k) => { setErro(null); setImg({ url, largura: el.naturalWidth, altura: el.naturalHeight, nome: f.name, arquivo: f, sessao: `tz:${k}` }) }) }
    el.onerror = () => { URL.revokeObjectURL(url); setErro('Não foi possível abrir este arquivo como imagem. Nada foi trocado.') }
    el.src = url
  }
  const botao = <label className="botao">{img && !img.real ? 'Trocar a radiografia' : 'Abrir radiografia do tornozelo (AP)'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) abrir(f) }} /></label>
  if (!img) return (
    <div className="modulo vazio">
      <div className="vazio-centro">
        <h2>Fratura do tornozelo</h2>
        <button type="button" className="primario" onClick={() => setImg(EXEMPLO_TZ)}>Abrir o exemplo (radiografia real, tornozelo direito)</button>
        {botao}
        <p className="nota aviso-local">{AVISO_LOCAL}</p>
        {erro && <p className="aviso" role="alert">{erro}</p>}
      </div>
    </div>
  )
  return <ComImagem key={img.sessao} img={img} botao={botao} voltarAoExemplo={img.real ? null : <button type="button" onClick={() => setImg(EXEMPLO_TZ)}>Usar o exemplo (RX real)</button>} erro={erro} />
}

function inicial(w: number, h: number): Record<ChTZ, Vec> {
  const r = {} as Record<ChTZ, Vec>
  for (const c of Object.keys(INICIAL_TZ) as ChTZ[]) r[c] = vec((INICIAL_TZ[c].x / L0) * w, (INICIAL_TZ[c].y / A0) * h)
  return r
}
const limitar = (v: number, a: number, b: number, padrao: number) => (Number.isFinite(v) && v >= a && v <= b ? v : padrao)

function ComImagem({ img, botao, voltarAoExemplo, erro }: { img: Imagem; botao: React.ReactNode; voltarAoExemplo: React.ReactNode; erro: string | null }) {
  const marcos0 = useMemo(() => inicial(img.largura, img.altura), [img.largura, img.altura])
  const a = useArraste<ChTZ>(marcos0, img.sessao)
  const p = a.p
  const [marcadorBruto, setMarcador] = useNumeroSessao(`${img.sessao}:marcador`, 25)
  const marcadorMm = limitar(marcadorBruto, 5, 100, 25)
  const [etapaBruta, setEtapa] = useNumeroSessao(`${img.sessao}:etapa`, 0)
  const etapa = limitar(Math.round(etapaBruta), 0, ETAPAS_TZ.length - 1, 0)
  const m = useMemo(() => medirTornozelo(p, marcadorMm), [p, marcadorMm])
  const e = ETAPAS_TZ[etapa]
  const dados = dadosTornozelo({ m, real: img.real ? infoExportacao(img.real) : undefined, etapa: e.titulo })
  const rot = (c: ChTZ) => (img.real && c === 'calA' ? 'escala estimada, ponto 1' : img.real && c === 'calB' ? 'escala estimada, ponto 2' : ROT[c])
  const textoEtapa = (i: number) => (img.real && i === 0 ? TEXTO_CALIBRAR_REAL : ETAPAS_TZ[i].texto)
  const acaoEtapa = (i: number) => (img.real && i === 0 ? 'Confira a escala.' : ETAPAS_TZ[i].acao)
  // ponto ativo: o último tocado, focado ou escolhido no painel (o ajuste fino move só ele)
  const [ativoEscolhido, setAtivo] = useState<ChTZ | null>(null)
  const tocouEm = useRef(0)
  const ativoValido = ativoEscolhido && ETAPA_DO[ativoEscolhido] === etapa ? ativoEscolhido : (e.marcos[0] ?? null)
  const mover1 = (d: Vec) => { if (ativoValido) a.teclar(ativoValido)(d) }
  // vista ampliada: cerca os pontos de partida da etapa (a pinça), ou a articulação inteira
  const { zoom, meia } = useMemo(() => {
    const cs = e.marcos.length ? e.marcos : (['plafondA', 'plafondB', 'cecB', 'tfA'] as ChTZ[])
    const xs = cs.map((c) => marcos0[c].x), ys = cs.map((c) => marcos0[c].y)
    const folga = 0.09 * img.largura
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const mm = Math.min(0.4 * img.largura, Math.max(0.12 * img.largura, (x1 - x0) / 2 + folga, (y1 - y0 + 2 * folga) / 1.875))
    return { zoom: vec((x0 + x1) / 2, (y0 + y1) / 2 - 0.0625 * mm), meia: mm }
  }, [e, marcos0, img.largura])
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={zoom} geral={`0 0 ${img.largura} ${img.altura}`} meia={meia} kZoom={0.5} chave="trauma-tornozelo"
        nomeGeral="Tornozelo inteiro" nomeZoom="Articulação ampliada" curtoGeral="Inteiro" curtoZoom="Articulação"
        selo={img.real ? { curto: 'RX real', longo: 'radiografia real de fonte aberta (crédito sob a imagem), tornozelo direito' } : undefined}
        rodape={img.real ? <CreditoSobImagem ex={img.real} /> : undefined}
        proximo={<><span className="acao-curta">{etapa + 1}/{ETAPAS_TZ.length} · {acaoEtapa(etapa)}</span> {textoEtapa(etapa)}</>}
        cena={(k) => <>
          <image href={img.url} x={0} y={0} width={img.largura} height={img.altura} />
          <line className="regua" x1={p.calA.x} y1={p.calA.y} x2={p.calB.x} y2={p.calB.y} />
          <line className="eixo-f" x1={p.plafondA.x} y1={p.plafondA.y} x2={p.plafondB.x} y2={p.plafondB.y} />
          <line className="eixo-f contra" x1={p.domoA.x} y1={p.domoA.y} x2={p.domoB.x} y2={p.domoB.y} />
          <line className="articular" x1={p.cecA.x} y1={p.cecA.y} x2={p.cecB.x} y2={p.cecB.y} />
          <line className="articular" x1={p.tfA.x} y1={p.tfA.y} x2={p.tfB.x} y2={p.tfB.y} />
          <line className="corte" x1={p.tracoA.x} y1={p.tracoA.y} x2={p.tracoB.x} y2={p.tracoB.y} />
          {(Object.keys(p) as ChTZ[]).map((c) => {
            const daEtapa = ETAPA_DO[c] === etapa
            const eAtivo = daEtapa && c === ativoValido
            return <g key={c} className={[daEtapa ? 'alca-etapa' : e.marcos.length ? 'alca-fora-etapa' : '', eAtivo ? 'alca-ativa' : ''].join(' ').trim() || undefined}
              data-marco={c}
              onFocus={() => { if (Date.now() - tocouEm.current > 400) setAtivo(c) }}
              onPointerDownCapture={(ev) => {
                tocouEm.current = Date.now()
                const s = (ev.target as SVGElement).ownerSVGElement; const mtx = s?.getScreenCTM()
                if (ev.pointerType === 'mouse' || !s || !mtx) { setAtivo(c); return }
                const pt = s.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY
                const q = pt.matrixTransform(mtx.inverse())
                setAtivo(alcaMaisProxima(c, vec(q.x, q.y), p))
              }}>
              <Alca k={k} p={p[c]} onDown={a.pegar(c)} nome={`${rot(c)}${eAtivo ? ', ponto ativo' : ''}`} aoTeclado={a.teclar(c)} cor={COR(c)}
                rotulo={daEtapa ? `${rot(c)}${eAtivo && e.marcos.length > 1 ? ' ●' : ''}` : undefined} />
            </g>
          })}
        </>} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano chaveSessao={img.sessao} esperado={{ modulo: 'fratura-tornozelo', nomeModulo: 'Fratura do tornozelo', caso: img.real ? 'exemplo-real-tz-v1' : `imagem-local-${img.largura}x${img.altura}`, nomeCaso: img.real ? 'exemplo real (tornozelo direito)' : 'sua radiografia', lado: null, marcos: Object.keys(marcos0), numeros: { marcador: [5, 100] }, opcoes: {}, imagem: { largura: img.largura, altura: img.altura }, imagemLocal: !img.real,
          segmentos: [['calA', 'calB'], ['plafondA', 'plafondB'], ['domoA', 'domoB']],
          ensaio: (mm, n) => medirTornozelo(mm as Record<ChTZ, Vec>, n.marcador).espacoMedialMm }}
          valores={() => ({ marcos: a.p, numeros: { marcador: marcadorMm }, opcoes: {} })}
          padrao={{ marcos: marcos0, numeros: { marcador: 25 }, opcoes: {} }}
          marcos={a} bytesImagem={img.arquivo ? () => img.arquivo!.arrayBuffer() : undefined}
          aplicarValores={(v) => setMarcador(v.numeros.marcador)} />
        <BarraDesfazer a={a} />
        <Painel titulo="Exemplo guiado">
          {img.real && <p className="nota" role="note"><b>Radiografia real, tornozelo direito</b> (marcador "R" da imagem), de fonte aberta; o crédito fica sob a imagem e sai no PNG e no relatório. Os pontos de partida são leituras aproximadas: confira e corrija. Os valores servem para treinar o traçado, não são referência clínica.</p>}
          {img.real && <SobreImagem ex={img.real} />}
          <ol className="etapas-tt">
            {ETAPAS_TZ.map((x, i) => <li key={x.titulo} aria-current={i === etapa ? 'step' : undefined}><button type="button" className={i === etapa ? 'on' : ''} onClick={() => setEtapa(i)}>{i + 1}. {x.titulo}</button></li>)}
          </ol>
          <p className="nota" aria-live="polite"><b>Etapa {etapa + 1}:</b> {textoEtapa(etapa)}</p>
          <div className="barra-plano">
            <button type="button" disabled={etapa === 0} onClick={() => setEtapa(etapa - 1)}>← Etapa anterior</button>
            <button type="button" className="primario" disabled={etapa === ETAPAS_TZ.length - 1} onClick={() => setEtapa(etapa + 1)}>Próxima etapa →</button>
          </div>
          {e.marcos.length > 0 && (
            <div className="ponto-ativo" role="group" aria-label="Ponto ativo e ajuste fino">
              <p className="nota" aria-live="polite">Ponto ativo: <b>{ativoValido ? rot(ativoValido) : '—'}</b>. Toque no ponto, use Tab ou escolha abaixo; as setas movem só o ativo.</p>
              <div className="seg">
                {e.marcos.map((c) => <button key={c} type="button" aria-pressed={c === ativoValido} className={c === ativoValido ? 'on' : ''} onClick={() => setAtivo(c)}>{rot(c)}</button>)}
              </div>
              <div className="ajuste-fino">
                <button type="button" aria-label="Mover o ponto ativo 1 px para a esquerda" onClick={() => mover1(vec(-1, 0))}>←</button>
                <button type="button" aria-label="Mover o ponto ativo 1 px para cima" onClick={() => mover1(vec(0, -1))}>↑</button>
                <button type="button" aria-label="Mover o ponto ativo 1 px para baixo" onClick={() => mover1(vec(0, 1))}>↓</button>
                <button type="button" aria-label="Mover o ponto ativo 1 px para a direita" onClick={() => mover1(vec(1, 0))}>→</button>
              </div>
            </div>
          )}
          <p className="nota">Os pontos começam numa posição de partida. Arraste com o dedo ou o mouse; no teclado, Tab até o ponto e as setas. Os pontos da etapa atual ficam destacados e com nome.</p>
        </Painel>
        <Painel titulo="Calibração">
          <label className="campo">{img.real ? 'Distância suposta entre os pontos azuis' : 'Diâmetro da esfera'} <input type="number" min={5} max={100} step={0.5} value={marcadorMm} onChange={(ev) => setMarcador(+ev.target.value)} /> mm</label>
          <Linha k={img.real ? 'Escala estimada' : 'Escala'} v={Number.isFinite(m.mmPx) ? `${m.mmPx.toFixed(3).replace('.', ',')} mm/px` : '—'} nota={img.real ? 'distância suposta ÷ distância entre os dois pontos azuis; sem esfera nem régua na imagem' : 'diâmetro informado ÷ distância entre os dois pontos azuis'} />
          {img.real && <p className="aviso">Esta radiografia não tem esfera nem régua: a escala do exemplo é uma <b>estimativa</b> (≈0,11 mm/px, pelo tamanho típico do tornozelo adulto) e todos os milímetros são aproximados. O ângulo não depende dela.</p>}
          <p className="nota">Sem esfera na sua imagem, use outro objeto de tamanho conhecido na mesma altura do osso. O ângulo não depende da escala; os milímetros dependem.</p>
        </Painel>
        <Painel titulo="Medidas (só o que os pontos definem)">
          <Linha k="Ângulo entre plafond e cúpula do tálus" v={Number.isFinite(m.inclinacaoTalusGraus) ? `${f1(m.inclinacaoTalusGraus)}°` : '—'} nota="entre a linha das duas pontas do plafond e a linha dos dois ombros da cúpula" />
          <Linha k="Espaço medial" v={`${f1(m.espacoMedialMm)} mm`} nota="entre a borda medial do tálus e a face interna do maléolo medial, como marcadas" />
          <Linha k="Espaço tibiofibular" v={`${f1(m.espacoTibiofibularMm)} mm`} nota="entre a borda medial da fíbula e o assoalho da incisura fibular da tíbia, como marcados" />
          <p className="nota">Nenhuma faixa, valor de referência, alvo ou recomendação: a classificação, a estabilidade e a conduta não são feitas aqui e dependem de revisão clínica.</p>
        </Painel>
        <Painel titulo="Imagem">
          <div className="barra-plano">{botao}{voltarAoExemplo}</div>
          <p className="nota aviso-local">{AVISO_LOCAL}</p>
          {!img.real && <p className="nota">O lado e a incidência da sua imagem não são deduzidos: confira a letra de lado e a incidência na própria radiografia.</p>}
          {erro && <p className="aviso" role="alert">{erro}</p>}
        </Painel>
        <p className="nota">{img.real ? 'Radiografia real de fonte aberta (CC BY-SA 4.0), sem identificação.' : 'A imagem fica só neste aparelho.'} Educacional; não validado clinicamente.</p>
        <LegendasDaImagem />
      </aside>
    </div>
  )
}
