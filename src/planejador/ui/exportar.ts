import { referenciaModulo } from './referenciaModulo'
/**
 * Exportação do SVG da cena para PNG, independente dos painéis: clona o SVG, copia os estilos calculados
 * para dentro do clone (as classes do CSS não viajam na serialização), embute as imagens como data URL,
 * desenha num canvas em alta resolução e acrescenta a faixa inferior com marca, módulo, data e escala.
 */
import { montarRodape, nomeArquivo, type DadosModulo } from './dadosExportacao'
import { ROTULO_PX, copiaComLegendas } from './rotulos'

const SVG_NS = 'http://www.w3.org/2000/svg'
const PROPS_ESTILO = [
  'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset',
  'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor',
  'paint-order', 'filter', 'mix-blend-mode', 'vector-effect', 'display', 'visibility', 'letter-spacing', 'dominant-baseline',
]
const LARGURA_MIN = 1400
const LADO_MAX = 4096

export class ErroExportacao extends Error {}

async function paraDataUrl(href: string): Promise<string> {
  if (href.startsWith('data:')) return href
  const resp = await fetch(href)
  if (!resp.ok) throw new ErroExportacao('Não foi possível ler a radiografia para exportar. Recarregue a página e tente de novo.')
  const blob = await resp.blob()
  return await new Promise<string>((ok, falha) => {
    const fr = new FileReader()
    fr.onload = () => ok(String(fr.result))
    fr.onerror = () => falha(new ErroExportacao('Não foi possível ler a radiografia para exportar.'))
    fr.readAsDataURL(blob)
  })
}

/** Copia os estilos calculados de cada elemento do SVG vivo para o clone, par a par. */
function copiarEstilos(origem: Element, clone: Element) {
  const cs = getComputedStyle(origem)
  const el = clone as SVGElement
  for (const p of PROPS_ESTILO) {
    const v = cs.getPropertyValue(p)
    if (v) el.style.setProperty(p, v)
  }
  const fo = Array.from(origem.children), fc = Array.from(clone.children)
  fo.forEach((o, i) => { if (fc[i]) copiarEstilos(o, fc[i]) })
}

export interface ImagemExportada { blob: Blob; url: string; largura: number; altura: number; arquivo: string }

/** SVG da cena → data URL do SVG autônomo (sem rodapé), com o tamanho do viewBox. */
async function svgAutonomo(svg: SVGSVGElement): Promise<{ url: string; w: number; h: number }> {
  const vb = svg.viewBox.baseVal
  if (!vb || !vb.width || !vb.height) throw new ErroExportacao('A cena não tem área definida (viewBox) para exportar.')
  const clone = svg.cloneNode(true) as SVGSVGElement
  copiarEstilos(svg, clone)
  clone.setAttribute('xmlns', SVG_NS)
  clone.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`)
  clone.setAttribute('width', String(vb.width))
  clone.setAttribute('height', String(vb.height))
  clone.removeAttribute('class')
  clone.style.cssText = ''
  // fundo escuro do painel
  const fundo = document.createElementNS(SVG_NS, 'rect')
  for (const [k, v] of Object.entries({ x: vb.x, y: vb.y, width: vb.width, height: vb.height, fill: '#050807' })) fundo.setAttribute(k, String(v))
  clone.insertBefore(fundo, clone.firstChild)
  // imagens embutidas
  const cache = new Map<string, Promise<string>>()
  await Promise.all(Array.from(clone.querySelectorAll('image')).map(async (im) => {
    const href = im.getAttribute('href') ?? im.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? ''
    if (!href) return
    if (!cache.has(href)) cache.set(href, paraDataUrl(new URL(href, location.href).href))
    im.setAttribute('href', await cache.get(href)!)
    im.removeAttributeNS('http://www.w3.org/1999/xlink', 'href')
  }))
  const xml = new XMLSerializer().serializeToString(clone)
  return { url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`, w: vb.width, h: vb.height }
}

function carregar(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = () => falha(new ErroExportacao('O navegador não conseguiu desenhar a cena como imagem. Tente de novo ou use outro navegador.'))
    im.src = url
  })
}

