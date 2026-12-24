import {useMemo,useState,type ReactNode} from "react";
import {ArrowRight,Download} from "lucide-react";
import {numero} from "../indicadores";
import {baixar} from "../pessoas";
import {enderecoDe,linkDaPessoa} from "../rotas";
import {carteira,entradas,esperado,foto,mesmaAltura,mesesDe,mesesDesde,porMes,porPeriodo,porPlano,ritmoDeNovas,somarMeses,taxaDoPix,vencimentos,type Entrada,type Escala,type Foto,type Pagante,type Vencimento} from "../dados/carteira";
import {decimal,nomesPlanos,planos,PRECOS,reais,somar,type IdPlano} from "../dados/dinheiro";
import type {Assinante,Cobranca} from "../dados/fontes";
import {andarMes,data,diaDe,diasNoMes,hora,mesDe,nomeMes,nomeMesCurto} from "../dados/tempo";
import {Composicao,corDoPlano,enxuto,Torres,Variacao,type Cor} from "../ui/torres";
import {Escolha,Quadro,Selo,Tabela} from "../ui/kit";
import {Calendario} from "./Calendario";
import "../gestao.css";

const maiuscula=(t:string)=>t[0].toUpperCase()+t.slice(1),soMes=(m:string)=>nomeMes(m).replace(/ de \d{4}$/,""),plural=(n:number,um:string,varios:string)=>numero(n)+" "+(n===1?um:varios);
const curtoReais=(v:number)=>enxuto(reais(v));
const ancoras=[["caixa","Recebido"],["comparar","Este mês e o anterior"],["pagantes","Quem paga"],["entrou","Quando entrou"],["previsao","Previsão"],["simulador","Simulador"],["calendario","Calendário"],["historico","Histórico"]] as const;

function usarTaxa(sugerida:number):[number,number|null,(t:number|null)=>void]{
  const chave="ped:painel:taxa-pix";
  const [escolhida,guardar]=useState<number|null>(()=>{try{const v=Number(localStorage.getItem(chave)??NaN);return v>=0&&v<=1?v:null}catch{return null}});
  return [escolhida??sugerida,escolhida,t=>{guardar(t);try{if(t===null)localStorage.removeItem(chave);else localStorage.setItem(chave,String(t))}catch{/* só vale nesta visita */}}];
}
const Parte=({id,sobre,titulo,nota,acoes,children}:{id:string;sobre:string;titulo:string;nota?:ReactNode;acoes?:ReactNode;children:ReactNode})=>
  <section id={"fi-"+id} className="gx-parte" aria-labelledby={"fi-t-"+id}><header><div><small>{sobre}</small><h2 id={"fi-t-"+id}>{titulo}</h2>{nota&&<p>{nota}</p>}</div>{acoes&&<div className="gx-controles">{acoes}</div>}</header>{children}</section>;

