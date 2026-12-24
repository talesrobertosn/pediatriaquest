import {useMemo} from "react";
import {estudantes} from "./calculos";
import {comprasDe} from "./negocio";
import {usarFonte,type Vista} from "./usarFonte";

const pronto=<T,>(v:Vista<T>)=>v.estado==="pronto"?v.dados:null;
/**
 * A base de Crescimento e Metas: as mesmas pessoas em todos os quadros. Sem a leitura das vendas, "compras" vem nulo
 * e a tela tira as linhas de assinatura em vez de mostrar zero.
 */
export function usarNegocio(){
  const pessoas=usarFonte("pessoas"),assinantes=usarFonte("assinantes"),cobrancas=usarFonte("cobrancas"),fora=usarFonte("foraPublico"),jornada=usarFonte("jornada"),anotacoes=usarFonte("anotacoes");
  return useMemo(()=>{
    if(pessoas.estado!=="pronto")return {estado:pessoas.estado} as const;
    if([assinantes,cobrancas,fora].some(v=>v.estado==="carregando"))return {estado:"carregando"} as const;
    const marcadas=new Set(pronto(fora)?.map(f=>f.conta)),todas=estudantes(pessoas.dados),pagas=pronto(assinantes)&&pronto(cobrancas);
    return {estado:"pronto",todas,publico:todas.filter(p=>!marcadas.has(p.id)),assinantes:pagas&&pronto(assinantes),cobrancas:pagas,compras:pagas&&comprasDe(pagas),
      fora:pronto(fora),foraFalhou:fora.estado==="falha",jornada:pronto(jornada),jornadaEstado:jornada.estado,anotacoes:pronto(anotacoes)??[]} as const;
  },[pessoas,assinantes,cobrancas,fora,jornada,anotacoes]);
}
export type Negocio=Extract<ReturnType<typeof usarNegocio>,{estado:"pronto"}>;