function quebrar(ctx: CanvasRenderingContext2D, texto: string, larguraMax: number): string[] {
  const linhas: string[] = []
  let atual = ''
  for (const palavra of texto.split(' ')) {
    const teste = atual ? `${atual} ${palavra}` : palavra
    if (atual && ctx.measureText(teste).width > larguraMax) { linhas.push(atual); atual = palavra } else atual = teste
  }
  if (atual) linhas.push(atual)
  return linhas
}

/** Ladrilho da marca (mesmo desenho de casca/Marca.tsx), em canvas. */
function desenharLadrilho(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const s = t / 100
  ctx.save(); ctx.translate(x, y)
  ctx.fillStyle = '#14655E'; ctx.beginPath(); ctx.roundRect(0, 0, t, t, t * 0.24); ctx.fill()
  const disco = (cx: number, cy: number, r: number) => { ctx.beginPath(); ctx.arc(cx * s, cy * s, r * s, 0, Math.PI * 2); ctx.fill() }
  const barra = (bx: number, by: number, bw: number, bh: number) => { ctx.beginPath(); ctx.roundRect(bx * s, by * s, bw * s, bh * s, (bh / 2) * s); ctx.fill() }
  ctx.fillStyle = 'rgba(246,238,219,.5)'; disco(30, 30, 6.5); barra(43, 25.5, 34, 9); disco(30, 70, 6.5); barra(43, 65.5, 26, 9)
  ctx.fillStyle = '#F4CF7C'; disco(30, 50, 9); barra(43, 45, 40, 10)
  ctx.strokeStyle = '#14655E'; ctx.lineWidth = 2.8 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(25.8 * s, 50.2 * s); ctx.lineTo(28.7 * s, 53.2 * s); ctx.lineTo(34.3 * s, 47.2 * s); ctx.stroke()
  ctx.restore()
}

/**
 * Renderiza a cena + faixa inferior num PNG. `fator` 2 por padrão; a largura nunca fica abaixo de 1400 px
 * (cenas estreitas ganham margens escuras) e nenhum lado passa de 4096 px.
 */
