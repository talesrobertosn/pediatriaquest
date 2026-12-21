/**
 * Medir sozinho da ATQ no navegador: a mesma leitura de pelve AP da transtrocantérica e do colo do fêmur. Roda, juntos,
 * o motor por casos modelo da transtrocantérica (WebWorker, v2/motor/cliente.ts) e a rede de pelve no aparelho
 * (pelve-ccby-ep39, v2/motor/rede.ts), e junta as duas com o círculo clássico (nucleo/motor/pelve.ts, fundirPelve).
 * Carregado só quando a pessoa toca em Medir sozinho. Sem a rede (não carregou, demorou ou está desligada), devolve
 * null: a ATQ segue só com o detector clássico, como antes.
 */
import type { MarcoSugerido } from '../../nucleo/motor/contrato'

/** Tempo máximo da rede (a primeira vez baixa o modelo, 25 MB) e do motor por casos modelo. */
const TEMPO_MS = 90_000

const comPrazo = <T,>(p: Promise<T>): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), TEMPO_MS))])

/**
 * `img`: a radiografia inteira, já reduzida (px lidos). `semArquivo`: nome do arquivo do caso aberto, para tirá-lo
 * dos casos modelo (no caso de exemplo, o motor nunca compara a imagem com ela mesma).
 */
export async function lerPelveAtq(img: ImageData, semArquivo?: string): Promise<{ marcos: MarcoSugerido[]; ms: number } | null> {
  const t0 = performance.now()
  const [{ REDE_LIGADA, motorRede }, { refsDoLado }] = await Promise.all([import('../motor/rede'), import('../../nucleo/motor/lados')])
  if (!REDE_LIGADA) return null
  const [{ descritoresDeConfigs }, { CONFIGS_FRATURA }, { medir }] = await Promise.all([import('../motor/atlasCasos'), import('../fraturas/Fratura'), import('../motor/cliente')])
  const atlas = descritoresDeConfigs(CONFIGS_FRATURA).filter((d) => d.ferramenta === 'transtrocanterica' && !(semArquivo && d.url.endsWith(`/${semArquivo}`)))
  const ids = [...new Set(atlas.flatMap((d) => Object.keys(d.marcos)))]
  // A (cabecaA/B, diafA/B) = esquerda da imagem, como nos casos modelo da transtrocantérica
  const [r, rede] = await Promise.all([
    comPrazo(medir({ data: img, k: 1, x0: 0 }, atlas, 'nao')),
    comPrazo(motorRede(ids, 512, refsDoLado('esq', img.width, img.height)).detectar(img).then((x) => x.marcos.filter((m) => m.p))),
  ])
  if (!rede) return null
  // sem os casos modelo (não carregaram): a rede sozinha, nunca "alta" (como no Medir sozinho dos outros módulos)
  if (!r) return { marcos: rede.map((m) => ({ ...m, confianca: Math.min(m.confianca, 0.59) })), ms: Math.round(performance.now() - t0) }
  const [{ fundirPelve }, { paraVisao }, { deRGBA }] = await Promise.all([import('../../nucleo/motor/pelve'), import('../../nucleo/motor/cabeca'), import('../../nucleo/motor/cinza')])
  const marcos = fundirPelve(paraVisao(deRGBA(img.data, img.width, img.height)), r.marcos, rede, {}, r.diag)
  return { marcos, ms: Math.round(performance.now() - t0) }
}
