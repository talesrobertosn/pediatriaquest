import {ASSINATURA,bloco,moldura,saudacao} from "./emails-ped.ts"
import {CATEGORIAS,type Categoria} from "./cartas-categorias.ts"
import {TEXTOS} from "./cartas-textos.ts"
export {CATEGORIAS,type Categoria}

/**
 * Quem recebe qual carta, e o texto dela. Sem rede e sem banco: o painel mostra a prévia com o mesmo código que o
 * servidor usa para enviar. Os fatos vêm de ped_interno.fatos_da_carta. Do Orto: _shared/{hub-regras,cartas,modelo-email}.ts.
 */
export const SITE="https://pedquestoes.com.br"
export type Recebida={tipo:string;versao:string;ref:string;em:string}
export type Pessoa={
 id:string;nome:string|null;email:string|null;bloqueio:string|null;criada:string
 questoes:number;avaliadas:number;certas:number;primeira:string|null;ultima:string|null;semana:number
 /** Última sessão antes de ontem, e a primeira de ontem para cá: a distância diz se a pessoa voltou. */
 anterior:string|null;retomada:string|null
 mes:{respostas:number;avaliadas:number;certas:number;dias:number;antes:number}
 data_prova:string|null;cronograma:boolean;assinante:boolean
 acesso:{plano:string;meio:string;fim:string;renova:boolean}|null
 simulado:{edicao:string;titulo:string;abre:string;fecha:string;entregue:boolean;acertos:number|null;total:number|null}|null
 preferencias:Record<Categoria,boolean>;cartas:Recebida[]
 /** Já tem uma carta no envio de hoje, saída ou não. */
 no_envio:boolean
}
/** vendas: a venda está aberta no servidor. convites: a equipe também ligou os convites no painel. */
export type Condicoes={agora:Date;vendas:boolean;convites:boolean}

/** Na ordem de prioridade: cada pessoa recebe no máximo uma por dia, a primeira que couber. */
const lista=[
 {id:"pix_hoje",titulo:"Pix termina hoje",grupo:"Plano",descricao:"O período pago no Pix acaba hoje. Sai sozinho com a chave geral ligada.",categoria:"acesso"},
 {id:"pix_3",titulo:"Pix termina em 3 dias",grupo:"Plano",descricao:"Faltam 2 ou 3 dias para o fim do período pago no Pix. Sai sozinho com a chave geral ligada.",categoria:"acesso"},
 {id:"vespera",titulo:"Véspera da prova",grupo:"Prova",descricao:"A data que a pessoa pôs no cronograma é amanhã.",categoria:"estudo"},
 {id:"simulado_lembrete",titulo:"Simulado Nacional aberto ou chegando",grupo:"Simulado",descricao:"Fez a inscrição e ainda não entregou.",categoria:"estudo"},
 {id:"simulado_resultado",titulo:"Resultado do Simulado Nacional",grupo:"Simulado",descricao:"Entregou a prova e a edição fechou há até 3 dias.",categoria:"estudo"},
 {id:"depois_prova",titulo:"Depois da prova",grupo:"Prova",descricao:"A data da prova passou há 1 a 3 dias.",categoria:"estudo"},
 {id:"boas_vindas",titulo:"Boas-vindas",grupo:"Começo",descricao:"Conta criada há até 2 dias, com menos de 10 questões.",categoria:"estudo"},
 {id:"acesso_terminou",titulo:"Acesso terminou",grupo:"Plano",descricao:"O último período pago acabou há 1 a 30 dias.",categoria:"acesso"},
 {id:"voltou",titulo:"Voltou a estudar",grupo:"Ritmo",descricao:"Estudou ontem ou hoje, depois de 10 dias ou mais parada.",categoria:"estudo"},
 {id:"marco",titulo:"Marco de questões",grupo:"Conquistas",descricao:"Acabou de passar de 100, 250, 500, 1.000 ou 2.000 questões.",categoria:"conquistas"},
 {id:"reta_final",titulo:"Reta final",grupo:"Prova",descricao:"Faltam de 7 a 30 dias para a prova.",categoria:"estudo"},
 {id:"primeiras_10",titulo:"Primeiras 10 respostas",grupo:"Começo",descricao:"De 10 a 29 questões, com a primeira há até 14 dias.",categoria:"estudo"},
 {id:"cronograma_pronto",titulo:"Cronograma pronto",grupo:"Começo",descricao:"Montou o cronograma e estudou nos últimos 7 dias.",categoria:"estudo"},
 {id:"nunca_comecou",titulo:"Nunca começou",grupo:"Começo",descricao:"Conta de 3 a 60 dias, sem nenhuma resposta guardada.",categoria:"estudo"},
 {id:"comecou_parou",titulo:"Começou e parou",grupo:"Ritmo",descricao:"De 1 a 29 questões e nenhuma sessão há 3 a 60 dias.",categoria:"estudo"},
 {id:"pausa_3",titulo:"Parou há 3 dias",grupo:"Ritmo",descricao:"30 questões ou mais, sem sessão há 3 a 6 dias.",categoria:"estudo"},
 {id:"parado_7",titulo:"Parou há 7 dias",grupo:"Ritmo",descricao:"30 questões ou mais, sem sessão há 7 a 60 dias.",categoria:"estudo"},
 {id:"relatorio",titulo:"Resumo do mês",grupo:"Resumo",descricao:"Do dia 1 ao 5, para quem respondeu 10 questões ou mais no mês anterior.",categoria:"relatorio"},
 {id:"convite",titulo:"Convite para assinar",grupo:"Plano",descricao:"50 questões ou mais, sem assinatura, com novidades ligadas pela própria pessoa e vendas abertas.",categoria:"novidades"}
] as const
export type Tipo=(typeof lista)[number]["id"]
export type Cenario={id:Tipo;titulo:string;grupo:string;descricao:string;categoria:Categoria}
export const CENARIOS:readonly Cenario[]=lista
export const cenario=(t:Tipo)=>CENARIOS.find(c=>c.id===t)!
export const ehTipo=(t:unknown):t is Tipo=>CENARIOS.some(c=>c.id===t)
export const AUTOMATICAS:readonly Tipo[]=["pix_hoje","pix_3"]
const automatica=(t:string)=>(AUTOMATICAS as readonly string[]).includes(t)
/** Escrever sobre a mesma coisa mais de uma vez em 30 dias incomoda, mesmo com outro texto. */
const FAMILIAS:Tipo[][]=[["nunca_comecou","comecou_parou","pausa_3","parado_7"],["convite","acesso_terminou"],["voltou"]]
const MARCOS=[2000,1000,500,250,100]

