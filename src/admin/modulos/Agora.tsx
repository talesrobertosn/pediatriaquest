import {useMemo,useState,type ReactNode} from "react";
import {ChevronRight,Download} from "lucide-react";
import {useTurma} from "../../componentes/Turma";
import gigi from "../../arte/turma/caderno-gigi.webp";
import dia from "../../arte/casa/desempenho-dia.webp";
import noite from "../../arte/casa/desempenho-noite.webp";
import {numero,texto,type Indicadores} from "../indicadores";
import {baixar,sinal,taxa,type Dia,type Pessoa} from "../pessoas";
import {enderecoDe,linkDaPessoa,type Parte} from "../rotas";
import {pendente} from "../triagem";
import {faixaDaNota} from "../../treino/notasComentario";
import {estudantes,recebido} from "../dados/calculos";
import {nomesPlanos,planos,reais} from "../dados/dinheiro";
import type {EstudoDoDia,Fontes,IdFonte} from "../dados/fontes";
import {fila,temperatura,type Pendencia} from "../dados/sinais";
import {usarFonte,usarPresentes,type Presente,type Vista} from "../dados/usarFonte";
import {curto,diaDe,haQuanto,hora} from "../dados/tempo";
import {SeloAcesso,usarAcessos} from "../ui/acesso";
import {Colunas} from "../ui/graficos";
import {Torres} from "../ui/torres";
import {Busca,Cabeca,ComFonte,Escolha,Mostrar,Numeros,Quadro,Quem,Selo,Vazio} from "../ui/kit";
import "../gestao.css";

type Acessos=ReturnType<typeof usarAcessos>;
const lida=<T,>(v:Vista<T>)=>v.estado==="pronto"?v.dados:null;
export function Agora({parte,dados}:{parte:Parte;dados:Indicadores}){
  const presentes=usarPresentes(),acessos=usarAcessos(),{escuro}=useTurma();
  const pessoas=usarFonte("pessoas"),agora=usarFonte("agora");
  const fracao=(n:number)=>dados.cadastros?(n/dados.cadastros).toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1})+" das contas":undefined;
  return <>
    <Cabeca parte={parte} arte={gigi} cena={escuro?noite:dia}/>
    {pessoas.estado!=="pronto"&&<Online lista={presentes}/>}
    <Mostrar vista={pessoas}>{lista=><Quadros lista={lista} presentes={presentes} acessos={acessos} agora={lida(agora)}/>}</Mostrar>
    <div className="pn-duas">
      <PedeAcao pessoas={pessoas}/>
      <LinhaDoDia pessoas={pessoas} agora={agora}/>
    </div>
    {agora.estado==="pronto"&&<Horas d={agora.dados}/>}
    <ComFonte fonte="dias">{dias=><Movimento dias={dias}/>}</ComFonte>
    <Quadro titulo="Desde o começo" descricao="Todas as contas, com a equipe."><Numeros itens={[
      {nome:"Contas",valor:dados.cadastros,href:enderecoDe("usuarios")},
      {nome:"Entraram em 7 dias",valor:dados.recentes,nota:fracao(dados.recentes)},
      {nome:"Com cópia na nuvem",valor:dados.copias,nota:fracao(dados.copias)}]}/></Quadro>
  </>;
}
export function Online({lista}:{lista:Presente[]|null|undefined}){
  return <Quadro titulo={lista?"Online agora · "+numero(lista.length):"Online agora"}
    descricao="Estudantes e equipe com o site aberto nos últimos 3 minutos.">
    {lista===undefined?<span>Conferindo presença…</span>:!lista?<span>Sem conexão com a lista de presença.</span>:
    <ul className="pn-online">{lista.map(p=><li key={p.id}><a href={linkDaPessoa(p.id)}>
      <Quem nome={p.nome} equipe={p.equipe}/>{p.eu&&<strong>Você</strong>}
    </a></li>)}</ul>}
  </Quadro>;
}

