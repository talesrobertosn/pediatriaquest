import {useEffect,useState} from "react";
import type {Prova} from "../treino/tipos";
import {Edicoes} from "./questoes/Edicoes";
import {contar,numero,selecionar,tipos} from "./indicadores";

export function Acervo(){
  const [provas,definir]=useState<Prova[]>();
  const [falha,avisar]=useState(false);
  const [vez,repetir]=useState(0);
  const [busca,buscar]=useState("");
  const [tipo,filtrar]=useState("");
  const [pendentes,limitar]=useState(false);
  useEffect(()=>{
    const pedido=new AbortController();
    fetch(import.meta.env.BASE_URL+"provas/catalogo.json",{signal:pedido.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then((lista:Prova[])=>{
        if(!Array.isArray(lista)||!lista.every(p=>p&&Object.hasOwn(tipos,p.tipo)&&typeof p.nome==="string"
          &&Number.isSafeInteger(p.total)&&Number.isSafeInteger(p.corrigidas)&&p.corrigidas>=0&&p.total>=p.corrigidas))throw Error();
        if(!pedido.signal.aborted)definir(lista);
      })
      .catch(()=>{if(!pedido.signal.aborted)avisar(true)});
    return ()=>pedido.abort();
  },[vez]);
  if(falha)return <p role="alert">Catálogo indisponível. <button className="botao" onClick={()=>{avisar(false);repetir(v=>v+1)}}>Tentar de novo</button></p>;
  if(!provas)return <p role="status">Abrindo catálogo…</p>;
  const lista=selecionar(provas,busca,tipo,pendentes);
  const soma=contar(lista);
  return <>
    <Edicoes provas={provas}/>
    <div className="pa-filtros">
      <label>Prova ou ano<input type="search" placeholder="Ex. TEP 2024" value={busca} onChange={e=>buscar(e.target.value)}/></label>
      <label>Tipo<select value={tipo} onChange={e=>{filtrar(e.target.value);if(e.target.value==="discursiva"||e.target.value==="simulado")limitar(false)}}>
        <option value="">Todos</option>
        {Object.entries(tipos).map(([k,t])=><option key={k} value={k}>{t}</option>)}
      </select></label>
      <label><input type="checkbox" disabled={tipo==="discursiva"||tipo==="simulado"} checked={pendentes} onChange={e=>limitar(e.target.checked)}/> Só com objetivas sem correção</label>
      <button className="botao" onClick={()=>{buscar("");filtrar("");limitar(false)}}>Limpar</button>
    </div>
    <p role="status">{lista.length} {lista.length===1?"caderno":"cadernos"} · {numero(soma.total)} questões · {numero(soma.automaticas)} com correção automática · {numero(soma.pendentes)} {soma.pendentes===1?"objetiva":"objetivas"} sem correção · {numero(soma.manuais)} {soma.manuais===1?"discursiva":"discursivas"}</p>
    {lista.length===0?<p>Nenhum caderno encontrado. Tente outro ano ou limpe os filtros.</p>:
    <ul className="pa-lista">{lista.map(p=><li key={p.id}>
      <div><b>{p.nome}</b><small>{tipos[p.tipo]} · {p.total} {p.total===1?"questão":"questões"}</small></div>
      <span className={p.tipo!=="discursiva"&&p.total!==p.corrigidas?"pa-alerta":""}>
        {p.tipo==="discursiva"?"Discursiva":p.total===p.corrigidas?"Correção completa":(p.total-p.corrigidas)+" sem correção"}
      </span>
      {/^https:\/\//i.test(p.fonte)&&<a href={p.fonte} target="_blank" rel="noopener noreferrer" aria-label={"Fonte de "+p.nome+" em nova aba"}>Fonte</a>}
    </li>)}</ul>}
  </>;
}