export const diaDe=(d:Date)=>d.toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"})
/** Dias corridos de a até b, as duas em AAAA-MM-DD. */
export const entre=(a:string,b:string)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)

export type Candidata={tipo:Tipo;ref:string}
/** Tudo o que cabe a esta pessoa hoje, sem olhar preferência nem o que ela já recebeu. */
export function candidatas(p:Pessoa,{agora}:Condicoes):Candidata[]{
 const hoje=diaDe(agora),conta=entre(p.criada,hoje),q=p.questoes,parada=p.ultima?entre(p.ultima,hoje):null
 const prova=p.data_prova?entre(hoje,p.data_prova):null,a=p.acesso,s=p.simulado,sem:Partial<Record<Tipo,string>>={}
 if(a){
  const fim=diaDe(new Date(a.fim)),falta=entre(hoje,fim),vivo=Date.parse(a.fim)>agora.getTime()
  if(a.meio==="pix"&&!a.renova&&vivo){if(falta===0)sem.pix_hoje=fim;else if(falta===2||falta===3)sem.pix_3=fim}
  if(!vivo&&!p.assinante&&!a.renova&&falta<=-1&&falta>=-30)sem.acesso_terminou=fim
 }
 if(s){
  const aberto=Date.parse(s.fecha)>agora.getTime()
  if(aberto&&!s.entregue)sem.simulado_lembrete=s.edicao
  if(!aberto&&s.entregue)sem.simulado_resultado=s.edicao
 }
 if(prova===1)sem.vespera=p.data_prova!
 if(prova!==null&&prova<=-1&&prova>=-3)sem.depois_prova=p.data_prova!
 if(prova!==null&&prova>=7&&prova<=30)sem.reta_final=p.data_prova!
 if(conta<=2&&q<10)sem.boas_vindas=""
 if(p.retomada&&p.anterior&&entre(p.anterior,p.retomada)>=10)sem.voltou=p.retomada
 const marco=MARCOS.find(m=>q>=m)
 if(marco&&q<marco+Math.max(30,marco*.05)&&parada!==null&&parada<=7)sem.marco=String(marco)
 if(q>=10&&q<30&&parada!==null&&parada<=2&&entre(p.primeira!,hoje)<=14)sem.primeiras_10=""
 if(p.cronograma&&parada!==null&&parada<=7&&(prova===null||prova>0))sem.cronograma_pronto=""
 if(q===0&&conta>=3&&conta<=60)sem.nunca_comecou=""
 if(parada!==null&&parada>=3&&parada<=60&&!(prova!==null&&prova<0&&prova>=-30)){
  if(q<30)sem.comecou_parou=p.ultima!
  else sem[parada<7?"pausa_3":"parado_7"]=p.ultima!
 }
 if(+hoje.slice(8)<=5&&p.mes.respostas>=10)sem.relatorio=hoje.slice(0,7)
 if(q>=50&&!p.assinante)sem.convite=""
 return CENARIOS.filter(c=>c.id in sem).map(c=>({tipo:c.id,ref:sem[c.id]!}))
}
/** Por que esta carta não pode sair agora. Nulo: pode. A mesma conta é refeita segundos antes do envio. */
export function impedimento(p:Pessoa,c:Candidata,cond:Condicoes):string|null{
 if(p.bloqueio)return p.bloqueio
 if(!p.email)return "sem_email"
 if(p.preferencias[cenario(c.tipo).categoria]!==true)return "preferencia"
 if(c.tipo==="convite"&&!(cond.vendas&&cond.convites&&!p.assinante))return "convites_fechados"
 if(p.cartas.some(x=>x.tipo===c.tipo&&x.ref===c.ref&&(c.tipo!=="convite"||recente(x,30))))return "ja_recebeu"
 function recente(x:Recebida,dias:number){return cond.agora.getTime()-Date.parse(x.em)<dias*864e5}
 const familia=FAMILIAS.find(f=>f.includes(c.tipo))
 if(familia&&p.cartas.some(x=>(familia as string[]).includes(x.tipo)&&recente(x,30)))return "mesmo_assunto"
 if(automatica(c.tipo))return null
 const contam=p.cartas.filter(x=>!automatica(x.tipo))
 // O resumo do mês sai no dia certo mesmo com outra carta recente, mas conta para as próximas.
 if(c.tipo!=="relatorio"&&(contam.some(x=>recente(x,2))||contam.filter(x=>recente(x,14)).length>=3))return "intervalo"
 return null
}
export type Selecao={carta:Candidata|null;motivo:string|null}
/** Uma carta por pessoa. Um cenário impedido não esconde o seguinte que pode sair. */
export function selecionar(p:Pessoa,cond:Condicoes):Selecao{
 let motivo:string|null=p.no_envio?"no_envio":null
 if(motivo)return {carta:null,motivo}
 for(const c of candidatas(p,cond)){
  // Os avisos do Pix têm caminho próprio e não ocupam a vez do dia.
  if(automatica(c.tipo))continue
  const m=impedimento(p,c,cond)
  if(!m)return {carta:c,motivo:null}
  motivo??=m
 }
 return {carta:null,motivo}
}
export const MOTIVOS:Record<string,string>={sem_email:"Conta sem e-mail",sem_confirmar:"E-mail não confirmado",equipe:"Conta da equipe",suspensa:"Conta suspensa",
 teste:"Conta de teste",preferencia:"Desligou este tipo de e-mail",convites_fechados:"Convites desligados ou venda fechada",ja_recebeu:"Já recebeu esta carta",
 mesmo_assunto:"Recebeu sobre o mesmo assunto há menos de 30 dias",intervalo:"Recebeu outra carta há pouco tempo",mudou:"A situação mudou antes do envio",
 no_envio:"Já está no envio de hoje",dia_encerrado:"O dia terminou antes da vez dela",sem_confirmacao:"O envio começou e a resposta não chegou",recusado:"O serviço de e-mail recusou",
 sem_resposta:"O serviço de e-mail não respondeu",repetido:"Já havia um envio com esta chave"}

