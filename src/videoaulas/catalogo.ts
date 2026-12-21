/**
 * Vídeos (30/11/2026): o catálogo da seção (na tela, sempre "vídeo", nunca "aula"). Os vídeos ficam abertos no YouTube; o site liga cada capítulo às
 * questões reais que ele explica, à legenda (para a busca e a transcrição) e ao progresso de quem assiste.
 *
 * Cada aula pronta tem um arquivo em dados/<slug>.json, gerado por scripts/videoaulas/gerar_dados.mjs a partir da
 * pasta do produtor de aulas. As aulas ainda não gravadas aparecem apagadas, com "Avise-me".
 * Protótipo aprovado: docs/design/ideias/videoaulas/ (o mapa área → cenário está no LEIA-ME de lá).
 */
import type { Periodo } from '../estado/aparencia'
import { TODOS } from './dados/todos'
import { AGENDA } from './agenda'

/** [início em segundos no vídeo inteiro, texto da legenda] */
export type Fala = [number, string]

export interface Capitulo {
  n: number
  titulo: string
  /** Início no vídeo único do YouTube, em segundos. */
  inicio: number
  duracao: number
  /** Ids do acervo das questões que o capítulo explica. */
  questoes: string[]
  falas: Fala[]
  /** Quadro do capítulo em public/videoaulas/<slug>/. */
  miniatura?: string
  /** Ainda sendo produzido: aparece apagado na lista e não pode ser aberto. */
  emProducao?: boolean
}

export interface Aula {
  slug: string
  numero: string
  titulo: string
  area: IdArea
  provas: string[]
  /** Vazio até o Tales subir no YouTube: o player mostra a capa com "Em breve no YouTube". */
  youtubeId: string
  /** A capa do YouTube em public/videoaulas/<slug>/ (capa.jpg): a videoteca mostra no cartão e no destaque. */
  capa?: string
  /**
   * Quando entrou no ar (ISO). Ordena a página de Vídeos: o último postado é o destaque e o padrão do topo
   * (Tales, 02/12/2026). O gerar_dados.mjs preenche sozinho na primeira vez que recebe o --youtube.
   */
  noArDesde?: string
  /** Posição na fila de produção (marketing/videos/FILA.md), que liga o vídeo à prateleira. */
  fila?: number
  /** Subtemas do acervo que o vídeo ensina (a questão, o Treinar e o Cronograma desses subtemas indicam o vídeo). */
  subtemas?: string[]
  capitulos: Capitulo[]
}

export type IdArea =
  | 'coluna' | 'trauma' | 'mao' | 'ombro-cotovelo' | 'quadril' | 'joelho' | 'pe-tornozelo'
  | 'pediatria' | 'tumores' | 'osteometabolicas' | 'conceitos-basicos'

/** Vídeo na prateleira, na ordem da fila. Os que já têm página trazem o slug e o número do vídeo (do video.py). */
export interface ItemPrateleira {
  fila: number
  titulo: string
  slug?: string
  numero?: string
}

export interface Area {
  id: IdArea
  nome: string
  /** Arte HD-2D da área, em public/pixel/<cena>-<período>(-960).webp. */
  cena: string
  /** Nome do cenário, dito na página ao filtrar. */
  cenario: string
  aulas: ItemPrateleira[]
}

/** Os vídeos com página, um arquivo dados/<slug>.json cada (a lista dados/todos.ts é gerada pelo gerar_dados.mjs). */
export const AULAS: Record<string, Aula> = Object.fromEntries(TODOS.map((a) => [a.slug, a]))

/** A cena do topo da seção (o observatório, que muda com a hora do dia como o resto do site). */
export const CENA_TOPO = 'inicio/cena-observatorio'

export { AGENDA } from './agenda'

/**
 * Os vídeos que já estão no YouTube, do último postado para o primeiro. Sem data, vale o número (maior primeiro), e
 * um vídeo com data vem antes de um sem.
 */
