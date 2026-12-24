import {useMemo,useState} from "react";
import {gravar,ler} from "../historico";
import type {Tentativa} from "../tipos";
import {curto} from "./metricas";
import {Medidor} from "./graficos";
import {progressoSemanal,validarMeta} from "./semana";

export function MetaSemanal({chave,tentativas,hoje}:{chave:string;tentativas:Tentativa[];hoje:string}){
  const {segunda,domingo,feitas}=useMemo(()=>progressoSemanal(tentativas,hoje),[tentativas,hoje]);
  const [meta,definir]=useState(()=>validarMeta(ler(chave,null)));
  const [editando,editar]=useState(false);
  const [erro,avisar]=useState("");
  function salvar(valor:number|null){
    if(!gravar(chave,valor)) return avisar("Não foi possível guardar a meta neste navegador.");
    definir(valor);
    avisar("");
    editar(false);
  }
  return <section className="rc__bloco dp-semana" aria-labelledby="meta-semanal">
      <h3 id="meta-semanal" className="rc__rotulo">Semana · {curto(segunda)} a {curto(domingo)}</h3>
      <p role="status" className="rc__valor">{feitas} <small>{meta!==null&&"de "+meta+" "}{(meta??feitas)===1?"resposta":"respostas"}
        {meta!==null&&feitas>=meta&&" · alcançada"}</small></p>
      {meta!==null&&<Medidor valor={100*feitas/meta}/>}
    {editando?<form onSubmit={e=>{
      e.preventDefault();
      const valor=validarMeta(Number(new FormData(e.currentTarget).get("meta")));
      if(valor===null) return avisar("Escolha um número inteiro positivo.");
      salvar(valor);
    }}>
      <label>Respostas por semana <input name="meta" type="number" inputMode="numeric" min="1" required defaultValue={meta??""}/></label>
      <button className="dp-botao dp-botao--pequeno dp-botao--principal">Salvar</button>
      <button type="button" className="dp-botao dp-botao--pequeno" onClick={()=>{editar(false);avisar("")}}>Cancelar</button>
      {meta!==null&&<button type="button" className="dp-botao dp-botao--pequeno" onClick={()=>salvar(null)}>Remover meta</button>}
      {erro&&<p role="alert">{erro}</p>}
    </form>:<button type="button" className="dp-link" onClick={()=>editar(true)} title="A meta fica neste navegador e recomeça toda segunda-feira.">{meta?"Alterar meta":"Definir meta da semana"}</button>}
  </section>;
}
