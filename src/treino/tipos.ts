export type Prova = {id:string; nome:string; ano:number; tipo:"objetiva"|"discursiva"|"externa"|"simulado"; total:number; corrigidas:number; fonte:string};
/** Figura posta pelo administrador na questão: arquivo de public/figuras ou endereço do bucket do projeto. */
export type FiguraQuestao = {arquivo:string; legenda:string; tamanho?:[number,number]};
export type Questao = {
  id:string; // prova.id + ":" + numero
  prova:Prova; numero:number; enunciado?:string; alternativas?:string[]; gabarito?:string|null;
  imagem?:string; tamanhoImagem?:[number,number]; figuras?:FiguraQuestao[]; letras?:string; pagina?:number; destaque?:string;
  /** Já tem comentário publicado (posto no treino.json a partir de public/provas/comentarios). */
  comentada?:boolean;
  area:string; tema:string; subtema:string; comentario?:string; conceito?:string; alerta?:string; correta?:string; incorretas?:Record<string,string>;
  baseadaEm?:string[];
  referencias?:(string|{livro:string;edicao?:string;capitulo?:string;pagina?:string|number;url?:string})[]; porAlternativa?:Record<string,string>;
};
export type Tentativa = {id:string; resposta:string; certa:boolean|null; data:number; segundos:number; confianca?:"chute"|"duvida"|"seguro"; modo:Modo};
export type Modo = "treino"|"simulado";
export type Dados = {historico:Tentativa[]; favoritas:string[]; notas:Record<string,string>};
export type PainelProps = {questoes:Questao[]; dados:Dados; iniciar:(ids:string[],modo:Modo)=>void};
export type DesempenhoProps = PainelProps & {aba:string; favoritar:(id:string)=>void};
export type SessaoProps = {
  questoes:Questao[]; dados:Dados; modo:Modo; chave:string;
  registrar:(tentativas:Tentativa[])=>void; favoritar:(id:string)=>void; anotar:(id:string,texto:string)=>void;
  sair:()=>void; reiniciar:(ids:string[])=>void;
};
