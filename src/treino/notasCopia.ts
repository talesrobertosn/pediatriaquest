import type {Dados} from "./tipos";
type Notas=Dados["notas"];
export type EscolhaNota="ambas"|"local"|"arquivo";

export function combinarNotas(local:string,conta:string){
  if(!local || local===conta)return conta;
  if(!conta)return local;
  const divisor="\n\n•••\n\n";
  const locais=new Set(local.split(divisor));
  const recebidos=conta.split(divisor);
  const novos=recebidos.filter(t=>!locais.has(t));
  if(!novos.length)return local;
  const conjunto=new Set(recebidos);
  if([...locais].every(t=>conjunto.has(t)))return conta;
  return [local,...novos].join(divisor);
}

export function compararNotas(local:Notas,arquivo:Notas){
  const conflitos=Object.keys(arquivo).filter(id=>Object.hasOwn(local,id)&&local[id]!==arquivo[id]);
  return {local,arquivo,conflitos};
}

export function unirNotas(previa:ReturnType<typeof compararNotas>,atual:Notas,escolhas:Record<string,EscolhaNota>){
  const {local,arquivo}=previa;
  const notas={...atual};
  for(const [id,texto] of Object.entries(arquivo)){
    // Uma edição paralela só invalida a comparação se a nota estiver no arquivo.
    if(local[id]!==atual[id])throw Error("Nota alterada");
    const preferencia=escolhas[id]??"ambas";
    if(!Object.hasOwn(local,id)||preferencia==="arquivo")notas[id]=texto;
    else if(preferencia==="ambas")notas[id]=combinarNotas(local[id],texto);
  }
  return notas;
}
