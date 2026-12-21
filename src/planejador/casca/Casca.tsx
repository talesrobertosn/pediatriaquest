import { Suspense, lazy, useEffect, useState } from 'react'
import { BotaoAjuda } from './Ajuda'
import { Marca } from './Marca'
import { Inicio } from './Inicio'
import { Protecao } from './Protecao'
import { Glossario } from './Glossario'
import { MODULOS, marcarVisto, moduloDaAba, moduloDaRota } from './rotas'
import type { Aba } from '../modulos/Modulos'
import { AvisoCelular, FolhaPainel, useDicaAbas } from './Movel'

const App = lazy(() => import('../ui/App').then((m) => ({ default: m.App })))
const Modulos = lazy(() => import('../modulos/Modulos').then((m) => ({ default: m.Modulos })))
const Aprender = lazy(() => import('../aprender/Aprender').then((m) => ({ default: m.Aprender })))
const Estudio = lazy(() => import('../estudio/Estudio').then((m) => ({ default: m.Estudio })))

const ULTIMA = 'oq-sp-ultima-rota'
const rotaAtual = () => location.hash.replace(/^#\/?/, '').split('?')[0]

/** Roteamento por hash (#/quadril, #/joelho...), como o resto do OrtoQuestões. */
export function Casca() {
  const [rota, setRota] = useState(rotaAtual)
  useEffect(() => {
    const ouvir = () => setRota(rotaAtual())
    window.addEventListener('hashchange', ouvir)
    return () => window.removeEventListener('hashchange', ouvir)
  }, [])
  const modulo = moduloDaRota(rota)
  useEffect(() => {
    document.title = modulo ? `${modulo.titulo} · OrtoQuestões Surgical Planner` : rota === 'glossario' ? 'Glossário · OrtoQuestões Surgical Planner' : 'OrtoQuestões Surgical Planner'
    document.documentElement.classList.toggle('sp-trabalho', !!modulo)
    if (modulo) try { localStorage.setItem(ULTIMA, modulo.rota) } catch { /* armazenamento cheio ou bloqueado */ }
    if (modulo) marcarVisto(modulo.rota)
    window.scrollTo(0, 0)
  }, [modulo, rota])

  useDicaAbas(rota)

  if (rota === 'glossario') return <><Glossario /><AvisoCelular /></>
  if (!modulo) return <><Inicio ultima={lerUltima()} /><AvisoCelular /></>
  const folhas = modulo.rota === 'quadril' ? [{ id: 'esq', rotulo: 'Passos' }, { id: 'dir', rotulo: 'Medidas' }]
    : modulo.aba ? [{ id: 'painel', rotulo: 'Painel e medidas' }] : []
  const marca = <><Marca modulo={modulo.titulo} /><BotaoAjuda rota={modulo.rota} /></>
  return (
    <Protecao chave={modulo.rota}>
    <Suspense fallback={<div className="sp-carregando" role="status">Carregando {modulo.titulo.toLowerCase()}…</div>}>
      {modulo.rota === 'quadril' && <App marca={marca} />}
      {modulo.rota === 'aprender' && <Aprender marca={marca} />}
      {modulo.rota === 'implantes' && <Estudio marca={marca} />}
      {modulo.aba && <Modulos aba={modulo.aba} marca={marca} aoTrocar={(a: Aba) => { location.hash = `#/${moduloDaAba(a)!.rota}` }} />}
    </Suspense>
    {folhas.length > 0 && <FolhaPainel chave={modulo.rota} folhas={folhas} />}
    <AvisoCelular />
    </Protecao>
  )
}

function lerUltima() {
  try {
    const r = localStorage.getItem(ULTIMA)
    return r && MODULOS.some((m) => m.rota === r) ? r : null
  } catch { return null }
}
