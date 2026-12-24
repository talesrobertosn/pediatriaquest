import {linhasPessoas,type Pessoa} from "../pessoas";
import {estados,type Relato} from "../triagem";
import {estudantes,liquido,porPeriodo} from "./calculos";
import {nomesPlanos,reais} from "./dinheiro";
import type {Assinante,Cobranca,Fontes} from "./fontes";
import {data,dataHora,nomeMes} from "./tempo";

/** O documento único do Orto (componentes/admin/exportacao): as mesmas pessoas com o mesmo nome em todas as tabelas. */
export type Privacidade="tudo"|"sem-email"|"sem-nome";
type Celula=string|number|null;
export type Tabela={id:string;nome:string;cabecas:string[];linhas:Celula[][];falta?:string};
export type Origem={pessoas?:Pessoa[];assinantes?:Assinante[];cobrancas?:Cobranca[];relatos?:Relato[];metas?:Fontes["metas"];dias?:Fontes["dias"]};
const situacao=(s:string)=>s[0].toUpperCase()+s.slice(1),dinheiro=(v:number|null)=>v===null?null:reais(v);
export function nomeador(pessoas:Pessoa[]){
  const ordem=new Map([...pessoas].sort((a,b)=>Date.parse(a.cadastro)-Date.parse(b.cadastro)).map((p,i)=>[p.id,"Pessoa "+String(i+1).padStart(3,"0")]));
  return (conta:string|null)=>conta?ordem.get(conta)??"Conta excluída":"Não identificada";
}
/** Só o nome e o e-mail mudam com a privacidade. O texto de um relato pode citar alguém, então sem nome ele fica de fora. */
export function tabelas(o:Origem,p:Privacidade):Tabela[]{
  const apelido=nomeador(o.pessoas??[]),quem=(conta:string|null,nome:string|null,email:string|null):Celula[]=>p==="sem-nome"?[apelido(conta)]:p==="sem-email"?[nome]:[nome,email];
  const cabeca=p==="sem-nome"?["Pessoa"]:p==="sem-email"?["Nome"]:["Nome","E-mail"];
  const uma=<T,>(id:string,nome:string,cabecas:string[],l:T[]|undefined,linha:(x:T)=>Celula[]):Tabela=>({id,nome,cabecas,linhas:l?.map(linha)??[],...(l?{}:{falta:"Esta parte não carregou."})});
  const [titulos,...linhas]=linhasPessoas(o.pessoas??[]),publico=estudantes(o.pessoas??[]);
  return [
    uma("resumo","Resumo",["Medida","Valor"],o.pessoas&&([["Estudantes",publico.length],["Já responderam",publico.filter(x=>x.tentativas>0).length],["Estudaram em 7 dias",publico.filter(x=>x.semana>0).length],["Questões respondidas",publico.reduce((t,x)=>t+x.questoes,0)],
      ...(o.assinantes?[["Assinaturas ativas",o.assinantes.filter(a=>a.situacao==="ativa").length]]:[]),...(o.cobrancas?[["Recebido desde o começo",reais(o.cobrancas.filter(c=>c.paga).reduce((t,c)=>t+liquido(c),0))]]:[])] as Celula[][]),x=>x),
    {id:"pessoas",nome:"Pessoas",cabecas:[...cabeca,...titulos.slice(2) as string[]],linhas:(o.pessoas??[]).map((x,i)=>[...quem(x.id,x.nome,x.email),...linhas[i].slice(2)]),...(o.pessoas?{}:{falta:"Esta parte não carregou."})},
    uma("cadastros","Cadastros por mês",["Mês","Cadastros"],o.pessoas&&porPeriodo(publico.map(x=>x.cadastro),"mes",12),x=>[nomeMes(x.chave),x.valor]),
    uma("movimento","Movimento por dia",["Dia","Cadastros","Acessos"],o.dias,x=>[x.dia,x.cadastros,x.acessos]),
    uma("assinaturas","Assinaturas",[...cabeca,"Plano","Situação","Meio","Valor","Início","Vence","Renova"],o.assinantes,a=>[...quem(a.conta,a.nome,a.email),nomesPlanos[a.plano],situacao(a.situacao),a.meio==="cartao"?"Cartão":a.meio==="pix"?"Pix":null,reais(a.centavos),data(a.inicio),data(a.vence),a.renova?"Sim":"Não"]),
    uma("cobrancas","Cobranças",[...cabeca,"Plano","Situação","Meio","Valor","Devolvido","Criada","Paga"],o.cobrancas,c=>[...quem(c.conta,c.nome,c.email),c.plano&&nomesPlanos[c.plano],situacao(c.situacao),c.meio==="cartao"?"Cartão":c.meio==="pix"?"Pix":null,reais(c.centavos),reais(c.devolvidos),dataHora(c.criada),c.paga&&dataHora(c.paga)]),
    uma("metas","Metas",["Mês","Cadastros","Assinantes novos","Recebido","Assinantes no fim","Mensal equivalente"],o.metas,m=>[nomeMes(m.mes),m.cadastros,m.assinaturas,dinheiro(m.recebido),m.ativos,dinheiro(m.mensal)]),
    uma("relatos","Erros relatados",["Questão","Data","Situação","Tipo",...(p==="sem-nome"?[]:["Texto"])],o.relatos,r=>[r.questao,dataHora(r.criado),estados[r.situacao],r.tipo,...(p==="sem-nome"?[]:[r.texto])])
  ];
}
const celula=(v:Celula)=>String(v??"").replace(/\\/g,"\\\\").replace(/\|/g,"\\|").replace(/\s*[\r\n]+\s*/g," ");
const privacidades:Record<Privacidade,string>={tudo:"com nome e e-mail","sem-email":"com nome, sem e-mail","sem-nome":"sem nome e sem e-mail"};
export const emMarkdown=(l:Tabela[],p:Privacidade,agora:string)=>["# Ped Questões, dados do painel","Gerado em "+dataHora(agora)+", "+privacidades[p]+". Horário de Brasília.",
  ...l.flatMap(t=>["## "+t.nome,t.falta??(t.linhas.length?[t.cabecas,t.cabecas.map(()=>"---"),...t.linhas].map(x=>"| "+x.map(celula).join(" | ")+" |").join("\n"):"Nada registrado.")])].join("\n\n")+"\n";
export const emJson=(l:Tabela[],p:Privacidade,agora:string)=>JSON.stringify({gerado:agora,privacidade:p,secoes:l.map(t=>({id:t.id,nome:t.nome,falta:t.falta??null,linhas:t.linhas.map(x=>Object.fromEntries(t.cabecas.map((c,i)=>[c,x[i]])))}))},null,1);
