import {Brisa} from "../../componentes/Brisa";
import {Retrato} from "../../componentes/Retrato";
import {useDeferredValue,useMemo,useState} from "react";
import {Clock3} from "lucide-react";
import {useTurma} from "../../componentes/Turma";
import {chaveDoDia,diasEntre,somarDias} from "../../util/dia";
import {DATA_PROVAVEL_TEP,limites,metas,normalizar,tempos,type Plano} from "../ritmo";
import {elegivel,roteiro,type Ajustes} from "../plano/roteiro";
import type {Dados,Questao} from "../tipos";
import {SEM3,porQuestao,tempo} from "./apoio";
import type {Opcoes} from "./estado";
import {Personalizar} from "./Personalizar";

const fundos=import.meta.glob("../../arte/casa/cronograma-capa-*.webp",{eager:true,import:"default"}) as Record<string,string>;
const gigis=import.meta.glob("../../arte/turma/cronograma-gigi-*.webp",{eager:true,import:"default"}) as Record<string,string>;
export const cenario=(escuro:boolean)=>fundos[`../../arte/casa/cronograma-capa-${escuro?"noite":"dia"}.webp`];
/** A cena do topo: a estufa em formato de capa (dia e noite) e a Gigi com o calendário. */
export function CenaTopo({escuro,pose}:{escuro:boolean;pose:"marca"|"folga"|"feito"}){
  return <div className="cg-topo__cena"><img src={cenario(escuro)} alt="" width={1800} height={600} decoding="async" draggable={false} {...{fetchpriority:"high"}}/>
    <Brisa tipo="luz"/><Retrato cena={pose==="feito"?"alegria":pose==="folga"?"descanso":"leitura"} className="cg-topo__gigi" src={gigis[`../../arte/turma/cronograma-gigi-${pose}.webp`]} alt="" width={400} height={400} decoding="async" draggable={false} {...{fetchpriority:"high"}}/></div>;
}
const ritmos=[{min:30,nome:"Leve",texto:"Para encaixar entre plantões e manter o hábito."},
  {min:60,nome:"Firme",texto:"Uma hora por dia, com espaço para rever o que errou."},
  {min:120,nome:"Intenso",texto:"Duas horas por dia, para quem quer ver o banco inteiro."},
  {min:180,nome:"Imersão",texto:"Três horas por dia, para a reta de quem tem pouco prazo."}];

/**
 * As perguntas que montam (ou ajustam) o plano, todas abertas na mesma página, uma embaixo da outra, com o resumo do
 * cronograma se formando ao lado. O plano base grava no formato de sempre (ped:ritmo:v1); os ajustes finos vão para
 * as opções do cronograma. A data é sempre a pessoa quem informa.
 */
