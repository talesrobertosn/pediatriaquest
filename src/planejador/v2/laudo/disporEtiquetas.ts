import { SEM_REFERENCIA } from './referencias'

interface Caixa { x: number; y: number; w: number; h: number }

/** Tenta a posição indicada e depois as bordas das caixas já colocadas, começando pela mais próxima. */
export function arranjarEtiquetas(caixas: Caixa[], area: Caixa, folga: number) {
  const limitar = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
  for (let escala = 1; escala > 0.001; escala *= 0.9) {
    const usadas: Caixa[] = []
    for (const c of caixas) {
      const w = c.w * escala, h = c.h * escala, f = folga * escala
      const xMax = area.x + area.w - w - f, yMax = area.y + area.h - h - f
      if (xMax < area.x + f || yMax < area.y + f) break
      const x0 = limitar(c.x, area.x + f, xMax), y0 = limitar(c.y, area.y + f, yMax)
      const xs = [x0], ys = [y0]
      for (const a of usadas) {
        xs.push(a.x - w - f, a.x + a.w + f)
        ys.push(a.y - h - f, a.y + a.h + f)
      }
      let melhor: Caixa | null = null, distancia = Infinity
      for (const y of ys) for (const x of xs) {
        const d = (x - x0) ** 2 + (y - y0) ** 2
        if (d >= distancia || x < area.x + f || y < area.y + f || x > xMax || y > yMax) continue
        if (usadas.some(a => x < a.x + a.w + f / 2 && a.x < x + w + f / 2 && y < a.y + a.h + f / 2 && a.y < y + h + f / 2)) continue
        melhor = { x, y, w, h }
        distancia = d
      }
      if (!melhor) break
      usadas.push(melhor)
    }
    if (usadas.length === caixas.length) return usadas.map((a, i) => ({ ...a, escala, dx: a.x - escala * caixas[i].x, dy: a.y - escala * caixas[i].y }))
  }
  return []
}

/** O SVG principal e a cópia de exportação usam as métricas reais da mesma fonte no navegador. */
export function disporEtiquetas(svg: SVGSVGElement, area: Caixa, k: number) {
  const textos = Array.from(svg.querySelectorAll<SVGTextElement>('text[data-etiqueta]'))
  const legenda = svg.querySelector<SVGTextElement>('text[data-legenda]')
  if (legenda) {
    const pendente = textos.some(t => t.hasAttribute('data-pendente'))
    legenda.setAttribute('visibility', pendente ? 'visible' : 'hidden')
    if (pendente) {
      legenda.setAttribute('x', String(area.x + 6 * k))
      legenda.setAttribute('y', String(area.y + area.h - 8 * k))
      // Na panorâmica estreita, a legenda cabe no visor mesmo quando é mais larga
      // que o osso. Reserve uma linha própria para não encolher todas as medidas.
      const visor = svg.viewBox?.baseVal
      const largura = legenda.getBBox?.().width ?? 0
      if (visor && largura + 10 * k > area.w && visor.width > largura + 90 * k && area.h > 45 * k) {
        legenda.removeAttribute('transform')
        legenda.setAttribute('x', String(visor.x + (visor.width - largura) / 2))
        area = { ...area, h: area.h - 24 * k }
      } else textos.unshift(legenda)
    }
  }
  if (!textos.length || area.w <= 0 || area.h <= 0 || !textos[0].getBBox) return
  const caixas = textos.map(t => {
    const { x, y, width: w, height: h } = t.getBBox()
    return { x, y, w, h }
  })
  const pos = arranjarEtiquetas(caixas, area, 5 * k)
  pos.forEach(({ dx, dy, escala }, i) => textos[i].setAttribute('transform', `translate(${dx} ${dy}) scale(${escala})`))
}

/** Mede apenas cópias das etiquetas. Nunca insere o SVG da radiografia na página. */
export function disporNaExportacao(xml: string, largura: number, altura: number, k: number) {
  if (!xml.includes('data-etiqueta')) return xml
  const doc = new DOMParser().parseFromString(xml, 'image/svg+xml')
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const nos = Array.from(doc.querySelectorAll('text[data-etiqueta], text[data-legenda]'))
  svg.style.cssText = 'position:absolute;left:-100000px;pointer-events:none'
  for (const t of nos) svg.appendChild(document.importNode(t, true))
  document.body.appendChild(svg)
  try {
    disporEtiquetas(svg, { x: 0, y: 0, w: largura, h: altura }, k)
    nos.forEach((no, i) => {
      for (const chave of ['x', 'y', 'visibility', 'transform']) {
        const valor = svg.children[i].getAttribute(chave)
        if (valor !== null) no.setAttribute(chave, valor)
      }
    })
    return new XMLSerializer().serializeToString(doc)
  } finally { svg.remove() }
}

export const legendaPendente = '[1] ' + SEM_REFERENCIA
