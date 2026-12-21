import { Suspense, lazy, useEffect, useState } from 'react'
import { Inicio } from './Inicio'
import { ROTAS, redirecionarRotaAntiga } from './areas'
import { PARAM, receberLink } from './link'
import { carregarLaudos } from './laudo/dados'

// Inicia tela e laudo em paralelo. A primeira renderização já tem as regras para exibir e exportar.
async function comLaudo<T>(rota: string, tela: Promise<T>): Promise<T> {
  const [modulo] = await Promise.all([tela, carregarLaudos(rota)])
  return modulo
}

const Atq = lazy(() => comLaudo('quadril', import('./atq/Atq')).then((m) => ({ default: m.Atq })))
const Joelho = lazy(() => comLaudo('joelho', import('./joelho/Joelho')).then((m) => ({ default: m.Joelho })))
const Placa = lazy(() => comLaudo('placa', import('./placa/Placa')).then((m) => ({ default: m.Placa })))
// O componente Fratura é comum a várias rotas, mas cada uma usa um laudo diferente.
const rotasFratura = [
  'radio-distal', 'tornozelo', 'transtrocanterica', 'colo-femur', 'diafise', 'umero-proximal',
  'clavicula', 'olecrano', 'supracondiliana', 'calcaneo', 'escafoide', 'metacarpo',
  'cora', 'acetabulo', 'ombro', 'coluna', 'pe', 'quadril-infantil',
  'quadril-adulto', 'carpo', 'blount', 'acromioclavicular', 'cotovelo', 'pe-trauma',
]
const fraturas = new Map(rotasFratura.map(rota => [
  rota, lazy(() => comLaudo(rota, import('./fraturas/Fratura')).then(m => ({ default: m.Fratura }))),
] as const))
const Trauma = lazy(() => comLaudo('placa', import('./fraturas/Trauma')).then((m) => ({ default: m.Trauma })))
const Curto = lazy(() => comLaudo('joelho', import('./joelho/Curto')).then((m) => ({ default: m.Curto })))
const Perfil = lazy(() => comLaudo('joelho-perfil', import('./joelho/Perfil')).then((m) => ({ default: m.Perfil })))
const Aprender = lazy(() => import('./aprender/Aprender').then((m) => ({ default: m.Aprender })))
const FolhaMoldes = lazy(() => import('./moldes/Folha').then((m) => ({ default: m.FolhaMoldes })))
const Hexapode = lazy(() => import('./deformidade/Hexapode').then((m) => ({ default: m.Hexapode })))
const Ossos3D = lazy(() => import('./deformidade/Ossos3D').then((m) => ({ default: m.Ossos3D })))
const Estudio = lazy(() => import('./ensino/Estudio').then((m) => ({ default: m.Estudio })))
const Convencionais = lazy(() => import('./ensino/Convencionais').then((m) => ({ default: m.Convencionais })))
const Glossario = lazy(() => import('./ensino/Glossario').then((m) => ({ default: m.Glossario })))
const Osteotomia = lazy(() => comLaudo('joelho', import('./joelho/Osteotomia')).then((m) => ({ default: m.Osteotomia })))
// "Avaliar a redução" do rádio distal (antes e depois com tala): #/radio-distal?modo=reducao
const Reducao = lazy(() => import('./reducao/Reducao').then((m) => ({ default: m.Reducao })))

const ler = () => {
  const [rota, q] = location.hash.replace(/^#\/?/, '').split('?')
  return { rota, q: new URLSearchParams(q ?? '') }
}

/** App único do planejador (v2): início em menu grande e uma tela de trabalho por módulo, por hash. */
export function Casca() {
  const [r, setR] = useState(ler)
  // link do plano (`p` no hash): o estado vai para a sessão antes de a tela abrir, e o parâmetro sai do endereço
  const [link, setLink] = useState(() => r.q.has(PARAM))
  useEffect(() => {
    const ouvir = () => {
      redirecionarRotaAntiga()
      if (ler().q.has(PARAM)) { setLink(true); void receberLink().then(() => { setR(ler()); setLink(false) }); return }
      setR(ler())
    }
    if (link) void receberLink().then(() => { setR(ler()); setLink(false) })
    addEventListener('hashchange', ouvir)
    return () => removeEventListener('hashchange', ouvir)
  }, [])
  const info = ROTAS[r.rota]
  const Fratura = fraturas.get(r.rota)
  useEffect(() => { document.title = info ? `${info.titulo} · Planejador OrtoQuestões` : 'Planejador · OrtoQuestões' }, [info])
  // folha de conferência dos moldes, fora do menu
  if (link) return <div className="v-tela"><div className="v-carregando">Abrindo o plano…</div></div>
  if (r.rota === 'moldes') return <Suspense fallback={null}><FolhaMoldes /></Suspense>
  if (!info) return <Inicio />
  return (
    <Suspense fallback={<div className="v-tela"><div className="v-carregando">Abrindo…</div></div>}>
      {r.rota === 'quadril' && <Atq key={r.q.get('caso') ?? ''} caso={r.q.get('caso') ?? undefined} />}
      {r.rota === 'joelho' && <Joelho />}
      {r.rota === 'osteotomia' && <Osteotomia />}
      {r.rota === 'joelho-curto' && <Curto />}
      {r.rota === 'joelho-perfil' && <Perfil />}
      {r.rota === 'radio-distal' && r.q.get('modo') === 'reducao' && <Reducao />}
      {!(r.rota === 'radio-distal' && r.q.get('modo') === 'reducao') && Fratura && <Fratura key={r.rota + (r.q.get('caso') ?? '')} rota={r.rota} caso={r.q.get('caso') ?? undefined} />}
      {r.rota === 'trauma' && <Trauma />}
      {r.rota === 'aprender' && <Aprender licao={r.q.get('licao') ?? undefined} />}
      {r.rota === 'hexapode' && <Hexapode />}
      {r.rota === 'atlas-3d' && <Ossos3D key={r.q.get('caso') ?? ''} caso={r.q.get('caso') === 'schatzker' ? 'schatzker' : r.q.get('caso') === 'atj' ? 'atj' : undefined} />}
      {r.rota === 'implantes' && (r.q.get('aba') === 'convencionais' ? <Convencionais /> : <Estudio />)}
      {r.rota === 'glossario' && <Glossario />}
      {r.rota === 'placa' && <Placa key={r.q.get('caso') ?? ''} caso={r.q.get('caso') ?? undefined} />}
    </Suspense>
  )
}
