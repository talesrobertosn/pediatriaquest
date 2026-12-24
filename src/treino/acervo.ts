import type {Prova,Questao} from "./tipos";
import {aplicarEdicao,carregarEdicoes,versaoDasEdicoes} from "./edicoes";
type Classificacao = Pick<Questao,"area"|"tema"|"subtema">;
/** No índice leve, `classes` traz cada combinação de área, tema e subtema uma vez, e a questão guarda a posição dela. */
type Item = Questao & {classe?:number};
type Banco = {provas:Prova[]; temas:Record<string,Classificacao>; classes?:[string,string,string][]; itens:Item[][]};
declare const __VERSAO_ACERVO__:string;
const versao=typeof __VERSAO_ACERVO__==="string"?__VERSAO_ACERVO__:"";
const url=import.meta.env.BASE_URL+"treino.json"+(versao?"?v="+versao:"");
declare const __VERSAO_INDICADORES__:string;
const versaoIndice=typeof __VERSAO_INDICADORES__==="string"?__VERSAO_INDICADORES__:"";
const urlIndice=import.meta.env.BASE_URL+"provas/indicadores.json"+(versaoIndice?"?v="+versaoIndice:"");
let carregando:Promise<Questao[]>|undefined;
let comEdicoes:{versao:number;questoes:Promise<Questao[]>}|undefined;

function aguardarRede(){
  // A volta da rede antecipa a tentativa. O limite libera a tela de erro se a queda persistir.
  return new Promise<void>(resolve=>{
    function concluir(){
      window.clearTimeout(timer);
      window.removeEventListener("online",concluir);
      resolve();
    }
    const timer=window.setTimeout(concluir,navigator.onLine===false?12000:750);
    window.addEventListener("online",concluir);
  });
}

async function baixar(endereco:string):Promise<Banco>{
  for(let tentativa=0;;tentativa++){
    let resposta:Response;
    try{
      // O índice e a prova têm versões independentes. Em desenvolvimento sempre revalidamos.
      const versionado=(versao&&endereco===url)||(versaoIndice&&endereco===urlIndice);
      resposta=await fetch(endereco,{cache:tentativa?"reload":versionado?"force-cache":"no-cache"});
      if(resposta.ok){
        const banco:Banco=await resposta.json();
        if(!Array.isArray(banco?.provas)||!banco.provas.length||!Array.isArray(banco.itens)||
          banco.itens.length!==banco.provas.length||!banco.itens.every(Array.isArray)||!banco.temas)
          throw Error("Acervo incompleto");
        return banco;
      }
    }catch(erro){
      if(tentativa)throw erro;
      await aguardarRede();
      continue;
    }
    if(tentativa||!(resposta.status===408||resposta.status>=500))throw Error("Acervo indisponível");
    await aguardarRede();
  }
}

function lerBanco(endereco:string){
  return baixar(endereco).then(({provas,temas,classes,itens})=>{
    const categorias=classes?.map(([area,tema,subtema])=>({area,tema,subtema}));
    return provas.flatMap((prova,n)=>itens[n].map(({classe,...item})=>{
      const id=prova.id+":"+item.numero;
      const categoria=(classe===undefined?temas[id]:categorias?.[classe]) ?? {area:"Pediatria",tema:"Sem classificação",subtema:"Sem subtema"};
      return {...item,...categoria,id,prova};
    }));
  });
}

/** As questões como estão nos arquivos, sem as edições do administrador. O editor compara com elas. */
export function acervoOriginal(){
  return carregando ??= lerBanco(url).catch(e=>{carregando=undefined;throw e});
}

function comAjustes(base:Promise<Questao[]>){
  return Promise.all([base,carregarEdicoes()])
    .then(([todas,edicoes])=>edicoes.size?todas.map(q=>aplicarEdicao(q,edicoes.get(q.id))):todas);
}

/** O acervo que o site usa: os arquivos com as edições por cima. Refeito quando uma edição é salva. */
export function acervo(){
  const versao=versaoDasEdicoes();
  if(comEdicoes?.versao!==versao){
    const questoes=comAjustes(acervoOriginal())
      .catch(e=>{comEdicoes=undefined;throw e});
    comEdicoes={versao,questoes};
  }
  return comEdicoes.questoes;
}

