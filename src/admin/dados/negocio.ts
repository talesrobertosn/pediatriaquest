import type {Pessoa} from "../pessoas";
import {texto} from "../indicadores";
import type {Assinante,Cobranca,Fontes} from "./fontes";
import {comAcesso,liquido,type Escala} from "./calculos";
import {PRECOS,somar,type IdPlano} from "./dinheiro";
import {andar,andarMes,diaDe,diasNoMes,mesDe,segundaDe} from "./tempo";

/**
 * Os cálculos de Crescimento e Metas, trazidos do Orto (dados/negocio.ts, hub.ts e metas.ts) com o dinheiro em centavos.
 * Tudo sai das leituras do painel: nenhum número tem valor de reserva.
 */
export const UM_DIA=86400000;
/** A meia-noite de Brasília do dia. */
export const inicioDoDia=(dia:string)=>Date.parse(dia+"T03:00:00Z");
export const inicioDoMes=(mes:string)=>inicioDoDia(mes+"-01");
export const chaveDe=(em:number,escala:Escala)=>{const d=diaDe(em);return escala==="dia"?d:escala==="semana"?segundaDe(d):d.slice(0,7)};
export function chaves(escala:Escala,n:number,agora=Date.now()){
  const atual=chaveDe(agora,escala);
  return Array.from({length:n},(_,i)=>{const k=i-n+1;return escala==="dia"?andar(atual,k):escala==="semana"?andar(atual,7*k):andarMes(atual,k)});
}
function somarMeses(t:number,meses:number){
  const d=new Date(t),dia=d.getUTCDate();
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+meses);
  d.setUTCDate(Math.min(dia,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
  return d.getTime();
}

/** Uma cobrança paga e não devolvida. O período pago começa na compra ou, se a pessoa renovou antes, no fim do anterior. */
export type Compra={conta:string;em:number;centavos:number;tipo:"nova"|"renovacao"|"volta";plano:IdPlano|null;meio:"cartao"|"pix"|null;inicio:number;fim:number};
const mesesDe=(plano:IdPlano|null)=>plano?PRECOS[plano].meses:1;
export function comprasDe(lista:Cobranca[]):Compra[]{
  const fimDe=new Map<string,number>();
  return lista.filter(c=>liquido(c)>0).sort((a,b)=>Date.parse(a.paga!)-Date.parse(b.paga!)).map(c=>{
    const conta=c.conta??"apagada:"+c.id,em=Date.parse(c.paga!),antes=fimDe.get(conta);
    const inicio=Math.max(em,antes??em),fim=somarMeses(inicio,mesesDe(c.plano));
    fimDe.set(conta,fim);
    return {conta,em,centavos:liquido(c),tipo:c.primeira?"nova":antes!==undefined&&em-antes>30*UM_DIA?"volta":"renovacao",plano:c.plano,meio:c.meio,inicio,fim};
  });
}

/** O mesmo trecho do período anterior: ontem até esta hora, a semana passada até agora, o mês passado até o mesmo dia. */
export function janelas(escala:Escala,agora=Date.now()){
  const chave=chaveDe(agora,escala);
  const inicio=escala==="mes"?inicioDoMes(chave):inicioDoDia(chave);
  const anterior=escala==="mes"?inicioDoMes(andarMes(chave,-1)):inicio-UM_DIA*(escala==="dia"?1:7);
  return {inicio,fim:agora,anterior,ateAnterior:Math.min(inicio,anterior+agora-inicio)};
}
export type Evento={conta:string;em:number;tipo:"cadastro"|Compra["tipo"]};
export const eventosDe=(publico:Pessoa[],compras:Compra[]|null):Evento[]=>{
  const ids=new Set(publico.map(p=>p.id));
  return [...publico.map(p=>({conta:p.id,em:Date.parse(p.cadastro),tipo:"cadastro" as const})),
    ...(compras??[]).filter(c=>ids.has(c.conta)).map(({conta,em,tipo})=>({conta,em,tipo}))];
};
export function serie(eventos:Evento[],escala:Escala,n:number,agora=Date.now()){
  const pontos=chaves(escala,n,agora).map(chave=>({chave,cadastro:0,nova:0,renovacao:0,volta:0}));
  const mapa=new Map(pontos.map(p=>[p.chave,p]));
  for(const e of eventos){const p=e.em<=agora&&mapa.get(chaveDe(e.em,escala));if(p)p[e.tipo]++}
  return pontos;
}

export type Jornada=Fontes["jornada"];
export function coortesDeCompra(publico:Pessoa[],compras:Compra[]|null,jornada:Jornada|null,agora=Date.now()){
  const primeira=new Map<string,number>();
  for(const c of compras??[])if(c.em<=agora&&!primeira.has(c.conta))primeira.set(c.conta,c.em);
  const estudo=new Map(jornada?.contas.map(c=>[c.conta,c]));
  const mapa=new Map<string,{mes:string;pessoas:number;comecaram:number;dez:number;compraram:number;janelas:{dias:number;elegiveis:number;pagaram:number}[];tempos:number[]}>();
  for(const p of publico){
    const criado=Date.parse(p.cadastro);
    if(criado>agora)continue;
    const mes=mesDe(criado),c=mapa.get(mes)??{mes,pessoas:0,comecaram:0,dez:0,compraram:0,janelas:[7,14,30].map(dias=>({dias,elegiveis:0,pagaram:0})),tempos:[]};
    c.pessoas++;
    if(estudo.get(p.id)?.primeira||p.tentativas>0)c.comecaram++;
    if(estudo.get(p.id)?.decima||p.questoes>=10)c.dez++;
    const compra=primeira.get(p.id),tempo=compra===undefined?null:Math.max(0,(compra-criado)/UM_DIA);
    if(tempo!==null){c.compraram++;c.tempos.push(tempo)}
    for(const j of c.janelas)if(agora-criado>=j.dias*UM_DIA){j.elegiveis++;if(tempo!==null&&tempo<=j.dias)j.pagaram++}
    mapa.set(mes,c);
  }
  return [...mapa.values()].sort((a,b)=>b.mes.localeCompare(a.mes));
}
export function mediana(valores:number[]){
  const v=[...valores].sort((a,b)=>a-b);
  return v.length?(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2:null;
}
export const parte=(n:number,total:number)=>total?Math.round(100*n/total)+"%":"Sem base";

export const diasSemana=["Segunda","Terça","Quarta","Quinta","Sexta","Sábado","Domingo"];
export const diaDaSemana=(dia:string)=>(new Date(dia+"T12:00:00Z").getUTCDay()+6)%7;
/** A média de cada dia da semana só usa dias completos: hoje fica de fora. */
export function mediaSemanal(dias:{dia:string;n:number}[],hoje:string){
  const somas=Array.from({length:7},()=>({soma:0,dias:0}));
  for(const d of dias)if(d.dia<hoje){const s=somas[diaDaSemana(d.dia)];s.soma+=d.n;s.dias++}
  return somas.map(s=>({media:s.dias?s.soma/s.dias:0,dias:s.dias}));
}
/** Do dia "desde" até hoje, com zero nos dias sem movimento. */
export function porDia(itens:{em:number;n:number}[],desde:string,agora=Date.now()){
  const conta=new Map<string,number>();
  for(const i of itens)if(i.em<=agora){const d=diaDe(i.em);conta.set(d,(conta.get(d)??0)+i.n)}
  const lista:{dia:string;n:number}[]=[],hoje=diaDe(agora);
  for(let d=desde;d<=hoje;d=andar(d,1))lista.push({dia:d,n:conta.get(d)??0});
  return lista;
}
export function gradeSemanal(instantes:number[]){
  const grade=Array.from({length:7},()=>Array<number>(24).fill(0));
  for(const t of instantes){const s=new Date(t-3*3600000);grade[(s.getUTCDay()+6)%7][s.getUTCHours()]++}
  return grade;
}

export const marcos=[7,14,30,60,90];
/** Das contas com pelo menos N dias, quantas tiveram atividade no dia N ou depois. */
export function retencaoPorTipo(publico:Pessoa[],compras:Compra[]|null,assinantes:Assinante[]|null,desde:"cadastro"|"compra",agora=Date.now()){
  const primeira=new Map<string,number>();
  for(const c of compras??[])if(!primeira.has(c.conta))primeira.set(c.conta,c.em);
  const vigentes=new Set((assinantes??[]).filter(a=>comAcesso(a,agora)).map(a=>a.conta));
  const tipoDe=(p:Pessoa)=>vigentes.has(p.id)?"Assinam hoje":primeira.has(p.id)?"Já assinaram":"Nunca assinaram";
  return ["Nunca assinaram","Assinam hoje","Já assinaram"].map(tipo=>{
    const grupo=publico.filter(p=>tipoDe(p)===tipo).flatMap(p=>{
      const inicio=desde==="compra"?primeira.get(p.id):Date.parse(p.cadastro);
      return inicio===undefined?[]:[{inicio,ultima:p.ultima?Date.parse(p.ultima):0}];
    });
    return {tipo,total:grupo.length,marcos:marcos.map(n=>{
      const base=grupo.filter(x=>agora-x.inicio>=n*UM_DIA);
      return {n,base:base.length,ficaram:base.filter(x=>x.ultima-x.inicio>=n*UM_DIA).length};
    })};
  }).filter(l=>l.total);
}
/** Só um relatório: mesmo primeiro e último nome, ou o mesmo e-mail escrito com pontos e sufixo. */
export function repetidas(lista:Pessoa[]){
  const grupos=new Map<string,Pessoa[]>();
  const por=(chave:string,p:Pessoa)=>grupos.set(chave,[...(grupos.get(chave)??[]),p]);
  for(const p of lista){
    const nomes=texto(p.nome??"").replace(/[^a-z ]/g,"").split(/\s+/).filter(n=>n.length>1);
    if(nomes.length>1)por("Mesmo nome: "+nomes[0]+" "+nomes.at(-1),p);
    const [caixa,dominio]=(p.email??"").toLowerCase().split("@");
    if(dominio){
      const gmail=/^(gmail|googlemail)\.com$/.test(dominio),limpa=caixa.replace(/\+.*/,"");
      por("Mesmo e-mail: "+(gmail?limpa.replace(/\./g,"")+"@gmail.com":limpa+"@"+dominio),p);
    }
  }
  return [...grupos].filter(([,l])=>l.length>1).map(([motivo,contas])=>({motivo,contas})).sort((a,b)=>b.contas.length-a.contas.length);
}

/* Metas */
export type MetaMes=Fontes["metas"][number];
export type Alvo="cadastros"|"assinaturas"|"recebido"|"ativos"|"mensal";
export const alvos:Record<Alvo,{nome:string;curto:string;dinheiro:boolean;acumula:boolean;explica:string}>={
  cadastros:{nome:"Cadastros",curto:"Cadastros",dinheiro:false,acumula:true,explica:"Contas novas de estudantes, sem a equipe e sem as contas fora do público."},
  assinaturas:{nome:"Primeiras assinaturas",curto:"Assinantes novos",dinheiro:false,acumula:true,explica:"Primeira compra paga de cada pessoa. Renovação não conta."},
  recebido:{nome:"Recebido no mês",curto:"Recebido",dinheiro:true,acumula:true,explica:"Pagamentos confirmados no mês, menos o que foi devolvido."},
  ativos:{nome:"Assinantes ativos",curto:"Assinantes",dinheiro:false,acumula:false,explica:"Pessoas com acesso pago no fim do mês. No mês atual, agora."},
  mensal:{nome:"Receita mensal equivalente",curto:"Receita por mês",dinheiro:true,acumula:false,explica:"Cada assinatura com acesso, dividida pelos meses do plano. Não é o que entrou no mês."}
};
export const ordemAlvos=Object.keys(alvos) as Alvo[];
export type Realizado=Record<Alvo,number>&{mes:string};

/** Quem tinha acesso pago no instante, uma vez por pessoa. */
export function baseEm(compras:Compra[],t:number){
  const pessoas=new Map<string,Compra>();
  for(const c of compras)if(c.inicio<=t&&c.fim>t)pessoas.set(c.conta,c);
  const lista=[...pessoas.values()];
  return {lista,ativos:lista.length,mensal:Math.round(lista.reduce((t,c)=>t+c.centavos/mesesDe(c.plano),0))};
}
export function realizado(mes:string,publico:Pessoa[],compras:Compra[],agora=Date.now()):Realizado{
  const doMes=compras.filter(c=>c.em<=agora&&mesDe(c.em)===mes),fim=inicioDoMes(andarMes(mes,1))-1;
  const base=mes>mesDe(agora)?{ativos:0,mensal:0}:baseEm(compras,Math.min(fim,agora));
  return {mes,cadastros:publico.filter(p=>mesDe(p.cadastro)===mes).length,assinaturas:doMes.filter(c=>c.tipo==="nova").length,
    recebido:somar(doMes.map(c=>c.centavos)),ativos:base.ativos,mensal:base.mensal};
}
export type Faixa={centro:number;baixo:number;alto:number};
export type Projecao=Record<Alvo,Faixa>&{passados:number;total:number;restam:number;cedo:boolean;vencem:{cartao:number;pix:number;pessoasPix:number}};
/** Das pessoas com Pix mensal vencido há mais de três dias, que parte pagou de novo. Sem cinco casos não há medida. */
export function renovacaoPix(compras:Compra[],agora=Date.now()){
  const vencidas=compras.filter(c=>c.meio==="pix"&&c.plano==="mensal"&&c.fim<agora-3*UM_DIA);
  if(vencidas.length<5)return null;
  return vencidas.filter(v=>compras.some(c=>c.conta===v.conta&&c.em>v.em&&c.em<=v.fim+30*UM_DIA)).length/vencidas.length;
}
/**
 * A média por dia do mês até agora, repetida nos dias que faltam, com a faixa de uma contagem de Poisson (90%).
 * No dinheiro, soma o que vence até o fim do mês: cartão que renova entra inteiro e Pix entra pela parte que costuma pagar de novo.
 */
export function projetarMes(publico:Pessoa[],compras:Compra[],assinantes:Assinante[],taxaPix:number,agora=Date.now()):Projecao{
  const mes=mesDe(agora),inicio=inicioDoMes(mes),fim=inicioDoMes(andarMes(mes,1));
  const passados=Math.max(1/24,(agora-inicio)/UM_DIA),restam=Math.max(0,(fim-agora)/UM_DIA),feito=realizado(mes,publico,compras,agora);
  const contar=(n:number):Faixa=>{const falta=n/passados*restam,d=1.645*Math.sqrt(falta);return {centro:n+falta,baixo:n+Math.max(0,falta-d),alto:n+falta+d}};
  const cadastros=contar(feito.cadastros),assinaturas=contar(feito.assinaturas);
  const novas=compras.filter(c=>c.tipo==="nova"&&c.em>=inicio&&c.em<=agora);
  const media=(f:(c:Compra)=>number)=>novas.length?novas.reduce((t,c)=>t+f(c),0)/novas.length:0;
  const valor=media(c=>c.centavos),porMes=media(c=>c.centavos/mesesDe(c.plano));
  let cartao=0,pix=0,pessoasPix=0,saem=0,mensalPix=0,mensalSai=0;
  for(const a of assinantes){
    const vence=a.vence?Date.parse(a.vence):0;
    if(!comAcesso(a,agora)||vence<agora||vence>=fim)continue;
    const mensal=a.centavos/mesesDe(a.plano);
    if(a.renova)cartao+=a.centavos;
    else if(a.meio==="pix"&&a.situacao==="ativa"){pix+=a.centavos;pessoasPix++;mensalPix+=mensal}
    else{saem++;mensalSai+=mensal}
  }
  const extra=(f:Faixa)=>({centro:f.centro-feito.assinaturas,baixo:f.baixo-feito.assinaturas,alto:f.alto-feito.assinaturas});
  const e=extra(assinaturas),baixa=Math.min(taxaPix,.3);
  const faixa=(calculo:(novas:number,taxa:number)=>number):Faixa=>({centro:Math.max(0,calculo(e.centro,taxaPix)),baixo:Math.max(0,calculo(e.baixo,baixa)),alto:Math.max(0,calculo(e.alto,1))});
  return {passados:Math.floor(passados),total:diasNoMes(mes),restam:Math.ceil(restam),cedo:passados<7||feito.cadastros+feito.assinaturas<5,vencem:{cartao,pix,pessoasPix},
    cadastros,assinaturas,
    recebido:faixa((n,t)=>feito.recebido+cartao+pix*t+n*valor),
    ativos:faixa((n,t)=>feito.ativos-saem-pessoasPix*(1-t)+n),
    mensal:faixa((n,t)=>feito.mensal-mensalSai-mensalPix*(1-t)+n*porMes)};
}
export type Situacao="acima"|"proximo"|"abaixo";
/** Acima: a projeção chega à meta. Próximo: chega a 90% dela. Abaixo: menos do que isso. */
export const situacao=(projecao:number,meta:number):Situacao=>meta<=0||projecao>=meta?"acima":projecao>=.9*meta?"proximo":"abaixo";
export const nomeSituacao:Record<Situacao,string>={acima:"Alcança a meta",proximo:"Perto da meta",abaixo:"Abaixo da meta"};
/** As semanas do mês contadas do dia 1º: 1 a 7, 8 a 14, 15 a 21, 22 a 28 e o resto. */
export function semanasDoMes(mes:string,agora=Date.now()){
  const dias=diasNoMes(mes);
  return Array.from({length:Math.ceil(dias/7)},(_,i)=>{
    const de=7*i+1,ate=Math.min(dias,de+6),inicio=inicioDoMes(mes)+(de-1)*UM_DIA,fim=inicioDoMes(mes)+ate*UM_DIA;
    return {de,ate,inicio,fim,estado:agora>=fim?"passada" as const:agora>=inicio?"atual" as const:"futura" as const};
  });
}
/** Cada pergunta sobre a receita do mês tem o próprio número. */
export function tiposDeReceita(mes:string,compras:Compra[],cobrancas:Cobranca[],assinantes:Assinante[],agora=Date.now()){
  const doMes=compras.filter(c=>mesDe(c.em)===mes),soma=(l:Compra[])=>somar(l.map(c=>c.centavos));
  const juntar=(f:(c:Compra)=>string)=>{
    const m=new Map<string,{nome:string;valor:number;quantos:number}>();
    for(const c of doMes){const k=f(c),x=m.get(k)??{nome:k,valor:0,quantos:0};x.valor+=c.centavos;x.quantos++;m.set(k,x)}
    return [...m.values()].sort((a,b)=>b.valor-a.valor);
  };
  let competencia=0;
  for(const c of compras){const n=mesesDe(c.plano),m=mesDe(c.inicio);for(let i=0;i<n;i++)if(andarMes(m,i)===mes)competencia+=c.centavos/n}
  return {recebido:soma(doMes),devolvido:somar(cobrancas.filter(c=>c.paga&&mesDe(c.paga)===mes).map(c=>c.devolvidos)),competencia:Math.round(competencia),
    equivalente:baseEm(compras,Math.min(inicioDoMes(andarMes(mes,1))-1,agora)).mensal,
    automatica:Math.round(assinantes.filter(a=>a.renova&&comAcesso(a,agora)).reduce((t,a)=>t+a.centavos/mesesDe(a.plano),0)),
    primeiras:soma(doMes.filter(c=>c.tipo==="nova")),renovacoes:soma(doMes.filter(c=>c.tipo!=="nova")),
    porPlano:juntar(c=>c.plano??"Sem plano"),porMeio:juntar(c=>c.meio==="pix"?"Pix":c.meio==="cartao"?"Cartão":"Não informado")};
}
