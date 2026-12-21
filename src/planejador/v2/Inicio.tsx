import { useEffect, useMemo, useRef, useState } from 'react'
import { CASOS, CASOS_VITRINE, FERRAMENTAS, OUTRAS_TELAS, chaveBusca, filtrar, hrefCaso, regiao, semAcento as sem } from './catalogo/casos'
import { Icone, SeloMarca } from './icones'
import { SubirRadiografia } from './inicio/SubirRadiografia'
import { RegioesEGaleria } from './inicio/Galeria'
import './inicio.css'
import { apagarSalvo, lerUltimo, listarSalvos, quando, reabrir, type Salvo } from './salvos'

/**
 * "Continuar": o planejamento em andamento e os salvos neste aparelho (some quando não há nenhum). No computador é
 * uma coluna ao lado de "Subir radiografia"; no celular, uma fila que rola para o lado.
 */
function Continuar({ itens, setItens }: { itens: Salvo[]; setItens: (s: Salvo[]) => void }) {
  const [trocar, setTrocar] = useState<Salvo | null>(null)
  const [erro, setErro] = useState(false)
  const restaurar = (s: Salvo) => { setTrocar(null); setErro(!reabrir(s)) }
  if (!itens.length) return null
  // o planejamento em andamento é o "Continuar": abrir outro salvo e mexer nele o substitui, então pergunta antes
  const abrir = (s: Salvo) => { const u = lerUltimo(); if (s.id !== 'ultimo' && u && JSON.stringify(u.dados) !== JSON.stringify(s.dados)) setTrocar(s); else restaurar(s) }
  return (
    <section className="v-continuar" aria-label="Continuar">
      <h2 className="v-rotulo">Continuar</h2>
      {erro && <p role="alert">Não foi possível reabrir o planejamento. Confira o armazenamento deste navegador.</p>}
      {trocar && <div className="v-confirma" role="alertdialog" aria-label="Substituir o planejamento em andamento">
        <span>Abrir “{trocar.titulo}” substitui o planejamento em andamento.</span>
        <span><button type="button" className="v-btn borda" onClick={() => setTrocar(null)}>Cancelar</button><button type="button" className="v-btn primario" autoFocus onClick={() => restaurar(trocar)}>Substituir</button></span>
      </div>}
      <div className="v-continuar-lista">
        {itens.map((s) => (
          <div key={s.id} className={`v-salvo${s.id === 'ultimo' ? ' ultimo' : ''}`}>
            <button type="button" className="v-salvo-abrir" onClick={() => abrir(s)} aria-label={`${s.id === 'ultimo' ? 'Continuar' : 'Abrir'}: ${s.titulo}`}>
              {s.miniatura ? <img src={s.miniatura} alt="" /> : <span className="v-salvo-ico"><Icone nome="imagem" /></span>}
              <span><b>{s.titulo}</b><em>{s.id === 'ultimo' ? 'em andamento · ' : ''}{quando(s.em)}</em></span>
            </button>
            <button type="button" className="v-salvo-tirar" onClick={() => { setTrocar(null); apagarSalvo(s.id); setItens(lerSalvos()) }} aria-label={`Tirar ${s.titulo} da lista`} title="Tirar da lista"><Icone nome="fechar" tam={14} /></button>
          </div>
        ))}
      </div>
    </section>
  )
}
const lerSalvos = () => { const u = lerUltimo(); return [...(u ? [u] : []), ...listarSalvos()] }

// (o mesmo teste de Tela.alvoDeTexto, aqui para o Início não carregar a tela de trabalho)
const alvoDeTexto = (t: EventTarget | null) => { const el = t as HTMLElement | null; return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) }
interface Achado { rot: string; sub: string; href: string; tipo: 'tela' | 'termo'; mini?: string }
/** O que a busca acha: os casos do catálogo, as ferramentas sem caso e as telas de ensino. */
const TELAS: (Achado & { chave: string })[] = [
  ...CASOS.map((c) => ({ rot: c.titulo, sub: `${regiao(c.regiao).curto} · ${c.chamada}`, href: hrefCaso(c), tipo: 'tela' as const, mini: c.miniatura || undefined, chave: chaveBusca(c) })),
  ...FERRAMENTAS.filter((f) => !CASOS.some((c) => c.rota === f.rota)).map((f) => ({ rot: f.titulo, sub: regiao(f.regiao).curto, href: `#/${f.rota}`, tipo: 'tela' as const, chave: sem(`${f.titulo} ${f.rota} ${f.palavras ?? ''}`) })),
  ...OUTRAS_TELAS.filter((o) => !FERRAMENTAS.some((f) => f.rota === o.rota)).map((o) => ({ rot: o.titulo, sub: 'Ensino', href: `#/${o.rota}`, tipo: 'tela' as const, chave: sem(`${o.titulo} ${o.rota} ensino`) })),
]

/**
 * Busca rápida ("/" no teclado): filtra as telas e os termos do glossário ("Weber", "TAD", "HKA"). O glossário
 * só é carregado quando a pessoa usa a busca, para o Início abrir leve.
 */
