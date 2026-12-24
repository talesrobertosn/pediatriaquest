import {PRECOS,precoMensal,type IdPlano} from "../../supabase/functions/_shared/precos";

/*
 * Contas e textos dos planos, sem React. Os valores vêm só da tabela que as cobranças usam
 * (supabase/functions/_shared/precos.ts), em centavos. Nenhum preço é escrito aqui.
 */
export type {IdPlano};
export type Plano={id:IdPlano;nome:string;tamanho:string;chamada:string;destaque:boolean;meses:number;centavos:number};

const textos:Record<IdPlano,Pick<Plano,"nome"|"tamanho"|"chamada">>={
  mensal:{nome:"Mensal",tamanho:"1 mês",chamada:"Para estudar mês a mês e decidir de novo a cada um."},
  semestral:{nome:"Semestral",tamanho:"6 meses",chamada:"Seis meses de estudo, pagos de uma vez."},
  anual:{nome:"Anual",tamanho:"12 meses",chamada:"O ano todo até a prova, com o menor preço por mês."}
};
const ids=Object.keys(PRECOS) as IdPlano[];
/** O destaque é sempre o plano com o menor preço por mês. */
const melhor=ids.reduce((a,b)=>precoMensal(b)<precoMensal(a)?b:a);
export const planos:Plano[]=ids.map(id=>({id,...textos[id],...PRECOS[id],destaque:id===melhor}));
export const plano=(id:IdPlano)=>planos.find(p=>p.id===id)!;

const moeda=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
export const reais=(centavos:number)=>moeda.format(centavos/100);
export const semMoeda=(centavos:number)=>reais(centavos).replace("R$","").trim();
export const porMes=(p:Plano)=>precoMensal(p.id);
/** Quanto se deixa de pagar em relação ao mensal pelo mesmo tempo, em centavos. */
export const economia=(p:Plano)=>Math.max(0,PRECOS.mensal.centavos*p.meses-p.centavos);
export const desconto=(p:Plano)=>Math.round(100*(1-porMes(p)/PRECOS.mensal.centavos));
export const cobranca=(p:Plano)=>p.meses===1?"pago todo mês":`${reais(p.centavos)} ${p.meses===12?"por ano":`a cada ${p.meses} meses`}, de uma vez`;

/**
 * Ligado só na publicação em que a cobrança existir de verdade. Desligado, nenhum botão compra
 * e a página diz que as assinaturas ainda não abriram.
 */
export const vendasAbertas=import.meta.env.VITE_PAGAMENTOS_HABILITADOS==="true";
