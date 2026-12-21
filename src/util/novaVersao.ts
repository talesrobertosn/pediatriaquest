/**
 * Site novo publicado com a aba aberta (Tales, 12/12/2026: um aluno respondeu questões numa aba aberta antes da
 * publicação do cofre e ficou sem os comentários, porque a versão velha procurava arquivos que já não existem).
 *
 * De tempos em tempos, e quando a aba volta a ficar visível, confere se o index.html publicado aponta para outro
 * script principal. Se apontar, recarrega na próxima troca de tela (nunca no meio de uma questão).
 */
const INTERVALO_MS = 10 * 60 * 1000

function scriptAtual(): string | null {
  const s = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]')
  return s ? new URL(s.getAttribute('src') ?? '', location.href).pathname : null
}

export function vigiarNovaVersao() {
  if (!import.meta.env.PROD) return
  const atual = scriptAtual()
  if (!atual) return
  let nova = false
  let ultima = 0

  const conferir = async () => {
    if (nova || Date.now() - ultima < 60_000) return
    ultima = Date.now()
    try {
      const r = await fetch(new URL(`./index.html?v=${Date.now()}`, location.href), { cache: 'no-store' })
      if (!r.ok) return
      const achado = (await r.text()).match(/<script[^>]+type="module"[^>]+src="([^"]*assets\/index-[^"]+\.js)"/)
      if (achado && new URL(achado[1], location.href).pathname !== atual) nova = true
    } catch { /* sem rede: confere na próxima */ }
  }

  window.addEventListener('hashchange', () => { if (nova) location.reload() })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void conferir() })
  window.setInterval(() => void conferir(), INTERVALO_MS)
}
