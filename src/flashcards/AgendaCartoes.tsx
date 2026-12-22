import {diaDaSemana} from "../util/dia";
import {deAmanha,quinzena,saldoDoDia} from "./fila";
import {Limites} from "./ListaBaralhos";
import {useProgresso} from "./progresso";

export function AgendaCartoes({ids}:{ids:string[]}){
  const p=useProgresso(), agora=Date.now(), saldo=saldoDoDia(p,agora);
  const dias=quinzena(ids,p,agora);
  const disponiveis=deAmanha(ids,p,agora).length;
  const semana=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
  return <section className="fl">
    <header className="fl-cabeca"><h1>Agenda de flashcards</h1><a className="fl-link" href="#/flashcards">Baralhos</a></header>
    <p>Revisões previstas para os próximos 14 dias, antes do limite diário. Hoje inclui atrasos e cartões a aprender.</p>
    <ul className="fl-dias">{dias.map(({data,quantidade},i)=><li key={data} aria-current={i===0?"date":undefined}>
      <strong>{i===0?"Hoje":i===1?"Amanhã":semana[diaDaSemana(data)]}</strong>
      <time dateTime={data}>{data.slice(8)}/{data.slice(5,7)}</time>
      <b>{quantidade}</b>
    </li>)}</ul>
    <div className="fl-cabeca">
      <a className="fl-link" href="#/flashcards/estudar">Estudar hoje</a>
      <button className="fl-mostrar" type="button" disabled={!disponiveis||!saldo.revisoes} onClick={()=>location.hash="/flashcards/amanha"}>Adiantar os de amanhã</button>
    </div>
    <p>{!saldo.revisoes?"Você atingiu o limite de revisões de hoje.":!disponiveis?"Não há cartões para adiantar. Os que você já respondeu hoje ficam para amanhã.":"Cada cartão adiantado conta no limite de hoje. A data só muda ao responder."}</p>
    <Limites key={p.limites.em} progresso={p} saldo={saldo}/>
  </section>;
}
