import { useEffect, useState, type CSSProperties } from 'react'
import { ESPECIALIDADE } from './index'
import lista from './arte-ped/movimentos/animacoes.json'
import gigiParada from './arte-ped/gigi.webp'
import pepeParado from './arte-ped/pepe.webp'
import tataParado from './arte-ped/tata.webp'
import '../ped/turma.css'

/**
 * A Turma do Ped num componente só: Pepê (o bebê), Gigi (a girafa de óculos) e Tatá (o tatu-bola socorrista).
 *
 * A arte é ilustração pronta, em src/especialidade/arte-ped/: um retrato parado por personagem e seis movimentos
 * cada (WebP animado), descritos em movimentos/animacoes.json. Nada aqui é desenhado por código.
 *
 * - `movimento`: repete um movimento só (por exemplo "festa").
 * - `roteiro`: alterna entre os movimentos listados, um depois do outro.
 * - sem nenhum dos dois: alterna entre todos os movimentos do personagem.
 * - `parado` (ou a `pose` antiga, herdada da fase sem arte): mostra só o retrato.
 *
 * Quem pede menos movimento no aparelho vê sempre o retrato parado. Regra da direção de arte
 * (docs/DIRECAO-DE-ARTE.md): durante uma questão nenhum personagem se mexe, então tela de questão não usa
 * este componente com movimento.
 */
const arquivos = import.meta.glob('./arte-ped/movimentos/*/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const parados = { pepe: pepeParado, gigi: gigiParada, tata: tataParado } as const
const descricoes = { pepe: 'Pepê, o bebê', gigi: 'Gigi, a girafa', tata: 'Tatá, o tatu-bola' } as const

export type QuemPersonagem = keyof typeof parados
/** Nome antigo do tipo, mantido para quem já importava. */
export type Quem = QuemPersonagem
/** Poses da fase sem arte. Hoje qualquer `pose` mostra o retrato parado; prefira `movimento` ou `roteiro`. */
export type PosePersonagem = 'parado' | 'acenando' | 'comemorando' | 'pensando' | 'dormindo' | 'cartaz' | 'correndo' | 'triste'
export interface Movimento { id: string; nome: string; ms: number; url: string }

export const NOME_PERSONAGEM: Record<QuemPersonagem, string> = { pepe: 'Pepê', gigi: 'Gigi', tata: 'Tatá' }

export const movimentosDe = (quem: QuemPersonagem): Movimento[] =>
  (lista as Record<string, { id: string; nome: string; arquivo: string; ms: number }[]>)[quem].map((m) => ({
    id: m.id,
    nome: m.nome,
    ms: m.ms,
    url: arquivos[`./arte-ped/movimentos/${m.arquivo}`],
  }))

const querMenosMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

interface Props {
  quem: QuemPersonagem
  movimento?: string
  roteiro?: string[]
  /** Lado do quadrado, em pixels de CSS. */
  tamanho?: number
  /** Com `descrever`, a imagem ganha texto alternativo; sem, é decorativa. */
  descrever?: boolean
  parado?: boolean
  /** Herdado: mostra o retrato parado. */
  pose?: PosePersonagem
  className?: string
  style?: CSSProperties
}

export function Personagem({ quem, movimento, roteiro, tamanho = 160, descrever = false, parado = false, pose, className = '', style }: Props) {
  const todos = movimentosDe(quem)
  const ids = movimento ? [movimento] : roteiro ?? todos.map((m) => m.id)
  const fila = ids.map((id) => todos.find((m) => m.id === id)).filter((m): m is Movimento => Boolean(m))
  const [passo, setPasso] = useState(0)
  const atual = fila.length ? fila[passo % fila.length] : undefined
  const quieto = parado || (pose !== undefined && !movimento && !roteiro) || querMenosMovimento() || !atual?.url

  useEffect(() => {
    if (quieto || fila.length < 2 || !atual) return
    const espera = setTimeout(() => setPasso((p) => p + 1), atual.ms * 2)
    return () => clearTimeout(espera)
  }, [passo, quieto, fila.length, atual])

  if (ESPECIALIDADE.id !== 'ped') return null
  return (
    <img
      className={`personagem ${className}`.trim()}
      src={quieto || !atual ? parados[quem] : atual.url}
      width={tamanho}
      height={tamanho}
      alt={descrever ? descricoes[quem] : ''}
      aria-hidden={descrever ? undefined : true}
      draggable={false}
      decoding="async"
      style={style}
    />
  )
}
