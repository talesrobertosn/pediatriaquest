import {lazy,Suspense,useMemo,useState} from "react";
import {Download} from "lucide-react";
import {numero,texto} from "../indicadores";
import {baixar} from "../pessoas";
import {linkDaPessoa,type Parte} from "../rotas";
import {recebido} from "../dados/calculos";
import {entradas,type Tipo} from "../dados/carteira";
import {decimal,nomesPlanos,planos,reais,somar,type IdPlano} from "../dados/dinheiro";
import type {AvisoPagamento,Cobranca,Decisao,Divergencia} from "../dados/fontes";
import {pedeDecisao,ultimaDecisao} from "../dados/sinais";
import {data,dataHora,diaDe,haQuanto} from "../dados/tempo";
import {usarAcoes,usarFonte} from "../dados/usarFonte";
import {SeloAcesso,usarAcessos} from "../ui/acesso";
import {Busca,Cabeca,Carregando,ComFonte,Escolha,Faixa,Mostrar,Numeros,Pares,Quadro,Quem,Selo,Tabela,Vazio,type Tom} from "../ui/kit";
import {meios,Precos} from "./Assinantes";
import {Janela,Reembolso,type Devolver} from "./Reembolso";
import "../gestao.css";

const Resumo=lazy(()=>import("./ResumoFinanceiro"));
export function Financeiro({parte}:{parte:Parte}){
  const assinantes=usarFonte("assinantes");
  return <><Cabeca parte={parte}/>
    <ComFonte fonte="cobrancas" promessa={{oque:"Dinheiro que entrou",itens:["Recebido hoje, em 7 dias, no mês e desde o começo","Comparação com o mês anterior até o mesmo dia","Quem paga, previsão, calendário e histórico mês a mês"]}}>{cobrancas=>
      <Mostrar vista={assinantes}>{lista=><Suspense fallback={<Carregando linhas={8}/>}><Resumo cobrancas={cobrancas} assinantes={lista}/></Suspense>}</Mostrar>}</ComFonte>
    <Precos/></>;
}

