import {useMemo,useState} from "react";
import {Download,Mail,Settings2} from "lucide-react";
import {numero,texto} from "../indicadores";
import {baixar} from "../pessoas";
import {linkDaPessoa} from "../rotas";
import {comAcesso} from "../dados/calculos";
import {carteira,porMes,porPlano,type Pagante} from "../dados/carteira";
import {decimal,nomesPlanos,planos,reais,type IdPlano} from "../dados/dinheiro";
import type {Assinante} from "../dados/fontes";
import {pesosPadrao,risco,type Nivel,type Pesos} from "../dados/sinais";
import {data,haQuanto} from "../dados/tempo";
import {usarFonte} from "../dados/usarFonte";
import {SeloAcesso,usarAcessos} from "../ui/acesso";
import {Composicao,corDoPlano} from "../ui/torres";
import {Busca,Escolha,Quadro,Quem,Selo,Tabela,Vazio} from "../ui/kit";
import {meios,SituacaoAssinante,situacoes} from "./Assinantes";

import "../gestao.css";

const DIA=86400000,grupos={vigentes:"Com acesso",pendentes:"Aguardando pagamento",falhas:"Cartão recusado",encerradas:"Encerradas",todas:"Todas"};
const explica:Record<keyof typeof grupos,string>={vigentes:"Pagaram e o acesso vale agora, uma linha por pessoa. Inclui quem desligou a renovação e ainda tem dias.",pendentes:"Abriram o pagamento e ainda não pagaram.",falhas:"O cartão não passou ao assinar ou na renovação.",encerradas:"O período pago acabou ou foi devolvido.",todas:"Todas as assinaturas, inclusive as antigas da mesma pessoa."};
const ordens={recentes:"Mais recentes",vencem:"Vencem primeiro",nome:"Nome",valor:"Valor"};

