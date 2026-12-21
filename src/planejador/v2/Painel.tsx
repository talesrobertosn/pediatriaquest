import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from './icones'

/**
 * Painel de controles do passo (à direita no computador): largura ajustável, recolher e expandir, cabeça com o
 * progresso e avisos organizados. É o mesmo em todos os módulos, porque mora na Tela.
 *
 * Pedido do Tales (15/12/2026): "deixar o menu lateral mais responsivo [...] pode aumentar e diminuir o tamanho
 * dele responsivamente em comparação com o raio x. organizar como o texto aparece".
 */

const CHAVE_LARGURA = 'oq-planejador-painel-largura'
const CHAVE_RECOLHIDO = 'oq-planejador-painel-recolhido'
export const PAINEL_MIN = 300
const PAINEL_MAX = 0.45
/** abaixo disto o painel é a gaveta inferior (mesmo corte do v2.css) */
export const CORTE_CELULAR = 860
export const PAINEL_RECOLHIDO = 52

/** Largura de partida por tamanho de tela: no notebook (1280–1440) bem mais folgado que os 352 px antigos. */
export function larguraPadrao(janela: number) {
  return Math.round(Math.min(580, Math.max(340, janela * 0.36)))
}
export function limitarLargura(v: number, janela: number) {
  const max = Math.max(PAINEL_MIN, Math.round(janela * PAINEL_MAX))
  return Math.round(Math.min(max, Math.max(PAINEL_MIN, v)))
}
/** faixa de largura (para o arranjo dos cartões): estreito até 380, médio até 500, largo acima */
export const faixaDe = (w: number) => (w < 380 ? 'estreito' : w < 500 ? 'medio' : 'largo')

function ler(chave: string) { try { return localStorage.getItem(chave) } catch { return null } }
function gravar(chave: string, v: string | null) { try { if (v === null) localStorage.removeItem(chave); else localStorage.setItem(chave, v) } catch { /* bloqueado */ } }

/** Largura do painel (salva no aparelho) e o estado recolhido. */
export function usePainel() {
  const [janela, setJanela] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  const [salva, setSalva] = useState<number | null>(() => { const v = Number(ler(CHAVE_LARGURA)); return v > 0 ? v : null })
  const [recolhido, setRecolhido] = useState(() => ler(CHAVE_RECOLHIDO) === '1')
  useEffect(() => { const r = () => setJanela(window.innerWidth); addEventListener('resize', r); return () => removeEventListener('resize', r) }, [])
  const largura = limitarLargura(salva ?? larguraPadrao(janela), janela)
  const fixar = useCallback((v: number | null) => { setSalva(v); gravar(CHAVE_LARGURA, v === null ? null : String(Math.round(v))) }, [])
  const alternar = useCallback(() => setRecolhido((r) => { gravar(CHAVE_RECOLHIDO, r ? null : '1'); return !r }), [])
  return { janela, largura, recolhido, celular: janela <= CORTE_CELULAR, fixar, alternar, min: PAINEL_MIN, max: limitarLargura(1e6, janela), padrao: limitarLargura(larguraPadrao(janela), janela) }
}

/**
 * Divisor entre o visor e o painel: arrastar (mouse e toque), setas do teclado (Shift: passo maior), Home e End,
 * Enter recolhe, duplo clique volta à largura padrão. Durante o arrasto só a variável CSS muda (nada re-renderiza);
 * a largura vai para o estado (e o aparelho) ao soltar. O visor se reenquadra pelo próprio ResizeObserver.
 */
