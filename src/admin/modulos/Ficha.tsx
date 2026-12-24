import {useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {BarChart3,CalendarDays,Clock,Flame,Star,TriangleAlert} from "lucide-react";
import {indicadores} from "../../treino/acervo";
import {numero} from "../indicadores";
import {taxa,type Pessoa} from "../pessoas";
import {nomesPlanos,reais} from "../dados/dinheiro";
import {aparelho,estadoPagamento,linhaDoTempo,type Evento,type FichaDaConta} from "../dados/ficha";
import {temperatura} from "../dados/sinais";
import {curto,data,dataHora,diaDe,haQuanto,hora} from "../dados/tempo";
import {diaPorExtenso} from "../dados/carteira";
import {usarFicha,usarMesa} from "../dados/usarFonte";
import {SeloAcesso,usarAcessos} from "../ui/acesso";
import {Torres} from "../ui/torres";
import {Carregando,Escolha,Faixa,Numeros,Pares,Quem,Recado,Selo,Vazio} from "../ui/kit";
import {Acoes,Carta,Registros} from "./AcoesFicha";
import {Reembolso,type Devolver} from "./Reembolso";
import "../gestao.css";

const partes=[["resumo","Resumo"],["atividade","Atividade"],["assinatura","Assinatura"],["carta","Carta"],["acoes","Ações"]] as const;
type Parte=(typeof partes)[number][0];
/** Tudo sobre a pessoa em uma página corrida, com o índice sempre à vista, como no Orto. */
export function Ficha({p,abrir,visita}:{p:Pessoa;abrir?:string;visita?:import("../dados/visitas").Visita}){
  const mesa=usarMesa(),{acesso,sinais}=usarAcessos();
  const corpo=useRef<HTMLElement>(null),[atual,marcar]=useState<Parte>("resumo");
  const {vista,reler}=usarFicha(p.id),f=vista.estado==="pronto"?vista.dados:null;
  const ir=(id:string,calmo=true)=>corpo.current?.querySelector("#ficha-"+id)?.scrollIntoView({block:"start",behavior:calmo&&!matchMedia("(prefers-reduced-motion:reduce)").matches?"smooth":"auto"});
  // A parte pedida no endereço abre assim que a ficha chega.
  useEffect(()=>{if(f&&abrir)ir(abrir,false)},[!!f,abrir]);
  useEffect(()=>{
    const caixa=corpo.current?.closest("dialog");
    if(!caixa||!f)return;
    const olhar=()=>{let v:Parte="resumo";for(const [id] of partes){const el=caixa.querySelector("#ficha-"+id);if(el&&el.getBoundingClientRect().top<170)v=id}
      if(caixa.scrollTop+caixa.clientHeight>=caixa.scrollHeight-4)v="acoes";marcar(v)};
    caixa.addEventListener("scroll",olhar,{passive:true});
    return ()=>caixa.removeEventListener("scroll",olhar);
  },[!!f]);
  const s=sinais.get(p.id),online=!!s?.visto&&Date.now()-Date.parse(s.visto)<180000;
  return <article className="pn-ficha gx-ficha" ref={corpo}>
    <div className="pn-ficha-topo"><Quem nome={p.nome} email={p.email} equipe={p.equipe} selo={<SeloAcesso a={acesso.get(p.id)} gratis={!p.equipe}/>}/>
      <p>{online&&<Selo tom="ok">Online agora</Selo>} {[p.etapa,p.prova].filter(Boolean).join(" · ")||"Perfil de estudo não informado"}</p></div>
    {f&&<nav className="gx-indice pn-escolha" aria-label="Partes da ficha">{partes.map(([id,nome])=><button key={id} type="button" aria-pressed={id===atual} onClick={()=>ir(id)}>{nome}</button>)}</nav>}
    <Parte id="resumo" titulo="Resumo">
      {visita&&<p>Viu planos em <strong>{dataHora(visita.ultima)}</strong> · {visita.aberturas===1?"1 visita":numero(visita.aberturas)+" visitas"}</p>}
      <Numeros itens={[{nome:"Hoje",valor:p.hoje},{nome:"7 dias",valor:p.semana},{nome:"Questões diferentes",valor:p.questoes},{nome:"Acerto na primeira",valor:taxa(p.acertos,p.corrigidas)},{nome:"Dias de estudo",valor:p.dias},{nome:"Respostas",valor:p.tentativas}]}/>
      {f&&<Leitura f={f} momento={s&&!p.equipe&&!s.plano?temperatura(p,s,online).rotulo:null}/>}
      <div className="gx-dupla"><div><h4>Como estuda</h4><Pares itens={[["Acerto na primeira tentativa",taxa(p.acertos,p.corrigidas)],["Acerto em todas as tentativas",taxa(p.certas,p.avaliadas)],["Primeiras respostas certas",numero(p.acertos)+" de "+numero(p.corrigidas)],
        ["Revisões",p.tentativas-p.questoes],["Respostas sem nota",p.tentativas-p.avaliadas],...(f?[["Questões favoritas",f.conta.favoritas],["Anotações",f.conta.notas]] as [string,ReactNode][]:[])]}/></div>
        <div><h4>Conta</h4><Pares itens={[["Cadastro",dataHora(p.cadastro)],["E-mail",<Selo key="e" tom={p.confirmado?"ok":"aviso"}>{p.confirmado?"Confirmado":"Pendente"}</Selo>],["Último login",dataHora(p.login)],["Última resposta",dataHora(p.ultima)],["Cópia na nuvem",p.copia?"Sim":"Não"],
          ...(f?[["Entra com",f.conta.google?"Google":"E-mail e senha"],["Visto no site",f.visto?haQuanto(f.visto):"Sem registro"],["No ranking",f.ranking.oculto?"Fora da lista":f.ranking.apelido??"Não entrou"],
            ...(f.limite?.ligado&&!f.assinatura&&!f.especial?.vale?[["Limite grátis",f.limite.usadas+" de "+f.limite.questoes+" em 24 h"]]:[])] as [string,ReactNode][]:[])]}/></div></div>
      {f&&f.questoes.length>0&&<Temas questoes={f.questoes}/>}
    </Parte>
    {mesa&&vista.estado==="carregando"&&<Carregando linhas={6}/>}
    {vista.estado==="ausente"&&<Faixa tom="aviso" titulo="Ficha completa ainda não instalada">O servidor ainda não tem a função que traz a linha do tempo, os pagamentos e as ações. Os totais acima são os da lista.</Faixa>}
    {(vista.estado==="falha"||vista.estado==="restrito")&&<Recado estado={vista.estado}/>}
    {vista.estado==="pronto"&&!f&&<Vazio titulo="Esta conta não existe mais"/>}
    {f&&<>
      <Parte id="atividade" titulo="Atividade" nota="Os últimos 30 dias, o horário em que estuda e tudo o que fez."><Atividade f={f}/></Parte>
      <Parte id="assinatura" titulo="Assinatura" nota="Plano, pagamentos, compras que não terminaram e avisos do Mercado Pago."><Assinatura f={f} feito={reler}/></Parte>
      <Parte id="carta" titulo="Carta" nota="Um e-mail escrito para esta pessoa, com a prévia antes de enviar."><Carta f={f} feito={reler}/></Parte>
      <Parte id="acoes" titulo="Ações" nota="Cada uma vale na hora e fica registrada abaixo."><Acoes f={f} feito={reler}/><h4>O que a equipe já fez aqui</h4><Registros f={f}/></Parte>
    </>}
  </article>;
}
const Parte=({id,titulo,nota,children}:{id:Parte;titulo:string;nota?:string;children:ReactNode})=>
  <section id={"ficha-"+id} aria-label={titulo}>{id!=="resumo"&&<header><h3>{titulo}</h3>{nota&&<p>{nota}</p>}</header>}{children}</section>;

type Tema={nome:string;n:number;primeira:number;agora:number};
/** O catálogo de temas é grande e só vem quando uma ficha com respostas abre. */
function usarTemas(questoes:FichaDaConta["questoes"]){
  const [mapa,definir]=useState<Map<string,string>|null|undefined>();
  useEffect(()=>{let vivo=true;indicadores().then(l=>{if(vivo)definir(new Map(l.map(q=>[q.id,q.tema])))},()=>{if(vivo)definir(null)});return ()=>{vivo=false}},[]);
  return useMemo(()=>{
    if(!mapa)return mapa;
    const temas=new Map<string,Tema>();
    for(const [id,primeira,agora] of questoes){
      const nome=mapa.get(id);
      if(!nome)continue;
      const t=temas.get(nome)??{nome,n:0,primeira:0,agora:0};
      t.n++;t.primeira+=primeira;t.agora+=agora;temas.set(nome,t);
    }
    return [...temas.values()].sort((a,b)=>b.n-a.n);
  },[mapa,questoes]);
}
function Achado({icone,titulo,children}:{icone:ReactNode;titulo:string;children:ReactNode}){return <li>{icone}<span><small>{titulo}</small>{children}</span></li>}
function Leitura({f,momento}:{f:FichaDaConta;momento:string|null}){
  const temas=usarTemas(f.questoes)?.filter(t=>t.n>=10).sort((a,b)=>b.agora/b.n-a.agora/a.n)??[];
  const pico=f.horas.indexOf(Math.max(...f.horas)),dias=f.dias.filter(d=>d.respostas>0).length,ritmo=dias>=20?"muito constante":dias>=10?"ritmo bom":dias>=3?"ainda irregular":"quase parado";
  const pct=(t:Tema)=>Math.round(100*t.agora/t.n)+"% em "+t.n+" questões";
  return <ul className="gx-achados">
    {f.horas[pico]>0&&<Achado icone={<Clock size={17} aria-hidden="true"/>} titulo="Quando estuda">Mais {pico<6?"de madrugada":pico<12?"de manhã":pico<18?"à tarde":"à noite"}, com pico das {pico}h às {pico+1}h</Achado>}
    <Achado icone={<CalendarDays size={17} aria-hidden="true"/>} titulo="Constância">{dias} de 30 dias com questões, {ritmo}</Achado>
    {temas[0]&&<Achado icone={<Star size={17} aria-hidden="true"/>} titulo="Tema mais forte"><b>{temas[0].nome}</b>, {pct(temas[0])}</Achado>}
    {temas.length>1&&<Achado icone={<TriangleAlert size={17} aria-hidden="true"/>} titulo="Tema mais fraco"><b>{temas.at(-1)!.nome}</b>, {pct(temas.at(-1)!)}</Achado>}
    {momento&&<Achado icone={<Flame size={17} aria-hidden="true"/>} titulo="Interesse em assinar">{momento}</Achado>}
  </ul>;
}
function Temas({questoes}:{questoes:FichaDaConta["questoes"]}){
  const temas=usarTemas(questoes),[todos,ver]=useState(false);
  if(temas===undefined)return <Carregando linhas={3}/>;
  if(!temas?.length)return null;
  return <div><h4><BarChart3 size={16} aria-hidden="true"/>Acerto por tema</h4><p className="pn-mudo">Última resposta de cada questão. Ao lado, quanto era na primeira.</p>
    <ol className="gx-temas">{temas.slice(0,todos?undefined:8).map(t=>{const a=Math.round(100*t.agora/t.n),b=Math.round(100*t.primeira/t.n);return <li key={t.nome}><span>{t.nome}<small>{t.n} {t.n===1?"questão":"questões"}</small></span><i aria-hidden="true"><b style={{width:a+"%"}}/></i><strong>{a}%<small>era {b}%</small></strong></li>})}</ol>
    {temas.length>8&&<button type="button" className="pn-botao contorno" onClick={()=>ver(!todos)}>{todos?"Mostrar menos":"Ver os "+temas.length+" temas"}</button>}</div>;
}

const filtros=[["tudo","Tudo"],["estudo","Estudo"],["acesso","Acessos"],["email","E-mails"],["compra","Compras"],["painel","Equipe"]] as const;
function Atividade({f}:{f:FichaDaConta}){
  const [filtro,filtrar]=useState<(typeof filtros)[number][0]>("tudo"),[dias,ver]=useState(5),eventos=useMemo(()=>linhaDoTempo(f),[f]);
  const vistos=eventos.filter(e=>filtro==="tudo"||e.tipo===filtro),porDia=new Map<string,Evento[]>(),total=f.dias.reduce((t,d)=>t+d.respostas,0);
  for(const e of vistos){const d=diaDe(e.em);porDia.set(d,[...porDia.get(d)??[],e])}
  const hoje=diaDe(Date.now());
  return <>
    {total?<div className="gx-dupla"><div><h4>Respostas por dia</h4><Torres titulo="Respostas por dia" altura={170} pontos={f.dias.map((d,i)=>({curto:curto(d.dia),longo:curto(d.dia),partes:[d.certas,d.avaliadas-d.certas,d.respostas-d.avaliadas],parcial:i===29,nota:d.questoes+(d.questoes===1?" questão diferente":" questões diferentes")}))} series={[{nome:"Certas",cor:"agua"},{nome:"Erradas",cor:"castanho"},{nome:"Sem nota",cor:"cinza"}]}/></div>
      <div><h4>Horário</h4><Torres titulo="Respostas por hora do dia" altura={170} pontos={f.horas.map((n,h)=>({curto:h+"h",longo:h+"h às "+(h+1)+"h",partes:[n]}))} series={[{nome:"Respostas",cor:"agua"}]}/></div></div>
      :<p className="pn-mudo">Nenhuma resposta nos últimos 30 dias.</p>}
    <h4>Linha do tempo</h4>
    <Escolha rotulo="O que mostrar" valor={filtro} mudar={v=>{filtrar(v);ver(5)}} opcoes={filtros.map(([id,nome])=>[id,nome,id==="tudo"?eventos.length:eventos.filter(e=>e.tipo===id).length] as const)}/>
    {!vistos.length&&<Vazio titulo="Nada aqui ainda"/>}
    {[...porDia].slice(0,dias).map(([dia,itens])=><section key={dia} className="gx-dia"><h5>{dia===hoje?"Hoje":diaPorExtenso(dia)}</h5><ol>{itens.map((e,i)=><li key={i} className={e.tipo}><time>{hora(e.em)}</time><span>{e.titulo}{e.nota&&<small>{e.nota}</small>}</span></li>)}</ol></section>)}
    {porDia.size>dias&&<button type="button" className="pn-botao contorno" onClick={()=>ver(dias+10)}>Ver dias anteriores</button>}
    {f.acessos.length>0&&<details className="pn-dados"><summary>Aparelhos conectados ({f.acessos.length})</summary><Pares itens={f.acessos.map(a=>[aparelho(a.aparelho)+", "+dataHora(a.criado),haQuanto(a.criado)] as [string,ReactNode])}/></details>}
  </>;
}
const meioDe=(m:string|null)=>m==="pix"?"Pix":m==="cartao"?"Cartão":"Não informado";
function Assinatura({f,feito}:{f:FichaDaConta;feito:()=>void}){
  const [devolver,abrir]=useState<Devolver|null>(null),a=f.assinatura,pagos=new Set(f.pagamentos.map(p=>p.pedido)),soltos=f.pedidos.filter(p=>!pagos.has(p.id));
  const pago=f.pagamentos.filter(p=>p.estado==="approved").reduce((t,p)=>t+p.centavos,0);
  return <>
    {a?<Numeros itens={[{nome:"Plano",valor:nomesPlanos[a.plano]},{nome:a.renova?"Renova em":"Vale até",valor:data(a.ate)},{nome:"Paga com",valor:meioDe(a.meio),nota:a.meio==="cartao"?(a.renova?"renova sozinho":"renovação desligada"):"precisa pagar de novo"},{nome:"Já pagou",valor:reais(pago)}]}/>
      :<Faixa>{f.especial?.vale?(f.especial.tipo==="teste"?"Conta de teste, sem plano pago.":"Acesso de cortesia"+(f.especial.ate?" até "+data(f.especial.ate):", sem prazo")+", sem plano pago."):pago?"Já assinou e hoje está sem acesso pago.":"Nunca pagou um plano."}</Faixa>}
    {f.pagamentos.length>0&&<><h4>Pagamentos</h4><ul className="gx-pagamentos">{f.pagamentos.map(p=>{const [nome,tom]=estadoPagamento(p.estado);return <li key={p.id}>
      <span><b>{reais(p.centavos)}</b><Selo tom={tom}>{nome}</Selo><small>{nomesPlanos[p.plano]}, {meioDe(p.meio)}, {dataHora(p.aprovado??p.atualizado)}</small>{p.inicio&&p.fim&&<small>Vale de {data(p.inicio)} a {data(p.fim)}</small>}<small>Número {p.id}{/^\d+$/.test(p.id)&&<> <a href={"https://www.mercadopago.com.br/activities?q="+p.id} target="_blank" rel="noopener noreferrer">abrir no Mercado Pago</a></>}</small></span>
      {p.estado==="approved"&&<button type="button" className="pn-botao contorno" onClick={()=>abrir({conta:f.conta.id,nome:f.conta.nome,pagamento:p.id,centavos:p.centavos,plano:p.plano,meio:p.meio,pago:p.aprovado})}>Reembolsar</button>}</li>})}</ul></>}
    {soltos.length>0&&<><h4>Compras que não terminaram</h4><Pares itens={soltos.map(p=>[nomesPlanos[p.plano]+", "+meioDe(p.meio)+", "+dataHora(p.criado),<Selo key={p.id} tom={estadoPagamento(p.estado)[1]}>{estadoPagamento(p.estado)[0]}</Selo>] as [string,ReactNode])}/></>}
    {f.avisos.length>0&&<details className="pn-dados"><summary>Avisos do Mercado Pago ({f.avisos.length})</summary><Pares itens={f.avisos.map(x=>[x.tipo+", "+dataHora(x.recebido),x.erro??x.situacao] as [string,ReactNode])}/></details>}
    {devolver&&<Reembolso p={devolver} fechar={()=>abrir(null)} feito={feito}/>}
  </>;
}