type IdLista="online"|"assinantes"|"compra"|"limite"|"estudaram"|"cadastros"|"ausentes";
const vazias:Record<IdLista,string>={online:"Ninguém online agora",assinantes:"Nenhum assinante entrou hoje ainda",compra:"Ninguém abriu uma compra hoje",limite:"Ninguém bateu o limite grátis",estudaram:"Ninguém estudou hoje ainda",cadastros:"Nenhuma conta nova hoje",ausentes:"Todos os assinantes entraram hoje"};
/** O topo do Orto: cada número abre a lista de quem está por trás dele. */
function Quadros({lista,presentes:todosPresentes,acessos:{acesso,sinais,ligado},agora}:{lista:Pessoa[];presentes:Presente[]|null|undefined;acessos:Acessos;agora:EstudoDoDia|null}){
  const [aba,abrir]=useState<IdLista>("online"),[busca,buscar]=useState(""),[limite,ver]=useState(12),cobrancas=usarFonte("cobrancas");
  // Contas de teste não entram em nenhum número daqui.
  const presentes=useMemo(()=>{const testes=new Set(lista.filter(p=>p.teste).map(p=>p.id));return todosPresentes&&todosPresentes.filter(p=>!testes.has(p.id))},[lista,todosPresentes]);
  const hoje=diaDe(Date.now()),online=useMemo(()=>new Set(presentes?.map(p=>p.id)),[presentes]),eu=presentes?.find(p=>p.eu)?.id;
  const visto=(p:Pessoa)=>Math.max(sinal(p),Date.parse(sinais.get(p.id)?.visto??"")||0),entrou=(p:Pessoa)=>online.has(p.id)||p.hoje>0||visto(p)>0&&diaDe(visto(p))===hoje;
  const gente=estudantes(lista),grupo=(p:Pessoa)=>acesso.get(p.id)?.grupo,pagantes=gente.filter(p=>grupo(p)==="assinante"),porHoje=(a:Pessoa,b:Pessoa)=>b.hoje-a.hoje||visto(b)-visto(a);
  const listas:Record<IdLista,Pessoa[]>={
    online:lista.filter(p=>online.has(p.id)).sort((a,b)=>Number(grupo(b)==="assinante")-Number(grupo(a)==="assinante")||porHoje(a,b)),
    assinantes:pagantes.filter(entrou).sort(porHoje),compra:gente.filter(p=>{const c=sinais.get(p.id)?.compra;return !!c&&grupo(p)!=="assinante"&&diaDe(c)===hoje}),
    limite:gente.filter(p=>sinais.get(p.id)?.bateu).sort(porHoje),estudaram:gente.filter(p=>p.hoje>0).sort(porHoje),
    cadastros:gente.filter(p=>diaDe(p.cadastro)===hoje).sort((a,b)=>Date.parse(b.cadastro)-Date.parse(a.cadastro)),ausentes:pagantes.filter(p=>!entrou(p)).sort((a,b)=>visto(b)-visto(a))};
  const respostas=listas.estudaram.reduce((t,p)=>t+p.hoje,0),dinheiro=lida(cobrancas),recebidoHoje=dinheiro&&recebido(dinheiro),onlinePagantes=listas.online.filter(p=>grupo(p)==="assinante").length,equipe=listas.online.filter(p=>p.equipe).length;
  const contra=(antes:number|undefined)=>antes===undefined?undefined:"ontem, até esta hora: "+numero(antes);
  const cartoes:{id?:IdLista;nome:string;valor:ReactNode;nota?:string;href?:string}[]=[
    {id:"assinantes",nome:"Assinantes hoje",valor:listas.assinantes.length,nota:"de "+pagantes.length+" com acesso pago"},
    {id:"estudaram",nome:"Estudaram",valor:listas.estudaram.length,nota:contra(agora?.ontem.estudaram)},
    {id:"estudaram",nome:"Respostas",valor:respostas,nota:contra(agora?.ontem.respostas)??"com as revisões"},
    {id:"cadastros",nome:"Contas novas",valor:listas.cadastros.length,nota:contra(agora?.ontem.cadastros)},
    ...(ligado?[{id:"compra" as const,nome:"Abriram uma compra",valor:listas.compra.length,nota:"e ainda não pagaram"},{id:"limite" as const,nome:"No limite grátis",valor:listas.limite.length,nota:"nas últimas 24 horas"}]:[{id:"ausentes" as const,nome:"Assinantes ausentes",valor:listas.ausentes.length,nota:"não entraram hoje"}]),
    ...(recebidoHoje?[{nome:"Recebido hoje",valor:reais(recebidoHoje.hoje),nota:"em 7 dias: "+reais(recebidoHoje.semana),href:enderecoDe("extrato")}]:[]),
    ...(ligado?[{id:"ausentes" as const,nome:"Assinantes ausentes",valor:listas.ausentes.length,nota:"não entraram hoje"}]:[])];
  const mostrar=(id:IdLista)=>{abrir(id);buscar("");ver(12);document.getElementById("gx-gente")?.scrollIntoView({block:"nearest",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})};
  const abas:[IdLista,string][]=[["online","Online"],["assinantes","Assinantes hoje"],["estudaram","Estudaram"],["cadastros","Contas novas"],...(ligado?[["compra","Abriram uma compra"],["limite","No limite"]] as [IdLista,string][]:[]),["ausentes","Assinantes ausentes"]];
  const achados=listas[aba].filter(p=>texto([p.nome,p.email].join(" ")).includes(texto(busca)));
  return <>
    <div className="gx-agora">
      <section className="pn-quadro gx-vivo" aria-label="Agora no site"><header><h2>Agora no site</h2><small>últimos 3 minutos</small></header>
        {presentes===undefined?<p className="pn-mudo">Conferindo presença…</p>:!presentes?<p className="pn-mudo">Sem conexão com a lista de presença.</p>:<>
          <button type="button" className="gx-total" aria-pressed={aba==="online"} onClick={()=>mostrar("online")}><strong>{numero(presentes.length)}</strong><span>{presentes.length===1?"pessoa online":"pessoas online"}</span></button>
          <div className="gx-barra" aria-hidden="true">{onlinePagantes>0&&<i className="gx-agua" style={{flexGrow:onlinePagantes}}/>}{presentes.length-onlinePagantes-equipe>0&&<i className="gx-castanho" style={{flexGrow:presentes.length-onlinePagantes-equipe}}/>}{equipe>0&&<i className="gx-cinza" style={{flexGrow:equipe}}/>}</div>
          <ul className="gx-legenda"><li><i className="gx-agua"/>Assinantes <b>{onlinePagantes}</b></li><li><i className="gx-castanho"/>Não assinantes <b>{Math.max(0,presentes.length-onlinePagantes-equipe)}</b></li>{equipe>0&&<li><i className="gx-cinza"/>Equipe <b>{equipe}</b></li>}</ul>
          <ul className="gx-rostos">{presentes.slice(0,14).map(p=><li key={p.id}><a href={linkDaPessoa(p.id)} title={p.nome+(p.eu?", você":"")} aria-label={p.nome}>{p.nome.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}</a></li>)}{presentes.length>14&&<li><button type="button" onClick={()=>mostrar("online")}>+{presentes.length-14}</button></li>}</ul></>}
      </section>
      <section className="pn-quadro gx-hoje" aria-label="Hoje"><header><h2>Hoje</h2><small>desde a meia-noite</small></header><div>{cartoes.map(c=>{const dentro=<><span>{c.nome}</span><strong>{typeof c.valor==="number"?numero(c.valor):c.valor}</strong>{c.nota&&<small>{c.nota}</small>}</>;return c.href?<a key={c.nome} href={c.href}>{dentro}</a>:<button key={c.nome} type="button" aria-pressed={aba===c.id} onClick={()=>mostrar(c.id!)}>{dentro}</button>})}</div>
        {pagantes.length>0&&<a className="gx-com-acesso" href={enderecoDe("assinantes")}><span>Com acesso pago <b>{pagantes.length}</b></span>{planos.map(p=><small key={p}>{nomesPlanos[p]} {pagantes.filter(x=>acesso.get(x.id)!.rotulo.endsWith(nomesPlanos[p].toLowerCase())).length}</small>)}{gente.some(p=>grupo(p)==="cortesia")&&<small>Cortesia {gente.filter(p=>grupo(p)==="cortesia").length}</small>}<ChevronRight size={16} aria-hidden="true"/></a>}</section>
    </div>
    <div id="gx-gente"><Quadro titulo={abas.find(a=>a[0]===aba)![1]} justo descricao="Toque numa pessoa para abrir a ficha." acoes={<a className="pn-botao contorno" href={enderecoDe("usuarios")}>Ver todas as pessoas</a>}>
      <div className="gx-quebra"><Escolha rotulo="Lista" valor={aba} mudar={id=>{abrir(id);buscar("");ver(12)}} opcoes={abas.map(([id,nome])=>[id,nome,id==="online"&&!presentes?undefined:listas[id].length] as const)}/></div>
      {listas[aba].length>8&&<div className="pn-filtros"><Busca rotulo="Buscar nesta lista" valor={busca} mudar={v=>{buscar(v);ver(12)}}/></div>}
      {achados.length?<ul className="gx-gente-lista">{achados.slice(0,limite).map(p=>{const s=sinais.get(p.id),a=acesso.get(p.id),livre=!p.equipe&&a?.grupo!=="assinante"&&a?.grupo!=="cortesia",t=s&&livre?temperatura(p,s,online.has(p.id)):null,e=agora?.estudaram.find(x=>x.conta===p.id);
        return <li key={p.id}><a href={linkDaPessoa(p.id)}><Quem nome={p.nome} email={p.email} equipe={p.equipe} selo={<>{!p.equipe&&<SeloAcesso a={a} gratis/>}{p.id===eu&&<Selo tom="marca">Você</Selo>}{t&&t.pontos>=2&&<Selo tom="aviso">{t.rotulo}</Selo>}</>}/>
          <span className="gx-faz">{online.has(p.id)?<b>Online agora</b>:visto(p)?"visto "+haQuanto(visto(p)):"nunca entrou"}{e&&<small>estudou das {hora(e.inicio)} às {hora(e.fim)}</small>}{s?.compra&&livre&&<small>abriu uma compra {haQuanto(s.compra)}</small>}{livre&&s&&s.usadas>0&&<small>{s.bateu?"bateu o limite grátis":s.usadas+" questões do limite usadas"}</small>}{aba==="cadastros"&&<small>conta criada às {hora(p.cadastro)}</small>}</span>
          <dl><div><dt>hoje</dt><dd>{numero(p.hoje)}</dd></div><div><dt>7 dias</dt><dd>{numero(p.semana)}</dd></div><div><dt>total</dt><dd>{numero(p.questoes)}</dd></div><div><dt>acerto</dt><dd>{p.corrigidas?taxa(p.acertos,p.corrigidas):"0"}</dd></div></dl></a></li>})}</ul>
        :aba==="online"&&!presentes?<Vazio titulo={presentes===null?"Sem conexão com a lista de presença":"Conferindo presença…"}/>:<Vazio titulo={busca?"Ninguém com esse nome nesta lista":vazias[aba]}/>}
      {achados.length>limite&&<div className="pn-mais"><button type="button" className="pn-botao contorno" onClick={()=>ver(n=>n+100)}>Ver mais</button><span className="pn-mudo">{numero(limite)} de {numero(achados.length)}</span></div>}
    </Quadro></div>
  </>;
}

