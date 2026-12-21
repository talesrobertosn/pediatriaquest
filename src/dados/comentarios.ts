import { useEffect, useState } from 'react'
import { CONTEUDO_PROTEGIDO, recurso } from '../config'
import { agrupador, ErroCofre, esperaDoCofre, pedirComentarios } from './cofre'
import type { ComentarioIA, Indice, Questao } from './tipos'

type Arquivo = Record<string, ComentarioIA>

const carregados = new Map<string, Promise<Arquivo>>()

/**
 * Os comentários ficam em arquivo separado, um por tema, e não dentro das
 * questões. Dois motivos: o arquivo do tema já é grande e quem só quer
 * responder não precisa baixar o texto de todos os comentários; e a
 * reimportação de um PDF reescreve o arquivo do tema, então guardar o
 * comentário fora dele é o que impede que ele se perca sem ninguém notar.
 */
export function carregarComentarios(slug: string): Promise<Arquivo> {
  // Com o cofre, não existe mais o arquivo do tema: os comentários vêm um a um (carregarComentario).
  if (CONTEUDO_PROTEGIDO) return Promise.resolve({})
  let existente = carregados.get(slug)
  if (!existente) {
    existente = fetch(recurso(`acervo/comentarios/${slug}.json`), { cache: 'no-cache' })
      .then((r) => {
        // Temas ainda sem comentários podem não ter arquivo.
        if (r.status === 404) return {} as Arquivo
        if (!r.ok) throw new Error(`Falha ao carregar comentários (${r.status}).`)
        return r.json() as Promise<Arquivo>
      })
    carregados.set(slug, existente)
    void existente.catch(() => carregados.delete(slug))
  }
  return existente
}

const avulsos = new Map<string, Promise<ComentarioIA | null>>()

/**
 * O comentário de uma questão só. Busca acervo/c/<id>.json (1 a 3 KB) em vez
 * do arquivo do tema inteiro; se o tema já veio, ou o arquivo avulso faltar,
 * usa o do tema.
 */
/** Com o cofre: os comentários pedidos quase juntos vão num pedido só. */
const doCofre = agrupador<ComentarioIA>(pedirComentarios)

export function carregarComentario(slug: string, id: string): Promise<ComentarioIA | null> {
  if (CONTEUDO_PROTEGIDO) return doCofre.obter(id)
  const doTema = carregados.get(slug)
  if (doTema) return doTema.then((arquivo) => arquivo[id] ?? null)
  let existente = avulsos.get(id)
  if (!existente) {
    existente = fetch(recurso(`acervo/c/${encodeURIComponent(id)}.json`), { cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<ComentarioIA>) : Promise.reject(new Error(String(r.status)))))
      .catch(() => carregarComentarios(slug).then((arquivo) => arquivo[id] ?? null))
    avulsos.set(id, existente)
    void existente.catch(() => avulsos.delete(id))
  }
  return existente
}

/** Adianta o comentário de uma questão que está na tela: ao responder, ele já chegou. */
export function preCarregarComentario(indice: Indice | null, questao: Questao | null) {
  if (!indice || !questao || questao.comentarioIA || !temComentario(indice, questao.id)) return
  const slug = slugDoTema(indice, questao)
  if (slug) void carregarComentario(slug, questao.id).catch(() => undefined)
}

/** Slug do tema de uma questão, para achar o arquivo de comentários. */
export function slugDoTema(indice: Indice | null, questao: Questao): string | null {
  if (!indice) return null
  const tema = indice.temas.find((t) => t.nome === questao.tema)
  if (tema) return tema.slug
  const item = indice.questoes.find((q) => q.id === questao.id)
  return item ? indice.temas[item.t]?.slug ?? null : null
}

/**
 * Ids que têm comentário, lidos do próprio índice (campo `c`).
 *
 * Sem isso, revelar o gabarito de uma questão de tema ainda não comentado
 * dispara um fetch de arquivo inexistente: o código trata o 404, mas o
 * navegador registra um erro no console e a rede carrega uma requisição inútil
 * a cada tema. Como o índice já sabe quem tem comentário, basta perguntar a
 * ele antes de sair buscando.
 */
let indiceDoConjunto: Indice | null = null
let conjuntoComentados: Set<string> = new Set()

function temComentario(indice: Indice | null, id: string): boolean {
  if (!indice) return false
  if (indice !== indiceDoConjunto) {
    indiceDoConjunto = indice
    conjuntoComentados = new Set(indice.questoes.filter((q) => q.c === 1).map((q) => q.id))
  }
  return conjuntoComentados.has(id)
}

/**
 * Comentário de IA de uma questão. Busca só o comentário daquela questão na
 * primeira vez que alguém revela o gabarito e reaproveita dali em diante.
 */
export function usarComentarioIA(questao: Questao, indice: Indice | null, ativo: boolean) {
  const [comentario, definir] = useState<ComentarioIA | null>(null)
  const [carregando, definirCarregando] = useState(false)
  const [falha, definirFalha] = useState<{ liberaEm?: string | null } | null>(null)
  const [tentativa, definirTentativa] = useState(0)
  const slug = slugDoTema(indice, questao)

  useEffect(() => {
    definir(null)
    definirFalha(null)
    definirCarregando(false)
    if (!ativo) return
    if (questao.comentarioIA) {
      definir(questao.comentarioIA)
      return
    }
    if (!slug || !temComentario(indice, questao.id)) return
    let vivo = true
    definirCarregando(true)
    carregarComentario(slug, questao.id).then((achado) => {
      if (!vivo) return
      definir(achado)
      definirCarregando(false)
    }, (erro: unknown) => {
      if (!vivo) return
      definirCarregando(false)
      definirFalha({ liberaEm: erro instanceof ErroCofre ? erro.liberaEm : null })
    })
    return () => { vivo = false }
  }, [questao.id, questao.comentarioIA, slug, ativo, indice, tentativa])

  useEffect(() => {
    const espera = esperaDoCofre(falha?.liberaEm)
    if (!ativo || espera === null) return
    const timer = window.setTimeout(() => definirTentativa((n) => n + 1), espera + 500)
    return () => window.clearTimeout(timer)
  }, [ativo, falha, questao.id, tentativa])

  return {
    comentario,
    carregando: carregando && !comentario,
    falhou: ativo && !!falha,
    tentar: () => definirTentativa((n) => n + 1),
  }
}
