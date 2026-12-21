/**
 * Formato dos JSON do laudo (docs/planejador/conteudo/laudo/*.json; molde no DIRETOR, seção 3.4).
 * Faixas: "de" fechado, "ate" aberto exceto com ateInclusivo na faixa anterior ao corte; null = sem limite.
 */
export type Status = 'normal' | 'limitrofe' | 'alterado' | 'sem-referencia'

export interface Faixa { ateInclusivo?: boolean; de: number | null; ate: number | null; status: Status; grau?: string; texto: string; frase: string }
export interface Fonte { livro: string; edicao: string; capitulo: string; secao?: string; pagLivro: number | null; pagPdf: number | null; apoia?: string; conferir?: boolean }
export interface DefMedida {
  nome: string
  unidade?: string
  oQueMede?: string
  faixas: Faixa[]
  erroMedida?: { valor: number; texto: string; fonte?: string }
  nota?: string
  divergencia?: string
  sinal?: string
  fontes?: string[]
  semFonteLocal?: boolean
  conferir?: boolean
  foraDaAjuda?: boolean
  /** rótulos da tela que também são esta medida (quando o cartão não traz o id da ajuda) */
  rotulos?: string[]
  /** cartões com o mesmo id da ajuda mas outra grandeza ("Comprimento" × "Encurtamento"): só vale o rótulo listado */
  soRotulos?: boolean
}
export interface Classe { id: string; rotulo: string; criterio: string; [medida: string]: unknown }
export interface DefClassificacao {
  id: string
  nome: string
  regra: 'faixa-unica' | 'pior-das-medidas' | 'todas-as-medidas' | 'por-idade' | 'escolha-visual'
  medidas?: string[]
  classes: Classe[]
  discordancia?: string
  nota?: string
  fontes?: string[]
}
export interface RegraSintese { se?: string; frase?: string; e?: string; acrescenta?: string }
export interface ItemConduta { texto: string; fonte: string; se?: string }
export interface Contexto { id: string; pergunta: string; opcoes: string[]; nota?: string; semResposta?: string }
export interface PosOperatorio {
  /** "Avaliação pós-operatória" ou, no plano de fixação, "Avaliação da fixação" */
  titulo?: string
  /** casos da rota (o que vem depois de ":" na chave) que são radiografias pós-operatórias */
  casos: string[]
  /** medidas do implante e da redução, nesta ordem */
  medidas: string[]
  sintese: RegraSintese[]
  conduta: ItemConduta[]
}
export interface DadosLaudo {
  ferramenta: string
  titulo: string
  rota: string
  incidencia?: string
  versao: number
  revisadoPeloTales: boolean
  conferir: boolean
  contexto: Contexto[]
  medidas: Record<string, DefMedida>
  classificacoes: DefClassificacao[]
  sintese: RegraSintese[]
  conduta: Record<string, ItemConduta[]>
  posOperatorio?: PosOperatorio
  rodape?: string
  termos?: string[]
  fontes: Record<string, Fonte>
}

/** O que a tela entrega ao laudo: o cartão de medida já calculado pelo núcleo (nada é recalculado aqui). */
/** `nota`: a linha curta do cartão; quando o cartão mostra o valor absoluto, o sinal vem escrito nela ou na unidade */
export interface MedidaLida { valorExato?: number; id?: string; faixa?: string; rot: string; val: string; un?: string; nota?: string }