export function videosNoAr(aulas: Aula[] = Object.values(AULAS)): Aula[] {
  return aulas.filter((v) => v.youtubeId).sort((a, b) => (b.noArDesde ?? '').localeCompare(a.noArDesde ?? '') || b.numero.localeCompare(a.numero))
}

/** O vídeo já abre? Só quando tem página (dados/<slug>.json). */
export function liberado(item: ItemPrateleira): boolean {
  return !!item.slug && !!AULAS[item.slug]
}

/** "Vídeo 04 · Genuvaro..." quando o vídeo existe; só o título enquanto vem em breve (o número sai do video.py). */
export const nomeDoItem = (item: ItemPrateleira) => (item.numero ? `Vídeo ${item.numero} · ${item.titulo}` : item.titulo)

const BASE_AREAS: Omit<Area, 'aulas'>[] = [
  { id: 'coluna', nome: 'Coluna', cena: 'paginas/torre', cenario: 'a torre' },
  { id: 'trauma', nome: 'Trauma', cena: 'paginas/arena', cenario: 'a arena' },
  { id: 'mao', nome: 'Mão', cena: 'paginas/ferreiro', cenario: 'a oficina do ferreiro' },
  { id: 'ombro-cotovelo', nome: 'Ombro e cotovelo', cena: 'paginas/observatorio', cenario: 'o observatório' },
  { id: 'quadril', nome: 'Quadril', cena: 'paginas/estrada', cenario: 'a estrada' },
  { id: 'joelho', nome: 'Joelho', cena: 'inicio/cena-cais', cenario: 'o cais' },
  { id: 'pe-tornozelo', nome: 'Pé e tornozelo', cena: 'inicio/cena-vale', cenario: 'o vale' },
  { id: 'pediatria', nome: 'Infantil', cena: 'paginas/jardim', cenario: 'o jardim' },
  { id: 'tumores', nome: 'Tumores', cena: 'paginas/gabinete', cenario: 'o gabinete' },
  { id: 'osteometabolicas', nome: 'Osteometabólicas', cena: 'paginas/estufa', cenario: 'a estufa' },
  { id: 'conceitos-basicos', nome: 'Conceitos básicos', cena: 'paginas/biblioteca', cenario: 'a biblioteca' },
]

/** As áreas que têm algum vídeo na fila, cada uma com os seus vídeos na ordem da fila. */
const PRATELEIRA: (ItemPrateleira & { area: IdArea })[] = (() => {
  const porFila = new Map(Object.values(AULAS).map((v) => [v.fila ?? Number(v.numero), v]))
  const usados = new Set<string>()
  const itens = AGENDA.map((x) => {
    const v = porFila.get(x.fila) ?? (x.slug ? AULAS[x.slug] : undefined)
    if (!v) return x
    usados.add(v.slug)
    return { fila: x.fila, titulo: v.titulo, slug: v.slug, numero: v.numero, area: x.area }
  })
  // Vídeo pronto que não está na fila do site: entra na área dele, no fim.
  for (const v of Object.values(AULAS)) if (!usados.has(v.slug)) itens.push({ fila: v.fila ?? 999, titulo: v.titulo, slug: v.slug, numero: v.numero, area: v.area })
  return itens
})()

export const AREAS: Area[] = BASE_AREAS
  .map((a) => ({ ...a, aulas: PRATELEIRA.filter((x) => x.area === a.id).map(({ area: _area, ...item }) => item) }))
  .filter((a) => a.aulas.length > 0)

export const areaDe = (id: string) => AREAS.find((a) => a.id === id)

/** Caminho da arte (sem a base do site): a versão de 960 px serve a portais, capas e miniaturas. */
export function caminhoCena(cena: string, periodo: Periodo, pequena = true): string {
  return `pixel/${cena}-${periodo}${pequena ? '-960' : ''}.webp`
}

export const duracaoTotal = (aula: Aula) => aula.capitulos.reduce((s, c) => s + c.duracao, 0)

/** Capítulo em que cai o segundo `t` do vídeo. */
export function capituloEm(aula: Aula, t: number): Capitulo {
  const caps = aula.capitulos
  for (let i = caps.length - 1; i >= 0; i--) if (t >= caps[i].inicio) return caps[i]
  return caps[0]
}

