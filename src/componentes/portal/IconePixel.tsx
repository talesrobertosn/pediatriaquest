import { Icone, type NomeIcone } from '../Icone'
import { arteDoOrtoLigada } from '../../especialidade/arte'
import { recurso } from '../../config'
import type { IconeMenu } from './rotas'

/** Ícone em pixel do menu (public/pixel/menu/<nome>.png): 32 x 32 nos atalhos, 24 x 24 nos itens; sempre em escala inteira. */
export function IconePixel({ nome, tamanho, className = '' }: { nome: IconeMenu; tamanho: number; className?: string }) {
  // Sem a arte em pixel do Orto: o ícone de traço do site, até os ícones desenhados do Ped chegarem.
  if (!arteDoOrtoLigada()) {
    return <span className={`pt-icone pt-icone--traco ${className}`} aria-hidden="true" style={{ display: 'inline-grid', placeItems: 'center', width: tamanho, height: tamanho, color: 'var(--verdete)' }}>
      <Icone nome={TRACO[nome] ?? 'livro'} tamanho={Math.round(tamanho * 0.5)} />
    </span>
  }
  return <img className={`pt-icone ${className}`} src={recurso(`pixel/menu/${nome}.png?v=1`)} width={tamanho} height={tamanho} alt="" aria-hidden="true" draggable={false} decoding="async" />
}

const TRACO: Partial<Record<IconeMenu, NomeIcone>> = {
  treinar: 'livro', revisao: 'reiniciar', flashcards: 'copiar', cronograma: 'calendario', resumos: 'resumo', temas: 'grafico',
  simulado: 'relogio', ranking: 'trofeu', liga: 'grupo', conquistas: 'medalha', desempenho: 'grafico', erros: 'alerta',
  favoritas: 'estrela', relatorio: 'correio', conta: 'usuario', assinatura: 'coroa', indicar: 'compartilhar', suporte: 'interrogacao',
  projeto: 'casa', admin: 'ajustes', entrar: 'usuario', videoaulas: 'videoaula',
}
