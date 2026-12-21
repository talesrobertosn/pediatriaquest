/**
 * Tabela larga do Estúdio: a primeira coluna (identificação da linha) fica fixa ao rolar para o lado,
 * e uma dica visível diz quantas colunas há e quais estão à vista, com a direção para as demais.
 * Coluna cortada pela rolagem fica sem texto (só o fundo) até entrar inteira.
 * Toque: deslizar a tabela. Teclado: Tab até a tabela e ← → (rolagem nativa do contêiner focável).
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

export default function TabelaRolavel({ rotulo, colunas, children }: { rotulo: string; colunas: number; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null)
  const id = useId()
  const [vista, setVista] = useState<{ larga: boolean; de: number; ate: number; esq: boolean; dir: boolean }>({ larga: false, de: 1, ate: colunas, esq: false, dir: false })
  useEffect(() => {
    const el = caixa.current!
    const medir = () => {
      const larga = el.scrollWidth > el.clientWidth + 2
      const cab = el.querySelector('tbody tr')
      const cel = cab ? [...cab.children] as HTMLElement[] : []
      const fixa = cel[0]?.offsetWidth ?? 0
      const ini = el.scrollLeft + fixa, fim = el.scrollLeft + el.clientWidth
      // nenhuma coluna fica mais larga que a faixa ao lado da coluna fixa: texto longo (a origem) quebra em linhas e cabe inteiro
      const util = `${Math.max(48, Math.floor(el.clientWidth - fixa - 2))}px`
      if (el.style.getPropertyValue('--larg-util') !== util) el.style.setProperty('--larg-util', util)
      // coluna inteira à vista; uma coluna cortada (atrás da coluna fixa ou na borda) não mostra o texto,
      // para que um pedaço de valor (o "6" de "28/32/36") não pareça uma medida completa
      const inteira = cel.map((c, k) => k === 0 || (c.offsetLeft >= ini - 1 && c.offsetLeft + c.offsetWidth <= fim + 1))
      for (const tr of el.querySelectorAll('tr')) [...tr.children].forEach((c, k) => c.classList.toggle('col-parcial', larga && k < inteira.length && !inteira[k]))
      const vis = inteira.map((v, k) => (v ? k + 1 : 0)).filter(Boolean)
      const outras = vis.filter((k) => k > 1)
      setVista({ larga, de: outras[0] ?? 2, ate: outras[outras.length - 1] ?? 1, esq: el.scrollLeft > 2, dir: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
    }
    medir()
    const ro = new ResizeObserver(medir); ro.observe(el)
    el.addEventListener('scroll', medir, { passive: true })
    return () => { ro.disconnect(); el.removeEventListener('scroll', medir) }
  }, [colunas])
  const dica = vista.larga
    ? `Coluna 1 fixa; vendo ${vista.de === vista.ate ? `a coluna ${vista.de}` : `as colunas ${vista.de} a ${vista.ate}`} de ${colunas}. ${vista.dir && vista.esq ? 'Mais dos dois lados' : vista.dir ? 'Mais à direita' : 'Mais à esquerda'}: deslize ou use ← →.`
    : ''
  return (
    <div className="tabela-rolavel" data-esq={vista.esq ? '1' : undefined} data-dir={vista.dir ? '1' : undefined}>
      {vista.larga && <p className="dica-colunas" id={id}>{dica}</p>}
      <div ref={caixa} className="rolagem" tabIndex={0} role="region"
        // chegando pelo teclado com o topo da tabela sob o cabeçalho fixo, traz os títulos das colunas e a borda do foco à vista (scroll-margin no CSS); o toque não mexe na rolagem
        onFocus={(e) => { const el = e.currentTarget; if (el.matches(':focus-visible') && el.getBoundingClientRect().top < 76) el.scrollIntoView({ block: 'start' }) }} aria-label={`${rotulo}: ${colunas} colunas`} aria-describedby={vista.larga ? id : undefined}>
        {children}
      </div>
    </div>
  )
}
