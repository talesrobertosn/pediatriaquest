import {chavePerfil,normalizarPerfil} from "./minha/perfil";
import {contaDoEstudo,gravar,ler} from "./historico";
import {contaPed} from "./imagens";
import {metaDaConta,usarMeta,usarSituacao} from "./situacaoConta";

/** O primeiro nome, quando o texto parece mesmo um nome (do Orto, Cabecalho.tsx). Senão, vazio: melhor sem nome que errado. */
export function primeiroNome(texto:unknown):string{
  const nome=typeof texto==="string"?texto.trim().split(/\s+/)[0]??"":"";
  if(nome.length<2||nome.length>20||!/^\p{L}[\p{L}'’-]*$/u.test(nome)) return "";
  return nome[0].toLocaleUpperCase("pt-BR")+(nome===nome.toLocaleUpperCase("pt-BR")?nome.slice(1).toLocaleLowerCase("pt-BR"):nome.slice(1));
}
export const arrumarNome=(v:string)=>v.replace(/\s+/g," ").trim();
export const nomeDoPerfil=()=>normalizarPerfil(ler(chavePerfil,null)).nome;
const daConta=(m:Record<string,unknown>)=>[m.nome,m.given_name,m.full_name,m.name];

/** O nome da conta vem primeiro: a ficha da Minha página é do aparelho, que pode ser de mais de uma pessoa. */
export function escolherNome(meta:Record<string,unknown>,perfil:string):string{
  return [...daConta(meta),perfil].map(primeiroNome).find(Boolean)??"";
}
export function usarNome(){
  const meta=usarMeta();
  return usarSituacao()==="ativa"?escolherNome(meta,nomeDoPerfil()):"";
}

const pulou=(usuario:string)=>"ped:nome-pulado:"+usuario;
/** Falta o nome na conta e a pessoa ainda não pulou o pedido. */
export function nomePendente(usuario:string,meta=metaDaConta()){
  const pulados=meta.perfil_pulados;
  return !daConta(meta).some(v=>typeof v==="string"&&v.trim())&&!(Array.isArray(pulados)&&pulados.includes("nome"))&&!ler(pulou(usuario),false);
}
async function atualizarConta(data:Record<string,unknown>){
  const conta=contaPed();
  if(!conta) return false;
  try{
    const {auth}=(await import("./PainelConta")).iniciar(conta.url,conta.chave);
    return !(await auth.updateUser({data})).error;
  }catch{return false}
}
/** Nos metadados da conta, como o Orto, e na ficha deste aparelho quando ela está sem nome (é ela que a cópia leva). */
export async function gravarNome(nome:string,sobrenome:string){
  const usuario=contaDoEstudo(),n=arrumarNome(nome).slice(0,40),s=arrumarNome(sobrenome).slice(0,60);
  if(n.length<2||!await atualizarConta({nome:n,...(s?{sobrenome:s}:{})})) return false;
  const perfil=normalizarPerfil(ler(chavePerfil,null));
  if(!perfil.nome&&contaDoEstudo()===usuario) gravar(chavePerfil,{...perfil,nome:n});
  return true;
}
export function pularNome(usuario:string){
  gravar(pulou(usuario),true);
  const antes=metaDaConta().perfil_pulados;
  void atualizarConta({perfil_pulados:[...new Set([...(Array.isArray(antes)?antes.map(String):[]),"nome"])]});
}
