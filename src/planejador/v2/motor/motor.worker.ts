/// <reference lib="webworker" />
/**
 * WebWorker do "Medir sozinho": carrega os atlas (imagens dos casos), prepara e roda o motor por atlas sem travar
 * a tela. Carregado sob demanda, só no primeiro toque no botão (chunk próprio).
 */
import { deRGBA, preparar, type Preparada } from '../../nucleo/motor/cinza'
import { detectarPorAtlas, prepararAtlas, type AtlasPronto } from '../../nucleo/motor/atlas'
import { sugerirFerramenta } from '../../nucleo/motor/classificar'
import { detectarHalux } from '../../nucleo/motor/halux'
import type { AtlasDescritor } from './atlasCasos'

export interface AlvoMsg { w: number; h: number; data: Uint8ClampedArray }
export type PedidoMotor =
  | { tipo: 'medir'; id: number; alvo: AlvoMsg; atlas: AtlasDescritor[]; espelho: 'livre' | 'nao' | 'sim' }
  | { tipo: 'sugerir'; id: number; alvo: AlvoMsg; atlas: AtlasDescritor[] }
  /** pé AP: o motor do hálux (pelas corticais, sem atlas) */
  | { tipo: 'halux'; id: number; alvo: AlvoMsg }

const MAX = 1024
const prontos = new Map<string, Promise<AtlasPronto>>()

async function carregarAtlas(d: AtlasDescritor): Promise<AtlasPronto> {
  const r = await fetch(d.url)
  if (!r.ok) throw new Error(`atlas ${d.id}: ${r.status}`)
  const bmp = await createImageBitmap(await r.blob())
  const k = Math.min(1, MAX / Math.max(d.w, d.h)), W = Math.round(d.w * k), H = Math.round(d.h * k)
  const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d')!
  g.drawImage(bmp, 0, 0, W, H)
  bmp.close()
  const cinza = deRGBA(g.getImageData(0, 0, W, H).data, W, H)
  const marcos = Object.fromEntries(Object.entries(d.marcos).map(([id, p]) => [id, { x: p.x * k, y: p.y * k }]))
  return prepararAtlas(d.id, d.ferramenta, cinza, marcos)
}
const atlasPronto = (d: AtlasDescritor) => {
  if (!prontos.has(d.id)) prontos.set(d.id, carregarAtlas(d).catch((e) => { prontos.delete(d.id); throw e }))
  return prontos.get(d.id)!
}
const prepararAlvo = (a: AlvoMsg): Preparada => preparar(deRGBA(a.data, a.w, a.h))

self.onmessage = async (ev: MessageEvent<PedidoMotor>) => {
  const q = ev.data
  try {
    if (q.tipo === 'halux') {
      const { analise: _a, realce: _r, ...r } = detectarHalux(deRGBA(q.alvo.data, q.alvo.w, q.alvo.h))
      self.postMessage({ id: q.id, ok: true, resultado: r })
      return
    }
    const atlas = (await Promise.allSettled(q.atlas.map(atlasPronto))).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    if (!atlas.length) throw new Error('Não consegui carregar os casos modelo.')
    const alvo = prepararAlvo(q.alvo)
    if (q.tipo === 'medir') self.postMessage({ id: q.id, ok: true, resultado: detectarPorAtlas(alvo, atlas, { espelho: q.espelho }) })
    else self.postMessage({ id: q.id, ok: true, resultado: sugerirFerramenta(alvo, atlas) })
  } catch (e) {
    self.postMessage({ id: q.id, ok: false, erro: (e as Error).message })
  }
}
