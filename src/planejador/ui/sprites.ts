import manifesto from './implantes-manifesto.json'

/**
 * Imagens dos implantes renderizadas no Blender (scripts/planejador/blender/implantes.py)
 * a partir da MESMA geometria do catálogo genérico. Cada item traz o quadro em mm do referencial
 * local da peça (haste: +x medial, +y distal; cabeça e cúpula: centradas na origem, abertura da
 * cúpula para −y). As imagens só vestem o desenho: as medidas continuam vindo do núcleo.
 * Carregam sob demanda; enquanto não chegam, o desenho vetorial ocupa o lugar.
 */
export interface ItemSprite {
  metal: string
  rx: string
  xmin: number
  ymin: number
  largura: number
  altura: number
}

const ITENS = manifesto as Record<string, ItemSprite>
const cache = new Map<string, HTMLImageElement>()
const ouvintes = new Set<() => void>()

/** Avisa quando uma imagem termina de carregar (para redesenhar). Devolve a função de remoção. */
export function aoCarregarSprite(f: () => void): () => void {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}

export function sprite(chave: string, estilo: 'metal' | 'radiografico'): { img: HTMLImageElement; item: ItemSprite } | null {
  const item = ITENS[chave]
  if (!item || typeof Image === 'undefined') return null
  const arquivo = estilo === 'metal' ? item.metal : item.rx
  let img = cache.get(arquivo)
  if (!img) {
    img = new Image()
    img.decoding = 'async'
    img.onload = () => ouvintes.forEach((f) => f())
    img.src = `${import.meta.env.BASE_URL}implantes/${arquivo}`
    cache.set(arquivo, img)
  }
  return img.complete && img.naturalWidth > 0 ? { img, item } : null
}

/** Endereço e quadro de uma peça, para usar em <image> de SVG (o navegador carrega sozinho). */
export function itemSprite(chave: string, estilo: 'metal' | 'radiografico' = 'metal'): { url: string; item: ItemSprite } | null {
  const item = ITENS[chave]
  if (!item) return null
  return { url: `${import.meta.env.BASE_URL}implantes/${estilo === 'metal' ? item.metal : item.rx}`, item }
}

/** Cúpula com o inserto para a cabeça pedida; se a combinação não existir, a cabeça mais próxima. */
export function chaveCupula(diametroMm: number, cabecaMm: number): string | undefined {
  const opcoes = Object.keys(ITENS)
    .filter((k) => k.startsWith(`cupula:${diametroMm}:`))
    .map((k) => ({ k, c: Number(k.split(':')[2]) }))
    .sort((a, b) => Math.abs(a.c - cabecaMm) - Math.abs(b.c - cabecaMm))
  return opcoes[0]?.k
}

export function desenharSprite(ctx: CanvasRenderingContext2D, img: HTMLImageElement, item: ItemSprite) {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, item.xmin, item.ymin, item.largura, item.altura)
}
