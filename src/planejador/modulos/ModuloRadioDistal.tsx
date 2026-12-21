/**
 * Fratura do rádio distal: leitura guiada da PA e do perfil do punho, para o R1 treinar o traçado.
 *
 * Abre com o EXEMPLO REAL: fratura de Colles de um punho ESQUERDO (marcador "L" da imagem), PA e perfil de
 * "Colles' Fracture of Radius" (Lucien Monfils, Wikimedia Commons, CC BY-SA 4.0), recortados em duas imagens e
 * postos lado a lado na mesma escala; sem esfera nem régua, a escala de partida é ESTIMADA. Ou abre uma
 * radiografia da própria pessoa (fica só na memória da aba; nada é enviado). O usuário calibra e marca, à mão, o
 * eixo do rádio na PA, a ponta do estiloide radial, o canto ulnar da superfície articular do rádio, a
 * superfície distal da cabeça da ulna, o eixo do rádio no perfil e as bordas volar e dorsal. O núcleo só mede o
 * que os pontos definem: escala, inclinação da linha articular na PA, altura entre o estiloide e o canto ulnar,
 * diferença de nível entre a ulna e o canto ulnar do rádio e inclinação da linha das bordas no perfil, sempre
 * em relação à perpendicular ao eixo marcado.
 *
 * Fora de propósito, até revisão clínica: classificação (Frykman, AO/OTA 23 e outras), valores de referência,
 * limites aceitáveis de redução, estabilidade, indicação e escolha de implante. Nenhum valor tem faixa, alvo ou
 * recomendação; o resultado vem como geometria (qual borda é mais distal), sem nome de desvio. Numa imagem
 * importada o lado e a incidência não são inferidos.
 */
import { BarraPlano } from '../ui/BarraPlano'
import { BarraExportar } from '../ui/BarraExportar'
import { useMemo, useRef, useState } from 'react'
import { dist, vec, type Vec } from '../nucleo/geometria'
import { Alca, alcaMaisProxima, BarraDesfazer, DuasVistas, Linha, Painel, f1, useArraste, useNumeroSessao, LegendasDaImagem } from './ui'
import { ativo } from '../ativos'
import { chaveDaImagem } from './chaveImagem'
import { AVISO_LOCAL } from './ModuloFraturaRX'
import { dadosRadioDistal, type MedidasRadioDistal } from '../ui/dadosExportacao'
import { CreditoSobImagem, SobreImagem, URL_LICENCA_CC_BY_SA_4, infoExportacao, type ExemploReal } from './exemploReal'

export type ChRD = 'calA' | 'calB' | 'eixoA' | 'eixoB' | 'estiloide' | 'cantoUlnar' | 'cabecaUlna' | 'eixoLA' | 'eixoLB' | 'bordaVolar' | 'bordaDorsal'

/**
 * Quadro do exemplo real (1392×1600): a PA (769×1600) em x 0 e o perfil (599×1600) em x 793, os dois reduzidos
 * pelo mesmo fator (1600/1732) do original, então têm a mesma escala. Punho ESQUERDO: na PA o rádio (radial)
 * fica à direita e a ulna à esquerda; no perfil a face dorsal fica à esquerda e a volar à direita (leitura
 * pelas partes moles da mão, a conferir). Os pontos são leituras a olho, com grade sobre a radiografia: são
 * pontos de partida, o usuário confere e corrige. Os dois pontos azuis não estão numa esfera (a imagem não
 * tem): marcam 25 mm numa escala ESTIMADA de ≈0,11 mm/px, no fundo escuro à esquerda do perfil.
 */
