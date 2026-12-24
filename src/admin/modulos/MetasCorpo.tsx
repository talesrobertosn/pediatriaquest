import {useMemo,useState} from "react";
import {ArrowDown,Check,Flag,TriangleAlert} from "lucide-react";
import {numero} from "../indicadores";
import {ehPlano,nomesPlanos,reais} from "../dados/dinheiro";
import {alvos,inicioDoMes,nomeSituacao,ordemAlvos,realizado,renovacaoPix,semanasDoMes,situacao,tiposDeReceita,UM_DIA,type Alvo,type MetaMes,type Projecao,type Realizado} from "../dados/negocio";
import {andarMes,curto,diaDe,mesDe,nomeMes,nomeMesCurto} from "../dados/tempo";
import {usarFonte,usarGravar} from "../dados/usarFonte";
import {usarNegocio,type Negocio} from "../dados/usarNegocio";
import {Barras} from "../ui/graficos";
import {usarConfirmacao} from "../ui/Confirmar";
import {Escolha,Mostrar,Quadro,Selo,Vazio} from "../ui/kit";
import {Linhas,Torres} from "../ui/serie";
import {Ancoras,Secao,dividir} from "./CrescimentoCorpo";
import {escrever,projecaoDe,taxaDoPix,tom} from "./FaixaMetas";
import {SemanaTipica} from "./SemanaTipica";
import {Simulador} from "./Simulador";
import "../crescer.css";

/** Metas, com os quadros do Orto (modulos/Metas.tsx). A meta é a que a equipe escreveu; nada nasce preenchido. */
type Mes={mes:string;meta:MetaMes|undefined;real:Realizado};
export const soMes=(mes:string)=>nomeMes(mes).split(" ")[0];
const maiuscula=(t:string)=>t[0].toUpperCase()+t.slice(1);
const quebrado=(v:number)=>v.toLocaleString("pt-BR",{maximumFractionDigits:1});
export default function MetasCorpo(){
  const metas=usarFonte("metas"),negocio=usarNegocio();
  return <Mostrar vista={dividir(negocio)}>{n=>metas.estado==="carregando"?null:<Tudo n={n} metas={metas.estado==="pronto"?metas.dados:null}/>}</Mostrar>;
}
function Tudo({n,metas}:{n:Negocio;metas:MetaMes[]|null}){
  const atual=mesDe(Date.now()),projecao=useMemo(()=>projecaoDe(n),[n]);
  const quais=n.compras?ordemAlvos:ordemAlvos.slice(0,1);
  const meses=useMemo<Mes[]>(()=>{
    // O plano começa na primeira meta escrita e sempre alcança doze meses para a frente.
    const inicio=metas?.[0]&&metas[0].mes<atual?metas[0].mes:atual,fim=andarMes(atual,11),lista:Mes[]=[];
    for(let mes=inicio<andarMes(atual,-11)?andarMes(atual,-11):inicio;mes<=fim;mes=andarMes(mes,1))lista.push({mes,meta:metas?.find(m=>m.mes===mes),real:realizado(mes,n.publico,n.compras??[])});
    return lista;
  },[n,metas,atual]);
  const {meta,real}=meses.find(m=>m.mes===atual)!;
  return <>
    <Ancoras itens={[["objetivos","Objetivos do mês"],["semanas","Semana a semana"],["caminho","Caminho do mês"],["dias","Cada dia"],["plano","Plano de 12 meses"],...(n.compras?[["futuro","Simulador"],["receitas","Tipos de receita"]] as const:[]),...(metas?[["editar","Mudar as metas"]] as const:[])]}/>
    <Diagnostico n={n} mes={atual} meta={meta} p={projecao} quais={quais}/>
    <Secao id="objetivos" titulo={"Os objetivos de "+soMes(atual)} texto="Meta é o alvo que você escolheu. Feito é o que aconteceu. Projeção é o que o ritmo de agora indica para o fim do mês.">
      <div className="cm-objetivos">{quais.map(k=><Objetivo key={k} k={k} meta={meta?.[k]??null} feito={real[k]} p={projecao}/>)}</div></Secao>
    <Semanas n={n} mes={atual} meta={meta} real={real} p={projecao} quais={quais.filter(k=>alvos[k].acumula)}/>
    <Caminho n={n} mes={atual} meta={meta} real={real} p={projecao} quais={quais.filter(k=>alvos[k].acumula)}/>
    <Secao id="dias" titulo="O que esperar de cada dia da semana" texto="Serve para saber se hoje está normal, fraco ou forte."><SemanaTipica n={n}/></Secao>
    <Plano meses={meses} atual={atual} p={projecao} quais={quais}/>
    {n.compras&&<Simulador n={n} metas={metas}/>}
    {n.compras&&<Receitas n={n} atual={atual}/>}
    {metas&&<Editor meses={meses.filter(m=>m.mes>=atual)} quais={quais}/>}
    <details className="cm-mais"><summary>Como estes números são calculados</summary><div className="cm-nota">
      <p><b>Projeção.</b> A média por dia do mês até agora, repetida nos dias que faltam. A faixa ao lado mostra o quanto uma contagem assim costuma variar. Com menos de sete dias ou menos de cinco cadastros e assinaturas, a tela avisa que é cedo.</p>
      <p><b>Dinheiro.</b> O que já entrou, mais as renovações que vencem até o fim do mês, mais as compras novas esperadas pelo valor médio das compras novas deste mês. Cartão que renova entra inteiro. Pix entra pela parte de quem costuma pagar de novo: {Math.round(100*taxaDoPix(n))}%{renovacaoPix(n.compras??[])===null?", uma suposição até haver cinco casos medidos":", medida nas assinaturas que já venceram"}.</p>
      <p><b>Situação.</b> Alcança a meta quando a projeção chega a ela. Perto quando chega a 90%. Abaixo quando fica menor do que isso. A meta nunca entra na conta da projeção.</p></div></details>
  </>;
}

