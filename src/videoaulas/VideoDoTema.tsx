import { useMemo } from 'react'
import ligacoes from './dados/ligacoes.json'
import { href } from '../util/rotas'
import { usarArmazenado } from '../estado/usarArmazenado'
import { CHAVE_PROGRESSO_LOCAL, CHAVE_VIDEOS, mapaJunto, type DadosVideos, type MapaProgresso } from './progressoLeve'
import '../estilos/componentes/VideoDoTema.css'

/**
 * "Vídeo do tema" (pedido do Tales, 30/11/2026): a questão, o Treinar, o Cronograma e o Início indicam o vídeo que
 * explica o assunto, como apoio ao comentário e ao livro (nunca como "aula"). Usa só o mapa leve dados/ligacoes.json.
 * Aparece apenas quando o vídeo já está no YouTube.
 */
interface VideoLigado { slug: string; numero: string; titulo: string; subtemas: string[]; noAr: boolean; capitulos?: number }
const VIDEOS = ligacoes.videos as VideoLigado[]
const QUESTOES = ligacoes.questoes as unknown as Record<string, [string, number, number, string]>

/** Só indica o vídeo que já está no YouTube. */
const estreou = (v: VideoLigado) => v.noAr

export interface Indicacao { video: VideoLigado; capitulo?: { n: number; inicio: number; titulo: string } }

/** O vídeo que explica a questão (com o capítulo e o segundo) ou, sem ligação direta, o de um dos subtemas. */
export function videoIndicado(questao?: string, subtemas: string[] = []): Indicacao | null {
  const direto = questao ? QUESTOES[questao] : undefined
  if (direto) {
    const video = VIDEOS.find((v) => v.slug === direto[0])
    if (video && estreou(video)) return { video, capitulo: { n: direto[1], inicio: direto[2], titulo: direto[3] } }
  }
  const video = VIDEOS.find((v) => estreou(v) && v.subtemas.some((s) => subtemas.includes(s)))
  return video ? { video } : null
}

/** O vídeo mais recente já no ar (para o Início e o Treinar). */
export function videoMaisRecente(): VideoLigado | null {
  const liberados = VIDEOS.filter((v) => estreou(v))
  return liberados.sort((a, b) => b.numero.localeCompare(a.numero))[0] ?? null
}

const relogio = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function VideoDoTema({ questao, subtemas, rotulo = 'Vídeo do tema', apoio, indicacao }: {
  questao?: string; subtemas?: string[]; rotulo?: string; apoio?: string; indicacao?: Indicacao | null
}) {
  const ind = indicacao ?? videoIndicado(questao, subtemas)
  // O que a pessoa já viu deste vídeo (01/12/2026): no Cronograma, no Treinar e na questão, o cartão mostra os
  // capítulos vistos e vira "Continuar" (do ponto em que parou, quando não há um capítulo específico a indicar).
  const [local] = usarArmazenado<MapaProgresso>(CHAVE_PROGRESSO_LOCAL, {})
  const [conta] = usarArmazenado<DadosVideos>(CHAVE_VIDEOS, {})
  const progresso = useMemo(() => (ind ? mapaJunto(local ?? {}, conta ?? {})[ind.video.slug] : undefined), [ind?.video.slug, local, conta]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ind) return null
  const { video, capitulo } = ind
  const vistos = progresso?.vistos.length ?? 0
  const total = video.capitulos ?? 0
  const completo = total > 0 && vistos >= total
  const retomar = !capitulo && progresso && progresso.t > 5 && !completo
  const destino = `/videos/${video.slug}${capitulo && capitulo.inicio > 0 ? `?t=${capitulo.inicio}` : retomar ? `?t=${Math.floor(progresso!.t)}` : ''}`
  const texto = apoio ?? (capitulo
    ? `Esta questão é explicada no capítulo ${capitulo.n} (${capitulo.titulo}), a partir de ${relogio(capitulo.inicio)}.`
    : 'Um vídeo que percorre o tema com as questões da prova, para revisar antes ou depois de treinar.')
  return (
    <aside className="vdt" aria-label={rotulo}>
      <a className="vdt__cartao" href={href(destino)}>
        <span className="vdt__play" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 14 14"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg></span>
        <span className="vdt__texto">
          <small>{rotulo}</small>
          <b>Vídeo {video.numero} · {video.titulo}</b>
          <span>{texto}</span>
          {vistos > 0 && total > 0 && (
            <span className="vdt__progresso">
              <i aria-hidden="true"><em style={{ width: `${Math.round((100 * Math.min(vistos, total)) / total)}%` }} /></i>
              {completo ? 'Vídeo visto inteiro' : `${vistos} de ${total} capítulos vistos`}
            </span>
          )}
        </span>
        <span className="vdt__ir">{completo ? 'Rever' : retomar || vistos > 0 ? 'Continuar' : 'Assistir'}</span>
      </a>
      <p className="vdt__aviso">Feito com inteligência artificial a partir dos resumos do Orto Questões. É um guia para revisar: estude sempre pelo livro.</p>
    </aside>
  )
}
