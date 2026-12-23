import type {Prova,Questao} from "./tipos";
import {aplicarEdicao,carregarEdicoes,versaoDasEdicoes} from "./edicoes";
type Classificacao = Pick<Questao,"area"|"tema"|"subtema">;
type Banco = {provas:Prova[]; temas:Record<string,Classificacao>; itens:Questao[][]};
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
      const versionado=(hashTep&&endereco.endsWith("treino-tep-"+hashTep+".json"))||(versao&&endereco===url)||(versaoIndice&&endereco===urlIndice);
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
  return baixar(endereco).then(({provas,temas,itens})=>
    provas.flatMap((prova,n)=>itens[n].map(item=>{
      const id=prova.id+":"+item.numero;
      const categoria=temas[id] ?? {area:"Pediatria",tema:"Sem classificação",subtema:"Sem subtema"};
      return {...item,...categoria,id,prova};
    }))
  );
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

let indice:typeof comEdicoes;
/** Apenas para painéis. A abertura de uma questão continua usando o acervo completo. */
export function indicadores(){
  const versao=versaoDasEdicoes();
  if(indice?.versao!==versao){
    const questoes=comAjustes(lerBanco(urlIndice))
      .catch(e=>{indice=undefined;throw e});
    indice={versao,questoes};
  }
  return indice.questoes;
}

declare const __VERSAO_TEP__:string;
const hashTep=typeof __VERSAO_TEP__==="string"?__VERSAO_TEP__:"";
let reduzido:Promise<Questao[]>|undefined;

// Apenas sessões já definidas. Os filtros e as sessões mistas exigem o texto de todas as provas.
export function soTep(ids:string[]){
  return ids.length>0&&ids.every(id=>/^(?:tep-\d{4}|discursiva-\d{4}|ped-simulado-[a-z0-9-]+):\d+$/.test(id));
}

export function acervoTep(){
  if(!hashTep||carregando||(!reduzido&&navigator.onLine===false))return acervo();
  reduzido??=lerBanco(import.meta.env.BASE_URL+"treino-tep-"+hashTep+".json").catch(e=>{
    reduzido=undefined;
    throw e;
  });
  return comAjustes(reduzido).catch(()=>acervo());
}
