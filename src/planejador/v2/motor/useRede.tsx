/**
 * Painel do provedor "Rede no aparelho" (experimental, só em desenvolvimento local: ver rede.ts). No site, a rede
 * entra direto no Medir sozinho (MedirSozinho.tsx, junção em nucleo/motor/pelve.ts). Mesmo espírito do
 * useRoma do Codex: a rede só SUGERE; cada ponto aparece tracejado, um de cada vez, e só entra no plano quando a
 * pessoa toca "Usar este ponto" (um passo de desfazer por ponto). Nunca aplica nada sozinha.
 */
import { useRef, useState, type ReactNode } from 'react'
import type { Vec } from '../../nucleo/geometria'
import type { MarcoSugerido } from '../../nucleo/motor/contrato'
import { REDE_PAINEL, REDE_VERSAO, motorRede } from './rede'
import type { RecorteRede } from './incidencias'

/** Marcos que a rede sabe propor hoje (o eixo da diáfise e a cabeça femoral na pelve AP). */
const DA_REDE = ['diafA', 'diafB', 'diafCA', 'diafCB', 'cabecaA', 'cabecaB', 'cabecaCA', 'cabecaCB']

export interface PropsRede {
  imagens: { url: string; x: number; w: number; h: number }[]
  largura: number
  altura: number
  ids: string[]
  p: Record<string, Vec>
  nomeDe: (id: string) => string
  /** substitui os marcos num passo só de desfazer */
  aplicar: (novos: Record<string, Vec>) => void
  irPara: (id: string) => void
  ligado: boolean
  /** a vista AP que a rede lê (vistaDaRede); sem ela, a rede fica desligada e mostra `motivo` */
  recorte?: RecorteRede
  motivo?: string
}

type RefsCabeca = { A?: Vec; C?: Vec; DA?: Vec; DC?: Vec }
type Alvo = { data: ImageData; k: number }
/**
 * Uma leitura da rede: só com o recorte AP; sem ele não carrega a imagem nem chama a rede (devolve null).
 * Os pontos voltam em px da imagem inteira (somando o deslocamento do recorte).
 */
export async function lerRede(dep: { alvoDaVista: (imagens: PropsRede['imagens'], x0: number, w: number, h: number) => Promise<Alvo>; detectar: (ids: string[], img: ImageData, refs: RefsCabeca) => Promise<{ marcos: MarcoSugerido[]; ms: number }> },
  imagens: PropsRede['imagens'], recorte: RecorteRede | undefined, ids: string[], p: Record<string, Vec> = {}): Promise<{ marcos: MarcoSugerido[]; ms: number } | null> {
  if (!recorte || !ids.length) return null
  const alvo = await dep.alvoDaVista(imagens, recorte.x0, recorte.w, recorte.h)
  // onde estão os marcos da cabeça (px da imagem inteira → px da imagem lida): diz de que lado cada conjunto de IDs está
  const meio = (a?: Vec, b?: Vec): Vec | undefined => a && b ? { x: ((a.x + b.x) / 2 - recorte.x0) * alvo.k, y: ((a.y + b.y) / 2) * alvo.k } : undefined
  const r = await dep.detectar(ids, alvo.data, { A: meio(p.cabecaA, p.cabecaB), C: meio(p.cabecaCA, p.cabecaCB), DA: meio(p.diafA, p.diafB), DC: meio(p.diafCA, p.diafCB) })
  return { ms: r.ms, marcos: r.marcos.filter((m) => m.p).map((m) => ({ ...m, p: { x: m.p!.x / alvo.k + recorte.x0, y: m.p!.y / alvo.k } })) }
}

