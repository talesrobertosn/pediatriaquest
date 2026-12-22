import {useDeferredValue,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,ArrowRight,Check,Clock3} from "lucide-react";
import {useTurma} from "../../componentes/Turma";
import {chaveDoDia,diasEntre,somarDias} from "../../util/dia";
import {DATA_PROVAVEL_TEP,duracao,limites,metas,normalizar,tempos,type Plano} from "../ritmo";
import {roteiro} from "../plano/roteiro";
import type {Dados,Questao} from "../tipos";
import {SEM3,tempo} from "./apoio";

const fundos=import.meta.glob("../../arte/casa/cronograma-capa-*.webp",{eager:true,import:"default"}) as Record<string,string>;
const gigis=import.meta.glob("../../arte/turma/cronograma-gigi-*.webp",{eager:true,import:"default"}) as Record<string,string>;
export const cenario=(escuro:boolean)=>fundos[`../../arte/casa/cronograma-capa-${escuro?"noite":"dia"}.webp`];
/** A cena do topo: a estufa em formato de capa (dia e noite) e a Gigi com o calendário, parada. */
export function CenaTopo({escuro,pose}:{escuro:boolean;pose:"marca"|"folga"|"feito"}){
  return <div className="cg-topo__cena"><img src={cenario(escuro)} alt="" width={1800} height={600} decoding="async" draggable={false} {...{fetchpriority:"high"}}/>
    <img className="cg-topo__gigi" src={gigis[`../../arte/turma/cronograma-gigi-${pose}.webp`]} alt="" width={400} height={400} decoding="async" draggable={false} {...{fetchpriority:"high"}}/></div>;
}
const ritmos=[{min:30,nome:"Leve",texto:"Para encaixar entre plantões e manter o hábito."},
  {min:60,nome:"Firme",texto:"Uma hora por dia, com espaço para rever o que errou."},
  {min:120,nome:"Intenso",texto:"Duas horas por dia, para quem quer ver o banco inteiro."},
  {min:180,nome:"Imersão",texto:"Três horas por dia, para a reta de quem tem pouco prazo."}];

/**
 * As quatro perguntas que montam (ou ajustam) o plano. Grava no mesmo formato de sempre (ped:ritmo:v1):
 * quem já tinha ritmo salvo chega aqui com tudo preenchido. A data é sempre a pessoa quem informa.
 */