function Diagnostico({n,mes,meta,p,quais}:{n:Negocio;mes:string;meta?:MetaMes;p:Projecao;quais:Alvo[]}){
  const itens=quais.filter(k=>alvos[k].acumula&&meta?.[k]).map(k=>({k,r:p[k].centro/meta![k]!}));
  const agora=Date.now(),desde=(dias:number)=>n.publico.filter(c=>Date.parse(c.cadastro)>agora-dias*UM_DIA).length,semana=desde(7),antes=desde(14)-semana,parado=desde(2)===0;
  const s=itens.length?situacao(Math.min(...itens.map(i=>i.r)),1):null,nome=maiuscula(soMes(mes));
  const titulo=parado?"Nenhum cadastro nos últimos dois dias. Vale reforçar a divulgação.":s===null?"Você ainda não definiu metas para "+soMes(mes)+".":s==="acima"?`No ritmo de agora, ${soMes(mes)} alcança ${itens.length>1?"todas as metas":"a meta"}.`:s==="proximo"?nome+" está perto das metas, mas ainda não chega lá.":nome+" está abaixo do ritmo das metas.";
  const Icone=parado||s==="abaixo"?ArrowDown:s==="proximo"?TriangleAlert:s==="acima"?Check:Flag;
  return <section className={"cm-diagnostico "+(parado?"abaixo":s??"")} aria-label="Como o mês está"><span aria-hidden="true"><Icone size={24}/></span><div><h2>{titulo}</h2>
    <p>{itens.length>0&&<>Projeção sobre a meta: {itens.map((i,x)=><span key={i.k}>{x?", ":""}{alvos[i.k].curto.toLowerCase()} <b>{Math.round(100*i.r)}%</b></span>)}. </>}Cadastros nos últimos 7 dias: <b>{numero(semana)}</b>, {semana>antes?numero(semana-antes)+" a mais":semana<antes?numero(antes-semana)+" a menos":"o mesmo"} que nos 7 anteriores.{p.cedo?" Ainda é cedo no mês: a projeção pode mudar bastante.":""}</p></div></section>;
}
function Objetivo({k,meta,feito,p}:{k:Alvo;meta:number|null;feito:number;p:Projecao}){
  const f=escrever(k),pr=p[k],a=alvos[k],escala=Math.max(meta??0,pr.centro,feito,1)*1.04,falta=Math.max(0,(meta??0)-feito),restam=Math.max(1,p.restam),porDia=(v:number)=>a.dinheiro?f(v):quebrado(v),s=meta?situacao(pr.centro,meta):null;
  return <article><header><h3>{a.nome}</h3>{s?<Selo tom={tom[s]}>{nomeSituacao[s]}</Selo>:<Selo>Sem meta</Selo>}</header>
    <p><b>{f(feito)}</b>{meta?<> de {f(meta)}, {Math.round(100*feito/meta)}%</>:a.acumula?" até agora":" agora"}</p>
    <span className={"cm-barra cm-"+(a.dinheiro?"castanho":"agua")} role="img" aria-label={`Feito ${f(feito)}, projeção ${f(pr.centro)}${meta?", meta "+f(meta):""}`}><i className="cm-previsto" style={{width:100*pr.centro/escala+"%"}}/><i style={{width:100*feito/escala+"%"}}/>{!!meta&&<em style={{left:100*meta/escala+"%"}}/>}</span>
    <dl>{!!meta&&a.acumula&&<><div><dt>Falta</dt><dd>{falta?f(falta):"Meta alcançada"}</dd></div><div><dt>Precisa por dia</dt><dd>{falta?porDia(falta/restam):"Nada"}<small>hoje a média é {porDia(feito/Math.max(1,p.passados))}</small></dd></div>
      <div><dt>Esperado até hoje</dt><dd>{f(meta*p.passados/p.total)}</dd></div></>}
      <div><dt>Projeção do mês</dt><dd>{f(pr.centro)}<small>de {f(pr.baixo)} a {f(pr.alto)}</small></dd></div></dl>
    <p className="cm-nota">{a.explica}</p></article>;
}
/** O que cada objetivo somou entre dois instantes. */
const entre=(n:Negocio,k:Alvo,de:number,ate:number)=>k==="cadastros"?n.publico.filter(p=>{const t=Date.parse(p.cadastro);return t>=de&&t<ate}).length
  :(n.compras??[]).filter(c=>c.em>=de&&c.em<ate&&(k==="recebido"||c.tipo==="nova")).reduce((t,c)=>t+(k==="recebido"?c.centavos:1),0);
