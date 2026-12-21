/** Os relatórios em PNG e PDF compartilham o mesmo desenho e os mesmos dados. */
import { corDaLinha, type CoresLegenda } from './laudo/legenda'
import { LegendaPendencia } from './laudo/LegendaPendencia'
import { disporNaExportacao } from './laudo/disporEtiquetas'
import { isValidElement, type ReactNode } from 'react'

const CORES_CSS: Record<string, string> = { marco: '#f4cf7c', eixo: '#5fd0c0', molde: '#8fd3ff', corte: '#ff6b7d', calib: '#7fd3ff' }

async function paraDataUrl(url: string): Promise<string> {
  const b = await (await fetch(url)).blob()
  return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b) })
}

export type FormatoLaudo = 'pdf' | 'png'
export interface DadosExportar { cores?: CoresLegenda; largura: number; altura: number; cena: (k: number) => ReactNode; linhas: string[]; credito?: string; nome: string }

/** A radiografia inteira com o desenho do passo, rasterizada (sem a faixa de texto). */
export async function montarImagem({ largura, altura, cena }: Pick<DadosExportar, 'largura' | 'altura' | 'cena'>): Promise<HTMLImageElement> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const k = Math.max(largura, altura) / 1400
  let svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" xmlnsXlink="http://www.w3.org/1999/xlink" width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`}>
      <rect width={largura} height={altura} fill="#000" />
      {cena(k)}
      <LegendaPendencia k={k} />
    </svg>,
  ).replace(/var\(--m-([a-z]+)\)/g, (_, n: string) => CORES_CSS[n] ?? '#ffffff')
  svg = disporNaExportacao(svg, largura, altura, k)
  // a radiografia entra embutida (um SVG desenhado no canvas não busca arquivos de fora)
  const hrefs = [...new Set([...svg.matchAll(/<image[^>]*?href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')))]
  for (const h of hrefs) { const d = await paraDataUrl(h); svg = svg.split(`href="${h.replace(/&/g, '&amp;')}"`).join(`href="${d}"`) }
  const img = new Image()
  await new Promise<void>((ok, erro) => { img.onload = () => ok(); img.onerror = () => erro(new Error('Não consegui montar a imagem.')); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) })
  return img
}

export async function exportarPng(d: DadosExportar, formato?: FormatoLaudo) {
  if (formato) return exportarPdf(d, formato)
  const img = await montarImagem(d)
  try { baixarJpeg(img, d) }
  finally { URL.revokeObjectURL(img.src) }
}

export function baixarJpeg(img: CanvasImageSource, { largura, altura, linhas, credito, nome }: Omit<DadosExportar, 'cena'>) {
  if (largura < 1600) {
    altura = Math.round(altura * 1600 / largura)
    largura = 1600
  }
  // faixa de texto legível: cada linha QUEBRA em várias (nunca é espremida na largura), com letra mínima de 18 px
  const L = largura
  const fs = Math.max(18, Math.round(L / 62))
  const todas = [...linhas, ...(credito ? [credito] : [])]
  const medir = document.createElement('canvas').getContext('2d')!
  const fonteDe = (i: number) => { const ultimo = !!credito && i === todas.length - 1; return { ultimo, font: `${i === 0 ? 700 : 500} ${ultimo ? Math.round(fs * 0.85) : fs}px system-ui, sans-serif` } }
  const blocos = todas.map((t, i) => { const f = fonteDe(i); medir.font = f.font; return { ...f, ls: quebrar(medir, t, L - 2 * fs) } })
  const passo = fs * 1.4
  const faixa = Math.round(fs * 0.9 + blocos.reduce((n, b) => n + b.ls.length * passo + fs * 0.35, 0) + fs * 0.6)
  const cv = document.createElement('canvas'); cv.width = L; cv.height = altura + faixa
  const ctx = cv.getContext('2d')!
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, L, altura)
  ctx.drawImage(img, (L - largura) / 2, 0, largura, altura)
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, altura, L, faixa)
  let y = altura + fs * 0.9 + fs
  for (const b of blocos) {
    ctx.font = b.font; ctx.fillStyle = b.ultimo ? '#5b686c' : '#12181a'
    for (const l of b.ls) { ctx.fillText(l, fs, y); y += passo }
    y += fs * 0.35
  }
  const a = document.createElement('a'); a.download = `${nome}.jpg`; a.href = cv.toDataURL('image/jpeg', 0.9); a.click()
}

