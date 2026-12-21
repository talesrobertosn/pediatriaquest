import { composta, opcoesIncidencia, ROTULOS, VISTAS, type Incidencia, type Vista } from '../catalogo/entrega'

type EtapaVista = { vista?: string; marcos: string[] }
export function tipoVista(vista?: string): Vista | undefined {
  const v = vista?.trim().toLowerCase()
  if (v === 'ap' || v === 'pa') return 'ap'
  if (v === 'perfil' || v === 'lateral') return 'perfil'
  if (v === 'axial') return 'axial'
  if (v === 'oblíqua' || v === 'obliqua') return 'obliqua'
  return undefined
}
/** Usa a incidência declarada nas etapas, nunca a ordem ou o nome do arquivo. */
export function incidenciaDosMarcos(etapas: EtapaVista[], ids: string[]): Vista | undefined {
  const relevantes = etapas.filter((e) => e.marcos.some((id) => ids.includes(id)))
  if (!relevantes.length || relevantes.some((e) => !tipoVista(e.vista))) return undefined
  const declarados = new Set(relevantes.flatMap((e) => e.marcos))
  if (ids.some((id) => !declarados.has(id))) return undefined
  const vistas = new Set(relevantes.map((e) => tipoVista(e.vista)))
  return vistas.size === 1 ? [...vistas][0] : undefined
}
export function opcoesDasEtapas(etapas: EtapaVista[]) {
  const vistas = new Set(etapas.filter((e) => e.marcos.length).map((e) => tipoVista(e.vista)).filter(Boolean))
  return opcoesIncidencia.filter(({ v }) => !vistas.size || VISTAS[v].every((vista) => vistas.has(vista)))
}
export function incluiVista(incidencia: Incidencia, vista?: string) {
  const tipo = tipoVista(vista)
  return incidencia === 'nao-sei' || (!!tipo && VISTAS[incidencia].includes(tipo))
}
export function idsDaIncidencia(etapas: EtapaVista[], incidencia: Incidencia): string[] {
  return [...new Set(etapas.filter((e) => incluiVista(incidencia, e.vista)).flatMap((e) => e.marcos))]
}
export function faltaIncidencia(etapas: EtapaVista[], incidencia: Incidencia): boolean {
  if (incidencia === 'nao-sei') return variasVistas(etapas)
  return etapas.some((e) => !!e.vista && e.marcos.length > 0 && !incluiVista(incidencia, e.vista))
}

export function variasVistas(etapas: EtapaVista[]) {
  return new Set(etapas.filter((e) => e.marcos.length && e.vista).map((e) => tipoVista(e.vista) ?? e.vista?.trim().toLowerCase())).size > 1
}

/** Uma imagem própria sem recortes só pode alimentar um plano de cada vez. */
export function motivoBloqueioMotor(propria: boolean, incidencia: Incidencia | undefined, planos: number, multiplas: boolean) {
  if (!propria) return
  if (incidencia && composta(incidencia)) return 'Duas vistas estão na mesma imagem. Marque manualmente, pois a leitura automática ainda não separa as vistas.'
  if ((!incidencia || incidencia === 'nao-sei') && (multiplas || planos > 1)) return 'Escolha uma incidência antes de medir. O programa precisa saber qual vista está na imagem.'
  if (planos > 1) return 'Há mais de uma vista possível para esta imagem. Marque os pontos manualmente.'
}

/** Recorte da imagem (px da imagem inteira) que a rede no aparelho lê. */
export interface RecorteRede { x0: number; w: number; h: number }
type DescritorVista = { chave: string; extra?: boolean; incidencia?: Vista; x0: number; w: number; h: number; marcos: Record<string, unknown> }

/**
 * A rede no aparelho foi treinada e avaliada só na pelve AP. Ela roda com a incidência AP isolada declarada na
 * radiografia da pessoa, ou, no caso de exemplo, no recorte AP explícito da imagem composta (o descritor da vista).
 * Axial, AP + axial, "não sei" e casos sem vista AP declarada ficam desligados, com o motivo.
 */
export function vistaDaRede(propria: boolean, incidencia: Incidencia | undefined, chave: string, descritores: DescritorVista[], largura: number, altura: number):
  { recorte: RecorteRede; ids?: string[] } | { motivo: string } {
  if (propria) {
    if (incidencia === 'ap') return { recorte: { x0: 0, w: largura, h: altura } }
    if (!incidencia || incidencia === 'nao-sei') return { motivo: 'Desligada: informe a incidência AP em Marcar. A rede só lê a pelve em AP.' }
    return { motivo: `Desligada nesta vista (${ROTULOS[incidencia]}). A rede só lê a pelve em AP isolada.` }
  }
  const ap = descritores.filter((d) => d.chave === chave && !d.extra && d.incidencia === 'ap')
  if (ap.length !== 1) return { motivo: 'Desligada neste caso: não há uma vista AP separada para a rede ler.' }
  return { recorte: { x0: ap[0].x0, w: ap[0].w, h: ap[0].h }, ids: Object.keys(ap[0].marcos) }
}

/**
 * A rede de pelve entra no Medir sozinho deste plano? Só numa vista AP: no caso de exemplo, a vista declarada AP; na
 * radiografia da pessoa, a incidência AP informada, ou "não sei" quando a ferramenta só tem a vista AP (um plano só e
 * sem outras vistas possíveis: o motor já lê a imagem como AP). Axial, perfil e imagens compostas ficam sem a rede.
 */
export function redeNoPlano(propria: boolean, incidencia: Incidencia | undefined, vista: Vista | undefined, planos: number, multiplas: boolean): boolean {
  if (vista !== 'ap') return false
  if (!propria) return true
  if (incidencia === 'ap') return true
  return (!incidencia || incidencia === 'nao-sei') && planos === 1 && !multiplas
}