const estados:Record<Cobranca["situacao"],[string,Tom]>={aprovada:["Paga","ok"],pendente:["Pendente","aviso"],recusada:["Recusada","erro"],estornada:["Devolvida","neutro"],contestada:["Contestada","erro"]};
const tiposDeCobranca:Record<Tipo,string>={nova:"Primeira compra",renovacao:"Renovação",volta:"Voltou"};
export function Extrato({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="cobrancas" promessa={{oque:"Extrato das cobranças",itens:["Cada cobrança com pessoa, plano, valor, meio e data","Pagas, pendentes, recusadas, devolvidas e contestadas","Exportação do que estiver filtrado"]}}>{lista=><ListaExtrato lista={lista}/>}</ComFonte></>;
}
function ListaExtrato({lista}:{lista:Cobranca[]}){
  const [estado,mudar]=useState<Cobranca["situacao"]|"todas">("todas"),[busca,buscar]=useState(""),[plano,planejar]=useState<IdPlano|"">(""),[meio,pagar]=useState(""),[dias,recortar]=useState(0),[tipo,tipar]=useState<Tipo|"">(""),[devolver,abrir]=useState<Devolver|null>(null);
  const {acesso}=usarAcessos(),r=recebido(lista);
  const tipos=useMemo(()=>new Map(entradas(lista).map(e=>[e.conta+e.em,e.tipo])),[lista]),tipoDe=(c:Cobranca):Tipo=>tipos.get((c.conta??c.id)+Date.parse(c.paga??""))??(c.primeira?"nova":"renovacao");
  const da=lista.filter(c=>texto([c.nome,c.email,c.id].join(" ")).includes(texto(busca))&&(!plano||c.plano===plano)&&(!meio||c.meio===meio)&&(!tipo||tipoDe(c)===tipo)&&(!dias||Date.now()-Date.parse(c.paga??c.criada)<=dias*86400000));
  const vistas=da.filter(c=>estado==="todas"||c.situacao===estado).sort((a,b)=>Date.parse(b.paga??b.criada)-Date.parse(a.paga??a.criada)),liquido=somar(vistas.map(c=>c.paga&&["aprovada","estornada"].includes(c.situacao)?c.centavos-c.devolvidos:0));
  return <>
    <section className="pn-quadro pn-destaque" aria-label="Recebido"><Numeros itens={[{nome:"Hoje",valor:reais(r.hoje)},{nome:"Últimos 7 dias",valor:reais(r.semana)},{nome:"Neste mês",valor:reais(r.mes),nota:"mês anterior até este dia: "+reais(r.anteriorAteODia)},{nome:"Devolvido, desde o começo",valor:reais(somar(lista.map(c=>c.devolvidos)))}]}/></section>
    <Quadro titulo="Cobranças" descricao={numero(vistas.length)+" na seleção, "+reais(liquido)+" recebidos, já sem o devolvido."} justo acoes={<button type="button" className="pn-botao contorno" disabled={!vistas.length} onClick={()=>baixar("extrato",[["Número","Nome","E-mail","Plano","Tipo","Situação","Valor","Devolvido","Meio","Criada","Paga"],...vistas.map(c=>[c.id,c.nome,c.email,c.plano&&nomesPlanos[c.plano],tiposDeCobranca[tipoDe(c)],estados[c.situacao][0],decimal(c.centavos),decimal(c.devolvidos),c.meio&&meios[c.meio],dataHora(c.criada),c.paga&&dataHora(c.paga)])])}><Download size={16} aria-hidden="true"/>Exportar seleção</button>}>
      <Escolha rotulo="Situação" valor={estado} mudar={mudar} opcoes={[["todas","Todas",da.length],...(Object.keys(estados) as Cobranca["situacao"][]).map(k=>[k,estados[k][0],da.filter(c=>c.situacao===k).length] as const)]}/>
      <div className="pn-filtros gx-filtros"><Busca rotulo="Buscar por pessoa, e-mail ou número" valor={busca} mudar={buscar}/>
        <label className="pn-campo">Plano<select value={plano} onChange={e=>planejar(e.target.value as IdPlano|"")}><option value="">Todos</option>{planos.map(p=><option key={p} value={p}>{nomesPlanos[p]}</option>)}</select></label>
        <label className="pn-campo">Meio<select value={meio} onChange={e=>pagar(e.target.value)}><option value="">Pix e cartão</option><option value="pix">Pix</option><option value="cartao">Cartão</option></select></label>
        <label className="pn-campo">Tipo<select value={tipo} onChange={e=>tipar(e.target.value as Tipo|"")}><option value="">Todos</option>{Object.entries(tiposDeCobranca).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>
        <label className="pn-campo">Período<select value={dias} onChange={e=>recortar(Number(e.target.value))}><option value={0}>Desde o começo</option><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 3 meses</option></select></label></div>
      <Tabela key={[estado,busca,plano,meio,dias,tipo].join()} rotulo="Cobranças" linhas={vistas} chave={c=>c.id} vazio="Nenhuma cobrança nesta seleção." colunas={[
        {titulo:"Pessoa",celula:c=>{const q=<Quem nome={c.nome} email={c.email} selo={<SeloAcesso a={acesso.get(c.conta??"")}/>}/>;return c.conta?<a className="gx-quem" href={linkDaPessoa(c.conta)+"?parte=assinatura"}>{q}</a>:q}},
        {titulo:"Data",celula:c=><><span className="gx-junto">{data(c.paga??c.criada)}</span><small>{dataHora(c.paga??c.criada).split(" ").at(-1)}</small></>},
        {titulo:"Plano",celula:c=><><span className="gx-junto">{c.plano?nomesPlanos[c.plano]:"Não informado"}</span><small>{tiposDeCobranca[tipoDe(c)].toLowerCase()}</small></>},
        {titulo:"Meio",celula:c=><span className="gx-junto">{c.meio?meios[c.meio]:"Não informado"}</span>},
        {titulo:"Situação",celula:c=><><Selo tom={estados[c.situacao][1]}>{estados[c.situacao][0]}</Selo>{c.motivo&&<small>{c.motivo}</small>}</>},
        {titulo:"Valor",numero:true,celula:c=><><span className="gx-junto">{reais(c.centavos)}</span>{c.devolvidos>0&&<small>devolvido: {reais(c.devolvidos)}</small>}</>},
        {titulo:"Ação",numero:true,celula:c=>c.situacao==="aprovada"&&c.conta&&!c.devolvidos?<button type="button" className="pn-botao contorno" onClick={()=>abrir({conta:c.conta!,nome:c.nome,pagamento:c.id,centavos:c.centavos,plano:c.plano,meio:c.meio,pago:c.paga})}>Reembolsar</button>:<span className="pn-mudo">{c.devolvidos?"Devolvida":"Nada a fazer"}</span>}]}/>
    </Quadro>
    {devolver&&<Reembolso p={devolver} fechar={()=>abrir(null)}/>}
  </>;
}

const situacoes:Record<AvisoPagamento["situacao"],[string,Tom]>={erro:["Com erro","erro"],pendente:["Na fila","aviso"],processado:["Processado","ok"],ignorado:["Ignorado","neutro"]};
const tipos:Record<string,string>={payment:"Pagamento",subscription_preapproval:"Assinatura",subscription_authorized_payment:"Cobrança da assinatura",chargebacks:"Contestação"};
const nomesDecisao:Record<Decisao["decisao"],string>={conferido:"Conferido",ignorado:"Pode ignorar",reaberto:"Reaberto"};
export function AvisosMercadoPago({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><Auditoria/><ComFonte fonte="avisosPagamento" promessa={{oque:"Avisos do Mercado Pago",itens:["Cada aviso recebido, com tipo, número e horário","O que foi processado, o que ficou na fila e o que deu erro","A pessoa ligada ao aviso, quando o servidor a identifica"]}}>{lista=><Caixa lista={lista}/>}</ComFonte></>;
}
const conferencias:Record<string,[string,string]>={
  dois_cartoes:["Duas assinaturas no cartão ao mesmo tempo","a pessoa pode ser cobrada duas vezes; encerre uma das renovações"],cartao_sem_pagamento:["Assinatura no cartão sem pagamento","o Mercado Pago autorizou e nenhuma cobrança chegou"],
  pago_em_dobro:["Pagamento em dobro","o mesmo pedido foi pago mais de uma vez; veja se cabe reembolso"],aviso_parado:["Aviso parado na fila","chegou e ainda não foi processado"],pago_sem_conta:["Pagamento sem conta","foi pago e a conta não existe mais"]
};
/** O que não fecha entre pagamento e acesso. Sem a função no servidor, a tela só fica sem este quadro. */
function Auditoria(){
  const v=usarFonte("auditoria");
  if(v.estado!=="pronto")return null;
  return <Quadro titulo="Conferência automática" descricao="Compara pagamentos, assinaturas e acesso.">{v.dados.length?<ul className="gx-auditoria">{v.dados.map((d:Divergencia,i)=>{const [nome,nota]=conferencias[d.tipo]??[d.tipo,"confira no Mercado Pago"];return <li key={i}><span><b>{nome}</b><small>{nota}</small></span><span>{d.conta?<a href={linkDaPessoa(d.conta)+"?parte=assinatura"}>{d.nome??"Abrir ficha"}</a>:d.referencia}{d.em&&<small>{haQuanto(d.em)}</small>}</span></li>})}</ul>:<p className="gx-certo">Tudo fecha: nenhuma cobrança em dobro, sem acesso ou parada.</p>}</Quadro>;
}
function Caixa({lista}:{lista:AvisoPagamento[]}){
  const lidas=usarFonte("decisoes"),decisoes=lidas.estado==="pronto"?lidas.dados:[],pedem=lista.filter(a=>pedeDecisao(a,decisoes)),ids=new Set(pedem.map(a=>a.id));
  const da={pedem,certos:lista.filter(a=>!ids.has(a.id)&&a.situacao!=="pendente"),fila:lista.filter(a=>a.situacao==="pendente"),todos:lista};
  const [grupo,mudar]=useState<keyof typeof da>(pedem.length?"pedem":"todos"),[busca,buscar]=useState(""),[aberto,abrir]=useState("");
  const vistos=da[grupo].filter(a=>texto([a.nome,a.recurso,a.id].join(" ")).includes(texto(busca))).sort((a,b)=>Date.parse(b.recebido)-Date.parse(a.recebido)).slice(0,100),a=vistos.find(x=>x.id===aberto)??vistos[0];
  const ultimo=lista.reduce((m,x)=>x.recebido>m?x.recebido:m,""),hoje=diaDe(Date.now());
  return <>
    <section className="pn-quadro pn-destaque" aria-label="Resumo dos avisos"><Numeros itens={[{nome:"Precisam de você",valor:pedem.length},{nome:"Na fila",valor:da.fila.length},{nome:"Recebidos hoje",valor:lista.filter(x=>diaDe(x.recebido)===hoje).length},{nome:"Último aviso",valor:ultimo?haQuanto(ultimo):"Nenhum"}]}/></section>
    <Quadro titulo="Avisos" descricao="Ignorado é normal: são avisos que não mudam nada. A lista mostra os 100 mais recentes." justo>
      <Escolha rotulo="Situação" valor={grupo} mudar={mudar} opcoes={[["pedem","Precisam de você",pedem.length],["certos","Tudo certo",da.certos.length],["fila","Na fila",da.fila.length],["todos","Todos",lista.length]]}/>
      <div className="pn-filtros"><Busca rotulo="Buscar por pessoa ou número" valor={busca} mudar={buscar}/></div>
      {!a?<Vazio titulo={grupo==="pedem"?"Nada precisa de você agora":"Nenhum aviso nesta seleção"}/>:<div className="pn-caixa">
        <ul>{vistos.map(x=>{const d=ultimaDecisao(x.id,decisoes),resolvido=x.situacao==="erro"&&!ids.has(x.id)&&d;return <li key={x.id}><button type="button" aria-pressed={x===a} onClick={()=>abrir(x.id)}><span><b>{tipos[x.tipo]??x.tipo}</b><small>{x.nome??"Pessoa não identificada"} · {haQuanto(x.recebido)}</small></span><Selo tom={resolvido?"neutro":situacoes[x.situacao][1]}>{resolvido?nomesDecisao[d.decisao]:situacoes[x.situacao][0]}</Selo></button></li>})}</ul>
        <Aviso key={a.id} a={a} historico={decisoes.filter(d=>d.aviso===a.id)} pede={ids.has(a.id)} decide={lidas.estado==="pronto"}/>
      </div>}
    </Quadro>
  </>;
}
function Aviso({a,historico,pede,decide}:{a:AvisoPagamento;historico:Decisao[];pede:boolean;decide:boolean}){
  const acoes=usarAcoes(),[nota,escrever]=useState(""),[ocupada,ocupar]=useState(false),[recado,avisar]=useState<{certo:boolean;texto:string}|null>(null),[confirmar,pedir]=useState(false);
  async function decidir(decisao:Decisao["decisao"]){
    ocupar(true);avisar(null);
    const r=await acoes.decidir(a.id,decisao,nota.trim());
    ocupar(false);avisar(r.certo?{certo:true,texto:"Decisão guardada."}:{certo:false,texto:r.recado});
    if(r.certo)escrever("");
  }
  async function reprocessar(){
    ocupar(true);avisar(null);
    const r=await acoes.servidor({acao:"reprocessar",aviso:a.id});
    ocupar(false);pedir(false);
    const s=r.certo?r.dados.situacao:"";
    avisar(!r.certo?{certo:false,texto:r.recado}:s==="erro"?{certo:false,texto:"O Mercado Pago respondeu, mas o aviso falhou de novo."}:{certo:true,texto:s==="ignorado"?"Consultado de novo: este aviso não muda nada.":"Processado. O acesso já segue o que o Mercado Pago informou."});
  }
  return <article aria-live="polite"><h3>{tipos[a.tipo]??a.tipo}</h3>
    <Pares itens={[["Situação",situacoes[a.situacao][0]],["Recebido",dataHora(a.recebido)],["Processado",dataHora(a.processado)],["Número no Mercado Pago",a.recurso&&a.tipo==="payment"&&/^\d+$/.test(a.recurso)?<a key="m" href={"https://www.mercadopago.com.br/activities?q="+a.recurso} target="_blank" rel="noopener noreferrer">{a.recurso}</a>:a.recurso??"Não informado"],["Pessoa",a.conta?<a key="p" href={linkDaPessoa(a.conta)+"?parte=assinatura"}>{a.nome??"Abrir ficha"}</a>:"Não identificada"]]}/>
    {a.erro&&<Faixa tom="erro" titulo="Erro registrado">{a.erro}</Faixa>}
    {recado&&(recado.certo?<p className="gx-certo" role="status">{recado.texto}</p>:<Faixa tom="erro">{recado.texto}</Faixa>)}
    <div className="pn-acoes"><button type="button" className="pn-botao" disabled={ocupada} onClick={()=>pedir(true)}>Processar de novo</button></div>
    {decide&&(a.situacao==="erro"||historico.length>0)&&<section className="gx-decidir"><h4>Decidir</h4><label className="pn-campo">Nota<textarea rows={2} maxLength={1000} value={nota} onChange={e=>escrever(e.target.value)} placeholder="O que você conferiu"/></label>
      <div className="pn-acoes">{pede?<><button type="button" className="pn-botao contorno" disabled={ocupada} onClick={()=>void decidir("conferido")}>Marcar como conferido</button><button type="button" className="pn-botao contorno" disabled={ocupada||nota.trim().length<3} onClick={()=>void decidir("ignorado")}>Pode ignorar</button></>:<button type="button" className="pn-botao contorno" disabled={ocupada} onClick={()=>void decidir("reaberto")}>Reabrir</button>}</div>
      {historico.length>0&&<ol className="gx-registros">{historico.map(d=><li key={d.id}><b>{nomesDecisao[d.decisao]}</b>{d.nota&&<p>{d.nota}</p>}<small>{dataHora(d.quando)}{d.autor&&", por "+d.autor}</small></li>)}</ol>}</section>}
    {confirmar&&<Janela titulo="Processar este aviso de novo?" fechar={()=>pedir(false)} ocupada={ocupada}><p>O servidor consulta o Mercado Pago e aplica o estado atual do pagamento. Se ele estiver pago, a pessoa recebe o acesso; se foi devolvido, perde. Nada é cobrado.</p>
      <div className="pn-acoes"><button type="button" className="pn-botao contorno" autoFocus disabled={ocupada} onClick={()=>pedir(false)}>Voltar</button><button type="button" className="pn-botao" disabled={ocupada} onClick={()=>void reprocessar()}>{ocupada?"Consultando…":"Processar de novo"}</button></div></Janela>}
  </article>;
}
