/**
 * Trilha "Aprender a ATQ" na casca da v2 (tema claro, sem menu lateral): as mesmas 12 lições e os mesmos
 * exercícios de aprender/ (conteúdo, contas e correção não mudam), com as lições numa faixa de passos no topo.
 */
import { useEffect, useRef, useState } from 'react'
import { LICOES } from '../../aprender/licoes'
import { CHAVE_APRENDER, Exercicio } from '../../aprender/Aprender'
import { Icone } from '../icones'

type Historico = Record<string, boolean[]>
const ler = (): Historico => { try { return JSON.parse(localStorage.getItem(CHAVE_APRENDER) ?? '{}') } catch { return {} } }

export function Aprender({ licao }: { licao?: string }) {
  const [i, setI] = useState(() => Math.max(0, LICOES.findIndex((l) => l.id === licao)))
  const [hist, setHist] = useState<Historico>(ler)
  const faixa = useRef<HTMLElement>(null)
  const salvar = (id: string, ok: boolean) => {
    const h = { ...hist, [id]: [...(hist[id] ?? []), ok].slice(-30) }
    setHist(h); try { localStorage.setItem(CHAVE_APRENDER, JSON.stringify(h)) } catch { /* sem armazenamento */ }
  }
  useEffect(() => {
    history.replaceState(null, '', `#/aprender?licao=${LICOES[i].id}`)
    faixa.current?.querySelector('.ativo')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    document.querySelector('.v-ap-corpo')?.scrollTo(0, 0)
  }, [i])
  const l = LICOES[i]
  const certos = (id: string) => (hist[id] ?? []).some(Boolean)
  return (
    <div className="v-aprender">
      <header className="v-topo">
        <a className="v-btn icone" href="#/" aria-label="Voltar ao início" title="Início"><Icone nome="voltar" tam={22} /></a>
        <div className="v-topo-titulo"><small>Ensino</small><b>Aprender a ATQ</b></div>
        <div className="v-topo-meio" />
        <a className="v-btn borda" href="#/quadril"><span className="rot">Planejar uma ATQ</span><Icone nome="seta" tam={16} /></a>
      </header>
      <nav ref={faixa} className="v-passos v-ap-trilha" aria-label="Lições">
        {LICOES.map((x, k) => (
          <span key={x.id} style={{ display: 'contents' }}>
            {k > 0 && <span className="v-passo-sep" aria-hidden="true" />}
            <button type="button" className={`v-passo${k === i ? ' ativo' : ''}${certos(x.id) ? ' feito' : ''}`} aria-current={k === i ? 'step' : undefined} onClick={() => setI(k)} title={x.titulo}>
              <span className="n">{certos(x.id) && k !== i ? <Icone nome="check" tam={14} larg={2.6} /> : k + 1}</span><span className="rot">{x.titulo}</span>
            </button>
          </span>
        ))}
      </nav>
      <main className="v-ap-corpo">
        <article className="v-ap-licao" key={l.id}>
          <p className="v-ap-sobre">Lição {i + 1} de {LICOES.length}</p>
          <h1>{l.titulo}</h1>
          <p className="v-ap-objetivo">{l.objetivo}</p>
          <section className="v-ap-texto">{l.texto.map((t, k) => <p key={k}>{t}</p>)}</section>
          <div className="v-ap-duas">
            <section className="v-ap-cartao calc"><h2>A conta</h2><p>{l.calculo}</p>{l.abrir && <a className="v-ap-ir" href="#/quadril">Fazer no planejador<Icone nome="seta" tam={16} /></a>}</section>
            <section className="v-ap-cartao"><h2>Armadilhas</h2><ul>{l.armadilhas.map((a, k) => <li key={k}>{a}</li>)}</ul></section>
          </div>
          <Exercicio key={l.id} licao={l} aoResponder={(ok) => salvar(l.id, ok)} />
          <details className="v-mais v-ap-fontes"><summary>Fontes ({l.fontes.length})</summary>
            <div><ol>{l.fontes.map((f, k) => <li key={k}>{f}</li>)}</ol>
              <p className="v-nota">"[secundário]" ou "[original não lido]" marca o que veio de outra fonte.</p></div>
          </details>
          <div className="v-ap-navega">
            <button type="button" className="v-btn borda" disabled={i === 0} onClick={() => setI(i - 1)}><Icone nome="voltar" tam={18} />Anterior</button>
            {i < LICOES.length - 1
              ? <button type="button" className="v-btn primario" onClick={() => setI(i + 1)}>Próxima<Icone nome="seta" tam={18} /></button>
              : <a className="v-btn primario" href="#/quadril">Planejar uma ATQ<Icone nome="seta" tam={18} /></a>}
          </div>
          <p className="v-nota v-ap-rodape">Educacional, não validado clinicamente.</p>
        </article>
      </main>
    </div>
  )
}
