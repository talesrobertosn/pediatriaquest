import {useEffect,useMemo,useState} from "react";
import type {DesempenhoProps} from "./tipos";
import {registros} from "./historico";
import {analisar,type Estado} from "./desempenho/metricas";
import {Incidencia} from "./desempenho/Incidencia";
import {TemasVisitante} from "./temas/TemasVisitante";
import {usarAcesso} from "./niveis";
import {PaginaDesempenho} from "./desempenho/Pagina";
import {SecoesDoEstudo} from "./cadernos/Comuns";
import {CadernoErros} from "./cadernos/CadernoErros";
import {Favoritas} from "./cadernos/Favoritas";
import {Revisao} from "./revisao/Revisao";
import "./desempenho.css";

// A aba Desempenho é a página nova (desempenho/Pagina.tsx), sem a barra de abas: uma coluna só, como no Orto.
export function Desempenho(props:DesempenhoProps) {
  return props.aba==="desempenho" ? <PaginaDesempenho {...props}/> : <Secoes key={props.aba} {...props}/>;
}

/** Revisão, Caderno de erros, Favoritas e Temas que mais caem: cada uma na sua página, com a mesma barra em cima. */
function Secoes(props:DesempenhoProps) {
  const {questoes,dados,aba,iniciar}=props;
  const soComeco=usarAcesso("temas")!=="livre";
  const [agora,atualizar]=useState(Date.now);
  useEffect(()=>{
    const timer=window.setInterval(()=>atualizar(Date.now()),60000);
    return ()=>window.clearInterval(timer);
  },[]);
  const registro=useMemo(()=>registros(dados),[dados]);
  const {itens}=useMemo(()=>analisar(questoes,dados.historico,registro,agora),[questoes,dados.historico,registro,agora]);
  const devidas=useMemo(()=>new Set(itens.filter(i=>i.devida).map(i=>i.q.id)),[itens]);
  const comecar=(lista:Estado[])=>{if(lista.length) iniciar(lista.map(i=>i.q.id),"treino")};
  return <div className="cd">
    <SecoesDoEstudo atual={aba} fila={devidas.size}/>
    {aba==="temas"?<div className="ped-ds">{soComeco?<TemasVisitante itens={itens} comecar={comecar}/>:<Incidencia itens={itens} comecar={comecar}/>}</div>:
      aba==="erros"?<CadernoErros {...props} registro={registro} devidas={devidas}/>:
      aba==="favoritas"?<Favoritas {...props} registro={registro}/>:
      <Revisao {...props} {...{registro,itens,agora}} aoMudarRitmo={()=>atualizar(Date.now())}/>}
    <p className="cd-dica cd-nao-imprime">Seu histórico, suas favoritas e suas anotações ficam neste navegador e, quando você entra, na sua conta. Os dias seguem o horário de Brasília.</p>
  </div>;
}