const pesos=[["Urgente","erro"],["Importante","aviso"],["Conferir","marca"],["Oportunidade","neutro"]] as const;
const nomesFontes={relatos:"erros relatados",notas:"avaliações",avisosPagamento:"avisos do Mercado Pago",assinantes:"assinaturas",emailsHoje:"e-mails",decisoes:"decisões",pessoas:"pessoas",sinais:"sinais de acesso",cobrancas:"cobranças",agora:"estudo de hoje"} satisfies Partial<Record<IdFonte,string>>;
function cobertura(v:Partial<Record<keyof typeof nomesFontes,Vista<unknown>>>){
  const faltam:string[]=[],lendo:string[]=[];
  for(const k of Object.keys(v) as (keyof typeof nomesFontes)[]){
    const estado=v[k]?.estado;
    if(estado!=="pronto")(estado==="carregando"?lendo:faltam).push(nomesFontes[k]);
  }
  return {parcial:!!(faltam.length||lendo.length),aviso:<div role="status">
    {!!faltam.length&&<p className="pn-folga pn-mudo">Sem leitura agora: {faltam.join(", ")}. Use Atualizar para tentar de novo.</p>}
    {!!lendo.length&&<p className="pn-folga pn-mudo">Consultando {lendo.join(", ")}…</p>}
  </div>};
}
export function PedeAcao({pessoas}:{pessoas:Vista<Pessoa[]>}){
  const v={pessoas,sinais:usarFonte("sinais"),decisoes:usarFonte("decisoes"),relatos:usarFonte("relatos"),notas:usarFonte("notas"),avisosPagamento:usarFonte("avisosPagamento"),assinantes:usarFonte("assinantes"),emailsHoje:usarFonte("emailsHoje")};
  const [todos,ver]=useState(false),{parcial,aviso}=cobertura(v);
  const [filtro,filtrar]=useState("");
  const filaCompleta=fila({pessoas:lida(pessoas),sinais:lida(v.sinais),assinantes:lida(v.assinantes),avisos:lida(v.avisosPagamento),decisoes:lida(v.decisoes),emails:lida(v.emailsHoje),
    relatos:lida(v.relatos)?.filter(pendente).length??0,comentarios:lida(v.notas)?.filter(r=>faixaDaNota(r)==="prioridade").length??0});
  const opcoes=pesos.map(([nome],peso)=>[String(peso),nome,filaCompleta.filter(i=>i.peso===peso).length] as const).filter(([id,,n])=>n||id===filtro);
  const itens=filtro?filaCompleta.filter(i=>String(i.peso)===filtro):filaCompleta;
  const total=numero(filaCompleta.length),contagem=filtro?numero(itens.length)+" de "+total:total;
  const destino=(i:Pendencia)=>i.conta?linkDaPessoa(i.conta)+"?parte=assinatura":enderecoDe(i.parte!)+(i.consulta?"?filtro="+i.consulta:"");
  return <Quadro titulo={filaCompleta.length||filtro?"Pede ação · "+contagem:"Pede ação"} descricao="Do mais grave ao menos grave." justo>
    {aviso}
    {(opcoes.length>1||!!filtro)&&<div className="gx-quebra"><Escolha rotulo="Prioridade" valor={filtro} mudar={f=>{filtrar(f);ver(false)}} opcoes={[["","Todas",filaCompleta.length],...opcoes]}/></div>}
    {itens.length?<ul className="pn-acoes-lista gx-fila">{itens.slice(0,todos?undefined:8).map(i=><li key={i.id}><a href={destino(i)}><Selo tom={pesos[i.peso][1]}>{pesos[i.peso][0]}</Selo><span>{i.titulo}<small>{i.nota}</small></span><ChevronRight size={16} aria-hidden="true"/></a></li>)}</ul>
      :!parcial&&<p className="pn-folga">{filtro?"Nenhuma pendência nesta prioridade.":"Nada pendente."}</p>}
    {itens.length>8&&!todos&&<div className="pn-mais"><button type="button" className="pn-botao contorno" onClick={()=>ver(true)}>Ver os {itens.length}</button></div>}
  </Quadro>;
}