export function Divisor({ tela, largura, min, max, padrao, fixar, alternar }: {
  tela: RefObject<HTMLDivElement | null>; largura: number; min: number; max: number; padrao: number
  fixar: (v: number | null) => void; alternar: () => void
}) {
  const ini = useRef<{ x: number; w: number } | null>(null)
  const atual = useRef(largura)
  const [arrastando, setArrastando] = useState(false)
  useEffect(() => { atual.current = largura }, [largura])
  const aplicar = (w: number) => {
    const v = Math.round(Math.min(max, Math.max(min, w)))
    atual.current = v
    tela.current?.style.setProperty('--painel-w', `${v}px`)
    const aside = tela.current?.querySelector<HTMLElement>('.v-painel')
    if (aside) aside.dataset.larg = faixaDe(v)
    tela.current?.querySelector('.v-divisor')?.setAttribute('aria-valuenow', String(v))
    return v
  }
  return (
    <div className={`v-divisor${arrastando ? ' arrastando' : ''}`} role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label="Largura do painel (setas ajustam, Enter recolhe, duplo clique volta ao padrão)" aria-valuemin={min} aria-valuemax={max} aria-valuenow={largura}
      title="Arraste para mudar a largura · duplo clique: padrão"
      onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); ini.current = { x: e.clientX, w: atual.current }; e.currentTarget.setPointerCapture(e.pointerId); setArrastando(true) }}
      onPointerMove={(e) => { if (ini.current) aplicar(ini.current.w - (e.clientX - ini.current.x)) }}
      onPointerUp={() => { if (ini.current) { const mudou = atual.current !== ini.current.w; ini.current = null; setArrastando(false); if (mudou) fixar(atual.current) } }}
      onPointerCancel={() => { ini.current = null; setArrastando(false); fixar(atual.current) }}
      onDoubleClick={() => { aplicar(padrao); fixar(null) }}
      onKeyDown={(e) => {
        const passo = e.shiftKey ? 64 : 16
        let v: number | null = null
        if (e.key === 'ArrowLeft') v = largura + passo
        else if (e.key === 'ArrowRight') v = largura - passo
        else if (e.key === 'Home') v = min
        else if (e.key === 'End') v = max
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); return }
        if (v === null) return
        e.preventDefault(); fixar(aplicar(v))
      }}>
      <span className="v-divisor-pega" aria-hidden="true" />
    </div>
  )
}

/**
 * Avisos do painel: no máximo UM destacado por vez. O primeiro aviso fica à vista; os outros recolhem e o primeiro
 * ganha o botão "+N avisos" que mostra todos. Vale para qualquer módulo sem mexer no módulo: olha o DOM do painel
 * (só `.v-aviso` fora de seções recolhíveis) e marca os extras com data-recolhido (atributo que o React não toca).
 */
export function useAvisos(rola: RefObject<HTMLDivElement | null>, passo: number) {
  const [abertos, setAbertos] = useState(false)
  const [extras, setExtras] = useState(0)
  const suporte = useMemo(() => (typeof document === 'undefined' ? null : Object.assign(document.createElement('span'), { className: 'v-avisos-suporte' })), [])
  useEffect(() => { setAbertos(false) }, [passo])
  useLayoutEffect(() => {
    const el = rola.current
    if (!el || !suporte) return
    const organizar = () => {
      const lista = [...el.querySelectorAll<HTMLElement>('.v-aviso')].filter((a) => !a.closest('details, .v-balao, .v-umaum'))
      lista.forEach((a, i) => { if (i === 0) { if ('recolhido' in a.dataset) delete a.dataset.recolhido } else if (!('recolhido' in a.dataset)) a.dataset.recolhido = '' })
      const n = Math.max(0, lista.length - 1)
      setExtras(n)
      if (n > 0) { if (suporte.parentElement !== lista[0] || suporte !== lista[0].lastChild) lista[0].appendChild(suporte) } else if (suporte.parentElement) suporte.remove()
    }
    organizar()
    const mo = new MutationObserver(organizar)
    mo.observe(el, { childList: true, subtree: true })
    return () => { mo.disconnect(); suporte.remove() }
  }, [rola, suporte])
  const botao = suporte && extras > 0 ? createPortal(
    <button type="button" className="v-avisos-mais" aria-expanded={abertos} onClick={() => setAbertos((a) => !a)}>
      {abertos ? 'Recolher avisos' : `+${extras} ${extras === 1 ? 'aviso' : 'avisos'}`}
    </button>, suporte) : null
  return { abertos, botao }
}

/**
 * No computador o ponteiro é o mouse: "toque" vira "clique" em todo o texto da tela (UX2-03). Só texto e atributos
 * title/aria-label; no celular (ponteiro grosso) nada muda. Mesmo molde do useAvisos: olha o DOM, sem mexer nos módulos.
 */
