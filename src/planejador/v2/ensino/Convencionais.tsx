/**
 * Estúdio de implantes · Convencionais (#/implantes?aba=convencionais): DCP, LC-DCP, 1/3 de cano, semitubular e
 * reconstrução; cortical, esponjoso, maleolar e canulados. Busca, filtro por osso, desenho plano fiel (frente, perfil
 * e corte na mesma escala), a tabela de medidas com a fonte de cada número e o bloco "Onde se aplica".
 * Dados: nucleo/implantes/convencionais.ts (nada é inventado aqui).
 */
import { useMemo, useState } from 'react'
import {
  OSSOS, PARAFUSOS, PLACAS, furosDisponiveis, linkRef, mapaPorOsso, parafusoConv, pedeConferir, textoRef,
  type Campo, type Osso, type ParafusoConv, type PlacaConv, type Ref,
} from '../../nucleo/implantes/convencionais'
import { AVISO_DESENHO, DesenhoParafuso, DesenhoPlaca } from '../moldes/convencionais'
import { Icone } from '../icones'
import './convencionais.css'

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const num = (v: number) => String(v).replace('.', ',')

function Fonte({ r }: { r: Ref }) {
  const href = linkRef(r)
  return href ? <a href={href} target="_blank" rel="noreferrer">{textoRef(r)}</a> : <span>{textoRef(r)}</span>
}

function Valor<T>({ c, fmt }: { c: Campo<T>; fmt: (v: T) => string }) {
  if (c.valor == null) return <span className="cv-np">não publicado</span>
  return <>{fmt(c.valor)}{c.estado === 'conta' && <small> (conta)</small>}</>
}

function Linha<T>({ rot, c, fmt }: { rot: string; c: Campo<T>; fmt: (v: T) => string }) {
  return <tr>
    <th scope="row">{rot}</th>
    <td><Valor c={c} fmt={fmt} />{pedeConferir(c as Campo<unknown>) && <span className="v-conferir">conferir</span>}</td>
    <td className="cv-fonte">{c.refs.map((r, i) => <span key={i}>{i > 0 && ' · '}<Fonte r={r} /></span>)}{c.nota && <small>{c.nota}</small>}</td>
  </tr>
}

const mmF = (v: number) => `${num(v)} mm`
const lista = (v: number[]) => {
  // faixas contínuas de mesmo passo: 10–38 (2 em 2) · 40–60 (5 em 5)
  const partes: string[] = []
  let i = 0
  while (i < v.length) {
    let j = i + 1
    const passo = v[i + 1] - v[i]
    while (j < v.length - 1 && v[j + 1] - v[j] === passo) j++
    if (j < v.length && j - i >= 2) { partes.push(`${num(v[i])} a ${num(v[j])} (de ${num(passo)} em ${num(passo)})`); i = j + 1 }
    else { partes.push(num(v[i])); i++ }
  }
  return partes.join(' · ') + ' mm'
}

function OndeSeAplica({ x }: { x: PlacaConv | ParafusoConv }) {
  return <section className="cv-bloco">
    <h3>Onde se aplica</h3>
    {x.usos.length ? <ul className="cv-usos">
      {x.usos.map((u, i) => <li key={i}>
        <b>{u.osso}</b> · <span className="cv-funcao">{u.funcao.join(', ')}</span>
        <p>{u.situacao}.{u.corticais && <> <b>Corticais:</b> {u.corticais}.</>}</p>
        <small><Fonte r={u.ref} /></small>
      </li>)}
    </ul> : <p className="cv-np">Nenhuma indicação com fonte nos livros consultados.</p>}
    {x.quandoNao.length > 0 && <>
      <h3>Quando não é boa escolha</h3>
      <ul className="cv-usos nao">{x.quandoNao.map((c, i) => <li key={i}><p>{c.texto}</p><small><Fonte r={c.ref} /></small></li>)}</ul>
    </>}
  </section>
}

