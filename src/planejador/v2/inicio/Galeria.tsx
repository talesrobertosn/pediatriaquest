import { FaixaRolavel } from './FaixaRolavel'
import { useEffect, useRef, useState } from 'react'
import { CASOS, CASOS_PRONTOS, CASOS_VITRINE, OUTRAS_TELAS, REGIOES, hrefCaso, regiao as infoRegiao, type Grupo, type Regiao } from '../catalogo/casos'
import { Icone } from '../icones'

type Filtro = 'todos' | Grupo | 'pos'
const FILTROS: [Filtro, string][] = [['todos', 'Todos'], ['fratura', 'Fratura'], ['protese', 'Prótese'], ['deformidade', 'Deformidade'], ['crianca', 'Criança'], ['medida', 'Medidas'], ['pos', 'Pós-operatório']]
/** casos à vista antes de "Ver todos" (2 linhas de 6 no computador; o CSS mostra 6 no celular) */
const CURTA = 12

/**
 * Tira de regiões (recortes de radiografia real) + galeria compacta dos casos prontos, filtrável por região e por
 * tipo sem sair da página (DIRETOR 2.2). Tocar numa região filtra e rola até a galeria; tocar de novo desfaz.
 */
export function RegioesEGaleria({ pedidosGaleria }: { pedidosGaleria: number }) {
  const [reg, setReg] = useState<Regiao | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [todos, setTodos] = useState(false)
  const galeria = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!pedidosGaleria) return
    setReg(null)
    setFiltro('todos')
    setTodos(true)
    const quadro = requestAnimationFrame(() => {
      galeria.current?.focus({ preventScroll: true })
      galeria.current?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(quadro)
  }, [pedidosGaleria])
  const lista = (!reg && filtro === 'todos' ? CASOS_VITRINE : CASOS_PRONTOS).filter((c) => (!reg || c.regiao === reg) && (filtro === 'todos' || (filtro === 'pos' ? c.tipo === 'pos-operatorio' : c.grupos.includes(filtro))))
  const curta = !todos && !reg && filtro === 'todos'
  const tocarRegiao = (r: Regiao) => {
    const novo = reg === r ? null : r
    setReg(novo)
    if (novo) requestAnimationFrame(() => galeria.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }))
  }
  const suas = CASOS.filter((c) => c.tipo === 'sua-radiografia' && (!reg || c.regiao === reg))
  return (
    <>
      <section className="v-regioes" aria-label="Região do corpo">
        <h2 className="v-rotulo">Região</h2>
        <div className="v-regioes-lista">
          {REGIOES.map((r) => <button key={r.id} type="button" className={`v-regiao${reg === r.id ? ' on' : ''}`} aria-pressed={reg === r.id} onClick={() => tocarRegiao(r.id)}>
            <span className="v-regiao-rx" style={{ backgroundImage: `url(${r.rx})`, backgroundPosition: r.pos, backgroundSize: r.tam }} aria-hidden="true" />
            <span className="v-regiao-rot">{r.curto}</span>
          </button>)}
        </div>
      </section>

      <section ref={galeria} tabIndex={-1} className="v-galeria-sec" aria-label="Casos prontos">
        <div className="v-galeria-topo">
          <h2>Casos prontos{reg && <> · <span className="v-galeria-reg">{infoRegiao(reg).nome}<button type="button" onClick={() => setReg(null)} aria-label="Tirar o filtro de região"><Icone nome="fechar" tam={14} /></button></span></>}</h2>
          <span className="v-galeria-n" aria-live="polite">{lista.length} {lista.length === 1 ? 'caso' : 'casos'}</span>
        </div>
        <FaixaRolavel nome="Tipo de caso">
          {FILTROS.filter(([f]) => f === 'todos' || CASOS_PRONTOS.some((c) => (!reg || c.regiao === reg) && (f === 'pos' ? c.tipo === 'pos-operatorio' : c.grupos.includes(f as Grupo)))).map(([f, rot]) =>
            <button key={f} type="button" className={filtro === f ? 'on' : ''} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{rot}</button>)}
        </FaixaRolavel>
        {!lista.length ? <p className="v-galeria-vazia">Ainda não temos caso pronto aqui. Suba a sua radiografia.</p>
          : <div className={`v-galeria${curta ? ' curta' : ''}`}>
            {(curta ? lista.slice(0, CURTA) : lista).map((c) => (
              <a key={c.id} className="v-caso" href={hrefCaso(c)}>
                <span className="v-caso-rx"><img src={c.miniatura} alt="" loading="lazy" />
                  {c.tipo === 'pos-operatorio' && <i className="v-selo-tipo pos">Pós-op</i>}
                  {c.grupos.includes('crianca') && <i className="v-selo-tipo crianca">Criança</i>}</span>
                <span className="v-caso-txt"><b>{c.titulo}</b><small>{c.chamada}</small></span>
              </a>
            ))}
          </div>}
        {curta && <button type="button" className={`v-btn borda v-ver-todos${lista.length <= CURTA ? ' so-cel' : ''}`} onClick={() => setTodos(true)}>Ver todos os {lista.length}<Icone nome="abaixo" tam={18} /></button>}
      </section>

      {suas.length > 0 && <section className="v-suas" aria-label="Medir na sua radiografia">
        <h2 className="v-rotulo">Medir na sua radiografia</h2>
        <div className="v-suas-lista">{suas.map((c) => <a key={c.id} href={hrefCaso(c)}><Icone nome="subir" tam={16} />{c.titulo}</a>)}</div>
      </section>}

      <nav className="v-ensino" aria-label="Ensino e consulta">
        {OUTRAS_TELAS.map((o) => <a key={o.rota} href={`#/${o.rota}`}>{o.rot}</a>)}
      </nav>
    </>
  )
}
