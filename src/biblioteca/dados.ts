import {linkPublico} from "../rota";
import {useCallback,useEffect,useState} from "react";
import {gravar,ler,abrirRodada,vigiarConta} from "../treino/historico";
import {indicadores} from "../treino/acervo";
import {cores,type Marca} from "./leitor/texto";

export * from "./modelo";
import {normal,montar,idDeLeitura,type Livro,type FichaLivro,type Leitura,type Estado} from "./modelo";
export {carregarLivros,usarLivros} from "./arquivos";

// ── Questões do banco ligadas a cada resumo (pelo subtema da classificação, igual ao título do resumo) ──
type Classe={area:string;tema:string;subtema:string};
export type Ligacoes={porResumo:Map<string,string[]>;classe:Map<string,Classe>};
let ligando:Promise<Ligacoes>|undefined;
export function carregarLigacoes(){
  return ligando??=fetch(import.meta.env.BASE_URL+"provas/temas.json",{cache:"no-cache"})
    .then(r=>{if(!r.ok)throw Error();return r.json()})
    .then((t:Record<string,Classe>)=>{
      const porResumo=new Map<string,string[]>(),classe=new Map(Object.entries(t));
      for(const [id,c] of classe){const k=normal(c.subtema);(porResumo.get(k)??porResumo.set(k,[]).get(k)!).push(id)}
      return {porResumo,classe};
    }).catch(e=>{ligando=undefined;throw e});
}
export function usarLigacoes(){
  const [l,definir]=useState<Ligacoes|null>(null);
  useEffect(()=>{let vivo=true;carregarLigacoes().then(x=>{if(vivo)definir(x)}).catch(()=>{});return ()=>{vivo=false}},[]);
  return l;
}
/** As questões do assunto (pelo título e pelos subtemas do resumo) mais as que o resumo explica, sem repetir. */
export function questoesDoResumo(l:Ligacoes|null,livro:{titulo:string;subtemas?:string[];questoes?:string[]}){
  if(!l)return [];
  const chaves=new Set([livro.titulo,...(livro.subtemas??[])].map(normal));
  return [...new Set([...[...chaves].flatMap(k=>l.porResumo.get(k)??[]),...(livro.questoes??[]).filter(q=>l.classe.has(q))])];
}

export function separarQuestoes(ids:string[]){
  const provas:string[]=[],simulados:string[]=[];
  for(const id of ids) (id.startsWith("ped-simulado-")?simulados:provas).push(id);
  return {provas,simulados};
}

/** Abre uma sessão de treino com as questões do tema, no mesmo formato de rodada que o Treinar grava. */
export async function praticar(ids:string[],titulo:string){
  const vigente=vigiarConta();
  const existentes=new Set((await indicadores()).map(q=>q.id));
  const unicos=[...new Set(ids)].filter(i=>existentes.has(i));
  return vigente()&&abrirRodada(unicos,"treino",titulo);
}

// ── O que é do aluno ──
const CH="ped:livros:";
export const chaveMarcas=(id:string)=>"ped:leitor:v1:"+id;
export function lerMarcas(id:string):Marca[]{
  const lista=ler<Marca[]>(chaveMarcas(id),[]);
  return Array.isArray(lista)?lista.filter(m=>m?.ancora?.trechos?.length&&cores.includes(m.cor)):[];
}
export const lerLeituras=()=>{const l=ler<Record<string,Leitura>>(CH+"leituras",{});return l&&typeof l==="object"?l:{}};
/**
 * A leitura de um resumo. Quem já usava o site antes do progresso existir não perde nada: o bloco guardado
 * em ped:leitor:v1:<id>:pos e a lista de lidos viram o estado inicial.
 */
