import {estudantes} from "./calculos";
import type {Assinante,AvisoPagamento,Decisao,EmailEnviado,Sinal} from "./fontes";
import type {Pessoa} from "../pessoas";
import {sinal,ordens,selecionarPessoas} from "../pessoas";
import {nomesPlanos} from "./dinheiro";
import {data,diaDe,haQuanto} from "./tempo";
import type {Pagante} from "./carteira";

/** O que os sinais de cada conta querem dizer: selo de acesso, temperatura de compra, risco de abandono, filtros e fila. */
const DIA=86400000;
export type Acesso={rotulo:string;tom:"ok"|"aviso"|"erro"|"marca"|"neutro";grupo:"assinante"|"cortesia"|"teste"|"vencido"|"gratis";nota:string};
export function acessoDe(s:Sinal,agora=Date.now()):Acesso{
  if(s.especial==="teste")return {rotulo:"Teste",tom:"aviso",grupo:"teste",nota:"conta de teste, fora das contas do negócio"};
  if(s.plano)return {rotulo:"Assinante "+nomesPlanos[s.plano].toLowerCase(),tom:"ok",grupo:"assinante",nota:(s.renova?"renova em ":"vale até ")+data(s.ate)};
  if(s.especial==="cortesia"&&(!s.especial_ate||Date.parse(s.especial_ate)>agora))return {rotulo:"Cortesia",tom:"marca",grupo:"cortesia",nota:s.especial_ate?"até "+data(s.especial_ate):"sem prazo"};
  if(s.venceu)return {rotulo:"Vencido",tom:"erro",grupo:"vencido",nota:"terminou "+haQuanto(s.venceu,agora)};
  return {rotulo:"Gratuito",tom:"neutro",grupo:"gratis",nota:"nunca assinou"};
}
/** Sem a função dos sinais, o selo sai da lista de assinantes. */
export function acessosDosAssinantes(lista:Assinante[],agora=Date.now()){
  const mapa=new Map<string,Acesso>(),ordenadas=[...lista].sort((a,b)=>Date.parse(a.vence??"")-Date.parse(b.vence??""));
  for(const a of ordenadas)if(a.vence&&["ativa","cancelada","atrasada","vencida"].includes(a.situacao)){
    const vale=Date.parse(a.vence)>agora&&(a.situacao==="ativa"||a.situacao==="cancelada");
    mapa.set(a.conta,vale?{rotulo:"Assinante "+nomesPlanos[a.plano].toLowerCase(),tom:"ok",grupo:"assinante",nota:(a.renova?"renova em ":"vale até ")+data(a.vence)}:{rotulo:"Vencido",tom:"erro",grupo:"vencido",nota:"terminou "+haQuanto(a.vence,agora)});
  }
  return mapa;
}

export function temperatura(p:Pick<Pessoa,"questoes">,s:Sinal,online:boolean,agora=Date.now()){
  const compra=s.compra?Date.parse(s.compra):0;
  const pontos=(compra&&diaDe(compra)===diaDe(agora)?2:compra>agora-7*DIA?1:0)+(s.bateu?2:0)+(p.questoes>=50?1:0)+(p.questoes>=200?1:0)+(online?1:0);
  return {pontos,rotulo:pontos>=5?"Fervendo":pontos>=3?"Quente":pontos===2?"Morno":"Frio"};
}

export type Pesos={parado:{dias:number;pontos:number}[];queda:{fracao:number;pontos:number}[];mediaMinima:number;vencimento:{dias:number;pontos:number}[];semana:number;moderado:number;alto:number};
export const pesosPadrao:Pesos={parado:[{dias:3,pontos:1},{dias:7,pontos:3},{dias:14,pontos:4}],queda:[{fracao:.6,pontos:1},{fracao:.3,pontos:2}],mediaMinima:20,
  vencimento:[{dias:7,pontos:2},{dias:3,pontos:3}],semana:1,moderado:3,alto:5};