export function Formulario({questoes,dados,atual,agora,aoSalvar,aoCancelar,erro}:{
  questoes:Questao[];dados:Dados;atual:Plano;agora:number;aoSalvar:(p:Plano)=>void;aoCancelar?:()=>void;erro:boolean
}){
  const {escuro}=useTurma();
  const hoje=chaveDoDia(agora),amanha=somarDias(hoje,1),limite=somarDias(hoje,730);
  const [data,definirData]=useState(atual.dataProva>hoje?atual.dataProva:DATA_PROVAVEL_TEP>hoje?DATA_PROVAVEL_TEP:"");
  const [semData,definirSemData]=useState(!!aoCancelar && !atual.dataProva);
  const [minutos,definirMinutos]=useState(atual.minutos);
  const [folgas,definirFolgas]=useState(atual.folgas);
  const [novas,definirNovas]=useState(atual.novas);
  const [teto,definirTeto]=useState(atual.teto);
  const [retaFinal,definirReta]=useState(atual.retaFinal);
  const [passo,definirPasso]=useState(0);
  const dataValida=/^\d{4}-\d{2}-\d{2}$/.test(data) && data>hoje && data<=limite;
  const primeiroPronto=semData || dataValida;
  const rascunho=useMemo(()=>normalizar({dataProva:semData?"":dataValida?data:"",minutos,folgas,novas,teto,retaFinal}),[semData,dataValida,data,minutos,folgas,novas,teto,retaFinal]);
  // As simulações (o roteiro inteiro, uma vez por opção de tempo) seguem as escolhas com folga, sem travar o toque.
  const adiado=useDeferredValue(rascunho);
  const simulacoes=useMemo(()=>{
    const de=(min:number)=>{
      const plano=normalizar({...adiado,minutos:min,teto:adiado.teto});
      const p=roteiro(questoes,dados,plano,agora);
      return {capacidade:Math.floor(min/duracao),novas:Math.min(p.cota,Math.floor(min/duracao)),
        cobre:p.pendentes?Math.round(100*(p.pendentes-p.fora)/p.pendentes):100,pendentes:p.pendentes,fora:p.fora,ate:p.ate};
    };
    return new Map([...new Set([...ritmos.map(r=>r.min),adiado.minutos])].map(m=>[m,de(m)]));
  },[adiado,questoes,dados,agora]);
  const sim=simulacoes.get(adiado.minutos)!;
  const passos=[{titulo:"Quando é a sua prova?",curto:"Prova",pronto:primeiroPronto},{titulo:"Quanto tempo por dia?",curto:"Tempo",pronto:true},
    {titulo:"Como é a sua semana?",curto:"Semana",pronto:true},{titulo:"Quais são os limites do dia?",curto:"Limites",pronto:true}];
  const ultimo=passo===passos.length-1;
  const alternar=(dia:number)=>definirFolgas(folgas.includes(dia)?folgas.filter(d=>d!==dia):[...folgas,dia].sort());
  const salvar=()=>{if(primeiroPronto) aoSalvar(rascunho)};
  const titulo=useRef<HTMLHeadingElement>(null);
  const montado=useRef(false);
  useEffect(()=>{if(montado.current) titulo.current?.focus();montado.current=true},[passo]);

  return <div className="cg cg-form">
    <section className="cg-topo cg-topo--form">
      <CenaTopo escuro={escuro} pose="marca"/>
      <div className="cg-topo__texto">
        <p className="cg-topo__selo">{aoCancelar?"Ajustar o cronograma":"Seu estudo até a prova"}</p>
        <h1>Cronograma do TEP</h1>
        <p className="cg-topo__sub">Quatro perguntas e ele diz <strong>o que estudar em cada dia</strong>: as revisões primeiro, depois as questões novas, com mais peso para os temas em que você erra.</p>
      </div>
    </section>
    <div className="cg-montar">
      <section className="cg-caixa cg-form__cartao" aria-label="Montar o cronograma">
        <ol className="cg-passos-form" aria-label="Passos">
          {passos.map((p,i)=><li key={p.curto}><button type="button" className={i===passo?"cg-atual":i<passo?"cg-feito":""} aria-current={i===passo?"step":undefined}
            disabled={i>0 && !primeiroPronto} onClick={()=>definirPasso(i)}><span>{i<passo?<Check size={13} aria-label="feito"/>:i+1}</span>{p.curto}</button></li>)}
        </ol>
        <h2 className="cg-form__titulo" tabIndex={-1} ref={titulo}>{passos[passo].titulo}</h2>

        {passo===0 && <div className="cg-form__campos">
          <label className="cg-campo">Data da prova
            <input type="date" min={amanha} max={limite} value={data} disabled={semData} aria-invalid={!!data && !dataValida}
              aria-describedby="cg-data-ajuda" onChange={e=>definirData(e.target.value)}/></label>
          <p className="cg-nota" id="cg-data-ajuda">O site sugere 20 de novembro de 2027, um sábado, como data provável do TEP. O edital ainda não saiu: troque pela data oficial quando ela for divulgada.</p>
          {!!data && !dataValida && !semData && <p className="cg-nota cg-nota--erro" role="alert">Escolha uma data entre amanhã e os próximos dois anos.</p>}
          {dataValida && !semData && <p className="cg-form__resumo"><Clock3 size={15}/> Faltam <b>{diasEntre(hoje,data)} dias</b> até a prova.</p>}
          <label className="cg-caixinha"><input type="checkbox" checked={semData} onChange={e=>definirSemData(e.target.checked)}/>
            <span><b>Ainda não sei a data</b><br/>O plano segue pelo tempo diário, sem contar os dias. Você informa a data quando souber.</span></label>
        </div>}

        {passo===1 && <div className="cg-form__campos">
          <p className="cg-nota">Cada opção mostra quantas questões cabem no dia (1 min e 30 s por questão) e quanto do que falta ela cobre{rascunho.dataProva?" até a prova":""}. Dá para trocar depois.</p>
          <div className="cg-opcoes" role="radiogroup" aria-label="Tempo por dia">
            {ritmos.map(r=>{
              const s=simulacoes.get(r.min);
              return <button key={r.min} type="button" role="radio" aria-checked={minutos===r.min} className="cg-opcao" onClick={()=>definirMinutos(r.min)}>
                <b>{tempo(r.min)} por dia</b>
                <strong>{r.nome} <span>· até {Math.floor(r.min/duracao)} questões</span></strong>
                <span>{r.texto}</span>
                {s && s.ate!==null && s.pendentes>0 && <small>{s.cobre>=100?"Cobre todas as questões novas":"Cobre "+s.cobre+"% das questões novas"}</small>}
              </button>;
            })}
          </div>
          <label className="cg-campo cg-campo--linha">Outro tempo
            <select value={minutos} onChange={e=>definirMinutos(+e.target.value)}>{tempos.map(n=><option key={n} value={n}>{tempo(n)}</option>)}</select></label>
        </div>}

        {passo===2 && <div className="cg-form__campos">
          <h3 className="cg-form__sub">Folga: em que dias você não estuda?</h3>
          <p className="cg-nota">Dia de folga não tem meta e não quebra a sequência. As revisões que venceriam nele passam para o dia seguinte.</p>
          <div className="cg-pilulas">{[1,2,3,4,5,6,0].map(i=><button key={i} type="button" className="cg-pilula" aria-pressed={folgas.includes(i)}
            disabled={!folgas.includes(i) && folgas.length>=6} onClick={()=>alternar(i)}>{SEM3[i]}</button>)}</div>
          <p className="cg-form__resumo"><b>{7-folgas.length}</b> {7-folgas.length===1?"dia":"dias"} de estudo por semana.</p>
        </div>}

        {passo===3 && <div className="cg-form__campos">
          <h3 className="cg-form__sub">Máximo de questões novas por dia</h3>
          <div className="cg-pilulas">{metas.map(n=><button key={n} type="button" className="cg-pilula" aria-pressed={novas===n} onClick={()=>definirNovas(n)}>{n||"Só revisão"}</button>)}</div>
          <h3 className="cg-form__sub">Máximo de revisões por dia</h3>
          <p className="cg-nota">As revisões entram primeiro. O que passar do limite vai para o próximo dia com espaço.</p>
          <div className="cg-pilulas">{limites.map(n=><button key={n} type="button" className="cg-pilula" aria-pressed={teto===n} onClick={()=>definirTeto(n)}>{n}</button>)}
            <button type="button" className="cg-pilula" aria-pressed={teto===null} onClick={()=>definirTeto(null)}>Até o tempo diário</button></div>
          {!!rascunho.dataProva && <>
            <h3 className="cg-form__sub">Reta final só de revisão</h3>
            <p className="cg-nota">Nos últimos dias antes da prova, o plano para de trazer questões novas.</p>
            <div className="cg-pilulas">{[0,3,7,14].map(n=><button key={n} type="button" className="cg-pilula" aria-pressed={retaFinal===n} onClick={()=>definirReta(n)}>{n?n+" dias":"Desligada"}</button>)}</div>
          </>}
        </div>}

        {erro && <p className="cg-nota cg-nota--erro" role="alert">Não foi possível salvar o plano neste navegador.</p>}
        <div className="cg-form__navegacao">
          {passo>0 && <button type="button" className="cg-btn" onClick={()=>definirPasso(passo-1)}><ArrowLeft size={16}/> Voltar</button>}
          {!ultimo
            ?<button type="button" className="cg-btn cg-btn--forte cg-btn--grande" disabled={!passos[passo].pronto} onClick={()=>definirPasso(passo+1)}>Continuar <ArrowRight size={16}/></button>
            :<button type="button" className="cg-btn cg-btn--forte cg-btn--grande" disabled={!primeiroPronto} onClick={salvar}>{aoCancelar?"Salvar ajustes":"Criar meu cronograma"}</button>}
          {aoCancelar && !ultimo && <button type="button" className="cg-btn" disabled={!primeiroPronto} onClick={salvar}>Salvar agora</button>}
          {aoCancelar && <button type="button" className="cg-btn cg-btn--fantasma" onClick={aoCancelar}>Cancelar</button>}
        </div>
      </section>

      <aside className="cg-ao-vivo" aria-live="polite" aria-label="Seu cronograma">
        <p className="cg-rotulo">Seu cronograma</p>
        {primeiroPronto?<>
          <p className="cg-ao-vivo__dias">{sim.ate!==null?<><strong>{sim.ate}</strong> {sim.ate===1?"dia":"dias"} até a prova</>:<>Sem data, o plano segue no seu ritmo</>}</p>
          <dl className="cg-ao-vivo__lista">
            <div><dt>Num dia de estudo</dt><dd><b>{tempo(adiado.minutos)}</b><small>até {sim.capacidade} questões, revisões primeiro</small></dd></div>
            <div><dt>Questões novas</dt><dd><b>{sim.novas}</b> por dia<small>{sim.ate!==null?"o que o prazo pede, dentro do seu limite de "+adiado.novas:"o seu limite diário"}</small></dd></div>
            <div><dt>Semana</dt><dd><b>{7-adiado.folgas.length}</b> dias de estudo{adiado.folgas.length>0 && <small>folga: {adiado.folgas.map(d=>SEM3[d]).join(", ")}</small>}</dd></div>
            {!!adiado.dataProva && <div><dt>Reta final</dt><dd><b>{adiado.retaFinal?adiado.retaFinal+" dias":"Desligada"}</b><small>{adiado.retaFinal?"só de revisão":"questões novas até a véspera"}</small></dd></div>}
          </dl>
          {sim.ate!==null && sim.pendentes>0 && <p className="cg-ao-vivo__total">{sim.fora>0?<>Cabem <span>{sim.cobre}%</span> das questões novas que faltam.</>:<>O plano cobre <span>todas</span> as questões novas que faltam.</>}</p>}
          <p className="cg-nota">Atrasou, o plano redistribui pelos dias que faltam. Adiantou, os próximos dias ficam mais leves.</p>
        </>:<p className="cg-nota">Informe a data da prova e o cronograma aparece aqui, se formando enquanto você responde.</p>}
      </aside>
    </div>
  </div>;
}