export const INICIAL_RD: Record<ChRD, Vec> = {
  calA: vec(838, 1150), calB: vec(838, 1377),
  eixoA: vec(397, 1524), eixoB: vec(430, 1109), estiloide: vec(588, 647), cantoUlnar: vec(319, 697), cabecaUlna: vec(242, 685),
  eixoLA: vec(1014, 1524), eixoLB: vec(1005, 1062), bordaVolar: vec(1085, 647), bordaDorsal: vec(894, 682),
}
const L0 = 1392, A0 = 1600
/** As duas vistas do exemplo real, no quadro acima. */
const VISTAS_EXEMPLO = [
  { arquivo: 'casos/radio-distal-colles-esquerdo-pa.jpg', x: 0, largura: 769, altura: 1600 },
  { arquivo: 'casos/radio-distal-colles-esquerdo-perfil.jpg', x: 793, largura: 599, altura: 1600 },
]
export const EXEMPLO_REAL_RD: ExemploReal = {
  lado: 'Esquerdo', ladoNota: 'marcador "L" da imagem',
  descricao: 'Radiografia real de um punho esquerdo (marcador "L" na própria imagem) com fratura do rádio distal, em PA e perfil (o título da fonte a chama de fratura de Colles; o módulo não classifica), sem identificação (sem nome, data nem instituição). O original traz as duas incidências lado a lado; aqui viraram duas imagens, reduzidas na mesma proporção. Não há esfera nem régua: a escala é estimada e os milímetros são aproximados. Os pontos de partida são leituras aproximadas.',
  escala: 'sem esfera nem régua na imagem, os pontos azuis marcam uma distância suposta, pelo tamanho típico do punho adulto',
  credito: {
    curto: "RX: Lucien Monfils, Wikimedia Commons, CC BY-SA 4.0",
    exportacao: `Radiografia: Lucien Monfils (edição da imagem de origem), "Colles' Fracture of Radius", Wikimedia Commons, CC BY-SA 4.0, recortada em PA e perfil e reduzida`,
    url: 'https://commons.wikimedia.org/wiki/File:Colles%27_Fracture_of_Radius.jpg',
    licenca: 'CC BY-SA 4.0', licencaUrl: URL_LICENCA_CC_BY_SA_4,
    autoria: 'Lucien Monfils (edição da imagem de origem)', obra: `"Colles' Fracture of Radius", Wikimedia Commons, recortada em PA e perfil`,
  },
}

/** Etapas do exemplo guiado: `acao` cabe inteira no "Próximo passo" mesmo a 200%. */
export const ETAPAS_RD: { titulo: string; acao: string; marcos: ChRD[]; texto: string; vista: 'PA' | 'perfil' }[] = [
  { titulo: 'Calibrar', acao: 'Calibre pela esfera.', marcos: ['calA', 'calB'], texto: 'leve os dois pontos azuis às bordas opostas da esfera de calibração e confira o diâmetro dela no painel (no exemplo, 25 mm).', vista: 'PA' },
  { titulo: 'Eixo do rádio (PA)', acao: 'Marque o eixo na PA.', marcos: ['eixoA', 'eixoB'], texto: 'na PA, ponha os dois pontos no meio da diáfise do rádio, um proximal e um distal, longe do traço: as medidas da PA usam a perpendicular a esta linha.', vista: 'PA' },
  { titulo: 'Superfície articular (PA)', acao: 'Marque estiloide e canto.', marcos: ['estiloide', 'cantoUlnar'], texto: 'marque a ponta do estiloide radial e o canto ulnar da superfície articular do rádio: o painel mostra o ângulo da linha entre eles e a distância entre os dois pontos ao longo do eixo.', vista: 'PA' },
  { titulo: 'Cabeça da ulna (PA)', acao: 'Marque a cabeça da ulna.', marcos: ['cabecaUlna'], texto: 'marque a superfície articular distal da cabeça da ulna: o painel mostra a diferença de nível, ao longo do eixo, entre ela e o canto ulnar do rádio.', vista: 'PA' },
  { titulo: 'Eixo do rádio (perfil)', acao: 'Marque o eixo no perfil.', marcos: ['eixoLA', 'eixoLB'], texto: 'no perfil, ponha os dois pontos no meio da diáfise do rádio, um proximal e um distal: a medida do perfil usa a perpendicular a esta linha.', vista: 'perfil' },
  { titulo: 'Bordas (perfil)', acao: 'Marque as bordas.', marcos: ['bordaVolar', 'bordaDorsal'], texto: 'marque a borda volar e a borda dorsal da superfície articular do rádio: o painel mostra o ângulo da linha entre elas e qual borda ficou mais distal.', vista: 'perfil' },
  { titulo: 'Conferir e exportar', acao: 'Confira e exporte.', marcos: [], texto: 'leia as medidas no painel, salve o plano e exporte o PNG ou o relatório. A classificação e a conduta são suas.', vista: 'PA' },
]
/** Primeira etapa no exemplo real, que não tem esfera: os pontos azuis marcam uma distância suposta. */
const TEXTO_CALIBRAR_REAL = 'esta radiografia não tem esfera nem régua: os dois pontos azuis marcam uma distância suposta (25 mm) numa escala estimada, e os milímetros saem aproximados. Na sua radiografia, leve-os às bordas opostas da esfera e informe o diâmetro dela.'
const ETAPA_DO: Partial<Record<ChRD, number>> = {}
ETAPAS_RD.forEach((e, i) => e.marcos.forEach((m) => { ETAPA_DO[m] = i }))

