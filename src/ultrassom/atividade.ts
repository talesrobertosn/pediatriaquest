const EVENTO = 'oq-ultrassom-atividade'
export const MARCA_ULTRASSOM = 'simulador aberto'
let cena: { regiao: string } | null = null

/** O sinal começa no primeiro quadro desenhado e termina com a cena. */
export function sinalizarUltrassom(regiao: string) {
  const aberta = { regiao }
  cena = aberta
  window.dispatchEvent(new Event(EVENTO))
  return () => {
    if (cena !== aberta) return
    cena = null
    window.dispatchEvent(new Event(EVENTO))
  }
}

export function paginaComUltrassom(rota: string): string {
  if (!cena) return rota
  const regiao = `/ultrassom/${cena.regiao}`
  return rota === regiao || rota.startsWith(regiao + '/') ? `${regiao} · ${MARCA_ULTRASSOM}` : rota
}

export function aoMudarUltrassom(ouvinte: () => void) {
  window.addEventListener(EVENTO, ouvinte)
  return () => window.removeEventListener(EVENTO, ouvinte)
}
