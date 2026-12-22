/**
 * Ponte entre o Atlas 3D (portado do Orto Questões) e o site do Ped: ícones da biblioteca do projeto,
 * endereço por hash, preferências no aparelho e o detector de tela larga. O atlas só conversa com o
 * resto do site por aqui.
 */
import { useCallback, useEffect, useState } from 'react'
import {
  Bone, BookOpen, Box, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleHelp, Clock, Crosshair, Eye, EyeOff,
  House, Image, Link, Map as Mapa, Pointer, RotateCcw, Scissors, Search, SlidersHorizontal, Star, TriangleAlert, X,
  type LucideIcon,
} from 'lucide-react'

const ICONES = {
  ajustes: SlidersHorizontal, alerta: TriangleAlert, alvo: Crosshair, baixo: ChevronDown, busca: Search, casa: House,
  certo: Check, cima: ChevronUp, cubo: Box, direita: ChevronRight, errado: X, esquerda: ChevronLeft, estrela: Star,
  fechar: X, imagem: Image, interrogacao: CircleHelp, link: Link, livro: BookOpen, mapa: Mapa, olho: Eye,
  'olho-riscado': EyeOff, osso: Bone, reiniciar: RotateCcw, relogio: Clock, riscar: Scissors, tocar: Pointer,
} satisfies Record<string, LucideIcon>
export type NomeIcone = keyof typeof ICONES

export function Icone({ nome, tamanho = 18 }: { nome: NomeIcone; tamanho?: number }) {
  const Desenho = ICONES[nome]
  return <Desenho size={tamanho} strokeWidth={2.2} aria-hidden="true" focusable="false" />
}

/** Troca o endereço sem empilhar histórico nem recarregar a página: fechar o atlas volta de uma vez só. */
export function navegar(destino: string, _substituir = true) {
  const novo = '#' + destino
  if (location.hash !== novo) history.replaceState(history.state, '', novo)
}

/** O que o endereço pede: #/atlas/<região>?e=<estrutura>&f=<faixa>&lado=d|e&m=corpo&c=<camadas>. */
export function lerEndereco() {
  const [caminho, consulta = ''] = location.hash.replace(/^#\/?/, '').split('?')
  return { segmentos: caminho.split('/').filter(Boolean).map(decodeURIComponent), consulta: new URLSearchParams(consulta) }
}

export function usarTelaLarga(minimo = '60rem') {
  const consulta = `(min-width: ${minimo})`
  const [larga, definirLarga] = useState(() => window.matchMedia(consulta).matches)
  useEffect(() => {
    const mq = window.matchMedia(consulta)
    const mudar = () => definirLarga(mq.matches)
    mudar()
    mq.addEventListener('change', mudar)
    return () => mq.removeEventListener('change', mudar)
  }, [consulta])
  return larga
}

const ler = <T,>(chave: string, padrao: T): T => {
  try { const bruto = localStorage.getItem(chave); return bruto ? { ...padrao, ...JSON.parse(bruto) } : padrao } catch { return padrao }
}
/** useState guardado no aparelho (favoritas, recentes e ajustes do atlas). */
export function usarArmazenado<T extends object>(chave: string, padrao: T) {
  const [valor, definir] = useState<T>(() => ler(chave, padrao))
  const atualizar = useCallback((proximo: T | ((anterior: T) => T)) => {
    const resultado = typeof proximo === 'function' ? (proximo as (a: T) => T)(ler(chave, padrao)) : proximo
    try { localStorage.setItem(chave, JSON.stringify(resultado)) } catch { /* sem armazenamento: vale só nesta visita */ }
    definir(resultado)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return [valor, atualizar] as const
}
