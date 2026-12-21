/**
 * Provedor "Rede no aparelho" do Medir sozinho: um modelo ONNX rodando no próprio navegador (onnxruntime-web num
 * WebWorker, rede.worker.ts), no contrato MotorMarcos de nucleo/motor/contrato.ts. A imagem não sai do aparelho.
 *
 * LIGADO no site (15/12/2026): a rede de pelve U-Net treinada no PC só com imagens CC BY/CC0 (release
 * planejador-modelo-pelve-ccby-v1). O modelo e o onnxruntime-web saem do próprio domínio, em
 * /planejamento-cirurgico/modelos/ (o workflow de publicação baixa o modelo da release e confere o SHA-256; o
 * vite.planejador.config.ts copia o onnxruntime-web): nada disso fica no git. O worker só nasce quando a pessoa toca
 * em Medir sozinho numa pelve AP; se o modelo não carregar, o Medir sozinho segue só com o motor clássico.
 * Em desenvolvimento, só com VITE_REDE_LOCAL=1 e REDE_PASTA (docs/planejador/IA-AVALIACAO.md).
 */
import type { Vec } from '../../nucleo/geometria'
import type { MotorMarcos } from '../../nucleo/motor/contrato'
import { marcosDaRede } from '../../nucleo/motor/rede'
import type { PedidoRede, RespostaRede } from './rede.worker'

/** Rede dentro do Medir sozinho: no site publicado; em desenvolvimento, só com a pasta local do modelo. */
export const REDE_LIGADA: boolean = import.meta.env.PROD || (import.meta.env.DEV && import.meta.env.VITE_REDE_LOCAL === '1')
/** O painel separado "Rede no aparelho · experimental" (useRede.tsx): só em desenvolvimento local. */
export const REDE_PAINEL: boolean = import.meta.env.DEV && import.meta.env.VITE_REDE_LOCAL === '1' &&
  typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)

export const REDE_BASE = `${import.meta.env.BASE_URL}modelos/`
/** Nome do arquivo do modelo (o mesmo da release; o workflow confere o SHA-256 dele) */
export const REDE_ARQUIVO = 'pelve-ccby-ep39.int8.onnx'
export const REDE_VERSAO = 'pelve-ccby-ep39 (U-Net, int8, CC BY/CC0)'

let trabalhador: Worker | null = null
let proximo = 1
const pendentes = new Map<number, { ok: (r: RespostaRede) => void; erro: (e: Error) => void }>()

/** Id que o worker usa quando não sabe a qual pedido a falha pertence (ex.: mensagem que não decodificou). */
export const ID_FALHA_GERAL = -1

function worker(): Worker {
  if (trabalhador) return trabalhador
  const atual = new Worker(new URL('./rede.worker.ts', import.meta.url), { type: 'module' })
  trabalhador = atual
  const falhar = (mensagem: string) => {
    if (trabalhador !== atual) return // evento tardio de um worker já encerrado: não afeta o substituto
    for (const p of pendentes.values()) p.erro(new Error(mensagem))
    pendentes.clear(); atual.terminate(); trabalhador = null
  }
  atual.onmessage = (ev: MessageEvent<RespostaRede>) => {
    if (trabalhador !== atual) return
    if (ev.data?.id === ID_FALHA_GERAL) { falhar(ev.data.erro ?? 'falha na rede'); return }
    const p = pendentes.get(ev.data?.id)
    if (!p) return
    pendentes.delete(ev.data.id)
    if (ev.data.ok) p.ok(ev.data)
    else p.erro(new Error(ev.data.erro ?? 'A rede não respondeu.'))
  }
  atual.onerror = (e) => falhar(e.message || 'falha na rede')
  atual.onmessageerror = () => falhar('Não foi possível ler a resposta da rede. Tente novamente.')
  return atual
}

/** Manda a imagem ao worker. Falha ao criar o worker ou no envio vira promessa rejeitada, nunca exceção solta. */
export function pedirRede(img: ImageData, lado = 512): Promise<RespostaRede> {
  const id = proximo++
  return new Promise<RespostaRede>((ok, erro) => {
    pendentes.set(id, { ok, erro })
    try {
      const rgba = new Uint8ClampedArray(img.data)
      const q: PedidoRede = { id, base: REDE_BASE, modelo: REDE_ARQUIVO, rgba, w: img.width, h: img.height, lado }
      worker().postMessage(q, [rgba.buffer])
    } catch (e) {
      pendentes.delete(id)
      erro(e instanceof Error ? e : new Error(String(e)))
    }
  })
}

/** Motor de marcos pela rede. `ids`: os marcos que o caso usa (os outros são ignorados). */
export function motorRede(ids: string[], lado = 512, refs?: { A?: Vec; C?: Vec; DA?: Vec; DC?: Vec }): MotorMarcos {
  return {
    ferramenta: 'pelve-ap-eixo-diafise',
    versao: REDE_VERSAO,
    async detectar(img, dica) {
      if (!REDE_LIGADA) throw new Error('A rede no aparelho está desligada neste ambiente.')
      const r = await pedirRede(img, lado)
      if (!r.ok || !r.logits || !r.dims || r.dims.length !== 4) throw new Error(r.erro ?? 'A rede não respondeu.')
      const [, c, h, w] = r.dims
      // saída `pontos` [1, K, h, w]: opcional (sem ela a cabeça sai só pela mancha)
      const pontos = r.pontos && r.dimsPontos?.length === 4 ? { dados: r.pontos, k: r.dimsPontos[1], h: r.dimsPontos[2], w: r.dimsPontos[3] } : null
      return { marcos: marcosDaRede({ logits: r.logits, c, h, w }, img.width, img.height, ids, undefined, { pontos, mmPx: dica?.mmPx, refs }), ms: r.ms ?? 0,
        avisos: ['Rede de pelve AP: propõe o eixo da diáfise e a cabeça, com abstenção.'] }
    },
  }
}
