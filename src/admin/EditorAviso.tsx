import {useEffect,useState} from "react";
import {destinos,tons,prazos,vazio,preparar,valido,type Rascunho} from "./avisos";
import {iniciar} from "../treino/PainelConta";
import type {configurarConta} from "../treino/configConta";
import {historico,situacao,type Registro} from "./avisos";
declare const __CONTA_PED__:ReturnType<typeof configurarConta>;
const habilitado=import.meta.env.VITE_AVISOS_PED==="1";
const quando=(data:string)=>new Date(data).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
import {FaixaAviso} from "./FaixaAviso";

export function Avisos(){
  const [aviso,editar]=useState(vazio);
  const [status,informar]=useState("");
  const [lista,mostrar]=useState<Registro[]>();
  const [ocupado,aguardar]=useState(false);
  const atual=lista?.find(a=>situacao(a)==="No ar");
  async function executar(acao:"listar"|"publicar"|"retirar",sinal?:AbortSignal){
    const conf=__CONTA_PED__;
    if(!habilitado||!conf||ocupado)return;
    if(acao==="publicar"&&(!lista||!valido(aviso)||!window.confirm(
      "Publicar para todos, inclusive visitantes? "+(atual?"O aviso atual será substituído. ":"")+aviso.texto)))return;
    if(acao==="retirar"&&(!atual||!window.confirm("Retirar este aviso do site? "+atual.texto)))return;
    aguardar(true);informar("");
    try{
      const cliente=iniciar(conf.url,conf.chave);
      const chamada=cliente.rpc("ped_avisos_admin",{
        acao,esperado:atual?.id??null,...(acao==="publicar"?preparar(aviso):{})
      });
      const {data,error}=await (sinal?chamada.abortSignal(sinal):chamada);
      if(sinal?.aborted)return;
      if(error||!historico(data))throw Error();
      mostrar(data);
      if(acao==="publicar")informar("Aviso publicado.");
      if(acao==="retirar")informar("Aviso retirado.");
    }catch{
      if(!sinal?.aborted){
        mostrar(undefined);
        informar("Não foi possível confirmar o estado dos avisos. Atualize a lista antes de continuar.");
      }
    }finally{if(!sinal?.aborted)aguardar(false)}
  }
  useEffect(()=>{
    if(!habilitado)return;
    const controle=new AbortController();
    void executar("listar",controle.signal);
    return ()=>controle.abort();
  },[]);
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
    {habilitado?<section>
      <h3>No ar agora</h3>
      {atual?<><FaixaAviso aviso={atual}/>
        <p>Desde {quando(atual.criado)} · {atual.fim?"até "+quando(atual.fim):"até retirar"}</p>
        <button type="button" className="botao" disabled={ocupado} onClick={()=>executar("retirar")}>Tirar do ar</button>{" "}
      </>:lista&&<p>Nenhum aviso ativo.</p>}
      <button type="button" className="botao" disabled={ocupado} onClick={()=>executar("listar")}>Atualizar lista</button>
      <h3>Novo aviso</h3>
    </section>:<p>Prévia privada. A publicação para os alunos ainda não está ativa. Copie o texto antes de sair desta página.</p>}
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
    {habilitado&&<> <button type="button" className="botao" disabled={!lista||ocupado||!valido(aviso)} onClick={()=>executar("publicar")}>Publicar aviso</button></>}
    <p role="status">{ocupado?"Aguarde…":status}</p>
    {lista&&lista.length>0&&<details>
      <summary>Histórico dos últimos avisos ({lista.length})</summary>
      {lista.map(a=><article key={a.id}>
        <strong>{situacao(a)} · {quando(a.criado)}</strong>
        <FaixaAviso aviso={a} previa/>
        {situacao(a)==="Retirado"&&a.retirado?<p>Retirado em {quando(a.retirado)}</p>:a.fim&&<p>Fim em {quando(a.fim)}</p>}
      </article>)}
    </details>}
  </div>;
}
