import {useSyncExternalStore} from "react";
import {contaPed} from "./imagens";
import {contaDoEstudo} from "./historico";
import {aoMudarConta,contaAtiva} from "./situacaoConta";

/*
 * O que a conta grátis pode por 24 horas e quem assina (do Orto, src/estado/limiteDiario.ts e src/conta/plano.ts). Quem
 * conta e decide é o servidor (ped_meu_acesso e ped_autorizar); aqui a tela só mostra. Desligado por padrão: sem
 * VITE_LIMITES_HABILITADOS=true nada é consultado e o site fica como sempre foi.
 */
export const LIMITES=import.meta.env.VITE_LIMITES_HABILITADOS==="true";
export type Tipo="questao"|"flashcard";
/** Só para os textos. O número que vale é o do servidor. */
export const GRATIS:Record<Tipo,number>={questao:20,flashcard:10};
/** O que a conta grátis dá, para os convites (do Orto, fraseGratis em src/config.ts). */
export const fraseGratis=LIMITES?GRATIS.questao+" questões a cada 24 horas, sem cartão.":"Sem cartão.";
/** Contas criadas antes da abertura das vendas: o mesmo prazo está em acesso_config.antigas_ate, no servidor. */
export const LIVRE_ATE={fim:"2027-01-08T03:00:00Z",texto:"7 de janeiro de 2027"};
export type Saldo={limite:number;usadas:number;libera:string|null};
export type MeuAcesso={limite:boolean;assinante:boolean;ate:string|null;questao:Saldo;flashcard:Saldo};
export type Pedido={chave:string;id:string};

const objeto=(v:unknown)=>v&&typeof v==="object"?v as Record<string,unknown>:{};
const inteiro=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const data=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v))?v:null;
export function lerSaldo(v:unknown):Saldo|null{
  const o=objeto(v);
  return inteiro(o.limite)&&inteiro(o.usadas)?{limite:o.limite as number,usadas:o.usadas as number,libera:data(o.libera_em)}:null;
}
export function lerAcesso(v:unknown):MeuAcesso|null{
  const o=objeto(v),questao=lerSaldo(o.questoes),flashcard=lerSaldo(o.flashcards);
  if(typeof o.limite_ativo!=="boolean"||typeof o.assinante!=="boolean"||!questao||!flashcard) return null;
  return {limite:o.limite_ativo,assinante:o.assinante,ate:data(o.ate),questao,flashcard};
}
/** Passadas as 24 horas, a cota está inteira de novo, mesmo antes de o servidor ser consultado. */
export const restantes=(s:Saldo,agora=Date.now())=>s.libera&&Date.parse(s.libera)<=agora?s.limite:Math.max(0,s.limite-s.usadas);
export const semLimite=(a:MeuAcesso)=>!a.limite||a.assinante;

/** A mesma resposta tem sempre a mesma chave: repetir por falha de rede ou em outra aba não gasta duas vezes. */
export function chaveDe(semente:string){
  const partes=[0x811c9dc5,0x9e3779b9,0x85ebca6b,0xc2b2ae35].map(inicio=>{
    let h=inicio;
    for(let i=0;i<semente.length;i++) h=Math.imul(h^semente.charCodeAt(i),0x01000193)^h>>>15;
    h=Math.imul(h^h>>>16,0x45d9f3b);
    return ((h^h>>>13)>>>0).toString(16).padStart(8,"0");
  }).join("");
  return `${partes.slice(0,8)}-${partes.slice(8,12)}-8${partes.slice(13,16)}-a${partes.slice(17,20)}-${partes.slice(20)}`;
}

/** undefined: ainda não se sabe. null: não há como saber (servidor sem a regra ou fora do ar): nada é fechado. */
type Lido={conta:string;valor:MeuAcesso|null|undefined;em:number};
let lido:Lido|null=null;
let semRegra=false;
let pedindo:Promise<void>|null=null;
const mudancas=new EventTarget();
function guardar(novo:Lido|null){lido=novo;mudancas.dispatchEvent(new Event("change"))}
const gaveta=(conta:string)=>"ped:acesso:"+conta;
const VALIDADE=7*24*60*60*1000,ESPERA=12000;

