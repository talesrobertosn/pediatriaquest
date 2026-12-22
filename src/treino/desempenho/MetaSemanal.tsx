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
  return <section className="ds-cartao dp-semana" aria-labelledby="meta-semanal">
    <div>
      <h2 id="meta-semanal">Meta semanal · {curto(segunda)} a {curto(domingo)}</h2>
      <p role="status">{feitas} {meta!==null&&"de "+meta+" "}{(meta??feitas)===1?"resposta":"respostas"}
        {meta!==null&&feitas>=meta&&" · Meta alcançada"}</p>
      {meta!==null&&<Medidor valor={100*feitas/meta}/>}
      <small>A meta fica neste navegador e recomeça toda segunda-feira.</small>
    </div>
    {editando?<form onSubmit={e=>{
      e.preventDefault();
      const valor=validarMeta(Number(new FormData(e.currentTarget).get("meta")));
      if(valor===null) return avisar("Escolha um número inteiro positivo.");
      salvar(valor);
    }}>
      <label>Respostas por semana <input name="meta" type="number" inputMode="numeric" min="1" required defaultValue={meta??""}/></label>
      <button className="dp-botao dp-botao--principal">Salvar</button>
      <button type="button" className="dp-botao" onClick={()=>{editar(false);avisar("")}}>Cancelar</button>
      {meta!==null&&<button type="button" className="dp-botao" onClick={()=>salvar(null)}>Remover meta</button>}
      {erro&&<p role="alert">{erro}</p>}
    </form>:<button className="dp-botao" onClick={()=>editar(true)}>{meta?"Alterar meta":"Definir meta"}</button>}
  </section>;
}
