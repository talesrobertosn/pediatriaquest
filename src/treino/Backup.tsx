import {useState} from "react";
import {acrescentar} from "./historico";
import type {Dados,Questao,Tentativa} from "./tipos";
import {pontuar} from "./sessao/motor";

export function importar(texto:string, mapa:Map<string,Questao>):Dados {
  const b=JSON.parse(texto);
  if(b?.aplicativo!=="Ped Questões" || b.versao!==1 || !Array.isArray(b.historico) ||
    !Array.isArray(b.favoritas) || !b.notas || typeof b.notas!=="object" || Array.isArray(b.notas)) throw Error();
  const valido=(id:unknown)=>typeof id==="string" && mapa.has(id);
  if(!b.favoritas.every(valido) || Object.entries(b.notas).some(([id,v])=>!valido(id)||typeof v!=="string")) throw Error();
  const historico=b.historico.map((t:Tentativa)=>{
    if(!valido(t.id)|| !Number.isSafeInteger(t.data) || t.data<1 || t.data>Date.now()+86400000 ||
       typeof t.resposta!=="string" || !t.resposta.trim() || !Number.isFinite(t.segundos) || t.segundos<0 ||
       !["treino","simulado"].includes(t.modo) || (t.confianca!==undefined && !["seguro","chute","duvida"].includes(t.confianca))) throw Error();
    const q=mapa.get(t.id)!;
    if(q.prova.tipo!=="discursiva" && !(q.letras??"ABCDE".slice(0,q.alternativas?.length)).split("").includes(t.resposta)) throw Error();
    return {id:t.id,modo:t.modo,resposta:t.resposta,certa:pontuar(q,t.resposta),segundos:t.segundos,data:t.data,confianca:t.confianca};
  });
  return {historico,notas:b.notas,favoritas:b.favoritas};
}

export function Backup({dados,mapa,salvar,aberto=false}:{dados:Dados;mapa:Map<string,Questao>;salvar:(acao:(d:Dados)=>Dados)=>void;aberto?:boolean}){
  const [previa,conferir]=useState<Dados>();
  const [erro,falha]=useState(false);
  function baixar(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({...dados,aplicativo:"Ped Questões",versao:1,exportadoEm:new Date().toISOString()})],{type:"application/json"}));
    const a=document.createElement("a");
    a.href=url;a.download="ped-questoes-"+new Date().toISOString().slice(0,10)+".json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function abrir(file?:File){
    conferir(undefined);falha(false);
    if(!file)return;
    try{if(file.size>8*1024*1024)throw Error();conferir(importar(await file.text(),mapa))}
    catch{falha(true)}
  }
  function unir(){
    if(!previa)return;
    salvar(d=>({...acrescentar({...d,historico:previa.historico},d.historico),favoritas:[...new Set([...d.favoritas,...previa.favoritas])],notas:{...previa.notas,...d.notas}}));
    conferir(undefined);
  }
  return <details className="bloco" open={aberto||undefined}>
    <summary>Levar meu histórico para outro navegador</summary>
    <p>O arquivo contém respostas confirmadas, favoritas e notas pessoais. Guarde-o em local privado. Sessões abertas e grifos ficam neste aparelho.</p>
    <button className="botao" onClick={baixar}>Baixar cópia</button>
    <p><label>Importar cópia do Ped Questões <input style={{maxWidth:"100%"}} type="file" accept=".json" onChange={e=>{abrir(e.target.files?.[0]);e.target.value=""}}/></label></p>
    {erro && <p role="alert">Não foi possível validar esta cópia. Confira a versão, as questões e o limite de 8 MB.</p>}
    {previa && <><p>{previa.historico.length} respostas e {previa.favoritas.length} favoritas no arquivo. Suas notas atuais têm prioridade.</p>
    <button className="botao" onClick={unir}>Unir ao meu histórico</button> <button className="botao" onClick={()=>conferir(undefined)}>Cancelar</button></>}
  </details>;
}
