import {useCallback,useEffect,useState} from "react";
import {gravar,ler,abrirRodada,vigiarConta} from "../treino/historico";
import {acervo} from "../treino/acervo";
import {cores,separar,type Bloco,type Marca} from "./leitor/texto";

/**
 * Dados da Biblioteca do Ped. O conteúdo vem de public/biblioteca-tep.json (texto em markdown, sem alteração).
 * O que é do aluno continua nas chaves que o site já usava (nada muda de formato):
 *   ped:livros:favoritos, ped:livros:lidos, ped:livros:ultimo, ped:livros:busca|area|grupo|cor,
 *   ped:leitor:v1:<id> (grifos e notas), ped:leitor:v1:<id>:pos (bloco em que parou), ped:leitor:visual:v2.
 * Chaves novas, só acrescentadas: ped:livros:leituras (progresso por resumo) e ped:livros:vista.
 */
export type Referencia=string|{livro:string;edicao?:string;capitulo?:string;pagina?:string};
/**
 * Os campos opcionais só existem nos resumos do padrão novo (scripts/resumos/publicar.mjs): assuntos do banco,
 * questões explicadas, a seção em que cada uma aparece e as referências de livro.
 */
export type Resumo={versao?:"compacto";aprofundamento?:Resumo;id:string;titulo:string;area:string;texto:string;subtemas?:string[];questoes?:string[];
  ligacoes?:{secao:string;questoes:string[]}[];referencias?:Referencia[];geradoEm?:string;conferido?:boolean};
export type Secao={id:string;titulo:string;nivel:number};
/** `antigo`: resumo curto da primeira leva, ainda não reescrito no padrão novo. Vai para o fim das fileiras. */
export type Livro=Resumo&{antigo:boolean;slug:string;cor:string;volume:number;palavras:number;minutos:number;blocos:Bloco[];secoes:Secao[]};
export type Leitura={bloco:string;fracao:number;progresso:number;em:number;concluidoEm?:number};
export type Estado="novo"|"andamento"|"concluido";

export const AVISO_CLINICO="Material de estudo para o TEP. Não use para orientar atendimento.";

export const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const slug=(s:string)=>normal(s).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");

export const SELO_ANTIGO="versão antiga, em reescrita";
/** Os resumos do padrão novo primeiro; os antigos no fim, na ordem em que estavam. */
export const novosPrimeiro=<T extends {antigo:boolean}>(lista:T[])=>[...lista.filter(l=>!l.antigo),...lista.filter(l=>l.antigo)];
export const textoDaReferencia=(r:Referencia)=>typeof r==="string"?r:[r.livro,r.edicao,r.capitulo,r.pagina&&(/^\s*p/i.test(r.pagina)?r.pagina:"p. "+r.pagina)].filter(Boolean).join(", ");

/** As 15 grandes áreas: cor da capa e o tema correspondente no banco de questões. */
export const AREAS:Record<string,{cor:string;tema:string}>={
  "Adolescência":{cor:"#7A4E8C",tema:"Adolescência"},
  "Cardio":{cor:"#B0453E",tema:"Cardiologia"},
  "Crescimento e nutrição":{cor:"#3E7D4F",tema:"Crescimento e nutrição"},
  "Emergência":{cor:"#BD5429",tema:"Emergências"},
  "Endócrino":{cor:"#8F6815",tema:"Endocrinologia"},
  "Gastro":{cor:"#8A5A3C",tema:"Gastroenterologia"},
  "Hemato-onco":{cor:"#9B3559",tema:"Hemato-oncologia"},
  "Imunizações":{cor:"#1F7F86",tema:"Imunizações"},
  "Infectologia":{cor:"#56793A",tema:"Infectologia"},
  "Nefro":{cor:"#2F6FA3",tema:"Nefrologia"},
  "Neonatologia":{cor:"#A8506E",tema:"Neonatologia"},
  "Neuro":{cor:"#5553A6",tema:"Neurologia"},
  "Respiratório":{cor:"#237890",tema:"Respiratório"},
  "Ética e proteção da criança":{cor:"#4A6274",tema:"Ética e proteção da criança"},
  "Outros temas":{cor:"#6B5B4D",tema:"Outros temas"},
};
// Mantém os nomes publicados nos filtros, mas reúne as duas grafias no livro.
export const areaDaCapa=(area:string)=>Object.keys(AREAS).find(nome=>AREAS[nome].tema===area)??area;
export const corDaArea=(area:string)=>AREAS[areaDaCapa(area)]?.cor ?? "#6F6080";

export function montar(itens:Resumo[]):Livro[]{
  const ordem=new Map<string,number>();
  return itens.map(r=>{
    const blocos=separar(r.texto);
    const volume=(ordem.get(r.area)??0)+1;ordem.set(r.area,volume);
    const palavras=r.texto.split(/\s+/).length;
    return {...r,antigo:!Array.isArray(r.referencias),slug:slug(r.area),cor:corDaArea(r.area),volume,palavras,minutos:Math.ceil(palavras/200),blocos,
      secoes:blocos.filter(b=>b.nivel).map(b=>({id:b.id,titulo:b.texto.replace(/\*\*|==/g,""),nivel:b.nivel}))};
  });
}

