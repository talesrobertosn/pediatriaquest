import { createElement, Fragment, useEffect, useState, type ReactNode } from 'react'
import { recurso } from '../config'
import { chamarRpc } from '../servicos/supabase'

/**
 * Classificações (Tales, 08/12/2026): os arquivos que scripts/classificacoes/gerar.mjs escreve em public/classificacoes/.
 * Roteiro e campos: docs/classificacoes/ROTEIRO.md.
 */
export interface ItemIndice {
  id: string; nome: string; regiao: string; publico: 'adulto' | 'crianca'; gratis: boolean; oQue: string
  tipos: number; gravidades: number[]; questoes: number; livros: string[]; capa: string; busca: string
}
export interface Indice { regioes: Record<string, string>; classificacoes: ItemIndice[] }

export interface Tipo { rotulo: string; curto: string; ve: string; nota?: string; grupo?: string; gravidade: number; medidas?: number[] }
export interface Livro {
  chave: string; nome: string; fonte: string; inteira: string
  tipos?: Record<string, string>; teste?: Record<string, string>; destaque?: string; dicas?: Record<string, string>
}
export interface Opcao { valor: string; titulo: string; apoio?: string }
export interface Conduta {
  titulo?: string; texto?: string; fonte?: string
  perguntas: { pergunta: string; opcoes: Opcao[] }[]
  respostas: Record<string, { titulo: string; texto: string; porque?: string }>
}
export interface Extra {
  rotulo: string; titulo: string; texto?: string
  angulo?: { nome: string; faixas: [number, number]; textos: [string, string, string] }
  figuras?: { img: string; legenda: string }[]
}
export interface QuestaoLigada { id: string; prova: string; ano: number | null; enunciado: string; central: boolean }
export interface Ficha {
  id: string; nome: string; regiao: string; publico: string; gratis?: boolean; oQue: string; trilha: string; chamada: string
  resumo?: string; medidores?: string[]; tipos: Tipo[]
  grupos?: { nome: string; tipos: string[]; texto?: string; gravidade?: number }[]
  livros: Livro[]; comparacao?: { rotulo: string; valores: Record<string, string> }[]
  conduta?: Conduta; pegadinhas?: { rotulo: string; frente: string; verso: string }[]; extras?: Extra[]
  questoes: QuestaoLigada[]
}
export interface Citada { id: string; nome: string; gratis: boolean; central: boolean }

const pedidos = new Map<string, Promise<unknown>>()
function buscar<T>(caminho: string): Promise<T> {
  let p = pedidos.get(caminho)
  if (!p) {
    p = fetch(recurso(caminho)).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .catch((e) => { pedidos.delete(caminho); throw e })
    pedidos.set(caminho, p)
  }
  return p as Promise<T>
}

export const carregarIndice = () => buscar<Indice>('classificacoes/indice.json')
export const carregarFicha = (id: string) => buscar<Ficha>(`classificacoes/dados/${id}.json`)
/** Classificações citadas por uma questão (um arquivo por área, como os resumos da Biblioteca). */
export const citadasNaQuestao = (questao: string): Promise<Citada[]> =>
  buscar<Record<string, Citada[]>>(`classificacoes/questoes/${questao.replace(/-\d+[a-z]?$/, '')}.json`)
    .then((m) => m[questao] ?? []).catch(() => [])

export const figura = (id: string, arquivo: string) => recurso(`classificacoes/${id}/${arquivo}`)

/** Carrega um arquivo e devolve { dados, erro }. */
export function usarCarga<T>(carregar: () => Promise<T>, chave: string): { dados: T | null; erro: boolean } {
  const [estado, definir] = useState<{ chave: string; dados: T | null; erro: boolean }>({ chave, dados: null, erro: false })
  useEffect(() => {
    let vivo = true
    carregar().then((dados) => { if (vivo) definir({ chave, dados, erro: false }) }).catch(() => { if (vivo) definir({ chave, dados: null, erro: true }) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return estado.chave === chave ? estado : { dados: null, erro: false }
}

/** Texto das fichas: só **negrito**. */
export function Rico({ t }: { t: string }): ReactNode {
  const partes = t.split(/\*\*(.+?)\*\*/g)
  return createElement(Fragment, null, ...partes.map((p, i) => (i % 2 ? createElement('b', { key: i }, p) : p)))
}
export const semMarcas = (t: string) => t.replace(/\*\*/g, '')

/** Cor de cada nível de gravidade (1 verde → 4 vermelho). */
export const COR_GRAVIDADE = ['var(--clf-g1)', 'var(--clf-g2)', 'var(--clf-g3)', 'var(--clf-g4)']
export const corDe = (g: number) => COR_GRAVIDADE[Math.min(4, Math.max(1, Math.round(g))) - 1]

/** Registra no painel quando uma conta abre uma ficha completa. */
export function anotarVista(id: string) {
  return chamarRpc('registrar_vista_classificacao', { p_classificacao: id }, { keepalive: true })
}
