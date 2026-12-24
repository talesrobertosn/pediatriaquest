import {Brisa} from "../componentes/Brisa";
import {useState,type ReactNode} from "react";
import {ArrowRight} from "lucide-react";
import {useTurma} from "../componentes/Turma";
import {DATA_PROVAVEL_TEP,duracao,lerPlano} from "../treino/ritmo";
import {chaveDoDia,somarDias} from "../util/dia";

const fundos=import.meta.glob("../arte/inicio/*.webp",{eager:true,import:"default"}) as Record<string,string>;

/** As duas cenas grandes da inicial: a estufa do plano e a mesa da varanda. De dia no tema claro, à noite no escuro. */
export function Cena({lugar}:{lugar:"plano"|"convite"}){
  const {escuro}=useTurma();
  return <span className="ini-cena ped-moldura"><img src={fundos[`../arte/inicio/${lugar}-${escuro?"noite":"dia"}.webp`]} alt=""
    width={1000} height={640} loading="lazy" decoding="async" draggable={false}/><Brisa tipo="folhas"/></span>;
}

export function Cabeca({id,titulo,texto,children,centro}:{id:string;titulo:string;texto?:string;children?:ReactNode;centro?:boolean}){
  return <header className={"ini-cabeca"+(centro?" ini-cabeca--centro":"")}>
    <div><h2 id={id}>{titulo}</h2>{texto&&<p>{texto}</p>}</div>
    {children}
  </header>;
}

const RITMOS=[5,10,20,30];
/** A conta até a prova: ritmo por dia vezes os dias até a data que a pessoa informar. Nenhuma data é presumida. */
export function AteAProva(){
  const hoje=chaveDoDia();
  const [ritmo,escolher]=useState(10);
  const [data,definir]=useState(()=>{const salva=lerPlano().dataProva;return salva>hoje?salva:DATA_PROVAVEL_TEP>hoje?DATA_PROVAVEL_TEP:""});
  const dias=data?Math.round((Date.parse(data)-Date.parse(hoje))/86400000):null;
  const total=dias!==null&&dias>0?dias*ritmo:null;
  return <section className="ini-nivel ini-aberta" aria-labelledby="ini-conta-titulo">
    <Cena lugar="plano"/>
    <div className="ini-aberta__papel ini-conta">
      <h2 id="ini-conta-titulo">Um pouco por dia, até a prova</h2>
      <p>Diga a data e o seu tempo. O cronograma distribui questões novas e revisões, e refaz a conta quando o dia não sai como planejado.</p>
      <fieldset>
        <legend>Quantas questões por dia?</legend>
        <div className="ini-conta__ritmos">{RITMOS.map(n=>
          <button key={n} type="button" aria-pressed={ritmo===n} onClick={()=>escolher(n)}><b>{n}/dia</b><small>cerca de {Math.ceil(n*duracao)} min</small></button>)}</div>
      </fieldset>
      <label className="ini-conta__data">Data da sua prova
        <input type="date" min={somarDias(hoje,1)} max={somarDias(hoje,730)} value={data} onChange={e=>definir(e.target.validity.valid?e.target.value:"")}/></label>
      <p className="ini-conta__resultado" role="status">
        {total!==null?<><strong>{total.toLocaleString("pt-BR")}</strong> <span>questões em {dias} {dias===1?"dia":"dias"}, nesse ritmo.</span></>:
          <span>Escolha a data da sua prova para ver a conta.</span>}
      </p>
      <a className="botao principal" href="#/cronograma">Montar meu cronograma <ArrowRight size={18} aria-hidden="true"/></a>
    </div>
  </section>;
}