/** O último acesso conhecido, para quem assina não ver a tela fechada quando a rede falha. */
function lembrado(conta:string):MeuAcesso|null{
  try{
    const g=JSON.parse(localStorage.getItem(gaveta(conta))??"null") as {em:number;valor:MeuAcesso}|null;
    if(!g||Date.now()-g.em>VALIDADE||g.valor.ate&&Date.parse(g.valor.ate)<=Date.now()) return null;
    return typeof g.valor.limite==="boolean"&&g.valor.questao&&g.valor.flashcard?g.valor:null;
  }catch{return null}
}
function lembrar(conta:string,valor:MeuAcesso){
  try{localStorage.setItem(gaveta(conta),JSON.stringify({em:Date.now(),valor}))}catch{ /* sem espaço: pergunta de novo na próxima visita */ }
}
type Falha={code?:string};
async function chamar(nome:string,corpo?:Record<string,unknown>){
  const conta=contaPed();
  if(!conta) throw new Error("sem servidor");
  let relogio:ReturnType<typeof setTimeout>|undefined;
  try{
    return await Promise.race([(async()=>{
      const {data,error}=await (await import("./PainelConta")).iniciar(conta.url,conta.chave).rpc(nome,corpo);
      if(error) throw error as Falha;
      return data as unknown;
    })(),new Promise<never>((_,falhar)=>{relogio=setTimeout(()=>falhar(new Error("demora")),ESPERA)})]);
  }finally{clearTimeout(relogio)}
}
function consultar(conta:string):Promise<void>{
  return pedindo??=chamar("ped_meu_acesso").then(lerAcesso).catch((e:Falha)=>{
    if(e?.code==="PGRST202") semRegra=true;
    return null;
  }).then(valor=>{
    pedindo=null;
    if(contaDoEstudo()!==conta) return;
    if(valor) lembrar(conta,valor);
    guardar({conta,valor:valor??(semRegra?null:lido?.conta===conta&&lido.valor||lembrado(conta)),em:Date.now()});
  });
}
/** Refaz a consulta: depois de um pagamento, ou ao voltar para a aba. */
export function conferirAcesso():Promise<void>{
  const conta=contaDoEstudo();
  return LIMITES&&contaAtiva()&&conta&&!semRegra?consultar(conta):Promise.resolve();
}
function trocouConta(){
  const conta=contaAtiva()?contaDoEstudo():null;
  if(!conta){if(lido) guardar(null);return}
  if(lido?.conta===conta) return;
  pedindo=null;
  // Quem já era assinante neste aparelho entra direto; a consulta confirma em seguida.
  const antes=lembrado(conta);
  guardar({conta,valor:semRegra?null:antes&&semLimite(antes)?antes:undefined,em:0});
  void conferirAcesso();
}
if(LIMITES){
  aoMudarConta(trocouConta);
  if(typeof document!=="undefined") document.addEventListener("visibilitychange",()=>{
    if(!document.hidden&&lido&&Date.now()-lido.em>30000) void conferirAcesso();
  });
}
const daConta=()=>lido&&lido.conta===contaDoEstudo()?lido.valor:undefined;
/** null enquanto não se sabe; true quando nada fica fechado para esta conta. */
export function acessoCompleto():boolean|null{
  if(!LIMITES) return true;
  const a=daConta();
  return a===undefined?null:a===null||semLimite(a);
}
const ouvir=(f:()=>void)=>{mudancas.addEventListener("change",f);return ()=>mudancas.removeEventListener("change",f)};
export const usarAcessoCompleto=()=>useSyncExternalStore(ouvir,acessoCompleto,()=>!LIMITES);
/** O acesso conhecido da conta aberta, para os avisos. */
export const usarMeuAcesso=()=>useSyncExternalStore(ouvir,()=>LIMITES?daConta()??null:null,()=>null);

/**
 * Pede ao servidor para contar. Devolve as chaves permitidas, ou null quando não deu para confirmar: falha de rede não é
 * cota esgotada nem autorização. Sem limite para esta conta, nada é enviado.
 */
export async function autorizar(tipo:Tipo,itens:Pedido[]):Promise<Set<string>|null>{
  const todas=()=>new Set(itens.map(i=>i.chave));
  if(!LIMITES||!itens.length) return todas();
  if(acessoCompleto()===null) await (pedindo??conferirAcesso());
  if(acessoCompleto()) return todas();
  const conta=contaDoEstudo(),aceitas=new Set<string>();
  try{
    for(let i=0;i<itens.length;i+=200){
      const lote=itens.slice(i,i+200),r=objeto(await chamar("ped_autorizar",{tipo,itens:lote})),saldo=lerSaldo(r);
      if(contaDoEstudo()!==conta||!Array.isArray(r.permitidas)||!saldo) return null;
      for(const c of r.permitidas) if(lote.some(p=>p.chave===c)) aceitas.add(c as string);
      if(lido?.conta===conta&&lido.valor) guardar({...lido,valor:{...lido.valor,[tipo]:saldo}});
    }
    return aceitas;
  }catch(e){
    if((e as Falha)?.code!=="PGRST202") return null;
    semRegra=true;
    if(conta) guardar({conta,valor:null,em:Date.now()});
    return todas();
  }
}
/** "hoje às 14:30" ou "amanhã às 9:05", no horário de Brasília. */
export function quandoVolta(libera:string,agora=Date.now()){
  const fuso={timeZone:"America/Sao_Paulo"} as const,dia=(ms:number)=>new Date(ms).toLocaleDateString("pt-BR",fuso);
  const em=Date.parse(libera);
  return (dia(em)===dia(agora)?"hoje":"amanhã")+" às "+new Date(em).toLocaleTimeString("pt-BR",{...fuso,hour:"2-digit",minute:"2-digit"});
}
