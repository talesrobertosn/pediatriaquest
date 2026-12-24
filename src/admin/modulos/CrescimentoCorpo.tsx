import {useMemo,useState,type ReactNode} from "react";
import {Download} from "lucide-react";
import {numero} from "../indicadores";
import {baixar,taxa,type Pessoa} from "../pessoas";
import {linkDaPessoa} from "../rotas";
import {agrupar,comAcesso,type Escala} from "../dados/calculos";
import {marcos,chaveDe,chaves,coortesDeCompra,eventosDe,inicioDoDia,janelas,mediana,parte,retencaoPorTipo,serie,UM_DIA,type Evento} from "../dados/negocio";
import {andar,curto,dataHora,diaDe,mesDe,nomeMes,nomeMesCurto} from "../dados/tempo";
import {usarFonte} from "../dados/usarFonte";
import {usarNegocio,type Negocio} from "../dados/usarNegocio";
import {Barras} from "../ui/graficos";
import {ComFonte,Escolha,Faixa,Mostrar,Quadro,Vazio} from "../ui/kit";
import {Linhas,Torres,Variacao,type Torre} from "../ui/serie";
import {Anotacoes,ForaDoPublico,Repetidas} from "./CrescimentoBase";
import {FaixaMetas} from "./FaixaMetas";
import {SemanaTipica} from "./SemanaTipica";
import "../crescer.css";

/** Crescimento, com as seções e os gráficos do Orto (modulos/Crescimento, crescimentoHub, PulsoCrescimento e qualidade). */
const secoes=[["movimento","Movimento"],["chegada","Do cadastro à compra"],["estudo","Estudo"],["continuam","Quem continua"],["semana","Semana típica"],["publico","Público"],["origem","De onde vêm"],["qualidade","Qualidade"]] as const;
export function Ancoras({itens}:{itens:readonly (readonly [string,string])[]}){
  const ir=(id:string)=>{const e=document.getElementById(id);e?.scrollIntoView({block:"start"});e?.focus({preventScroll:true})};
  return <nav className="cm-ancoras" aria-label="Partes desta tela">{itens.map(([id,nome])=><button type="button" key={id} onClick={()=>ir(id)}>{nome}</button>)}</nav>;
}
export function Secao({id,titulo,texto,acoes,children}:{id:string;titulo:string;texto?:ReactNode;acoes?:ReactNode;children:ReactNode}){
  return <section id={id} tabIndex={-1} className="cm-parte" aria-labelledby={id+"-t"}><header className="cm-titulo"><div><h2 id={id+"-t"}>{titulo}</h2>{texto&&<p>{texto}</p>}</div>{acoes}</header>{children}</section>;
}
export default function CrescimentoCorpo(){
  return <Mostrar vista={dividir(usarNegocio())}>{n=>n.publico.length?<Tudo n={n}/>:<Vazio titulo="Ainda não há contas de estudantes."/>}</Mostrar>;
}
/** O mesmo formato das leituras, para usar o cuidado comum de carregando, falha e restrito. */
export const dividir=(n:ReturnType<typeof usarNegocio>)=>n.estado==="pronto"?{estado:"pronto" as const,dados:n}:n;

function Tudo({n}:{n:Negocio}){
  return <>
    <Ancoras itens={secoes}/>
    {n.foraFalhou&&<Faixa tom="aviso" titulo="As marcações não carregaram">Os números abaixo contam todas as contas de estudantes, até as que você tirou do público.</Faixa>}
    <Movimento n={n}/>
    <FaixaMetas n={n} quais={["cadastros","assinaturas"]}/>
    <Chegada n={n}/>
    <Estudo n={n}/>
    <Continuam n={n}/>
    <Secao id="semana" titulo="A semana típica e os horários" texto="A média de cada dia da semana e a grade de dia e hora. Hoje fica de fora das médias, porque ainda não acabou."><SemanaTipica n={n} grade/></Secao>
    <Publico n={n}/>
    <Origem/>
    <Secao id="qualidade" titulo="Qualidade dos dados" texto="Contas que não são do público e possíveis contas repetidas. Nada é apagado nem juntado."><ForaDoPublico n={n}/><Repetidas n={n}/></Secao>
  </>;
}