/** Financeiro, Resumo: as mesmas partes do Orto, na mesma ordem. */
export default function ResumoFinanceiro({cobrancas,assinantes}:{cobrancas:Cobranca[];assinantes:Assinante[]}){
  const agora=useMemo(()=>Date.now(),[cobrancas,assinantes]),mes=mesDe(agora),anterior=andarMes(mes,-1);
  const e=useMemo(()=>entradas(cobrancas),[cobrancas]),c=useMemo(()=>carteira(assinantes,agora),[assinantes,agora]),sugestao=useMemo(()=>taxaDoPix(e,agora),[e,agora]);
  const [taxa,escolhida,escolher]=usarTaxa(sugestao.taxa),doze=useMemo(()=>vencimentos(c,somarMeses(agora,13),agora),[c,agora]);
  const meses=useMemo(()=>mesesDesde(e,agora),[e,agora]),fotos=useMemo(()=>meses.map(m=>foto(m,e,assinantes,agora)),[meses,e,assinantes,agora]);
  const atual=fotos.at(-1)!,antes=useMemo(()=>foto(anterior,e,assinantes,agora),[anterior,e,assinantes,agora]),mesma=useMemo(()=>foto(anterior,e,assinantes,mesmaAltura(agora)),[anterior,e,assinantes,agora]);
  const restam=diasNoMes(mes)-Number(diaDe(agora).slice(8)),novas=Math.round(ritmoDeNovas(e,agora)*restam),resto=Math.round(doze.filter(v=>v.mes===mes).reduce((t,v)=>t+esperado(v,taxa),0));
  return <div className="gx">
    <nav className="gx-ancoras" aria-label="Partes do Financeiro">{ancoras.map(([id,nome])=><button key={id} type="button" onClick={()=>document.getElementById("fi-"+id)?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}>{nome}</button>)}<a href={enderecoDe("metas")}>Metas<ArrowRight size={14} aria-hidden="true"/></a></nav>
    <Caixa e={e} fotos={fotos} atual={atual} mesma={mesma} antes={antes} resto={resto} novas={novas} taxa={taxa} agora={agora}/>
    <Comparar atual={atual} mesma={mesma} antes={antes} agora={agora}/>
    <Pagantes c={c}/>
    <Entrou e={e} agora={agora} meses={meses.length}/>
    <Previsao c={c} doze={doze} taxa={taxa} atual={atual} novas={novas} porMesNovas={Math.round(ritmoDeNovas(e,agora)*30)} mes={mes}/>
    <Simulador c={c} taxa={taxa} escolhida={escolhida} escolher={escolher} sugestao={sugestao}/>
    <Parte id="calendario" sobre="Calendário" titulo="Quem paga em cada dia" nota="Os dias que passaram mostram o que entrou. Os próximos, quem deve pagar. Toque num dia para ver as pessoas."><Calendario e={e} doze={doze} taxa={taxa} escolher={escolher} agora={agora}/></Parte>
    <Historico fotos={fotos}/>
    <details className="pn-quadro gx-metodo"><summary>Como estes números são calculados</summary><div>
      <p><b>Recebido</b> é o valor cobrado em cada pagamento confirmado, menos o que foi devolvido, no dia de Brasília. As tarifas do Mercado Pago não estão descontadas.</p>
      <p><b>Comparação justa:</b> o mês atual contra o anterior até o mesmo dia e hora. O mês anterior inteiro aparece ao lado.</p>
      <p><b>Primeira compra, renovação ou volta:</b> vale a pessoa. Pagar de novo com o acesso valendo, ou até 30 dias depois do fim, é renovação. Depois disso, é volta.</p>
      <p><b>Previsão:</b> o cartão renova sozinho na data do vencimento, mas pode falhar. No Pix a pessoa paga de novo, e a porcentagem escolhida estima quantas pagam; a cada ciclo a chance se acumula. Quem desligou a renovação não entra. Clientes novos repetem as primeiras compras dos últimos 30 dias, sem as renovações futuras dessas pessoas.</p>
    </div></details>
  </div>;
}