function Busca({ verTodos }: { verTodos: () => void }) {
  const [q, setQ] = useState('')
  const [termos, setTermos] = useState<{ id: string; termo: string; sigla?: string; onde?: string; frase: string }[] | null>(null)
  const [sel, setSel] = useState(0)
  const [aberta, setAberta] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const carregar = () => { if (!termos) void import('./ensino/Glossario').then((m) => setTermos(m.VERBETES_BUSCA)).catch(() => setTermos([])) }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === '/' && !alvoDeTexto(e.target) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); campo.current?.focus({ preventScroll: true }) } }
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla)
  }, [])
  const achados = useMemo((): Achado[] => {
    const partes = sem(q.trim()).split(/\s+/).filter(Boolean)
    if (!partes.length) return []
    const bate = (t: string) => partes.every((p) => t.includes(p))
    // palavra que começa com a busca primeiro ("IMA" acha o hálux antes de "estimado"); a ordem estável mantém o resto
    const comeca = (t: string) => Number(!t.split(/[\s()·,.:–-]+/).some((w) => w.startsWith(partes[0])))
    const telas = filtrar(TELAS, q, (t) => t.chave).slice(0, 6)
    const gl = (termos ?? []).filter((t) => bate(sem(`${t.termo} ${t.sigla ?? ''} ${t.onde ?? ''}`)))
      // sigla ou termo que começa com a busca primeiro
      .sort((a, b) => comeca(sem(`${a.sigla ?? ''} ${a.termo}`)) - comeca(sem(`${b.sigla ?? ''} ${b.termo}`)))
      .slice(0, 6)
      .map((t): Achado => ({ rot: t.sigla && !t.termo.includes(t.sigla) ? `${t.termo} (${t.sigla})` : t.termo, sub: t.frase, href: `#/glossario?q=${encodeURIComponent(t.sigla || t.termo)}`, tipo: 'termo' }))
    return [...telas, ...gl]
  }, [q, termos])
  useEffect(() => setSel(0), [q])
  const ir = (a?: Achado) => { if (a) location.hash = a.href.slice(1) }
  const abrirGaleria = () => { setQ(''); setAberta(false); verTodos() }
  const mostrar = aberta && q.trim().length > 0
  return (
    <div className="v-busca" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAberta(false) }}>
      <label className="v-busca-campo">
        <Icone nome="busca" tam={18} />
        <input ref={campo} type="search" value={q} placeholder="Buscar medida, caso ou termo" aria-label="Buscar medida, caso ou termo do glossário" role="combobox" aria-expanded={mostrar && achados.length > 0} aria-controls={mostrar && achados.length ? 'v-busca-lista' : undefined}
          aria-activedescendant={mostrar && achados[sel] ? `v-busca-${sel}` : undefined}
          onFocus={() => { carregar(); setAberta(true) }} onChange={(e) => { setQ(e.target.value); setAberta(true) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && achados.length) { e.preventDefault(); setSel((i) => Math.min(achados.length - 1, i + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((i) => Math.max(0, i - 1)) }
            else if (e.key === 'Enter') { e.preventDefault(); if (termos && q.trim() && !achados.length) abrirGaleria(); else ir(achados[sel]) }
            else if (e.key === 'Escape') { if (q) setQ(''); else campo.current?.blur() }
          }} />
        <kbd className="so-pc" aria-hidden="true">/</kbd>
      </label>
      {mostrar && !achados.length && <div className="v-busca-lista">
        <p className="v-busca-vazio" role="status">{termos ? `Nada com “${q.trim()}”. Tente Weber, Cobb ou offset.` : 'Buscando…'}</p>
        {termos && <button type="button" className="v-btn borda" onClick={abrirGaleria}>Ver todos os {CASOS_VITRINE.length} casos</button>}
      </div>}
      {mostrar && achados.length > 0 && <div id="v-busca-lista" className="v-busca-lista" role="listbox" aria-label="Resultados">
        {achados.map((a, i) => <span key={a.href} style={{ display: 'contents' }}>
          {(i === 0 || achados[i - 1].tipo !== a.tipo) && <h4>{a.tipo === 'tela' ? 'Casos e ferramentas' : 'Glossário'}</h4>}
          <a id={`v-busca-${i}`} role="option" aria-selected={i === sel} className={`v-busca-item${i === sel ? ' on' : ''}`} href={a.href} onMouseEnter={() => setSel(i)}>
            {a.mini ? <img className="v-busca-mini" src={a.mini} alt="" /> : <Icone nome={a.tipo === 'tela' ? 'seta' : 'info'} tam={16} />}<span><b>{a.rot}</b><small>{a.sub}</small></span>
          </a>
        </span>)}
      </div>}
    </div>
  )
}

/**
 * Início (DIRETOR 2.2): a pergunta que o Tales gostou, a busca no topo, "Subir radiografia" como ação principal,
 * "Continuar" (os salvos), a tira de regiões com recortes de radiografia real e a galeria compacta dos casos prontos
 * (antes e depois da cirurgia). Ensino e modelos ficam num atalho discreto no fim.
 */
export function Inicio() {
  const [pedidosGaleria, setPedidosGaleria] = useState(0)
  const [salvos, setSalvos] = useState<Salvo[]>(lerSalvos)
  // O último registro é gravado ao desmontar a tela anterior, depois do primeiro render do Início.
  useEffect(() => { setSalvos(lerSalvos()) }, [])
  return (
    <div className="v-inicio">
      <header className="v-inicio-topo">
        <a className="v-marca" href="/" aria-label="OrtoQuestões"><SeloMarca />OrtoQuestões<small>Planejador</small></a>
        <Busca verTodos={() => setPedidosGaleria((n) => n + 1)} />
      </header>
      <h1>O que vamos planejar?</h1>
      <p className="v-sub">Suba uma radiografia ou abra um caso pronto, antes ou depois da cirurgia.</p>
      <div className={`v-inicio-acoes${salvos.length ? '' : ' so'}`}>
        <SubirRadiografia compacto={!salvos.length} />
        <Continuar itens={salvos} setItens={setSalvos} />
      </div>
      <RegioesEGaleria pedidosGaleria={pedidosGaleria} />
      <footer className="v-inicio-pe">
        <span>Uso educacional · implantes genéricos · as imagens ficam no seu aparelho</span>
      </footer>
    </div>
  )
}
