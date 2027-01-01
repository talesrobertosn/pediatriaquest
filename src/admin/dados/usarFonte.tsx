import type {Visita} from "./visitas";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {cliente} from "../questoes/administrador";
import {lerFicha,recadoDe,type FichaDaConta} from "./ficha";
import {lerFonte,type CartasPainel,type Fontes as Dados,type IdFonte,type Leitura} from "./fontes";

type Mesa={versao:number;reler:(id:IdFonte)=>Promise<boolean>;ler:<K extends IdFonte>(id:K)=>Promise<Leitura<Dados[K]>>;
  /** Uma gravação devolve o estado novo: ele troca o guardado e chega às telas que estão lendo. */
  trocar:(id:IdFonte,leitura:Leitura<unknown>)=>void;ouvir:(id:IdFonte,avisar:(r:Leitura<unknown>)=>void)=>()=>void};
const Contexto=createContext<Mesa|null>(null);

/** Guarda cada leitura até o próximo Atualizar: trocar de tela não consulta o servidor de novo. */
export function criarMesa(versao:number,aoRestringir:()=>void):Mesa{
  const guardadas=new Map<IdFonte,Promise<Leitura<unknown>>>();
  const ouvintes=new Set<{id:IdFonte;avisar:(r:Leitura<unknown>)=>void}>();
  const revisoes=new Map<IdFonte,symbol>();
  return {versao,async reler(id){
    const vez=Symbol();
    revisoes.set(id,vez);
    const r=await lerFonte(id,async(f,a)=>(await cliente()).rpc(f,a));
    if(revisoes.get(id)!==vez){
      if(r.estado==="restrito")aoRestringir();
      return false;
    }
    this.trocar(id,r);
    return r.estado==="pronto";
  },trocar(id,leitura){
    revisoes.delete(id);
    if(leitura.estado==="restrito")aoRestringir();
    if(leitura.estado==="falha")guardadas.delete(id);
    else guardadas.set(id,Promise.resolve(leitura));
    ouvintes.forEach(o=>{if(o.id===id)o.avisar(leitura)});
  },ouvir(id,avisar){
    // A leitura inicial pode terminar depois de uma gravação ou da saída da tela.
    let inicial=true;
    const o={id,avisar:(r:Leitura<unknown>)=>{inicial=false;avisar(r)}};
    void this.ler(id).then(r=>{if(inicial&&ouvintes.has(o))avisar(r)});
    ouvintes.add(o);
    return ()=>{ouvintes.delete(o)};
  },ler<K extends IdFonte>(id:K){
    let leitura=guardadas.get(id) as Promise<Leitura<Dados[K]>>|undefined;
    if(!leitura){
      leitura=lerFonte(id,async(funcao,argumentos)=>(await cliente()).rpc(funcao,argumentos));
      guardadas.set(id,leitura);
      void leitura.then(r=>{
        if(r.estado==="restrito")aoRestringir();
        // Uma queda de rede não pode ficar guardada: a próxima tela tenta de novo.
        if(r.estado==="falha"&&guardadas.get(id)===leitura)guardadas.delete(id);
      });
    }
    return leitura;
  }};
}
export const Fontes=({mesa,children}:{mesa:Mesa;children:ReactNode})=><Contexto.Provider value={mesa}>{children}</Contexto.Provider>;
export const usarMesa=()=>useContext(Contexto)!;

export type Vista<T>=Leitura<T>|{estado:"carregando"};
export function usarFonte<K extends IdFonte>(id:K):Vista<Dados[K]>{
  const mesa=usarMesa();
  const [vista,mostrar]=useState<Vista<Dados[K]>>({estado:"carregando"});
  useEffect(()=>{
    return mesa.ouvir(id,r=>mostrar(r as Leitura<Dados[K]>));
  },[mesa,id]);
  return vista;
}

