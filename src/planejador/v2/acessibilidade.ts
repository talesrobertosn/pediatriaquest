const UNIDADES: Record<string, string> = { '°': 'graus', mm: 'milímetros', cm: 'centímetros', '%': 'por cento', px: 'pixels', 'mm/px': 'milímetros por pixel' }

/** Os itens de uma série são separados na fala. O sinal e a unidade continuam presentes em cada valor. */
export function valorFalado(valor: string, unidade?: string) {
  const un = unidade ? UNIDADES[unidade] ?? unidade : ''
  return valor.split(' · ').map(v => {
    if (v === '—') return 'sem medida'
    const numero = v.replace(/^[−-](?=\d)/, 'menos ').replace(/^\+(?=\d)/, 'mais ').replace(/^≈\s*/, 'aproximadamente ').replace(/°/g, ' graus').replace(/%/g, ' por cento')
    return [numero, un].filter(Boolean).join(' ')
  }).join(' e ')
}

export function nomePonto(nome: string, ordem: number, total: number, numero?: number) {
  const rotulo = numero && numero !== ordem ? `marcador ${numero}, ${nome}` : nome
  return `Ponto ${ordem} de ${total}, ${rotulo}`
}

/** Um visor pode incluir cópias só de leitura (lupa e cortina). Só a imagem principal recebe o Tab. */
export function prepararMarcos(visor: HTMLElement) {
  const pontos = [...visor.querySelectorAll<SVGGElement>('svg[data-principal] g[data-ponto]')]
  for (const p of visor.querySelectorAll<SVGGElement>('svg:not([data-principal]) g[data-ponto]')) p.removeAttribute('tabindex')
  pontos.forEach((p, i) => {
    const nome = nomePonto(p.dataset.ponto!, i + 1, pontos.length, Number(p.dataset.numero))
    if (p.getAttribute('aria-label') !== nome) p.setAttribute('aria-label', nome)
  })
}

export const modalAberto = () => !!document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]')
