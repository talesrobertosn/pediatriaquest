import {chaveTrecho,type exportarEstudo} from "./backupEstudo";
import type {BackupPerfil} from "./backupPerfil";
import type {Progresso} from "../flashcards/progresso";

type Estudo=ReturnType<typeof exportarEstudo>;

// A união pode recuperar itens ausentes antes de abrir o arquivo. Se alguém
// acabou de removê-los, é preciso comparar de novo antes de recuperá-los.
export function recuperariaExclusao(antes:string[],agora:string[],arquivo:string[]){
  const locais=new Set(agora),recebidos=new Set(arquivo);
  return antes.some(id=>!locais.has(id)&&recebidos.has(id));
}

export function conflitoEstudo(antes:Estudo,agora:Estudo,arquivo:Estudo){
  for(const campo of ["favoritos","lidos"] as const){
    if(recuperariaExclusao(antes[campo],agora[campo],arquivo[campo]))return true;
  }
  const nomes=(e:Estudo)=>e.filtros.map(f=>f.nome);
  if(recuperariaExclusao(nomes(antes),nomes(agora),nomes(arquivo)))return true;
  if(antes.ultimo&&!agora.ultimo&&arquivo.ultimo)return true;
  const posicoes=(e:Estudo)=>[...Object.keys(e.posicoes),...Object.keys(e.leituras??{})];
  if(recuperariaExclusao(posicoes(antes),posicoes(agora),posicoes(arquivo)))return true;
  // O mesmo trecho pode ter outro identificador em cópias antigas.
  for(const [id,marcas] of Object.entries(arquivo.grifos)){
    if(!marcas.length)continue;
    const trechos=new Set(marcas.map(chaveTrecho));
    const atuais=new Map(agora.grifos[id]?.map(m=>[m.id,m]));
    if(antes.grifos[id]?.some(m=>trechos.has(chaveTrecho(m))&&JSON.stringify(m)!==JSON.stringify(atuais.get(m.id))))return true;
  }
  return false;
}

export function conflitoPerfil(antes:BackupPerfil,agora:BackupPerfil,arquivo:BackupPerfil){
  if(antes.conquistas&&!agora.conquistas&&arquivo.conquistas)return true;
  return (["nome","etapa","prova"] as const).some(k=>antes.perfil?.[k]&&!agora.perfil?.[k]&&arquivo.perfil?.[k]);
}

export function conflitoCartoes(antes:Progresso,agora:Progresso,arquivo:Progresso){
  return recuperariaExclusao(Object.keys(antes.cartoes),Object.keys(agora.cartoes),Object.keys(arquivo.cartoes));
}
