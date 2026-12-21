/**
 * Glossário da v2: busca (ignora acentos) e cartões curtos. Junta os verbetes do planejador (casca/verbetes.ts)
 * com a ajuda das medidas do PC (docs/planejador/conteudo/ajuda/*.json): uma frase à vista, o resto recolhido,
 * selo "conferir" no texto que o Tales ainda não revisou e atalho para a tela onde a medida é feita.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { GLOSSARIO } from '../../casca/verbetes'
import { precisaConferir, referenciaAjuda, TEXTOS_AJUDA } from '../textosAjuda'
import { bloquearFaixaDaAjuda } from '../laudo/referencias'
import { Icone } from '../icones'

/** nome de cada arquivo da ajuda e a tela da v2 que mede aquilo (quando já existe) */
const FONTE: Record<string, { nome: string; rota?: string }> = {
  calcaneo: { nome: 'Calcâneo', rota: 'calcaneo' }, clavicula: { nome: 'Clavícula', rota: 'clavicula' }, 'colo-do-femur': { nome: 'Colo do fêmur', rota: 'colo-femur' },
  'diafises-haste': { nome: 'Diáfises', rota: 'diafise' }, escafoide: { nome: 'Escafoide', rota: 'escafoide' }, 'metacarpos-falanges': { nome: 'Mão', rota: 'metacarpo' }, olecrano: { nome: 'Olécrano', rota: 'olecrano' },
  'planalto-tibial': { nome: 'Planalto tibial', rota: 'placa' }, 'radio-distal': { nome: 'Rádio distal', rota: 'radio-distal' },
  'supracondiliana-infantil': { nome: 'Supracondiliana', rota: 'supracondiliana' }, tornozelo: { nome: 'Tornozelo', rota: 'tornozelo' },
  transtrocanterica: { nome: 'Transtrocantérica', rota: 'transtrocanterica' }, 'umero-distal': { nome: 'Úmero distal' }, 'umero-proximal': { nome: 'Úmero proximal', rota: 'umero-proximal' },
  'acetabulo-pelve': { nome: 'Acetábulo e pelve', rota: 'acetabulo' }, ombro: { nome: 'Ombro', rota: 'ombro' },
  pe: { nome: 'Pé com carga', rota: 'pe' }, 'quadril-infantil': { nome: 'Quadril infantil', rota: 'quadril-infantil' },
  'quadril-adulto': { nome: 'Quadril adulto', rota: 'quadril-adulto' }, carpo: { nome: 'Carpo', rota: 'carpo' }, blount: { nome: 'Blount', rota: 'blount' }, coluna: { nome: 'Coluna', rota: 'coluna' },
  acromioclavicular: { nome: 'Acromioclavicular', rota: 'acromioclavicular' }, cotovelo: { nome: 'Cotovelo', rota: 'cotovelo' }, 'pe-trauma': { nome: 'Pé: trauma', rota: 'pe-trauma' },
}
type Area = 'Quadril' | 'Joelho e eixo' | 'Fraturas' | 'Imagem e medida'
const AREAS: Area[] = ['Quadril', 'Joelho e eixo', 'Fraturas', 'Imagem e medida']

interface Cartao { id: string; termo: string; sigla?: string; area: Area; onde?: string; frase: string; resto?: string; como?: string; ref?: string; fonte?: string; armadilha?: string; conferir?: boolean; rota?: string }

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** primeira frase à vista, o resto recolhido */
function partir(t: string): [string, string] {
  const i = t.search(/\.\s/)
  return i > 0 ? [t.slice(0, i + 1), t.slice(i + 2)] : [t, '']
}

const CARTOES: Cartao[] = [
  ...GLOSSARIO.map((v): Cartao => {
    const [frase, resto] = partir(v.texto)
    return { id: `g-${v.termo}`, termo: v.termo, sigla: v.sigla, area: v.area === 'Trauma' ? 'Fraturas' : v.area, frase, resto, fonte: v.ref }
  }),
  ...Object.entries(TEXTOS_AJUDA).flatMap(([arq, itens]) => {
    const f = FONTE[arq] ?? { nome: arq }
    return itens.map((x): Cartao => {
      const r = bloquearFaixaDaAjuda(x.id, x.nome) ? null : x.referencia
      return {
        id: `a-${arq}-${x.id}`, termo: x.nome, sigla: x.sigla || undefined, area: arq === 'quadril-infantil' || arq === 'quadril-adulto' ? 'Quadril' : arq === 'blount' ? 'Joelho e eixo' : 'Fraturas', onde: f.nome, frase: x.oQueE, como: x.comoMarcar,
        ref: r?.texto, fonte: r?.fonte, armadilha: x.armadilha ?? undefined, conferir: precisaConferir(x), rota: f.rota,
      }
    })
  }),
].sort((a, b) => a.termo.localeCompare(b.termo, 'pt-BR'))

