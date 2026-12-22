import type {Prova,Questao} from "./tipos";
import {aplicarEdicao,carregarEdicoes,versaoDasEdicoes} from "./edicoes";
type Classificacao = Pick<Questao,"area"|"tema"|"subtema">;
type Banco = {provas:Prova[]; temas:Record<string,Classificacao>; itens:Questao[][]};
declare const __VERSAO_ACERVO__:string;
const versao=typeof __VERSAO_ACERVO__==="string"?__VERSAO_ACERVO__:"";
const url=import.meta.env.BASE_URL+"treino.json"+(versao?"?v="+versao:"");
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

async function baixar():Promise<Banco>{
  for(let tentativa=0;;tentativa++){
    let resposta:Response;
    try{
      // Apenas o JSON público tem versão por conteúdo. No servidor local, sempre revalidar.
      resposta=await fetch(url,{cache:tentativa?"reload":versao?"force-cache":"no-cache"});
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

/** As questões como estão nos arquivos, sem as edições do administrador. O editor compara com elas. */
export function acervoOriginal(){
  return carregando ??= baixar().then(({provas,temas,itens})=>
    provas.flatMap((prova,n)=>itens[n].map(item=>{
      const id=prova.id+":"+item.numero;
      const categoria=temas[id] ?? {area:"Pediatria",tema:"Sem classificação",subtema:"Sem subtema"};
      return {...item,...categoria,id,prova};
    }))
  ).catch(e=>{carregando=undefined;throw e});
}

/** O acervo que o site usa: os arquivos com as edições por cima. Refeito quando uma edição é salva. */
export function acervo(){
  const versao=versaoDasEdicoes();
  if(comEdicoes?.versao!==versao){
    const questoes=Promise.all([acervoOriginal(),carregarEdicoes()])
      .then(([todas,edicoes])=>edicoes.size?todas.map(q=>aplicarEdicao(q,edicoes.get(q.id))):todas)
      .catch(e=>{comEdicoes=undefined;throw e});
    comEdicoes={versao,questoes};
  }
  return comEdicoes.questoes;
}
