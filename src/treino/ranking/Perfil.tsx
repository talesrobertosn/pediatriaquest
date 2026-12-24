import {usarNome} from "../nome";
import {useMemo,useState,type FormEvent} from "react";
import {LocateFixed} from "lucide-react";
import {VITRINE_MAXIMO,chaveConquistas,chaveVitrine,lerGuardado} from "../conquistas/album";
import {Medalha} from "../conquistas/Medalha";
import {calcular} from "../conquistas/motor";
import {ler} from "../historico";
import {conferirApelido,enfeitar,participar,type Periodo,type Ranking} from "./api";
import {Fogueira,Seta} from "./Lista";
import {mil,proximaMeta,questoes} from "./regras";
import "./ranking.css";

/** A situação da pessoa em uma frase, quando ela participa e ainda não tem posição. */
function espera(r:Ranking,periodo:Periodo){
  if(r.voce.geral<r.minimo){const n=r.minimo-r.voce.geral;return (n===1?"Falta ":"Faltam ")+questoes(n)+" para entrar na lista."}
  if(r.participantes<r.gente) return "Você já está participando.";
  return periodo==="semana"&&!r.voce.semana?"Responda uma questão para entrar na lista da semana.":"Sua posição aparece na próxima atualização.";
}

/** O cartão "você": posição, próxima meta, apelido, emblemas e saída. Também aparece em Minha página. */
export function PerfilRanking({r,periodo,aoMudar,aoEncontrar}:{r:Ranking;periodo:Periodo;aoMudar:()=>void;aoEncontrar?:()=>void}){
  const {voce}=r,total=voce[periodo],meta=proximaMeta(r,periodo),linha=r.lista.find(l=>l.voce)??voce.linha;
  const [parte,abrir]=useState<""|"apelido"|"selos">("");
  const sugestao=usarNome();
  const [nome,escrever]=useState(voce.apelido??sugestao);
  const [erro,falhar]=useState("");
  const [salvando,salvar]=useState(false);
  async function enviar(apelido:string|null){
    salvar(true);
    const problema=await participar(apelido);
    salvar(false);falhar(problema);
    if(!problema){abrir("");if(apelido===null) escrever("");aoMudar()}
  }
  function aoEnviar(e:FormEvent){
    e.preventDefault();
    const c=conferirApelido(nome);
    if("erro" in c) return falhar(c.erro);
    void enviar(c.apelido);
  }
  const formulario=<form className="rk-forma" onSubmit={aoEnviar} noValidate>
    <label htmlFor="rk-apelido">Seu apelido no ranking</label>
    <input id="rk-apelido" value={nome} maxLength={40} autoComplete="off" aria-invalid={!!erro} aria-describedby="rk-apelido-nota" onChange={e=>{escrever(e.target.value);falhar("")}}/>
    <p id="rk-apelido-nota" className={erro?"rk-erro":undefined} role={erro?"alert":undefined}>{erro||"Fica visível para a turma, com o seu total. Não precisa ser o seu nome."+(r.movimento?" Quem não tem conta vê só as iniciais.":"")}</p>
    <div className="rk-acoes"><button type="submit" className="botao principal" disabled={salvando}>{salvando?"Salvando…":voce.apelido?"Salvar":"Participar"}</button>
      {parte==="apelido"&&<button type="button" className="rk-leve" onClick={()=>{abrir("");escrever(voce.apelido??"");falhar("")}}>Cancelar</button>}</div>
  </form>;
  return <aside className="rk-voce" aria-labelledby="rk-voce-t">
    <h2 id="rk-voce-t">{voce.apelido??"Você"}</h2>
    {voce.posicao&&<p className="rk-voce__lugar"><b>{voce.posicao}º</b><span>lugar{periodo==="semana"?" na semana":""}</span>{linha&&<Seta l={linha}/>}</p>}
    <p className="rk-voce__total"><b>{mil(total)}</b> {total===1?"questão diferente":"questões diferentes"}{periodo==="semana"?" em 7 dias":""}</p>
    {!voce.apelido?<><p>Você ainda não aparece no ranking. Confirme seu nome ou escolha um apelido para participar. Participar é opcional.{voce.geral<r.minimo&&" A lista começa em "+questoes(r.minimo)+"."}</p>{formulario}</>:<>
      {!voce.posicao?<p>{espera(r,periodo)}</p>:meta?.tipo==="lider"?
        <p>{meta.vantagem===null?"O primeiro lugar é seu.":meta.vantagem?<>Você lidera com <strong>{questoes(meta.vantagem)}</strong> de vantagem.</>:"Você lidera pelo desempate."}</p>:
        meta&&<div className="rk-meta"><p>{meta.faltam===1?"Falta ":"Faltam "}<strong>{questoes(meta.faltam)}</strong>{meta.tipo==="passar"?" para o "+meta.posicao+"º lugar.":" para entrar entre os "+meta.posicao+" primeiros."}</p>
          <span className="rk-meta__trilho" aria-hidden="true"><i style={{width:meta.parte*100+"%"}}/></span></div>}
      {parte==="apelido"?formulario:<div className="rk-acoes"><a className="botao principal" href="#/treinar">Treinar</a>
        {aoEncontrar&&linha&&<button type="button" className="rk-botao" onClick={aoEncontrar}><LocateFixed size={16} aria-hidden="true"/>Ver na lista</button>}</div>}
      {r.movimento&&parte!=="apelido"&&(parte==="selos"?<Selos r={r} fechar={()=>abrir("")} aoMudar={aoMudar}/>:
        <button type="button" className="rk-vitrine" onClick={()=>abrir("selos")}>
          <span className="rk-vitrine__fila">{Array.from({length:VITRINE_MAXIMO},(_,i)=>{const id=voce.emblemas?.[i];
            return <span key={i} data-cheio={!!id||undefined}>{id?<Medalha id={id} tamanho={38}/>:<i aria-hidden="true">+</i>}</span>})}
            {voce.mostraDias&&!!voce.dias&&<Fogueira dias={voce.dias}/>}</span>
          {voce.emblemas?.length?"Trocar os emblemas do apelido":"Escolher emblemas para o apelido"}</button>)}
      {!parte&&<div className="rk-acoes rk-acoes--fim">
        <button type="button" className="rk-leve" onClick={()=>abrir("apelido")}>Trocar apelido</button>
        <button type="button" className="rk-leve" disabled={salvando} onClick={()=>{if(window.confirm("Sair do ranking? Seu apelido deixa de aparecer e você pode voltar quando quiser.")) void enviar(null)}}>Sair do ranking</button></div>}
      {!parte&&erro&&<p className="rk-erro" role="alert">{erro}</p>}
    </>}
  </aside>;
}

