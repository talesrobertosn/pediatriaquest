import {useState,type CSSProperties} from "react";
import {ArrowRight,Flag,Target} from "lucide-react";
import {DATA_PROVAVEL_TEP,duracao,lerPlano} from "../treino/ritmo";
import {chaveDoDia,somarDias} from "../util/dia";
import {contar,ROTULOS} from "./previa";

const RITMOS=[5,10,20,30],FOLGAS=["Todo dia","1 folga","2 folgas"];
const textos={1:"Começa pelos assuntos prioritários do plano.",2:"Continua os temas e retoma os erros recentes.",3:"Completa o que ainda falta antes da revisão."} as const;
const semanas=(de:number,ate:number)=>de===ate?`Semana ${de}`:`Semanas ${de} a ${ate}`;

/**
 * "Monte o seu em 10 segundos", do Orto (PreviaCronograma.tsx), com as etapas do cronograma do Ped: as três passadas e a
 * última semana só de revisão. É uma conta de ritmo por dias de estudo, só na tela: nada é guardado.
 */
export function PreviaCronograma({semBotao=false}:{semBotao?:boolean}){
  const hoje=chaveDoDia();
  const [ritmo,escolher]=useState(10);
  const [folgas,folgar]=useState(1);
  const [data,definir]=useState(()=>{const salva=lerPlano().dataProva;return salva>hoje?salva:DATA_PROVAVEL_TEP>hoje?DATA_PROVAVEL_TEP:somarDias(hoje,180)});
  const dias=Math.round((Date.parse(data)-Date.parse(hoje))/86400000);
  const {total,passadas,reta,ultima}=contar(dias,ritmo,folgas);
  const minutos=Math.ceil(ritmo*duracao);
  const curta=new Date(data+"T12:00:00Z").toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).replace(/\./g,"");
  return <div className="vd-previa" data-revelar>
    <div className="vd-previa__topo">
      <p className="vd-previa__presente"><Target size={15} aria-hidden="true"/> Experimente agora, sem assinar</p>
      <h3>Monte o seu em 10 segundos</h3>
      <p>Mexa nos botões e veja quanto cabe até a sua prova.</p>
    </div>
    <div className="vd-previa__painel">
      <div className="vd-controles">
        <fieldset><legend>Questões por dia</legend>
          <div className="vd-chips">{RITMOS.map(n=><button key={n} type="button" aria-pressed={ritmo===n} onClick={()=>escolher(n)}><strong>{n}</strong><small>~{Math.ceil(n*duracao)} min</small></button>)}</div></fieldset>
        <fieldset><legend>Dias de folga por semana</legend>
          <div className="vd-chips vd-chips--texto">{FOLGAS.map((rotulo,n)=><button key={n} type="button" aria-pressed={folgas===n} onClick={()=>folgar(n)}>{rotulo}</button>)}</div></fieldset>
        <label className="vd-data"><span>Data da prova</span><input type="date" value={data} min={somarDias(hoje,1)} max={somarDias(hoje,730)}
          onChange={e=>{if(e.target.value&&e.target.validity.valid)definir(e.target.value)}}/></label>
        <dl className="vd-placar" role="status">
          <div><dt>Até a data</dt><dd>{dias.toLocaleString("pt-BR")}<small> {dias===1?"dia":"dias"}</small></dd></div>
          <div><dt>Por dia</dt><dd>{minutos}<small> min</small></dd></div>
          <div className="vd-placar__grande"><dt>Questões feitas até {curta}</dt><dd>{total.toLocaleString("pt-BR")}</dd></div>
        </dl>
      </div>
      <div className="vd-previa__plano">
        <ol className="vd-fases" aria-label="Etapas do cronograma">
          {passadas.map(p=><li key={p.n} className="vd-fase" style={{"--fatia":Math.max(6,Math.round(100*p.ate/ultima))+"%"} as CSSProperties}>
            <span className="vd-fase__num" aria-hidden="true">{p.n}</span>
            <div className="vd-fase__corpo">
              <p className="vd-fase__topo"><strong>{p.n}ª passada · {ROTULOS[p.n]}</strong><small>{semanas(p.de,p.ate)}</small></p>
              <span className="vd-fase__barra" aria-hidden="true"><i/></span>
              <p className="vd-fase__focos">{textos[p.n]}</p>
            </div>
            <span/>
          </li>)}
          {reta&&<li className="vd-fase vd-fase--reta">
            <span className="vd-fase__num"><Flag size={16} aria-hidden="true"/></span>
            <div className="vd-fase__corpo"><p className="vd-fase__topo"><strong>Reta final · modo prova</strong><small>Semana {ultima}</small></p>
              <p className="vd-fase__focos">Sem questão nova: só as revisões que vencem, com os erros primeiro.</p></div>
          </li>}
        </ol>
        <div className="vd-dia"><p className="vd-dia__rotulo">Um dia do cronograma</p>
          <ol>
            <li><span>1</span><div><strong>Leia antes</strong><small>Os resumos dos temas do dia</small></div><em>à parte</em></li>
            <li><span>2</span><div><strong>Novas de hoje: {ritmo}</strong><small>Com mais peso para os temas em que você erra</small></div><em>~{minutos} min</em></li>
            <li><span>3</span><div><strong>Refaça o que errou</strong><small>Erros e dúvidas que voltam no tempo certo</small></div><em>à parte</em></li>
          </ol></div>
      </div>
    </div>
    <div className="vd-previa__rodape">
      <p>Aqui é uma estimativa por ritmo. No cronograma de verdade, as suas revisões e os seus erros entram na conta e mudam as passadas.</p>
      {!semBotao&&<a className="botao vd-botao-contorno" href="#/cronograma">Montar o meu cronograma <ArrowRight size={15} aria-hidden="true"/></a>}
    </div>
  </div>;
}