let indiceLeve:Promise<Questao[]>|undefined;
const lerIndice=()=>indiceLeve??=lerBanco(urlIndice).catch(e=>{indiceLeve=undefined;throw e});
let indice:typeof comEdicoes;
/** O índice leve: tudo da questão, menos o texto. Serve aos filtros, às provas, ao cronograma e aos painéis. */
export function indicadores(){
  const versao=versaoDasEdicoes();
  if(indice?.versao!==versao){
    const questoes=comAjustes(lerIndice())
      .catch(e=>{indice=undefined;throw e});
    indice={versao,questoes};
  }
  return indice.questoes;
}

const provaDe=(id:string)=>id.slice(0,id.lastIndexOf(":"));
/** Acima disso, um pedido só com o acervo inteiro sai mais barato que dezenas de cadernos. */
const MAXIMO_CADERNOS=110;
const cadernos=new Map<string,Promise<Item[]>>();
/** O texto de uma prova. A versão vai no endereço: enquanto a prova não mudar, o navegador não baixa de novo. */
function lerCaderno(prova:Prova){
  let pedido=cadernos.get(prova.id);
  if(!pedido){
    pedido=(async()=>{
      const endereco=import.meta.env.BASE_URL+"provas/textos/"+prova.id+".json"+(prova.texto?"?v="+prova.texto:"");
      for(let tentativa=0;;tentativa++) try{
        const r=await fetch(endereco,{cache:tentativa?"reload":prova.texto?"force-cache":"no-cache"});
        if(!r.ok)throw Error("Caderno indisponível");
        const itens=await r.json();
        if(!Array.isArray(itens))throw Error("Caderno incompleto");
        return itens as Item[];
      }catch(erro){if(tentativa||navigator.onLine===false)throw erro}
    })().catch(e=>{cadernos.delete(prova.id);throw e});
    cadernos.set(prova.id,pedido);
  }
  return pedido;
}

/**
 * O índice inteiro com o texto das provas a que estas questões pertencem. É o que uma sessão, uma lista ou uma questão
 * precisam: a ordem, os ids e os campos são os mesmos do acervo. Se um caderno faltar (sem rede, por exemplo), vale o
 * acervo completo, que também está no pacote de estudo sem internet.
 */
export async function comTexto(ids:string[]):Promise<Questao[]>{
  if(carregando)return acervo();
  try{
    const base=await lerIndice(), pedidas=new Set(ids.map(provaDe));
    const provas=[...new Set(base.map(q=>q.prova))].filter(p=>pedidas.has(p.id));
    if(provas.length>MAXIMO_CADERNOS)return acervo();
    const cheias=new Map<string,Item>();
    await Promise.all(provas.map(async p=>{for(const item of await lerCaderno(p))cheias.set(p.id+":"+item.numero,item)}));
    const lista=base.map(q=>{
      if(!pedidas.has(q.prova.id))return q;
      const item=cheias.get(q.id);
      if(!item)throw Error("Caderno de outra versão");
      return {...item,area:q.area,tema:q.tema,subtema:q.subtema,id:q.id,prova:q.prova,...(q.equivalente?{equivalente:q.equivalente}:{})};
    });
    return await comAjustes(Promise.resolve(lista));
  }catch{return acervo()}
}

const CHAVE_GUARDADO="ped:acervo-guardado";
/**
 * Deixa o acervo inteiro guardado para quem ficar sem internet, sem ler nem processar nada: só o serviço do aplicativo
 * grava o arquivo. Uma vez por versão, com o aparelho parado, e nunca em rede móvel, lenta ou com economia de dados.
 */
export function guardarParaSemRede(){
  type Rede={saveData?:boolean;effectiveType?:string;type?:string};
  const rede=(navigator as Navigator&{connection?:Rede}).connection;
  if(!versao||carregando||!navigator.serviceWorker?.controller||navigator.onLine===false||
    rede?.saveData||rede?.type==="cellular"||(rede?.effectiveType&&rede.effectiveType!=="4g"))return ()=>{};
  try{if(localStorage.getItem(CHAVE_GUARDADO)===versao)return ()=>{}}catch{return ()=>{}}
  const parar=new AbortController();
  const timer=window.setTimeout(()=>{
    fetch(url,{cache:"force-cache",signal:parar.signal,priority:"low"} as RequestInit)
      .then(async r=>{if(r.ok){await r.arrayBuffer();localStorage.setItem(CHAVE_GUARDADO,versao)}}).catch(()=>{});
  },20000);
  return ()=>{window.clearTimeout(timer);parar.abort()};
}
