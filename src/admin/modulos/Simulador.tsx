import {useMemo,useState} from "react";
import {numero} from "../indicadores";
import {reais,tabelaDePrecos} from "../dados/dinheiro";
import type {MetaMes} from "../dados/negocio";
import {modeloDeHoje,projetar,type Medida,type Modelo} from "../dados/projecao";
import {nomeMes,nomeMesCurto} from "../dados/tempo";
import {usarGravar} from "../dados/usarFonte";
import type {Negocio} from "../dados/usarNegocio";
import {usarConfirmacao} from "../ui/Confirmar";
import {Quadro,Selo} from "../ui/kit";
import {Torres} from "../ui/serie";
import {Secao} from "./CrescimentoCorpo";
import {escrever} from "./FaixaMetas";

type Ajuste=Exclude<keyof Modelo,"inicio"|"mistura"|"longos">;
const pct=(v:number)=>Math.round(100*v)+"%",dinheiro=escrever("recebido"),pessoas=(v:number)=>numero(Math.round(v));
/** Os controles do Orto (Futuro, em modulos/Metas.tsx): cada um diz se saiu dos dados do Ped ou se é hipótese. */
const controles:[Ajuste,string,string,number,number,number,(v:number)=>string,Medida?][]=[
  ["publico","Público que dá para alcançar","Quem estuda pediatria e o site consegue alcançar. Quanto mais gente já entrou, menos sobra.",500,30000,100,numero],
  ["cadastros","Cadastros neste mês","Os meses seguintes caem conforme o público se esgota.",1,2000,1,numero,"cadastros"],
  ["divulgacao","Força da divulgação","100% é o ritmo de agora. 150% traz metade a mais de cadastros e esgota o público mais cedo.",.5,3,.05,pct],
  ["conversao","Cadastros que assinam","De cada 100 pessoas que criam conta, quantas assinam.",0,.7,.01,pct,"conversao"],
  ["noPix","Mensais que pagam por Pix","No Pix, a pessoa precisa pagar de novo a cada mês.",0,1,.05,pct,"noPix"],
  ["pixRenova","Pix que paga de novo","Chance de quem está no mensal por Pix pagar o mês seguinte.",0,1,.05,pct,"pixRenova"],
  ["cartaoContinua","Cartão que continua","Chance de quem renova no cartão não cancelar no mês.",.5,1,.01,pct],
  ["turmaMarco","Turma nova em março","Gente que passa a ser alcançável quando a residência começa.",0,5000,50,numero]
];
export function Simulador({n,metas}:{n:Negocio;metas:MetaMes[]|null}){
  const hoje=useMemo(()=>modeloDeHoje(n.publico,n.compras??[],n.assinantes||[]),[n]),[mudou,mudar]=useState<Partial<Modelo>>({}),gravar=usarGravar("metas"),[perguntar,pergunta]=usarConfirmacao(),[recado,dizer]=useState("");
  const m={...hoje.modelo,...mudou},r=projetar(m),fim=r[11],total=r.reduce((t,x)=>t+x.recebido,0),meta=(mes:string)=>metas?.find(x=>x.mes===mes);
  const ajuste=(k:string,nome:string,ajuda:string,min:number,max:number,passo:number,f:(v:number)=>string,valor:number,mexer:(v:number)=>void,estado:string)=><label key={k} className="cm-ajuste"><span>{nome}<Selo tom={estado==="Medido"?"ok":estado==="Mudado"?"marca":"neutro"}>{estado}</Selo><b>{f(valor)}</b></span>
    <input type="range" min={min} max={Math.max(max,valor)} step={passo} value={valor} aria-valuetext={f(valor)} onChange={e=>mexer(Number(e.target.value))}/><small>{ajuda}</small></label>;
  const estado=(k:keyof Modelo,medida?:Medida)=>k in mudou?"Mudado":medida&&hoje.medidos.has(medida)?"Medido":k==="divulgacao"?"Ritmo de agora":"Hipótese";
  const guardar=async()=>{
    for(const x of r){
      const certo=(await gravar({acao:"salvar",mes:x.mes,meta:{cadastros:Math.round(x.cadastros),assinaturas:Math.round(x.assinaturas),recebido:Math.round(x.recebido/100)*100,ativos:Math.round(x.ativos),mensal:Math.round(x.mensal/100)*100}})).certo;
      if(!certo)return dizer("A gravação parou em "+nomeMes(x.mes)+". Os meses anteriores já foram guardados.");
    }
    dizer("As metas dos próximos 12 meses foram guardadas.");
  };
  const ponto=(x:typeof r[number])=>({curto:nomeMesCurto(x.mes),longo:nomeMes(x.mes)});
  return <Secao id="futuro" titulo="E se? O futuro com os números de agora" texto="Mexa nos controles para ver o que muda nos próximos 12 meses. É uma conta, não uma promessa: ela vale o quanto valem as hipóteses.">
    <Quadro titulo="Simulador" acoes={<><button type="button" className="pn-botao contorno" disabled={!Object.keys(mudou).length} onClick={()=>mudar({})}>Números de agora</button>
      {metas&&<button type="button" className="pn-botao" onClick={()=>perguntar({titulo:"Usar esta projeção como metas?",texto:<p>As metas de {nomeMes(r[0].mes)} a {nomeMes(fim.mes)} serão trocadas por estes números{metas.some(x=>x.mes>=r[0].mes)?", inclusive as que você já escreveu":""}. Depois dá para ajustar mês a mês.</p>,sim:"Usar como metas",fazer:guardar})}>Usar como metas</button>}</>}>
      <p role="status" className="pn-certo">{recado}</p>
      <div className="cm-simulador"><div>{controles.map(([k,nome,ajuda,min,max,passo,f,medida])=>ajuste(k,nome,ajuda,min,max,passo,f,m[k],v=>mudar(x=>({...x,[k]:v})),estado(k,medida)))}
          {ajuste("mistura","Escolhem o mensal","O resto se divide entre semestral e anual na mesma proporção de agora.",0,1,.05,pct,m.mistura.mensal,v=>{const s=hoje.modelo.mistura,resto=s.semestral+s.anual;mudar(x=>({...x,mistura:{mensal:v,semestral:(1-v)*(resto?s.semestral/resto:.5),anual:(1-v)*(resto?s.anual/resto:.5)}}))},estado("mistura","mistura"))}</div>
        <div><dl className="cm-hoje pn-quadro" style={{"--n":4} as React.CSSProperties}><div><dt>Assinantes em {nomeMesCurto(fim.mes)}</dt><dd>{pessoas(fim.ativos)}</dd><dd>{pessoas(fim.mensais)} no mensal</dd></div><div><dt>Recebido em {nomeMesCurto(fim.mes)}</dt><dd>{dinheiro(fim.recebido)}</dd><dd>equivale a {dinheiro(fim.mensal)} por mês</dd></div>
            <div><dt>Em 12 meses</dt><dd>{dinheiro(total)}</dd><dd>pelos preços de hoje</dd></div><div><dt>Público já alcançado</dt><dd>{pct(fim.alcance)}</dd><dd>{pessoas(r.reduce((t,x)=>t+x.cadastros,0))} cadastros no período</dd></div></dl>
          <h3>Recebido por mês</h3><Torres titulo="Recebido por mês no simulador" altura={210} formato={dinheiro} series={[{nome:"Primeiras compras",cor:"castanho"},{nome:"Mensais que renovam",cor:"agua"},{nome:"Semestrais e anuais que renovam",cor:"azul"}]} pontos={r.map(x=>({...ponto(x),partes:[x.novas,x.renovamMensais,x.renovamLongas],meta:meta(x.mes)?.recebido??undefined}))}/>
          <h3>Assinantes no fim de cada mês</h3><Torres titulo="Assinantes no simulador" altura={180} formato={pessoas} series={[{nome:"Mensais",cor:"agua"},{nome:"Semestrais e anuais",cor:"azul"}]} pontos={r.map(x=>({...ponto(x),partes:[x.mensais,x.longos],meta:meta(x.mes)?.ativos??undefined}))}/>
          <h3>Cadastros por mês</h3><Torres titulo="Cadastros no simulador" altura={180} formato={pessoas} series={[{nome:"Assinam",cor:"castanho"},{nome:"Continuam sem assinar",cor:"claro"}]} pontos={r.map(x=>{const a=Math.min(x.assinaturas,x.cadastros);return {...ponto(x),partes:[a,x.cadastros-a],meta:meta(x.mes)?.cadastros??undefined}})}/>
          <p className="cm-nota">Preços usados: {tabelaDePrecos().map(p=>p.nome.toLowerCase()+" "+reais(p.centavos)).join(", ")}. "Medido" saiu dos dados do Ped Questões. "Hipótese" é um ponto de partida para você ajustar.</p></div></div>{pergunta}
    </Quadro></Secao>;
}