function Caixa({e,fotos,atual,mesma,antes,resto,novas,taxa,agora}:{e:Entrada[];fotos:Foto[];atual:Foto;mesma:Foto;antes:Foto;resto:number;novas:number;taxa:number;agora:number}){
  const hoje=diaDe(agora),dia=Number(hoje.slice(8)),fecha=atual.recebido+resto+novas,maior=Math.max(1,antes.recebido,fecha),largura=(v:number)=>({width:100*v/maior+"%"});
  const soma=(l:Entrada[])=>somar(l.map(x=>x.valor)),deHoje=e.filter(x=>x.dia===hoje),semana=e.filter(x=>x.em>agora-7*86400000);
  const linhas:[string,number,Cor][]=[[maiuscula(soMes(atual.mes))+" até agora",atual.recebido,"agua"],[maiuscula(soMes(antes.mes))+" até o dia "+dia,mesma.recebido,"cinza"],[maiuscula(soMes(antes.mes))+" inteiro",antes.recebido,"claro"]];
  const vistos=fotos.slice(-14);
  return <Parte id="caixa" sobre="Recebido" titulo={"O caixa de "+soMes(atual.mes)}>
    <div className="gx-placar"><article className="gx-heroi"><small>Recebido em {soMes(atual.mes)}</small><strong>{reais(atual.recebido)}</strong><p>até hoje, dia {dia}, às {hora(new Date(agora).toISOString())}, em {plural(atual.novas+atual.renovacoes+atual.voltas,"pagamento","pagamentos")}</p>
      <p><Variacao atual={atual.recebido} anterior={mesma.recebido} formato={reais}/> contra {reais(mesma.recebido)} em {soMes(antes.mes)} até o dia {dia}</p>
      <ul className="gx-regua">{linhas.map(([nome,v,cor])=><li key={nome}><span>{nome}</span><i aria-hidden="true"><b className={"gx-"+cor} style={largura(v)}/></i><strong>{curtoReais(v)}</strong></li>)}
        <li><span>{maiuscula(soMes(atual.mes))} pode fechar em</span><i aria-hidden="true"><b className="gx-agua" style={largura(atual.recebido)}/><b className="gx-hachura" style={largura(resto+novas)}/></i><strong>cerca de {curtoReais(fecha)}</strong></li></ul>
      <p className="pn-mudo">O recebido, mais {curtoReais(resto)} de quem já assina e vence neste mês (Pix com {Math.round(100*taxa)}% renovando), mais {curtoReais(novas)} de clientes novos no ritmo dos últimos 30 dias.</p></article>
      <dl className="gx-lado"><div><dt>{maiuscula(soMes(antes.mes))}, mês inteiro</dt><dd>{reais(antes.recebido)}</dd><dd>{plural(antes.novas,"primeira compra","primeiras compras")}, {plural(antes.renovacoes+antes.voltas,"renovação","renovações")}</dd></div>
        <div><dt>Hoje</dt><dd>{reais(soma(deHoje))}</dd><dd>{plural(deHoje.length,"pagamento","pagamentos")}</dd></div>
        <div><dt>Últimos 7 dias</dt><dd>{reais(soma(semana))}</dd><dd>{plural(semana.length,"pagamento","pagamentos")}</dd></div>
        <div><dt>Desde o começo</dt><dd>{reais(soma(e))}</dd><dd>{plural(e.length,"pagamento","pagamentos")}{e[0]&&", desde "+data(e[0].em)}</dd></div></dl></div>
    <Quadro titulo="Mês a mês" descricao="Primeiras compras e renovações. Hachurado: o que ainda pode entrar neste mês."><Torres titulo="Recebido por mês" formato={reais} previsto="Ainda pode entrar" series={[{nome:"Primeiras compras",cor:"agua"},{nome:"Renovações",cor:"castanho"}]}
      pontos={vistos.map((f,i)=>({curto:nomeMesCurto(f.mes),longo:maiuscula(nomeMes(f.mes)),partes:[f.deNovas,f.deRenovacoes],parcial:i===vistos.length-1,previsto:i===vistos.length-1?resto+novas:undefined,nota:plural(f.novas,"primeira compra","primeiras compras")+", "+plural(f.renovacoes+f.voltas,"renovação","renovações")}))}/></Quadro>
  </Parte>;
}