/** Texto puro de um rótulo (string ou <Termo t=.../>), para a faixa do PNG. */
export function textoDe(n: ReactNode): string {
  if (n === null || n === undefined || typeof n === 'boolean') return ''
  if (typeof n === 'string' || typeof n === 'number') return String(n)
  if (Array.isArray(n)) return n.map(textoDe).join('')
  if (isValidElement(n)) { const p = n.props as { t?: string; children?: ReactNode }; return p.t ?? textoDe(p.children) }
  return ''
}

/** "Rótulo 12,3 mm · Rótulo 4°" a partir dos cartões de medida. */
export const linhaMedidas = (itens: { rot: ReactNode; val: string; un?: string }[]) =>
  itens.filter((m) => m.val !== '—').map((m) => `${textoDe(m.rot)}${/^[A-Za-zÀ-ÿ]/.test(m.val) ? ':' : ''} ${m.val}${m.un ? (m.un === '°' || m.un === '%' ? m.un : ` ${m.un}`) : ''}`).join(' · ')

/** Relatório em texto (.txt) com as mesmas linhas da faixa do PNG e o crédito: feito no aparelho. */
export function exportarRelatorio({ nome, titulo, linhas, credito }: { nome: string; titulo: string; linhas: string[]; credito?: string }) {
  const data = new Date().toLocaleDateString('pt-BR')
  const texto = [titulo, `Gerado em ${data} · uso educacional, não substitui o julgamento clínico`, '', ...linhas, ...(credito ? ['', credito] : [])].join('\n')
  const a = document.createElement('a'); a.download = `${nome}.txt`
  a.href = URL.createObjectURL(new Blob([texto + '\n'], { type: 'text/plain;charset=utf-8' })); a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/** O relatório com as mesmas linhas do PNG (a primeira vira o título). */
export function relatorioDoPng(o: { nome: string; linhas: string[]; credito?: string }) {
  exportarRelatorio({ nome: o.nome, titulo: o.linhas[0], linhas: o.linhas.slice(1), credito: o.credito })
}

/** Relatório (PDF A4) a partir dos mesmos dados do PNG: a primeira linha vira o título. */
export async function exportarPdf(d: DadosExportar & { titulo?: string }, formato: FormatoLaudo = 'pdf') {
  const img = await montarImagem(d)
  const [titulo, ...resto] = d.titulo ? [d.titulo, ...d.linhas] : d.linhas
  try {
    baixarLaudo({ fonte: img, w: d.largura, h: d.altura, titulo, linhas: resto, credito: d.credito, nome: d.nome, formato, cores: d.cores })
  } finally { URL.revokeObjectURL(img.src) }
}

/**
 * Página A4 padronizada, igual em todos os módulos: cabeçalho, radiografia com o desenho, medidas em duas colunas,
 * crédito da imagem e aviso educacional. Desenhada num canvas (150 dpi), com continuação quando necessário, tudo no
 * aparelho, sem biblioteca.
 */
export function baixarLaudo({ fonte, w, h, titulo, linhas, credito, nome, formato, cores = {}, catalogo, laudo }: {
  formato: FormatoLaudo; cores?: CoresLegenda; laudo?: boolean; catalogo?: boolean
  fonte: CanvasImageSource; w: number; h: number; titulo: string; linhas: string[]; credito?: string; nome: string }) {
  const W = 1240, H = 1754, M = 80
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const c = cv.getContext('2d')!
  const fonteT = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", fonteX = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H)
  // cabeçalho
  const data = new Date().toLocaleDateString('pt-BR')
  const cabecalho = () => {
    c.fillStyle = '#14655e'; c.font = `700 20px ${fonteX}`; c.fillText('ORTOQUESTÕES · PLANEJADOR', M, M + 10)
    c.fillStyle = '#ffedc5'; c.fillRect(W / 2 - 70, M - 18, 140, 38)
    c.fillStyle = '#784300'; c.textAlign = 'center'; c.fillText('Conferir', W / 2, M + 8)
    c.fillStyle = '#5b686c'; c.font = `500 20px ${fonteX}`; c.textAlign = 'right'
    c.fillText(data, W - M, M + 10); c.textAlign = 'left'
  }
  cabecalho()
  const tit = titulo.replace(/^OrtoQuestões Planejador · /, '').replace(/ · uso educacional$/, '')
  let y = M + 62
  c.fillStyle = '#12181a'; c.font = `800 36px ${fonteT}`
  for (const l of quebrar(c, tit, W - 2 * M).slice(0, 2)) { c.fillText(l, M, y); y += 44 }
  c.fillStyle = '#dce2e0'; c.fillRect(M, y - 14, W - 2 * M, 2)
  if (laudo) {
    c.font = `500 20px ${fonteX}`
    c.fillText('Paciente ______________________   Data __________   Cirurgião __________________', M, y + 16)
    y += 40
  }
  // radiografia
  const maxW = W - 2 * M, maxH = 900, s = Math.min(maxW / w, maxH / h)
  const iw = Math.round(w * s), ih = Math.round(h * s), ix = M + Math.round((maxW - iw) / 2), iy = y + 10
  c.fillStyle = '#18191b'; c.fillRect(M, iy, maxW, ih); c.drawImage(fonte, ix, iy, iw, ih)
  y = iy + ih + 54
  // A medida e a fonte formam um único bloco. Uma coluna cheia não elimina o restante.
  const itens = linhas.map(x => x.trim()).filter(Boolean)
  const fs = 20, col = (W - 2 * M - 40) / 2, passo = 28
  c.font = `500 17px ${fonteX}`
  const creditos = quebrar(c, credito ?? '', W - 2 * M)
  const rodape = H - M - 50 - creditos.length * 25
  c.font = `500 ${fs}px ${fonteX}`
  const blocos = itens.map(t => quebrar(c, t, col - 36))
  const paginas = paginarMedidas(blocos, Math.floor((rodape - y - 50) / passo), Math.floor((rodape - M - 90) / passo))
  // Uma imagem contínua evita perder páginas quando o navegador bloqueia vários downloads.
  const png = formato === 'png' ? document.createElement('canvas') : null
  if (png) {
    const escala = Math.min(1, 16000 / (H * paginas.length), Math.sqrt(16e6 / (W * H * paginas.length)))
    png.width = Math.ceil(W * escala)
    png.height = Math.ceil(H * escala) * paginas.length
  }
  const imagens: string[] = []
  paginas.forEach((pagina, numero) => {
    if (numero) {
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H)
      cabecalho()
      y = M + 40
    }
    c.fillStyle = '#12181a'; c.font = `750 24px ${fonteT}`
    c.fillText(numero ? 'Legenda e medidas (continuação)' : 'Legenda · medidas e plano', M, y)
    pagina.forEach((lista, i) => {
      let yy = y + 40
      const x0 = M + i * (col + 40)
      c.font = `500 ${fs}px ${fonteX}`
      for (const ls of lista) {
        const cor = corDaLinha(ls.join(' '), cores)
        if (cor) {
          c.fillStyle = '#172731'; c.fillRect(x0, yy - fs, 26, fs + 4)
          c.fillStyle = cor; c.fillRect(x0 + 3, yy - fs / 2 - 1, 20, 5)
        } else {
          c.fillStyle = '#14655e'; c.beginPath(); c.arc(x0 + 12, yy - fs * 0.34, 3.5, 0, Math.PI * 2); c.fill()
        }
        c.fillStyle = '#12181a'
        ls.forEach(l => { c.fillText(l, x0 + 36, yy); yy += passo })
        yy += passo / 2
      }
    })
    c.fillStyle = '#dce2e0'; c.fillRect(M, rodape, W - 2 * M, 2)
    c.fillStyle = '#5b686c'; c.font = `500 17px ${fonteX}`
    creditos.forEach((t, i) => c.fillText(t, M, rodape + 26 + i * 25))
    c.fillText(`Uso educacional. Confira a escala e as fontes.${catalogo ? ' Confira o molde oficial.' : ''} Não substitui o julgamento clínico.`, M, H - M - 20)
    c.textAlign = 'right'; c.fillText(`${numero + 1} / ${paginas.length}`, W - M, H - M - 20); c.textAlign = 'left'
    if (png) {
      const altura = png.height / paginas.length
      png.getContext('2d')!.drawImage(cv, 0, numero * altura, png.width, altura)
    } else imagens.push(cv.toDataURL('image/jpeg', 0.9))
  })
  const a = document.createElement('a'); a.download = `${nome}.${formato}`
  if (png) {
    a.href = png.toDataURL('image/png')
    a.click()
    return
  }
  a.href = URL.createObjectURL(new Blob([pdfComJpeg(imagens, W, H)], { type: 'application/pdf' })); a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

/** Quebra um texto em linhas que caibam na largura (medida pelo canvas). */
export function quebrar(c: CanvasRenderingContext2D, t: string, larg: number): string[] {
  const r: string[] = []; let atual = ''
  for (const p of t.split(/\s+/).filter(Boolean)) {
    const tent = atual ? `${atual} ${p}` : p
    if (c.measureText(tent).width <= larg) { atual = tent; continue }
    if (atual) r.push(atual)
    atual = ''
    // Uma URL ou um código de catálogo pode ser maior do que a coluna inteira.
    for (const letra of p) {
      if (atual && c.measureText(atual + letra).width > larg) { r.push(atual); atual = '' }
      atual += letra
    }
  }
  if (atual) r.push(atual)
  return r
}

/** Duas colunas em ordem de leitura. Somente um bloco maior que a coluna inteira é dividido. */
export function paginarMedidas(blocos: string[][], primeira: number, demais: number) {
  type Pagina = [string[][], string[][]]
  const paginas: Pagina[] = [[[], []]]
  let coluna = 0, livre = primeira
  const avancar = () => {
    if (++coluna === 2) { paginas.push([[], []]); coluna = 0 }
    livre = paginas.length === 1 ? primeira : demais
  }
  if (demais < 1) throw new Error('O crédito da imagem excede a página do relatório.')
  for (const bloco of blocos) {
    let i = 0
    while (i < bloco.length) {
      if (bloco.length - i > livre && (livre < demais || livre < 1)) { avancar(); continue }
      const linhas = bloco.slice(i, i + Math.floor(livre))
      paginas[paginas.length - 1][coluna].push(linhas)
      livre -= linhas.length + 0.5
      i += linhas.length
    }
  }
  return paginas
}

/** PDF A4 com um JPEG por página (DCTDecode, sem dependência). */
export function pdfComJpeg(dataUrl: string | string[], w: number, h: number): Uint8Array<ArrayBuffer> {
  const imagens = typeof dataUrl === 'string' ? [dataUrl] : dataUrl
  const enc = new TextEncoder(), partes: Uint8Array[] = [], ofs: number[] = []
  let n = 0
  const por = (x: string | Uint8Array) => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); n += b.length }
  const conteudo = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q'
  por('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  const obj = (i: number, corpo: string) => { ofs[i] = n; por(`${i} 0 obj\n${corpo}\nendobj\n`) }
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  const filhos = imagens.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')
  obj(2, `<< /Type /Pages /Kids [${filhos}] /Count ${imagens.length} >>`)
  imagens.forEach((url, i) => {
    const pag = 3 + 3 * i, img = pag + 1, fluxo = pag + 2
    const bin = atob(url.split(',')[1]), jpg = new Uint8Array(bin.length)
    for (let j = 0; j < bin.length; j++) jpg[j] = bin.charCodeAt(j)
    obj(pag, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${fluxo} 0 R >>`)
    ofs[img] = n; por(`${img} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); por(jpg); por('\nendstream\nendobj\n')
    obj(fluxo, `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`)
  })
  const xref = n
  por(`xref\n0 ${ofs.length}\n0000000000 65535 f \n${ofs.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${ofs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(new ArrayBuffer(n)); let p = 0
  for (const b of partes) { out.set(b, p); p += b.length }
  return out
}

/**
 * Molde em escala para imprimir: A4 a 200 dpi, a região do plano no tamanho real (1 mm do osso = 1 mm no papel,
 * pela escala da tela) vezes a ampliação escolhida (100–120%, como as transparências do fabricante), e uma régua de
 * 100 mm SEMPRE a 100% para a pessoa conferir no papel com uma régua de verdade. Só a impressão muda: nenhuma medida.
 */
export const AMPLIACOES = [100, 105, 110, 115, 120] as const
export function baixarPdfEmEscala({ fonte, w, h, mmPx, regiao, amp, escalaMedida, titulo, credito, nome }: {
  fonte: CanvasImageSource; w: number; h: number; mmPx: number; regiao: { x: number; y: number; w: number; h: number }
  amp: number; escalaMedida: boolean; titulo: string; credito?: string; nome: string
}) {
  const DPMM = 200 / 25.4, W = Math.round(210 * DPMM), H = Math.round(297 * DPMM), M = 12 * DPMM
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const c = cv.getContext('2d')!
  const fx = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H)
  // cabeçalho curto
  c.fillStyle = '#14655e'; c.font = `700 ${3.2 * DPMM}px ${fx}`; c.fillText('ORTOQUESTÕES · PLANEJADOR · MOLDE EM ESCALA', M, M + 3 * DPMM)
  c.fillStyle = '#12181a'; c.font = `800 ${5 * DPMM}px ${fx}`
  c.fillText(titulo.replace(/^OrtoQuestões Planejador · /, '').replace(/ · uso educacional$/, '').slice(0, 70), M, M + 10 * DPMM)
  c.fillStyle = '#5b686c'; c.font = `600 ${3.1 * DPMM}px ${fx}`
  c.fillText(`${amp === 100 ? 'Tamanho real (1:1)' : `Ampliação ${amp}%, como a transparência do fabricante`} · ${(mmPx).toFixed(3).replace('.', ',')} mm/px`, M, M + 16 * DPMM)
  if (!escalaMedida) { c.fillStyle = '#9a6b12'; c.font = `700 ${3.1 * DPMM}px ${fx}`; c.fillText('Escala não medida. O tamanho impresso é apenas ilustrativo.', M, M + 21 * DPMM) }
  // área da imagem: de 34 mm a 252 mm, largura toda menos as margens; a região sai do centro dela se não couber
  const ax = M, ay = 34 * DPMM, aw = W - 2 * M, ah = 250 * DPMM - ay
  const pxPorImg = mmPx * (amp / 100) * DPMM // px do papel por px da radiografia
  const rw = Math.min(regiao.w, aw / pxPorImg), rh = Math.min(regiao.h, ah / pxPorImg)
  const rx = Math.max(0, Math.min(w - rw, regiao.x + regiao.w / 2 - rw / 2)), ry = Math.max(0, Math.min(h - rh, regiao.y + regiao.h / 2 - rh / 2))
  const dw = rw * pxPorImg, dh = rh * pxPorImg
  c.fillStyle = '#18191b'; c.fillRect(ax + (aw - dw) / 2, ay, dw, dh)
  c.drawImage(fonte, rx, ry, rw, rh, ax + (aw - dw) / 2, ay, dw, dh)
  // régua de conferência: 100 mm a 100%, sempre (ela confere a impressora, não o osso)
  const ry0 = 266 * DPMM, rx0 = (W - 100 * DPMM) / 2
  c.strokeStyle = '#12181a'; c.fillStyle = '#12181a'; c.lineWidth = 0.25 * DPMM
  c.beginPath(); c.moveTo(rx0, ry0); c.lineTo(rx0 + 100 * DPMM, ry0); c.stroke()
  c.font = `600 ${2.6 * DPMM}px ${fx}`; c.textAlign = 'center'
  for (let i = 0; i <= 100; i++) {
    const x = rx0 + i * DPMM, t = i % 10 === 0 ? 5 : i % 5 === 0 ? 3.5 : 2
    c.beginPath(); c.moveTo(x, ry0); c.lineTo(x, ry0 - t * DPMM); c.stroke()
    if (i % 10 === 0) c.fillText(String(i / 10), x, ry0 - 6.5 * DPMM)
  }
  c.fillText('cm', rx0 + 100 * DPMM + 5 * DPMM, ry0 - 6.5 * DPMM)
  c.font = `700 ${3.1 * DPMM}px ${fx}`; c.fillText('Régua de conferência: 100 mm', W / 2, ry0 + 5.5 * DPMM)
  c.font = `500 ${2.8 * DPMM}px ${fx}`; c.fillStyle = '#5b686c'
  c.fillText('Meça esta régua com uma régua de verdade. Se não der 100 mm, imprima em "tamanho real" (100%, sem ajustar à página).', W / 2, ry0 + 10.5 * DPMM)
  c.fillText('O tamanho no papel depende da impressora. Uso educacional; implantes genéricos; não substitui o julgamento clínico.', W / 2, ry0 + 14.5 * DPMM)
  if (credito) { c.font = `500 ${2.4 * DPMM}px ${fx}`; quebrar(c, credito, W - 2 * M).slice(0, 2).forEach((l, i) => c.fillText(l, W / 2, ry0 + (19 + i * 3.4) * DPMM)) }
  c.textAlign = 'left'
  const jpeg = cv.toDataURL('image/jpeg', 0.92)
  const a = document.createElement('a'); a.download = `${nome}-escala-${amp}.pdf`
  a.href = URL.createObjectURL(new Blob([pdfComJpeg(jpeg, W, H)], { type: 'application/pdf' })); a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