export function useRede(pr: PropsRede) {
  const [fila, setFila] = useState<MarcoSugerido[]>([])
  const [estado, setEstado] = useState<'' | 'lendo' | 'pronto'>('')
  const [msg, setMsg] = useState('')
  const geracao = useRef(0)
  const ids = pr.ids.filter((k) => DA_REDE.includes(k))
  // só na pelve AP (o caso tem a cabeça femoral): é onde a rede foi avaliada
  const pelve = REDE_PAINEL && pr.ligado && ids.length > 0 && pr.ids.some((k) => k.startsWith('cabeca'))
  // e só com a vista AP declarada (recorte); senão o bloco mostra o motivo e não há botão
  const ativo = pelve && !!pr.recorte

  const ler = async () => {
    const g = ++geracao.current
    setEstado('lendo'); setMsg(''); setFila([])
    try {
      const { alvoDaVista } = await import('./cliente')
      const r = await lerRede({ alvoDaVista, detectar: (q, img, refs) => motorRede(q, 512, refs).detectar(img) }, pr.imagens, pr.recorte, ids, pr.p)
      if (g !== geracao.current) return
      if (!r) { setEstado(''); return }
      const sugeridos = r.marcos
      setFila(sugeridos); setEstado('pronto')
      setMsg(sugeridos.length ? `${sugeridos.length} sugestão(ões) em ${(r.ms / 1000).toFixed(1).replace('.', ',')} s.` : 'A rede não propôs nada nesta imagem (abstenção).')
      if (sugeridos[0]) pr.irPara(sugeridos[0].id)
    } catch (e) {
      if (g !== geracao.current) return
      setEstado(''); setMsg(`Não consegui rodar a rede: ${(e as Error).message}`)
    }
  }
  const atual = ativo ? fila[0] : undefined
  const seguir = (usar: boolean) => {
    if (!atual) return
    if (usar) pr.aplicar({ ...pr.p, [atual.id]: atual.p! })
    const resto = fila.slice(1)
    setFila(resto)
    if (resto[0]) pr.irPara(resto[0].id)
    else setEstado('')
  }

  const bloco: ReactNode = pelve && !ativo ? <div className="v-auto v-medir" aria-live="polite">
    <b>Rede no aparelho · experimental</b>
    <p className="v-nota">{pr.motivo ?? 'Desligada: a rede só lê a pelve em AP.'}</p>
  </div> : ativo ? <div className="v-auto v-medir" aria-live="polite">
    <b>Rede no aparelho · experimental</b>
    {estado === 'lendo' ? <>
      <p className="v-nota">Rodando a rede neste computador…</p>
      <button type="button" className="v-btn borda" onClick={() => { geracao.current++; setEstado('') }}>Cancelar</button>
    </> : atual ? <>
      <p className="v-nota"><b>{pr.nomeDe(atual.id)}</b> · {Math.round(atual.confianca * 100)}%. {atual.motivo}</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="v-btn verde" style={{ flex: 1 }} onClick={() => seguir(true)}>Usar este ponto</button>
        <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={() => seguir(false)}>Pular</button>
      </div>
      <button type="button" className="v-btn borda" onClick={() => { setFila([]); setEstado('') }}>Fechar sugestões</button>
    </> : <>
      <p className="v-nota">O eixo da diáfise e a cabeça femoral, quando a rede tem certeza. Roda no navegador; a imagem não sai daqui. Cada ponto pede a sua confirmação.</p>
      <button type="button" className="v-btn borda" onClick={() => void ler()}>Ler com a rede</button>
    </>}
    {msg && <p className="v-nota">{msg}</p>}
    <p className="v-nota" style={{ fontSize: 12 }}>{REDE_VERSAO}</p>
  </div> : null

  /** O ponto sugerido em foco, tracejado em roxo (cor diferente da prévia do motor por atlas). */
  const previa = (k: number): ReactNode => atual?.p ? <g style={{ pointerEvents: 'none' }}>
    <circle cx={atual.p.x} cy={atual.p.y} r={12 * k} fill="#9b7bff" fillOpacity={0.2} stroke="#9b7bff" strokeWidth={2 * k} strokeDasharray={`${5 * k} ${4 * k}`} />
    <circle cx={atual.p.x} cy={atual.p.y} r={2.6 * k} fill="#9b7bff" />
  </g> : null

  return { bloco, previa }
}
