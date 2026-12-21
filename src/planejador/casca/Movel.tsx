import { useEffect, useState } from 'react'

/**
 * Peças só do celular e do tablet em pé (o CSS esconde tudo isso no computador):
 *  - o botão que abre e fecha a folha inferior com o painel do módulo (a imagem fica com a tela toda);
 *  - o aviso discreto de "use um computador" (abaixo de 768 px, uma vez por sessão);
 *  - a dica de rolagem das abas (sombra nas pontas que têm mais abas escondidas) e a aba ativa visível.
 */

interface Folha { id: string; rotulo: string }

/** Quadril tem dois painéis (ferramentas e medidas); os demais módulos têm um só. */
const EVENTO_SELO = 'oq-sp-selo-folha'
/**
 * Selo curto num botão da folha inferior (ex.: "+9" em Medidas quando 9 medidas não cabem no visor):
 * fica no botão, fora do desenho. `texto` nulo tira o selo.
 */
export function avisarSeloFolha(id: string, texto: string | null, descricao?: string) {
  window.dispatchEvent(new CustomEvent(EVENTO_SELO, { detail: { id, texto, descricao } }))
}

export function FolhaPainel({ chave, folhas }: { chave: string; folhas: Folha[] }) {
  const [aberta, setAberta] = useState<string | null>(null)
  const [selos, setSelos] = useState<Record<string, { texto: string; descricao?: string }>>({})
  useEffect(() => {
    const ouvir = (e: Event) => {
      const { id, texto, descricao } = (e as CustomEvent<{ id: string; texto: string | null; descricao?: string }>).detail
      setSelos((s) => { const n = { ...s }; if (texto) n[id] = { texto, descricao }; else delete n[id]; return n })
    }
    window.addEventListener(EVENTO_SELO, ouvir); return () => window.removeEventListener(EVENTO_SELO, ouvir)
  }, [])
  // "liberar a área": o botão some e fica só um puxador pequeno no canto (lembrado na sessão)
  const [recolhido, setRecolhido] = useState(() => { try { return sessionStorage.getItem('oq-sp-folha-recolhida') === '1' } catch { return false } })
  const recolher = (v: boolean) => { setRecolhido(v); try { sessionStorage.setItem('oq-sp-folha-recolhida', v ? '1' : '0') } catch { /* sem sessão */ } }
  useEffect(() => { setAberta(null) }, [chave])
  useEffect(() => {
    const h = document.documentElement
    if (recolhido) h.dataset.folhaRecolhida = '1'; else delete h.dataset.folhaRecolhida
    return () => { delete h.dataset.folhaRecolhida }
  }, [recolhido])
  useEffect(() => {
    const h = document.documentElement
    if (aberta) h.dataset.folha = aberta; else delete h.dataset.folha
    return () => { delete h.dataset.folha }
  }, [aberta])
  return (
    <div className={`sp-folha ${recolhido && !aberta ? 'recolhida' : ''}`} role="group" aria-label="Painel do módulo">
      {recolhido && !aberta ? (
        <button type="button" className="puxador" aria-label="Mostrar os botões do painel" title="Mostrar os botões do painel" onClick={() => recolher(false)}>▴</button>
      ) : !aberta && (
        <button type="button" className="liberar" aria-label="Liberar a área de trabalho (esconde estes botões)" title="Liberar a área de trabalho" onClick={() => recolher(true)}>×</button>
      )}
      {!(recolhido && !aberta) && folhas.map((f) => (
        <button key={f.id} type="button" aria-expanded={aberta === f.id} onClick={() => setAberta(aberta === f.id ? null : f.id)}>
          {aberta === f.id ? 'Fechar painel ▾' : `${f.rotulo} ▴`}
          {aberta !== f.id && selos[f.id] && <><span className="selo-folha" aria-hidden="true">{selos[f.id].texto}</span>{selos[f.id].descricao && <span className="so-leitor">{` (${selos[f.id].descricao})`}</span>}</>}
        </button>
      ))}
    </div>
  )
}

const CHAVE_AVISO = 'oq-sp-aviso-celular'
export function AvisoCelular() {
  const [ver, setVer] = useState(false)
  useEffect(() => {
    try {
      if (!window.matchMedia('(max-width: 767px)').matches || sessionStorage.getItem(CHAVE_AVISO)) return
      sessionStorage.setItem(CHAVE_AVISO, '1')
    } catch { return }
    setVer(true)
  }, [])
  if (!ver) return null
  return (
    <div className="sp-aviso-celular" role="status">
      <span>Para planejar com mais precisão e conforto, use um computador ou tablet.</span>
      <button type="button" aria-label="Fechar o aviso" onClick={() => setVer(false)}>×</button>
    </div>
  )
}

/** Marca nas abas se há mais conteúdo à esquerda/direita e traz a aba ativa para o meio. */
export function useDicaAbas(chave: string) {
  useEffect(() => {
    const marcar = (n: Element) => {
      const e = n as HTMLElement
      e.dataset.esq = e.scrollLeft > 4 ? '1' : '0'
      e.dataset.dir = e.scrollLeft + e.clientWidth < e.scrollWidth - 4 ? '1' : '0'
    }
    const todas = () => document.querySelectorAll('.abas').forEach(marcar)
    const centrar = () => document.querySelectorAll<HTMLElement>('.abas').forEach((n) => {
      const a = n.querySelector<HTMLElement>('.ativa, [aria-current="page"]')
      if (a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2
      marcar(n)
    })
    const aoRolar = (ev: Event) => { if ((ev.target as Element)?.classList?.contains('abas')) marcar(ev.target as Element) }
    document.addEventListener('scroll', aoRolar, true)
    window.addEventListener('resize', todas)
    const t = [60, 400, 1500].map((ms) => window.setTimeout(centrar, ms))
    return () => { document.removeEventListener('scroll', aoRolar, true); window.removeEventListener('resize', todas); t.forEach(clearTimeout) }
  }, [chave])
}