/** Assinantes do Orto: o placar, quem vence, o risco de abandono e a lista com todos os filtros. */
export default function ListaAssinantes({lista}:{lista:Assinante[]}){
  const [grupo,abrir]=useState<keyof typeof grupos>("vigentes"),[busca,buscar]=useState(""),[plano,planejar]=useState<IdPlano|"">(""),[meio,pagar]=useState(""),[dias,recortar]=useState(0),[ordem,ordenar]=useState<keyof typeof ordens>("recentes");
  const {acesso}=usarAcessos(),agora=useMemo(()=>Date.now(),[lista]),c=useMemo(()=>carteira(lista,agora),[lista,agora]);
  // A segunda assinatura paga da mesma pessoa em diante é renovação.
  const renovacoes=useMemo(()=>{const pagos=new Set<string>(),ids=new Set<string>();
    for(const a of [...lista].filter(a=>!["pendente","recusada"].includes(a.situacao)).sort((a,b)=>Date.parse(a.inicio)-Date.parse(b.inicio))){if(pagos.has(a.conta))ids.add(a.id);pagos.add(a.conta)}return ids},[lista]);
  const da=useMemo(()=>{const doGrupo:Record<keyof typeof grupos,Assinante[]>={vigentes:c.map(x=>lista.find(a=>a.conta===x.conta&&Date.parse(a.vence??"")===x.fim)!),pendentes:lista.filter(a=>a.situacao==="pendente"),falhas:lista.filter(a=>["recusada","atrasada"].includes(a.situacao)),
    encerradas:lista.filter(a=>["cancelada","vencida"].includes(a.situacao)&&!comAcesso(a,agora)),todas:lista};
    const passa=(a:Assinante)=>(!plano||a.plano===plano)&&(!meio||a.meio===meio)&&(!dias||agora-Date.parse(a.inicio)<=dias*DIA)&&texto([a.nome,a.email].join(" ")).includes(texto(busca));
    return Object.fromEntries(Object.entries(doGrupo).map(([k,l])=>[k,l.filter(passa)])) as typeof doGrupo},[lista,c,plano,meio,dias,busca,agora]);
  const quando=(v:string|null)=>Date.parse(v??"")||Infinity;
  const vistos=[...da[grupo]].sort((a,b)=>ordem==="nome"?(a.nome??a.email??"").localeCompare(b.nome??b.email??"","pt-BR"):ordem==="valor"?b.centavos-a.centavos:ordem==="vencem"?quando(a.vence)-quando(b.vence):Date.parse(b.inicio)-Date.parse(a.inicio));
  const filtrado=!!(plano||meio||dias||busca);
  return <div className="gx">
    <Placar c={c}/>
    <Vencem c={c} agora={agora}/>
    <Quadro titulo="Todas as assinaturas" descricao={explica[grupo]} justo acoes={<button type="button" className="pn-botao contorno" disabled={!vistos.length} onClick={()=>baixar("assinantes",[["Nome","E-mail","Plano","Meio","Situação","Valor","Desde","Vale até","Renova sozinha","Motivo"],...vistos.map(a=>[a.nome,a.email,nomesPlanos[a.plano],a.meio&&meios[a.meio],situacoes[a.situacao][0],decimal(a.centavos),data(a.inicio),a.vence&&data(a.vence),a.renova?"Sim":"Não",a.motivo])])}><Download size={16} aria-hidden="true"/>Exportar seleção</button>}>
      <Escolha rotulo="Situação" valor={grupo} mudar={abrir} opcoes={(Object.keys(grupos) as (keyof typeof grupos)[]).map(k=>[k,grupos[k],da[k].length] as const)}/>
      <div className="pn-filtros gx-filtros"><Busca rotulo="Buscar por nome ou e-mail" valor={busca} mudar={buscar}/>
        <label className="pn-campo">Plano<select value={plano} onChange={e=>planejar(e.target.value as IdPlano|"")}><option value="">Todos</option>{planos.map(p=><option key={p} value={p}>{nomesPlanos[p]}</option>)}</select></label>
        <label className="pn-campo">Meio<select value={meio} onChange={e=>pagar(e.target.value)}><option value="">Pix e cartão</option><option value="pix">Pix</option><option value="cartao">Cartão</option></select></label>
        <label className="pn-campo">Assinou<select value={dias} onChange={e=>recortar(Number(e.target.value))}><option value={0}>Desde sempre</option><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 3 meses</option><option value={365}>Último ano</option></select></label>
        <label className="pn-campo">Ordem<select value={ordem} onChange={e=>ordenar(e.target.value as keyof typeof ordens)}>{Object.entries(ordens).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label></div>
      <p className="pn-folga pn-mudo" role="status">{numero(vistos.length)} de {numero(lista.length)} assinaturas. {filtrado&&<button type="button" className="gx-limpar" onClick={()=>{planejar("");pagar("");recortar(0);buscar("")}}>Limpar filtros</button>}</p>
      <Tabela key={grupo+busca+plano+meio+dias+ordem} rotulo="Assinantes" linhas={vistos} chave={a=>a.id} href={a=>linkDaPessoa(a.conta)+"?parte=assinatura"} vazio="Nenhuma assinatura nesta seleção." colunas={[
        {titulo:"Pessoa",celula:a=>{const x=acesso.get(a.conta);return <Quem nome={a.nome} email={a.email} selo={<>{x&&(x.grupo!=="assinante"||grupo!=="vigentes")&&<SeloAcesso a={x}/>}{renovacoes.has(a.id)&&<Selo>Renovação</Selo>}</>}/>}},
        {titulo:"Situação",celula:a=><><SituacaoAssinante a={a}/>{(a.motivo||a.situacao==="cancelada"&&comAcesso(a))&&<small>{a.motivo??"com acesso até vencer"}</small>}</>},
        {titulo:"Plano",celula:a=><><span className="gx-junto">{nomesPlanos[a.plano]}</span><small>{a.meio?meios[a.meio]:"Meio não informado"}</small></>},
        {titulo:"Valor",numero:true,celula:a=><span className="gx-junto">{reais(a.centavos)}</span>},
        {titulo:"Período pago",celula:a=><Vigencia a={a} agora={agora}/>},
        {titulo:"Desde",numero:true,celula:a=><>{data(a.inicio)}<small>{haQuanto(a.inicio,agora)}</small></>},
        {titulo:"Próxima data",numero:true,celula:a=>a.vence?<>{data(a.vence)}<small>{Date.parse(a.vence)<agora?"terminou":a.renova?"renova sozinha":a.meio==="cartao"?"termina, não renova":"termina, Pix"}</small></>:"Sem data"}]}/>
    </Quadro>
    <Risco c={c}/>
  </div>;
}
function Vigencia({a,agora}:{a:Assinante;agora:number}){
  if(!a.vence)return <span className="pn-mudo">Sem período</span>;
  const de=Date.parse(a.inicio),ate=Date.parse(a.vence),dias=Math.ceil((ate-agora)/DIA);
  return <span className={"gx-vigencia"+(dias<=0?" fim":dias<=7?" perto":"")}><i aria-hidden="true"><b style={{width:Math.min(100,Math.max(0,100*(agora-de)/(ate-de)))+"%"}}/></i><small>{dias<=0?"terminou "+haQuanto(a.vence,agora):dias===1?"1 dia restante":dias+" dias restantes"}</small></span>;
}
function Placar({c}:{c:Pagante[]}){
  const pix=c.filter(x=>x.meio==="pix").length,renova=c.filter(x=>x.renova).length;
  return <section className="gx-placar" aria-label="Resumo dos assinantes"><article className="gx-heroi"><small>Com acesso pago agora</small><strong>{numero(c.length)}</strong><p>Valem {reais(porMes(c))} por mês, com cada plano dividido pelos seus meses.</p>
    <Composicao rotulo="Assinantes por plano" partes={porPlano(c).map(l=>({nome:nomesPlanos[l.plano],valor:l.total,cor:corDoPlano[l.plano],nota:l.pix+" Pix, "+(l.renova+l.saindo)+" cartão"}))}/></article>
    <dl className="gx-lado"><div><dt>Pagam com Pix</dt><dd>{numero(pix)}</dd><dd>precisam pagar de novo a cada vencimento</dd></div><div><dt>Cartão que renova sozinho</dt><dd>{numero(renova)}</dd><dd>a cobrança cai no fim do período</dd></div><div><dt>Desligaram a renovação</dt><dd>{numero(c.length-pix-renova)}</dd><dd>têm acesso até o fim e depois saem</dd></div></dl></section>;
}
function Vencem({c,agora}:{c:Pagante[];agora:number}){
  return <Quadro titulo="Quem vence nos próximos 30 dias" descricao="O Pix precisa ser pago de novo, o cartão renova sozinho. Toque num nome para abrir a ficha.">
    <ul className="gx-legenda"><li><i className="gx-castanho"/>Pix</li><li><i className="gx-agua"/>Cartão, renova</li><li><i className="gx-cinza"/>Renovação desligada</li></ul>
    <div className="gx-vencem">{[[0,7,"Próximos 7 dias"],[7,14,"De 8 a 14 dias"],[14,21,"De 15 a 21 dias"],[21,30,"De 22 a 30 dias"]].map(([de,ate,nome])=>{const l=c.filter(x=>x.fim>=agora+Number(de)*DIA&&x.fim<agora+Number(ate)*DIA);return <section key={nome}><h3>{nome}<b>{l.length}</b></h3>
      {l.length?<ul>{l.map(x=><li key={x.conta}><a className={x.meio==="pix"?"pix":x.renova?"cartao":"sai"} href={linkDaPessoa(x.conta)+"?parte=assinatura"}>{x.nome}<small>{nomesPlanos[x.plano]}, {data(x.fim)}, {reais(x.centavos)}</small></a></li>)}</ul>:<p className="pn-mudo">Ninguém vence.</p>}</section>})}</div></Quadro>;
}
const chave="ped:painel:pesos-risco",lerPesos=():Pesos=>{try{return {...pesosPadrao,...JSON.parse(localStorage.getItem(chave)??"{}")}}catch{return pesosPadrao}};
/** Só aparece quando o servidor entrega o ritmo de cada conta: sem isso a pontuação seria inventada. */
function Risco({c}:{c:Pagante[]}){
  const pessoas=usarFonte("pessoas"),{sinais,ligado}=usarAcessos(),[pesos,definir]=useState(lerPesos),[nivel,escolher]=useState<Nivel>("alto"),[todos,ver]=useState(false);
  const linhas=useMemo(()=>{if(pessoas.estado!=="pronto"||!ligado)return null;const por=new Map(pessoas.dados.map(p=>[p.id,p]));
    return c.flatMap(q=>{const p=por.get(q.conta),s=sinais.get(q.conta);return p&&s&&!p.equipe&&s.especial!=="teste"?[{q,p,r:risco(p,s,q,pesos)}]:[]}).sort((a,b)=>b.r.pontos-a.r.pontos)},[pessoas,ligado,sinais,c,pesos]);
  if(!linhas?.length)return null;
  const salvar=(p:Pesos)=>{definir(p);try{localStorage.setItem(chave,JSON.stringify(p))}catch{/* só vale nesta visita */}},deste=linhas.filter(l=>l.r.nivel===nivel);
  const campo=(rotulo:string,valor:number,mudar:(v:number)=>void)=><label key={rotulo} className="pn-campo">{rotulo}<input type="number" min={0} max={20} value={valor} onChange={e=>mudar(Math.max(0,Number(e.target.value)||0))}/></label>;
  return <Quadro titulo="Quem pode precisar de uma mão" descricao="Assinantes pontuados por dias sem estudar, queda de ritmo e vencimento sem renovação. Serve para escolher a quem escrever. Não prevê cancelamento e nada é enviado sozinho." justo>
    <Escolha rotulo="Nível" valor={nivel} mudar={v=>{escolher(v);ver(false)}} opcoes={([["alto","Risco alto"],["moderado","Risco moderado"],["baixo","Risco baixo"]] as const).map(([id,nome])=>[id,nome,linhas.filter(l=>l.r.nivel===id).length] as const)}/>
    {deste.length?<ul className="gx-risco">{deste.slice(0,todos?40:6).map(({q,p,r})=><li key={q.conta}><Quem nome={p.nome} selo={<Selo tom={r.nivel==="alto"?"erro":r.nivel==="moderado"?"aviso":"neutro"}>{r.pontos} {r.pontos===1?"ponto":"pontos"}</Selo>} email={r.motivos.join(", ")||"sem sinal de risco"}/><p>{r.acao}</p><div className="pn-acoes"><a className="pn-botao contorno" href={linkDaPessoa(q.conta)}>Ficha</a>{r.nivel!=="baixo"&&<a className="pn-botao contorno" href={linkDaPessoa(q.conta)+"?parte=carta"}><Mail size={15} aria-hidden="true"/>Escrever</a>}</div></li>)}</ul>:<Vazio titulo="Ninguém neste nível agora"/>}
    {deste.length>6&&!todos&&<div className="pn-mais"><button type="button" className="pn-botao contorno" onClick={()=>ver(true)}>Ver {Math.min(40,deste.length)} pessoas</button></div>}
    <details className="gx-pesos"><summary><Settings2 size={15} aria-hidden="true"/>Ajustar a pontuação</summary><p className="pn-mudo">Os pontos de cada motivo. Ficam guardados só neste navegador.</p><div>
      {pesos.parado.map((x,i)=>campo(x.dias+" dias sem estudar",x.pontos,v=>salvar({...pesos,parado:pesos.parado.map((y,j)=>j===i?{...y,pontos:v}:y)})))}
      {pesos.queda.map((x,i)=>campo("Semana abaixo de "+Math.round(100*x.fracao)+"% do ritmo",x.pontos,v=>salvar({...pesos,queda:pesos.queda.map((y,j)=>j===i?{...y,pontos:v}:y)})))}
      {campo("Nenhuma questão em 7 dias",pesos.semana,v=>salvar({...pesos,semana:v}))}
      {pesos.vencimento.map((x,i)=>campo("Vence em "+x.dias+" dias, sem renovar",x.pontos,v=>salvar({...pesos,vencimento:pesos.vencimento.map((y,j)=>j===i?{...y,pontos:v}:y)})))}
      {campo("Moderado a partir de",pesos.moderado,v=>salvar({...pesos,moderado:v}))}{campo("Alto a partir de",pesos.alto,v=>salvar({...pesos,alto:v}))}</div>
      <button type="button" className="pn-botao contorno" onClick={()=>salvar(pesosPadrao)}>Voltar ao padrão</button></details>
  </Quadro>;
}
