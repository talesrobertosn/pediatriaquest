import {contaPed} from "../imagens"
import {contaDoEstudo} from "../historico"

export type TipoEdicaoSN = 'mensal' | 'vespera'
/** Letra nova marcada (A–E). */
export type LetraSN = 'A' | 'B' | 'C' | 'D' | 'E'
/** {id_questao: letra nova | null (apagada)}. */
export type RespostasSN = Record<string, LetraSN | null>
/** A parte pública da configuração do sorteio. */
export interface ConfigPublicaSN { provas?: string[]; cotas?: Record<string, number> }

/** Configuração completa do sorteio, guardada pelo painel para transparência. */
export interface ConfigSorteioSN {
  provas?: string[]
  peso_recentes?: number
  anos_recentes?: number
  cotas?: Record<string, number>
  nivel_alto_pct?: number
  [chave: string]: unknown
}

export interface MinhaParticipacaoSN {
  iniciado_em: string
  prazo_em: string
  entregue_em: string | null
  acertos: number | null
  total: number | null
  segundos: number | null
  no_tempo: boolean | null
  /** Quantas questões têm letra marcada. */
  respondidas: number
}

export interface EdicaoResumidaSN { edicao: string; titulo: string; tipo: TipoEdicaoSN }

export interface AnteriorSN extends EdicaoResumidaSN {
  minha: { acertos: number | null; total: number | null; no_tempo: boolean | null } | null
}

/** sn_obter. Sem edição publicada (ou a pedida não existe), `edicao` e os campos dela vêm null. */
export interface EdicaoSN {
  edicao: string | null
  tipo: TipoEdicaoSN | null
  titulo: string | null
  descricao: string | null
  destaque_inicio: boolean | null
  aberto_a_todos: boolean | null
  config: ConfigPublicaSN | null
  abre_em: string | null
  fecha_em: string | null
  duracao_min: number | null
  total: number | null
  por_area: Array<{ area: string; n: number }>
  /** Entregas na edição; null quando são menos de 10. */
  participantes: number | null
  /** Inscritos na edição; null quando são menos de 10. */
  inscritos: number | null
  /** Quando a pessoa se inscreveu (null: não inscrita ou visitante). */
  minha_inscricao: string | null
  proximas: (EdicaoResumidaSN & {abre_em:string})[]
  tambem_no_ar: EdicaoResumidaSN[]
  minha: MinhaParticipacaoSN | null
  /** Até 12 edições encerradas, mais recente primeiro. */
  anteriores: AnteriorSN[]
  /** Relógio do servidor. */
  agora: string
}

/** sn_destaque_inicio: a chamada da página inicial (null quando não há o que chamar). */
export interface DestaqueInicioSN {
  edicao: string
  titulo: string
  tipo: TipoEdicaoSN
  abre_em: string
  fecha_em: string
  total: number
  duracao_min: number
  inscrito: boolean
  minha_situacao: null | 'andamento' | 'entregue'
}

/** sn_inscrever e sn_cancelar_inscricao. inscritos: null quando são menos de 10. */
export interface InscricaoSN { inscrito_em: string | null; inscritos: number | null }

export interface ItemProvaSN { ordem: number; id_questao: string; permutacao: string }

/** sn_iniciar. Não traz gabarito. */
export interface InicioSN {
  agora: string
  edicao: string
  iniciado_em: string
  prazo_em: string
  duracao_min: number
  itens: ItemProvaSN[]
  respostas: RespostasSN
  revisar: string[]
}

export interface SalvoSN { salvo_em: string }

/** sn_entregar. */
export interface EntregaSN {
  acertos: number
  total: number
  segundos: number
  no_tempo: boolean
  por_area: Record<string, { certas: number; total: number }>
}

export interface ResultadoSN {
  acertos: number
  total: number
  segundos: number
  no_tempo: boolean
  entregue_em: string
  posicao: number | null
  /** Entregas no prazo. */
  colocados: number
  percentil: number | null
  /** Média de acerto (%) das entregas no prazo. */
  media: number | null
  media_segundos: number | null
  /** media: média de acerto (%) da área entre as entregas no prazo. */
  por_area: Array<{ area: string; certas: number; total: number; media: number | null }>
  encerrada: boolean
}

export interface LinhaRankingSN { posicao: number; apelido: string; acertos: number; total: number; segundos: number; eh_voce: boolean }

/** sn_ranking. Com área, acertos e total são os da área. */
export interface RankingSN {
  colocados: number
  top: LinhaRankingSN[]
  voce: { posicao: number; acertos: number; total: number; segundos: number } | null
  /** Vazio enquanto a edição tem menos de 10 entregas no prazo. */
  melhores_por_area: Array<{ area: string; apelido: string; certas: number; total: number }>
}

/** Uma linha de sn_gabarito. */
export interface ItemGabaritoSN { ordem: number; id_questao: string; permutacao: string; gabarito: LetraSN; marcada: LetraSN | null }

/** Uma edição no painel (sn_admin_listar e o retorno das demais funções do admin). */
export interface EdicaoAdminSN {
  edicao: string
  tipo: TipoEdicaoSN
  titulo: string
  descricao: string | null
  destaque_inicio: boolean
  config: ConfigSorteioSN
  aberto_a_todos: boolean
  abre_em: string
  fecha_em: string
  duracao_min: number
  publicado: boolean
  total: number
  inscritos: number
  participantes: number
  entregas: number
  /** Média de acerto (%) das entregas no prazo. */
  media: number | null
  ids: string[]
  itens: ItemAdminSN[]
}

/** Um item enviado pelo painel; o gabarito novo é calculado no servidor. */
export interface ItemAdminSN {
  ordem: number
  id_questao: string
  area: string
  foco: string | null
  gabarito_original: LetraSN
  permutacao: string
}

export interface EstatisticasSN {
  inscritos: number
  participantes: number
  entregas: number
  no_tempo: number
  media: number | null
  por_area: Array<{ area: string; certas: number; total: number; media: number | null }>
  mais_erradas: Array<{ id_questao: string; ordem: number; erros: number; total: number }>
}

export class AgendaIndisponivel extends Error {
  constructor(){super("A agenda do Simulado Nacional está temporariamente indisponível. Volte mais tarde para conferir as edições.")}
}

export function erroDaChamada(nome:string,erro:{code?:string;message:string}){
  if((nome==="obter"||nome==="destaque_inicio")&&
    (erro.code==="PGRST202"||erro.code==="42883"))return new AgendaIndisponivel()
  return new Error(erro.message)
}

export async function chamar<T>(nome:string,parametros:Record<string,unknown>={},dono=contaDoEstudo()):Promise<T>{
  const conta=contaPed()
  if(!conta)throw Error("indisponivel")
  const cliente=(await import("../PainelConta")).iniciar(conta.url,conta.chave)
  if(dono!==contaDoEstudo())throw Error("conta")
  const {data,error}=await cliente.rpc("sn_"+nome,parametros).abortSignal(AbortSignal.timeout(15000))
  if(dono!==contaDoEstudo())throw Error("conta")
  if(error)throw erroDaChamada(nome,error)
  return data as T
}
export const link=(edicao:string)=>"#/simulado-nacional/"+encodeURIComponent(edicao)