const periodos=[["dia","Hoje","ontem até esta hora"],["semana","Nesta semana","semana passada até agora"],["mes","Neste mês","mês passado até o mesmo dia"]] as const;
const quantos={dia:30,semana:12,mes:12},nomeEscala={dia:"dia",semana:"semana",mes:"mês"};
export const rotulos=(chave:string,escala:Escala)=>escala==="mes"?{curto:nomeMesCurto(chave),longo:nomeMes(chave)}:{curto:curto(chave),longo:escala==="semana"?"Semana de "+curto(chave)+" a "+curto(andar(chave,6)):new Date(chave+"T12:00:00Z").toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit",timeZone:"UTC"})};

function Movimento({n}:{n:Negocio}){
  const [escala,mudar]=useState<Escala>("dia"),[aberto,abrir]=useState<{titulo:string;eventos:Evento[]}|null>(null);
  const metas=usarFonte("metas"),agora=Date.now();
  const eventos=useMemo(()=>eventosDe(n.publico,n.compras),[n]);
  const linhas=[{tipo:"cadastro",nome:"Cadastros",cor:"agua"},...(n.compras?[{tipo:"nova",nome:"Assinantes novos",cor:"castanho"}] as const:[])] as const;
  const no=(tipo:string,de:number,ate:number)=>eventos.filter(e=>e.tipo===tipo&&e.em>=de&&e.em<ate);
  const compraram=new Set(eventos.filter(e=>e.tipo==="nova").map(e=>e.conta)),semana=n.publico.filter(p=>p.semana>0).length;
  // No mês, a série começa quando o site começou, sem uma fila de zeros à esquerda.
  const pontos=serie(eventos,escala,quantos[escala],agora),primeiro=escala==="dia"?0:pontos.findIndex(p=>p.cadastro||p.nova),vistos=pontos.slice(Math.min(Math.max(0,primeiro),pontos.length-3));
  const torres=(tipo:"cadastro"|"nova"):Torre[]=>vistos.map((p,i)=>{
    const notas=n.anotacoes.filter(a=>chaveDe(inicioDoDia(a.dia),escala)===p.chave).map(a=>a.texto).join(". ");
    const meta=escala==="mes"&&metas.estado==="pronto"?metas.dados.find(m=>m.mes===p.chave)?.[tipo==="cadastro"?"cadastros":"assinaturas"]:null;
    return {...rotulos(p.chave,escala),partes:[p[tipo]],parcial:i===vistos.length-1,meta:meta??undefined,nota:notas?"Anotação: "+notas:undefined};
  });
  return <Secao id="movimento" titulo="Quem chegou e quem assinou" texto="Contas de estudantes, sem a equipe. A comparação usa o mesmo trecho do período anterior. Toque em um número para ver as pessoas.">
    <Quadro titulo="Hoje, na semana e no mês">
      <div role="table" aria-label="Cadastros e assinantes novos por período">
        <div className="cm-linha cabo" role="row"><span role="columnheader">Movimento</span>{periodos.map(([id,nome])=><span key={id} role="columnheader">{nome}</span>)}</div>
        {linhas.map(l=><div key={l.tipo} className="cm-linha" role="row"><span role="rowheader" className="cm-nome"><i className={"cm-cor cm-"+l.cor} aria-hidden="true"/>{l.nome}</span>
          {periodos.map(([id,nome,contra])=>{
            const j=janelas(id,agora),atuais=no(l.tipo,j.inicio,j.fim+1),antes=no(l.tipo,j.anterior,j.ateAnterior).length,maior=Math.max(1,atuais.length,antes);
            return <span key={id} role="cell" className="cm-cel"><button type="button" className="cm-num" aria-label={`${l.nome}, ${nome.toLowerCase()}: ${atuais.length}. Ver pessoas`} onClick={()=>abrir({titulo:l.nome+", "+nome.toLowerCase(),eventos:atuais})}>{numero(atuais.length)}</button>
              <Variacao atual={atuais.length} antes={antes}/><span className="cm-duas" aria-hidden="true"><i className={"cm-"+l.cor} style={{width:100*atuais.length/maior+"%"}}/><i className="cm-claro" style={{width:100*antes/maior+"%"}}/></span><small>contra {numero(antes)}, {contra}</small></span>;
          })}</div>)}
        {n.compras&&<div className="cm-linha" role="row"><span role="rowheader" className="cm-nome"><i className="cm-cor cm-azul" aria-hidden="true"/>Já assinaram, entre os cadastros</span>
          {periodos.map(([id])=>{const c=no("cadastro",janelas(id,agora).inicio,agora+1),p=c.filter(e=>compraram.has(e.conta)).length;return <span key={id} role="cell" className="cm-cel"><b className="cm-num">{parte(p,c.length)}</b><small>{numero(p)} de {numero(c.length)}</small></span>})}</div>}
      </div>
      {aberto&&<div className="cm-pessoas"><div className="pn-linha"><h3>{aberto.titulo}: {numero(aberto.eventos.length)}</h3><button type="button" className="pn-botao contorno" onClick={()=>abrir(null)}>Fechar</button></div>
        <ListaPessoas eventos={aberto.eventos} pessoas={n.publico}/></div>}
      <dl className="cm-hoje" style={{"--n":n.compras?3:2} as React.CSSProperties}>
        <div><dt>Estudantes desde o começo</dt><dd>{numero(n.publico.length)}</dd><dd>sem a equipe e sem quem está fora do público</dd></div>
        {n.compras&&<div><dt>Já assinaram</dt><dd>{numero(compraram.size)}</dd><dd>{parte(compraram.size,n.publico.length)} das contas</dd></div>}
        <div><dt>Estudaram nos últimos 7 dias</dt><dd>{numero(semana)}</dd><dd>{parte(semana,n.publico.length)} das contas</dd></div>
      </dl>
    </Quadro>
    <div className="cm-titulo"><div><h3>Por {nomeEscala[escala]}</h3><p>O último período ainda está em andamento.{escala==="mes"?" O traço é a meta do mês, quando você definiu uma.":""}</p></div>
      <Escolha rotulo="Escala dos gráficos" valor={escala} mudar={mudar} opcoes={[["dia","Dia"],["semana","Semana"],["mes","Mês"]]}/></div>
    <div className={n.compras?"pn-duas":"pn-pilha"}>
      <Quadro titulo={"Cadastros por "+nomeEscala[escala]}><Torres titulo={"Cadastros por "+nomeEscala[escala]} pontos={torres("cadastro")} series={[{nome:"Cadastros",cor:"agua"}]}/></Quadro>
      {n.compras&&<Quadro titulo={"Assinantes novos por "+nomeEscala[escala]}><Torres titulo={"Assinantes novos por "+nomeEscala[escala]} pontos={torres("nova")} series={[{nome:"Assinantes novos",cor:"castanho"}]}/></Quadro>}
    </div>
    <details className="cm-mais"><summary>De perto: hora a hora, média de 7 dias, calendário e histórico</summary><div><DePerto n={n} eventos={eventos}/></div></details>
    <Anotacoes/>
  </Secao>;
}
function ListaPessoas({eventos,pessoas}:{eventos:Evento[];pessoas:Pessoa[]}){
  const por=new Map(pessoas.map(p=>[p.id,p]));
  if(!eventos.length)return <p className="cm-nota">Ninguém neste período ainda.</p>;
  return <ul>{[...eventos].sort((a,b)=>b.em-a.em).map((e,i)=>{const p=por.get(e.conta);return <li key={i}><a href={linkDaPessoa(e.conta)}>{p?.nome||p?.email||"Nome não informado"}<small>{dataHora(e.em)}{p?.etapa?", "+p.etapa:""}</small></a></li>})}</ul>;
}
type Tipo="cadastro"|"nova";
function DePerto({n,eventos}:{n:Negocio;eventos:Evento[]}){
  const [tipo,mudar]=useState<Tipo>("cadastro"),agora=Date.now(),hoje=diaDe(agora);
  const doTipo=eventos.filter(e=>e.tipo===tipo),nome=tipo==="cadastro"?"Cadastros":"Assinantes novos";
  const ate=(dia:string,hora:number)=>{const i=inicioDoDia(dia);return doTipo.filter(e=>e.em>=i&&e.em<i+hora*3600000).length};
  const horaAtual=Math.ceil((agora-inicioDoDia(hoje))/3600000),diario=serie(eventos,"dia",97,agora),dias=diario.slice(-91),maior=Math.max(1,...dias.map(d=>d[tipo]));
  const medias=diario.map((_,i)=>i<6?null:diario.slice(i-6,i+1).reduce((t,d)=>t+d[tipo],0)/7);
  const nota=(dia:string)=>n.anotacoes.filter(a=>a.dia===dia).map(a=>a.texto).join(". ")||undefined;
  const historico=chaves("mes",12,agora).map(m=>({mes:m,...Object.fromEntries((["cadastro","nova","renovacao","volta"] as const).map(t=>[t,eventos.filter(e=>e.tipo===t&&mesDe(e.em)===m).length])) as Record<Evento["tipo"],number>})).reverse();
  return <>
    {n.compras&&<Escolha rotulo="O que ver de perto" valor={tipo} mudar={mudar} opcoes={[["cadastro","Cadastros"],["nova","Assinantes novos"]]}/>}
    <div className="pn-duas">
      <div><h3>{nome} de hoje, hora a hora</h3><p className="cm-nota">Quanto já se somou em cada hora, contra ontem e o mesmo dia da semana passada.</p>
        <Linhas titulo={nome+" acumulados por hora"} altura={210} series={[{nome:"Hoje"},{nome:"Ontem",tracejada:true},{nome:"Semana passada",tracejada:true}]}
          pontos={Array.from({length:24},(_,h)=>({rotulo:h+1+"h",valores:[h<horaAtual?ate(hoje,h+1):null,ate(andar(hoje,-1),h+1),ate(andar(hoje,-7),h+1)]}))}/></div>
      <div><h3>A tendência, sem o sobe e desce de cada dia</h3><p className="cm-nota">A média de sete dias suaviza os picos. A linha vertical marca um dia com anotação.</p>
        <Linhas titulo={nome+" por dia e média de sete dias"} altura={210} formato={v=>v.toLocaleString("pt-BR",{maximumFractionDigits:1})} series={[{nome:"No dia",cor:"claro"},{nome:"Média de 7 dias",cor:"agua"}]}
          pontos={diario.slice(-60).map((d,i)=>({rotulo:curto(d.chave),valores:[d[tipo],medias[i+diario.length-60]],nota:nota(d.chave)}))}/></div>
      <div><h3>91 dias de movimento</h3><p className="cm-nota">Cada coluna reúne sete dias, do mais antigo ao mais novo. Mais forte é mais movimento.</p>
        <div className="cm-calendario" role="img" aria-label={nome+" nos últimos 91 dias. Os números estão no gráfico ao lado, em Ver dados."}>{dias.map(d=><span key={d.chave} title={curto(d.chave)+": "+d[tipo]} className={d[tipo]>maior*.6?"forte":""} style={{"--f":Math.round(100*d[tipo]/maior)+"%"} as React.CSSProperties}>{d[tipo]||""}</span>)}</div></div>
      <div><div className="pn-linha"><h3>Mês a mês</h3><button type="button" className="pn-botao contorno" onClick={()=>baixar("crescimento-por-mes",[["Mês","Cadastros",...(n.compras?["Assinantes novos","Renovações","Voltaram a pagar"]:[])],...historico.map(h=>[h.mes,h.cadastro,...(n.compras?[h.nova,h.renovacao,h.volta]:[])])])}><Download size={16} aria-hidden="true"/>Baixar CSV</button></div>
        <div className="pn-rolagem" tabIndex={0} role="region" aria-label="Movimento por mês"><table className="cm-tabela"><thead><tr><th scope="col">Mês</th><th scope="col">Cadastros</th>{n.compras&&<><th scope="col">Novos</th><th scope="col">Renovaram</th><th scope="col">Voltaram</th></>}</tr></thead>
          <tbody>{historico.filter((h,i)=>!i||h.cadastro||h.nova||h.renovacao||h.volta).map(h=><tr key={h.mes}><th scope="row">{nomeMesCurto(h.mes)}</th><td>{numero(h.cadastro)}</td>{n.compras&&<><td>{numero(h.nova)}</td><td>{numero(h.renovacao)}</td><td>{numero(h.volta)}</td></>}</tr>)}</tbody></table></div></div>
    </div>
  </>;
}

function Chegada({n}:{n:Negocio}){
  const coortes=useMemo(()=>coortesDeCompra(n.publico,n.compras,n.jornada),[n]),soma=(f:(c:typeof coortes[number])=>number)=>coortes.reduce((t,c)=>t+f(c),0),total=n.publico.length;
  const confirmadas=n.publico.filter(p=>p.confirmado).length,criado=new Map(n.publico.map(p=>[p.id,Date.parse(p.cadastro)]));
  const horas=mediana((n.jornada?.contas??[]).flatMap(c=>c.primeira&&criado.has(c.conta)?[Math.max(0,(Date.parse(c.primeira)-criado.get(c.conta)!)/3600000)]:[])),dias=mediana(coortes.flatMap(c=>c.tempos));
  const etapas:[string,number][]=[["Criaram a conta",total],["Confirmaram o e-mail",confirmadas],["Começaram a estudar",soma(c=>c.comecaram)],["Fizeram 10 questões",soma(c=>c.dez)],...(n.compras?[["Já assinaram",soma(c=>c.compraram)] as [string,number]]:[])];
  return <Secao id="chegada" titulo="Do cadastro à compra" texto="As mesmas pessoas do começo ao fim. A porcentagem é sempre sobre as contas criadas.">
    <Quadro titulo="O que acontece depois do cadastro">
      <ol className="cm-etapas" style={{gridTemplateColumns:`repeat(auto-fit,minmax(min(100%,130px),1fr))`}}>{etapas.map(([nome,v])=><li key={nome}><span>{nome}</span><b>{numero(v)}</b><span className="cm-barra" aria-hidden="true"><i style={{width:100*v/total+"%"}}/></span><small>{parte(v,total)} das contas</small></li>)}</ol>
      {(horas!==null||dias!==null)&&<dl className="cm-hoje" style={{"--n":2,marginTop:16} as React.CSSProperties}>
        {horas!==null&&<div><dt>Até a primeira questão</dt><dd>{horas<1?Math.round(horas*60)+" min":Math.round(horas)+" h"}</dd><dd>metade das pessoas levou menos do que isso</dd></div>}
        {dias!==null&&<div><dt>Até a primeira compra</dt><dd>{dias<1?"Menos de 1 dia":Math.round(dias)+(Math.round(dias)===1?" dia":" dias")}</dd><dd>entre quem já assinou</dd></div>}</dl>}
    </Quadro>
    <Quadro titulo="O destino de cada mês de cadastro" descricao={n.compras?"A compra em 7, 14 e 30 dias só conta quem já teve esse tempo inteiro.":undefined}
      acoes={<button type="button" className="pn-botao contorno" onClick={()=>baixar("meses-de-cadastro",[["Mês","Cadastros","Começaram","10 questões",...(n.compras?["Assinaram","Em 7 dias","Com 7 dias de conta","Em 14 dias","Com 14 dias de conta","Em 30 dias","Com 30 dias de conta"]:[])],...coortes.map(c=>[c.mes,c.pessoas,c.comecaram,c.dez,...(n.compras?[c.compraram,...c.janelas.flatMap(j=>[j.pagaram,j.elegiveis])]:[])])])}><Download size={16} aria-hidden="true"/>Baixar CSV</button>}>
      <div className="pn-rolagem" tabIndex={0} role="region" aria-label="Meses de cadastro"><table className="cm-tabela"><thead><tr><th scope="col">Mês</th><th scope="col">Cadastros</th><th scope="col">Começaram</th><th scope="col">10 questões</th>{n.compras&&<><th scope="col">Assinaram</th>{[7,14,30].map(d=><th key={d} scope="col">Em {d} dias</th>)}</>}</tr></thead>
        <tbody>{coortes.map(c=><tr key={c.mes}><th scope="row">{nomeMes(c.mes)}</th><td>{numero(c.pessoas)}</td><td>{numero(c.comecaram)}<small>{parte(c.comecaram,c.pessoas)}</small></td><td>{numero(c.dez)}<small>{parte(c.dez,c.pessoas)}</small></td>
          {n.compras&&<><td>{numero(c.compraram)}<small>{parte(c.compraram,c.pessoas)}</small></td>{c.janelas.map(j=><td key={j.dias}>{j.elegiveis?parte(j.pagaram,j.elegiveis):"Ainda não"}<small>{j.elegiveis?numero(j.pagaram)+" de "+numero(j.elegiveis):"sem "+j.dias+" dias"}</small></td>)}</>}</tr>)}</tbody></table></div>
    </Quadro>
  </Secao>;
}

function Estudo({n}:{n:Negocio}){
  const [janela,mudar]=useState<"30"|"90">("30"),dias=n.jornada?.dias.slice(-Number(janela))??[];
  const torres=(f:(d:typeof dias[number])=>number):Torre[]=>dias.map((d,i)=>({...rotulos(d.dia,"dia"),partes:[f(d)],parcial:i===dias.length-1}));
  return <Secao id="estudo" titulo="Estudo no dia a dia" texto="Pessoas diferentes que estudaram e questões respondidas em cada dia." acoes={n.jornada&&<Escolha rotulo="Janela do estudo" valor={janela} mudar={mudar} opcoes={[["30","30 dias"],["90","90 dias"]]}/>}>
    {n.jornada&&<div className="pn-duas"><Quadro titulo="Pessoas que estudaram"><Torres titulo="Pessoas que estudaram por dia" pontos={torres(d=>d.pessoas)} series={[{nome:"Pessoas",cor:"agua"}]}/></Quadro>
      <Quadro titulo="Questões respondidas"><Torres titulo="Questões respondidas por dia" pontos={torres(d=>d.respostas)} series={[{nome:"Questões",cor:"azul"}]}/></Quadro></div>}
    <ComFonte fonte="dias">{l=><Quadro titulo="Entradas na conta" descricao="Contas que fizeram login no dia, com a equipe. Entradas antigas podem faltar depois que a sessão termina.">
      <Torres titulo="Entradas por dia" altura={190} pontos={l.map((d,i)=>({...rotulos(d.dia,"dia"),partes:[d.acessos],parcial:i===l.length-1}))} series={[{nome:"Contas",cor:"claro"}]}/></Quadro>}</ComFonte>
  </Secao>;
}

const calor=(f:number)=>({"--f":Math.round(8+f*42)+"%"}) as React.CSSProperties;
function Continuam({n}:{n:Negocio}){
  const [desde,mudar]=useState<"cadastro"|"compra">("cadastro"),grupos=useMemo(()=>retencaoPorTipo(n.publico,n.compras,n.assinantes,desde),[n,desde]);
  const total=n.publico.length,cartoes=n.jornada&&new Set(n.jornada.contas.filter(c=>c.cartoes>0).map(c=>c.conta)),quantas=(f:(p:Pessoa)=>boolean)=>n.publico.filter(f).length;
  return <Secao id="continuam" titulo="Quem continua" texto="Atividade é o último sinal de estudo que ficou registrado em cada conta.">
    <Quadro titulo="Depois de 7, 14, 30, 60 e 90 dias" descricao="Das contas com pelo menos esse tempo, quantas tiveram atividade naquele dia ou depois."
      acoes={n.compras&&<Escolha rotulo="Contar a partir de" valor={desde} mudar={mudar} opcoes={[["cadastro","Desde o cadastro"],["compra","Desde a compra"]]}/>}>
      {grupos.length?<div className="pn-rolagem" tabIndex={0} role="region" aria-label="Quem continua por tipo de conta"><table className="cm-tabela"><thead><tr><th scope="col">Contas</th>{marcos.map(m=><th key={m} scope="col">{m} dias</th>)}</tr></thead>
        <tbody>{grupos.map(g=><tr key={g.tipo}><th scope="row">{g.tipo}<small>{numero(g.total)} contas</small></th>{g.marcos.map(m=>m.base?<td key={m.n} className="calor" style={calor(m.ficaram/m.base)}>{parte(m.ficaram,m.base)}<small>{numero(m.ficaram)} de {numero(m.base)}</small></td>:<td key={m.n}><small>Ainda não</small></td>)}</tr>)}</tbody></table></div>:<Vazio titulo="Ninguém assinou ainda.">A conta desde a compra começa com a primeira assinatura.</Vazio>}
    </Quadro>
    <div className="pn-duas larga">
      <ComFonte fonte="permanencia">{d=><Quadro titulo="Semana a semana" descricao="Cada linha é uma semana de cadastro. As colunas dizem que parte estudou de novo nas semanas seguintes.">
        {d.semanas.length?<div className="pn-rolagem" tabIndex={0} role="region" aria-label="Quem voltou por semana de cadastro"><table className="cm-tabela"><thead><tr><th scope="col">Semana</th><th scope="col">Contas</th>{d.semanas[0].voltaram.map((_,i)=><th key={i} scope="col">+{i+1}</th>)}</tr></thead>
          <tbody>{d.semanas.map(s=><tr key={s.inicio}><th scope="row">{curto(s.inicio)}</th><td>{numero(s.contas)}</td>{s.voltaram.map((v,i)=>v===null||!s.contas?<td key={i}/>:<td key={i} className="calor" style={calor(v/s.contas)} title={numero(v)+" de "+numero(s.contas)}>{parte(v,s.contas)}</td>)}</tr>)}</tbody></table></div>:<Vazio titulo="Ainda não há semanas completas."/>}</Quadro>}</ComFonte>
      <Quadro titulo="O que as contas já fizeram" descricao={"De "+numero(total)+" contas, desde o começo."}><Barras total={total} itens={[
        {nome:"Responderam uma questão",valor:quantas(p=>p.tentativas>0)},{nome:"Estudaram nesta semana",valor:quantas(p=>p.semana>0)},{nome:"Fizeram 50 questões",valor:quantas(p=>p.questoes>=50)},
        {nome:"Fizeram 100 questões",valor:quantas(p=>p.questoes>=100)},{nome:"Fizeram 500 questões",valor:quantas(p=>p.questoes>=500)},...(cartoes?[{nome:"Usaram os flashcards",valor:quantas(p=>cartoes.has(p.id))}]:[])]}/></Quadro>
    </div>
  </Secao>;
}

function Publico({n}:{n:Negocio}){
  const [quem,mudar]=useState<"todas"|"ativas">("todas"),lista=quem==="todas"?n.publico:n.publico.filter(p=>p.semana>0);
  const assinam=new Set((n.assinantes??[]).filter(a=>comAcesso(a)).map(a=>a.conta)),mes=Date.now()-30*UM_DIA,vago="Não informada";
  const linhas=agrupar(lista.map(p=>p.etapa),vago).map(({nome,valor})=>{
    const g=lista.filter(p=>(p.etapa?.trim()||vago)===nome),soma=(f:(p:Pessoa)=>number)=>g.reduce((t,p)=>t+f(p),0);
    return {nome,contas:valor,novas:g.filter(p=>Date.parse(p.cadastro)>mes).length,ativas:g.filter(p=>p.semana>0).length,questoes:Math.round(soma(p=>p.questoes)/valor),acerto:taxa(soma(p=>p.acertos),soma(p=>p.corrigidas)),assinam:g.filter(p=>assinam.has(p.id)).length};
  });
  const completos=lista.filter(p=>p.etapa&&p.prova).length;
  return <Secao id="publico" titulo="Quem são" texto={parte(completos,lista.length)+" das contas informaram a etapa e a prova."} acoes={<Escolha rotulo="Quem entra na conta" valor={quem} mudar={mudar} opcoes={[["todas","Todas as contas"],["ativas","Ativas na semana"]]}/>}>
    {lista.length?<><div className="pn-duas"><Quadro titulo="Etapa da formação"><Barras total={lista.length} itens={linhas.map(l=>({nome:l.nome,valor:l.contas}))}/></Quadro>
      <Quadro titulo="Prova que estão estudando"><Barras total={lista.length} itens={agrupar(lista.map(p=>p.prova),vago)}/></Quadro></div>
    <Quadro titulo="Cada etapa em detalhe" descricao="O acerto é o da primeira resposta, só nas questões com correção." acoes={<button type="button" className="pn-botao contorno" onClick={()=>baixar("etapas",[["Etapa","Contas","Novas em 30 dias","Ativas em 7 dias","Questões por conta","Acerto na primeira",...(n.assinantes?["Assinam"]:[])],...linhas.map(l=>[l.nome,l.contas,l.novas,l.ativas,l.questoes,l.acerto,...(n.assinantes?[l.assinam]:[])])])}><Download size={16} aria-hidden="true"/>Baixar CSV</button>}>
      <div className="pn-rolagem" tabIndex={0} role="region" aria-label="Detalhe por etapa"><table className="cm-tabela"><thead><tr>{["Etapa","Contas","Novas em 30 dias","Ativas em 7 dias","Questões por conta","Acerto",...(n.assinantes?["Assinam"]:[])].map(t=><th key={t} scope="col">{t}</th>)}</tr></thead>
        <tbody>{linhas.map(l=><tr key={l.nome}><th scope="row">{l.nome}</th><td>{numero(l.contas)}<small>{parte(l.contas,lista.length)}</small></td><td>{numero(l.novas)}</td><td>{numero(l.ativas)}<small>{parte(l.ativas,l.contas)}</small></td><td>{numero(l.questoes)}</td><td>{l.acerto}</td>{n.assinantes&&<td>{numero(l.assinam)}<small>{parte(l.assinam,l.contas)}</small></td>}</tr>)}</tbody></table></div></Quadro></>
    :<Vazio titulo="Ninguém estudou nos últimos 7 dias."/>}
  </Secao>;
}
function Origem(){
  return <Secao id="origem" titulo="De onde vêm">
    <ComFonte fonte="permanencia">{d=><Quadro titulo="Cadastros por origem">{d.origens.length?<Barras itens={d.origens.map(o=>({nome:o.origem,valor:o.contas}))} total={d.origens.reduce((t,o)=>t+o.contas,0)}/>
      :<Vazio titulo="Nenhuma conta tem origem registrada">O cadastro do Ped Questões não guarda por qual link a pessoa chegou, e este painel não adivinha. Para medir uma campanha, escreva o dia dela nas anotações e compare o movimento antes e depois.</Vazio>}</Quadro>}</ComFonte>
  </Secao>;
}