/** O que os textos podem usar. Números só quando ajudam: menos de 10 questões ou acerto baixo não são citados. */
export type Contexto=ReturnType<typeof contexto>
export function contexto(p:Pessoa,cond:Condicoes,ref=""){
 const hoje=diaDe(cond.agora),n=(v:number)=>v.toLocaleString("pt-BR"),dias=(v:number)=>v===1?"1 dia":n(v)+" dias"
 const taxa=(certas:number,avaliadas:number)=>avaliadas>=30&&certas/avaliadas>=.5?Math.round(certas/avaliadas*100):null
 const link=(rotulo:string,rota:string)=>`[${rotulo}](${SITE}/#/${rota})`
 const mes=(d:string)=>new Date(d+"-15T12:00:00Z").toLocaleDateString("pt-BR",{month:"long",timeZone:"UTC"})
 const antes=new Date(Date.parse(hoje.slice(0,7)+"-01T12:00:00Z")-864e5).toISOString().slice(0,7)
 return {p,ref,n,dias,link,agora:cond.agora,
  questoes:p.questoes>=10?n(p.questoes)+" questões":null,
  acerto:taxa(p.certas,p.avaliadas),acertoMes:taxa(p.mes.certas,p.mes.avaliadas),mes:mes(antes),
  falta:p.data_prova?entre(hoje,p.data_prova):null,
  parada:p.ultima?entre(p.ultima,hoje):null,
  fim:p.acesso?new Date(p.acesso.fim).toLocaleDateString("pt-BR",{day:"numeric",month:"long",timeZone:"America/Sao_Paulo"}):"",
  vendas:cond.vendas,convida:cond.vendas&&cond.convites&&p.preferencias.novidades===true}
}
export type Versao={id:string;so?:(c:Contexto)=>unknown;assunto:(c:Contexto)=>string;corpo:(c:Contexto)=>(string|null|false)[]}