export function leituraDe(livro:Livro|FichaLivro,leituras:Record<string,Leitura>,lidos:string[]):Leitura|undefined{
  const id=idDeLeitura(livro);
  const l=leituras[id],lido=lidos.includes(id);
  if(l)return lido&&!l.concluidoEm?{...l,concluidoEm:l.em||1}:!lido&&l.concluidoEm?{...l,concluidoEm:undefined}:l;
  const pos=ler<string>(chaveMarcas(id)+":pos","");
  const i=/^b\d+$/.test(pos)&&Number(pos.slice(1))<livro.quantidadeBlocos?Number(pos.slice(1)):-1;
  if(lido)return {bloco:i>0?pos:"",fracao:0,progresso:100,em:1,concluidoEm:1};
  if(i>0)return {bloco:pos,fracao:0,progresso:Math.max(1,Math.round(i/livro.quantidadeBlocos*100)),em:1};
}
export const estadoDe=(l?:Leitura):Estado=>l?.concluidoEm?"concluido":l&&l.progresso>0?"andamento":"novo";
export const pctDe=(l?:Leitura)=>l?.concluidoEm?100:Math.max(0,Math.min(100,Math.round(l?.progresso??0)));
export const NOME_ESTADO:Record<Estado,string>={novo:"Não iniciado",andamento:"Em andamento",concluido:"Lido"};
export const acaoDe=(l?:Leitura)=>({novo:"Ler o resumo",andamento:"Continuar a leitura",concluido:"Reler o resumo"})[estadoDe(l)];
export function parouEm(livro:Livro|FichaLivro,l?:Leitura){
  if(!l?.bloco)return null;
  const n=Number(l.bloco.slice(1));
  let titulo:string|null=null;
  for(const s of livro.secoes)if(s.nivel===2&&Number(s.id.slice(1))<=n)titulo=s.titulo;
  return titulo;
}

/** Favoritos, lidos e leituras, com gravação imediata e aviso quando o navegador recusa. */
export function usarEstante(){
  const [favoritos,marcar]=useState(()=>ler<string[]>(CH+"favoritos",[]));
  const [lidos,atualizar]=useState(()=>ler<string[]>(CH+"lidos",[]));
  const [leituras,definir]=useState(lerLeituras);
  const [falha,avisar]=useState(false);
  const [falhaFavoritos,avisarFavoritos]=useState<string>();
  useEffect(()=>{
    const sincronizar=(e:StorageEvent)=>{
      if(e.storageArea===localStorage&&(!e.key||e.key===CH+"favoritos")){
        marcar(ler<string[]>(CH+"favoritos",[]));
      }
    };
    window.addEventListener("storage",sincronizar);
    return ()=>window.removeEventListener("storage",sincronizar);
  },[]);
  const alternar=useCallback((tipo:"favoritos"|"lidos",id:string,valor?:boolean)=>{
    const atual=ler<string[]>(CH+tipo,[]);
    const tem=atual.includes(id),quer=valor??!tem;
    if(tem===quer)return;
    const novo=quer?[...atual,id]:atual.filter(x=>x!==id);
    const ok=gravar(CH+tipo,novo);
    if(tipo==="favoritos"){
      // A gravação automática do progresso não confirma um favorito recusado.
      marcar(ok?novo:atual);
      avisarFavoritos(ok?undefined:id);
    }else{
      atualizar(novo);
      avisar(!ok);
    }
  },[]);
  /** O progresso guardado é o mais longe que a pessoa chegou; `exato` grava o valor dado (ao desmarcar a leitura). */
  const salvarLeitura=useCallback((id:string,m:Partial<Leitura>,exato=false)=>{
    const todas=lerLeituras();
    const base=todas[id]??{bloco:"",fracao:0,progresso:0,em:0};
    const nova={...base,...m,progresso:exato?m.progresso??base.progresso:Math.max(base.progresso,m.progresso??0),em:Date.now()};
    const novo={...todas,[id]:nova};
    const ok=gravar(CH+"leituras",novo);
    definir(novo);avisar(!ok);
    return ok;
  },[]);
  return {favoritos,lidos,leituras,falha:falha||!!falhaFavoritos,falhaFavoritos,alternar,salvarLeitura};
}

/** Um valor de filtro guardado (as chaves ped:livros:busca, area, grupo, cor já existiam). */
export function usarGuardado<T>(nome:string,padrao:T){
  const [v,definir]=useState(()=>ler<T>(CH+nome,padrao));
  return [v,useCallback((novo:T)=>{definir(novo);gravar(CH+nome,novo)},[nome])] as const;
}

export const semMovimento=()=>typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Para links na página: endereço que o Google segue. Para mudar de tela por código, use urlResumo. */
export const linkResumo=(id:string)=>linkPublico("resumos/"+id);
export const urlResumo=(id:string,bloco?:string)=>"#/resumos/"+encodeURIComponent(id)+(bloco?"?bloco="+encodeURIComponent(bloco):"");

export function aprofundar(livro:Livro){
  if(!livro.aprofundamento)return;
  return {...montar([livro.aprofundamento])[0],volume:livro.volume};
}
export const urlLongo=(id:string,bloco?:string)=>urlResumo(id)+"?aprofundar=1"+(bloco?"&bloco="+encodeURIComponent(bloco):"");
