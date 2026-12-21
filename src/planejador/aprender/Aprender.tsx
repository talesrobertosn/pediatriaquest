import { useMemo, useState } from 'react'
import { LICOES, type Licao } from './licoes'

/** Gerador pseudoaleatório com semente (cada "novo caso" muda a semente). */
export function rng(semente: number) { let s = semente % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646 }
export const CHAVE_APRENDER = 'oq-planejador-aprender-v1'
const CHAVE = CHAVE_APRENDER
type Historico = Record<string, boolean[]>
const ler = (): Historico => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') } catch { return {} } }

export function Aprender({ marca }: { marca: React.ReactNode }) {
  const ini = Math.max(0, LICOES.findIndex((l) => l.id === new URLSearchParams(location.search).get('licao')))
  const [i, setI] = useState(ini)
  const [hist, setHist] = useState<Historico>(ler)
  const salvar = (id: string, ok: boolean) => { const h = { ...hist, [id]: [...(hist[id] ?? []), ok].slice(-30) }; setHist(h); localStorage.setItem(CHAVE, JSON.stringify(h)) }
  const l = LICOES[i]
  return (
    <div className="aprender">
      <header className="topo-a">
        {marca}
        <span className="selo">Educacional · não validado clinicamente</span>
      </header>
      <nav className="trilha" aria-label="Lições">
        {LICOES.map((x, k) => {
          const h = hist[x.id] ?? []
          const ac = h.filter(Boolean).length
          return (
            <button key={x.id} className={k === i ? 'on' : ''} onClick={() => setI(k)}>
              <span className="num">{k + 1}</span>
              <span className="tit">{x.titulo}</span>
              {h.length > 0 && <span className="placar" title={`${ac} de ${h.length} certos`}>{ac}/{h.length}</span>}
            </button>
          )
        })}
      </nav>
      <main className="licao" key={l.id}>
        <p className="sobre">Lição {i + 1} de {LICOES.length}</p>
        <h1>{l.titulo}</h1>
        <p className="objetivo">{l.objetivo}</p>
        <section className="corpo">{l.texto.map((t, k) => <p key={k}>{t}</p>)}</section>
        <div className="duas">
          <section className="cartao calc"><h2>O cálculo</h2><p>{l.calculo}</p>{l.abrir && <a className="ir" href="#/quadril">Fazer no planejador →</a>}</section>
          <section className="cartao armad"><h2>Armadilhas</h2><ul>{l.armadilhas.map((a, k) => <li key={k}>{a}</li>)}</ul></section>
        </div>
        <Exercicio licao={l} aoResponder={(ok) => salvar(l.id, ok)} />
        <section className="fontes"><h2>Fontes</h2><ol>{l.fontes.map((f, k) => <li key={k}>{f}</li>)}</ol>
          <p className="nota">Fontes conferidas no resumo ou no texto completo. "[secundário]" ou "[original não lido]" marca o que veio de outra fonte.</p></section>
        <div className="navega">
          <button disabled={i === 0} onClick={() => setI(i - 1)}>← Anterior</button>
          <button disabled={i === LICOES.length - 1} onClick={() => setI(i + 1)}>Próxima →</button>
        </div>
      </main>
    </div>
  )
}

export function Exercicio({ licao, aoResponder }: { licao: Licao; aoResponder: (ok: boolean) => void }) {
  const [semente, setSemente] = useState(() => Date.now() % 100000 + licao.id.length * 7919)
  const ex = useMemo(() => licao.gerar(rng(semente)), [licao, semente])
  const [valor, setValor] = useState('')
  const [estado, setEstado] = useState<'aberto' | 'certo' | 'errado'>('aberto')
  const conferir = (escolha?: number) => {
    const v = escolha ?? Number(valor.replace(',', '.'))
    if (!Number.isFinite(v) || (escolha === undefined && valor.trim() === '')) return
    const ok = Math.abs(v - ex.resposta) <= ex.tolerancia + 1e-9
    setEstado(ok ? 'certo' : 'errado'); aoResponder(ok)
  }
  return (
    <section className={`cartao exercicio ${estado}`}>
      <h2>Pratique</h2>
      <p>{ex.enunciado}</p>
      {ex.opcoes ? (
        <div className="resp opcoes" role="group" aria-label="Sua resposta">
          {estado === 'aberto'
            ? ex.opcoes.map((o) => <button key={o.valor} onClick={() => conferir(o.valor)}>{o.rotulo}</button>)
            : <button onClick={() => { setSemente(semente + 1); setValor(''); setEstado('aberto') }}>Novo caso</button>}
        </div>
      ) : (
      <div className="resp">
        <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && estado === 'aberto' && conferir()} disabled={estado !== 'aberto'} aria-label="Sua resposta" />
        {ex.unidade && <span>{ex.unidade}</span>}
        {estado === 'aberto'
          ? <button className="primario" onClick={() => conferir()}>Conferir</button>
          : <button onClick={() => { setSemente(semente + 1); setValor(''); setEstado('aberto') }}>Novo caso</button>}
      </div>
      )}
      {estado !== 'aberto' && <p className="correcao"><b>{estado === 'certo' ? 'Certo.' : 'Ainda não.'}</b> {ex.opcoes && <>Resposta: <b>{ex.opcoes.find((o) => o.valor === ex.resposta)?.rotulo}</b>. </>}{ex.solucao}</p>}
    </section>
  )
}
