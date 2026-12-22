import {useState} from "react";
import {destinos,tons,prazos,vazio,preparar,valido,type Rascunho} from "./avisos";
import {FaixaAviso} from "./FaixaAviso";

export function Avisos(){
  const [aviso,editar]=useState(vazio);
  const [status,informar]=useState("");
  function ajustar(campos:Partial<Rascunho>){
    informar("");
    editar(a=>({...a,...campos}));
  }
  async function copiar(){
    const p=preparar(aviso);
    const link=p.link?" "+p.legenda+" "+new URL(p.link,location.href).href:"";
    try{
      await navigator.clipboard.writeText(p.mensagem+link);
      informar("Texto copiado. Nenhum aviso foi publicado.");
    }catch{informar("Não foi possível copiar automaticamente. Selecione o texto na prévia.")}
  }
  return <div className="pa-avisos">
    <p>Prévia privada. A publicação para os alunos ainda não está ativa. Copie o texto antes de sair desta página.</p>
    <article>
      <label>Mensagem<input type="text" maxLength={240} value={aviso.texto} onChange={e=>ajustar({texto:e.target.value})}/></label>
      <small>{aviso.texto.length} de 240 caracteres. Escreva pelo menos 3.</small>
      <div className="pa-opcoes">
        <label>Tom<select value={aviso.tom} onChange={e=>ajustar({tom:e.target.value as Rascunho["tom"]})}>
          {Object.entries(tons).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></label>
        <label>Duração<select value={aviso.duracao} onChange={e=>ajustar({duracao:e.target.value as Rascunho["duracao"]})}>
          {Object.entries(prazos).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></label>
        <label>Destino<select value={aviso.destino??""} onChange={e=>{
          const destino=(e.target.value||null) as Rascunho["destino"];
          ajustar({destino,rotulo:destino?destinos[destino]:null});
        }}>
          <option value="">Sem link</option>
          {Object.entries(destinos).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select></label>
        {aviso.destino&&<label>Texto do link<input type="text" required maxLength={40} value={aviso.rotulo??""} onChange={e=>ajustar({rotulo:e.target.value})}/></label>}
      </div>
    </article>
    <h3>Prévia no site</h3>
    <p>{aviso.duracao==="sem"?"Até retirar o aviso":"Por "+prazos[aviso.duracao]}{aviso.destino&&" · "+destinos[aviso.destino]}</p>
    <FaixaAviso aviso={aviso} previa/>
    <div className="pa-celular"><FaixaAviso aviso={aviso} previa/></div>
    <button className="botao" type="button" disabled={!valido(aviso)} onClick={copiar}>Copiar mensagem</button>
    <p role="status">{status}</p>
  </div>;
}
