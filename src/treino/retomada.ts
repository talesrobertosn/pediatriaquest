import {chaveSessao,chaveSessoes,contaDoEstudo,gravar,ler,rodadas,type Rodada} from "./historico";
import type {Estado} from "./sessao/motor";

type Retomada={em:number;rodada:Rodada;estado:Estado};
const marca=()=>chaveSessoes+":retomada";
const limite=512*1024;

function valida(valor:unknown):valor is Retomada{
  const v=valor as Retomada,r=v?.rodada,e=v?.estado;
  return !!r&&!!e&&Number.isSafeInteger(v.em)&&v.em>0&&v.em<=Date.now()+300000&&
    typeof r.chave==="string"&&/^(?:[a-f0-9-]{36}|prova-[a-z0-9-]+)$/i.test(r.chave)&&
    typeof r.titulo==="string"&&Number.isFinite(r.inicio)&&["treino","simulado"].includes(r.modo)&&
    Array.isArray(r.ids)&&r.ids.length>0&&r.ids.every(id=>typeof id==="string"&&/^[\w-]+:\d+$/.test(id))&&
    e.assinatura===r.modo+":"+r.ids.join("|")&&Number.isInteger(e.pos)&&!!r.ids[e.pos]&&
    typeof e.fim==="boolean"&&Number.isFinite(e.inicio)&&Number.isFinite(e.decorrido)&&
    !!e.itens&&typeof e.itens==="object"&&!Array.isArray(e.itens)&&
    Object.values(e.itens).every(i=>i&&typeof i==="object"&&(!i.valor||typeof i.valor==="string"))&&
    new TextEncoder().encode(JSON.stringify(v)).length<=limite;
}

export function marcarRetomada(chave:string,estado:Estado,titulo:string){
  if(!contaDoEstudo()||chave.startsWith("questao-"))return;
  const rodada=chave.startsWith("prova-")?
    {chave,titulo,modo:"treino",inicio:estado.criada??estado.inicio,ids:estado.assinatura.slice(7).split("|")}:
    rodadas().find(r=>r.chave===chave);
  if(!rodada)return;
  const ultima=ler<{em:number}|null>(marca(),null);
  const em=Math.max(Date.now(),(ultima?.em??0)+1);
  if(gravar(marca(),{em,rodada}))window.dispatchEvent(new Event("ped:retomada"));
}

export function localDaConta(usuario:string){
  if(contaDoEstudo()!==usuario)return;
  const m=ler<Pick<Retomada,"em"|"rodada">|null>(marca(),null);
  if(!m?.rodada)return;
  const v={...m,estado:ler<Estado|null>(chaveSessao(m.rodada.chave),null)};
  return valida(v)?v:undefined;
}

// A gravação da conta continua condicionada à versão lida pelo sincronizador.
export function compararRetomada(usuario:string,remota:unknown){
  if(contaDoEstudo()!==usuario)return;
  const local=localDaConta(usuario);
  if(remota!=null&&!valida(remota))return;
  if(!remota||local&&local.em>remota.em)return local;
  if(local?.em===remota.em)return;
  const {rodada:r,estado,em}=remota;
  const k=chaveSessao(r.chave);
  const anterior=ler<Estado|null>(k,null);
  if(anterior?.fim&&!estado.fim&&anterior.criada===estado.criada)return;
  if(!gravar(k,estado))throw Error("Sem espaço para a sessão");
  if(!r.chave.startsWith("prova-")&&!gravar(chaveSessoes,[r,...rodadas().filter(x=>x.chave!==r.chave)].slice(0,30)))
    throw Error("Sem espaço para o treino");
  if(!gravar(marca(),{rodada:r,em}))throw Error("Sem espaço para a retomada");
  for(const key of [k,chaveSessoes])window.dispatchEvent(new StorageEvent("storage",{key}));
}
