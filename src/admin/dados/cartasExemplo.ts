import {CENARIOS,escrever,montar,cenario,SITE,type Condicoes,type Pessoa,type Tipo} from "../../../supabase/functions/_shared/cartas";
import {TEXTOS} from "../../../supabase/functions/_shared/cartas-textos";
import {andar,diaDe,mesDe} from "./tempo";

/** O link de descadastro da prévia não leva a lugar nenhum: o assinado só existe no e-mail que sai. */
export const SAIR=SITE+"/#/emails";
/** Uma pessoa inventada, com todos os dados, só para mostrar os textos. */
export function exemplo(tipo:Tipo,agora:Date){
  const hoje=diaDe(agora),em=(d:number)=>new Date(agora.getTime()+d*864e5).toISOString();
  const falta:Partial<Record<Tipo,number>>={vespera:1,depois_prova:-2,reta_final:20};
  const p:Pessoa={id:"exemplo",nome:"Marina",email:null,bloqueio:null,criada:andar(hoje,-60),questoes:tipo==="primeiras_10"||tipo==="comecou_parou"?12:520,avaliadas:500,certas:360,
    primeira:andar(hoje,-50),ultima:andar(hoje,-(tipo==="parado_7"?9:4)),semana:40,anterior:null,retomada:null,mes:{respostas:148,avaliadas:148,certas:107,dias:12,antes:96},
    data_prova:andar(hoje,falta[tipo]??70),cronograma:true,assinante:false,
    acesso:{plano:"mensal",meio:"pix",fim:em(tipo==="pix_3"?3:tipo==="acesso_terminou"?-4:0),renova:false},
    simulado:{edicao:mesDe(agora),titulo:"Simulado Nacional de exemplo",abre:em(-1),fecha:em(1),entregue:true,acertos:42,total:60},
    preferencias:{estudo:true,conquistas:true,relatorio:true,acesso:true,novidades:true},cartas:[],no_envio:false};
  return {p,cond:{agora,vendas:true,convites:true} satisfies Condicoes,ref:tipo==="marco"?"500":""};
}
export const versoes=(t:Tipo)=>TEXTOS[t].map(v=>v.id);
export function previaExemplo(tipo:Tipo,versao:string,agora:Date){
  const {p,cond,ref}=exemplo(tipo,agora);
  return montar(p.nome,escrever(p,{tipo,ref},cond,versao),cenario(tipo).categoria,SAIR);
}
export const grupos=[...new Set(CENARIOS.map(c=>c.grupo))];