export const ROT_RD: Record<ChRD, string> = {
  calA: 'esfera, borda 1', calB: 'esfera, borda 2', eixoA: 'eixo do rádio na PA, proximal', eixoB: 'eixo do rádio na PA, distal',
  estiloide: 'ponta do estiloide radial', cantoUlnar: 'canto ulnar do rádio', cabecaUlna: 'superfície distal da ulna',
  eixoLA: 'eixo do rádio no perfil, proximal', eixoLB: 'eixo do rádio no perfil, distal', bordaVolar: 'borda volar', bordaDorsal: 'borda dorsal',
}
/** Legendas afastadas da linha articular: o estiloide para fora (radial, à direita no punho esquerdo), o canto ulnar para baixo e para dentro. */
const LADO_ROTULO: Partial<Record<ChRD, { dx: number; dy: number; fim?: boolean }>> = {
  estiloide: { dx: 10, dy: -10 }, cantoUlnar: { dx: 8, dy: 20 },
  bordaVolar: { dx: 10, dy: -10 }, bordaDorsal: { dx: -10, dy: -10, fim: true },
}
const COR = (c: ChRD) => c.startsWith('cal') ? '#7fd3ff' : c.startsWith('eixo') ? 'var(--ouro)' : c === 'cabecaUlna' ? 'var(--erro)' : 'var(--verdete-claro)'

/**
 * Inclinação de uma linha em relação à perpendicular a um eixo (0 a 90°) e o deslocamento da linha ao longo do
 * eixo (positivo: o segundo ponto é mais distal). NaN quando a linha ou o eixo têm um ponto só.
 */
function contraEixo(a: Vec, b: Vec, ePx: Vec, eDs: Vec): { graus: number; ao: number } {
  const ex = eDs.x - ePx.x, ey = eDs.y - ePx.y, ne = Math.hypot(ex, ey)
  const lx = b.x - a.x, ly = b.y - a.y, nl = Math.hypot(lx, ly)
  if (ne === 0 || nl === 0) return { graus: NaN, ao: NaN }
  const ao = (lx * ex + ly * ey) / ne
  const graus = (Math.asin(Math.min(1, Math.abs(ao) / nl)) * 180) / Math.PI
  return { graus, ao }
}

/** Medidas que os pontos definem (sem alvo, faixa, recomendação nem nome de desvio). */
export function medirRadioDistal(p: Record<ChRD, Vec>, marcadorMm: number): MedidasRadioDistal {
  const dCal = dist(p.calA, p.calB)
  const mmPx = dCal > 0 ? marcadorMm / dCal : NaN
  const art = contraEixo(p.cantoUlnar, p.estiloide, p.eixoA, p.eixoB)
  const ulna = contraEixo(p.cantoUlnar, p.cabecaUlna, p.eixoA, p.eixoB)
  const perfil = contraEixo(p.bordaVolar, p.bordaDorsal, p.eixoLA, p.eixoLB)
  return {
    mmPx, marcadorMm,
    inclinacaoPaGraus: art.graus,
    alturaMm: Math.abs(art.ao) * mmPx,
    estiloideMaisDistal: Number.isFinite(art.ao) ? art.ao > 0 : null,
    ulnaMenosRadioMm: ulna.ao * mmPx,
    inclinacaoPerfilGraus: perfil.graus,
    bordaMaisDistal: !Number.isFinite(perfil.ao) || Math.abs(perfil.ao) < 1e-9 ? null : perfil.ao > 0 ? 'dorsal' : 'volar',
  }
}