function Semanas({n,mes,meta,real,p,quais}:{n:Negocio;mes:string;meta?:MetaMes;real:Realizado;p:Projecao;quais:Alvo[]}){
  const agora=Date.now(),semanas=semanasDoMes(mes,agora),atual=semanas.find(s=>s.estado==="atual"),restam=semanas.filter(s=>s.estado==="futura").reduce((t,s)=>t+s.ate-s.de+1,0)+(atual?(atual.fim-agora)/UM_DIA:0);
  const estado={passada:"fechada",atual:"esta semana",futura:"ainda vem"};
  return <Secao id="semanas" titulo="Semana a semana" texto="As semanas contam do dia 1º. Verde alcançou a parte da meta, amarelo chegou a 90% e vermelho ficou abaixo. Nas que ainda vêm, o número é quanto falta fazer para fechar a meta.">
    <Quadro titulo={"As semanas de "+soMes(mes)}><div className="cm-semanas" style={{"--n":semanas.length} as React.CSSProperties}>
      <span className="topo"/>{semanas.map(s=><span key={s.de} className="topo"><b>Dias {s.de} a {s.ate}</b>{estado[s.estado]}</span>)}
      {quais.map(k=>{const alvo=meta?.[k]??0,f=escrever(k),falta=Math.max(0,alvo-real[k]);return [<span key={k} className="nome">{alvos[k].nome}<small>{alvo?"meta "+f(alvo)+", ":""}feito {f(real[k])}</small></span>,
        ...semanas.map(s=>{
          const dias=s.ate-s.de+1,parte=alvo*dias/p.total,rotulo=<small className="dias">Dias {s.de} a {s.ate}</small>;
          if(s.estado==="futura")return <span key={k+s.de} className="cm-sem futura">{rotulo}{alvo?<><b>{falta?f(falta*dias/restam):"Pronto"}</b><small>{falta?"precisa fazer":"meta alcançada"}</small></>:<small>sem meta</small>}</span>;
          // Na semana em andamento, a régua é só a parte que já passou.
          const v=entre(n,k,s.inicio,s.fim),regua=s.estado==="atual"?parte*Math.max(.05,(agora-s.inicio)/(s.fim-s.inicio)):parte;
          return <span key={k+s.de} className={"cm-sem "+(alvo?situacao(v,regua):"")+(s.estado==="atual"?" atual":"")}>{rotulo}<b>{f(v)}</b>{!!alvo&&<><small>{Math.round(100*v/regua)}% de {f(regua)}{s.estado==="atual"?" esperados até hoje":""}</small>{s.estado==="atual"&&<small>{v<parte?"faltam "+f(parte-v)+" na semana":"semana alcançada"}</small>}</>}</span>;
        })]})}</div></Quadro></Secao>;
}
function Caminho({n,mes,meta,real,p,quais}:{n:Negocio;mes:string;meta?:MetaMes;real:Realizado;p:Projecao;quais:Alvo[]}){
  const [k,mudar]=useState<Alvo>("cadastros"),hoje=Number(diaDe(Date.now()).slice(8)),inicio=inicioDoMes(mes),alvo=meta?.[k]??null,f=escrever(k);
  const pontos=Array.from({length:p.total},(_,i)=>({rotulo:curto(mes+"-"+String(i+1).padStart(2,"0")),valores:[i<hoje?entre(n,k,inicio,inicio+(i+1)*UM_DIA):null,i+1>=hoje?real[k]+(p[k].centro-real[k])*(i+1-hoje)/Math.max(1,p.total-hoje):null,...(alvo?[alvo*(i+1)/p.total]:[])]}));
  return <Secao id="caminho" titulo="O caminho do mês" texto="A linha cheia é o que já se somou, dia a dia. Acima do caminho até a meta é adiantado; abaixo, atrasado." acoes={quais.length>1&&<Escolha rotulo="Objetivo no gráfico" valor={k} mudar={mudar} opcoes={quais.map(q=>[q,alvos[q].curto] as const)}/>}>
    <Quadro titulo={alvos[k].nome}><Linhas titulo={alvos[k].nome+": feito, projeção e caminho até a meta"} altura={260} formato={f} pontos={pontos} series={[{nome:"Feito"},{nome:"Projeção",tracejada:true,cor:"agua"},...(alvo?[{nome:"Caminho até a meta",tracejada:true,cor:"castanho" as const}]:[])]}/>
      <p className="cm-nota">{alvo?<>Meta: <b>{f(alvo)}</b>. </>:""}No ritmo de agora, o mês fecha perto de <b>{f(p[k].centro)}</b>{p.cedo?", mas ainda é cedo para confiar":`, entre ${f(p[k].baixo)} e ${f(p[k].alto)}`}.</p></Quadro></Secao>;
}
function Plano({meses,atual,p,quais}:{meses:Mes[];atual:string;p:Projecao;quais:Alvo[]}){
  const [k,mudar]=useState<Alvo>("cadastros"),fechados=meses.filter(m=>m.mes<atual&&m.meta?.[k]),bateram=fechados.filter(m=>m.real[k]>=m.meta![k]!).length,temMeta=meses.some(m=>m.meta);
  return <Secao id="plano" titulo="O plano de 12 meses e o que aconteceu" texto={"O traço é a meta de cada mês e a coluna é o que aconteceu. No mês atual, a parte hachurada é a projeção. "+(fechados.length?`Em ${bateram} de ${fechados.length} ${fechados.length===1?"mês fechado":"meses fechados"}, o resultado alcançou a meta.`:temMeta?"Nenhum mês com meta fechou ainda.":"Ainda não há metas: escreva abaixo ou monte um plano no simulador.")}
    acoes={quais.length>1&&<Escolha rotulo="Indicador do plano" valor={k} mudar={mudar} opcoes={quais.map(q=>[q,alvos[q].curto] as const)}/>}>
    <Quadro titulo={alvos[k].nome}><Torres titulo={alvos[k].nome+": metas e realizado"} formato={escrever(k)} previsto="Projeção do mês" series={[{nome:"Realizado",cor:alvos[k].dinheiro?"castanho":"agua"}]}
      pontos={meses.map(m=>({curto:nomeMesCurto(m.mes),longo:nomeMes(m.mes),partes:[m.real[k]],meta:m.meta?.[k]??undefined,parcial:m.mes===atual,previsto:m.mes===atual?Math.max(0,p[k].centro-m.real[k]):undefined}))}/>
      <div className="pn-rolagem" tabIndex={0} role="region" aria-label="Metas e resultados por mês"><table className="cm-tabela"><thead><tr><th scope="col">Mês</th>{quais.map(q=><th key={q} scope="col">{alvos[q].curto}<small>meta e feito</small></th>)}</tr></thead>
        <tbody>{meses.map(m=><tr key={m.mes} className={m.mes===atual?"agora":undefined}><th scope="row">{nomeMes(m.mes)}</th>{quais.map(q=>{const alvo=m.meta?.[q],f=escrever(q);return <td key={q}>{alvo==null?"Sem meta":f(alvo)}<small>{m.mes>atual?"ainda vem":f(m.real[q])+(alvo?", "+Math.round(100*m.real[q]/alvo)+"%":"")}</small></td>})}</tr>)}</tbody></table></div></Quadro></Secao>;
}
function Receitas({n,atual}:{n:Negocio;atual:string}){
  const [mes,mudar]=useState(atual),t=useMemo(()=>tiposDeReceita(mes,n.compras!,n.cobrancas||[],n.assinantes||[]),[n,mes]);
  const itens:[string,number,string][]=[["Recebido",t.recebido,"Pagamentos confirmados no mês."+(t.devolvido?" Já sem os "+reais(t.devolvido)+" devolvidos.":" Nada foi devolvido.")],["Por competência",t.competencia,"Cada pagamento espalhado pelos meses que ele cobre."],["Mensal equivalente",t.equivalente,mes===atual?"As assinaturas com acesso agora, por mês. Não é o que entrou.":"As assinaturas com acesso no fim do mês, por mês."],
    ["Renovação automática",t.automatica,"Só cartões que renovam sozinhos, por mês, hoje."],["Primeiras compras",t.primeiras,"A primeira compra paga de cada pessoa."],["Renovações",t.renovacoes,"De quem já tinha pagado antes."]];
  return <Secao id="receitas" titulo="Cada tipo de receita" texto="Números diferentes respondem a perguntas diferentes." acoes={<Escolha rotulo="Mês" valor={mes} mudar={mudar} opcoes={Array.from({length:6},(_,i)=>andarMes(atual,-i)).map(m=>[m,nomeMesCurto(m)] as const)}/>}>
    <Quadro titulo={maiuscula(nomeMes(mes))}><ul className="cm-tipos">{itens.map(([nome,valor,texto])=><li key={nome}><span>{nome}</span><b>{reais(valor)}</b><small>{texto}</small></li>)}</ul>
      {t.porPlano.length>0?<div className="pn-duas" style={{marginTop:16}}>{([["Por plano",t.porPlano],["Por meio de pagamento",t.porMeio]] as const).map(([titulo,l])=><div key={titulo}><h3>{titulo}</h3><Barras formato={reais} total={t.recebido} itens={l.map(x=>({nome:ehPlano(x.nome)?nomesPlanos[x.nome]:x.nome,valor:x.valor,nota:x.quantos+(x.quantos===1?" pagamento":" pagamentos")}))}/></div>)}</div>:<Vazio titulo="Nenhum pagamento neste mês."/>}</Quadro></Secao>;
}
function Editor({meses,quais}:{meses:Mes[];quais:Alvo[]}){
  const gravar=usarGravar("metas"),[perguntar,pergunta]=usarConfirmacao(),[rascunho,escreverNele]=useState<Record<string,Partial<Record<Alvo,string>>>>({}),[gravando,marcar]=useState(false),[recado,dizer]=useState("");
  const texto=(m:Mes,k:Alvo)=>{const v=m.meta?.[k];return rascunho[m.mes]?.[k]??(v==null?"":String(alvos[k].dinheiro?Math.round(v/100):v))};
  const mandar=async(a:Record<string,unknown>,mes:string,certo:string)=>{marcar(true);const r=await gravar(a);marcar(false);dizer(r.certo?certo:"Não foi possível gravar a meta. Tente de novo.");if(r.certo)escreverNele(({[mes]:_,...resto})=>resto)};
  const salvar=(m:Mes)=>mandar({acao:"salvar",mes:m.mes,meta:Object.fromEntries(ordemAlvos.map(k=>{const t=quais.includes(k)?texto(m,k):null;return [k,t===null?m.meta?.[k]??null:t===""?null:Number(t)*(alvos[k].dinheiro?100:1)]}))},m.mes,"Meta de "+nomeMes(m.mes)+" guardada.");
  return <Secao id="editar" titulo="Mudar as metas" texto="As metas ficam guardadas no servidor, iguais para toda a equipe. Mês que já terminou não muda mais. Campo vazio quer dizer sem meta.">
    <Quadro titulo="Metas de cada mês" descricao="Dinheiro em reais, sem centavos."><div className="pn-rolagem"><table className="cm-tabela"><thead><tr><th scope="col">Mês</th>{quais.map(k=><th key={k} scope="col">{alvos[k].curto}</th>)}<th scope="col">Guardar</th></tr></thead>
      <tbody>{meses.map(m=><tr key={m.mes}><th scope="row">{nomeMes(m.mes)}</th>{quais.map(k=><td key={k}><input inputMode="numeric" aria-label={alvos[k].nome+" de "+nomeMes(m.mes)} value={texto(m,k)} onChange={e=>{const v=e.target.value.replace(/\D/g,"").slice(0,alvos[k].dinheiro?8:6);escreverNele(r=>({...r,[m.mes]:{...r[m.mes],[k]:v}}))}}/></td>)}
        <td><span className="pn-acoes pn-na-linha"><button type="button" className="pn-botao" disabled={gravando||!rascunho[m.mes]} onClick={()=>void salvar(m)} aria-label={"Guardar "+nomeMes(m.mes)}>Guardar</button>{m.meta&&<button type="button" className="pn-botao contorno" disabled={gravando} aria-label={"Apagar a meta de "+nomeMes(m.mes)} onClick={()=>perguntar({titulo:"Apagar a meta de "+nomeMes(m.mes)+"?",texto:<p>Os resultados continuam. Só o alvo deste mês sai.</p>,sim:"Apagar",fazer:()=>mandar({acao:"remover",mes:m.mes},m.mes,"Meta apagada.")})}>Apagar</button>}</span></td></tr>)}</tbody></table></div>
      <p role="status" className="pn-certo">{recado}</p>{pergunta}</Quadro></Secao>;
}
