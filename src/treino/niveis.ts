import {contaPed} from "./imagens";
import {acessoCompleto,usarAcessoCompleto} from "./cota";
import {contaAtiva,exigeConta,usarSituacao,type Situacao} from "./situacaoConta";

/**
 * O que cada tipo de pessoa pode fazer no site: a única tabela de acesso (Tales, 22/12/2026). A situação da conta vem de
 * situacaoConta.ts; aqui ela vira um nível, e cada recurso diz o nível que pede. Um nível novo entra no fim de NIVEIS,
 * ganha a sua linha em nivelDe, e basta trocar o nível dos recursos que forem dele.
 *
 * O bloqueio é de interface: os arquivos do conteúdo são públicos. O que está fechado não vai para a página.
 */
export const NIVEIS=["visitante","conta","assinante"] as const;
export type Nivel=(typeof NIVEIS)[number];

export const PEDE={
  /** Responder, ver gabarito e comentário, marcar certeza, favoritar, anotar. */
  responder:"conta",
  /** Desempenho, cronograma, conquistas e Minha página com os dados da própria pessoa. */
  painel:"conta",
  /** Temas que mais caem, a lista inteira. */
  temas:"assinante",
  /** O resumo depois do trecho inicial. */
  resumoInteiro:"assinante",
  /** O cronograma da própria pessoa. A montagem de exemplo fica aberta. */
  cronograma:"assinante",
  /** Como a turma respondeu, e o treino pelas que a turma mais erra. */
  turma:"assinante",
  /** Estudar os baralhos. A lista deles fica aberta. */
  flashcards:"conta",
  /** Preencher as calculadoras. Abrir e ver fica aberto. */
  calculadoras:"conta",
  demaisCalculadoras:"assinante",
  atlasCompleto:"assinante",
} as const satisfies Record<string,Nivel>;
export type Recurso=keyof typeof PEDE;

/** As duas ferramentas interativas da capa e todos os endereços das curvas. */
export const curvasDeCrescimento=(id:string)=>["curvas","peso-para-idade","imc-para-idade","estatura-para-idade"].includes(id);
export const calculadoraDeConta=(id:string)=>curvasDeCrescimento(id)||id==="pressao";

/**
 * null: a sessão guardada ainda está sendo conferida. Sem servidor de contas (desenvolvimento local), tudo aberto.
 * `completo` vem de cota.ts: com o limite desligado (padrão), toda conta vale como assinante e nada muda. Aprovado por
 * Tales em 23/12/2026; as cotas de questões e flashcards são contadas à parte, no servidor.
 */
export function nivelDe(situacao:Situacao,comContas:boolean,completo:boolean|null=true):Nivel|null{
  if(!comContas) return NIVEIS[NIVEIS.length-1];
  if(situacao!=="ativa") return situacao==="conferindo"?null:"visitante";
  return completo?"assinante":"conta";
}
export type Acesso="livre"|"fechado"|"conferindo";
export const acessoDe=(nivel:Nivel|null,recurso:Recurso,completo:boolean|null=true):Acesso=>
  nivel===null||nivel==="conta"&&completo===null&&PEDE[recurso]==="assinante"?"conferindo":NIVEIS.indexOf(nivel)>=NIVEIS.indexOf(PEDE[recurso])?"livre":"fechado";

/** Para usar no meio de uma ação (clique, tecla). Enquanto a conta é conferida, nada é barrado. */
export const fechado=(recurso:Recurso)=>
  acessoDe(nivelDe(contaAtiva()?"ativa":exigeConta()?"visitante":"conferindo",contaPed()!==null,acessoCompleto()),recurso,acessoCompleto())==="fechado";
/** Para desenhar a tela. Muda sozinho quando a pessoa entra ou sai. */
export function usarAcesso(recurso:Recurso):Acesso{
  const situacao=usarSituacao(),completo=usarAcessoCompleto();
  return acessoDe(nivelDe(situacao,contaPed()!==null,completo),recurso,completo);
}
