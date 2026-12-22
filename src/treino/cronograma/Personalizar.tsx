import {useState} from "react";
import {somarDias} from "../../util/dia";
import {quantidadesLeves,type Opcoes} from "./estado";
import {SEM3,SEMANA} from "./apoio";

const DIAS=[1,2,3,4,5,6,0];
/**
 * Os ajustes finos do plano, sempre abertos: plantão (dia leve), dia dos erros, prova no caminho, tema para começar
 * e temas já dominados. Serve às perguntas de montagem e à caixa de ajustes do painel.
 */
export function Personalizar({opcoes,folgas,temas,hoje,dataProva,aoMudar}:{
  opcoes:Opcoes;folgas:number[];temas:string[];hoje:string;dataProva:string;aoMudar:(parte:Partial<Opcoes>)=>void
}){
  const [marco,definirMarco]=useState(opcoes.provaExtra??{nome:"",data:""});
  const limite=dataProva?somarDias(dataProva,-1):somarDias(hoje,730);
  const dataBoa=/^\d{4}-\d{2}-\d{2}$/.test(marco.data) && marco.data>hoje && marco.data<=limite;
  function mudarMarco(novo:{nome:string;data:string}){
    definirMarco(novo);
    const nome=novo.nome.replace(/\s+/g," ").trim();
    const boa=/^\d{4}-\d{2}-\d{2}$/.test(novo.data) && novo.data>hoje && novo.data<=limite;
    if(nome.length>=2 && boa) aoMudar({provaExtra:{nome:nome.slice(0,30),data:novo.data}});
    else if(opcoes.provaExtra) aoMudar({provaExtra:null});
  }
  const leve=(d:number)=>opcoes.diasLeves.includes(d);
  const dominada=(t:string)=>opcoes.dominadas.includes(t);
  return <ul className="cg-ajustes cg-pessoal">
    <li className="cg-ajuste cg-ajuste--folgas"><span><strong>Dias de plantão</strong><small>dia leve: poucas questões, sem perder o hábito. Se o dia também for folga, vale a folga</small></span>
      <span className="cg-pilulas">{DIAS.map(d=><button key={d} type="button" className="cg-pilula cg-pilula--mini" aria-pressed={leve(d)} disabled={folgas.includes(d)}
        aria-label={SEMANA[d]+(folgas.includes(d)?": folga":leve(d)?": dia leve":": dia normal")}
        onClick={()=>aoMudar({diasLeves:leve(d)?opcoes.diasLeves.filter(x=>x!==d):[...opcoes.diasLeves,d].sort()})}>{SEM3[d]}</button>)}</span></li>
    {opcoes.diasLeves.some(d=>!folgas.includes(d)) && <li className="cg-ajuste cg-ajuste--folgas"><span><strong>Questões num dia leve</strong><small>revisões primeiro, depois as novas</small></span>
      <span className="cg-pilulas">{quantidadesLeves.map(n=><button key={n} type="button" className="cg-pilula cg-pilula--mini" aria-pressed={opcoes.qtdLeve===n} onClick={()=>aoMudar({qtdLeve:n})}>{n}</button>)}</span></li>}
    <li className="cg-ajuste"><span><strong>Dia dos erros</strong><small>nesse dia da semana, o dia abre pelos erros anteriores; o total do dia não muda</small></span>
      <select value={opcoes.diaErros??""} aria-label="Dia dos erros" onChange={e=>aoMudar({diaErros:e.target.value===""?null:+e.target.value})}>
        <option value="">nenhum</option>{DIAS.map(d=><option key={d} value={d}>{SEMANA[d]}</option>)}</select></li>
    <li className="cg-ajuste cg-ajuste--folgas"><span><strong>Outra prova no caminho</strong><small>opcional: só um marco antes do TEP. O plano continua mirando a data principal</small></span>
      <span className="cg-linha cg-marco">
        <input type="text" value={marco.nome} maxLength={30} placeholder="Nome da prova" aria-label="Nome da outra prova" onChange={e=>mudarMarco({...marco,nome:e.target.value})}/>
        <input type="date" value={marco.data} min={somarDias(hoje,1)} max={limite} aria-label="Data da outra prova" aria-invalid={!!marco.data && !dataBoa} onChange={e=>mudarMarco({...marco,data:e.target.value})}/>
        {(marco.nome || marco.data) && <button type="button" className="cg-mini" onClick={()=>mudarMarco({nome:"",data:""})}>remover</button>}
      </span>
      {!!marco.data && !dataBoa && <small className="cg-nota cg-nota--erro" role="alert">Escolha uma data depois de hoje{dataProva?" e antes do TEP":""}.</small>}</li>
    {temas.length>1 && <li className="cg-ajuste"><span><strong>Começar por um tema</strong><small>ele abre a fila de questões novas; os outros seguem logo depois</small></span>
      <select value={opcoes.comecarPor??""} aria-label="Tema para começar" onChange={e=>aoMudar({comecarPor:e.target.value||null})}>
        <option value="">sem preferência</option>{temas.map(t=><option key={t} value={t}>{t}</option>)}</select></li>}
    {temas.length>1 && <li className="cg-ajuste cg-ajuste--folgas"><span><strong>Temas que você já domina</strong><small>continuam com o que mais cai; o resto deles vai para o fim da fila</small></span>
      <span className="cg-pilulas">{temas.map(t=><button key={t} type="button" className="cg-pilula cg-pilula--mini cg-pilula--tema" aria-pressed={dominada(t)} disabled={opcoes.comecarPor===t}
        onClick={()=>aoMudar({dominadas:dominada(t)?opcoes.dominadas.filter(x=>x!==t):[...opcoes.dominadas,t]})}>{t}</button>)}</span></li>}
  </ul>;
}