/** Até três emblemas conquistados e a sequência de dias. Nada disso aparece sem a pessoa escolher aqui. */
function Selos({r,fechar,aoMudar}:{r:Ranking;fechar:()=>void;aoMudar:()=>void}){
  const {voce}=r;
  const ganhos=useMemo(()=>{
    const meus=lerGuardado(ler(chaveConquistas,null))?.ganhas??{};
    return calcular({historico:[],favoritas:[],notas:{}},[],[],Date.now()).emblemas.filter(e=>String(e.id) in meus||voce.emblemas?.includes(e.id));
  },[voce.emblemas]);
  const [escolhidos,escolher]=useState(()=>{
    if(voce.emblemas?.length) return voce.emblemas;
    const vitrine=ler<number[]>(chaveVitrine,[]);
    return Array.isArray(vitrine)?vitrine.filter(id=>ganhos.some(e=>e.id===id)).slice(0,VITRINE_MAXIMO):[];
  });
  const [mostra,mostrar]=useState(!!voce.mostraDias);
  const [salvando,salvar]=useState(false),[erro,falhar]=useState("");
  async function enviar(e:FormEvent){
    e.preventDefault();salvar(true);
    const problema=await enfeitar(escolhidos,mostra);
    salvar(false);falhar(problema);
    if(!problema){fechar();aoMudar()}
  }
  return <form className="rk-forma" onSubmit={enviar}>
    <fieldset><legend>Emblemas ao lado do apelido</legend>
      {ganhos.length?<><p>Escolha até {VITRINE_MAXIMO}. {escolhidos.length} de {VITRINE_MAXIMO}.</p>
        <ul className="rk-escolha">{ganhos.map(e=>{const marcado=escolhidos.includes(e.id);
          return <li key={e.id}><button type="button" aria-pressed={marcado} aria-label={e.nome} title={e.nome} disabled={!marcado&&escolhidos.length>=VITRINE_MAXIMO}
            onClick={()=>escolher(marcado?escolhidos.filter(id=>id!==e.id):[...escolhidos,e.id])}><Medalha id={e.id} tamanho={44}/></button></li>})}</ul></>:
        <p>Seus emblemas aparecem aqui depois da primeira conquista. <a href="#/conquistas">Ver as conquistas</a></p>}</fieldset>
    <label className="rk-marcar"><input type="checkbox" checked={mostra} onChange={e=>mostrar(e.target.checked)}/>
      <span>Mostrar meus dias seguidos de estudo{voce.dias?" (hoje, "+voce.dias+")":""}</span></label>
    {erro&&<p className="rk-erro" role="alert">{erro}</p>}
    <div className="rk-acoes"><button type="submit" className="botao principal" disabled={salvando}>{salvando?"Salvando…":"Salvar"}</button>
      <button type="button" className="rk-leve" onClick={fechar}>Cancelar</button></div>
  </form>;
}