export async function renderizarPng(svg: SVGSVGElement, dados: Pick<DadosModulo, 'chave' | 'modulo' | 'regiao' | 'lateralidade' | 'escala'> & { grupos?: DadosModulo['grupos']; credito?: string; pendencia?: string; limite?: string }, data = new Date(), fator = 2): Promise<ImagemExportada> {
  const vb0 = svg.viewBox?.baseVal
  let f = fator
  if (vb0 && vb0.width && Math.max(vb0.width, vb0.height) * f > LADO_MAX) f = LADO_MAX / Math.max(vb0.width, vb0.height)
  // legendas com tamanho próprio da imagem final (cerca de 1/55 da largura, nunca menos de 16 px) e
  // reposicionadas para ela numa cópia invisível; o desenho da tela não muda
  let alvoSvg = svg, remover = () => {}
  if (vb0 && vb0.width && svg.querySelector('text.rot[data-ax]')) {
    const alvo = Math.max(16, Math.max(vb0.width * f, LARGURA_MIN) / 55)
    const c = copiaComLegendas(svg, alvo / ROTULO_PX / f); alvoSvg = c.svg; remover = c.remover
  }
  const pronto = svgAutonomo(alvoSvg)
  remover()
  const { url, w, h } = await pronto
  const img = await carregar(url)
  const iw = Math.round(w * f), ih = Math.round(h * f)
  const W = Math.max(iw, LARGURA_MIN)
  // unidade tipográfica: o texto da faixa continua legível com o PNG inteiro ajustado à tela do celular
  let u = Math.min(36, Math.max(W / 40, 16))
  const rodape = montarRodape(dados, data)
  for (const grupo of dados.grupos ?? []) {
    const valores = grupo.linhas.filter(l => l.valor && l.valor !== '—')
    if (!valores.length) continue
    rodape.linhas.push(grupo.titulo, ...valores.map(l => `${l.nome} ${l.valor} — ${referenciaModulo(dados, l.nome)}`))
  }

  const medida = document.createElement('canvas').getContext('2d')!
  const comPend = (dados.pendencia ? 1 : 0) + (dados.limite ? 1 : 0)
  const montarFaixa = () => {
    const pad = u * 0.9, larguraTexto = W - pad * 2 - u * 3.2
    medida.font = `700 ${u * 0.85}px system-ui, sans-serif`
    const linhasPend = rodape.linhas.slice(0, comPend).flatMap(l => quebrar(medida, l, larguraTexto))
    medida.font = `${u * 0.85}px system-ui, sans-serif`
    const linhas = [...linhasPend, ...rodape.linhas.slice(comPend).flatMap(l => quebrar(medida, l, larguraTexto))]
    const faixaH = Math.round(pad * 2 + u * 1.5 + linhas.length * u * 1.15 + u * 1.2)
    return { pad, linhas, linhasPend, faixaH }
  }
  let faixa = montarFaixa()
  // A lista completa de referências pode ocupar mais altura que o próprio RX.
  while (ih + faixa.faixaH > 8192 && u > 16) {
    u = Math.max(16, u - 2)
    faixa = montarFaixa()
  }
  const { pad, linhas, linhasPend, faixaH } = faixa
  const H = ih + faixaH
  if (H > 8192) throw new ErroExportacao('A imagem exportada ficaria grande demais. Reduza o zoom da cena e tente de novo.')

  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ErroExportacao('Este navegador não conseguiu criar a imagem (canvas indisponível).')
  ctx.fillStyle = '#050807'; ctx.fillRect(0, 0, W, H)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, Math.round((W - iw) / 2), 0, iw, ih)

  // faixa inferior
  ctx.fillStyle = '#0f1413'; ctx.fillRect(0, ih, W, faixaH)
  ctx.fillStyle = '#14655E'; ctx.fillRect(0, ih, W, Math.max(3, u * 0.18))
  const x0 = pad + u * 3.2
  desenharLadrilho(ctx, pad, ih + pad, u * 2.6)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#f6eedb'; ctx.font = `700 ${u * 1.15}px system-ui, sans-serif`
  let y = ih + pad + u * 1.15
  ctx.fillText(rodape.titulo, x0, y)
  ctx.font = `${u * 0.85}px system-ui, sans-serif`; ctx.fillStyle = '#c9d3d0'
  y += u * 0.35
  // linhas da pendência de conferência (as primeiras, quando há): em destaque
  const nPend = linhasPend.length
  linhas.forEach((l, i) => {
    y += u * 1.15
    if (i < nPend) { ctx.fillStyle = '#f4cf7c'; ctx.font = `700 ${u * 0.85}px system-ui, sans-serif` }
    else { ctx.fillStyle = '#c9d3d0'; ctx.font = `${u * 0.85}px system-ui, sans-serif` }
    ctx.fillText(l, x0, y)
  })
  y += u * 1.35
  ctx.fillStyle = '#f4cf7c'; ctx.font = `600 ${u * 0.85}px system-ui, sans-serif`
  ctx.fillText(rodape.aviso, x0, y)

  const blob = await new Promise<Blob | null>((ok) => {
    try { canvas.toBlob((b) => ok(b), 'image/png') } catch { ok(null) }
  })
  if (!blob) throw new ErroExportacao('O navegador bloqueou a exportação: a radiografia veio de outro endereço (canvas contaminado). Use uma imagem deste aparelho ou do próprio site e tente de novo.')
  return { blob, url: URL.createObjectURL(blob), largura: W, altura: H, arquivo: nomeArquivo(dados.chave, data) }
}

/** Renderiza e baixa o PNG. */
export async function exportarPng(svg: SVGSVGElement, dados: Parameters<typeof renderizarPng>[1]): Promise<ImagemExportada> {
  const r = await renderizarPng(svg, dados)
  const a = document.createElement('a')
  a.href = r.url; a.download = r.arquivo
  document.body.appendChild(a); a.click(); a.remove()
  return r
}
