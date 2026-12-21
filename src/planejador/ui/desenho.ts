import { rotulosCupula, type ReferenciaRotulo } from '../v2/laudo/referenciaRotulo'
import { aplicar, compor, escala, fatorEscala, rotacao, translacao, type Afim, type Vec } from '../nucleo/geometria'
import { centroCabecaLocal, faceCupula, matrizHaste, tamanhoHaste, type Avaliacao, type Plano } from '../nucleo/plano'
import { cupula } from '../nucleo/implantes'
import { coloHaste, silhuetaHaste, zonaPorosa } from '../nucleo/silhueta'
import { chaveCupula, desenharSprite, sprite } from './sprites'

/**
 * Camada de desenho: lê o plano (verdade geométrica) e desenha. Não guarda
 * nada. A única coisa que conhece a tela é a matriz `vista` (px da imagem →
 * px CSS); larguras de traço são divididas pelo zoom para ficarem constantes.
 */

export interface Vista {
  zoom: number
  panX: number
  panY: number
  rotacaoGraus: number
  espelhar: boolean
  brilho: number
  contraste: number
}

export function matrizVista(v: Vista, larguraImg: number, alturaImg: number): Afim {
  // gira/espelha em torno do centro da imagem
  const centro = translacao(-larguraImg / 2, -alturaImg / 2)
  const r = rotacao((v.rotacaoGraus * Math.PI) / 180)
  const s = escala(v.espelhar ? -v.zoom : v.zoom, v.zoom)
  return compor(translacao(v.panX, v.panY), compor(r, compor(s, centro)))
}

export type Camada = 'original' | 'plano' | 'reconstrucao'

export const CORES = {
  marco: '#f4cf7c',
  marcoContra: '#9fd3c9',
  linha: '#4fb3a5',
  /** molde: ciano no acetábulo e âmbar no fêmur, como a transparência de acetato do fabricante */
  cupula: '#5fd4ff',
  haste: '#ffb347',
  corte: '#ff5d73',
  fantasma: 'rgba(255,255,255,0.35)',
  texto: '#f1f3f2',
}

export interface OpcoesDesenho {
  camada: Camada
  opacidadeImplantes: number
  selecionado?: string
  ladoOperado: 'D' | 'E'
  mostrarMedidas: boolean
  /** molde = contorno de acetato; metal = implante com volume; radiografico = branco como no RX */
  estiloImplante?: EstiloImplante
  /**
   * Áreas do visor cobertas por elementos de fora do desenho (aviso de calibração, zoom, botões da
   * folha inferior), em px da tela relativos ao canvas, medidas depois do layout. Nenhum rótulo é
   * pintado sob elas.
   */
  reservas?: Caixa[]
  /** Trechos do implante fora da radiografia: a borda cruzada ganha um traço âmbar e "fora da imagem". */
  foraDaImagem?: { bordas: ('superior' | 'inferior' | 'esquerda' | 'direita')[]; pontos: Vec[] }[]
  /** Recorta TUDO (marcos, linhas, implantes, alças) à área da radiografia; só os rótulos ficam por cima. Padrão: sim. */
  recortarTudo?: boolean
  /**
   * Marcos anatômicos que não se editam no passo: pontinhos discretos sem contorno, linhas apagadas e sem os
   * rótulos anatômicos (só as medidas do implante). Só a aparência muda.
   */
  marcosDiscretos?: boolean
  /** v2 (camadas): esconde os marcos e as linhas anatômicas; o implante e os rótulos dele ficam. Só a aparência muda. */
  ocultarMarcos?: boolean
}

/** O que o desenho fez com os rótulos: as caixas pintadas e quantos ficaram só no painel Medidas. */
export interface ResultadoRotulos { caixas: Caixa[]; ocultos: number }

export type EstiloImplante = 'molde' | 'metal' | 'radiografico'
export const NOME_ESTILO: Record<EstiloImplante, string> = { molde: 'Molde', metal: 'Metal', radiografico: 'Radiográfico' }

let tramaPorosa: CanvasPattern | null = null
/** Textura do revestimento poroso (pontos irregulares), gerada uma vez. */
function trama(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (tramaPorosa) return tramaPorosa
  const c = document.createElement('canvas'); c.width = c.height = 12
  const g = c.getContext('2d')!
  let semente = 7
  const aleatorio = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 16; i++) {
    g.fillStyle = aleatorio() > 0.5 ? 'rgba(40,46,52,0.55)' : 'rgba(255,255,255,0.45)'
    g.beginPath(); g.arc(aleatorio() * 12, aleatorio() * 12, 0.6 + aleatorio() * 0.9, 0, Math.PI * 2); g.fill()
  }
  tramaPorosa = ctx.createPattern(c, 'repeat')
  return tramaPorosa
}

/** Gradiente metálico atravessando uma peça de eixo a→b (luz no meio, sombra nas bordas). */
function gradienteMetal(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, meiaLargura: number) {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const n = { x: -(b.y - a.y) / d, y: (b.x - a.x) / d }
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const g = ctx.createLinearGradient(m.x - n.x * meiaLargura, m.y - n.y * meiaLargura, m.x + n.x * meiaLargura, m.y + n.y * meiaLargura)
  g.addColorStop(0, '#4a535b'); g.addColorStop(0.3, '#b7c0c8'); g.addColorStop(0.48, '#f1f4f6'); g.addColorStop(0.66, '#a3adb6'); g.addColorStop(1, '#434b53')
  return g
}

function caminho(ctx: CanvasRenderingContext2D, pts: Vec[]) {
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.closePath()
}

