export type Visita={conta:string;ultima:string;aberturas:number};
export function recente(v?:Visita,agora=Date.now()){
  return !!v&&Date.parse(v.ultima)>agora-86400000;
}