type Momento={em:number;titulo:string;nota:string;conta?:string;tipo:string};
/** O que aconteceu hoje, na ordem: contas, estudo, compras, e-mails e avisos. */
export function LinhaDoDia({pessoas:vp,agora:va}:{pessoas:Vista<Pessoa[]>;agora:Vista<EstudoDoDia>}){
  const pessoas=lida(vp),agora=lida(va);
  const v={pessoas:vp,agora:va,cobrancas:usarFonte("cobrancas"),emailsHoje:usarFonte("emailsHoje"),avisosPagamento:usarFonte("avisosPagamento")},[todos,ver]=useState(false);
  const {parcial,aviso}=cobertura(v);
  const itens=useMemo<Momento[]>(()=>{
    const hoje=diaDe(Date.now()),nome=new Map(pessoas?.map(p=>[p.id,p.nome||p.email||"Pessoa sem nome"])),de=(d:string|null)=>!!d&&diaDe(d)===hoje,estados:Record<Fontes["cobrancas"][number]["situacao"],string>={aprovada:"pagou",pendente:"gerou uma cobrança",recusada:"teve o pagamento recusado",estornada:"recebeu o dinheiro de volta",contestada:"contestou a cobrança"};
    return [
      ...(pessoas??[]).filter(p=>de(p.cadastro)).map(p=>({em:Date.parse(p.cadastro),titulo:nome.get(p.id)+" criou a conta",nota:p.confirmado?"e-mail confirmado":"e-mail pendente",conta:p.id,tipo:"acesso"})),
      ...(agora?.estudaram??[]).map(e=>({em:Date.parse(e.fim),titulo:(nome.get(e.conta)??"Uma pessoa")+" estudou",nota:e.respostas+(e.respostas===1?" resposta":" respostas")+(e.avaliadas?", "+taxa(e.certas,e.avaliadas)+" de acerto":""),conta:e.conta,tipo:"estudo"})),
      ...(lida(v.cobrancas)??[]).filter(c=>de(c.paga??c.criada)).map(c=>({em:Date.parse(c.paga??c.criada),titulo:(c.nome||c.email||"Uma pessoa")+" "+estados[c.situacao],nota:(c.plano?nomesPlanos[c.plano]+", ":"")+reais(c.centavos),conta:c.conta??undefined,tipo:"compra"})),
      ...(lida(v.emailsHoje)??[]).filter(e=>de(e.criado)).map(e=>({em:Date.parse(e.criado),titulo:"E-mail: "+e.assunto,nota:(e.conta&&nome.get(e.conta)||e.para||"equipe")+", "+e.situacao,conta:e.conta??undefined,tipo:"email"})),
      ...(lida(v.avisosPagamento)??[]).filter(a=>de(a.recebido)&&a.situacao==="erro").map(a=>({em:Date.parse(a.recebido),titulo:"Aviso do Mercado Pago com erro",nota:a.nome??"pessoa não identificada",tipo:"painel"}))
    ].sort((a,b)=>b.em-a.em)},[pessoas,agora,v.cobrancas,v.emailsHoje,v.avisosPagamento]);
  return <Quadro titulo="Linha do dia" descricao="O que aconteceu hoje, do mais recente ao mais antigo." justo>
    {aviso}
    {itens.length?<ol className="gx-linha">{itens.slice(0,todos?undefined:9).map((i,n)=><li key={n} className={i.tipo}><time>{hora(new Date(i.em).toISOString())}</time><span>{i.conta?<a href={linkDaPessoa(i.conta)}>{i.titulo}</a>:i.titulo}<small>{i.nota}</small></span></li>)}</ol>:!parcial&&<Vazio titulo="Nada registrado hoje ainda"/>}
    {itens.length>9&&!todos&&<div className="pn-mais"><button type="button" className="pn-botao contorno" onClick={()=>ver(true)}>Ver o dia inteiro</button><span className="pn-mudo">9 de {numero(itens.length)}</span></div>}
  </Quadro>;
}
function Horas({d}:{d:EstudoDoDia}){
  const [contra,trocar]=useState<"ontem"|"semana">("ontem"),atual=Number(new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",hour12:false,timeZone:"America/Sao_Paulo"})),antes=(h:EstudoDoDia["horas"][number])=>contra==="ontem"?h.ontem:h.semana/7;
  const pico=d.horas.reduce((m,h)=>h.semana>m.semana?h:m,d.horas[0]);
  return <Quadro titulo="Respostas por hora" descricao={"Estudantes, sem a equipe."+(pico?.semana?" Na última semana, o pico foi às "+pico.hora+"h.":"")} acoes={<Escolha rotulo="Comparar com" valor={contra} mudar={trocar} opcoes={[["ontem","Ontem"],["semana","Média de 7 dias"]]}/>}>
    <Torres titulo="Respostas por hora" altura={210} series={[{nome:"Hoje",cor:"agua"}]} marca={contra==="ontem"?"Ontem, na mesma hora":"Média dos 7 dias anteriores"} pontos={d.horas.map(h=>({curto:h.hora+"h",longo:h.hora+"h às "+(h.hora+1)+"h",partes:[h.hoje],marca:Math.round(antes(h)),parcial:h.hora===atual}))}/></Quadro>;
}
export function Movimento({dias}:{dias:Dia[]}){
  const [n,escolher]=useState<"7"|"14"|"30">("14");
  const lista=dias.slice(-Number(n)),rotulos=lista.map(d=>curto(d.dia));
  return <>
    <div className="pn-linha"><h2>Dia a dia</h2><Escolha rotulo="Período" valor={n} opcoes={[["7","7 dias"],["14","14 dias"],["30","30 dias"]]} mudar={escolher}/>
      <button type="button" className="pn-botao contorno" onClick={()=>baixar("movimento",[["Dia","Cadastros","Acessos"],...lista.map(d=>[d.dia,d.cadastros,d.acessos])])}><Download size={16} aria-hidden="true"/>Exportar CSV</button></div>
    <div className="pn-duas">
      <Quadro titulo="Cadastros por dia" descricao="Contas criadas, com a equipe."><Colunas titulo="Cadastros por dia" rotulos={rotulos} parcial series={[{nome:"Cadastros",valores:lista.map(d=>d.cadastros)}]}/></Quadro>
      <Quadro titulo="Acessos por dia" descricao="Contas que fizeram login no dia, com a equipe. Acessos antigos podem faltar depois que a sessão termina."><Colunas titulo="Acessos por dia" rotulos={rotulos} parcial series={[{nome:"Contas",valores:lista.map(d=>d.acessos)}]}/></Quadro>
    </div>
  </>;
}