export function desenhar(
  ctx: CanvasRenderingContext2D,
  imagem: CanvasImageSource | null,
  dims: { w: number; h: number },
  vista: Afim,
  dpr: number,
  plano: Plano,
  av: Avaliacao,
  op: OpcoesDesenho,
  estiloImagem: { brilho: number; contraste: number; /** v2: inverter a radiografia (só a imagem) */ inverter?: boolean },
): ResultadoRotulos {
  const cv = ctx.canvas
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#05080a'
  ctx.fillRect(0, 0, cv.width, cv.height)
  ctx.setTransform(vista.a * dpr, vista.b * dpr, vista.c * dpr, vista.d * dpr, vista.e * dpr, vista.f * dpr)
  if (imagem) {
    ctx.filter = `brightness(${estiloImagem.brilho}) contrast(${estiloImagem.contraste})${estiloImagem.inverter ? ' invert(1)' : ''}`
    ctx.drawImage(imagem, 0, 0, dims.w, dims.h)
    ctx.filter = 'none'
  }
  // recorte geral (v2): nada do desenho sai da radiografia; desfeito antes dos rótulos
  let recorteGeral = false
  // padrão em todos os apps (v2 e anterior): alças, pontos e eixos da haste que passam da borda não ficam soltos no fundo preto
  if ((op.recortarTudo ?? true) && imagem) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, dims.w, dims.h); ctx.clip(); recorteGeral = true }
  const z = fatorEscala(vista)
  const lw = (px: number) => px / z
  // O implante é desenhado só dentro da radiografia (nada sobre o fundo preto). Só o desenho é recortado:
  // a posição, as medidas e o aviso "fora da imagem" (traço na borda, faixa do visor, PNG e relatório) não mudam.
  const recortarNaImagem = () => { ctx.save(); if (imagem) { ctx.beginPath(); ctx.rect(0, 0, dims.w, dims.h); ctx.clip() } }
  const m = plano.marcos

  const marcosTela: Vec[] = []
  let selTela: Vec | null = null
  const doImplante = (id: string) => id.startsWith('cupula') || id.startsWith('haste') || id === 'tm-novo' || id === 'h-reduzida'
  const ponto = (p: Vec | undefined, cor: string, id: string, r = 5) => {
    if (!p) return
    marcosTela.push(aplicar(vista, p))
    if (op.selecionado === id) selTela = aplicar(vista, p)
    if (op.marcosDiscretos && !doImplante(id)) {
      // marco que não se edita neste passo: pontinho discreto, sem contorno
      ctx.save(); ctx.globalAlpha = 0.7
      ctx.beginPath(); ctx.arc(p.x, p.y, lw(2.2), 0, Math.PI * 2); ctx.fillStyle = cor; ctx.fill()
      ctx.restore(); return
    }
    ctx.beginPath()
    ctx.arc(p.x, p.y, lw(op.selecionado === id ? r + 3 : r), 0, Math.PI * 2)
    ctx.fillStyle = cor
    ctx.fill()
    ctx.lineWidth = lw(1.5)
    ctx.strokeStyle = '#000'
    ctx.stroke()
  }
  const linha = (a: Vec, b: Vec, cor: string, w = 1.5, tracejado = false) => {
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.strokeStyle = cor
    ctx.lineWidth = lw(w)
    ctx.setLineDash(tracejado ? [lw(8), lw(6)] : [])
    ctx.stroke()
    ctx.setLineDash([])
  }
  // Molde (acetato): traço fino e nítido com um halo escuro fino por baixo, legível em osso claro ou escuro.
  const tracoMolde = (cor: string, w = 1.25, tracejado = false) => {
    ctx.setLineDash(tracejado ? [lw(5), lw(4)] : [])
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(0,0,0,0.62)'; ctx.lineWidth = lw(w + 1.3); ctx.stroke()
    ctx.strokeStyle = cor; ctx.lineWidth = lw(w); ctx.stroke()
    ctx.setLineDash([])
  }
  /** centro de rotação: cruz pequena (não um disco) */
  const cruz = (p: Vec, cor: string, id: string, tam = 6) => {
    marcosTela.push(aplicar(vista, p))
    if (op.selecionado === id) selTela = aplicar(vista, p)
    ctx.beginPath(); ctx.moveTo(p.x - lw(tam), p.y); ctx.lineTo(p.x + lw(tam), p.y); ctx.moveTo(p.x, p.y - lw(tam)); ctx.lineTo(p.x, p.y + lw(tam))
    tracoMolde(cor, 1.25)
  }
  /** alça de arraste do molde: anel vazado */
  const alca = (p: Vec, cor: string, id: string) => {
    marcosTela.push(aplicar(vista, p))
    if (op.selecionado === id) selTela = aplicar(vista, p)
    ctx.beginPath(); ctx.arc(p.x, p.y, lw(4.5), 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill()
    tracoMolde(cor, 1.5)
  }
  /** marca impressa no acetato (tamanho): texto pequeno com halo, sem caixa */
  /**
   * Graduação do template ao longo do eixo da haste: traço curto a cada 10 mm e longo com o número a cada 50 mm,
   * do lado de fora (oposto à cabeça), como a régua impressa no acetato do fabricante. Só desenho.
   */
  const graduacaoHaste = (topo: Vec, ponta: Vec, cab: Vec, corpo: Vec[], mmPorPx: number) => {
    const L = Math.hypot(ponta.x - topo.x, ponta.y - topo.y), passo = 10 / mmPorPx
    if (!(L > 0) || passo * z < 5) return
    const d = { x: (ponta.x - topo.x) / L, y: (ponta.y - topo.y) / L }
    let n = { x: -d.y, y: d.x }
    if ((cab.x - topo.x) * n.x + (cab.y - topo.y) * n.y > 0) n = { x: -n.x, y: -n.y }
    const lado = Math.max(0, ...corpo.map((p) => (p.x - topo.x) * n.x + (p.y - topo.y) * n.y))
    ctx.save(); ctx.setLineDash([])
    for (let i = 1; i * passo <= L; i++) {
      const longo = (i * 10) % 50 === 0, q = { x: topo.x + d.x * i * passo, y: topo.y + d.y * i * passo }
      const o0 = lado + lw(2), o1 = o0 + lw(longo ? 6 : 3.5)
      ctx.beginPath(); ctx.moveTo(q.x + n.x * o0, q.y + n.y * o0); ctx.lineTo(q.x + n.x * o1, q.y + n.y * o1)
      ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = lw(1.6); ctx.stroke()
      ctx.strokeStyle = CORES.haste; ctx.lineWidth = lw(0.75); ctx.stroke()
      if (longo) {
        const t = aplicar(vista, { x: q.x + n.x * (o1 + lw(8)), y: q.y + n.y * (o1 + lw(8)) })
        ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.font = '700 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2.5; ctx.strokeText(String(i * 10), t.x, t.y)
        ctx.fillStyle = CORES.haste; ctx.fillText(String(i * 10), t.x, t.y)
        ctx.restore()
      }
    }
    ctx.restore()
  }
  const marcaTexto = (p: Vec, texto: string, cor: string, dx = 0, dy = 0) => {
    const t = aplicar(vista, p)
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3; ctx.strokeText(texto, t.x + dx, t.y + dy)
    ctx.fillStyle = cor; ctx.fillText(texto, t.x + dx, t.y + dy)
    ctx.restore()
  }
  // Rótulos: decimal com vírgula e sem sobreposição (cada um desce até achar espaço livre).
  const ocupados: { x: number; y: number; w: number; h: number }[] = []
  // Os rótulos são desenhados por último, acima de marcos e implantes, e desviam dos marcos
  // (nenhum marcador cobre o texto de uma medida, e o texto não cobre um marco).
  const pendentes: { p: Vec; f: () => void }[] = []
  const reservas = op.reservas ?? []
  const pintadas: Caixa[] = []
  let ocultos = 0
  const rotulo = (p: Vec, texto: string, cor = CORES.texto, _ref: ReferenciaRotulo = 'sem') => {
    // só o valor sobre a radiografia: a referência fica no painel, no laudo e na faixa da exportação
    pendentes.push({ p, f: () => pintarRotulo(p, texto, cor, []) })
  }
  // o rótulo ativo (junto ao marco selecionado) escolhe o lugar primeiro
  const ativoPerto = (t: Vec) => !!selTela && Math.hypot(t.x - selTela.x, t.y - selTela.y) < 40
  const fecharRotulos = (): ResultadoRotulos => {
    if (recorteGeral) { ctx.restore(); recorteGeral = false }
    ctx.globalAlpha = 1
    for (const m of marcosTela) ocupados.push({ x: m.x - 7, y: m.y - 7, w: 14, h: 14 })
    const ordem = [...pendentes].sort((a, b) => Number(ativoPerto(aplicar(vista, b.p))) - Number(ativoPerto(aplicar(vista, a.p))))
    for (const r of ordem) r.f()
    return { caixas: pintadas, ocultos }
  }
  // Os rótulos ficam sobre a radiografia (a parte dela que está no visor), não na faixa vazia em
  // volta. Só a apresentação muda: marcos, coordenadas e escala ficam onde estão. Se a parte visível
  // da imagem for pequena demais para o rótulo, vale o visor inteiro, como antes.
  const limiteImagem = (w: number, h: number) => {
    const cs = [aplicar(vista, { x: 0, y: 0 }), aplicar(vista, { x: dims.w, y: 0 }), aplicar(vista, { x: 0, y: dims.h }), aplicar(vista, { x: dims.w, y: dims.h })]
    const Wv = cv.width / dpr, Hv = cv.height / dpr
    const lim = { x0: Math.max(0, Math.min(...cs.map((c) => c.x))), y0: Math.max(0, Math.min(...cs.map((c) => c.y))), x1: Math.min(Wv, Math.max(...cs.map((c) => c.x))), y1: Math.min(Hv, Math.max(...cs.map((c) => c.y))) }
    return lim.x1 - lim.x0 >= w + 8 && lim.y1 - lim.y0 >= h + 8 ? lim : undefined
  }
  const pintarRotulo = (p: Vec, texto: string, cor: string, refs: string[]) => {
    ctx.save()
    // texto sempre "em pé" na tela: volta à matriz da tela
    const t = aplicar(vista, p)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.font = '600 12px system-ui, sans-serif'
    const txt = texto.replace(/(\d)\.(\d)/g, '$1,$2')
    const w = Math.max(...[txt, ...refs].map(l => ctx.measureText(l).width)) + 8
    const h = 18 + refs.length * 14
    // dentro do visor: se não cabe à direita do ponto, vai para a esquerda; depois limita às bordas.
    // Só o rótulo se move; o marco fica onde está, ligado ao rótulo por uma linha-guia.
    const caixa = escolherCaixa(t, w, cv.width / dpr, cv.height / dpr, [...reservas, ...ocupados], 4, limiteImagem(w, h), h)
    // sem lugar livre: só o rótulo ativo (junto ao marco selecionado) é pintado, sem cobrir controles;
    // os demais continuam no painel Medidas
    if (bate(caixa, ocupados) || bate(caixa, reservas)) {
      if (!ativoPerto(t) || bate(caixa, reservas)) { ocultos++; ctx.restore(); return }
    }
    ocupados.push(caixa); pintadas.push(caixa)
    const longe = Math.abs(caixa.y - (t.y - 9)) > 0.5 || (caixa.x !== t.x + 8)
    if (longe) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(Math.min(Math.max(t.x, caixa.x), caixa.x + caixa.w), caixa.y + 9); ctx.stroke()
    }
    ctx.fillStyle = 'rgba(5,8,10,0.78)'
    ctx.fillRect(caixa.x, caixa.y, caixa.w, caixa.h)
    ctx.fillStyle = cor
    ctx.fillText(txt, caixa.x + 4, caixa.y + 13)
    ctx.fillStyle = '#f2f5fa'
    ctx.font = '500 11px system-ui, sans-serif'
    refs.forEach((r, i) => ctx.fillText(r, caixa.x + 4, caixa.y + 27 + i * 14))
    ctx.restore()
  }

  // ------------------------------------------------ marcos e linhas anatômicas
  // fora do passo de marcar, as linhas anatômicas ficam apagadas e sem rótulos (só as medidas do implante)
  const anat = !op.marcosDiscretos
  if (!anat) ctx.globalAlpha = 0.4
  if (!op.ocultarMarcos) {
  if (m.lagrimaD && m.lagrimaE) {
    const d = { x: m.lagrimaE.x - m.lagrimaD.x, y: m.lagrimaE.y - m.lagrimaD.y }
    linha({ x: m.lagrimaD.x - d.x * 1.3, y: m.lagrimaD.y - d.y * 1.3 }, { x: m.lagrimaE.x + d.x * 1.3, y: m.lagrimaE.y + d.y * 1.3 }, CORES.linha, 1.2, true)
  }
  ponto(m.lagrimaD, CORES.marco, 'lagrimaD')
  ponto(m.lagrimaE, CORES.marco, 'lagrimaE')

  for (const l of ['D', 'E'] as const) {
    const q = m[l]
    const cor = l === op.ladoOperado ? CORES.marco : CORES.marcoContra
    const md = av.pre[l]
    q.bordaCabeca.forEach((p, i) => ponto(p, cor, `${l}.bordaCabeca.${i}`, 3.5))
    if (md.centro && md.raioMm !== undefined) {
      ctx.beginPath()
      ctx.arc(md.centro.x, md.centro.y, md.raioMm / plano.calibracao.mmPorPx, 0, Math.PI * 2)
      ctx.strokeStyle = cor
      ctx.lineWidth = lw(1.2)
      ctx.setLineDash([lw(4), lw(4)])
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.moveTo(md.centro.x - lw(7), md.centro.y)
      ctx.lineTo(md.centro.x + lw(7), md.centro.y)
      ctx.moveTo(md.centro.x, md.centro.y - lw(7))
      ctx.lineTo(md.centro.x, md.centro.y + lw(7))
      ctx.stroke()
    }
    if (q.eixoProximal && q.eixoDistal) {
      const d = { x: q.eixoDistal.x - q.eixoProximal.x, y: q.eixoDistal.y - q.eixoProximal.y }
      linha({ x: q.eixoProximal.x - d.x * 0.9, y: q.eixoProximal.y - d.y * 0.9 }, { x: q.eixoDistal.x + d.x * 0.2, y: q.eixoDistal.y + d.y * 0.2 }, cor, 1, true)
    }
    if (md.centro && q.meioColo) linha(md.centro, q.meioColo, cor, 1)
    if (q.bordaLateralAcetabulo && md.centro) linha(md.centro, q.bordaLateralAcetabulo, cor, 0.8, true)
    ponto(q.trocanterMenor, cor, `${l}.trocanterMenor`)
    ponto(q.eixoProximal, cor, `${l}.eixoProximal`)
    ponto(q.eixoDistal, cor, `${l}.eixoDistal`)
    ponto(q.meioColo, cor, `${l}.meioColo`, 4)
    ponto(q.bordaLateralAcetabulo, cor, `${l}.bordaLateralAcetabulo`, 4)
    // largura do canal: segmento entre os dois pontos do endósteo
    const pares: [keyof typeof q, keyof typeof q, string][] = [
      ['canalAcimaM', 'canalAcimaL', 'acima'], ['canalTmM', 'canalTmL', 'no trocânter menor'],
      ['canalIstmoM', 'canalIstmoL', 'istmo'], ['canalAbaixoM', 'canalAbaixoL', '10 cm'],
    ]
    for (const [km, kl, nome] of pares) {
      const a = q[km] as Vec | undefined, b = q[kl] as Vec | undefined
      if (a && b) {
        linha(a, b, '#7fe0ff', 1, true)
        if (op.mostrarMedidas && anat) rotulo({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, `${nome} ${(Math.hypot(a.x - b.x, a.y - b.y) * plano.calibracao.mmPorPx).toFixed(0)} ${av.unidade}`, '#7fe0ff')
      }
      ponto(a, '#7fe0ff', `${l}.${String(km)}`, 3.5)
      ponto(b, '#7fe0ff', `${l}.${String(kl)}`, 3.5)
    }
    if (q.trocanterMenor && m.lagrimaD && m.lagrimaE && op.mostrarMedidas && anat && md.alturaTrocanterMm !== undefined) {
      rotulo(q.trocanterMenor, `trocânter menor ${md.alturaTrocanterMm.toFixed(1)} ${av.unidade}`, cor)
    }
  }
  }
  const esf = plano.calibracao.origem as { centroPx?: Vec; raioPx?: number }
  const cabProt = plano.calibracao.metodo === 'cabeca-protese'
  if ((plano.calibracao.metodo === 'esfera' || cabProt) && esf.centroPx && esf.raioPx) {
    ctx.beginPath()
    ctx.arc(esf.centroPx.x, esf.centroPx.y, esf.raioPx, 0, Math.PI * 2)
    ctx.strokeStyle = '#8bf5a0'
    ctx.lineWidth = lw(1.5)
    ctx.stroke()
    if (anat) rotulo({ x: esf.centroPx.x + esf.raioPx, y: esf.centroPx.y }, `${cabProt ? 'cabeça' : 'esfera'} ${(esf.raioPx * 2 * plano.calibracao.mmPorPx).toFixed(1)} mm`, '#8bf5a0')
  }

  ctx.globalAlpha = 1
  if (op.camada === 'original') return fecharRotulos()

  ctx.globalAlpha = op.opacidadeImplantes
  // ------------------------------------------------ cúpula
  if (plano.cupula) {
    const pc = plano.cupula
    const t = cupula(pc.modelo).tamanhos.find((x) => x.rotulo === pc.tamanho)!
    const k = plano.calibracao.mmPorPx
    const r = t.diametroExternoMm / 2 / k
    const f = faceCupula(plano)!
    const ang = Math.atan2(f.b.y - f.a.y, f.b.x - f.a.x)
    // semicírculo do lado oposto à normal da abertura
    const ladoDomo = f.normal.x * Math.cos(ang + Math.PI / 2) + f.normal.y * Math.sin(ang + Math.PI / 2) > 0 ? -1 : 1
    const estilo = op.estiloImplante ?? 'molde'
    const ccw = ladoDomo < 0
    const concha = cupula(pc.modelo).espessuraConchaMm / k
    const meia = (raio: number) => { ctx.arc(pc.centro.x, pc.centro.y, raio, ang, ang + Math.PI, ccw) }
    const spCup = estilo !== 'molde' ? spriteCupula(t.diametroExternoMm, plano.haste?.cabecaMm ?? 32, estilo) : null
    recortarNaImagem()
    if (spCup) {
      // imagem do Blender: abertura (−y da imagem) alinhada à normal da face
      ctx.save()
      ctx.translate(pc.centro.x, pc.centro.y)
      ctx.rotate(Math.atan2(f.normal.x, -f.normal.y))
      ctx.scale(1 / k, 1 / k)
      desenharSprite(ctx, spCup.img, spCup.item)
      ctx.restore()
      // contorno fino para a concha porosa não se perder no cinza do osso
      ctx.beginPath(); meia(r); ctx.closePath()
      ctx.strokeStyle = op.selecionado === 'cupula' ? CORES.cupula : estilo === 'metal' ? 'rgba(8,12,16,0.55)' : 'rgba(255,255,255,0.5)'
      ctx.lineWidth = lw(op.selecionado === 'cupula' ? 2 : 1); ctx.stroke()
    } else if (estilo === 'molde') {
      // acetato plano (nunca 3D): contorno nítido e véu uniforme de 10%
      ctx.beginPath(); meia(r); ctx.closePath()
      ctx.fillStyle = 'rgba(95,212,255,0.1)'; ctx.fill()
      tracoMolde(CORES.cupula, op.selecionado === 'cupula' ? 2 : 1.25)
      ctx.beginPath(); meia(r - concha); tracoMolde(CORES.cupula, 0.75)
    } else {
      // concha metálica (anel entre o raio externo e o interno)
      ctx.beginPath(); meia(r); ctx.arc(pc.centro.x, pc.centro.y, r - concha, ang + Math.PI, ang, !ccw); ctx.closePath()
      if (estilo === 'metal') {
        const g = ctx.createRadialGradient(pc.centro.x - r * 0.3, pc.centro.y - r * 0.3, r * 0.2, pc.centro.x, pc.centro.y, r)
        g.addColorStop(0, '#f1f4f6'); g.addColorStop(0.75, '#aab3bb'); g.addColorStop(1, '#4d565e')
        ctx.fillStyle = g
      } else ctx.fillStyle = 'rgba(244,246,247,0.94)'
      ctx.fill()
      if (estilo === 'metal') {
        // revestimento poroso na face externa
        ctx.save(); ctx.beginPath(); meia(r); ctx.arc(pc.centro.x, pc.centro.y, r - concha * 0.45, ang + Math.PI, ang, !ccw); ctx.closePath()
        const t = trama(ctx); if (t) { ctx.fillStyle = t; ctx.fill() }
        ctx.restore()
        // polietileno (inserto) entre a concha e a cabeça
        const rc = (plano.haste?.cabecaMm ?? 32) / 2 / k
        ctx.beginPath(); meia(r - concha); ctx.arc(pc.centro.x, pc.centro.y, rc, ang + Math.PI, ang, !ccw); ctx.closePath()
        ctx.fillStyle = 'rgba(236,230,214,0.55)'; ctx.fill()
      }
      ctx.beginPath(); meia(r); ctx.closePath()
      ctx.strokeStyle = op.selecionado === 'cupula' ? CORES.cupula : 'rgba(20,26,30,0.7)'; ctx.lineWidth = lw(op.selecionado === 'cupula' ? 2.5 : 1); ctx.stroke()
    }
    // cabeça protética no centro da cúpula
    if (plano.haste && !spCup) {
      ctx.beginPath()
      ctx.arc(pc.centro.x, pc.centro.y, plano.haste.cabecaMm / 2 / k, 0, Math.PI * 2)
      if (estilo === 'molde') tracoMolde(CORES.cupula, 0.75, true)
      else { ctx.setLineDash([lw(3), lw(3)]); ctx.stroke(); ctx.setLineDash([]) }
    }
    ctx.restore()
    if (estilo === 'molde') {
      cruz(pc.centro, CORES.cupula, 'cupula')
      alca(f.a, CORES.cupula, 'cupula.alca')
      // tamanho impresso junto ao domo, do lado de fora
      const topo = { x: pc.centro.x - f.normal.x * r, y: pc.centro.y - f.normal.y * r }
      const nt = Math.hypot(f.normal.x, f.normal.y) || 1
      if (!op.mostrarMedidas) marcaTexto(topo, t.rotulo.replace(' mm', ''), CORES.cupula, (-f.normal.x / nt) * 13, (-f.normal.y / nt) * 13)
    } else {
      ponto(pc.centro, CORES.cupula, 'cupula', 4)
      ponto(f.a, CORES.cupula, 'cupula.alca', 4)
    }
    if (op.mostrarMedidas) {
      const { tamanho, inclinacao } = rotulosCupula(t.rotulo, pc.inclinacao)
      rotulo(f.a, inclinacao.texto, CORES.cupula, inclinacao.ref)
      rotulo(pc.centro, tamanho.texto, CORES.cupula, tamanho.ref)
    }
  }

  // ------------------------------------------------ haste (antes e depois da redução)
  if (plano.haste) {
    const desenharHaste = (desloc: Vec, fantasma: boolean) => {
      const M = matrizHaste(plano.haste!, plano.lado, plano.calibracao)
      const { t } = tamanhoHaste(plano.haste!)
      const k = plano.calibracao.mmPorPx
      const mover = (p: Vec) => { const q = aplicar(M, p); return { x: q.x + desloc.x, y: q.y + desloc.y } }
      const hLocal = centroCabecaLocal(plano.haste!)
      const h = mover(hLocal)
      const rCabeca = plano.haste!.cabecaMm / 2 / k
      const corpo = silhuetaHaste(t).map(mover)
      const colo = coloHaste(t, hLocal, plano.haste!.cabecaMm).map(mover)
      const estilo = fantasma ? 'molde' : op.estiloImplante ?? 'molde'
      const topo = mover({ x: 0, y: t.contorno[1].y }), ponta = mover(t.ponta)
      recortarNaImagem()
      if (estilo === 'molde') {
        // acetato: contorno fino com halo, sem volume; o eixo da haste tracejado e o tamanho perto da ponta
        const cor = fantasma ? 'rgba(255,179,71,0.6)' : CORES.haste
        if (fantasma) ctx.globalAlpha = 0.7
        for (const pts of [colo, corpo]) {
          // o cone do colo entra na cabeça: como na transparência do fabricante, o trecho coberto pela cabeça não aparece
          if (pts === colo) { ctx.save(); ctx.beginPath(); ctx.rect(-1e6, -1e6, 2e6, 2e6); ctx.arc(h.x, h.y, rCabeca, 0, Math.PI * 2, true); ctx.clip('evenodd') }
          caminho(ctx, pts)
          if (!fantasma) { ctx.fillStyle = 'rgba(255,179,71,0.1)'; ctx.fill() }
          tracoMolde(cor, op.selecionado === 'haste' && !fantasma ? 2 : 1.25, fantasma)
          if (pts === colo) ctx.restore()
        }
        ctx.beginPath(); ctx.arc(h.x, h.y, rCabeca, 0, Math.PI * 2); tracoMolde(cor, 0.9, fantasma)
        if (!fantasma) { ctx.beginPath(); ctx.moveTo(topo.x, topo.y); ctx.lineTo(ponta.x, ponta.y); ctx.strokeStyle = 'rgba(255,179,71,0.55)'; ctx.lineWidth = lw(0.75); ctx.setLineDash([lw(6), lw(5)]); ctx.stroke(); ctx.setLineDash([]) }
        if (!fantasma) graduacaoHaste(topo, ponta, h, corpo, k)
        ctx.globalAlpha = op.opacidadeImplantes
      } else if (spriteHaste(plano.haste!, estilo)) {
        const sp = spriteHaste(plano.haste!, estilo)!
        ctx.save()
        const Md = { ...M, e: M.e + desloc.x, f: M.f + desloc.y }
        ctx.transform(Md.a, Md.b, Md.c, Md.d, Md.e, Md.f)
        desenharSprite(ctx, sp.img, sp.item)
        ctx.restore()
        if (op.selecionado === 'haste') {
          caminho(ctx, corpo); ctx.strokeStyle = CORES.haste; ctx.lineWidth = lw(2); ctx.stroke()
        }
        const cab = sprite(`cabeca:${plano.haste!.cabecaMm}`, estilo)
        if (cab) {
          ctx.save(); ctx.translate(h.x, h.y); ctx.scale(1 / k, 1 / k); desenharSprite(ctx, cab.img, cab.item); ctx.restore()
        } else {
          ctx.beginPath(); ctx.arc(h.x, h.y, rCabeca, 0, Math.PI * 2)
          ctx.fillStyle = estilo === 'radiografico' ? 'rgba(248,249,250,0.97)' : '#c9d0d6'; ctx.fill()
        }
      } else {
        const radiografico = estilo === 'radiografico'
        const larg = Math.abs(t.contorno[0].x) / k + 2
        // colo primeiro (fica por baixo do ombro e da cabeça)
        caminho(ctx, colo)
        ctx.fillStyle = radiografico ? 'rgba(244,246,247,0.95)' : gradienteMetal(ctx, mover(soma2(t.contorno[1], t.contorno[2])), h, 5.5 / k); ctx.fill()
        caminho(ctx, corpo)
        ctx.fillStyle = radiografico ? 'rgba(244,246,247,0.95)' : gradienteMetal(ctx, topo, ponta, larg); ctx.fill()
        if (!radiografico) {
          ctx.save(); caminho(ctx, zonaPorosa(t).map(mover)); ctx.clip()
          const tr = trama(ctx); if (tr) { ctx.fillStyle = tr; ctx.fillRect(Math.min(...corpo.map((p) => p.x)) - 5, Math.min(...corpo.map((p) => p.y)) - 5, 4000, 4000) }
          ctx.restore()
        }
        caminho(ctx, corpo)
        ctx.strokeStyle = op.selecionado === 'haste' ? CORES.haste : radiografico ? 'rgba(255,255,255,0.9)' : 'rgba(20,26,30,0.75)'
        ctx.lineWidth = lw(op.selecionado === 'haste' ? 2.5 : 1); ctx.stroke()
        // cabeça: esfera polida
        ctx.beginPath(); ctx.arc(h.x, h.y, rCabeca, 0, Math.PI * 2)
        if (radiografico) ctx.fillStyle = 'rgba(248,249,250,0.97)'
        else {
          const g = ctx.createRadialGradient(h.x - rCabeca * 0.35, h.y - rCabeca * 0.4, rCabeca * 0.05, h.x, h.y, rCabeca)
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#dfe4e8'); g.addColorStop(0.8, '#8d969e'); g.addColorStop(1, '#4b535a')
          ctx.fillStyle = g
        }
        ctx.fill(); ctx.strokeStyle = 'rgba(20,26,30,0.6)'; ctx.lineWidth = lw(1); ctx.stroke()
      }
      ctx.restore()
      return { h, ponta }
    }
    const red = av.reducao
    const k = plano.calibracao.mmPorPx
    const T = red ? { x: red.translacaoMm.x / k, y: red.translacaoMm.y / k } : { x: 0, y: 0 }
    if (op.camada === 'reconstrucao' && red) {
      // a haste de antes, tracejada, só quando a redução a desloca (abaixo de 1 mm as duas coincidem e o tracejado
      // colado ao contorno vira uma borda serrilhada)
      if (Math.hypot(red.translacaoMm.x, red.translacaoMm.y) >= 1) desenharHaste({ x: 0, y: 0 }, true)
      const r = desenharHaste(T, false)
      // fêmur reconstruído: marcos transladados
      const q = m[plano.lado]
      if (q.trocanterMenor && !op.ocultarMarcos) {
        const novo = { x: q.trocanterMenor.x + T.x, y: q.trocanterMenor.y + T.y }
        linha(q.trocanterMenor, novo, '#ffffff', 1, true)
        ponto(novo, '#ffffff', 'tm-novo', 4)
        rotulo(novo, `trocânter menor depois: ${red.deltaComprimentoMm >= 0 ? '+' : ''}${red.deltaComprimentoMm.toFixed(1)} mm`, '#fff')
      }
      ponto(r.h, CORES.haste, 'h-reduzida', 3)
    } else {
      const r = desenharHaste({ x: 0, y: 0 }, false)
      if ((op.estiloImplante ?? 'molde') === 'molde') {
        cruz(r.h, CORES.haste, 'haste.cabeca', 5)
        alca(r.ponta, CORES.haste, 'haste.alca')
        const M = matrizHaste(plano.haste, plano.lado, plano.calibracao), eixoTopo = aplicar(M, { x: 0, y: 0 })
        const d = { x: r.ponta.x - eixoTopo.x, y: r.ponta.y - eixoTopo.y }, n = Math.hypot(d.x, d.y) || 1
        // tamanho impresso ao lado do terço proximal da haste (do lado de fora do fêmur)
        const s = plano.lado === 'D' ? -1 : 1
        const localTamanho = { x: eixoTopo.x + d.x * 0.42, y: eixoTopo.y + d.y * 0.42 }
        if (!op.mostrarMedidas) marcaTexto(localTamanho, plano.haste.tamanho, CORES.haste, (d.y / n) * 22 * s, (-d.x / n) * 22 * s)
      } else {
        ponto(r.h, CORES.haste, 'haste.cabeca', 3)
        ponto(r.ponta, CORES.haste, 'haste.alca', 5)
      }
      if (op.mostrarMedidas) rotulo(r.ponta, `Haste ${plano.haste.tamanho}`, CORES.haste)
      if (red && op.camada === 'plano') {
        linha(r.h, { x: r.h.x + T.x, y: r.h.y + T.y }, '#ffffff', 1, true)
      }
    }
    if (av.haste) {
      // nível do corte do colo: linha fina com halo, prolongada um pouco além do osso
      const ca = av.haste.corte.a, cb = av.haste.corte.b, ex = { x: (cb.x - ca.x) * 0.12, y: (cb.y - ca.y) * 0.12 }
      ctx.beginPath(); ctx.moveTo(ca.x - ex.x, ca.y - ex.y); ctx.lineTo(cb.x + ex.x, cb.y + ex.y); tracoMolde(CORES.corte, 1.25)
      if (op.mostrarMedidas && av.haste.distanciaCorteTrocanterMm !== undefined)
        rotulo(av.haste.calcar, `corte a ${av.haste.distanciaCorteTrocanterMm.toFixed(1)} mm do trocânter menor`, CORES.corte)
    }
  }
  // borda cruzada pelo implante: traço âmbar tracejado e "fora da imagem"; o desenho do implante para na borda, nada é movido
  for (const f of op.foraDaImagem ?? []) {
    const xs = f.pontos.map((p) => p.x), ys = f.pontos.map((p) => p.y)
    for (const b of f.bordas) {
      const horiz = b === 'superior' || b === 'inferior'
      const fixo = b === 'superior' ? 0 : b === 'inferior' ? dims.h : b === 'esquerda' ? 0 : dims.w
      const ini = horiz ? Math.min(...xs) - 6 : Math.min(...ys) - 6, fim = horiz ? Math.max(...xs) + 6 : Math.max(...ys) + 6
      const a = aplicar(vista, horiz ? { x: ini, y: fixo } : { x: fixo, y: ini }), z = aplicar(vista, horiz ? { x: fim, y: fixo } : { x: fixo, y: fim })
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.strokeStyle = '#f0c46a'; ctx.lineWidth = 3; ctx.setLineDash([7, 5])
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke(); ctx.setLineDash([])
      const txt = 'fora da imagem'; ctx.font = '700 12px system-ui, sans-serif'; const tw = ctx.measureText(txt).width + 8
      // a etiqueta foge das áreas cobertas (botões da folha, avisos) e dos rótulos já pintados; sem lugar livre,
      // fica só o traço e o aviso fixo do visor (texto que o navegador amplia)
      const cx = (a.x + z.x) / 2, cy = (a.y + z.y) / 2
      const livres = [...(op.reservas ?? []), ...ocupados]
      const c = escolherCaixa({ x: cx, y: b === 'inferior' ? cy - 14 : cy + 14 }, tw, cv.width / dpr, cv.height / dpr, livres)
      if (!bate(c, livres)) {
        ctx.fillStyle = 'rgba(5,8,10,0.85)'; ctx.fillRect(c.x, c.y, tw, 18); ctx.fillStyle = '#f0c46a'; ctx.fillText(txt, c.x + 4, c.y + 13)
        ocupados.push({ x: c.x, y: c.y, w: tw, h: 18 }); pintadas.push({ x: c.x, y: c.y, w: tw, h: 18 })
      }
      ctx.restore()
    }
  }
  return fecharRotulos()
}