/** `vistas`: imagens postas lado a lado num quadro só (o exemplo real); sem elas, `url` ocupa o quadro inteiro. */
interface Imagem { url: string; largura: number; altura: number; nome: string; arquivo?: File; real?: ExemploReal; vistas?: { url: string; x: number; largura: number; altura: number }[]; sessao: string }
export const EXEMPLO_RD: Imagem = {
  url: ativo(VISTAS_EXEMPLO[0].arquivo), largura: L0, altura: A0, nome: 'exemplo real', real: EXEMPLO_REAL_RD, sessao: 'rd:real-v1',
  vistas: VISTAS_EXEMPLO.map((v) => ({ url: ativo(v.arquivo), x: v.x, largura: v.largura, altura: v.altura })),
}
const CHAVE_EXEMPLO = 'oq-sp-rd:exemplo-aberto'
let ultimaImagem: Imagem | null = null

export function ModuloRadioDistal() {
  const [img, setImgEstado] = useState<Imagem | null>(() => {
    if (ultimaImagem) return ultimaImagem
    try { return sessionStorage.getItem(CHAVE_EXEMPLO) === '0' ? null : EXEMPLO_RD } catch { return EXEMPLO_RD }
  })
  const setImg = (i: Imagem) => {
    ultimaImagem = i; setImgEstado(i)
    try { sessionStorage.setItem(CHAVE_EXEMPLO, i.real ? '1' : '0') } catch { /* sem sessão */ }
  }
  const [erro, setErro] = useState<string | null>(null)
  const abrir = (f: File) => {
    const url = URL.createObjectURL(f); const el = new Image()
    el.onload = () => { void chaveDaImagem(f, el.naturalWidth, el.naturalHeight).then((k) => { setErro(null); setImg({ url, largura: el.naturalWidth, altura: el.naturalHeight, nome: f.name, arquivo: f, sessao: `rd:${k}` }) }) }
    el.onerror = () => { URL.revokeObjectURL(url); setErro('Não foi possível abrir este arquivo como imagem. Nada foi trocado.') }
    el.src = url
  }
  const botao = <label className="botao">{img && !img.real ? 'Trocar a radiografia' : 'Abrir radiografia do punho (PA ou perfil)'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) abrir(f) }} /></label>
  if (!img) return (
    <div className="modulo vazio">
      <div className="vazio-centro">
        <h2>Fratura do rádio distal</h2>
        <button type="button" className="primario" onClick={() => setImg(EXEMPLO_RD)}>Abrir o exemplo (radiografia real, punho esquerdo)</button>
        {botao}
        <p className="nota aviso-local">{AVISO_LOCAL}</p>
        {erro && <p className="aviso" role="alert">{erro}</p>}
      </div>
    </div>
  )
  return <ComImagem key={img.sessao} img={img} botao={botao} voltarAoExemplo={img.real ? null : <button type="button" onClick={() => setImg(EXEMPLO_RD)}>Usar o exemplo (RX real)</button>} erro={erro} />
}

function inicial(w: number, h: number): Record<ChRD, Vec> {
  const r = {} as Record<ChRD, Vec>
  for (const c of Object.keys(INICIAL_RD) as ChRD[]) r[c] = vec((INICIAL_RD[c].x / L0) * w, (INICIAL_RD[c].y / A0) * h)
  return r
}
const limitar = (v: number, a: number, b: number, padrao: number) => (Number.isFinite(v) && v >= a && v <= b ? v : padrao)

