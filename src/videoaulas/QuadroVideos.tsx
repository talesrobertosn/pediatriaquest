import { videoMaisRecente } from './VideoDoTema'
import { href } from '../util/rotas'
import { recurso } from '../config'
import { usarPeriodo } from '../estado/aparencia'
import '../estilos/componentes/VideoDoTema.css'

/**
 * Os vídeos no Início (pedido do Tales, 30/11/2026: "essa orientação de vídeos tem que ficar na parte inicial também").
 * O vídeo mais recente no ar, com o selo "Feito com IA" e o aviso de que são feitos com IA e não substituem
 * o livro (Tales, 07/12/2026: deixar bem claro). Leve: não baixa os dados completos dos vídeos.
 */
export function QuadroVideos() {
  const atual = videoMaisRecente()
  const periodo = usarPeriodo()
  const destino = atual ? `/videos/${atual.slug}` : '/videos'
  return (
    <section className="vdq" aria-labelledby="vdq-titulo">
      <a className="vdq__capa" href={href(destino)} aria-hidden="true" tabIndex={-1}>
        <img src={recurso(`pixel/inicio/cena-observatorio-${periodo}-960.webp`)} alt="" width={960} height={400} loading="lazy" decoding="async" />
        <span className="vdq__play"><svg width="18" height="18" viewBox="0 0 14 14"><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg></span>
      </a>
      <div className="vdq__texto">
        <div className="vdq__linha">
          <small>{atual ? 'Vídeo novo' : 'Vídeos'}</small>
          <a className="vdq__ia" href={href('/sobre?ir=sb-aviso-videos')} aria-label="Feito com inteligência artificial: saiba mais">
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9L12 2.5z" fill="currentColor" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" fill="currentColor" /></svg>
            Feito com IA
          </a>
        </div>
        <h2 id="vdq-titulo">{atual ? `Vídeo ${atual.numero} · ${atual.titulo}` : 'Vídeos do Orto Questões'}</h2>
        <p>Um tema que cai muito, explicado com as questões da prova, capítulo por capítulo. Outros temas vêm em breve.</p>
        <div className="vdq__acoes">
          <a className="botao" href={href(destino)}>{atual ? 'Assistir' : 'Ver os vídeos'}</a>
          {atual && <a className="vdq__link" href={href('/videos')}>Todos os vídeos</a>}
        </div>
        <p className="vdq__aviso"><b>Os vídeos são feitos com inteligência artificial:</b> o roteiro e a narração são gerados por IA a partir dos resumos do Orto Questões. São um guia para revisar: estude sempre pelo livro.</p>
      </div>
    </section>
  )
}