export type ComandoCartas="estado"|"ligar"|"desligar"|"convites_ligar"|"convites_desligar"|"pausar"|"retomar"|"repetir";
/** Os botões da central de cartas. Cada um devolve o estado novo, com o mesmo contrato da leitura. */
export const comandarCartas=(acao:ComandoCartas):Promise<Leitura<CartasPainel>>=>lerFonte("cartas",async f=>(await cliente()).rpc(f,{acao}));
/** Preparar e iniciar passam pela função "cartas": é o servidor que decide quem pode receber. */
export const chamarCartas=<T,>(corpo:Record<string,unknown>)=>chamarFuncao<T>("cartas",corpo);
async function chamarFuncao<T>(funcao:string,corpo:Record<string,unknown>):Promise<{dados:T}|{erro:string}>{
  try{
    const {data,error}=await (await cliente()).functions.invoke(funcao,{body:corpo});
    if(!error)return {dados:data as T};
    const r=(error as {context?:unknown}).context;
    if(!(r instanceof Response))return {erro:"rede"};
    const dito=await r.json().catch(()=>null) as {erro?:unknown}|null;
    return {erro:typeof dito?.erro==="string"?dito.erro:r.status===404?"ausente":"falha"};
  }catch{return {erro:"rede"}}
}

/** A ficha de uma conta. Lida de novo a cada ação, sem fechar a tela. */
export function usarFicha(conta:string){
  const mesa=usarMesa();
  const [vista,mostrar]=useState<Vista<FichaDaConta|null>>({estado:"carregando"});
  const [vez,reler]=useState(0);
  useEffect(()=>{
    let ativo=true;
    void lerFicha(async(f,a)=>(await cliente()).rpc(f,a),conta).then(r=>{if(ativo)mostrar(r)});
    return ()=>{ativo=false};
  },[mesa,conta,vez]);
  return {vista,reler:()=>reler(n=>n+1)};
}
export type Resposta={certo:true;dados:Record<string,unknown>}|{certo:false;recado:string};
/** Todo pedido que muda algo: a recusa volta em português e as listas afetadas são lidas de novo. */
export function usarAcoes(){
  const mesa=usarMesa();
  const renovar=(ids:IdFonte[])=>{for(const id of ids)void lerFonte(id,async(f,a)=>(await cliente()).rpc(f,a)).then(r=>{if(r.estado==="pronto")mesa.trocar(id,r)})};
  async function gravar(funcao:string,argumentos:Record<string,unknown>,depois:IdFonte[]):Promise<Resposta>{
    try{
      const {data,error}=await (await cliente()).rpc(funcao,argumentos);
      if(error)return {certo:false,recado:recadoDe(["PGRST202","42883"].includes(error.code)?"ausente":error.code==="42501"?"acesso":"falha")};
      if(!data||typeof data!=="object")return {certo:false,recado:recadoDe("falha")};
      if(typeof data.erro==="string")return {certo:false,recado:data.erro};
      renovar(depois);
      return {certo:true,dados:data};
    }catch{return {certo:false,recado:recadoDe("rede")}}
  }
  return {
    naConta:(conta:string,acao:string,d:Record<string,unknown>)=>gravar("ped_ficha_acao",{conta,acao,d},acao==="teste"||acao==="retirar_teste"?["sinais","pessoas","dias","agora","jornada","permanencia","desempenho","assinantes","cobrancas"]:["sinais"]),
    decidir:(aviso:string,decisao:string,nota:string)=>gravar("ped_aviso_decidir_admin",{aviso,decisao,nota},["decisoes","auditoria"]),
    /** Reembolso, renovação, carta e reprocessar passam pela função "painel-acoes", que confere tudo no servidor. */
    async servidor(corpo:Record<string,unknown>):Promise<Resposta>{
      const r=await chamarFuncao<Record<string,unknown>>("painel-acoes",corpo);
      if(corpo.acao!=="escrever")renovar(["sinais","assinantes","cobrancas","avisosPagamento","auditoria"]);
      return "erro" in r?{certo:false,recado:recadoDe(r.erro)}:{certo:true,dados:r.dados};
    }
  };
}