export function Formulario({questoes,dados,atual,opcoes:opcoesAtuais,ajustes,agora,aoSalvar,aoCancelar,aoRecarregar,erro}:{
  questoes:Questao[];dados:Dados;atual:Plano;opcoes:Opcoes;ajustes:Ajustes;agora:number;aoSalvar:(p:Plano,o:Opcoes)=>void;aoCancelar?:()=>void;aoRecarregar?:()=>void;erro:boolean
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
  const [opcoes,definirOpcoes]=useState(opcoesAtuais);
  const dataValida=/^\d{4}-\d{2}-\d{2}$/.test(data) && data>hoje && data<=limite;
  const pronto=semData || dataValida;
  const rascunho=useMemo(()=>normalizar({dataProva:semData?"":dataValida?data:"",minutos,folgas,novas,teto,retaFinal,
    ...(teto===atual.teto?{retomadaEm:atual.retomadaEm,modo:atual.modo}:{})}),
    [semData,dataValida,data,minutos,folgas,novas,teto,retaFinal,atual]);
  const temas=useMemo(()=>[...new Set(questoes.filter(elegivel).map(q=>q.tema))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[questoes]);
  const minutosQuestao=ajustes.minutosQuestao??1.5;
  const cabem=(min:number)=>Math.max(1,Math.floor(min/minutosQuestao));
  // As simulações (o roteiro inteiro, uma vez por opção de tempo) seguem as escolhas com folga, sem travar o toque.
  const escolhas=useMemo(()=>({plano:rascunho,opcoes}),[rascunho,opcoes]);
  const adiado=useDeferredValue(escolhas);
  const simulacoes=useMemo(()=>{
    const de=(min:number)=>{
      const p=roteiro(questoes,dados,normalizar({...adiado.plano,minutos:min,teto:adiado.plano.teto}),agora,{...ajustes,opcoes:adiado.opcoes,planejada:undefined});
      const estudo=p.dias.filter(d=>!d.folga && !d.final);
      return {capacidade:p.capacidade,novas:Math.min(p.cota,p.capacidade),leves:estudo.filter(d=>d.tipo==="leve").length,
        cobre:p.pendentes?Math.round(100*(p.pendentes-p.fora)/p.pendentes):100,pendentes:p.pendentes,fora:p.fora,ate:p.ate};
    };
    return new Map([...new Set([...ritmos.map(r=>r.min),adiado.plano.minutos])].map(m=>[m,de(m)]));
  },[adiado,questoes,dados,agora,ajustes]);
  const sim=simulacoes.get(adiado.plano.minutos)!;
  const alternar=(dia:number)=>definirFolgas(folgas.includes(dia)?folgas.filter(d=>d!==dia):[...folgas,dia].sort());
  const salvar=()=>{if(pronto) aoSalvar(rascunho,{...opcoes,diasLeves:opcoes.diasLeves.filter(d=>!rascunho.folgas.includes(d))})};
  const leves=adiado.opcoes.diasLeves.filter(d=>!adiado.plano.folgas.includes(d));

  return <div className="cg cg-form">
    <section className="cg-topo cg-topo--form">
      <CenaTopo escuro={escuro} pose="marca"/>
      <div className="cg-topo__texto">
        <p className="cg-topo__selo">{aoCancelar?"Ajustar o cronograma":"Seu estudo até a prova"}</p>
        <h1>Cronograma do TEP</h1>
        <p className="cg-topo__sub">Cinco perguntas, todas nesta página, e ele diz <strong>o que estudar em cada dia</strong>: as revisões primeiro, depois as questões novas, com mais peso para os temas em que você erra.</p>
      </div>
    </section>
    <div className="cg-montar">
      <div className="cg-pilha">
        <section className="cg-caixa cg-form__cartao" aria-labelledby="cg-f1">
          <h2 className="cg-form__titulo" id="cg-f1"><b>1</b> Quando é a sua prova?</h2>
          <div className="cg-form__campos">
            <label className="cg-campo">Data da prova
              <input type="date" min={amanha} max={limite} value={data} disabled={semData} aria-invalid={!!data && !dataValida}
                aria-describedby="cg-data-ajuda" onChange={e=>definirData(e.target.value)}/></label>
            <p className="cg-nota" id="cg-data-ajuda">A data sugerida para o TEP é uma estimativa. Confira o edital e ajuste a data da sua prova.</p>
            {!!data && !dataValida && !semData && <p className="cg-nota cg-nota--erro" role="alert">Escolha uma data entre amanhã e os próximos dois anos.</p>}
            {dataValida && !semData && <p className="cg-form__resumo"><Clock3 size={15}/> {diasEntre(hoje,data)===1?<>Falta <b>1 dia</b></>:<>Faltam <b>{diasEntre(hoje,data)} dias</b></>} até a prova.</p>}
            <label className="cg-caixinha"><input type="checkbox" checked={semData} onChange={e=>definirSemData(e.target.checked)}/>
              <span><b>Ainda não sei a data</b><br/>O plano segue pelo tempo diário, sem contar os dias. Você informa a data quando souber.</span></label>
          </div>
        </section>

        <section className="cg-caixa cg-form__cartao" aria-labelledby="cg-f2">
          <h2 className="cg-form__titulo" id="cg-f2"><b>2</b> Quanto tempo por dia?</h2>
          <div className="cg-form__campos">
            <p className="cg-nota">Cada opção mostra quantas questões cabem no dia e quanto do que falta ela cobre{rascunho.dataProva?" até a prova":""}. A conta usa <b>{porQuestao(minutosQuestao)} por questão</b>, {minutosQuestao===1.5?"a estimativa inicial; depois de 30 respostas ela passa a ser o seu tempo":"o seu tempo médio nas respostas de treino"}.</p>
            <div className="cg-opcoes" role="radiogroup" aria-label="Tempo por dia">
              {ritmos.map(r=>{
                const s=simulacoes.get(r.min);
                return <button key={r.min} type="button" role="radio" aria-checked={minutos===r.min} className="cg-opcao" onClick={()=>definirMinutos(r.min)}>
                  <b>{tempo(r.min)} por dia</b>
                  <strong>{r.nome} <span>· até {cabem(r.min)} questões</span></strong>
                  <span>{r.texto}</span>
                  {s && s.ate!==null && s.pendentes>0 && <small>{s.cobre>=100?"Cobre todas as questões novas":"Cobre "+s.cobre+"% das questões novas"}</small>}
                </button>;
              })}
            </div>
            <label className="cg-campo cg-campo--linha">Outro tempo
              <select value={minutos} onChange={e=>definirMinutos(+e.target.value)}>{tempos.map(n=><option key={n} value={n}>{tempo(n)}</option>)}</select></label>
          </div>
        </section>

        <section className="cg-caixa cg-form__cartao" aria-labelledby="cg-f3">
          <h2 className="cg-form__titulo" id="cg-f3"><b>3</b> Como é a sua semana?</h2>
          <div className="cg-form__campos">
            <h3 className="cg-form__sub">Folga: em que dias você não estuda?</h3>
            <p className="cg-nota">Dia de folga não tem meta e não quebra a sequência. As revisões que venceriam nele passam para o dia seguinte.</p>
            <div className="cg-pilulas">{[1,2,3,4,5,6,0].map(i=><button key={i} type="button" className="cg-pilula" aria-pressed={folgas.includes(i)}
              disabled={!folgas.includes(i) && folgas.length>=6} onClick={()=>alternar(i)}>{SEM3[i]}</button>)}</div>
            <p className="cg-form__resumo"><b>{7-folgas.length}</b> {7-folgas.length===1?"dia":"dias"} de estudo por semana{leves.length?`, ${leves.length} ${leves.length===1?"deles leve":"deles leves"}`:""}.</p>
          </div>
        </section>

        <section className="cg-caixa cg-form__cartao" aria-labelledby="cg-f4">
          <h2 className="cg-form__titulo" id="cg-f4"><b>4</b> Quais são os limites do dia?</h2>
          <div className="cg-form__campos">
            <h3 className="cg-form__sub">Máximo de questões novas por dia</h3>
            <div className="cg-pilulas">{metas.map(n=><button key={n} type="button" className="cg-pilula" aria-pressed={novas===n} onClick={()=>definirNovas(n)}>{n||"Só revisão"}</button>)}</div>
            <h3 className="cg-form__sub">Máximo de revisões por dia</h3>
            <p className="cg-nota">As revisões entram primeiro. O que passar do limite vai para o próximo dia com espaço.</p>
            <div className="cg-pilulas">{limites.map(n=><button key={n} type="button" className="cg-pilula" aria-pressed={teto===n} onClick={()=>definirTeto(n)}>{n}</button>)}
              <button type="button" className="cg-pilula" aria-pressed={teto===null} onClick={()=>definirTeto(null)}>Até o tempo diário</button></div>
            {!!rascunho.dataProva && <>
              <h3 className="cg-form__sub">Reta final sem questões novas</h3>
              <p className="cg-nota">Nos últimos dias antes da prova, o plano troca as questões novas por revisão dirigida, erros prioritários, modo prova e, na véspera, um aquecimento leve.</p>
              <div className="cg-pilulas">{[0,3,7,14].map(n=><button key={n} type="button" className="cg-pilula" aria-pressed={retaFinal===n} onClick={()=>definirReta(n)}>{n?n+" dias":"Desligada"}</button>)}</div>
            </>}
          </div>
        </section>

        <section className="cg-caixa cg-form__cartao" aria-labelledby="cg-f5">
          <h2 className="cg-form__titulo" id="cg-f5"><b>5</b> Quer personalizar?<small>Você pode ajustar essas opções depois no painel.</small></h2>
          <Personalizar opcoes={opcoes} folgas={folgas} temas={temas} hoje={hoje} dataProva={rascunho.dataProva} aoMudar={parte=>definirOpcoes(o=>({...o,...parte}))}/>
        </section>

        {aoRecarregar&&<div role="alert" className="cg-nota cg-nota--erro">
          <p>O plano mudou em outra aba. Carregue a versão salva antes de editar de novo.</p>
          <button type="button" className="cg-btn" onClick={aoRecarregar}>Descartar rascunho e atualizar</button>
        </div>}
        {erro && <p className="cg-nota cg-nota--erro" role="alert">Não foi possível salvar o plano neste navegador.</p>}
        <div className="cg-form__navegacao">
          <button type="button" className="cg-btn cg-btn--forte cg-btn--grande" disabled={!pronto||!!aoRecarregar} onClick={salvar}>{aoCancelar?"Salvar ajustes":"Criar meu cronograma"}</button>
          {aoCancelar && <button type="button" className="cg-btn cg-btn--fantasma" onClick={aoCancelar}>Cancelar</button>}
          {!pronto && <span className="cg-nota">Informe a data da prova (ou marque que ainda não sabe) para criar o cronograma.</span>}
        </div>
      </div>

      <aside className="cg-ao-vivo" aria-live="polite" aria-label="Seu cronograma">
        <p className="cg-rotulo">Seu cronograma</p>
        {pronto?<>
          <p className="cg-ao-vivo__dias">{sim.ate!==null?<><strong>{sim.ate}</strong> {sim.ate===1?"dia":"dias"} até a prova</>:"Sem data de prova, no seu ritmo"}</p>
          <dl className="cg-ao-vivo__lista">
            <div><dt>Num dia de estudo</dt><dd><b>{tempo(adiado.plano.minutos)}</b><small>até {sim.capacidade} questões, revisões primeiro</small></dd></div>
            <div><dt>Questões novas</dt><dd><b>{sim.novas}</b> por dia<small>{sim.ate!==null?"o que o prazo pede, dentro do seu limite de "+adiado.plano.novas:"o seu limite diário"}</small></dd></div>
            <div><dt>Semana</dt><dd><b>{7-adiado.plano.folgas.length}</b> dias de estudo{adiado.plano.folgas.length>0 && <small>folga: {adiado.plano.folgas.map(d=>SEM3[d]).join(", ")}</small>}
              {leves.length>0 && <small>plantão: {leves.map(d=>SEM3[d]).join(", ")} ({Math.min(adiado.opcoes.qtdLeve,sim.capacidade)} questões)</small>}</dd></div>
            {!!adiado.plano.dataProva && <div><dt>Reta final</dt><dd><b>{adiado.plano.retaFinal?adiado.plano.retaFinal+" dias":"Desligada"}</b><small>{adiado.plano.retaFinal?"sem questões novas":"questões novas até a véspera"}</small></dd></div>}
            {adiado.opcoes.provaExtra && <div><dt>No caminho</dt><dd><b>{adiado.opcoes.provaExtra.nome}</b><small>em {adiado.opcoes.provaExtra.data.split("-").reverse().join("/")}</small></dd></div>}
            {adiado.opcoes.comecarPor && <div><dt>Começa por</dt><dd><b>{adiado.opcoes.comecarPor}</b></dd></div>}
          </dl>
          {sim.ate!==null && sim.pendentes>0 && <p className="cg-ao-vivo__total">{sim.fora>0?<>Cabem <span>{sim.cobre}%</span> das questões novas que faltam.</>:<>O plano cobre <span>todas</span> as questões novas que faltam.</>}</p>}
          <p className="cg-nota">Atrasou, o plano redistribui pelos dias que faltam. Adiantou, os próximos dias ficam mais leves.</p>
          <button type="button" className="cg-btn cg-btn--forte" disabled={!!aoRecarregar} onClick={salvar}>{aoCancelar?"Salvar ajustes":"Criar meu cronograma"}</button>
        </>:<p className="cg-nota">Informe a data da prova e o cronograma aparece aqui, se formando enquanto você responde.</p>}
      </aside>
    </div>
  </div>;
}