const TOQUE = /\b(Toque|toque|tocar|Tocar|tocando)\b/g
const PARA_CLIQUE: Record<string, string> = { Toque: 'Clique', toque: 'clique', tocar: 'clicar', Tocar: 'Clicar', tocando: 'clicando' }
export function useCliqueNoMouse(raiz: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = raiz.current
    if (!el || typeof matchMedia === 'undefined' || !matchMedia('(pointer: fine)').matches) return
    const troca = (x: string) => x.replace(TOQUE, (m) => PARA_CLIQUE[m] ?? m)
    const varrer = (no: Node) => {
      if (no.nodeType === 3) { const v = no.nodeValue ?? ''; if (TOQUE.test(v)) { TOQUE.lastIndex = 0; no.nodeValue = troca(v) } TOQUE.lastIndex = 0; return }
      if (no.nodeType !== 1) return
      const e = no as HTMLElement
      if (/^(SCRIPT|STYLE|TEXTAREA|PRE)$/.test(e.tagName)) return
      for (const a of ['title', 'aria-label']) { const v = e.getAttribute(a); if (v && /(^|\W)(toque|Toque|tocar)(\W|$)/.test(v)) e.setAttribute(a, troca(v)) }
      e.childNodes.forEach(varrer)
    }
    varrer(el)
    const mo = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') varrer(m.target); else if (m.type === 'attributes') varrer(m.target); else m.addedNodes.forEach(varrer) } })
    mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'aria-label'] })
    return () => mo.disconnect()
  }, [raiz])
}

/**
 * Prioridade do painel (Tales, 15/12/2026): o que importa primeiro (medidas, classificação, orientação, copiar) e o resto
 * embaixo, recolhido em "Detalhes" (aberto ou fechado fica salvo). A ORDEM é CSS (`order`, em v2.css); aqui só se acha o que
 * é aviso crítico (escala de exemplo, sem calibração, lado) e se conta o que o CSS esconde. Nada sai do painel.
 */
const CRITICO = /escala (?:é )?de exemplo|milímetros são de exemplo|sem (?:o diâmetro|régua)|diâmetro na descrição cirúrgica|sem calibra|n[ãa]o calibrad|calibre|esfera nem r[ée]gua|lado (n[ãa]o|indefinido)|defina o lado/i
export const avisoCritico = (texto: string) => CRITICO.test(texto)
const ESCONDIDOS = ['.v-painel-rola > .v-nota:not([data-crit])', '.v-painel-rola > .v-legenda-cores', '.v-painel-rola > .v-escala-imp', '.v-painel-rola > .v-espelho',
  '.l-laudo > .l-contexto', '.l-laudo > .l-livros', '.l-laudo > .l-termos-sec', '.l-laudo > p.l-ctx-nota', '.v-painel-rola > .v-cartoes > .v-med:nth-child(n+5)'].join(',')
const CHAVE_DETALHES = 'oq.planejador.detalhes'
export function useDetalhes(rola: RefObject<HTMLDivElement | null>, passo: number) {
  const [aberto, setAberto] = useState(() => { try { return localStorage.getItem(CHAVE_DETALHES) === '1' } catch { return false } })
  const [n, setN] = useState(0)
  useLayoutEffect(() => {
    const el = rola.current
    if (!el) return
    const organizar = () => {
      el.querySelectorAll<HTMLElement>(':scope > .v-nota, :scope > .v-aviso').forEach((a) => {
        const critico = avisoCritico(a.textContent ?? '')
        if (critico && !('crit' in a.dataset)) a.dataset.crit = ''
        else if (!critico && 'crit' in a.dataset) delete a.dataset.crit
      })
      setN(el.ownerDocument.querySelectorAll(ESCONDIDOS).length)
    }
    organizar()
    const mo = new MutationObserver(organizar)
    mo.observe(el, { childList: true, subtree: true, characterData: true })
    return () => mo.disconnect()
  }, [rola, passo])
  const alternar = () => setAberto((a) => { const v = !a; try { localStorage.setItem(CHAVE_DETALHES, v ? '1' : '0') } catch { /* sem armazenamento */ } return v })
  const botao = n > 0 ? <button type="button" className="v-detalhes-btn" aria-expanded={aberto} onClick={alternar}>
    <span aria-hidden="true">{aberto ? '▾' : '▸'}</span> {aberto ? 'Recolher detalhes' : 'Detalhes, fontes e mais medidas'} <b>({n})</b></button> : null
  return { aberto, botao }
}

