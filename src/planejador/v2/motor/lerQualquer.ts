import type { Incidencia } from '../catalogo/entrega'
import { atlasParaLeitura } from './leituraIncidencia'
/**
 * "Ler um raio X qualquer": compara a radiografia escolhida com um caso modelo de cada ferramenta guiada por marcos
 * e devolve as 3 mais parecidas, com a confiança. A pessoa confirma; nada abre sozinho. Carregado só no toque
 * (import dinâmico), para o Início não levar o motor nem os casos.
 */
import { CONFIGS_FRATURA } from '../fraturas/Fratura'
import { ativo } from '../../ativos'
import { descritoresDeConfigs, type AtlasDescritor } from './atlasCasos'
import { sugerir, type Alvo } from './cliente'
import { LADO_REGIAO, MODELO_REGIAO, avaliarRegiao, tensorDeRgba } from './reconhecerRegiao'
import type { PedidoRegiao, RespostaRegiao } from './regiao.worker'

export interface Leitura { rota: string; caso?: string; confianca: number }

async function alvoDoArquivo(arq: File): Promise<Alvo> {
  const bmp = await createImageBitmap(arq)
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')!
  g.drawImage(bmp, 0, 0, W, H); bmp.close()
  return { data: g.getImageData(0, 0, W, H), k, x0: 0 }
}

// Referências para comparar o enquadramento. Os cantos delimitam a imagem toda,
// sem marcos anatômicos. Não entram nos atlas que propõem pontos ao paciente.
function referencia(rota: string, arquivo: string, w: number, h: number): AtlasDescritor {
  return {
    id: 'leitura-' + arquivo, ferramenta: rota, chave: rota, url: ativo('casos/' + arquivo), w, h,
    marcos: { inicio: { x: 0, y: 0 }, fim: { x: w, y: h } }, simetrico: false, mmPx: NaN, x0: 0, incidencia: 'ap',
  }
}

export async function lerRadiografia(arq: File, incidencia: Incidencia = 'nao-sei', rotas?: string[]): Promise<Leitura[]> {
  const referencias = [
    referencia('joelho-curto', 'joelho-real-ap-carga.jpg', 636, 900),
    referencia('joelho', 'panoramica-real-varo.jpg', 314, 1116),
  ]
  const atlas = atlasParaLeitura([...referencias, ...descritoresDeConfigs(CONFIGS_FRATURA)], incidencia)
    .filter(d => !rotas || rotas.includes(d.ferramenta.split(/[:#]/)[0]))
  if (!atlas.length) return []
  const s = await sugerir(await alvoDoArquivo(arq), atlas)
  const vistos = new Set<string>()
  return s.flatMap((x) => {
    const [rota, caso] = x.ferramenta.replace(/#\d+$/, '').split(':')
    const id = `${rota}:${caso ?? ''}`
    if (vistos.has(id)) return []
    vistos.add(id)
    return [{ rota, caso, confianca: x.confianca }]
  })
}

/** Região pela imagem: o classificador ONNX no aparelho (regiao.worker.ts). Falha (sem modelo, sem rede) devolve null. */
export async function lerRegiao(arq: File): Promise<ReturnType<typeof avaliarRegiao> | null> {
  const { REDE_BASE, REDE_LIGADA } = await import('./rede')
  if (!REDE_LIGADA) return null
  const bmp = await createImageBitmap(arq)
  const cv = document.createElement('canvas'); cv.width = cv.height = LADO_REGIAO
  const g = cv.getContext('2d')!
  const k = LADO_REGIAO / Math.max(bmp.width, bmp.height), W = Math.max(1, Math.round(bmp.width * k)), H = Math.max(1, Math.round(bmp.height * k))
  g.fillStyle = '#000'; g.fillRect(0, 0, LADO_REGIAO, LADO_REGIAO)
  g.imageSmoothingQuality = 'high'
  g.drawImage(bmp, (LADO_REGIAO - W) / 2, (LADO_REGIAO - H) / 2, W, H); bmp.close()
  const entrada = tensorDeRgba(g.getImageData(0, 0, LADO_REGIAO, LADO_REGIAO).data, LADO_REGIAO, LADO_REGIAO)
  const w = new Worker(new URL('./regiao.worker.ts', import.meta.url), { type: 'module' })
  try {
    const r = await new Promise<RespostaRegiao>((ok, erro) => {
      w.onmessage = (ev: MessageEvent<RespostaRegiao>) => ok(ev.data)
      w.onerror = (e) => erro(new Error(e.message || 'falha no classificador'))
      w.onmessageerror = () => erro(new Error('resposta ilegível'))
      const q: PedidoRegiao = { base: REDE_BASE, modelo: MODELO_REGIAO, entrada }
      w.postMessage(q, [entrada.buffer])
    })
    return r.ok ? avaliarRegiao(r.probs, r.regioes, W, H) : null
  } catch { return null } finally { w.terminate() }
}
