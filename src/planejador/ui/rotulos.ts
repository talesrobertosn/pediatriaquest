/**
 * Legendas legíveis da imagem. Toda legenda é um <text class="rot"> com o ponto a que se refere
 * (data-ax, data-ay) e o deslocamento preferido em px de tela (data-dx, data-dy). posicionarRotulos dá a
 * cada uma 12 px de tela, qualquer que seja o zoom ou a vista, e procura perto do ponto uma posição que
 * não cubra outra legenda nem um marco. Vistas pequenas demais para ler (miniatura < 150 px) escondem as
 * legendas; a lista "Legendas da imagem" no painel traz as mesmas. Só muda o desenho: nenhum marco,
 * medida ou cálculo depende disso.
 */
export const ROTULO_PX = 12
export const VISTA_MIN_ROTULOS_PX = 150
/** Distância mínima, em px de tela, entre a caixa do texto e a borda da vista (inclui o contorno). */
export const ROTULO_FOLGA_PX = 4
export type Caixa = { x: number; y: number; w: number; h: number }
export const cruza = (a: Caixa, b: Caixa) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/**
 * Posiciona as legendas de um SVG. `u` é quantas unidades do SVG valem 1 px de tela (da escala atual
 * quando omitido; a exportação passa o da imagem final). Devolve as caixas usadas (para testes).
 */
export function posicionarRotulos(svg: SVGSVGElement, uForcado?: number): Caixa[] {
  const m = svg.getScreenCTM(); const esc = m ? Math.hypot(m.a, m.b) : 0
  const u = uForcado ?? (esc > 0 ? 1 / esc : 1)
  if (uForcado === undefined) {
    const larg = svg.getBoundingClientRect().width
    if (larg > 0 && larg < VISTA_MIN_ROTULOS_PX) svg.setAttribute('data-sem-rotulos', '')
    else svg.removeAttribute('data-sem-rotulos')
  } else svg.removeAttribute('data-sem-rotulos')
  // área visível: na tela, o próprio retângulo do SVG levado às unidades da cena (com o enquadramento
  // "meet" ele pode ser maior que o viewBox); na exportação, o viewBox
  const vb = svg.viewBox?.baseVal
  let area: Caixa | null = vb && vb.width ? { x: vb.x, y: vb.y, w: vb.width, h: vb.height } : null
  const r = svg.getBoundingClientRect()
  if (uForcado === undefined && m && esc > 0 && r.width > 0) {
    const inv = m.inverse(), a0 = new DOMPoint(r.left, r.top).matrixTransform(inv), a1 = new DOMPoint(r.right, r.bottom).matrixTransform(inv)
    area = { x: Math.min(a0.x, a1.x), y: Math.min(a0.y, a1.y), w: Math.abs(a1.x - a0.x), h: Math.abs(a1.y - a0.y) }
  }
  const margem = 2 * u
  // a legenda tem contorno escuro de 3 px (1,5 px para fora) e precisa de um respiro da borda: a área útil
  // encolhe 4 px de tela de cada lado, senão o contorno e a última letra ficam cortados na borda da vista
  if (area) { const f = ROTULO_FOLGA_PX * u; area = { x: area.x + f, y: area.y + f, w: Math.max(0, area.w - 2 * f), h: Math.max(0, area.h - 2 * f) } }
  const marcos: Caixa[] = []
  svg.querySelectorAll<SVGCircleElement>('g.alca circle:nth-of-type(2)').forEach((c) => {
    try { const b = c.getBBox(); if (b.width > 0) marcos.push({ x: b.x - margem, y: b.y - margem, w: b.width + 2 * margem, h: b.height + 2 * margem }) } catch { /* fora do DOM */ }
  })
  const postas: Caixa[] = []
  let ocultas = 0
  svg.querySelectorAll<SVGTextElement>('text.rot[data-ax]').forEach((t) => {
    t.removeAttribute('data-sem-lugar')
    t.style.fontSize = `${ROTULO_PX * u}px`
    t.style.strokeWidth = `${3 * u}px`
    t.removeAttribute('transform')
    let b: DOMRect
    try { b = t.getBBox() } catch { return }
    if (!b.width) return
    const ax = Number(t.dataset.ax), dx = Number(t.dataset.dx ?? 8) * u, dy = Number(t.dataset.dy ?? -7) * u
    const base: Caixa = { x: b.x + dx, y: b.y + dy, w: b.width, h: b.height }
    const melhor = escolherPosicao(base, ax, postas, marcos, area)
    t.setAttribute('transform', `translate(${dx + melhor.sx} ${dy + melhor.sy})`)
    const guia = t.previousElementSibling?.classList.contains('rot-guia') ? t.previousElementSibling as SVGLineElement : null
    if (melhor.nota > 0) { t.setAttribute('data-sem-lugar', ''); guia?.setAttribute('data-oculta', ''); ocultas++; return }
    postas.push(melhor.caixa)
    if (guia) {
      // linha do ponto até a borda mais perto da legenda, quando ela saiu da posição preferida
      const ay = Number(t.dataset.ay), c = melhor.caixa
      const px = Math.max(c.x, Math.min(ax, c.x + c.w)), py = Math.max(c.y, Math.min(ay, c.y + c.h))
      const d = Math.hypot(px - ax, py - ay)
      if ((melhor.sx !== 0 || melhor.sy !== 0) && d > 10 * u) {
        const r = 6 * u, ux = (px - ax) / d, uy = (py - ay) / d
        guia.setAttribute('x1', String(ax + ux * r)); guia.setAttribute('y1', String(ay + uy * r))
        guia.setAttribute('x2', String(px)); guia.setAttribute('y2', String(py))
        guia.style.strokeWidth = `${1.5 * u}px`
        guia.removeAttribute('data-oculta')
      } else guia.setAttribute('data-oculta', '')
    }
  })
  if (ocultas && !svg.hasAttribute('data-sem-rotulos')) svg.setAttribute('data-ocultas', String(ocultas)); else svg.removeAttribute('data-ocultas')
  return postas
}