export type Nivel="alto"|"moderado"|"baixo";
const maior=<T extends {pontos:number}>(l:T[],serve:(x:T)=>boolean)=>l.filter(serve).reduce((m,x)=>Math.max(m,x.pontos),0);
/** Pontuação aberta para escolher a quem escrever. Não é previsão de cancelamento e nada é enviado sozinho. */
export function risco(p:Pessoa,s:Sinal,q:Pagante,pesos=pesosPadrao,agora=Date.now()){
  const motivos:string[]=[],parado=Math.max(0,Math.floor((agora-(Date.parse(p.ultima??"")||Date.parse(p.cadastro)))/DIA));
  let pontos=maior(pesos.parado,x=>parado>=x.dias);
  if(pontos)motivos.push(parado+" dias sem estudar");
  // O ritmo de antes: a média semanal dos 30 dias sem contar a semana de agora.
  const media=(s.mes-s.semana)/(23/7);
  if(media>=pesos.mediaMinima){
    const n=maior(pesos.queda,x=>s.semana/media<x.fracao);
    if(n){pontos+=n;motivos.push("semana em "+Math.round(100*s.semana/media)+"% do ritmo de antes")}
  }
  if(!s.semana&&p.tentativas>0&&pesos.semana){pontos+=pesos.semana;motivos.push("nenhuma questão em 7 dias")}
  const faltam=Math.ceil((q.fim-agora)/DIA);
  if(!q.renova){
    const n=faltam>=0?maior(pesos.vencimento,x=>faltam<=x.dias):0;
    if(n){pontos+=n;motivos.push("acesso termina em "+faltam+(faltam===1?" dia":" dias")+", sem renovação automática")}
  }
  const nivel:Nivel=pontos>=pesos.alto?"alto":pontos>=pesos.moderado?"moderado":"baixo",perto=!q.renova&&faltam<=7;
  return {pontos,nivel,motivos,acao:nivel==="baixo"?"Nada a fazer agora.":perto&&parado>=3?"Carta gentil com o vencimento e o progresso até aqui.":perto?"Lembrete gentil de renovação.":
    parado>=7?"Carta de retomada com um treino curto para voltar.":"Mensagem de incentivo com os temas em que mais evoluiu."};
}

/** Os filtros do Orto, com os que o Ped já tinha. */
export const filtrosPessoas=[["todos","Todas"],["online","Online"],["hoje","Hoje"],["ativos","7 dias"],["novos","Novas"],["parados_novos","Novas paradas"],["compra","Abriram uma compra"],["limite","No limite grátis"],
  ["assinantes","Assinantes"],["cortesia","Cortesia"],["vencidos","Vencidos"],["parados","Sem respostas"],["pendente","E-mail pendente"],["teste","Teste"],["equipe","Equipe"]] as const;
export type FiltroPessoa=(typeof filtrosPessoas)[number][0];
export const precisaDeSinais:FiltroPessoa[]=["online","compra","limite","cortesia","teste"];
/** Endereços guardados com os nomes antigos continuam valendo. */
const antigos:Record<string,FiltroPessoa>={"Hoje":"hoje","Últimos 7 dias":"ativos","Novos":"novos","Sem respostas":"parados","E-mail pendente":"pendente","Equipe":"equipe"};
export const lerFiltro=(v:string|null):FiltroPessoa=>filtrosPessoas.find(f=>f[0]===v)?.[0]??antigos[v??""]??"todos";
export type Contexto={acesso:Map<string,Acesso>;sinais:Map<string,Sinal>;online:Set<string>};
export function serve(p:Pessoa,filtro:FiltroPessoa,c:Contexto,agora=Date.now()){
  const idade=(agora-Date.parse(p.cadastro))/DIA,grupo=c.acesso.get(p.id)?.grupo,s=c.sinais.get(p.id);
  // A conta de teste só aparece em Todas, Online e Teste. Nos outros filtros ela mudaria a contagem.
  if(p.teste&&!["todos","online","teste"].includes(filtro))return false;
  switch(filtro){
    case "online":return c.online.has(p.id);
    case "hoje":return p.hoje>0;
    case "ativos":return p.semana>0;
    case "novos":return idade<14;
    case "parados_novos":return !p.equipe&&idade>=2&&idade<=30&&p.questoes<10&&agora-sinal(p)>2*DIA;
    case "compra":return !!s?.compra&&grupo!=="assinante";
    case "limite":return !!s?.bateu;
    case "assinantes":return grupo==="assinante";
    case "cortesia":return grupo==="cortesia";
    case "vencidos":return grupo==="vencido";
    case "parados":return !p.tentativas;
    case "pendente":return !p.confirmado&&!p.equipe;
    case "teste":return grupo==="teste";
    case "equipe":return p.equipe;
    default:return true;
  }
}
export const escolherPessoas=(lista:Pessoa[],busca:string,filtro:FiltroPessoa,ordem:string,c:Contexto)=>{
  const vistos=selecionarPessoas(lista,busca,"Todos",ordem).filter(p=>serve(p,filtro,c));
  // A presença é mais nova que o login guardado: a ordem segue o mesmo horário que a tabela mostra.
  return ordem===ordens[0]?vistos.sort((a,b)=>ultimoSinal(b,c)-ultimoSinal(a,c)):vistos;
};
export const ultimoSinal=(p:Pessoa,c:Contexto)=>Math.max(sinal(p),Date.parse(c.sinais.get(p.id)?.visto??"")||0);
export {ordens};

