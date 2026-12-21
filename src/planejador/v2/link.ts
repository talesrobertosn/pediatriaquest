import { opcoesIncidencia, type Incidencia } from './catalogo/entrega'
import { PREFIXO } from './salvos'

/**
 * Link do plano: o estado da tela (marcos, implantes, escolhas, escala) vai no próprio endereço, comprimido, no
 * parâmetro `p` do hash. Nada passa por servidor. A radiografia NUNCA entra: no caso de exemplo ela já está no app;
 * com a radiografia do usuário, o link leva só os marcos e os implantes (em fração da imagem) e quem abre precisa
 * abrir a mesma radiografia no próprio aparelho.
 */
export const PARAM = 'p'
/** com a radiografia do usuário: marcos e escolhas em fração da imagem, consumidos quando a pessoa abre a imagem */
export const chaveLinkPropria = (chave: string) => `v2:${chave}:link-propria`

// rotas cujas chaves na sessão têm outro nome (o módulo guarda pelo nome do núcleo)
const APELIDOS: Record<string, string[]> = { quadril: ['atq'], osteotomia: ['hto'], 'atlas-3d': ['atlas', 'atlas3d'] }

/** As chaves do planejador na sessão que pertencem a esta rota (todos os casos do módulo, nada de outro módulo). */
export function chavesDaRota(rota: string, s: Pick<Storage, 'length' | 'key' | 'getItem'> = sessionStorage): Record<string, string> {
  const nomes = [rota, ...(APELIDOS[rota] ?? [])]
  const r: Record<string, string> = {}
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i)
    if (!k || !k.startsWith(PREFIXO)) continue
    const partes = k.slice(PREFIXO.length).split(':')
    // a imagem nunca: nenhuma chave guarda imagem hoje, e um valor enorme (dataURL) fica de fora por garantia
    const v = s.getItem(k)
    if (v !== null && partes.some((p) => nomes.includes(p)) && v.length < 20000 && !v.includes('data:image')) r[k.slice(PREFIXO.length)] = v
  }
  return r
}

const b64url = (b: Uint8Array) => { let s = ''; b.forEach((x) => { s += String.fromCharCode(x) }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
const deB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
async function passar(dados: Uint8Array, t: CompressionStream | DecompressionStream) {
  const r = new Blob([dados as Uint8Array<ArrayBuffer>]).stream().pipeThrough(t)
  return new Uint8Array(await new Response(r).arrayBuffer())
}

/** Estado → texto curto para o endereço ("z" = comprimido; "j" = sem compressão, navegador antigo). */
export async function codificar(dados: Record<string, string>): Promise<string> {
  const bruto = new TextEncoder().encode(JSON.stringify(dados))
  if (typeof CompressionStream === 'undefined') return `j${b64url(bruto)}`
  return `z${b64url(await passar(bruto, new CompressionStream('deflate-raw')))}`
}
export async function decodificar(s: string): Promise<Record<string, string> | null> {
  try {
    const b = deB64url(s.slice(1))
    const txt = new TextDecoder().decode(s[0] === 'z' ? await passar(b, new DecompressionStream('deflate-raw')) : b)
    const v = JSON.parse(txt)
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    return Object.fromEntries(Object.entries(v).filter(([k, x]) => typeof k === 'string' && typeof x === 'string')) as Record<string, string>
  } catch { return null }
}

/** O endereço completo do plano: o hash atual (sem um `p` antigo) com o estado codificado. */
export async function montarLink(dados: Record<string, string>): Promise<string> {
  const [rota, q] = location.hash.replace(/^#/, '').split('?')
  const sp = new URLSearchParams(q ?? ''); sp.delete(PARAM); sp.set(PARAM, await codificar(dados))
  return `${location.origin}${location.pathname}#${rota}?${sp.toString()}`
}

/**
 * Ao abrir o app: se o endereço traz um plano, ele vai para a sessão (só as chaves do planejador) e sai do endereço.
 * Devolve se trouxe, e se era de radiografia própria.
 */
let emCurso: Promise<{ veio: boolean; propria: boolean }> | null = null
export function receberLink(): Promise<{ veio: boolean; propria: boolean }> {
  const p = new URLSearchParams(location.hash.split('?')[1] ?? '').get(PARAM)
  // chamada repetida (efeito duplo do React em desenvolvimento): espera a mesma leitura, não abre a tela antes
  if (!p) return emCurso ?? Promise.resolve({ veio: false, propria: false })
  emCurso = lerLink(p)
  return emCurso
}
async function lerLink(p: string): Promise<{ veio: boolean; propria: boolean }> {
  const [rota, q] = location.hash.replace(/^#/, '').split('?')
  const sp = new URLSearchParams(q ?? '')
  sp.delete(PARAM)
  history.replaceState(null, '', `${location.pathname}${location.search}#${rota}${sp.toString() ? `?${sp}` : ''}`)
  const dados = await decodificar(p)
  if (!dados) return { veio: false, propria: false }
  let propria = false
  try {
    for (const [k, v] of Object.entries(dados)) { sessionStorage.setItem(PREFIXO + k, v); if (k.endsWith(':link-propria')) propria = true }
  } catch { return { veio: false, propria: false } }
  avisoLink = propria ? 'Plano aberto pelo link, sem a radiografia: abra a mesma imagem para ver os marcos nela.' : 'Plano aberto pelo link.'
  return { veio: true, propria }
}
let avisoLink: string | null = null
/** O recado de "plano aberto pelo link", uma vez só (a primeira tela que abre mostra). */
export const tomarAvisoLink = () => { const a = avisoLink; avisoLink = null; return a }

/** Marcos (px) → fração da imagem, e de volta: o link da radiografia própria não depende do tamanho do arquivo. */
export const emFracao = (p: Record<string, { x: number; y: number }>, w: number, h: number) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { x: +(v.x / w).toFixed(5), y: +(v.y / h).toFixed(5) }]))
export const deFracao = (p: Record<string, { x: number; y: number }>, w: number, h: number) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { x: v.x * w, y: v.y * h }]))

/** As coordenadas incluem sugestões e moldes. Links antigos não registravam confirmações. */
export function postosDoLink(link: { m: Record<string, unknown>; postos?: unknown }): string[] {
  const postos = new Set(Array.isArray(link.postos) ? link.postos : [])
  return Object.keys(link.m).filter((k) => postos.has(k))
}

// Um arquivo com vista explícita só herda pontos e escala de um plano da mesma vista.
export function planoCompativel<T extends { incidencia?: unknown }>(arquivo: Incidencia | undefined, plano: T | null): T | null {
  return !arquivo || arquivo === 'nao-sei' || arquivo === plano?.incidencia ? plano : null
}

/** Ao escolher o arquivo pelo menu não há seletor de incidência. Preserve a vista declarada no link. */
export function incidenciaAoReabrir(arquivo: Incidencia | undefined, link: unknown): Incidencia {
  if (arquivo && arquivo !== 'nao-sei') return arquivo
  return opcoesIncidencia.find(({ v }) => v === link)?.v ?? 'nao-sei'
}
