import type {Estado} from "./sessao/motor";
import type {Dados,Modo,RevisaoDaSessao,Tentativa} from "./tipos";
import {proximoRegistro,type RegistroQuestao} from "../estado/revisao";
import {gavetaDoModelo} from "./modelo/gaveta";

export function registros(dados:Dados) {
  const mapa:Record<string,RegistroQuestao> = {};
  for(const t of dados.historico) {
    mapa[t.id] = proximoRegistro(mapa[t.id],t.certa,t.data,t.confianca,t.resposta);
  }
  return mapa;
}

const chaveLembrar="ped:revisao:lembrar-antes:v1";
/** Recuperação ativa: na revisão, as alternativas só aparecem depois de a pessoa tentar lembrar. */
export const lembrarAntes=()=>ler<boolean>(chaveLembrar,false)===true;
export const mudarLembrarAntes=(v:boolean)=>gravar(chaveLembrar,v);
export function montarRevisao(ids:string[],dados:Dados):RevisaoDaSessao{
  const r=registros(dados);
  return {recuperacaoAtiva:lembrarAntes(),antes:Object.fromEntries(ids.filter(i=>r[i]).map(i=>[i,{c:r[i].c,q:r[i].q,sequencia:r[i].sequencia??0}]))};
}

export type Rodada = {chave:string; ids:string[]; modo:Modo; inicio:number; titulo:string; revisao?:RevisaoDaSessao; minutos?:number};
const original = "ped:estudo:v1";
const dono = "ped:estudo:dono:v1";
const separado = "ped:estudo:separado:v1";
const chaveVisitante=()=>ler<string>(dono,"") ? original+":visitante" : original;
export let chaveDados = chaveVisitante();

export function treinoVisitante(){
  const chave=chaveVisitante();
  if(vinculo.usuario && chave===chaveDados)return null;
  const d=ler<Dados|null>(chave,null);
  if(!d||!Array.isArray(d.historico)||!Array.isArray(d.favoritas)||
    !d.notas||typeof d.notas!=="object"||Array.isArray(d.notas))return null;
  return d.historico.length||d.favoritas.length||Object.keys(d.notas).length?d:null;
}
export function contagemVisitante(d:Dados){
  const n=Object.keys(d.notas).length;
  return [d.historico.length===1?"1 resposta":d.historico.length+" respostas",
    n===1?"1 nota":n+" notas",d.favoritas.length===1?"1 favorita":d.favoritas.length+" favoritas"].join(" · ");
}

// Identidade em memória. Uma saída seguida de novo login também invalida operações antigas.
let vinculo:{usuario:string|null}={usuario:null};
export let versaoConta=0;
export const contaDoEstudo=()=>vinculo.usuario;
export function vigiarConta(usuario:string|null=vinculo.usuario){
  const inicio=vinculo;
  return ()=>inicio===vinculo && inicio.usuario===usuario;
}

// Apenas a sessão já presente na atualização pode assumir o histórico legado.
// Logins posteriores têm seu próprio espaço, inclusive em computadores compartilhados.
export function selecionarEstudo(usuario:string | null, legado=false){
  let titular=ler<string>(dono,"");
  if(usuario && legado && !titular && !ler(separado,false) && ler<Dados | null>(original,null)){
    if(gravar(dono,usuario))titular=usuario;
  }
  if(usuario && !titular)gravar(separado,true);
  const proxima=usuario ? (titular===usuario?original:original+":"+usuario)
    : titular ? original+":visitante" : original;
  if(vinculo.usuario===usuario && chaveDados===proxima)return;
  vinculo={usuario};
  versaoConta++;
  chaveDados=proxima;
  chaveSessoes=indiceRodadas();
  window.dispatchEvent(new StorageEvent("storage",{key:chaveDados}));
}
export function pertenceAConta(chave:string,usuario:string){
  return !!usuario && usuario!=="visitante" &&
    (chave===original+":"+usuario || (chave===original&&ler<string>(dono,"")===usuario));
}
// As sessões antigas seguem o mesmo espaço do histórico original.
// A chave da URL nunca escolhe o titular nem o prefixo do armazenamento.
const indiceRodadas=()=>"ped:rodadas:v1"+chaveDados.slice(original.length);
export let chaveSessoes=indiceRodadas();
export function chaveSessao(id:string){
  const prefixo=chaveDados===original?"ped-sessao:":chaveDados+":sessao:";
  return prefixo+id;
}

export function abrirRodada(ids:string[],modo:Modo,titulo:string,revisao?:RevisaoDaSessao,minutos?:number){
  if(!ids.length)return false;
  // Sem conta a sessão também abre, para ler. Quem pede a conta é a resposta (Sessao.tsx).
  const chave=crypto.randomUUID();
  const lista=[{chave,ids,modo,inicio:Date.now(),titulo,...(revisao?{revisao}:{}),...(minutos&&modo==="simulado"?{minutos}:{})},...rodadas()];
  if(!gravar(chaveSessoes,lista.slice(0,30)))return false;
  for(const antiga of lista.slice(30)){
    try{localStorage.removeItem(chaveSessao(antiga.chave))}catch{ /* O índice já foi salvo. */ }
  }
  location.hash="#/sessao/"+chave;
  return true;
}

export function ler<T>(chave:string,padrao:T):T {
  const modelo=gavetaDoModelo(chave);
  if(modelo) return (modelo.get(chave) as T|undefined) ?? padrao;
  try {return JSON.parse(localStorage.getItem(chave) ?? "null") ?? padrao}
  catch {return padrao}
}
export function gravar(chave:string,valor:unknown){
  const modelo=gavetaDoModelo(chave);
  if(modelo){modelo.set(chave,valor);return true}
  try {
    localStorage.setItem(chave,JSON.stringify(valor));
    if(typeof window!=="undefined" && (chave==="ped:perfil:v1" || chave==="ped:conquistas:v1"))
      window.dispatchEvent(new Event("ped:perfil-alterado"));
    return true;
  }
  catch {return false}
}
export function lerDados():Dados {
  return ler(chaveDados,{historico:[],favoritas:[],notas:{}});
}
export function rodadas():Rodada[] {return ler(chaveSessoes,[])}
export function entregaIncompleta(estado:Pick<Estado,"fim"|"recibo">){
  const recibo=estado.recibo;
  return estado.fim&&Array.isArray(recibo?.pendentes)&&
    !lerDados().historico.some(t=>t.id===recibo.id&&t.data===recibo.data);
}
export function progresso(r:Rodada) {
  const salvo=ler(chaveSessao(r.chave),{pos:0,fim:false});
  return entregaIncompleta(salvo)?{...salvo,fim:false}:salvo;
}
export function acrescentar(d:Dados,novas:Tentativa[]):Dados {
  const unicas = new Map<string,Tentativa>();
  for(const t of [...d.historico,...novas]) unicas.set(t.id+"/"+t.data,t);
  return {...d,historico:[...unicas.values()].sort((a,b)=>a.data-b.data)};
}
