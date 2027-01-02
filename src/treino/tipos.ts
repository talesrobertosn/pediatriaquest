export type Prova = {id:string; nome:string; ano:number; tipo:"objetiva"|"discursiva"|"externa"|"simulado"; total:number; corrigidas:number; fonte:string;
  /** A banca só divulgou o gabarito preliminar. */
  preliminar?:boolean;
  /** Versão do arquivo com o texto desta prova (só no índice leve). */
  texto?:string};
/** Figura posta pelo administrador na questão: arquivo de public/figuras ou endereço do bucket do projeto. */
export type FiguraQuestao = {arquivo:string; legenda:string; tamanho?:[number,number]};
export type Questao = {
  id:string; // prova.id + ":" + numero
  prova:Prova; numero:number; enunciado?:string; alternativas?:string[]; gabarito?:string|null; provavel?:string;
  /** No índice dos painéis, comprimentos do enunciado e das alternativas para a questão do dia. */
  caracteres?:[number,number];
  /** No índice leve: a questão tem enunciado, que ainda não foi baixado. */
  temEnunciado?:boolean;
  /** Identificador comum a itens externos idênticos no índice sem texto. */
  equivalente?:string;
  imagem?:string; tamanhoImagem?:[number,number]; figuras?:FiguraQuestao[]; letras?:string; pagina?:number; destaque?:string;
  /** Já tem comentário publicado (posto no treino.json a partir de public/provas/comentarios). */
  comentada?:boolean;
  area:string; tema:string; subtema:string; comentario?:string; conceito?:string; alerta?:string; correta?:string; incorretas?:Record<string,string>;
  baseadaEm?:string[];
  referencias?:(string|{livro:string;edicao?:string;capitulo?:string;pagina?:string|number;url?:string})[]; porAlternativa?:Record<string,string>;
};
/** Vale para a questão completa e para a do índice leve. */
export const semEnunciado=(q:Pick<Questao,"enunciado"|"temEnunciado">)=>!q.enunciado?.trim()&&!q.temEnunciado;
/** Veio do índice leve e o texto ainda não chegou. */
export const faltaTexto=(q:Pick<Questao,"enunciado"|"temEnunciado">)=>!!q.temEnunciado&&!q.enunciado;
export type Tentativa = {id:string; resposta:string; certa:boolean|null; data:number; segundos:number; confianca?:"chute"|"duvida"|"seguro"; modo:Modo};
export type Modo = "treino"|"simulado";
export type Dados = {historico:Tentativa[]; favoritas:string[]; notas:Record<string,string>};
/** O que valia para cada questão antes da revisão: no fim, o resultado diz o que mudou. */
export type RevisaoDaSessao = {recuperacaoAtiva:boolean; antes:Record<string,{c:boolean|null;q:number;sequencia:number}>};
export type Iniciar = (ids:string[],modo:Modo,revisao?:boolean,minutos?:number)=>void;
export type PainelProps = {questoes:Questao[]; dados:Dados; iniciar:Iniciar};
export type DesempenhoProps = PainelProps & {aba:string; favoritar:(id:string)=>void};
export type SessaoProps = {
  questoes:Questao[]; dados:Dados; modo:Modo; chave:string;
  registrar:(tentativas:Tentativa[],exigirGravacao?:boolean)=>boolean|void; favoritar:(id:string)=>void; anotar:(id:string,texto:string)=>void;
  sair:()=>void; reiniciar:(ids:string[])=>void;
  /** O acervo inteiro, para refazer erros de outros dias e treinar um tema ao fim da sessão. */
  acervo:Questao[]; iniciar:Iniciar; revisao?:RevisaoDaSessao; titulo:string;
  /** Tempo total escolhido ao montar o simulado, em minutos. */
  minutos?:number;
};
