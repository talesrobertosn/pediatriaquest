import {acervoOriginal} from "../../treino/acervo";
import {carregarComentario,comentarioDoAcervo,type Comentario} from "../../treino/comentarios";
import {aplicarEdicao,aplicarNoComentario,avisarEdicoes,type Edicao} from "../../treino/edicoes";
import {BUCKET,baseImagens} from "../../treino/imagens";
import type {FiguraQuestao,Questao} from "../../treino/tipos";
import {inserirFigura,montarExportacao,paraEdicao,paraFormulario} from "./formulario";
import {prepararImagem} from "./imagensQuestao";
import {cliente} from "./administrador";

/** As operações do editor. Quem decide o que cada conta pode fazer é o banco; aqui só se pede. */
type Resposta={versao:string|null;dados:Edicao|null;historico:Registro[]};
export type Registro={acao:"salvar"|"desfazer";dados:Edicao|null;quando:string;quem:string|null};
export type Listada={questao:string;dados:Edicao;quando:string;quem:string|null};
async function gerir<T>(acao:"listar"|"abrir"|"salvar"|"desfazer",item?:string,esperada?:string|null,novos?:Edicao):Promise<T>{
  const {data,error}=await (await cliente()).rpc("ped_edicoes_admin",{acao,item:item??null,esperada:esperada??null,novos:novos??null});
  if(!error) return data as T;
  if(error.code==="42501") throw Error("Só administradores podem editar. Confira se a sua conta continua aberta neste aparelho.");
  if(error.code==="P0001") throw Error("Outra pessoa mudou esta questão enquanto você editava. Copie o que escreveu e abra de novo.");
  if(error.code==="PGRST202") throw Error("O editor ainda não está ativo no servidor (falta a migração edicoes_questoes).");
  if(error.code==="23514") throw Error("O servidor recusou a edição: ela passou do tamanho ou tem um campo fora do formato.");
  throw Error("Não deu para falar com o servidor agora. Tente de novo em instantes.");
}

export type Aberta={original:Questao;comentario:Comentario|null}&Resposta;
async function doArquivo(id:string){
  const original=(await acervoOriginal()).find(q=>q.id===id);
  if(!original) throw Error("A questão "+id+" não está no acervo.");
  return {original,comentario:await carregarComentario(original)??comentarioDoAcervo(original)};
}
/** A questão do arquivo e a edição vigente, prontas para o formulário. */
export async function abrirQuestao(id:string):Promise<Aberta>{
  const [arquivo,resposta]=await Promise.all([doArquivo(id),gerir<Resposta>("abrir",id)]);
  return {...arquivo,...resposta};
}
export const formularioDe=(a:Aberta,edicao=a.dados)=>
  paraFormulario(a.original,aplicarEdicao(a.original,edicao??undefined),aplicarNoComentario(a.comentario,edicao?.comentario));

/** Grava só o que difere do arquivo. Se nada difere, a edição que havia é desfeita. */
export async function salvarFormulario(a:Aberta,f:ReturnType<typeof formularioDe>):Promise<Aberta>{
  const edicao=paraEdicao(f,a.original,a.comentario);
  const vazia=!Object.keys(edicao).length;
  if(vazia&&!a.versao) return a;
  const nova={...a,...await gerir<Resposta>(vazia?"desfazer":"salvar",a.original.id,a.versao,vazia?undefined:edicao)};
  avisarEdicoes();
  return nova;
}
export async function desfazerEdicao(a:Aberta):Promise<Aberta>{
  const nova={...a,...await gerir<Resposta>("desfazer",a.original.id,a.versao)};
  avisarEdicoes();
  return nova;
}

/** Reduz, converte e envia. Devolve a figura com o endereço público do bucket. */
export async function enviarImagem(arquivo:File,q:Questao,legenda:string):Promise<FiguraQuestao>{
  const {blob,extensao,tamanho,nome}=await prepararImagem(arquivo);
  const caminho=q.prova.id+"/"+q.numero+"/"+Date.now()+"-"+nome+"."+extensao;
  const {error}=await (await cliente()).storage.from(BUCKET).upload(caminho,blob,{contentType:blob.type,cacheControl:"31536000"});
  if(error) throw Error(/row-level|denied|unauthorized/i.test(error.message)?"O servidor recusou o envio: só administradores enviam imagens."
    :/bucket not found/i.test(error.message)?"O espaço de imagens ainda não existe no servidor (falta a migração edicoes_questoes)."
    :"Não deu para enviar a imagem agora. Tente de novo em instantes.");
  return {arquivo:baseImagens()+caminho,legenda,tamanho};
}

/** O atalho da sessão: põe a figura e já salva, por cima da edição mais recente. */
export async function salvarFigura(aberta:Aberta,destino:string,figura:FiguraQuestao){
  await salvarFormulario(aberta,inserirFigura(formularioDe(aberta),destino,figura));
}

export const listarEdicoes=()=>gerir<Listada[]>("listar");
export async function exportarEdicoes(){
  const itens=await Promise.all((await listarEdicoes()).map(async({questao,dados})=>{
    const {original,comentario}=await doArquivo(questao);
    return {original,edicao:dados,questao:aplicarEdicao(original,dados),comentario:aplicarNoComentario(comentario,dados.comentario)};
  }));
  return montarExportacao(itens);
}
