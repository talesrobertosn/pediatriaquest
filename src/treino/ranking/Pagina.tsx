import {useEffect,useState} from "react";
import {RotateCw} from "lucide-react";
import {BotoesConta} from "../../componentes/ConviteConta";
import {useTurma} from "../../componentes/Turma";
import {contaDoEstudo} from "../historico";
import {usarSituacao} from "../situacaoConta";
import {buscarRanking,type Leitura,type Periodo} from "./api";
import {Lista,Podio,QuemSubiu} from "./Lista";
import {PerfilRanking} from "./Perfil";
import {questoes} from "./regras";
import "./ranking.css";

// Minha página abre o mesmo cartão por aqui.
export {PerfilRanking};
const PERIODOS:[Periodo,string][]=[["geral","Geral"],["semana","Últimos 7 dias"]];

export default function PaginaRanking(){
  const {escuro}=useTurma();
  const situacao=usarSituacao(),ativa=situacao==="ativa"&&!!contaDoEstudo(),visitante=situacao==="visitante";
  const [periodo,trocar]=useState<Periodo>("geral");
  const [vez,refazer]=useState(0),[pedido,encontrar]=useState(0);
  const [lido,definir]=useState<{periodo:Periodo;visitante:boolean;leitura:Leitura}|null>(null);
  useEffect(()=>{
    if(!ativa&&!visitante){definir(null);return}
    let vivo=true;
    buscarRanking(periodo,visitante).then(leitura=>{if(vivo) definir({periodo,visitante,leitura})});
    return ()=>{vivo=false};
  },[ativa,visitante,periodo,vez]);
  useEffect(()=>{
    const atualizar=()=>{if(!document.hidden)refazer(n=>n+1)};
    const intervalo=window.setInterval(atualizar,60000);
    window.addEventListener("ped:confirmacao",atualizar);
    window.addEventListener("ped:ranking",atualizar);
    window.addEventListener("online",atualizar);
    document.addEventListener("visibilitychange",atualizar);
    return ()=>{
      window.clearInterval(intervalo);
      window.removeEventListener("ped:confirmacao",atualizar);
      window.removeEventListener("ped:ranking",atualizar);
      window.removeEventListener("online",atualizar);
      document.removeEventListener("visibilitychange",atualizar);
    };
  },[]);
  // Enquanto o outro período carrega, a lista anterior não aparece com o nome trocado.
  const leitura=lido?.periodo===periodo&&lido.visitante===visitante?lido.leitura:null;
  const r=leitura?.estado==="pronto"?leitura.ranking:null,lista=r?.lista??[];
  const recarregar=()=>refazer(n=>n+1);
  // Sem a lista aberta no servidor, o visitante fica só com o convite.
  const semLista=visitante&&!!leitura&&!r;

  return <div className="rk">
    <header className="rk-topo">
      <h1>Ranking</h1>
      <p>Quem mais respondeu questões na turma. Conta o volume, não o acerto: cada questão diferente vale um ponto.</p>
      {!semLista&&leitura?.estado!=="fechado"&&<div className="rk-periodo" role="group" aria-label="Período do ranking">
        {PERIODOS.map(([id,nome])=><button key={id} type="button" aria-pressed={periodo===id} onClick={()=>trocar(id)}>{nome}</button>)}
        <button type="button" className="rk-atualizar" onClick={recarregar} aria-label="Atualizar o ranking" title="Atualizar"><RotateCw size={17} aria-hidden="true"/></button>
        {r?.atualizado&&<small>Atualizado às {new Date(r.atualizado).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</small>}
      </div>}
    </header>

    <div className="rk-corpo">
      <Podio lista={lista} periodo={periodo} escuro={escuro}>
        {!leitura?<div className="rk-espera" role="status"><span className="so-leitor">Carregando o ranking…</span><i/><i/><i/></div>:
        r?<div className="rk-aviso"><h2>{periodo==="semana"?"Pouca gente nos últimos 7 dias":"A turma está se formando"}</h2>
          <p><strong>{r.participantes} de {r.gente} participantes</strong> para abrir a lista.</p>
          <p>Para aparecer, participe com seu primeiro nome ou apelido e responda a pelo menos {r.minimo} questões diferentes.{periodo==="semana"?" Uma delas precisa ser dos últimos 7 dias.":""}</p></div>:
        visitante?null:leitura.estado==="fechado"?<div className="rk-aviso"><h2>O ranking ainda não abriu</h2>
          <p>Estamos terminando de ligar a contagem da turma. As questões que você responde com a conta aberta já ficam guardadas e vão contar.</p>
          <a className="botao principal" href="#/treinar">Responder questões</a></div>:
        <div className="rk-aviso" role="alert"><h2>Não conseguimos carregar o ranking</h2><p>Confira a conexão e tente de novo.</p>
          <button type="button" className="botao" onClick={recarregar}>Tentar de novo</button></div>}
      </Podio>
      {visitante?<aside className="rk-voce" aria-labelledby="rk-convite"><h2 id="rk-convite">{semLista?"Entre para ver o ranking":"Entre para participar"}</h2>
          <p>{semLista?"Com a conta, você acompanha a turma e escolhe se quer aparecer, com um apelido.":"Sem conta, você vê só as iniciais. Com ela, você vê os apelidos, a sua posição e quanto falta para subir. Aparecer na lista é opcional."} Criar não pede cartão.</p><BotoesConta/></aside>:
        ativa&&r?<PerfilRanking r={r} periodo={periodo} aoMudar={recarregar} aoEncontrar={()=>encontrar(n=>n+1)}/>:
        !leitura&&<div className="rk-voce rk-espera" aria-hidden="true"><i/><i/><i/></div>}
    </div>

    {r&&lista.length>0&&<><QuemSubiu lista={lista}/><Lista key={periodo} r={r} periodo={periodo} pedido={pedido}/></>}

    <section className="rk-regras" aria-labelledby="rk-regras-t">
      <h2 id="rk-regras-t">Como funciona</h2>
      <dl>
        <div><dt>O que conta</dt><dd>Questões diferentes, com resposta corrigida e a conta aberta. Refazer a mesma não soma. No empate, fica à frente quem entrou antes.</dd></div>
        <div><dt>Quando muda</dt><dd>A lista é refeita a cada 10 minutos. O período de 7 dias dá chance a quem começou agora.</dd></div>
        <div><dt>Quem aparece</dt><dd>Quem participa pelo cadastro ou por Minha página{r?", a partir de "+questoes(r.minimo)+" respondidas":""}. A turma vê o apelido e o total{r?.movimento?", e os emblemas e os dias seguidos de quem quiser mostrar":""}. E-mail e acertos não aparecem. <a href="#/minha-pagina/ranking">Alterar nome ou sair do ranking</a>.</dd></div>
      </dl>
    </section>
  </div>;
}
