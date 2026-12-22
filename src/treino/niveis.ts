import {contaPed} from "./imagens";
import {contaAtiva,exigeConta,usarSituacao,type Situacao} from "./situacaoConta";

/**
 * O que cada tipo de pessoa pode fazer no site: a única tabela de acesso (Tales, 22/12/2026). A situação da conta vem de
 * situacaoConta.ts; aqui ela vira um nível, e cada recurso diz o nível que pede. Um nível novo entra no fim de NIVEIS,
 * ganha a sua linha em nivelDe, e basta trocar o nível dos recursos que forem dele.
 *
 * O bloqueio é de interface: os arquivos do conteúdo são públicos. O que está fechado não vai para a página.
 */
export const NIVEIS=["visitante","conta"] as const;
export type Nivel=(typeof NIVEIS)[number];

export const PEDE={
  /** Responder, ver gabarito e comentário, marcar certeza, favoritar, anotar. */
  responder:"conta",
  /** Desempenho, cronograma, conquistas e Minha página com os dados da própria pessoa. */
  painel:"conta",
  /** Temas que mais caem, a lista inteira. */
  temas:"conta",
  /** O resumo depois do primeiro quarto. */
  resumoInteiro:"conta",
  /** Estudar os baralhos. A lista deles fica aberta. */
  flashcards:"conta",
  /** Preencher as calculadoras. Abrir e ver fica aberto. */
  calculadoras:"conta",
} as const satisfies Record<string,Nivel>;
export type Recurso=keyof typeof PEDE;

/** null: a sessão guardada ainda está sendo conferida. Sem servidor de contas (desenvolvimento local), tudo aberto. */
export function nivelDe(situacao:Situacao,comContas:boolean):Nivel|null{
  if(!comContas) return NIVEIS[NIVEIS.length-1];
  return situacao==="conferindo"?null:situacao==="ativa"?"conta":"visitante";
}
export type Acesso="livre"|"fechado"|"conferindo";
export const acessoDe=(nivel:Nivel|null,recurso:Recurso):Acesso=>
  nivel===null?"conferindo":NIVEIS.indexOf(nivel)>=NIVEIS.indexOf(PEDE[recurso])?"livre":"fechado";

/** Para usar no meio de uma ação (clique, tecla). Enquanto a conta é conferida, nada é barrado. */
export const fechado=(recurso:Recurso)=>
  acessoDe(nivelDe(contaAtiva()?"ativa":exigeConta()?"visitante":"conferindo",contaPed()!==null),recurso)==="fechado";
/** Para desenhar a tela. Muda sozinho quando a pessoa entra ou sai. */
export const usarAcesso=(recurso:Recurso):Acesso=>acessoDe(nivelDe(usarSituacao(),contaPed()!==null),recurso);