function spriteHaste(p: { modelo: string; tamanho: string; variante: string }, estilo: 'metal' | 'radiografico') {
  return sprite(`haste:${p.modelo}:${p.tamanho}:${p.variante}`, estilo)
}

function spriteCupula(diametroMm: number, cabecaMm: number, estilo: 'metal' | 'radiografico') {
  const chave = chaveCupula(diametroMm, cabecaMm)
  return chave ? sprite(chave, estilo) : null
}

/** Px da imagem sob o ponteiro (inverso da vista). */
function soma2(a: Vec, b: Vec): Vec { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }

export function telaParaImagem(vistaInv: Afim, x: number, y: number): Vec {
  return aplicar(vistaInv, { x, y })
}

export type Caixa = { x: number; y: number; w: number; h: number }
const bate = (a: Caixa, os: Caixa[]) => os.some((o) => a.x < o.x + o.w && o.x < a.x + a.w && a.y < o.y + o.h && o.y < a.y + a.h)

/**
 * Lugar do rótulo junto ao ponto t, dentro do visor W × H e sem cobrir outro rótulo nem um marcador
 * (ocupados): tenta direita e esquerda do ponto, subindo e descendo aos poucos, e fica com a primeira
 * posição livre; se nenhuma estiver livre, a mais próxima do ponto. O marco nunca se move.
 */
