import { arteDoOrtoLigada } from '../../especialidade/arte'
import { modoNatalAtivo } from '../../natal/modoNatal'
import type { CSSProperties } from 'react'
import { urlCss } from '../../config'
import { mapasDeLuz } from '../../componentes/mascote/luz'
import './CorujaPixel.css'

/**
 * A coruja bibliotecária (nova desde 31/10/2026): desenho do Tales no PixelLab (scripts/sprites/coruja_nova.py →
 * public/pixel/mascote/coruja-nova.png). Quadros de 44 x 32, 5 por linha, uma linha por movimento: parada, andando,
 * voando, pousando, lendo, dormindo, acenando e olhando. Os estados antigos da Biblioteca e do menu continuam valendo
 * e caem na linha mais parecida. Só o desenho (aria-hidden): o botão em volta dá o nome e a ação.
 * O tamanho na tela é sempre 44 x 32 vezes um fator (`--coruja-escala`, padrão 2), para os pixels ficarem iguais.
 *
 * Poses novas (30/11/2026, scripts/sprites/coruja_poses.py → public/pixel/mascote/coruja-poses.png, mesma grade e
 * LEIA-ME em docs/design/CORUJA-POSES.md): apontando, comemorando, pensando, consolando, livro, capelo,
 * cafe, voo-curto, assistindo e piscando. Saem da mesma coruja do Tales, com os objetos desenhados na paleta dela.
 * Mais cinco para a seção de vídeos (01/12/2026): pipoca, fones, anotando, claquete e cochilando.
 * Mais seis para os vídeos de aula (09/12/2026): alarme, lupa, relogio, radiografia, martelinho e carimbo.
 * E a escada (09/12/2026): degrau (pulinhos de um degrau a outro) e corrimao (subindo devagar, a asa no corrimão).
 * Mais duas para o vídeo 40 (10/12/2026): juiza (de toga, batendo o martelinho de juiz) e transferidor (medindo um ângulo).
 */
export const LINHAS_CORUJA = ['parada', 'andando', 'voando', 'pousando', 'lendo', 'dormindo', 'acenando', 'olhando'] as const
export const LINHAS_CORUJA_POSES = ['apontando', 'comemorando', 'pensando', 'consolando', 'livro', 'capelo', 'cafe', 'voo-curto', 'assistindo', 'piscando',
  'pipoca', 'fones', 'anotando', 'claquete', 'cochilando', 'alarme', 'lupa', 'relogio', 'radiografia', 'martelinho', 'carimbo',
  'degrau', 'corrimao', 'juiza', 'transferidor', 'estrela', 'ampulheta', 'prancheta', 'osso', 'luneta', 'trofeu'] as const
const APELIDOS = { repouso: 'parada', reagindo: 'acenando', girando: 'pousando', piando: 'acenando' } as const
type LinhaCoruja = (typeof LINHAS_CORUJA)[number] | (typeof LINHAS_CORUJA_POSES)[number]
export type EstadoCoruja = LinhaCoruja | keyof typeof APELIDOS
/** Estados que tocam uma vez e param (os outros repetem). */
const UMA_VEZ: EstadoCoruja[] = ['reagindo', 'girando', 'piando', 'pousando']
/** No modo Natal, a mesma coruja com o xale tingido de cachecol vermelho (scripts/natal/coruja_cachecol.py). */
const SPRITE = 'pixel/mascote/coruja-nova.png?v=turquesa1'
const SPRITE_NATAL = 'pixel/mascote/coruja-nova-natal.png?v=turquesa1'
const POSES = 'pixel/mascote/coruja-poses.png?v=turquesa1'
const POSES_NATAL = 'pixel/mascote/coruja-poses-natal.png?v=turquesa1'
export const QUADRO_CORUJA = { w: 44, h: 32, pes: 31 }

export function CorujaPixel({ estado, className = '', style, natal = modoNatalAtivo() }: { estado: EstadoCoruja; className?: string; style?: CSSProperties; natal?: boolean }) {
  if (!arteDoOrtoLigada()) return null
  const nome = ((APELIDOS as Record<string, LinhaCoruja>)[estado] ?? estado) as LinhaCoruja
  const pose = (LINHAS_CORUJA_POSES as readonly string[]).indexOf(nome)
  const linhas: readonly string[] = pose >= 0 ? LINHAS_CORUJA_POSES : LINHAS_CORUJA
  const sprite = pose >= 0 ? (natal ? POSES_NATAL : POSES) : natal ? SPRITE_NATAL : SPRITE
  const linha = Math.max(0, linhas.indexOf(nome))
  return (
    <span key={estado}
      className={`coruja-pixel coruja-pixel--${nome}${UMA_VEZ.includes(estado) ? ' coruja-pixel--uma-vez' : ''} ${className}`} aria-hidden="true"
      style={{ ...style, '--sprite': urlCss(sprite), '--linha': linha, '--linhas': linhas.length, ...mapasDeLuz(sprite) } as CSSProperties} />
  )
}
