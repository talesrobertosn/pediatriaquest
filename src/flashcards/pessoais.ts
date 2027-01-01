import {useMemo,useSyncExternalStore} from "react";
import {gravar} from "../treino/historico";
import {chaveFlashcards} from "./progresso";
import type {ItemIndice} from "./tipos";

export type Pessoal = {id:string; assunto:string; frente:string; verso:string; em:number};
export type Texto = Pick<Pessoal,"assunto"|"frente"|"verso">;
const chave = () => chaveFlashcards()+":pessoais";
const evento = "ped:cartoes-pessoais";
export const avisarPessoais=()=>window.dispatchEvent(new Event(evento));
function ler(){
  try { return localStorage.getItem(chave()) ?? "[]"; } catch { return ""; }
}
function interpretar(bruto:string):Pessoal[] | null {
  try {
    const itens=JSON.parse(bruto);
    return Array.isArray(itens) && itens.every(c=>c && /^meu-[a-f0-9-]{36}$/.test(c.id)
      && Number.isSafeInteger(c.em) && [c.assunto,c.frente,c.verso].every(t=>typeof t==="string" && t.trim())) ? itens : null;
  } catch { return null; }
}
export function exportarPessoais(){
  const itens=interpretar(ler());
  if(!itens)throw Error("Não foi possível ler os cartões pessoais.");
  return itens.map(({id,assunto,frente,verso,em})=>({id,assunto,frente,verso,em}));
}
/** Mesmos limites do editor. Um cartão divergente não recebe a agenda de outro texto. */
export function prepararPessoais(valor:unknown){
  if(valor===undefined)return;
  if(!Array.isArray(valor))throw Error();
  const vistos=new Set<string>();
  const local=exportarPessoais();
  const porId=new Map(local.map(c=>[c.id,c]));
  const novos:Pessoal[]=[],conflitos:Pessoal[]=[];
  for(const item of valor){
    if(!item||typeof item.id!=="string"||!/^meu-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(item.id)
      ||vistos.has(item.id)||!Number.isSafeInteger(item.em)||item.em<0||item.em>Date.now()+86400000
      ||![item.assunto,item.frente,item.verso].every(t=>typeof t==="string"&&t.trim())
      ||item.assunto.length>200||item.frente.length>20000||item.verso.length>20000)throw Error();
    const {id,assunto,frente,verso,em}=item;
    vistos.add(id);
    const anterior=porId.get(id);
    if(!anterior)novos.push({id,assunto,frente,verso,em});
    else if(assunto!==anterior.assunto||frente!==anterior.frente||verso!==anterior.verso)
      conflitos.push({id,assunto,frente,verso,em});
  }
  return {chave:chave(),local,novos,conflitos};
}
type Previa=NonNullable<ReturnType<typeof prepararPessoais>>;
export function previaAtual(p:Previa){
  try{return p.chave===chave()&&JSON.stringify(exportarPessoais())===JSON.stringify(p.local)}
  catch{return false}
}
export function unirPessoais(p:Previa){
  if(!previaAtual(p))return false;
  if(!p.novos.length)return true;
  if(!gravar(p.chave,[...p.novos,...p.local]))return false;
  avisarPessoais();
  return true;
}

function assinar(cb:()=>void){
  window.addEventListener(evento,cb);
  window.addEventListener("storage",cb);
  return ()=>{window.removeEventListener(evento,cb);window.removeEventListener("storage",cb)};
}
export function usePessoais(){
  const bruto=useSyncExternalStore(assinar,ler);
  return useMemo(()=>interpretar(bruto),[bruto]);
}

// Releia antes de gravar para preservar alterações de outras abas. Nunca substitua dados ilegíveis.
export function alterarPessoal(anterior:Pessoal | undefined, texto:Texto | null){
  const itens=interpretar(ler());
  if(!itens)return false;
  const i=itens.findIndex(c=>c.id===anterior?.id);
  if(anterior && itens[i]?.em!==anterior.em)return false;
  if(texto){
    const assunto=texto.assunto.trim(), frente=texto.frente.trim(), verso=texto.verso.trim();
    if(!assunto || !frente || !verso || assunto.length>200 || frente.length>20000 || verso.length>20000)return false;
    const novo={assunto,frente,verso,id:anterior?.id ?? "meu-"+crypto.randomUUID(),em:Math.max(Date.now(),(anterior?.em??0)+1)};
    if(anterior)itens[i]=novo;
    else itens.unshift(novo);
  }else if(anterior)itens.splice(i,1);
  else return false;
  if(!gravar(chave(),itens))return false;
  avisarPessoais();
  return true;
}

export function incluirPessoais(publicados:ItemIndice[], pessoais:Pessoal[]):ItemIndice[]{
  const grupos=new Map<string,Pessoal[]>();
  for(const c of pessoais){
    if(!grupos.has(c.assunto))grupos.set(c.assunto,[]);
    grupos.get(c.assunto)!.push(c);
  }
  return [...publicados,...Array.from(grupos,([subtema,cartoes])=>({
    area:"Meus cartões",subtema,caminho:"meus/"+cartoes.map(c=>c.id).sort()[0],cobrado:0,
    ids:cartoes.map(c=>c.id),pessoais:cartoes
  }))];
}