export function escolherCaixa(t: { x: number; y: number }, w: number, W: number, H: number, ocupados: Caixa[], M = 4, limite?: { x0: number; y0: number; x1: number; y1: number }, h = 18): Caixa {
  // limite: área onde o rótulo pode ficar (a radiografia visível); sem ela, o visor inteiro
  const L = limite ?? { x0: 0, y0: 0, x1: W, y1: H }
  const prender = (x: number, y: number): Caixa => ({ x: Math.min(Math.max(x, L.x0 + M), Math.max(L.x0 + M, L.x1 - w - M)), y: Math.min(Math.max(y, L.y0 + M), L.y1 - h - M), w, h })
  const lados = t.x + 8 + w + M > L.x1 ? [t.x - 8 - w, t.x + 8] : [t.x + 8, t.x - 8 - w]
  const area = (a: Caixa) => ocupados.reduce((s, o) => s + Math.max(0, Math.min(a.x + a.w, o.x + o.w) - Math.max(a.x, o.x)) * Math.max(0, Math.min(a.y + a.h, o.y + o.h) - Math.max(a.y, o.y)), 0)
  let menor = prender(lados[0], t.y - 9), menorArea = Infinity
  for (let i = 0; i <= 24; i++) {
    const dy = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 20
    for (const x of lados) {
      const c = prender(x, t.y - 9 + dy)
      if (!bate(c, ocupados)) return c
      const a = area(c); if (a < menorArea) { menorArea = a; menor = c }
    }
  }
  return menor
}

/** Mantida para os testes antigos: a primeira posição, sem ocupados. */
export function posicaoRotulo(t: { x: number; y: number }, w: number, W: number, H: number, M = 4): Caixa {
  return escolherCaixa(t, w, W, H, [], M)
}