/** Índice leve para a busca rápida do Início (carregado só quando a pessoa usa a busca). */
export const VERBETES_BUSCA = CARTOES.map((c) => ({ id: c.id, termo: c.termo, sigla: c.sigla, onde: c.onde, frase: c.frase }))

export function Glossario() {
  const [busca, setBusca] = useState(() => new URLSearchParams(location.hash.split('?')[1] ?? '').get('q') ?? '')
  const [area, setArea] = useState<Area | 'todas'>('todas')
  const [aberto, setAberto] = useState<string | null>(null)
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => { if (matchMedia('(min-width: 861px)').matches) campo.current?.focus() }, [])
  const lista = useMemo(() => {
    const q = sem(busca.trim())
    return CARTOES.filter((c) => (area === 'todas' || c.area === area) && (!q || sem(`${c.termo} ${c.sigla ?? ''} ${c.onde ?? ''} ${c.frase} ${c.resto ?? ''} ${c.como ?? ''}`).includes(q)))
  }, [busca, area])
  return (
    <div className="v-aprender v-gl">
      <header className="v-topo">
        <a className="v-btn icone" href="#/" aria-label="Voltar ao início" title="Início"><Icone nome="voltar" tam={22} /></a>
        <div className="v-topo-titulo"><small>Ensino</small><b>Glossário</b></div>
        <div className="v-topo-meio" />
        <a className="v-btn borda" href="#/aprender"><span className="rot">Aprender a ATQ</span><Icone nome="seta" tam={16} /></a>
      </header>
      <div className="v-gl-busca">
        <label className="v-gl-campo">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input ref={campo} type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar medida, sigla ou região…" aria-label="Buscar no glossário" />
        </label>
        <div className="v-gl-areas" role="group" aria-label="Área">
          {(['todas', ...AREAS] as const).map((a) => <button key={a} type="button" className={area === a ? 'on' : ''} aria-pressed={area === a} onClick={() => setArea(a)}>{a === 'todas' ? 'Tudo' : a}</button>)}
        </div>
      </div>
      <main className="v-ap-corpo v-gl-corpo">
        <p className="v-gl-conta" aria-live="polite">{lista.length} {lista.length === 1 ? 'termo' : 'termos'}</p>
        <div className="v-gl-grade">
          {lista.map((c) => {
            const mais = !!(c.resto || c.como || c.ref || c.armadilha)
            const on = aberto === c.id
            return (
              <article key={c.id} className={`v-gl-cartao${on ? ' on' : ''}`}>
                <header>
                  <h2>{c.termo}{c.sigla && <abbr>{c.sigla}</abbr>}</h2>
                  <span className="v-gl-onde">{c.onde ?? c.area}{c.conferir && <span className="v-conferir" title="Confira a referência e a marcação">conferir</span>}</span>
                </header>
                <p>{c.frase}</p>
                {c.onde && <p className="fonte">{referenciaAjuda({ texto: c.ref ?? '', fonte: c.fonte })}</p>}
                {on && <div className="v-gl-mais">
                  {c.resto && <p>{c.resto}</p>}
                  {c.como && <p><b>Como marcar</b><br />{c.como}</p>}
                  {c.armadilha && <p className="arm"><b>Atenção</b><br />{c.armadilha}</p>}
                  {!c.onde && c.fonte && <p className="fonte">{c.fonte}</p>}
                </div>}
                {(mais || c.rota) && <footer>
                  {mais && <button type="button" onClick={() => setAberto(on ? null : c.id)} aria-expanded={on}>{on ? 'Menos' : 'Mais'}</button>}
                  {c.rota && <a href={`#/${c.rota}`}>Medir<Icone nome="seta" tam={15} /></a>}
                </footer>}
              </article>
            )
          })}
        </div>
        {!lista.length && <p className="v-gl-vazio">Nada com “{busca}”. Tente a sigla ou outra palavra.</p>}
      </main>
    </div>
  )
}