function DetalhePlaca({ p }: { p: PlacaConv }) {
  const opcoes = furosDisponiveis(p)
  const [n, setN] = useState(() => opcoes.includes(6) ? 6 : opcoes[Math.floor(opcoes.length / 2)] ?? 0)
  const furos = opcoes.includes(n) ? n : opcoes[0]
  const i = opcoes.indexOf(furos)
  return <article className="cv-detalhe" aria-labelledby={`t-${p.id}`}>
    <header><h2 id={`t-${p.id}`}>{p.nome}</h2><p>{p.formal}</p></header>
    {opcoes.length > 0 && <div className="cv-furos">
      <span>Furos</span>
      <button type="button" className="v-btn borda" disabled={i <= 0} onClick={() => setN(opcoes[i - 1])} aria-label="Menos furos">−</button>
      <b>{furos}</b>
      <button type="button" className="v-btn borda" disabled={i >= opcoes.length - 1} onClick={() => setN(opcoes[i + 1])} aria-label="Mais furos">+</button>
      <span className="cv-compr">Comprimento: <Valor c={p.comprimento(furos)} fmt={mmF} />{pedeConferir(p.comprimento(furos)) && <span className="v-conferir">conferir</span>}</span>
    </div>}
    <div className="cv-desenho">{opcoes.length ? <DesenhoPlaca placa={p} furos={furos} /> : <p className="cv-np">Sem desenho: número de furos, largura e espessura não publicados nas fontes consultadas.</p>}</div>
    {opcoes.length > 0 && <p className="v-nota">{AVISO_DESENHO} Escala igual para todas as placas.</p>}
    <section className="cv-bloco">
      <h3>Medidas</h3>
      <table className="cv-tabela">
        <thead><tr><th>Campo</th><th>Valor</th><th>Fonte</th></tr></thead>
        <tbody>
          <Linha rot="Espessura" c={p.espessuraMm} fmt={mmF} />
          <Linha rot="Largura" c={p.larguraMm} fmt={mmF} />
          <Linha rot="Entre furos" c={p.espacamentoMm} fmt={mmF} />
          {p.espacoCentralMm && <Linha rot="Entre os furos do meio" c={p.espacoCentralMm} fmt={mmF} />}
          {p.furoMm && <Linha rot="Comprimento do furo" c={p.furoMm} fmt={mmF} />}
          <Linha rot="Furos" c={p.furos} fmt={([a, b]) => `${a} a ${b}`} />
          {opcoes.length > 0 && <Linha rot={`Comprimento com ${furos} furos`} c={p.comprimento(furos)} fmt={mmF} />}
        </tbody>
      </table>
      <h3>Parafusos</h3>
      <ul className="cv-paraf">{p.parafusos.map((s) => <li key={s.id}><b>{parafusoConv(s.id).nome}</b> · {s.onde} · <small><Fonte r={s.ref} /></small></li>)}</ul>
    </section>
    <OndeSeAplica x={p} />
  </article>
}

