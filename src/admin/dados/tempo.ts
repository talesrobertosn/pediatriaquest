const formato=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"});
/** O dia do calendário em Brasília, "2026-12-23". */
export const diaDe=(d:string|number|Date)=>formato.format(new Date(d));
export const mesDe=(d:string|number|Date)=>diaDe(d).slice(0,7);
const aoMeioDia=(dia:string)=>new Date(dia+"T12:00:00Z");
export function andar(dia:string,dias:number){
  const d=aoMeioDia(dia);
  d.setUTCDate(d.getUTCDate()+dias);
  return d.toISOString().slice(0,10);
}
export function andarMes(mes:string,n:number){
  const d=aoMeioDia(mes+"-01");
  d.setUTCMonth(d.getUTCMonth()+n);
  return d.toISOString().slice(0,7);
}
export const diasNoMes=(mes:string)=>Number(andar(andarMes(mes,1)+"-01",-1).slice(8));
/** A segunda-feira da semana do dia. */
export const segundaDe=(dia:string)=>andar(dia,-((aoMeioDia(dia).getUTCDay()+6)%7));
export const curto=(dia:string)=>dia.slice(5).split("-").reverse().join("/");
export const nomeMes=(mes:string)=>aoMeioDia(mes+"-01").toLocaleDateString("pt-BR",{month:"long",year:"numeric",timeZone:"UTC"});
export const nomeMesCurto=(mes:string)=>aoMeioDia(mes+"-01").toLocaleDateString("pt-BR",{month:"short",timeZone:"UTC"}).replace(".","")+"/"+mes.slice(2,4);
export const dataHora=(v:string|number|null)=>v?new Date(v).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:"America/Sao_Paulo"}):"Sem registro";
export const data=(v:string|number|null)=>v?new Date(v).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}):"Sem registro";
export const hora=(v:string)=>new Date(v).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"});
export function haQuanto(v:string|number|null,agora=Date.now()){
  if(!v)return "Sem registro";
  const min=Math.floor((agora-new Date(v).getTime())/60000);
  if(min<1)return "agora";
  if(min<60)return "há "+min+" min";
  if(min<1440)return "há "+Math.floor(min/60)+" h";
  const dias=Math.floor(min/1440);
  return dias===1?"há 1 dia":dias<30?"há "+dias+" dias":data(v);
}