import {consultaPeriodica} from "../../treino/consultaPeriodica";
import {versaoConta} from "../../treino/historico";
const intervalo=180_000;
const presencas=consultaPeriodica<Presente[]|null>(intervalo,d=>d!==null);
export type Presente={id:string;nome:string;eu:boolean;equipe:boolean};
export function usarPresentes(){
  const mesa=usarMesa();
  const [lista,mostrar]=useState<Presente[]|null|undefined>();
  useEffect(()=>{
    let ativo=true,vez=0;
    const consultar=async()=>{
      const atual=++vez;
      if(document.hidden||!navigator.onLine){mostrar(null);return}
      try{
        const lista=await presencas.ler(String(versaoConta),async()=>{
          const {data,error}=await (await cliente()).rpc("ped_presenca",{listar:true}).abortSignal(AbortSignal.timeout(15000));
          return !error&&Array.isArray(data)&&data.every(p=>p&&typeof p.id==="string"&&typeof p.nome==="string"&&
            typeof p.eu==="boolean"&&typeof p.equipe==="boolean")?data:null;
        });
        if(ativo&&atual===vez)mostrar(lista);
      }catch{if(ativo&&atual===vez)mostrar(null)}
    };
    void consultar();
    const t=window.setInterval(consultar,intervalo);
    document.addEventListener("visibilitychange",consultar);
    window.addEventListener("online",consultar);
    window.addEventListener("offline",consultar);
    return ()=>{ativo=false;window.clearInterval(t);document.removeEventListener("visibilitychange",consultar);
      window.removeEventListener("online",consultar);window.removeEventListener("offline",consultar)};
  },[mesa]);
  return lista;
}

type Gravavel="metas"|"anotacoes"|"foraPublico"|"relatos"|"notasRelatos"|"acesso"|"planoServidor";
/** Grava e confere a resposta com o mesmo contrato da leitura. "funcao" só muda quando gravar e ler são funções separadas. */
export function usarGravar<K extends Gravavel>(id:K){
  const mesa=usarMesa();
  return async(argumentos:Record<string,unknown>,funcao?:string):Promise<{certo:boolean;codigo?:string}>=>{
    let codigo:string|undefined;
    const r=await lerFonte(id,async f=>{
      const {data,error}=await (await cliente()).rpc(funcao??f,argumentos);
      codigo=error?.code;
      return {data,error};
    });
    if(r.estado==="pronto")mesa.trocar(id,r);
    return {certo:r.estado==="pronto",codigo:codigo??(r.estado==="pronto"?undefined:r.estado)};
  };
}
/** Consulta uma fonte de novo sem mexer nas outras. */
export function usarReler(id:IdFonte){
  const mesa=usarMesa();
  return ()=>mesa.reler(id);
}

const intervaloVisitas=300_000;
const visitas=consultaPeriodica<Visita[]>(intervaloVisitas,Array.isArray);
export function usarVisitas(){
  const [mapa,definir]=useState<Map<string,Visita>|null>(null);
  useEffect(()=>{
    let ativo=true,ocupado=false;
    async function ler(){
      if(document.hidden||ocupado)return;
      ocupado=true;
      try{
        const data=await visitas.ler(String(versaoConta),async()=>{
          const {data,error}=await (await cliente()).rpc("ped_visitas_planos_admin");
          if(error||!Array.isArray(data))throw Error();
          return data;
        });
        if(ativo)definir(new Map(data.map((v:Visita)=>[v.conta,v])));
      }catch{ /* A tabela de pessoas continua disponível. */ }
      finally{ocupado=false}
    }
    void ler();
    const timer=window.setInterval(ler,intervaloVisitas);
    document.addEventListener("visibilitychange",ler);
    return ()=>{ativo=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",ler)};
  },[]);
  return mapa;
}
