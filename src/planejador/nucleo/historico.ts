import type { Plano } from './plano'

/**
 * Histórico por instantâneos imutáveis. O plano é JSON pequeno (< 10 KB),
 * então guardar cópias é mais simples e mais seguro que comandos inversos.
 * Gestos contínuos (arrastar) entram como UMA entrada: a interface chama
 * `registrar` só ao soltar o ponteiro.
 */
export interface Historico {
  passado: Plano[]
  presente: Plano
  futuro: Plano[]
}

const LIMITE = 200

export const iniciar = (p: Plano): Historico => ({ passado: [], presente: p, futuro: [] })

export function registrar(h: Historico, novo: Plano): Historico {
  if (JSON.stringify(novo) === JSON.stringify(h.presente)) return h
  return { passado: [...h.passado, h.presente].slice(-LIMITE), presente: novo, futuro: [] }
}

export function desfazer(h: Historico): Historico {
  if (!h.passado.length) return h
  const anterior = h.passado[h.passado.length - 1]
  return { passado: h.passado.slice(0, -1), presente: anterior, futuro: [h.presente, ...h.futuro] }
}

export function refazer(h: Historico): Historico {
  if (!h.futuro.length) return h
  return { passado: [...h.passado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1) }
}

// ------------------------------------------------------------------ persistência

export interface ArquivoPlanejamento {
  formato: 'ortoquestoes.planejamento'
  versaoEsquema: 1
  criadoEm: string
  imagem: { nome: string; larguraPx: number; alturaPx: number; sha256?: string }
  planos: Plano[]
}

export function serializar(arq: ArquivoPlanejamento): string {
  return JSON.stringify(arq)
}

export function desserializar(texto: string): ArquivoPlanejamento {
  const o = JSON.parse(texto)
  if (o?.formato !== 'ortoquestoes.planejamento') throw new Error('Arquivo não é um planejamento do OrtoQuestões')
  if (o.versaoEsquema !== 1) throw new Error(`Versão de esquema ${o.versaoEsquema} não suportada`)
  if (!Array.isArray(o.planos)) throw new Error('Arquivo sem planos')
  return o as ArquivoPlanejamento
}