/** Cabeça fixa do painel: progresso dos passos, "Passo 2 de 4", refazer e o botão de recolher. */
export function CabecaPainel({ passos, passo, aoPasso, refazer, recolher }: {
  passos: { rot: string; feito?: boolean; motivo?: string; bloqueado?: boolean }[]; passo: number; aoPasso: (i: number) => void
  refazer?: () => void; recolher?: () => void
}) {
  return (
    <div className="v-painel-cabeca">
      <div className="v-progresso" role="group" aria-label={`Passo ${passo + 1} de ${passos.length}`}>
        {passos.map((p, i) => (
          <button key={p.rot} type="button" disabled={p.bloqueado} aria-current={i === passo ? 'step' : undefined} className={`${i === passo ? 'ativo' : ''}${p.feito ? ' feito' : ''}${p.motivo !== undefined ? ' desativado' : ''}`} title={p.motivo !== undefined ? `${i + 1}. ${p.rot}: ${p.motivo}` : `${i + 1}. ${p.rot}`} aria-label={`${i + 1}. ${p.rot}${p.feito ? ' (feito)' : ''}${p.motivo !== undefined ? ` (desativado: ${p.motivo})` : ''}`} aria-disabled={p.motivo !== undefined || undefined} onClick={() => { if (p.motivo === undefined) aoPasso(i) }} />
        ))}
      </div>
      <span className="v-painel-conta"><b>{passos[passo]?.rot}</b><span className="v-painel-de"> · {passo + 1} de {passos.length}</span></span>
      {refazer && <button type="button" className="v-painel-acao" onClick={refazer} title="Recomeçar marcações: os pontos voltam ao exemplo (pede confirmação)"><Icone nome="refazerTudo" tam={15} /><span>Recomeçar marcações</span></button>}
      {recolher && <button type="button" className="v-painel-acao icone so-pc" onClick={recolher} aria-label="Recolher o painel" title="Recolher o painel (P)"><Icone nome="painel" tam={18} /></button>}
    </div>
  )
}

/** Painel recolhido: faixa fina com o número e o nome do passo; qualquer toque abre de novo. */
export function FaixaRecolhida({ passos, passo, abrir }: { passos: { rot: string; feito?: boolean }[]; passo: number; abrir: () => void }) {
  return (
    <button type="button" className="v-painel-faixa" onClick={abrir} aria-label={`Abrir o painel: passo ${passo + 1}, ${passos[passo]?.rot}`} title="Abrir o painel (P)">
      <Icone nome="painel" tam={18} />
      <span className="n">{passo + 1}</span>
      <span className="rot">{passos[passo]?.rot}</span>
      <span className="pontos" aria-hidden="true">{passos.map((p, i) => <i key={i} className={`${i === passo ? 'ativo' : ''}${p.feito ? ' feito' : ''}`} />)}</span>
    </button>
  )
}

const CHAVE_AVISO_PC = 'oq-planejador-aviso-computador'
/** Celular: o planejador é pensado para computador (Tales, 15/12/2026). Aviso curto, fecha e fica lembrado. */
export function AvisoComputador() {
  const [fora, setFora] = useState(() => ler(CHAVE_AVISO_PC) === '1')
  if (fora) return null
  return <div className="v-aviso-pc" role="note">
    <span>Planejador pensado para computador; no celular funciona de forma simplificada.</span>
    <button type="button" onClick={() => { gravar(CHAVE_AVISO_PC, '1'); setFora(true) }} aria-label="Fechar o aviso"><Icone nome="fechar" tam={15} /></button>
  </div>
}