const semente=(t:string)=>{let h=2166136261;for(const x of t)h=Math.imul(h^x.codePointAt(0)!,16777619);return h>>>0}
/** Sorteia entre as versões que a pessoa ainda não recebeu. Se já recebeu todas, volta a mais antiga. O mesmo dia dá o mesmo sorteio. */
export function sortear(p:Pessoa,c:Candidata,cond:Condicoes,outra=0):Versao{
 const ctx=contexto(p,cond,c.ref),servem=TEXTOS[c.tipo].filter(v=>!v.so||v.so(ctx)),recebidas=p.cartas.filter(x=>x.tipo===c.tipo).map(x=>x.versao)
 const novas=servem.filter(v=>!recebidas.includes(v.id))
 const fila=novas.length?novas:[...servem].sort((a,b)=>recebidas.indexOf(b.id)-recebidas.indexOf(a.id))
 return fila[((novas.length?semente(p.id+c.tipo+diaDe(cond.agora)):0)+outra)%fila.length]
}
export type Texto={versao:string;assunto:string;corpo:string}
/** O texto como a equipe vê e edita: parágrafos separados por uma linha em branco, sem saudação, assinatura nem rodapé. */
export function escrever(p:Pessoa,c:Candidata,cond:Condicoes,versao?:string|number):Texto{
 const ctx=contexto(p,cond,c.ref)
 const v=typeof versao==="string"?TEXTOS[c.tipo].find(x=>x.id===versao&&(!x.so||x.so(ctx)))??sortear(p,c,cond):sortear(p,c,cond,versao)
 return {versao:v.id,assunto:v.assunto(ctx),corpo:v.corpo(ctx).filter(Boolean).join("\n\n")}
}
const LINK=/\[([^\[\]\n]{2,60})\]\(([^()\s]+)\)/g
/** O que a equipe editou precisa continuar sendo uma carta: curta, com no máximo um link, e só para o site. */
export function conferirTexto({assunto,corpo}:{assunto:string;corpo:string}):string|null{
 const a=assunto.trim(),b=corpo.trim(),links=[...b.matchAll(LINK)]
 if(a.length<3||a.length>120||/[\r\n]/.test(a))return "O assunto precisa ter de 3 a 120 letras, em uma linha."
 if(b.length<20||b.length>6000)return "O texto precisa ter de 20 a 6.000 letras."
 if(/\bundefined\b|\bnull\b|\bNaN\b|\[object/.test(a+b))return "Há um dado faltando no texto."
 if(links.length>1)return "Deixe no máximo um link."
 if(links.some(l=>!l[2].startsWith(SITE+"/"))||/https?:|www\./i.test(b.replace(LINK,"")))return "O link precisa ser do próprio site, no formato [texto](endereço)."
 return null
}
const escapar=(t:string)=>t.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")
export function montar(nome:string|null,{assunto,corpo}:{assunto:string;corpo:string},categoria:Categoria,sair:string){
 const partes=[saudacao(nome),...corpo.trim().split(/\n\s*\n/),ASSINATURA],a='<a style="color:#17665d" href="'
 const html=partes.map(t=>bloco(escapar(t).replace(LINK,(_,rotulo,url)=>a+url+'">'+rotulo+"</a>").replaceAll("\n","<br>")))
 const motivo="Você recebe este e-mail porque tem conta no Ped Questões. Tipo: "+CATEGORIAS[categoria][0]+"."
 html.push('<p style="margin:26px 0 0;padding-top:12px;border-top:1px solid #ecdcd4;font-size:13px;line-height:1.5;color:#6b5a68">'+escapar(motivo)+" "+a+escapar(sair)+'">Não quero mais receber</a></p>')
 return {assunto:assunto.trim(),html:moldura(assunto.trim(),html.join("\n")),
  texto:[...partes.map(t=>t.replace(LINK,"$1: $2")),"--\n"+motivo+"\nNão quero mais receber: "+sair].join("\n\n")}
}