type Linha={nome:string;ajuda?:string;v:(f:Foto)=>number;dinheiro?:boolean;desce?:boolean;nota?:(f:Foto)=>string};
const grupos:[string,Linha[]][]=[
  ["Dinheiro",[{nome:"Recebido",v:f=>f.recebido,dinheiro:true},{nome:"De primeiras compras",v:f=>f.deNovas,dinheiro:true},{nome:"De renovações",v:f=>f.deRenovacoes,dinheiro:true},{nome:"Valor médio da primeira compra",v:f=>f.media,dinheiro:true}]],
  ["Pessoas",[{nome:"Assinantes novos",ajuda:"primeira compra paga",v:f=>f.novas,nota:f=>planos.map(p=>f.novasPorPlano[p]+" "+nomesPlanos[p].toLowerCase()).join(", ")},{nome:"Pagaram com Pix",ajuda:"entre os novos",v:f=>f.novasPix,nota:f=>f.novas-f.novasPix+" no cartão"},
    {nome:"Renovações",v:f=>f.renovacoes,nota:f=>f.renovacoesPix+" no Pix"},{nome:"Voltaram a assinar",ajuda:"depois de mais de 30 dias sem acesso",v:f=>f.voltas},{nome:"Desligaram a renovação do cartão",v:f=>f.desligaram,desce:true},
    {nome:"Pagamentos devolvidos",ajuda:"pagos no período e devolvidos depois",v:f=>f.devolvidas,desce:true},{nome:"Ficaram sem acesso",ajuda:"tinham no dia 1º e não têm mais",v:f=>f.perderam,desce:true}]],
  ["Base de pagantes",[{nome:"Pagantes no dia 1º",v:f=>f.antes.total},{nome:"Pagantes no fim",ajuda:"no mês atual, agora",v:f=>f.depois.total},...planos.map((p):Linha=>({nome:({mensal:"Mensais",semestral:"Semestrais",anual:"Anuais"})[p],v:f=>f.depois.porPlano[p]})),
    {nome:"Valor por mês",ajuda:"semestral dividido por 6, anual por 12",v:f=>f.depois.porMes,dinheiro:true}]]
];
function Comparar({atual,mesma,antes,agora}:{atual:Foto;mesma:Foto;antes:Foto;agora:number}){
  const a=maiuscula(soMes(atual.mes)),b=maiuscula(soMes(antes.mes)),dia=Number(diaDe(agora).slice(8));
  return <Parte id="comparar" sobre="Comparação" titulo={a+" e "+soMes(antes.mes)} nota={"A comparação justa é com "+soMes(antes.mes)+" até o dia "+dia+", na mesma hora. A última coluna mostra o mês inteiro."}>
    <div className="pn-quadro gx-duelo"><table><thead><tr><th scope="col"><span className="pn-leitor">Indicador</span></th><th scope="col">{a}<small>até agora</small></th><th scope="col">{b}<small>até o dia {dia}</small></th><th scope="col">Diferença</th><th scope="col">{b}<small>inteiro</small></th></tr></thead>
      {grupos.map(([titulo,linhas])=><tbody key={titulo}><tr className="gx-grupo"><th scope="rowgroup" colSpan={5}>{titulo}</th></tr>{linhas.map(l=>{const f=l.dinheiro?reais:numero;return <tr key={l.nome}><th scope="row">{l.nome}{l.ajuda&&<small>{l.ajuda}</small>}</th>
        <td data-titulo={a}><b>{f(l.v(atual))}</b>{l.nota&&<small>{l.nota(atual)}</small>}</td><td data-titulo={b+" até o dia "+dia}>{f(l.v(mesma))}{l.nota&&<small>{l.nota(mesma)}</small>}</td><td data-titulo="Diferença"><Variacao atual={l.v(atual)} anterior={l.v(mesma)} formato={f} desce={l.desce}/></td><td data-titulo={b+" inteiro"}>{f(l.v(antes))}</td></tr>})}</tbody>)}</table></div>
  </Parte>;
}