function DetalheParafuso({ s }: { s: ParafusoConv }) {
  const L = s.comprimentosMm.valor ?? []
  const ex = L.find((x) => x >= 40) ?? L[L.length - 1] ?? 40
  return <article className="cv-detalhe" aria-labelledby={`t-${s.id}`}>
    <header><h2 id={`t-${s.id}`}>{s.nome}</h2><p>{s.formal}</p></header>
    <div className="cv-desenho"><DesenhoParafuso s={s} comprimentoMm={ex} /></div>
    <p className="v-nota">Exemplo de {ex} mm. Cabeça e passo da rosca esquemáticos quando a fonte não cota.</p>
    <section className="cv-bloco">
      <h3>Medidas</h3>
      <table className="cv-tabela">
        <thead><tr><th>Campo</th><th>Valor</th><th>Fonte</th></tr></thead>
        <tbody>
          <Linha rot="Diâmetro da rosca" c={s.roscaMm} fmt={mmF} />
          <Linha rot={s.grupo === 'canulado' ? 'Diâmetro da haste' : 'Diâmetro da alma'} c={s.almaMm} fmt={mmF} />
          <Linha rot="Diâmetro da cabeça" c={s.cabecaMm} fmt={mmF} />
          <Linha rot="Broca do canal de rosca" c={s.brocaRoscaMm} fmt={mmF} />
          <Linha rot="Broca de deslizamento" c={s.brocaDeslizamentoMm} fmt={mmF} />
          <Linha rot="Macho" c={s.machoMm} fmt={mmF} />
          <Linha rot="Passo da rosca" c={s.passoMm} fmt={mmF} />
          {s.fioGuiaMm && <Linha rot="Fio-guia" c={s.fioGuiaMm} fmt={mmF} />}
          {s.roscaParcialMm && <Linha rot="Rosca parcial" c={s.roscaParcialMm} fmt={(v) => v.map(num).join(' ou ') + ' mm'} />}
          <Linha rot="Comprimentos" c={s.comprimentosMm} fmt={lista} />
          <Linha rot="Chave" c={s.chave} fmt={(v) => v} />
          {s.arruelaMm && <Linha rot="Arruela" c={s.arruelaMm} fmt={mmF} />}
        </tbody>
      </table>
    </section>
    <OndeSeAplica x={s} />
  </article>
}

