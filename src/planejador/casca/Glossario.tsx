import { useMemo, useState } from 'react'
import { Ladrilho } from './Marca'
import { GLOSSARIO, type Verbete } from './verbetes'

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const AREAS: Verbete['area'][] = ['Quadril', 'Joelho e eixo', 'Trauma', 'Imagem e medida']

/** Glossário com busca (ignora acentos) e filtro por área. */
export function Glossario() {
  const [busca, setBusca] = useState('')
  const [area, setArea] = useState<Verbete['area'] | 'todas'>('todas')
  const lista = useMemo(() => {
    const q = sem(busca.trim())
    return GLOSSARIO.filter((v) => (area === 'todas' || v.area === area) && (!q || sem(`${v.termo} ${v.sigla ?? ''} ${v.texto}`).includes(q)))
  }, [busca, area])
  return (
    <div className="sp-inicio">
      <header className="sp-inicio-topo">
        <a className="marca-sp" href="#/"><Ladrilho /><span className="marca-sp-nome"><b>OrtoQuestões</b> <span>Surgical Planner</span></span></a>
        <a className="sp-link" href="#/">Voltar ao início</a>
      </header>
      <main className="sp-inicio-corpo sp-glossario">
        <p className="sp-rotulo">Glossário</p>
        <h1>Termos do planejamento</h1>
        <div className="sp-glossario-filtros">
          <input type="search" placeholder="Buscar: offset, HKA, Dorr, rafting…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar no glossário" />
          <div className="seg" role="group" aria-label="Área">
            {(['todas', ...AREAS] as const).map((a) => (
              <button key={a} className={area === a ? 'on' : ''} aria-pressed={area === a} onClick={() => setArea(a)}>{a === 'todas' ? 'Todas' : a}</button>
            ))}
          </div>
        </div>
        <p className="sp-glossario-conta" aria-live="polite">{lista.length} {lista.length === 1 ? 'termo' : 'termos'}</p>
        <dl>
          {lista.map((v) => (
            <div key={v.termo} className="sp-verbete" id={sem(v.sigla ?? v.termo).replace(/\W+/g, '-')}>
              <dt>{v.termo}{v.sigla && <abbr> {v.sigla}</abbr>} <small>{v.area}</small></dt>
              <dd>{v.texto}{v.ref && <cite> {v.ref}.</cite>}</dd>
            </div>
          ))}
        </dl>
        {!lista.length && <p>Nenhum termo com “{busca}”. Tente outra palavra ou a sigla.</p>}
      </main>
    </div>
  )
}