const como=(x:Pagante)=>x.meio==="pix"?"Pix":x.renova?"cartão, renova":"cartão, não renova";
function Pagantes({c}:{c:Pagante[]}){
  const [aberto,abrir]=useState<{titulo:string;quem:Pagante[]}|null>(null),linhas=porPlano(c),mensal=porMes(c);
  const mostrar=(titulo:string,serve:(x:Pagante)=>boolean)=>abrir(aberto?.titulo===titulo?null:{titulo,quem:c.filter(serve)});
  const celula=(n:number,titulo:string,serve:(x:Pagante)=>boolean)=>n?<button type="button" className="gx-numero" aria-expanded={aberto?.titulo===titulo} onClick={()=>mostrar(titulo,serve)}>{numero(n)}</button>:<span className="pn-mudo">0</span>;
  const valores=[...new Set(c.map(x=>x.plano+"|"+x.centavos))].map(k=>{const quem=c.filter(x=>x.plano+"|"+x.centavos===k);return {plano:quem[0].plano,centavos:quem[0].centavos,n:quem.length,grupo:porMes(quem)}}).sort((a,b)=>planos.indexOf(a.plano)-planos.indexOf(b.plano)||b.centavos-a.centavos);
  return <Parte id="pagantes" sobre="Base" titulo="Quem paga hoje" nota="Uma pessoa por conta, só acesso pago. Cortesia fica de fora. Toque num número para ver as pessoas.">
    <div className="pn-quadro gx-painel"><div className="gx-base"><div><strong>{numero(c.length)}</strong><span>{c.length===1?"pagante com acesso":"pagantes com acesso"}</span><small>{reais(mensal)} por mês, com o semestral dividido por 6 e o anual por 12</small></div>
      <Composicao rotulo="Pagantes por plano" partes={linhas.map(l=>({nome:nomesPlanos[l.plano],valor:l.total,cor:corDoPlano[l.plano],nota:l.pix+" Pix, "+(l.renova+l.saindo)+" cartão",abrir:()=>mostrar(nomesPlanos[l.plano],x=>x.plano===l.plano)}))}/></div>
      <div className="pn-rolagem"><table className="gx-tabela"><thead><tr><th scope="col">Plano</th><th scope="col">Pix<small>paga de novo</small></th><th scope="col">Cartão<small>renova sozinho</small></th><th scope="col">Cartão<small>desligou</small></th><th scope="col">Total</th></tr></thead>
        <tbody>{linhas.map(l=>{const n=nomesPlanos[l.plano];return <tr key={l.plano}><th scope="row">{n}</th><td>{celula(l.pix,n+", Pix",x=>x.plano===l.plano&&x.meio==="pix")}</td><td>{celula(l.renova,n+", cartão que renova",x=>x.plano===l.plano&&x.renova)}</td><td>{celula(l.saindo,n+", renovação desligada",x=>x.plano===l.plano&&x.saindo)}</td><td><b>{l.total}</b></td></tr>})}</tbody></table></div>
      {aberto&&<div className="gx-pessoas" role="region" aria-label={aberto.titulo}><div className="pn-linha"><h3>{aberto.titulo} <Selo>{aberto.quem.length}</Selo></h3><button type="button" className="pn-botao contorno" onClick={()=>abrir(null)}>Fechar</button></div><ul>{aberto.quem.map(x=><li key={x.conta}><a href={linkDaPessoa(x.conta)}>{x.nome}<small>{nomesPlanos[x.plano]}, {como(x)}, {reais(x.centavos)}, vence {data(x.fim)}</small></a></li>)}</ul></div>}
      {valores.length>0&&<><h3>Quanto vale por mês, pelo preço que cada um pagou</h3><div className="pn-rolagem"><table className="gx-tabela"><thead><tr><th scope="col">Plano</th><th scope="col">Pessoas</th><th scope="col">Pagou</th><th scope="col">Por mês, cada</th><th scope="col">Por mês, grupo</th><th scope="col">Parte</th></tr></thead>
        <tbody>{valores.map(v=><tr key={v.plano+v.centavos}><th scope="row">{nomesPlanos[v.plano]}{v.centavos!==PRECOS[v.plano].centavos&&<small>outro preço</small>}</th><td>{v.n}</td><td>{reais(v.centavos)}</td><td>{reais(v.centavos/mesesDe(v.plano))}</td><td>{reais(v.grupo)}</td><td>{Math.round(100*v.grupo/(mensal||1))}%</td></tr>)}</tbody></table></div></>}
    </div></Parte>;
}

