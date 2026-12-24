import dia from "../../arte/casa/ranking-dia.webp";
import noite from "../../arte/casa/ranking-noite.webp";
import gigi from "../../arte/turma/festa-gigi.webp";
import pepe from "../../arte/turma/festa-pepe.webp";
import tata from "../../arte/turma/festa-tata.webp";

/**
 * As pinturas próprias do ranking. Cada arquivo que chegar em src/arte/ranking entra sozinho no próximo build:
 * podio-{dia,noite}, podio-alto-{dia,noite} (celular), {gigi,pepe,tata}-podio, medalha-{1,2,3}, fogueira e subiu.
 */
const novas=import.meta.glob("../../arte/ranking/*.webp",{eager:true,import:"default"}) as Record<string,string>;
export const pintura=(nome:string):string|undefined=>novas[`../../arte/ranking/${nome}.webp`];

export function cena(escuro:boolean){
  const hora=escuro?"noite":"dia",larga=pintura("podio-"+hora);
  // A cena alta só entra com a larga: as duas têm de ser do mesmo lugar.
  return {larga:larga??(escuro?noite:dia),alta:larga&&pintura("podio-alto-"+hora),nova:!!larga};
}
export const turma=[["gigi",pintura("gigi-podio")??gigi],["pepe",pintura("pepe-podio")??pepe],["tata",pintura("tata-podio")??tata]] as const;
