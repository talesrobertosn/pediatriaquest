import {useMemo} from "react";
import {usarFonte} from "../dados/usarFonte";
import {acessoDe,acessosDosAssinantes,type Acesso} from "../dados/sinais";
import type {Sinal} from "../dados/fontes";
import {Selo} from "./kit";

/** O acesso de cada conta, para o selo ao lado do nome. Equipe não tem selo de acesso: já tem o próprio. */
export function usarAcessos():{acesso:Map<string,Acesso>;sinais:Map<string,Sinal>;ligado:boolean}{
  const sinais=usarFonte("sinais"),assinantes=usarFonte("assinantes");
  return useMemo(()=>sinais.estado==="pronto"
    ?{acesso:new Map(sinais.dados.map(s=>[s.conta,acessoDe(s)])),sinais:new Map(sinais.dados.map(s=>[s.conta,s])),ligado:true}
    :{acesso:assinantes.estado==="pronto"?acessosDosAssinantes(assinantes.dados):new Map(),sinais:new Map(),ligado:false},[sinais,assinantes]);
}
export const SeloAcesso=({a,gratis}:{a:Acesso|undefined;gratis?:boolean})=>a&&(gratis||a.grupo!=="gratis")?<Selo tom={a.tom}>{a.rotulo}</Selo>:null;