/** A tabela única: "parafuso 3,5: qual broca, qual macho, qual chave". */
function TabelaParafusos({ aoEscolher }: { aoEscolher: (id: string) => void }) {
  const c = (x: Campo<number>) => x.valor == null ? <span className="cv-np">—</span> : <>{num(x.valor)}{pedeConferir(x) && <sup title="conferir">*</sup>}</>
  return <section className="cv-bloco cv-rapida" aria-labelledby="t-rapida">
    <h2 id="t-rapida">Parafusos: broca, macho e chave</h2>
    <div className="cv-rolar">
      <table className="cv-tabela">
        <thead><tr><th>Parafuso</th><th>Rosca</th><th>Broca da rosca</th><th>Broca de deslizamento</th><th>Macho</th><th>Chave</th><th>Alma</th><th>Cabeça</th></tr></thead>
        <tbody>{PARAFUSOS.map((s) => <tr key={s.id}>
          <th scope="row"><button type="button" className="cv-link" onClick={() => aoEscolher(s.id)}>{s.nome}</button></th>
          <td>{c(s.roscaMm)}</td><td><b>{c(s.brocaRoscaMm)}</b></td><td>{c(s.brocaDeslizamentoMm)}</td><td>{c(s.machoMm)}</td>
          <td>{s.chave.valor}</td><td>{c(s.almaMm)}</td><td>{c(s.cabecaMm)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="v-nota">Em mm. Brocas, machos e chaves: tabela Synthes GP0644-C, p. 2, e técnica dos canulados, p. 5 e 9. — = não publicado. * conferir (fonte secundária). Abra o parafuso para ver cada fonte.</p>
  </section>
}

function MapaOssos({ osso, aoEscolher }: { osso: Osso | 'todos'; aoEscolher: (id: string) => void }) {
  const m = useMemo(mapaPorOsso, [])
  const ossos = (osso === 'todos' ? OSSOS : [osso]).filter((o) => m[o].placas.length || m[o].parafusos.length)
  return <section className="cv-bloco" aria-labelledby="t-mapa">
    <h2 id="t-mapa">Osso e fratura → implante convencional</h2>
    <div className="cv-rolar"><table className="cv-tabela cv-mapa">
      <thead><tr><th>Osso</th><th>Implante</th><th>Situação</th><th>Função</th><th>Corticais</th><th>Fonte</th></tr></thead>
      <tbody>{ossos.flatMap((o) => [...m[o].placas, ...m[o].parafusos].map(({ p, u }, i) => <tr key={o + p.id + i}>
        {i === 0 && <th scope="rowgroup" rowSpan={m[o].placas.length + m[o].parafusos.length}>{o}</th>}
        <td><button type="button" className="cv-link" onClick={() => aoEscolher(p.id)}>{p.nome}</button></td>
        <td>{u.situacao}</td><td>{u.funcao.join(', ')}</td><td>{u.corticais ?? '—'}</td><td className="cv-fonte"><Fonte r={u.ref} /></td>
      </tr>))}</tbody>
    </table></div>
  </section>
}

export function Convencionais() {
  const [busca, setBusca] = useState('')
  const [osso, setOsso] = useState<Osso | 'todos'>('todos')
  const [sel, setSel] = useState<string>('tercoTubo35')
  const casa = (x: PlacaConv | ParafusoConv) => {
    const q = sem(busca.trim())
    const okOsso = osso === 'todos' || x.usos.some((u) => u.osso === osso)
    return okOsso && (!q || sem(`${x.nome} ${x.formal} ${x.usos.map((u) => u.osso + ' ' + u.situacao).join(' ')}`).includes(q))
  }
  const placas = PLACAS.filter(casa), parafusos = PARAFUSOS.filter(casa)
  const atual = PLACAS.find((p) => p.id === sel) ?? PARAFUSOS.find((p) => p.id === sel)
  const escolher = (id: string) => { setSel(id); document.getElementById('cv-detalhe')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  return (
    <div className="v-aprender v-gl cv">
      <header className="v-topo">
        <a className="v-btn icone" href="#/" aria-label="Voltar ao início" title="Início"><Icone nome="voltar" tam={22} /></a>
        <div className="v-topo-titulo"><small>Estúdio de implantes</small><b>Convencionais</b></div>
        <div className="v-topo-meio" />
        <a className="v-btn borda" href="#/implantes"><span className="rot">Catálogo em PDF e peça 3D</span><Icone nome="seta" tam={16} /></a>
      </header>
      <div className="v-gl-busca">
        <label className="v-gl-campo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar: DCP, 1/3 de cano, reconstrução, 6,5, maléolo…" aria-label="Buscar implante convencional" />
        </label>
        <div className="v-gl-areas" role="group" aria-label="Osso">
          {(['todos', ...OSSOS] as const).map((o) => <button key={o} type="button" className={osso === o ? 'on' : ''} aria-pressed={osso === o} onClick={() => setOsso(o)}>{o === 'todos' ? 'Todos os ossos' : o}</button>)}
        </div>
      </div>
      <main className="v-ap-corpo cv-corpo">
        <nav className="cv-lista" aria-label="Implantes">
          <h2>Placas <small>{placas.length}</small></h2>
          <ul>{placas.map((p) => <li key={p.id}><button type="button" className={sel === p.id ? 'on' : ''} aria-current={sel === p.id} onClick={() => setSel(p.id)}><b>{p.nome}</b></button></li>)}</ul>
          <h2>Parafusos <small>{parafusos.length}</small></h2>
          <ul>{parafusos.map((p) => <li key={p.id}><button type="button" className={sel === p.id ? 'on' : ''} aria-current={sel === p.id} onClick={() => setSel(p.id)}><b>{p.nome}</b></button></li>)}</ul>
          {!placas.length && !parafusos.length && <p className="cv-np">Nada com esse filtro.</p>}
        </nav>
        <div className="cv-principal" id="cv-detalhe">
          {atual && ('forma' in atual ? <DetalhePlaca key={atual.id} p={atual} /> : <DetalheParafuso key={atual.id} s={atual} />)}
          <TabelaParafusos aoEscolher={escolher} />
          <MapaOssos osso={osso} aoEscolher={escolher} />
          <p className="v-nota">Implantes convencionais genéricos (padrão AO). Medidas de fabricantes diferentes podem variar: confira o catálogo do implante que o hospital tem. Fonte secundária (Wheeless) leva o selo conferir.</p>
        </div>
      </main>
    </div>
  )
}