/** Expande abreviações de lado nas legendas para a lista acessível. */
export function legendaPorExtenso(t: string) {
  return t.replace(/^M (?=[\d(d])/, 'medial: ').replace(/^L (?=[\d(d])/, 'lateral: ')
}


/**
 * Escolhe onde pôr uma legenda: a posição preferida, acima, abaixo e do outro lado do ponto, nesta ordem;
 * vence a primeira sem cruzar outra legenda, um marco nem a borda da vista. `nota` > 0 quer dizer que não
 * coube: quem chama esconde a legenda (ela continua na lista do painel).
 */
export function escolherPosicao(base: Caixa, ax: number, postas: Caixa[], marcos: Caixa[], area: Caixa | null) {
  const espelho = 2 * ax - (base.x + base.w) - base.x // a mesma distância, do outro lado do ponto
  const h = base.h
  // só posições coladas ao ponto: uma legenda longe do seu ponto engana mais do que ajuda
  const tentativas: [number, number][] = [[0, 0], [0, -h], [0, h], [espelho, 0], [espelho, -h], [espelho, h]]
  // ponto perto da borda e sem lugar dos dois lados: a legenda desliza para dentro da vista (o ponto não
  // muda; a linha-guia liga os dois), em vez de sair cortada
  if (area) {
    const dentroX = Math.min(Math.max(base.x, area.x), area.x + area.w - base.w) - base.x
    const dentroY = Math.min(Math.max(base.y, area.y), area.y + area.h - base.h) - base.y
    if (dentroX !== 0 || dentroY !== 0) tentativas.push([dentroX, dentroY], [dentroX, dentroY - h], [dentroX, dentroY + h])
  }
  let melhor = { sx: 0, sy: 0, nota: Infinity, caixa: base }
  for (const [sx, sy] of tentativas) {
    const c = { x: base.x + sx, y: base.y + sy, w: base.w, h: base.h }
    let nota = postas.filter((o) => cruza(c, o)).length * 2 + marcos.filter((o) => cruza(c, o)).length * 2
    if (area && (c.x < area.x || c.y < area.y || c.x + c.w > area.x + area.w || c.y + c.h > area.y + area.h)) nota += 2
    if (nota < melhor.nota) melhor = { sx, sy, nota, caixa: c }
    if (nota === 0) break
  }
  return melhor
}

/**
 * Cópia do SVG, invisível e ao lado do original (as mesmas regras de CSS valem para ela), com as
 * legendas posicionadas para a imagem exportada. O desenho da tela não é tocado: mexer nele logo antes
 * de gerar o PNG deixava a codificação cerca de 1 s mais lenta. Chame remover() depois de copiar.
 */
export function copiaComLegendas(svg: SVGSVGElement, u: number): { svg: SVGSVGElement; remover: () => void } {
  const pai = svg.parentElement
  if (!pai) return { svg, remover: () => {} }
  const r = svg.getBoundingClientRect()
  const c = svg.cloneNode(true) as SVGSVGElement
  c.setAttribute('aria-hidden', 'true'); c.removeAttribute('tabindex'); c.removeAttribute('role')
  c.style.cssText = `position:absolute;left:0;top:0;width:${r.width}px;height:${r.height}px;opacity:0;pointer-events:none;z-index:-1`
  pai.appendChild(c)
  posicionarRotulos(c, u)
  return { svg: c, remover: () => c.remove() }
}
