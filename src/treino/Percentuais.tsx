import {useEffect,useState} from "react";
import {aposResposta,chaveReal,comparar,percentual,type BancoReal,type Comparavel} from "./provaReal";
import {letraExibida} from "./sessao/ordemAlternativas";
import type {Questao} from "./tipos";
import "./percentuais.css";

let cache:BancoReal|undefined;
let pedido:Promise<BancoReal|null>|undefined;
export function carregarBanco(){
  if(cache) return Promise.resolve(cache);
  return pedido??=fetch(import.meta.env.BASE_URL+"provas/acertos.json")
    .then(async r=>{
      if(!r.ok) return null;
      const dados=await r.json();
      if(!dados||typeof dados!=="object"||Array.isArray(dados)) return null;
      cache=dados;
      return dados as BancoReal;
    }).catch(()=>null).finally(()=>{pedido=undefined});
}

export function usarBancoReal(ativo:boolean){
  const [banco,definir]=useState<BancoReal|null|undefined>(cache);
  useEffect(()=>{
    if(!ativo) return;
    let vigente=true;
    definir(cache);
    void carregarBanco().then(b=>{if(vigente) definir(b)});
    return ()=>{vigente=false};
  },[ativo]);
  return banco;
}

export function usarProvaReal(q:Questao,corrigir:boolean,marcada?:string){
  const banco=usarBancoReal(corrigir&&!!marcada&&!!chaveReal(q));
  return aposResposta(q,banco,corrigir,marcada);
}
type Real=NonNullable<ReturnType<typeof usarProvaReal>>;

export function ResumoReal({real,ano,ordem}:{real:Real;ano:number;ordem:string|null}){
  return <div className="pr-resumo">
    <strong>Na prova de {ano}, {percentual(real.acerto)} acertaram.</strong>
    {real.maioria&&<> A maioria marcou {letraExibida(ordem,real.maioria)}.</>}
    <small>Percentuais publicados pela SBP na prova comentada.</small>
  </div>;
}

export function Barras({real,letra,certa,turma}:{real:Real;letra:string;certa:boolean;turma?:number}){
  const p=real.letras[letra];
  const linha=(nome:string,valor:number,cor:string)=><span className="pr-linha" data-cor={cor}>
    {nome}<span aria-hidden="true"><i style={{width:valor+"%"}}/></span>{percentual(valor)}
  </span>;
  return <div className="pr-barras">
    {linha("Na prova real",p,certa?"agua":real.destaques.includes(letra)?"pessego":"neutra")}
    {turma!==undefined&&linha("No Ped Questões",turma,"neutra")}
  </div>;
}

export function Comparacao({linhas}:{linhas:Comparavel[]}){
  const banco=usarBancoReal(linhas.filter(l=>chaveReal(l.q)).length>=10);
  const c=banco&&comparar(linhas,banco);
  return c?<p>Você acertou {percentual(c.pessoal)}. Na prova real, a média destas questões foi {percentual(c.media)}.</p>:null;
}