type Divisao="meio"|"tipo"|"plano";
const divisoes:Record<Divisao,{nome:string;cor:Cor;serve:(x:Entrada)=>boolean}[]>={
  meio:[{nome:"Pix",cor:"castanho",serve:x=>x.meio!=="cartao"},{nome:"Cartão",cor:"agua",serve:x=>x.meio==="cartao"}],
  tipo:[{nome:"Primeiras compras",cor:"agua",serve:x=>x.tipo==="nova"},{nome:"Renovações",cor:"castanho",serve:x=>x.tipo==="renovacao"},{nome:"Voltaram",cor:"azul",serve:x=>x.tipo==="volta"}],
  plano:planos.map(p=>({nome:nomesPlanos[p],cor:corDoPlano[p],serve:x=>x.plano===p}))
};
function Entrou({e,agora,meses}:{e:Entrada[];agora:number;meses:number}){
  const [escala,escalar]=useState<Escala>("dia"),[divisao,dividir]=useState<Divisao>("meio"),series=divisoes[divisao];
  const lista=useMemo(()=>porPeriodo(e,escala,escala==="dia"?30:escala==="semana"?12:Math.max(3,Math.min(24,meses)),agora),[e,escala,agora,meses]);
  const inteiros=lista.filter(p=>!p.parcial),total=somar(lista.map(p=>p.total)),melhor=lista.reduce((m,p)=>p.total>m.total?p:m),nome=escala==="dia"?"dia":escala==="semana"?"semana":"mês";
  return <Parte id="entrou" sobre="Recebimentos" titulo="Quando o dinheiro entrou" nota="O número em cima é o total. O último período ainda está em andamento." acoes={<><Escolha rotulo="Período" valor={escala} mudar={escalar} opcoes={[["dia","Dia"],["semana","Semana"],["mes","Mês"]]}/><Escolha rotulo="Dividir por" valor={divisao} mudar={dividir} opcoes={[["meio","Pix ou cartão"],["tipo","Nova ou renovação"],["plano","Plano"]]}/></>}>
    <div className="pn-quadro gx-painel"><dl className="gx-mini"><div><dt>Média por {nome}</dt><dd>{reais(inteiros.length?somar(inteiros.map(p=>p.total))/inteiros.length:0)}</dd></div><div><dt>{escala==="semana"?"Melhor semana":"Melhor "+nome}</dt><dd>{reais(melhor.total)}</dd>{melhor.total>0&&<dd>{melhor.longo}</dd>}</div><div><dt>Total no gráfico</dt><dd>{reais(total)}</dd><dd>{plural(lista.reduce((t,p)=>t+p.itens.length,0),"pagamento","pagamentos")}</dd></div></dl>
      <Torres key={escala} titulo={"Recebido por "+nome} formato={reais} series={series} pontos={lista.map(p=>({curto:p.curto,longo:p.longo,parcial:p.parcial,partes:series.map(s=>somar(p.itens.filter(s.serve).map(x=>x.valor))),nota:plural(p.itens.length,"pagamento","pagamentos")}))}/></div>
  </Parte>;
}

function Previsao({c,doze,taxa,atual,novas,porMesNovas,mes}:{c:Pagante[];doze:Vencimento[];taxa:number;atual:Foto;novas:number;porMesNovas:number;mes:string}){
  const [comNovos,mudar]=useState(true),soma=(l:Vencimento[])=>Math.round(l.reduce((t,v)=>t+esperado(v,taxa),0));
  const linhas=Array.from({length:12},(_,i)=>andarMes(mes,i)).map((m,i)=>{const l=doze.filter(v=>v.mes===m);return {m,entrou:i?0:atual.recebido,cartao:soma(l.filter(v=>v.quem.meio==="cartao")),pix:soma(l.filter(v=>v.quem.meio==="pix")),novos:!comNovos?0:i?porMesNovas:novas,n:l.length,longos:l.filter(v=>v.quem.plano!=="mensal")}});
  const total=(l:(typeof linhas)[number])=>l.entrou+l.cartao+l.pix+l.novos,longos=c.filter(x=>x.plano!=="mensal"),ou=(v:number)=>v?reais(v):"0";
  return <Parte id="previsao" sobre="Previsão" titulo="Quanto deve entrar em cada mês" nota={<>Cartão agendado e Pix de quem já assina, com {Math.round(100*taxa)}% renovando. Em 12 meses: <b>{reais(somar(linhas.map(total)))}</b>.</>} acoes={<Escolha rotulo="Clientes novos" valor={comNovos?"com":"sem"} mudar={v=>mudar(v==="com")} opcoes={[["com","Com clientes novos"],["sem","Só quem já assina"]]}/>}>
    <div className="pn-quadro gx-painel"><Torres titulo="Previsão por mês" formato={reais} altura={260} previsto="Clientes novos, estimativa" series={[{nome:"Já entrou",cor:"agua"},{nome:"Cartão agendado",cor:"azul"},{nome:"Pix provável",cor:"castanho"}]} pontos={linhas.map((l,i)=>({curto:nomeMesCurto(l.m),longo:maiuscula(nomeMes(l.m)),partes:[l.entrou,l.cartao,l.pix],previsto:l.novos||undefined,parcial:!i,nota:plural(l.n,"vencimento","vencimentos")+" de quem já assina"}))}/>
      <details className="pn-dados"><summary>Ver a tabela completa</summary><div><table><thead><tr>{["Mês","Já entrou","Cartão agendado","Pix provável","Clientes novos","Total"].map(t=><th key={t} scope="col">{t}</th>)}</tr></thead><tbody>{linhas.map(l=><tr key={l.m}><th scope="row">{maiuscula(nomeMes(l.m))}</th><td>{ou(l.entrou)}</td><td>{ou(l.cartao)}</td><td>{ou(l.pix)}</td><td>{ou(l.novos)}</td><td><b>{reais(total(l))}</b></td></tr>)}</tbody></table></div></details></div>
    <div className="pn-quadro gx-painel"><h3>Semestrais e anuais: quando voltam a pagar</h3><p className="pn-mudo">Já pagaram adiantado e só pagam de novo no vencimento. Hoje são {longos.length}.</p>
      <ol className="gx-trilho">{linhas.map(l=><li key={l.m} className={l.longos.length?"tem":undefined}><span>{nomeMesCurto(l.m)}</span><b>{l.longos.length}</b><small>{l.longos.length>0&&curtoReais(soma(l.longos))}</small></li>)}</ol>
      {longos.length>0&&<details className="pn-dados"><summary>Ver cada assinante semestral e anual</summary><Tabela rotulo="Semestrais e anuais" linhas={longos} chave={x=>x.conta} href={x=>linkDaPessoa(x.conta)} colunas={[{titulo:"Pessoa",celula:x=>x.nome},{titulo:"Plano",celula:x=>nomesPlanos[x.plano]},{titulo:"Como paga",celula:como},{titulo:"Pagou",numero:true,celula:x=>reais(x.centavos)},{titulo:"Vence em",numero:true,celula:x=>data(x.fim)}]}/></details>}</div>
  </Parte>;
}

