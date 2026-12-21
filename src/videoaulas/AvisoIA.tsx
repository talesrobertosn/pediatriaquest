import { href } from '../util/rotas'

/**
 * Aviso de que os vídeos são feitos com inteligência artificial. Tales, 30/11/2026: claro, sem alarde; 07/12/2026:
 * "deixar mais claro". Por isso há duas peças:
 * - SeloIA: a cápsula "Feito com IA" no topo da videoteca e ao lado do título de cada vídeo, vista antes do play.
 * - AvisoIA: a caixa com o texto completo, junto ao player (no singular) e no fim da videoteca (no plural).
 * O link abre o Sobre já no aviso completo.
 */
const LINK = '/sobre?ir=sb-aviso-videos'

function Brilho() {
  return (
    <svg className="va-ia__icone" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9L12 2.5z" fill="currentColor" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" fill="currentColor" />
    </svg>
  )
}

export function SeloIA({ classe = '', detalhe = '' }: { classe?: string; detalhe?: string }) {
  return (
    <a className={`va-selo-ia ${classe}`.trim()} href={href(LINK)} aria-label="Feito com inteligência artificial: saiba mais">
      <Brilho />
      <b>Feito com IA</b>
      {detalhe && <span>{detalhe}</span>}
    </a>
  )
}

export function AvisoIA({ plural = false, classe = '' }: { plural?: boolean; classe?: string }) {
  return (
    <aside className={`va-aviso-ia ${classe}`.trim()} aria-label="Aviso sobre inteligência artificial">
      <span className="va-aviso-ia__marca"><Brilho /></span>
      <p>
        <b>{plural ? 'Os vídeos são feitos com inteligência artificial.' : 'Este vídeo foi feito com inteligência artificial.'}</b>{' '}
        O roteiro e a narração {plural ? 'são gerados' : 'foram gerados'} por IA a partir dos resumos do Orto Questões.
        {plural ? ' Servem' : ' Serve'} de guia para revisar e treinar: estude sempre pelo livro.{' '}
        <a href={href(LINK)}>Saiba mais</a>
      </p>
    </aside>
  )
}
