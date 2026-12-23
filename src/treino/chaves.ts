import type {Questao} from "./tipos";

export function origemChave(q:Questao){
  if(q.prova.tipo==="discursiva") return "Autoavaliação";
  if(!q.gabarito) return q.provavel?"Resposta provável":"Sem gabarito";
  if(q.prova.tipo==="simulado") return "Gabarito autoral";
  if(q.prova.tipo==="objetiva"&&q.prova.ano===2021) return "Chave provisória";
  if(q.prova.preliminar) return "Gabarito preliminar da banca";
  return "Gabarito da banca";
}

export function estimada(q:Questao){
  const origem=origemChave(q);
  return origem==="Resposta provável"||origem==="Chave provisória"||origem==="Gabarito preliminar da banca";
}

export function resumoChaves(ids:string[],mapa:Map<string,Questao>,contar=true){
  const grupos=new Map<string,number>();
  for(const id of ids){
    const q=mapa.get(id);
    if(!q) continue;
    const nome=origemChave(q);
    grupos.set(nome,(grupos.get(nome)??0)+1);
  }
  return [...grupos].map(([nome,n])=>contar?nome+" ("+n+")":nome).join(" · ");
}
