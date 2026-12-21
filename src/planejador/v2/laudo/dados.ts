/**
 * Os JSON do laudo (docs/planejador/conteudo/laudo) e a ligação com as telas: chave da tela ("rota" ou
 * "rota:caso") → ferramenta do laudo, o contexto que o próprio caso já diz e se é radiografia pós-operatória.
 */
import type { DadosLaudo } from './tipos'

// Cada JSON vira um pacote independente. O nome do arquivo é o id da ferramenta.
const ARQUIVOS = import.meta.glob<DadosLaudo>('../../../../docs/planejador/conteudo/laudo/*.json', { import: 'default' })
const porId = new Map(Object.entries(ARQUIVOS).map(([caminho, carregar]) => [caminho.slice(caminho.lastIndexOf('/') + 1, -5), carregar]))
export const LAUDOS: Record<string, DadosLaudo> = Object.create(null)

/** rota da tela → ferramenta, quando o nome difere; casos com laudo próprio vêm por "rota:caso" */
const POR_CHAVE: Record<string, string | null> = {
  // Os comprimentos projetados usam os cartões e o prontuário genérico. Não herdam
  // as classificações de fratura e os limites de outras medidas da mesma região.
  'cotovelo:umero-distal': null, 'acetabulo:molde': null, 'calcaneo:lingua': null,
  pe: 'pe-halux', 'pe:retrope': 'pe-plano-cavo', 'pe:perfil': 'pe-plano-cavo', 'pe:plano': 'pe-plano-cavo', 'pe:cavo': 'pe-plano-cavo',
  'colo-femur': 'colo-do-femur', diafise: 'diafises-haste', supracondiliana: 'supracondiliana-infantil', metacarpo: 'metacarpos-falanges',
  acetabulo: 'acetabulo-pelve', placa: 'planalto-tibial', joelho: 'joelho-eixo', 'joelho-perfil': 'patela', quadril: 'atq',
}
/** o que o caso pronto já diz (o osso da diáfise, o diagnóstico da criança) */
const CONTEXTO: Record<string, Record<string, string>> = {
  diafise: { osso: 'fêmur' }, 'diafise:tibia': { osso: 'tíbia' },
  'quadril-infantil:epifisiolise': { diagnostico: 'epifisiólise' },
}

export function ferramentaDe(chave: string): string | null {
  if (POR_CHAVE[chave] === null) return null
  const [rota] = chave.split(':')
  const id = POR_CHAVE[chave] ?? POR_CHAVE[rota] ?? rota
  return porId.has(id) ? id : null
}

/** Resolve também as variantes do módulo, pois a troca de caso na tela pode não remontar a rota. */
export async function carregarLaudos(rota: string): Promise<void> {
  const chaves = [rota, ...Object.keys(POR_CHAVE).filter(k => k.startsWith(rota + ':'))]
  const ids = new Set(chaves.map(ferramentaDe))
  await Promise.all([...ids].map(async id => {
    if (!id || LAUDOS[id]) return
    const carregar = porId.get(id)!
    LAUDOS[id] = await carregar()
  }))
}

export function laudoDe(chave: string): DadosLaudo | null {
  const id = ferramentaDe(chave)
  if (!id) return null
  const d = LAUDOS[id]
  if (!d) return null
  // As três aulas infantis compartilham fontes e medidas, mas têm populações distintas.
  if (id !== 'quadril-infantil') return d
  if (chave === 'quadril-infantil:epifisiolise') {
    return { ...d, titulo: 'Epifisiólise', incidencia: 'AP bilateral para Klein ou perfil de rã para Southwick',
      contexto: [], classificacoes: [], conduta: { epifisiolise: d.conduta.epifisiolise } }
  }
  if (chave === 'quadril-infantil:perthes') {
    return { ...d, titulo: 'Perthes', incidencia: 'AP da bacia', contexto: [], conduta: {} }
  }
  return { ...d, titulo: 'Quadril infantil · displasia e migração', incidencia: 'AP da bacia',
    contexto: d.contexto.map(c => ({ ...c, opcoes: c.opcoes.filter(x => x !== 'epifisiólise') })),
    conduta: Object.fromEntries(Object.entries(d.conduta).filter(([k]) => k !== 'epifisiolise')) }
}
export const contextoDe = (chave: string): Record<string, string> => CONTEXTO[chave] ?? {}

/** radiografia pós-operatória: o caso está listado no bloco "posOperatorio" do JSON */
export function ehPosOp(chave: string): boolean {
  const d = laudoDe(chave), caso = chave.split(':')[1]
  return !!d?.posOperatorio && !!caso && d.posOperatorio.casos.includes(caso)
}