function ComImagem({ img, botao, voltarAoExemplo, erro }: { img: Imagem; botao: React.ReactNode; voltarAoExemplo: React.ReactNode; erro: string | null }) {
  const marcos0 = useMemo(() => inicial(img.largura, img.altura), [img.largura, img.altura])
  const a = useArraste<ChRD>(marcos0, img.sessao)
  const p = a.p
  const [marcadorBruto, setMarcador] = useNumeroSessao(`${img.sessao}:marcador`, 25)
  const marcadorMm = limitar(marcadorBruto, 5, 100, 25)
  const [etapaBruta, setEtapa] = useNumeroSessao(`${img.sessao}:etapa`, 0)
  const etapa = limitar(Math.round(etapaBruta), 0, ETAPAS_RD.length - 1, 0)
  const m = useMemo(() => medirRadioDistal(p, marcadorMm), [p, marcadorMm])
  const e = ETAPAS_RD[etapa]
  const dados = dadosRadioDistal({ m, real: img.real ? infoExportacao(img.real) : undefined, etapa: e.titulo })
  const rot = (c: ChRD) => (img.real && c === 'calA' ? 'escala estimada, ponto 1' : img.real && c === 'calB' ? 'escala estimada, ponto 2' : ROT_RD[c])
  // no exemplo real não há esfera: a primeira etapa explica a escala estimada
  const textoEtapa = (i: number) => (img.real && i === 0 ? TEXTO_CALIBRAR_REAL : ETAPAS_RD[i].texto)
  const acaoEtapa = (i: number) => (img.real && i === 0 ? 'Confira a escala.' : ETAPAS_RD[i].acao)
  // ponto ativo: o último tocado, focado ou escolhido no painel (o ajuste fino move só ele)
  const [ativoEscolhido, setAtivo] = useState<ChRD | null>(null)
  const tocouEm = useRef(0)
  const ativoValido = ativoEscolhido && ETAPA_DO[ativoEscolhido] === etapa ? ativoEscolhido : (e.marcos[0] ?? null)
  const mover1 = (d: Vec) => { if (ativoValido) a.teclar(ativoValido)(d) }
  // vista ampliada: cerca os pontos de partida da etapa (a pinça), ou a articulação inteira
  const { zoom, meia } = useMemo(() => {
    const cs = e.marcos.length ? e.marcos : (['estiloide', 'cantoUlnar', 'cabecaUlna'] as ChRD[])
    const xs = cs.map((c) => marcos0[c].x), ys = cs.map((c) => marcos0[c].y)
    const folga = 0.09 * img.largura
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const mm = Math.min(0.4 * img.largura, Math.max(0.12 * img.largura, (x1 - x0) / 2 + folga, (y1 - y0 + 2 * folga) / 1.875))
    return { zoom: vec((x0 + x1) / 2, (y0 + y1) / 2 - 0.0625 * mm), meia: mm }
  }, [e, marcos0, img.largura])
  return (
    <div className="modulo">
      <DuasVistas mover={a.mover} soltar={a.soltar} cancelar={a.cancelar} joelho={zoom} geral={`0 0 ${img.largura} ${img.altura}`} meia={meia} kZoom={0.5} chave="trauma-radio-distal"
        nomeGeral="PA e perfil" nomeZoom="Região ampliada" curtoGeral="Inteiro" curtoZoom="Região"
        cabecalhoZoom={img.real && etapa === 0 ? 'Escala estimada · entre PA e perfil' : `${e.vista === 'PA' ? 'PA (posteroanterior)' : 'Perfil (lateral)'}${img.real ? ' · punho esquerdo' : ''}`}
        nomeZoomAcessivel={img.real && etapa === 0 ? 'Vista ampliada, pontos da escala estimada, no fundo escuro entre a PA e o perfil' : `Vista ampliada, ${e.vista === 'PA' ? 'incidência PA (posteroanterior)' : 'incidência de perfil (lateral)'}${img.real ? ', punho esquerdo da radiografia real do exemplo' : ''}`}
        cabecalhoZoomCurto={img.real && etapa === 0 ? 'Escala' : `${e.vista === 'PA' ? 'PA' : 'Perfil'}${img.real ? ' · E' : ''}`}
        selo={img.real ? { curto: 'RX real', longo: 'radiografia real de fonte aberta (crédito sob a imagem), punho esquerdo' } : undefined}
        rodape={img.real ? <CreditoSobImagem ex={img.real} /> : undefined}
        proximo={<><span className="acao-curta">{etapa + 1}/{ETAPAS_RD.length} · {acaoEtapa(etapa)}</span> {textoEtapa(etapa)}</>}
        cena={(k) => <>
          {img.vistas ? img.vistas.map((v) => <image key={v.url} href={v.url} x={v.x} y={0} width={v.largura} height={v.altura} />)
            : <image href={img.url} x={0} y={0} width={img.largura} height={img.altura} />}
          {img.real && (
            // incidência e orientação escritas pelo app, só na vista inteira (a ampliada as traz no cabeçalho); o "L" é da própria radiografia
            <g className="orientacao-exemplo oe-real" aria-hidden="true">
              <text x={24} y={64} className="oe-forte">PA</text><text x={24} y={1576}>ulnar</text><text x={745} y={1576} textAnchor="end">radial</text>
              <text x={1368} y={64} textAnchor="end" className="oe-forte">PERFIL</text><text x={817} y={1576}>dorsal</text><text x={1368} y={1576} textAnchor="end">volar</text>
            </g>
          )}
          <line className="regua" x1={p.calA.x} y1={p.calA.y} x2={p.calB.x} y2={p.calB.y} />
          <line className="eixo" x1={p.eixoA.x} y1={p.eixoA.y} x2={p.eixoB.x} y2={p.eixoB.y} />
          <line className="eixo" x1={p.eixoLA.x} y1={p.eixoLA.y} x2={p.eixoLB.x} y2={p.eixoLB.y} />
          <line className="articular" x1={p.cantoUlnar.x} y1={p.cantoUlnar.y} x2={p.estiloide.x} y2={p.estiloide.y} />
          <line className="articular" x1={p.bordaVolar.x} y1={p.bordaVolar.y} x2={p.bordaDorsal.x} y2={p.bordaDorsal.y} />
          <Perpendicular a={p.eixoA} b={p.eixoB} por={p.cantoUlnar} meia={0.07 * img.largura} />
          <Perpendicular a={p.eixoLA} b={p.eixoLB} por={p.bordaVolar} meia={0.06 * img.largura} />
          {(Object.keys(p) as ChRD[]).map((c) => {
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
                rotulo={daEtapa ? `${rot(c)}${eAtivo && e.marcos.length > 1 ? ' ●' : ''}` : undefined} ladoRotulo={LADO_ROTULO[c]} />
            </g>
          })}
        </>} />
      <aside>
        <BarraExportar dados={dados} />
        <BarraPlano chaveSessao={img.sessao} esperado={{ modulo: 'fratura-radio-distal', nomeModulo: 'Fratura do rádio distal', caso: img.real ? 'exemplo-real-rd-v1' : `imagem-local-${img.largura}x${img.altura}`, nomeCaso: img.real ? 'exemplo real (punho esquerdo)' : 'sua radiografia', lado: null, marcos: Object.keys(marcos0), numeros: { marcador: [5, 100] }, opcoes: {}, imagem: { largura: img.largura, altura: img.altura }, imagemLocal: !img.real,
          segmentos: [['calA', 'calB'], ['eixoA', 'eixoB'], ['eixoLA', 'eixoLB']],
          ensaio: (mm, n) => medirRadioDistal(mm as Record<ChRD, Vec>, n.marcador).ulnaMenosRadioMm }}
          valores={() => ({ marcos: a.p, numeros: { marcador: marcadorMm }, opcoes: {} })}
          padrao={{ marcos: marcos0, numeros: { marcador: 25 }, opcoes: {} }}
          marcos={a} bytesImagem={img.arquivo ? () => img.arquivo!.arrayBuffer() : undefined}
          aplicarValores={(v) => setMarcador(v.numeros.marcador)} />
        <BarraDesfazer a={a} />
        <Painel titulo="Exemplo guiado">
          {img.real && <p className="nota" role="note"><b>Radiografia real, punho esquerdo</b> (marcador "L" da imagem), de fonte aberta; o crédito fica sob a imagem e sai no PNG e no relatório. Os pontos de partida são leituras aproximadas: confira e corrija. Os valores servem para treinar o traçado, não são referência clínica.</p>}
          {img.real && <SobreImagem ex={img.real} />}
          <ol className="etapas-tt">
            {ETAPAS_RD.map((x, i) => <li key={x.titulo} aria-current={i === etapa ? 'step' : undefined}><button type="button" className={i === etapa ? 'on' : ''} onClick={() => setEtapa(i)}>{i + 1}. {x.titulo}</button></li>)}
          </ol>
          <p className="nota" aria-live="polite"><b>Etapa {etapa + 1}:</b> {textoEtapa(etapa)}</p>
          <div className="barra-plano">
            <button type="button" disabled={etapa === 0} onClick={() => setEtapa(etapa - 1)}>← Etapa anterior</button>
            <button type="button" className="primario" disabled={etapa === ETAPAS_RD.length - 1} onClick={() => setEtapa(etapa + 1)}>Próxima etapa →</button>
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
          {img.real && <p className="aviso">Esta radiografia não tem esfera nem régua: a escala do exemplo é uma <b>estimativa</b> (≈0,11 mm/px, pelo tamanho típico do punho adulto) e todos os milímetros são aproximados. Os ângulos não dependem dela.</p>}
          <p className="nota">Sem esfera na sua imagem, use outro objeto de tamanho conhecido na mesma altura do osso. Os ângulos não dependem da escala; os milímetros dependem. No exemplo, PA e perfil foram reduzidos na mesma proporção; em radiografias separadas, calibre cada uma.</p>
        </Painel>
        <Painel titulo="Medidas (só o que os pontos definem)">
          <Linha k="PA: inclinação da linha estiloide–canto ulnar" v={Number.isFinite(m.inclinacaoPaGraus) ? `${f1(m.inclinacaoPaGraus)}°` : '—'} nota="em relação à perpendicular ao eixo do rádio marcado na PA" />
          <Linha k="PA: estiloide ao canto ulnar, ao longo do eixo" v={Number.isFinite(m.alturaMm) ? `${f1(m.alturaMm)} mm` : '—'} nota={m.estiloideMaisDistal === false ? 'distância entre as perpendiculares ao eixo pelos dois pontos; o estiloide ficou MENOS distal que o canto ulnar' : 'distância entre as perpendiculares ao eixo pelos dois pontos'} />
          <Linha k="PA: ulna em relação ao canto ulnar do rádio" v={Number.isFinite(m.ulnaMenosRadioMm) ? `${m.ulnaMenosRadioMm > 0 ? '+' : ''}${f1(m.ulnaMenosRadioMm)} mm` : '—'} nota={!Number.isFinite(m.ulnaMenosRadioMm) ? 'marque o eixo e os dois pontos' : m.ulnaMenosRadioMm > 0 ? 'positivo: a superfície distal da ulna ficou mais distal, ao longo do eixo' : m.ulnaMenosRadioMm < 0 ? 'negativo: a superfície distal da ulna ficou mais proximal, ao longo do eixo' : 'mesmo nível, ao longo do eixo'} />
          <Linha k="Perfil: inclinação da linha das bordas" v={Number.isFinite(m.inclinacaoPerfilGraus) ? `${f1(m.inclinacaoPerfilGraus)}°` : '—'} nota={m.bordaMaisDistal ? `em relação à perpendicular ao eixo do perfil; a borda ${m.bordaMaisDistal} ficou mais distal` : 'em relação à perpendicular ao eixo do perfil'} />
          <p className="nota">Nenhuma faixa, valor de referência, alvo ou recomendação: a classificação, a convenção de sinal, a estabilidade e a conduta não são feitas aqui e dependem de revisão clínica.</p>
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

/** Traço curto, perpendicular ao eixo a→b, passando pelo ponto de referência: mostra a base das medidas. */
function Perpendicular({ a, b, por, meia }: { a: Vec; b: Vec; por: Vec; meia: number }) {
  const ex = b.x - a.x, ey = b.y - a.y, n = Math.hypot(ex, ey)
  if (!n) return null
  const px = -ey / n, py = ex / n
  return <line className="eixo-f contra" x1={por.x - px * meia} y1={por.y - py * meia} x2={por.x + px * meia} y2={por.y + py * meia} />
}