/** Índice da fala que está sendo dita no segundo `t` (-1 antes da primeira). */
export function falaEm(cap: Capitulo, t: number): number {
  let i = -1
  for (let k = 0; k < cap.falas.length; k++) { if (t >= cap.falas[k][0]) i = k; else break }
  return i
}

/** 75 → "1:15"; 3725 → "1:02:05". */
export function relogio(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60
  return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m)) + ':' + String(x).padStart(2, '0')
}

/** 4380 s → "1 h 13 min" (sem quebra de linha no meio); abaixo de uma hora, "45 min". */
export function minutos(segundos: number): string {
  const m = Math.round(segundos / 60)
  return (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`).replace(/ /g, '\u00a0')
}

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export interface Resultado {
  tipo: 'aula' | 'capitulo' | 'fala'
  titulo: string
  apoio: string
  /** Aula pronta e segundo exato; ausente nas aulas que ainda vêm. */
  slug?: string
  t?: number
  area: IdArea
  miniatura?: string
  /** Trecho que casou, para destacar no título. */
  marca?: string
}

/**
 * Busca da seção: título, tema e área das aulas (prontas e por vir), títulos dos capítulos e as falas da legenda.
 * Uma fala leva ao segundo exato em que é dita. Até 8 falas, até 12 resultados no total.
 */
export function buscar(consulta: string, limite = 12, soPublicados = false): Resultado[] {
  const q = normalizar(consulta.trim())
  if (q.length < 2) return []
  const termos = q.split(/\s+/).filter(Boolean)
  const casa = (texto: string) => { const n = normalizar(texto); return termos.every((t) => n.includes(t)) }
  const out: Resultado[] = []
  for (const area of AREAS) {
    for (const item of area.aulas) {
      if (soPublicados && (!item.slug || !AULAS[item.slug]?.youtubeId)) continue
      if (!casa(`${nomeDoItem(item)} ${area.nome}`)) continue
      out.push({ tipo: 'aula', titulo: nomeDoItem(item), apoio: liberado(item) ? area.nome : `${area.nome} · em breve`,
        slug: liberado(item) ? item.slug : undefined, t: liberado(item) ? 0 : undefined, area: area.id })
    }
  }
  for (const aula of Object.values(AULAS)) {
    if (soPublicados && !aula.youtubeId) continue
    for (const c of aula.capitulos) {
      if (c.emProducao || !casa(c.titulo)) continue
      out.push({ tipo: 'capitulo', titulo: `Capítulo ${c.n} · ${c.titulo}`, apoio: `Vídeo ${aula.numero} · começa em ${relogio(c.inicio)}`,
        slug: aula.slug, t: c.inicio, area: aula.area, miniatura: c.miniatura && `videoaulas/${aula.slug}/${c.miniatura}` })
    }
  }
  let falas = 0
  for (const aula of Object.values(AULAS)) {
    if (soPublicados && !aula.youtubeId) continue
    for (const c of aula.capitulos) {
      for (const [t, texto] of c.falas) {
        if (falas >= 8) break
        if (!casa(texto)) continue
        falas++
        out.push({ tipo: 'fala', titulo: texto, apoio: `Dito no vídeo ${aula.numero}, capítulo ${c.n} · ${relogio(t)}`,
          slug: aula.slug, t, area: aula.area, miniatura: c.miniatura && `videoaulas/${aula.slug}/${c.miniatura}`, marca: termos[0] })
      }
    }
  }
  return out.slice(0, limite)
}

/** Divide o texto em [antes, trecho, depois] no primeiro lugar em que o termo aparece (sem acento e sem caixa). */
export function destacar(texto: string, termo?: string): [string, string, string] {
  if (!termo) return [texto, '', '']
  const i = normalizar(texto).indexOf(normalizar(termo))
  if (i < 0) return [texto, '', '']
  return [texto.slice(0, i), texto.slice(i, i + termo.length), texto.slice(i + termo.length)]
}
