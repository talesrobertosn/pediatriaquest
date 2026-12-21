const EVENTO = 'oq-video-atividade'
let reproducao: { slug: string; capitulo: number } | null = null

/** Só a reprodução no player do site altera o sinal de navegação do aparelho. */
export function sinalizarReproducao(slug: string, capitulo: number | null) {
  if (capitulo !== null && reproducao?.slug === slug && reproducao.capitulo === capitulo) return
  if (capitulo === null && reproducao?.slug !== slug) return
  reproducao = capitulo === null ? null : { slug, capitulo }
  window.dispatchEvent(new Event(EVENTO))
}

export function paginaComReproducao(rota: string): string {
  if (!reproducao || rota !== `/videos/${reproducao.slug}`) return rota
  return `${rota} · assistindo capítulo ${reproducao.capitulo}`
}

export function aoMudarReproducao(ouvinte: () => void): () => void {
  window.addEventListener(EVENTO, ouvinte)
  return () => window.removeEventListener(EVENTO, ouvinte)
}
