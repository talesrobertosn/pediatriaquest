import {useMemo,useState,type CSSProperties} from "react";
import {numero} from "../indicadores";
import {linkDaPessoa} from "../rotas";
import {diaPorExtenso,esperado,type Entrada,type Vencimento} from "../dados/carteira";
import {nomesPlanos,reais,somar,type IdPlano} from "../dados/dinheiro";
import {andarMes,curto,diaDe,diasNoMes,mesDe,nomeMes} from "../dados/tempo";
import {enxuto} from "../ui/torres";
import {Selo} from "../ui/kit";

type Item={conta:string;nome:string;plano:IdPlano|null;meio:"cartao"|"pix"|null;valor:number;espera:number;tipo:"cartao"|"pix"|"longo"|"pago"};
const nomes:Record<Item["tipo"],string>={cartao:"Mensal no cartão",pix:"Mensal no Pix",longo:"Semestral ou anual",pago:"Já pago"};
const iniciais=(n:string)=>n.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
/** O mês atual e o próximo, dia a dia, com quem paga em cada um. Do calendário do Orto. */
export function Calendario({e,doze,taxa,escolher,agora}:{e:Entrada[];doze:Vencimento[];taxa:number;escolher:(t:number)=>void;agora:number}){
  const hoje=diaDe(agora),meses=[mesDe(agora),andarMes(mesDe(agora),1)],[mes,abrir]=useState(meses[0]),[dia,escolherDia]=useState(hoje);
  const porDia=useMemo(()=>{
    const m=new Map<string,Item[]>(),por=(d:string,i:Item)=>m.set(d,[...m.get(d)??[],i]);
    for(const x of e)if(x.dia.startsWith(meses[0])&&x.valor>0)por(x.dia,{...x,espera:x.valor,tipo:"pago"});
    for(const v of doze)if(meses.includes(v.mes))por(diaDe(v.em),{conta:v.quem.conta,nome:v.quem.nome,plano:v.quem.plano,meio:v.quem.meio,valor:v.quem.centavos,espera:esperado(v,taxa),tipo:v.quem.plano!=="mensal"?"longo":v.quem.meio});
    return m;
  },[e,doze,taxa,meses[0]]);
  const dias=Array.from({length:diasNoMes(mes)},(_,i)=>mes+"-"+String(i+1).padStart(2,"0")),antes=(new Date(mes+"-01T12:00:00Z").getUTCDay()+6)%7;
  const itens=dias.flatMap(d=>porDia.get(d)??[]),valor=(l:Item[])=>somar(l.map(i=>i.valor)),espera=(l:Item[])=>Math.round(l.reduce((t,i)=>t+i.espera,0)),maior=Math.max(1,...dias.map(d=>espera(porDia.get(d)??[])));
  const pagos=itens.filter(i=>i.tipo==="pago"),cartao=itens.filter(i=>i.tipo!=="pago"&&i.meio==="cartao"),pix=itens.filter(i=>i.tipo!=="pago"&&i.meio!=="cartao"),doDia=porDia.get(dia)??[],pct=Math.round(100*taxa);
  const proximos=[...porDia.keys()].filter(d=>d>=hoje).sort().slice(0,5);
  const ir=(d:string)=>{abrir(d.slice(0,7));escolherDia(d)};
  return <div className="pn-quadro gx-painel gx-cal">
    <div className="pn-linha"><div className="pn-escolha" role="group" aria-label="Mês">{meses.map((m,i)=><button key={m} type="button" aria-pressed={m===mes} onClick={()=>ir(i?m+"-01":hoje)}>{nomeMes(m)}</button>)}</div>
      <div className="pn-escolha" role="group" aria-label="Quantos do Pix pagam de novo">{[30,50,60,70,80,90,100].map(t=><button key={t} type="button" aria-pressed={t===pct} onClick={()=>escolher(t/100)}>{t===30?"Pix 30%":t+"%"}</button>)}</div></div>
    <dl className="gx-mini">{mes===meses[0]&&<div><dt>Já entrou</dt><dd>{reais(valor(pagos))}</dd><dd>{numero(pagos.length)} pagamentos</dd></div>}<div><dt>Cartão agendado</dt><dd>{reais(valor(cartao))}</dd><dd>{numero(cartao.length)} cobranças</dd></div><div><dt>Pix, se todos pagarem</dt><dd>{reais(valor(pix))}</dd><dd>{numero(pix.length)} vencimentos</dd></div><div><dt>Total com {pct}% do Pix</dt><dd>{reais(espera(itens))}</dd><dd>se todos: {reais(valor(itens))}</dd></div></dl>
    <ul className="gx-legenda">{(Object.keys(nomes) as Item["tipo"][]).map(t=><li key={t}><i className={"gx-ficha-"+t}/>{nomes[t]}</li>)}</ul>
    <div className="gx-mes" role="group" aria-label={"Pagamentos de "+nomeMes(mes)}>{["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(s=><small key={s} aria-hidden="true">{s}</small>)}
      {dias.map((d,i)=>{const l=porDia.get(d)??[],v=espera(l),n=Number(d.slice(8));return <button key={d} type="button" aria-pressed={d===dia} aria-label={n+" de "+nomeMes(mes)+": "+(l.length?l.length+(l.length===1?" pagamento, ":" pagamentos, ")+reais(v):"nenhum pagamento")} className={(d===hoje?"hoje ":d<hoje?"passou ":"")+(l.length?"tem":"")} onClick={()=>escolherDia(d)}
        style={{gridColumnStart:i?undefined:antes+1,"--f":Math.round(8+28*v/maior)+"%"} as CSSProperties}><b>{n}</b><span>{l.slice(0,3).map((x,k)=><i key={k} className={"gx-ficha-"+x.tipo}>{iniciais(x.nome)}</i>)}{l.length>3&&<em>+{l.length-3}</em>}</span>{l.length>0&&<small>{enxuto(reais(v))}</small>}</button>})}</div>
    <div className="gx-do-dia" aria-live="polite"><h3>{diaPorExtenso(dia)}</h3><p className="pn-mudo">{doDia.length?(doDia.length===1?"1 pagamento":doDia.length+" pagamentos")+", "+reais(espera(doDia)):"Ninguém paga neste dia."}</p>
      <ul>{doDia.map((x,i)=><li key={i}><a href={linkDaPessoa(x.conta)}><i className={"gx-ficha-"+x.tipo} aria-hidden="true">{iniciais(x.nome)}</i><span>{x.nome}<small>{x.plano?nomesPlanos[x.plano]:"Plano não informado"}, {x.meio==="cartao"?"cartão":"Pix"}</small></span><Selo tom={x.tipo==="pago"?"ok":x.meio==="cartao"?"neutro":"aviso"}>{x.tipo==="pago"?"Pago":x.meio==="cartao"?"Renova sozinho":"Precisa pagar"}</Selo><strong>{reais(x.valor)}</strong></a></li>)}</ul></div>
    {proximos.length>0&&<><h3>Próximos dias com pagamento</h3><ol className="gx-proximos">{proximos.map(d=>{const l=porDia.get(d)!;return <li key={d}><button type="button" onClick={()=>ir(d)}><b>{d===hoje?"Hoje":curto(d)}</b><span>{l.slice(0,2).map(x=>x.nome.split(" ")[0]).join(", ")}{l.length>2&&" e mais "+(l.length-2)}</span><strong>{enxuto(reais(espera(l)))}</strong></button></li>})}</ol></>}
  </div>;
}
