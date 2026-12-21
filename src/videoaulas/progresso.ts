/**
 * Progresso nos vídeos e os pedidos de "Avise-me".
 *
 * Desde 01/12/2026 sobem para a conta (tipo 'videos' de progresso_usuario, migração 20261201120000_videos_na_conta):
 * a pessoa para no celular e continua no computador. Para não chamar o banco a cada 5 segundos de vídeo, são duas
 * chaves:
 * - `videoaulas:progresso`, só deste aparelho, gravada a cada 5 s enquanto o vídeo toca (o "Continuar de 12:34");
 * - `videos`, a sincronizada, com um item por vídeo (`p.<slug>`) e um com os pedidos de aviso (`avisos`). O ponto
 *   sobe para ela ao pausar, ao terminar um capítulo, ao sair da página e a cada 2 minutos tocando.
 * Na leitura, vale o mais recente de cada vídeo (pelo `em`), com os capítulos vistos dos dois somados.
 * As respostas às questões do capítulo não ficam aqui: entram no histórico de respostas do site.
 */
import { useMemo } from 'react'
import { usarArmazenado } from '../estado/usarArmazenado'
import { gravar, ler } from '../estado/armazenamento'
import { capituloEm, type Aula } from './catalogo'
import { CHAVE_VIDEOS, listaDeAvisos, type DadosVideos } from './avisos'
import { CHAVE_PROGRESSO_LOCAL as CHAVE_PROGRESSO, PROGRESSO_VAZIO, ehProgresso, juntarProgresso, mapaJunto, type MapaProgresso, type ProgressoAula } from './progressoLeve'

export { CHAVE_VIDEOS, listaDeAvisos, type DadosVideos } from './avisos'
export { CHAVE_PROGRESSO_LOCAL as CHAVE_PROGRESSO, PROGRESSO_VAZIO, juntarProgresso, mapaJunto, type MapaProgresso, type ProgressoAula } from './progressoLeve'

function lerDadosVideos(): DadosVideos {
  const d = ler<DadosVideos | null>(CHAVE_VIDEOS, null)
  return d && typeof d === 'object' && !Array.isArray(d) ? d : {}
}

/** Sobe o ponto de um vídeo para a conta (só quando mudou de verdade: capítulo visto ou mais de 20 s de diferença). */
export function publicarProgresso(slug: string, p: ProgressoAula | undefined) {
  if (!p) return
  const dados = lerDadosVideos()
  const atual = dados[`p.${slug}`]
  if (ehProgresso(atual) && atual.vistos.length === p.vistos.length && Math.abs(atual.t - p.t) < 20 && atual.em >= p.em - 120_000) return
  const junto = juntarProgresso(ehProgresso(atual) ? atual : undefined, p)!
  gravar(CHAVE_VIDEOS, { ...dados, [`p.${slug}`]: { t: junto.t, vistos: junto.vistos, em: junto.em } })
}

/** O progresso de todos os vídeos (deste aparelho e da conta) e a função que grava o deste aparelho. */
export function usarProgressoVideoaulas() {
  const [local, definirLocal] = usarArmazenado<MapaProgresso>(CHAVE_PROGRESSO, {})
  const [conta] = usarArmazenado<DadosVideos>(CHAVE_VIDEOS, {})
  const mapa = useMemo(() => mapaJunto(local ?? {}, conta ?? {}), [local, conta])
  return [mapa, definirLocal] as const
}

/** Os pedidos de "Avise-me" (chaves `fila-<n>`), sincronizados com a conta. */
export function usarAvisos() {
  const [dados, definirDados] = usarArmazenado<DadosVideos>(CHAVE_VIDEOS, {})
  const lista = useMemo(() => listaDeAvisos(dados), [dados])
  const definir = (proximo: string[] | ((anterior: string[]) => string[])) => {
    definirDados((d) => {
      const antes = listaDeAvisos(d)
      const nova = typeof proximo === 'function' ? proximo(antes) : proximo
      return { ...(d ?? {}), avisos: { lista: [...new Set(nova)].slice(0, 200), em: Date.now() } }
    })
  }
  return [lista, definir] as const
}

/**
 * Novo progresso depois de assistir até `t`. O capítulo vira "visto" quando a pessoa chega a 90% dele assistindo
 * (passar pulando pelo trilho não conta: quem chama só passa `assistindo` com o vídeo tocando).
 */
export function avancar(anterior: ProgressoAula | undefined, aula: Aula, t: number, assistindo: boolean, agora = Date.now()): ProgressoAula {
  const base = anterior ?? PROGRESSO_VAZIO
  let vistos = base.vistos
  if (assistindo) {
    const c = capituloEm(aula, t)
    const passou = aula.capitulos.filter((k) => !k.emProducao && (k === c ? t >= k.inicio + k.duracao * 0.9 : false))
    const novos = passou.map((k) => k.n).filter((n) => !vistos.includes(n))
    if (novos.length) vistos = [...vistos, ...novos].sort((a, b) => a - b)
  }
  return { t: Math.round(t * 10) / 10, vistos, em: agora }
}

/** O vídeo assistido por último (para "Continuar assistindo"), se houver algum começado. */
export function ultimaAssistida(mapa: MapaProgresso = mapaJunto(ler<MapaProgresso>(CHAVE_PROGRESSO, {}), lerDadosVideos())): [string, ProgressoAula] | null {
  const lista = Object.entries(mapa).filter(([, p]) => p.t > 5 || p.vistos.length).sort((a, b) => b[1].em - a[1].em)
  return lista[0] ?? null
}

/** Fração assistida do vídeo (capítulos vistos pela duração), de 0 a 1. */
export function fracaoVista(aula: Aula, p?: ProgressoAula): number {
  if (!p) return 0
  const total = aula.capitulos.reduce((s, c) => s + c.duracao, 0)
  const visto = aula.capitulos.filter((c) => p.vistos.includes(c.n)).reduce((s, c) => s + c.duracao, 0)
  return total ? Math.min(1, Math.max(visto, p.t) / total) : 0
}
