import type { CSSProperties } from 'react'
import { recurso } from '../config'
import { ESPECIALIDADE } from './index'

/**
 * Os personagens da casa, num componente só (docs do Ped, Parte 3, seção 3.2, item 4).
 *
 * No Ped: Pepê (o bebê), Gigi (a girafa, guia) e Tatá (o tatu-bola, socorrista). A arte está sendo produzida
 * à parte e chega em public/desenho/personagens/<quem>-<pose>.webp. Enquanto `ARTE_PRONTA` estiver vazio, o
 * componente não desenha nada: a tela fica só com o texto, sem sprite do Orto no lugar.
 *
 * Para ligar uma peça: pôr o arquivo na pasta e acrescentar a chave `<quem>-<pose>` em ARTE_PRONTA.
 */
export type QuemPersonagem = 'pepe' | 'gigi' | 'tata'
export type PosePersonagem = 'parado' | 'acenando' | 'comemorando' | 'pensando' | 'dormindo' | 'cartaz' | 'correndo' | 'triste'

/** Peças já entregues, por `<quem>-<pose>`. Vazio nesta fase. */
const ARTE_PRONTA: ReadonlySet<string> = new Set<string>()

export const NOME_PERSONAGEM: Record<QuemPersonagem, string> = { pepe: 'Pepê', gigi: 'Gigi', tata: 'Tatá' }

interface Props {
  quem: QuemPersonagem
  pose?: PosePersonagem
  /** Altura em pixels de CSS. */
  tamanho?: number
  className?: string
  style?: CSSProperties
}

export function Personagem({ quem, pose = 'parado', tamanho = 96, className = '', style }: Props) {
  if (ESPECIALIDADE.id !== 'ped' || !ARTE_PRONTA.has(`${quem}-${pose}`)) return null
  // Decorativo por padrão: quem transmite informação escreve o texto ao lado.
  return (
    <img
      className={`personagem ${className}`}
      src={recurso(`desenho/personagens/${quem}-${pose}.webp`)}
      height={tamanho}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      style={style}
    />
  )
}
