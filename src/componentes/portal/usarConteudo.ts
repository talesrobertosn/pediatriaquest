import {useEffect,useState} from "react";
import {acervo} from "../../treino/acervo";
import {usarAcesso} from "../../treino/niveis";
import {cartaoNaBusca,questaoNaBusca,type Entrada} from "./conteudo";

async function buscarCartoes(){
  const {carregarIndice,carregarBaralho}=await import("../../flashcards/baralhos");
  const lista=await carregarIndice();
  const lotes=await Promise.allSettled(lista.map(async b=>{
    const baralho=await carregarBaralho(b.caminho);
    return baralho.cartoes.map(c=>cartaoNaBusca(c,b.subtema));
  }));
  return {itens:lotes.flatMap(l=>l.status==="fulfilled"?l.value:[]),falha:lotes.some(l=>l.status==="rejected")};
}

/** Só baixa os textos depois de uma pausa na digitação. Cada fonte pode falhar separadamente. */
export function usarConteudo(busca:string){
  const livre=usarAcesso("flashcards")==="livre";
  const [questoes,guardarQuestoes]=useState<Entrada[]>();
  const [cartoes,guardarCartoes]=useState<Entrada[]>();
  const [falhas,avisar]=useState<string[]>([]);
  useEffect(()=>{
    if(busca.trim().length<2) return;
    let vivo=true;
    const erro=(fonte:string)=>{if(vivo) avisar(lista=>[...lista,fonte])};
    const timer=setTimeout(()=>{
      avisar([]);
      if(!questoes) acervo().then(lista=>{
        if(vivo) guardarQuestoes(lista.filter(q=>q.enunciado).map(questaoNaBusca));
      }).catch(()=>erro("enunciados"));
      if(livre&&(!cartoes||falhas.includes("cartões"))) buscarCartoes().then(({itens,falha})=>{
        if(vivo) guardarCartoes(itens);
        if(falha) erro("cartões");
      }).catch(()=>erro("cartões"));
    },250);
    return ()=>{vivo=false;clearTimeout(timer)};
    // Uma nova busca repete só as fontes incompletas. Receber um lote não interrompe o outro.
  },[busca,livre]);
  return {questoes,cartoes:livre?cartoes:undefined,falhas:busca.trim().length<2?[]:falhas};
}