let cache:Livro[]|undefined;
let pedido:Promise<Livro[]>|undefined;
export function carregarLivros(){
  return pedido??=fetch(import.meta.env.BASE_URL+"biblioteca-tep.json",{cache:"no-cache"})
    .then(r=>{if(!r.ok)throw Error();return r.json()})
    .then((itens:Resumo[])=>cache=montar(itens))
    .catch(e=>{pedido=undefined;throw e});
}
/** undefined: carregando; null: falhou. */
export function usarLivros(){
  const [livros,definir]=useState<Livro[]|null|undefined>(cache);
  useEffect(()=>{let vivo=true;carregarLivros().then(l=>{if(vivo)definir(l)}).catch(()=>{if(vivo)definir(null)});return ()=>{vivo=false}},[]);
  return livros;
}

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
  const existentes=new Set((await acervo()).map(q=>q.id));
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
export const idDeLeitura=(livro:Livro)=>livro.versao==="compacto"?livro.id+"-compacto":livro.id;
export function leituraDe(livro:Livro,leituras:Record<string,Leitura>,lidos:string[]):Leitura|undefined{
  const id=idDeLeitura(livro);
  const l=leituras[id],lido=lidos.includes(id);
  if(l)return lido&&!l.concluidoEm?{...l,concluidoEm:l.em||1}:!lido&&l.concluidoEm?{...l,concluidoEm:undefined}:l;
  const pos=ler<string>(chaveMarcas(id)+":pos","");
  const i=livro.blocos.findIndex(b=>b.id===pos);
  if(lido)return {bloco:i>0?pos:"",fracao:0,progresso:100,em:1,concluidoEm:1};
  if(i>0)return {bloco:pos,fracao:0,progresso:Math.max(1,Math.round(i/livro.blocos.length*100)),em:1};
}
export const estadoDe=(l?:Leitura):Estado=>l?.concluidoEm?"concluido":l&&l.progresso>0?"andamento":"novo";
export const pctDe=(l?:Leitura)=>l?.concluidoEm?100:Math.max(0,Math.min(100,Math.round(l?.progresso??0)));
export const NOME_ESTADO:Record<Estado,string>={novo:"Não iniciado",andamento:"Em andamento",concluido:"Lido"};
export const acaoDe=(l?:Leitura)=>({novo:"Ler o resumo",andamento:"Continuar a leitura",concluido:"Reler o resumo"})[estadoDe(l)];
export function parouEm(livro:Livro,l?:Leitura){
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
  const alternar=useCallback((tipo:"favoritos"|"lidos",id:string,valor?:boolean)=>{
    const atual=ler<string[]>(CH+tipo,[]);
    const tem=atual.includes(id),quer=valor??!tem;
    if(tem===quer)return;
    const novo=quer?[...atual,id]:atual.filter(x=>x!==id);
    (tipo==="favoritos"?marcar:atualizar)(novo);
    avisar(!gravar(CH+tipo,novo));
  },[]);
  /** O progresso guardado é o mais longe que a pessoa chegou; `exato` grava o valor dado (ao desmarcar a leitura). */
  const salvarLeitura=useCallback((id:string,m:Partial<Leitura>,exato=false)=>{
    const todas=lerLeituras();
    const base=todas[id]??{bloco:"",fracao:0,progresso:0,em:0};
    const nova={...base,...m,progresso:exato?m.progresso??base.progresso:Math.max(base.progresso,m.progresso??0),em:Date.now()};
    const novo={...todas,[id]:nova};
    definir(novo);avisar(!gravar(CH+"leituras",novo));
  },[]);
  return {favoritos,lidos,leituras,falha,alternar,salvarLeitura};
}

/** Um valor de filtro guardado (as chaves ped:livros:busca, area, grupo, cor já existiam). */
export function usarGuardado<T>(nome:string,padrao:T){
  const [v,definir]=useState(()=>ler<T>(CH+nome,padrao));
  return [v,useCallback((novo:T)=>{definir(novo);gravar(CH+nome,novo)},[nome])] as const;
}

export const semMovimento=()=>typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
export const urlResumo=(id:string,bloco?:string)=>"#/resumos/"+encodeURIComponent(id)+(bloco?"?bloco="+encodeURIComponent(bloco):"");

export function aprofundar(livro:Livro){
  if(!livro.aprofundamento)return;
  return {...montar([livro.aprofundamento])[0],volume:livro.volume};
}
export const urlLongo=(id:string,bloco?:string)=>urlResumo(id)+"?aprofundar=1"+(bloco?"&bloco="+encodeURIComponent(bloco):"");
