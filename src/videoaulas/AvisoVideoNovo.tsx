import { useEffect, useMemo, useState } from 'react'
import ligacoes from './dados/ligacoes.json'
import { usarArmazenado } from '../estado/usarArmazenado'
import { CorujaPixel } from '../biblioteca/sala/CorujaPixel'
import { href } from '../util/rotas'
import { CHAVE_VIDEOS, listaDeAvisos, type DadosVideos } from './avisos'
import '../estilos/componentes/AvisoVideoNovo.css'

/**
 * O "Avise-me" de verdade (01/12/2026): quem pediu aviso de um vídeo (página de Vídeos, tema "em breve") recebe, na
 * primeira visita depois que ele entra no ar, um cartão no canto da tela com a coruja de claquete e o botão "Assistir".
 * Os pedidos vêm da conta (sincronizados em progresso.ts) e o mapa leve dados/ligacoes.json diz quais já estão no ar,
 * sem baixar o catálogo. Cada vídeo avisa uma vez só neste aparelho; fechar ou assistir encerra o aviso.
 */
interface VideoLigado { slug: string; numero: string; titulo: string; noAr: boolean; fila: number | null }
const VIDEOS = ligacoes.videos as VideoLigado[]
const CHAVE_AVISADOS = 'oq-videos-avisados'

function lerAvisados(): string[] {
  try { const v = JSON.parse(localStorage.getItem(CHAVE_AVISADOS) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}
function marcarAvisado(slug: string) {
  try { localStorage.setItem(CHAVE_AVISADOS, JSON.stringify([...new Set([...lerAvisados(), slug])].slice(-100))) } catch { /* vale só nesta visita */ }
}

/** O primeiro vídeo pedido que já está no ar e ainda não foi avisado. */
export function videoParaAvisar(pedidos: string[], avisados: string[], videos: VideoLigado[] = VIDEOS): VideoLigado | null {
  return videos.find((v) => v.noAr && v.fila !== null && pedidos.includes(`fila-${v.fila}`) && !avisados.includes(v.slug)) ?? null
}

export default function AvisoVideoNovo({ caminho }: { caminho: string }) {
  const [dados] = usarArmazenado<DadosVideos>(CHAVE_VIDEOS, {})
  const pedidos = useMemo(() => listaDeAvisos(dados), [dados])
  const [fechado, definirFechado] = useState(false)
  const video = useMemo(() => videoParaAvisar(pedidos, lerAvisados()), [pedidos])
  // Já está na página do vídeo: conta como avisado.
  useEffect(() => { if (video && caminho.startsWith(`/videos/${video.slug}`)) marcarAvisado(video.slug) }, [video, caminho])
  if (!video || fechado || caminho.startsWith('/videos/') || caminho.startsWith('/sessao') || caminho.startsWith('/admin')) return null
  const encerrar = () => { marcarAvisado(video.slug); definirFechado(true) }
  return (
    <aside className="avn" role="status" aria-label="Vídeo novo que você pediu">
      <CorujaPixel estado="claquete" className="avn__coruja" />
      <div className="avn__texto">
        <small>Saiu o vídeo que você pediu</small>
        <b>Vídeo {video.numero} · {video.titulo}</b>
      </div>
      <div className="avn__acoes">
        <a className="avn__assistir" href={href(`/videos/${video.slug}`)} onClick={() => marcarAvisado(video.slug)}>Assistir</a>
        <button type="button" className="avn__fechar" onClick={encerrar} aria-label="Fechar o aviso">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
      </div>
    </aside>
  )
}