function Simulador({c,taxa,escolhida,escolher,sugestao}:{c:Pagante[];taxa:number;escolhida:number|null;escolher:(t:number|null)=>void;sugestao:ReturnType<typeof taxaDoPix>}){
  const m=c.filter(x=>x.plano==="mensal"),cartao=m.filter(x=>x.renova),pix=m.filter(x=>x.meio==="pix"),saindo=m.filter(x=>x.saindo),soma=(l:Pagante[])=>somar(l.map(x=>x.centavos));
  const [novos,mudar]=useState(()=>Math.max(5,Math.round(m.length/2))),renovam=Math.round(pix.length*taxa),total=Math.round(soma(cartao)+soma(pix)*taxa),pct=Math.round(100*taxa),preco=PRECOS.mensal.centavos;
  const parteNoPix=m.length?pix.length/m.length:.9,fica=parteNoPix*taxa+(1-parteNoPix)*.95,seis:number[]=[];
  for(let i=0,n=m.length;i<6;i++)seis.push(n=n*fica+novos);
  const fonte=sugestao.fonte==="regra"?"ainda há poucos Pix vencidos, então a partida é 80%":sugestao.renovaram+" de "+sugestao.total+" Pix vencidos renovaram"+(sugestao.fonte==="parcial"?", e ainda pode subir":"");
  return <Parte id="simulador" sobre="Simulador" titulo="Quanto os mensais trazem por mês" nota={plural(m.length,"assinante mensal","assinantes mensais")+" hoje: "+cartao.length+" no cartão e "+pix.length+" no Pix. A porcentagem escolhida vale para a página toda."}>
    <div className="pn-quadro gx-painel gx-sim"><div><label htmlFor="gx-taxa">Dos {pix.length} que pagam com Pix, quantos renovam? <b>{pct}%</b> <small>({plural(renovam,"pessoa","pessoas")})</small></label>
        <input id="gx-taxa" type="range" min={0} max={100} step={5} value={pct} onChange={e=>escolher(Number(e.target.value)/100)} aria-valuetext={pct+"%, "+renovam+" de "+pix.length}/>
        <div className="pn-escolha" role="group" aria-label="Porcentagens prontas">{[50,60,70,80,90,100].map(t=><button key={t} type="button" aria-pressed={t===pct} onClick={()=>escolher(t/100)}>{t}%</button>)}{escolhida!==null&&<button type="button" onClick={()=>escolher(null)}>Voltar à sugestão</button>}</div>
        <p className="pn-mudo">Base da sugestão: {fonte}.</p>
        <div className="gx-gente" role="img" aria-label={cartao.length+" no cartão, "+renovam+" do Pix renovando, "+(pix.length-renovam+saindo.length)+" sem renovar"}>{[...cartao.map(()=>"gx-agua"),...pix.map((_,i)=>i<renovam?"gx-castanho":"gx-vazio"),...saindo.map(()=>"gx-vazio")].map((k,i)=><i key={i} className={k}/>)}</div>
        <ul className="gx-legenda"><li><i className="gx-agua"/>Cartão</li><li><i className="gx-castanho"/>Pix que renova</li><li><i className="gx-vazio"/>Não renova</li></ul></div>
      <div className="gx-conta"><small>Por mês, só com quem já é mensal</small><strong>{reais(total)}</strong>
        <dl className="pn-pares"><div><dt>{cartao.length} no cartão</dt><dd>{reais(soma(cartao))}</dd></div><div><dt>{pix.length} no Pix, com {pct}%</dt><dd>{reais(soma(pix)*taxa)}</dd></div><div><dt>Num ano, se ficar assim</dt><dd>{reais(total*12)}</dd></div></dl>
        <label htmlFor="gx-novos">E se entrarem <b>{novos}</b> mensais novos por mês?</label><input id="gx-novos" type="range" min={0} max={Math.max(80,m.length*2)} value={novos} onChange={e=>mudar(Number(e.target.value))}/>
        <ol className="gx-seis">{seis.map((n,i)=><li key={i}><span>{i?"em "+(i+1)+" meses":"em 1 mês"}</span><b>{numero(Math.round(n))}</b><small>{curtoReais(Math.round(n)*preco)}</small></li>)}</ol>
        <p className="pn-mudo">Conta com {Math.round(100*fica)}% dos mensais ficando a cada mês, e o cartão com 95%.</p></div></div>
  </Parte>;
}