export type Pendencia={id:string;peso:0|1|2|3;titulo:string;nota:string;conta?:string;parte?:"pagamentos"|"notas"|"usuarios"|"historico"|"assinantes";consulta?:string};
/** Do mais grave ao menos grave: dinheiro parado, renovação que falhou, Pix vencendo, compra que ficou no caminho. */
export function fila({pessoas,sinais,assinantes,avisos,decisoes,emails,relatos,comentarios,agora=Date.now()}:{
  pessoas:Pessoa[]|null;sinais:Sinal[]|null;assinantes:Assinante[]|null;avisos:AvisoPagamento[]|null;decisoes:Decisao[]|null;emails:EmailEnviado[]|null;relatos:number;comentarios:number;agora?:number;
}):Pendencia[]{
  const itens:Pendencia[]=[],nome=new Map(pessoas?.map(p=>[p.id,p.nome||p.email||"Pessoa sem nome"])),plural=(n:number,um:string,varios:string)=>n+" "+(n===1?um:varios);
  const erros=decisoes?(avisos??[]).filter(a=>pedeDecisao(a,decisoes)).length:0;
  if(erros)itens.push({id:"avisos",peso:0,titulo:plural(erros,"aviso do Mercado Pago com erro","avisos do Mercado Pago com erro"),nota:"o site não conseguiu aplicar",parte:"pagamentos"});
  const falhas=(emails??[]).filter(e=>["falhou","devolvido","reclamado"].includes(e.situacao)).length;
  if(falhas)itens.push({id:"emails",peso:1,titulo:plural(falhas,"e-mail de hoje não chegou","e-mails de hoje não chegaram"),nota:"veja o motivo no histórico",parte:"historico"});
  for(const a of assinantes??[]){
    if(a.situacao==="atrasada")itens.push({id:"atraso"+a.id,peso:1,titulo:(a.nome||a.email||"Pessoa sem nome")+": renovação do cartão falhou",nota:(a.motivo??"cartão recusado")+(a.vence?", acesso até "+data(a.vence):""),conta:a.conta});
    if(a.situacao==="recusada"&&agora-Date.parse(a.inicio)<14*DIA)itens.push({id:"recusa"+a.id,peso:3,titulo:(a.nome||a.email||"Pessoa sem nome")+": cartão recusado ao assinar",nota:haQuanto(a.inicio,agora),conta:a.conta});
  }
  for(const s of sinais??[]){
    if(s.especial==="teste")continue;
    if(s.plano&&!s.renova&&s.ate){
      const faltam=(Date.parse(s.ate)-agora)/DIA;
      if(faltam>0&&faltam<=3)itens.push({id:"vence"+s.conta,peso:2,titulo:(nome.get(s.conta)??"Pessoa sem nome")+": acesso termina "+(faltam<=1?"em menos de um dia":"em "+Math.ceil(faltam)+" dias"),nota:"não renova sozinho",conta:s.conta});
    }
    if(s.compra&&!s.plano&&s.compra_meio==="pix"&&agora-Date.parse(s.compra)<7*DIA)itens.push({id:"pix"+s.conta,peso:3,titulo:(nome.get(s.conta)??"Pessoa sem nome")+": gerou um Pix e não pagou",nota:"plano "+(s.compra_plano??"não informado")+", "+haQuanto(s.compra,agora),conta:s.conta});
  }
  if(relatos)itens.push({id:"relatos",peso:2,titulo:plural(relatos,"erro relatado para conferir","erros relatados para conferir"),nota:relatos===1?"Relato de estudante":"Relatos de estudantes",parte:"notas",consulta:"relatos"});
  if(comentarios)itens.push({id:"notas",peso:2,titulo:plural(comentarios,"comentário para reescrever primeiro","comentários para reescrever primeiro"),nota:"pelas notas dos estudantes",parte:"notas",consulta:"prioridade"});
  if(pessoas){
    const todas=estudantes(pessoas),vazio:Contexto={acesso:new Map(),sinais:new Map(),online:new Set()};
    const paradas=todas.filter(p=>serve(p,"parados_novos",vazio,agora)).length,semEmail=todas.filter(p=>!p.confirmado).length;
    if(paradas)itens.push({id:"paradas",peso:3,titulo:plural(paradas,"conta nova parada","contas novas paradas"),nota:"chegaram há até 30 dias e responderam menos de 10 questões",parte:"usuarios",consulta:"parados_novos"});
    if(semEmail)itens.push({id:"email",peso:3,titulo:plural(semEmail,"conta sem e-mail confirmado","contas sem e-mail confirmado"),nota:"não conseguem entrar",parte:"usuarios",consulta:"pendente"});
  }
  return itens.sort((a,b)=>a.peso-b.peso);
}
/** O erro pede decisão até alguém marcar. Se o aviso falhar de novo depois da decisão, ele volta. */
export function pedeDecisao(a:AvisoPagamento,decisoes:Decisao[]){
  if(a.situacao!=="erro")return false;
  const d=ultimaDecisao(a.id,decisoes);
  return !d||d.decisao==="reaberto"||!!a.processado&&Date.parse(a.processado)>Date.parse(d.quando);
}
export const ultimaDecisao=(aviso:string,decisoes:Decisao[])=>decisoes.filter(d=>d.aviso===aviso).sort((a,b)=>b.id-a.id)[0];
