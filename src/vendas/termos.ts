import {caixaPronta} from "../paginas/contato";

/*
 * Condições da Assinatura (src/paginas/CondicoesAssinatura.tsx). A versão muda junto com o texto e aparece no aceite.
 * Texto aprovado por Tales em 23/12/2026. Mudou o texto, muda a versão e a aprovação é pedida de novo. A publicação
 * não liga as vendas sem texto aprovado, vendedor e caixa de contato (condicoes.test.ts). A identificação é a mesma do Orto Questões, copiada a pedido dele em 23/12/2026, e é exigida
 * pelo Decreto 7.962/2013, art. 2º.
 */
export const condicoes:{versao:string;aprovadas:boolean;fornecedor:{nome:string;documento:string;endereco:string}|null}={
  versao:"2026-12-24",
  aprovadas:true,
  fornecedor:{nome:"Tales Roberto Siqueira Nascimento",documento:"pessoa física, CPF 027.298.132-09",endereco:"na Rua Alderico Bandeira de Lima, nº 1302, Edifício Zacarias, CEP 83430-000"}
};
/** Termos de uso e Privacidade andam juntos, com uma versão só. */
export const versaoTermos="2026-12-24.4";
export const condicoesProntas=condicoes.aprovadas&&condicoes.fornecedor!==null&&caixaPronta;
export const dataDaVersao=(v:string)=>new Date(v.slice(0,10)+"T12:00:00Z").toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
/** Devolução dia a dia: o valor pago, na proporção dos dias que faltam. */
export const proporcional=(centavos:number,faltam:number,total:number)=>Math.round(centavos*faltam/total);