function Historico({fotos}:{fotos:Foto[]}){
  const linhas=[...fotos].reverse(),saida=(f:Foto)=>f.cartoes?Math.round(100*f.desligaram/f.cartoes)+"%":"Sem base";
  return <Parte id="historico" sobre="Histórico" titulo="Mês a mês, completo" acoes={<button type="button" className="pn-botao contorno" onClick={()=>baixar("mes-a-mes",[["Mês","Recebido","Primeiras compras","No Pix","Renovações","Voltaram","Desligaram o cartão","Ficaram sem acesso","Pagantes no fim","Valor por mês"],...linhas.map(f=>[f.mes,decimal(f.recebido),f.novas,f.novasPix,f.renovacoes,f.voltas,f.desligaram,f.perderam,f.depois.total,decimal(f.depois.porMes)])])}><Download size={16} aria-hidden="true"/>Exportar CSV</button>}>
    <div className="pn-quadro justo"><Tabela rotulo="Histórico mês a mês" linhas={linhas} chave={f=>f.mes} porVez={12} colunas={[{titulo:"Mês",celula:f=><b>{maiuscula(nomeMes(f.mes))}</b>},{titulo:"Recebido",numero:true,celula:f=>reais(f.recebido)},{titulo:"Novos",numero:true,celula:f=><>{f.novas}<small>{f.novasPix} no Pix</small></>},{titulo:"Renovações",numero:true,celula:f=>f.renovacoes+f.voltas},
      {titulo:"Desligaram",numero:true,celula:f=><>{f.desligaram}<small>{saida(f)}</small></>},{titulo:"Sem acesso",numero:true,celula:f=>f.perderam},{titulo:"Pagantes",numero:true,celula:f=>f.depois.total},{titulo:"Valor por mês",numero:true,celula:f=>reais(f.depois.porMes)}]}/></div>
  </Parte>;
}
