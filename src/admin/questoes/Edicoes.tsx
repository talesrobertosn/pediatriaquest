import {useEffect,useState} from "react";
import type {Prova} from "../../treino/tipos";
import {linkDoEditor} from "./AtalhosAdmin";
import {exportarEdicoes,listarEdicoes,type Listada} from "./servico";

const mensagem=(e:unknown)=>e instanceof Error?e.message:"Não deu para concluir. Tente de novo.";

/** No topo de "Questões": abrir uma questão pelo número, ver as já editadas e levar as edições ao arquivo. */
export function Edicoes({provas}:{provas:Prova[]}){
  const ordenadas=[...provas].sort((a,b)=>b.ano-a.ano||a.nome.localeCompare(b.nome,"pt-BR"));
  const [prova,escolher]=useState(ordenadas.find(p=>p.tipo==="objetiva")?.id??ordenadas[0]?.id??"");
  const [numero,digitar]=useState("");
  const [lista,mostrar]=useState<Listada[]>();
  const [aviso,avisar]=useState("");
  const [ocupado,aguardar]=useState(false);
  useEffect(()=>{
    let vivo=true;
    listarEdicoes().then(l=>{if(vivo) mostrar(l)}).catch(e=>{if(vivo) avisar(mensagem(e))});
    return ()=>{vivo=false};
  },[]);
  async function exportar(){
    aguardar(true);avisar("");
    try{
      const saida=await exportarEdicoes();
      const url=URL.createObjectURL(new Blob([JSON.stringify(saida,null,1)+"\n"],{type:"application/json"}));
      const a=document.createElement("a");
      a.href=url;a.download="edicoes-ped-"+saida.exportadoEm.slice(0,10)+".json";a.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
      avisar("Arquivo baixado."+(saida.imagens.length?" Ele lista "+saida.imagens.length+(saida.imagens.length===1?" imagem":" imagens")+" para guardar em public/figuras.":""));
    }catch(e){avisar(mensagem(e))}
    finally{aguardar(false)}
  }
  return <article>
    <h3>Editar questão</h3>
    <form className="pa-filtros" onSubmit={e=>{e.preventDefault();if(prova&&+numero>0) location.hash=linkDoEditor(prova+":"+Number(numero))}}>
      <label>Prova<select value={prova} onChange={e=>escolher(e.target.value)}>{ordenadas.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label>Número<input type="text" inputMode="numeric" value={numero} onChange={e=>digitar(e.target.value.replace(/\D/g,"").slice(0,4))}/></label>
      <button className="botao" disabled={!+numero}>Abrir</button>
    </form>
    <p role="status">{aviso}</p>
    {lista&&<details><summary>{lista.length===0?"Nenhuma questão editada":lista.length===1?"1 questão editada":lista.length+" questões editadas"}</summary>
      <ul className="pa-lista">{lista.map(e=><li key={e.questao}><div>
        <a href={linkDoEditor(e.questao)}>{e.questao}</a>
        <small>{new Date(e.quando).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})} · {e.quem??"conta removida"}</small>
      </div></li>)}</ul>
    </details>}
    {!!lista?.length&&<><button className="botao" disabled={ocupado} onClick={()=>void exportar()}>{ocupado?"Preparando…":"Exportar edições"}</button>
      <p>Baixa um JSON no formato dos arquivos de origem, para levar as correções ao repositório.</p></>}
  </article>;
}
