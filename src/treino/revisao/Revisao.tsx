import {useEffect,useMemo,useState,type ReactNode} from "react";
import {ArrowRight,BookOpen,CalendarCheck,CalendarDays,ChartNoAxesColumn,ChevronRight,CircleHelp,Clock3,Gauge,Layers,ListChecks,Play,Trophy,X,Zap} from "lucide-react";
import {INTERVALOS,type RegistroQuestao} from "../../estado/revisao";
import {inicioDia,planoRevisao,revisoesFeitasHoje,vencimentoDe,type DiaRevisao} from "../../estado/planoRevisao";
import {chaveDoDia,diaDaSemana,FUSO_DIA,inicioDaChave} from "../../util/dia";
import {contar as contarFila,montarFila} from "../../flashcards/fila";
import {useProgresso} from "../../flashcards/progresso";
import {lerConsulta} from "../../rota";
import {contar,linkQuestao,maiuscula,milhar,origem,Segmentos,Topo,Vazio} from "../cadernos/Comuns";
import {usarAlbum} from "../conquistas/album";
import {Barra,Medalha} from "../conquistas/Medalha";
import {useResumos} from "../cronograma/apoio";
import {edicoesTep} from "../desempenho/frequencia";
import type {Estado} from "../desempenho/metricas";
import {chaveDados,chaveSessao,gravar,lembrarAntes,ler,mudarLembrarAntes,rodadas} from "../historico";
import {dataValida,duracao,lerPlano,limites,observarRitmo,salvarRitmoRevisao,type Plano} from "../ritmo";
import {Janela} from "../sessao/Leitura";
import {corDaArea} from "../temas/areas";
import {usarLivros} from "../../biblioteca/dados";
import {resumoDaQuestao} from "../../biblioteca/resumoDaQuestao";
import {montarRanking,recortar} from "../temas/ranking";
import type {PainelProps,Questao} from "../tipos";
import {Analise} from "./Analise";
import {usarRetratos} from "./usarRetratos";
import {Calendario} from "./Calendario";
import {atende,DIA_CONTA,eventosDe,FILTRO,motivo,ORDENS,ordenar,porDia,resgatadas,resgate,SEGUNDOS_PADRAO,segundosPorRevisao,sequencia,SITUACOES,TODOS_SIMULADOS,vencida,type Filtro,type Ordem,type Registros,type Situacao} from "./painel";
import "./revisao.css";

/*
 * Revisão (rota #/revisao), copiada do Orto Questões (src/paginas/Revisao.tsx): o passo de hoje, os filtros, quanto cabe
 * agora, o plano para o acumulado, o calendário, a análise, a fila explicada e o ritmo com simulação.
 */
const POR_PAGINA=20, DIAS=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"], CHAVE_AREAS="ped:revisao:areas", CHAVE_COMPACTO="ped:revisao:compacto", CHAVE_FLASH="ped:revisao:esconder-flashcards";
const daConta=(nome:string)=>chaveDados.replace("ped:estudo:v1","ped:revisao:"+nome);
function lerMetas(chave:string){
  const v=ler<unknown>(chave,[]);
  return Array.isArray(v)?[...new Set(v.filter(dataValida))].sort().slice(-800):[];
}
const dataDe=(ms:number)=>new Date(ms).toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:"2-digit",timeZone:FUSO_DIA}).replace(".","");
const quantas=(n:number)=>milhar(n)+(n===1?" questão":" questões");
const SECOES:[string,string,typeof Zap][]=[["rv-topo","Hoje",CalendarCheck],["rv-sessao","Próximo passo",Zap],["rv-calendario","Calendário",CalendarDays],["rv-aprendizado","Aprendizado",ChartNoAxesColumn],
  ["rv-fila","Explorar a fila",ListChecks],["rv-extras","Flashcards e conquistas",Trophy],["rv-ritmo","Seu ritmo",Gauge],["rv-regra","Como funciona",CircleHelp]];
const irA=(id:string)=>document.getElementById(id)?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});

function NestaPagina(){
  const [atual,marcar]=useState(SECOES[0][0]);
  useEffect(()=>{
    const obs=new IntersectionObserver(es=>{for(const e of es) if(e.isIntersecting) marcar(e.target.id)},{rootMargin:"-25% 0px -65% 0px"});
    for(const [id] of SECOES){const el=document.getElementById(id);if(el) obs.observe(el)}
    return ()=>obs.disconnect();
  },[]);
  return <nav className="rv-nav" aria-label="Nesta página">{SECOES.map(([id,nome,Icone])=>
    <button type="button" key={id} aria-current={atual===id?"true":undefined} onClick={()=>irA(id)}><Icone size={16} aria-hidden="true"/>{nome}</button>)}</nav>;
}

const Cabeca=({titulo,texto,children}:{titulo:string;texto?:string;children?:ReactNode})=>
  <header className="rv-cabeca"><div><h2>{titulo}</h2>{texto&&<p>{texto}</p>}</div>{children}</header>;

/** Quanto da meta de hoje já foi feito. */
function Anel({feitas,total}:{feitas:number;total:number}){
  return <svg className="rv-anel" viewBox="0 0 88 88" role="img" aria-label={feitas+" de "+total+" revisões de hoje feitas"}>
    <circle cx="44" cy="44" r="36"/>{feitas>0&&<circle cx="44" cy="44" r="36" pathLength="100" strokeDasharray={`${Math.min(100,feitas/Math.max(1,total)*100)} 100`} transform="rotate(-90 44 44)"/>}
    <text x="44" y="44" textAnchor="middle">{feitas}</text><text className="rv-anel__total" x="44" y="61" textAnchor="middle">de {total}</text></svg>;
}

function Previa({ids,titulo,mapa,registros,niveis,agora,minutos,restantes,fechar,comecar}:{ids:string[];titulo:string;mapa:Map<string,Questao>;registros:Registros;niveis:Map<string,number>;
  agora:number;minutos:number;restantes:number;fechar:()=>void;comecar:()=>void}){
  const [lembrar,marcar]=useState(lembrarAntes);
  return <Janela titulo={titulo} fechar={fechar}><div className="rv-previa">
    <p className="rv-previa__numero"><b>{ids.length}</b> {ids.length===1?"questão":"questões"}, cerca de {minutos} min</p>
    <ul className="rv-previa__areas">{contar(ids.map(id=>mapa.get(id)?.tema??"Outros temas")).map(([a,n])=><li key={a}><i style={{background:corDaArea(a)}}/>{a} <b>{n}</b></li>)}</ul>
    <details><summary>Por que estas questões?</summary><ul className="rv-previa__motivos">{ids.slice(0,30).map(id=><li key={id}><b>{origem(mapa.get(id)!)}</b><span>{motivo(id,registros[id],niveis,agora)}</span></li>)}</ul>
      {ids.length>30&&<p>E mais {ids.length-30} na mesma sessão.</p>}</details>
    <label className="rv-lembrar"><input type="checkbox" checked={lembrar} onChange={e=>{mudarLembrarAntes(e.target.checked);marcar(e.target.checked)}}/>
      <span><b>Tentar lembrar antes das alternativas</b><small>Leia o enunciado, responda de cabeça e só então mostre as opções.</small></span></label>
    <p className="rv-nota">{restantes>0?(restantes===1?"Outra pendência continua guardada":milhar(restantes)+" pendências continuam guardadas")+". Dá para parar depois deste passo.":"Esta sessão cobre todas as pendências do recorte."}</p>
    <div className="ped-linha"><button type="button" className="ped-principal" autoFocus onClick={comecar}>Começar <ArrowRight aria-hidden="true"/></button><button type="button" onClick={fechar}>Voltar</button></div>
  </div></Janela>;
}

function Flashcards({agora}:{agora:number}){
  const p=useProgresso();
  const [escondido,esconder]=useState(()=>ler(CHAVE_FLASH,false));
  const mudar=(v:boolean)=>{gravar(CHAVE_FLASH,v);esconder(v)};
  const fila=useMemo(()=>contarFila(montarFila(Object.keys(p.cartoes),p,agora)),[p,agora]), hoje=fila.aprender+fila.revisar;
  if(escondido) return <p><button type="button" className="cd-leve" onClick={()=>mudar(false)}><Layers size={16} aria-hidden="true"/> Mostrar os flashcards de hoje</button></p>;
  return <article className="rv-folha rv-flash"><Layers size={24} aria-hidden="true"/><div><h3>Flashcards de hoje</h3>
    <p>{hoje?(hoje===1?"1 cartão pede":milhar(hoje)+" cartões pedem")+" revisão hoje.":"Nenhum cartão para rever hoje."} A fila deles é separada da fila das questões.</p></div>
    <a className="cd-leve" href="#/flashcards">{hoje?"Revisar flashcards":"Abrir os flashcards"}</a>
    <button type="button" className="rv-fechar" aria-label="Esconder os flashcards desta página" title="Esconder" onClick={()=>mudar(true)}><X size={17}/></button></article>;
}

export function Revisao({questoes,dados,iniciar,registro,itens,agora,aoMudarRitmo}:PainelProps&{registro:Record<string,RegistroQuestao>;itens:Estado[];agora:number;aoMudarRitmo:()=>void}){
  const hoje=chaveDoDia(agora);
  const mapa=useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const todos=useMemo(()=>Object.fromEntries(Object.entries(registro).filter(([id])=>mapa.has(id))) as Registros,[registro,mapa]);
  const [ritmo,mudarRitmo]=useState(lerPlano);
  const [rascunho,rascunhar]=useState<Plano>(ritmo);
  const [falhou,falhar]=useState<"modo"|"simulacao"|null>(null);
  const [recalculado,avisarMudanca]=useState(false);
  function conferirRitmo(){
    const salvo=lerPlano();
    if(JSON.stringify(salvo)===JSON.stringify(ritmo)) return false;
    const mudouTeto=ritmo.teto!==rascunho.teto || ritmo.retomadaEm!==rascunho.retomadaEm;
    // Cada dia é uma escolha independente. Não desfazer na outra aba uma folga
    // que o rascunho desta aba não chegou a alterar.
    const folgas=DIAS.map((_,i)=>i).filter(i=>{
      const escolhido=rascunho.folgas.includes(i);
      return escolhido===ritmo.folgas.includes(i)?salvo.folgas.includes(i):escolhido;
    });
    mudarRitmo(salvo);
    rascunhar({...salvo,folgas,
      ...(mudouTeto?{teto:rascunho.teto,modo:rascunho.modo,retomadaEm:rascunho.retomadaEm}:{})});
    avisarMudanca(true);
    falhar(null);
    return true;
  }
  useEffect(()=>observarRitmo(conferirRitmo),[ritmo,rascunho]); // eslint-disable-line react-hooks/exhaustive-deps
  const [compacto,compactar]=useState(()=>ler(CHAVE_COMPACTO,false));
  const [filtro,filtrar]=useState<Filtro>(()=>{
    const pedida=lerConsulta().get("area"), salvas=ler<unknown>(CHAVE_AREAS,[]);
    return {...FILTRO,areas:pedida?[pedida]:Array.isArray(salvas)?salvas.filter(a=>typeof a==="string"):[]};
  });
  const [ordem,mudarOrdem]=useState<Ordem>("recomendada");
  const [pagina,paginar]=useState(0);
  const [aberta,abrir]=useState("");
  const [unidade,porUnidade]=useState<"tempo"|"questoes">("tempo");
  const [tempo,definirTempo]=useState(10);
  const [quantidade,definirQuantidade]=useState(10);
  const [dia,mostrarDia]=useState<{chave:string}>();
  const [previa,prever]=useState<{ids:string[];titulo:string}>();

  const segundos=useMemo(()=>segundosPorRevisao(dados.historico),[dados.historico]);
  const minutos=(n:number)=>Math.max(1,Math.ceil(n*segundos/60));
  const curta=Math.max(1,Math.floor(300/segundos)), tetoLeve=curta>=10?10:5;
  const leve=ritmo.modo==="leve", folga=ritmo.folgas.includes(diaDaSemana(hoje));
  const mudarFiltro=(parte:Partial<Filtro>)=>{const novo={...filtro,...parte};filtrar(novo);gravar(CHAVE_AREAS,novo.areas);paginar(0);abrir("")};
  const filtrado=!!(filtro.areas.length||filtro.prova||filtro.assunto||filtro.estado!=="todas");

  // Quanto cada assunto cai no TEP (1 a 4), para dizer por que uma questão vem antes.
  const niveis=useMemo(()=>{
    const porAssunto=new Map(montarRanking(recortar(edicoesTep(itens),"todas")).assuntos.map(a=>[a.area+"\n"+a.nome,a.nivel]));
    return new Map(questoes.map(q=>[q.id,porAssunto.get(q.tema+"\n"+q.subtema)??0]));
  },[itens,questoes]);
  const pendentesGerais=useMemo(()=>Object.keys(todos).filter(id=>vencimentoDe(todos[id])!==null),[todos]);
  const vencidasGerais=pendentesGerais.filter(id=>vencida(todos[id],agora)).length;
  const planoGeral=useMemo(()=>planoRevisao(questoes,todos,400,ritmo,agora),[questoes,todos,ritmo,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const dentro=(id:string)=>atende(mapa.get(id)!,todos[id],filtro,agora);
  const plano=useMemo(()=>filtrado?new Map([...planoGeral].map(([k,d]):[string,DiaRevisao]=>{
    const ids=d.ids.filter(dentro);
    return [k,{...d,ids,atrasadas:ids.filter(id=>inicioDia(vencimentoDe(todos[id])??d.inicio)<inicioDia(d.inicio)).length}];
  })):planoGeral,[planoGeral,filtro,todos,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const registrosDoFiltro=useMemo(()=>filtrado?Object.fromEntries(Object.entries(todos).filter(([id])=>dentro(id))):todos,[todos,filtro,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const historico=useMemo(()=>dados.historico.filter(t=>mapa.has(t.id)&&(!filtrado||registrosDoFiltro[t.id])),[dados.historico,mapa,registrosDoFiltro]); // eslint-disable-line react-hooks/exhaustive-deps
  const eventos=useMemo(()=>eventosDe(historico),[historico]);
  const eventosGerais=useMemo(()=>eventosDe(dados.historico.filter(t=>mapa.has(t.id))),[dados.historico,mapa]);
  const pendentes=pendentesGerais.filter(id=>registrosDoFiltro[id]);
  const fila=useMemo(()=>ordenar(pendentes,todos,niveis,ordem,agora),[todos,registrosDoFiltro,niveis,ordem,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const idsHoje=useMemo(()=>ordenar(plano.get(hoje)?.ids??[],todos,niveis,"recomendada",agora),[plano,todos,niveis,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const vencidas=pendentes.filter(id=>vencida(todos[id],agora)).length;
  const planejada=useMemo(()=>new Map([...planoGeral].flatMap(([,d])=>d.ids.map(id=>[id,d.inicio] as const))),[planoGeral]);
  const proxima=[...plano.values()].filter(d=>d.chave>hoje&&d.ids.length).sort((a,b)=>a.inicio-b.inicio)[0];
  const feitas=revisoesFeitasHoje(registrosDoFiltro,agora);

  // O dia em que a fila de hoje acabou conta na sequência, mesmo com menos de dez revisões.
  const chaveMetas=daConta("dias-meta");
  const [metas,guardarMetas]=useState(()=>lerMetas(chaveMetas));
  const [erroMeta,avisarMeta]=useState(false);
  const feitasGerais=revisoesFeitasHoje(todos,agora), zerou=feitasGerais>0&&!planoGeral.get(hoje)?.ids.length;
  useEffect(()=>{
    // A aba pode ter ficado aberta enquanto outra completava a fila anterior.
    const salvas=lerMetas(chaveMetas);
    // Uma data anterior à janela completa não deve expulsar uma mais recente.
    if(zerou && !salvas.includes(hoje) && (salvas.length<800 || salvas[0]<hoje)){
      const novas=[...salvas,hoje].sort().slice(-800);
      if(gravar(chaveMetas,novas)){
        guardarMetas(novas);avisarMeta(false);
      }else{
        guardarMetas(salvas);avisarMeta(true);
      }
    }else{
      guardarMetas(salvas);avisarMeta(false);
    }
  },[chaveMetas,zerou,hoje,agora]);
  useEffect(()=>{
    function sincronizar(e:StorageEvent){
      if(e.key!==null && e.key!==chaveMetas) return;
      const salvas=lerMetas(chaveMetas);
      guardarMetas(salvas);
      if(salvas.includes(hoje)) avisarMeta(false);
    }
    window.addEventListener("storage",sincronizar);
    return ()=>window.removeEventListener("storage",sincronizar);
  },[chaveMetas,hoje]);
  const seq=useMemo(()=>sequencia(porDia(eventosGerais),metas,ritmo.folgas,agora),[eventosGerais,metas,ritmo,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  const {retratos,erro:erroRetratos}=usarRetratos(daConta("retratos"),hoje,vencidasGerais,pendentesGerais.length);

  const emAndamento=useMemo(()=>rodadas().map(r=>({r,s:ler<{pos?:number;fim?:unknown}|null>(chaveSessao(r.chave),null)})).find(({r,s})=>r.revisao&&s&&!s.fim),[]);
  const prova=ritmo.dataProva>hoje?ritmo.dataProva:"";
  const previsao=useMemo(()=>resgate(todos,ritmo,prova,agora),[todos,ritmo,prova,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  // Só uma retomada ainda não aplicada começa hoje. A que já foi salva continua contando os dias.
  const inicioSimulado=rascunho.retomadaEm && rascunho.retomadaEm!==ritmo.retomadaEm?hoje:rascunho.retomadaEm;
  const ensaio=useMemo(()=>({...rascunho,retomadaEm:inicioSimulado,limite:Math.min(rascunho.teto??Infinity,Math.floor(rascunho.minutos/duracao))}),[rascunho,inicioSimulado]);
  const simulacao=useMemo(()=>resgate(todos,ensaio,prova,agora),[todos,ensaio,prova,hoje]); // eslint-disable-line react-hooks/exhaustive-deps
  function aplicar(p:Pick<Plano,"teto"|"folgas"|"modo"|"retomadaEm">,origem:"modo"|"simulacao"="modo"){
    if(conferirRitmo()) return;
    if(!salvarRitmoRevisao(p)){falhar(origem);return}
    falhar(null);avisarMudanca(false);const novo=lerPlano();mudarRitmo(novo);rascunhar(novo);aoMudarRitmo();
  }
  const ver=(ids:string[],titulo:string)=>{if(ids.length) prever({ids,titulo})};

  const provas=useMemo(()=>[...new Map(pendentesGerais.map(id=>[mapa.get(id)!.prova.id,mapa.get(id)!.prova])).values()].sort((a,b)=>b.ano-a.ano||a.nome.localeCompare(b.nome,"pt-BR",{numeric:true})),[pendentesGerais,mapa]);
  const assuntos=useMemo(()=>[...new Set(pendentesGerais.map(id=>mapa.get(id)!).filter(q=>!filtro.areas.length||filtro.areas.includes(q.tema)).map(q=>q.subtema).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[pendentesGerais,mapa,filtro.areas]);
  const areas=contar(pendentesGerais.filter(id=>atende(mapa.get(id)!,todos[id],{...filtro,areas:[]},agora)).map(id=>mapa.get(id)!.tema));
  const daSituacao=(estado:Situacao)=>fila.filter(id=>atende(mapa.get(id)!,todos[id],{...FILTRO,estado},agora));
  const frequentes=ordenar(fila.filter(id=>todos[id].c===false&&(niveis.get(id)??0)>=3),todos,niveis,"incidencia",agora);
  const incertas=daSituacao("incertas");
  const resumos=useResumos(),livros=usarLivros();
  const leituras=useMemo(()=>{
    if(!resumos||!livros) return [];
    const porId=new Map(resumos.map(r=>[r.id,r]));
    return contar(fila.filter(id=>todos[id].c===false).map(id=>resumoDaQuestao(livros,mapa.get(id)!)?.id??"")).slice(0,4).map(([id,n])=>({r:porId.get(id)!,n})).filter(x=>x.r);
  },[resumos,livros,fila,todos,mapa]);
  const album=usarAlbum(dados,questoes);
  const emblemas=[2,6,17,10].map(id=>album.emblemas.find(e=>e.id===id)).filter(e=>!!e);
  const montada=[...idsHoje,...fila.filter(id=>!idsHoje.includes(id))].slice(0,unidade==="tempo"?Math.max(1,Math.floor(tempo*60/segundos)):quantidade);

  const areaUnica=filtro.areas.length===1?" de "+filtro.areas[0]:"";
  const titulo=idsHoje.length?quantas(idsHoje.length)+areaUnica+" para hoje":folga?"Hoje é dia de folga":feitas?"Revisão de hoje em dia":"Tudo em dia por aqui";
  const semDia=rascunho.folgas.length===7;
  const mesmoRitmo=rascunho.teto===ritmo.teto&&rascunho.retomadaEm===ritmo.retomadaEm&&[...rascunho.folgas].sort().join()===[...ritmo.folgas].sort().join();

  return <div className="rv">
    <div id="rv-topo" className={"rv-alvo"+(compacto?" rv--compacto":"")}><Topo id="rv-titulo" selo={"Revisão · "+maiuscula(dataDe(agora))} icone={CalendarCheck} cena="revisao" titulo={titulo}
      placas={<>
        <div><dt>Hoje</dt><dd className="rv-hoje"><Anel feitas={feitas} total={feitas+idsHoje.length}/><small>{idsHoje.length?(idsHoje.length===1?"falta 1":"faltam "+idsHoje.length):feitas?"seu passo está feito":"nada reservado"}</small></dd></div>
        <div title={"O dia conta com "+DIA_CONTA+" revisões ou com a fila de hoje zerada."}><dt>Sequência</dt><dd><strong>{seq.atual} {seq.atual===1?"dia":"dias"}</strong><small>{seq.hojeConta?"hoje já conta":folga?"a folga não quebra":DIA_CONTA+" revisões ou a fila do dia"}</small></dd></div>
        <div><dt>Pela frente</dt><dd><strong>{milhar(pendentes.length)}</strong><small>{proxima?"próximas em "+dataDe(proxima.inicio):"no ciclo de revisão"}</small></dd></div></>}>
      <p>{idsHoje.length?leve?<>Uma meta pequena de propósito, cerca de <b>{minutos(idsHoje.length)} min</b>. Esse passo já vale, e o restante continua guardado para outro dia.</>
          :vencidasGerais>idsHoje.length?<>Há <b>{quantas(vencidasGerais)}</b> com a revisão vencida. Hoje o seu ritmo reserva <b>{idsHoje.length}</b>{filtrado&&" neste recorte"}, cerca de {minutos(idsHoje.length)} min. Comece pelo que mais precisa de atenção.</>
          :<>Cerca de <b>{minutos(idsHoje.length)} min</b> para rever o que está na hora de voltar, a começar pelo que mais precisa de atenção.</>
        :folga?"O que venceria hoje passa para o próximo dia de estudo. Revisar agora é opcional."
        :feitas?<>Você já fez <b>{feitas} {feitas===1?"revisão":"revisões"}</b> hoje. Pode encerrar por aqui ou adiantar um pouco.</>
        :pendentes.length?"Nada vence hoje"+(filtrado?" neste recorte":"")+". As próximas já têm dia marcado."
        :"Responda questões e a revisão se organiza sozinha: o que você errou ou acertou na dúvida volta no dia certo."}</p>
      {erroMeta&&<p role="alert">Não foi possível salvar o dia de hoje na sequência. Confira o espaço disponível neste navegador.</p>}
      <div className="cd-acoes">{idsHoje.length?<>
          <button type="button" className="cd-acao" onClick={()=>ver(idsHoje,leve?"Seu passo leve de hoje":"Revisão de hoje")}><Zap aria-hidden="true"/><span><strong>Começar a revisão</strong><small>{quantas(idsHoje.length)} · cerca de {minutos(idsHoje.length)} min</small></span></button>
          {!leve&&idsHoje.length>curta&&<button type="button" className="cd-leve" onClick={()=>ver(idsHoje.slice(0,curta),"Sessão de cinco minutos")}><Clock3 size={16} aria-hidden="true"/> Só 5 minutos</button>}</>
        :<><a className="cd-acao" href="#/treinar"><Zap aria-hidden="true"/><span><strong>Treinar questões novas</strong><small>o que errar entra na revisão</small></span></a>
          {proxima&&<button type="button" className="cd-leve" onClick={()=>ver(proxima.ids.slice(0,curta),"Revisão adiantada")}>Adiantar {Math.min(curta,proxima.ids.length)} de {dataDe(proxima.inicio)}</button>}</>}</div>
      {emAndamento&&<a className="rv-continuar" href={"#/sessao/"+emAndamento.r.chave}><Play size={16} aria-hidden="true"/> Continuar a revisão em andamento<small>questão {Math.min((emAndamento.s?.pos??0)+1,emAndamento.r.ids.length)} de {emAndamento.r.ids.length}</small></a>}
    </Topo></div>

    <NestaPagina/>

    <section className="rv-folha rv-carga" aria-labelledby="rv-carga-titulo"><div><h2 id="rv-carga-titulo">Quanto cabe na sua rotina?</h2><p>Nenhuma pendência é apagada. Você só escolhe o esforço de cada dia.</p>
        <p className="rv-acoes"><button type="button" className="cd-vinculo" onClick={()=>irA("rv-ritmo")}>Personalizar o ritmo</button>
        <button type="button" className="cd-vinculo" aria-pressed={compacto} onClick={()=>{gravar(CHAVE_COMPACTO,!compacto);compactar(!compacto)}}>{compacto?"Mostrar a ilustração":"Esconder a ilustração"}</button></p></div>
      <div className="rv-modos">
        <button type="button" aria-pressed={leve} onClick={()=>aplicar({teto:tetoLeve,folgas:ritmo.folgas,modo:"leve"})}><strong>Modo leve</strong><span>Até {tetoLeve} por dia, uns 5 minutos</span></button>
        <button type="button" aria-pressed={!leve} onClick={()=>{if(leve) aplicar({teto:30,folgas:ritmo.folgas})}}><strong>Modo regular</strong><span>{leve?"Até 30 por dia":ritmo.retomadaEm?"Retomada gradual ativa":"Até "+ritmo.limite+" por dia"}</span></button>
      </div>{falhou==="modo"&&<p role="alert">Não deu para salvar neste navegador. Confira se ele permite guardar dados e tente de novo.</p>}</section>

    {pendentesGerais.length>0&&<section className="rv-folha rv-filtros" aria-label="O que você quer revisar?">
      <Cabeca titulo="O que você quer revisar?" texto="O recorte vale para a página toda. Ele não muda o ritmo nem as datas."/>
      <div className="rv-campos">
        <label>Prova<select value={filtro.prova} onChange={e=>mudarFiltro({prova:e.target.value})}><option value="">Todas as provas</option>
          {provas.some(p=>p.tipo==="simulado")&&<option value={TODOS_SIMULADOS}>Todos os Ped Simulados</option>}{provas.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
        <label>Assunto<select value={filtro.assunto} onChange={e=>mudarFiltro({assunto:e.target.value})}><option value="">Todos os assuntos</option>{assuntos.map(a=><option key={a}>{a}</option>)}</select></label>
        <label>Situação<select value={filtro.estado} onChange={e=>mudarFiltro({estado:e.target.value as Situacao})}>{Object.entries(SITUACOES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        {frequentes.length>0&&<button type="button" className="cd-leve" onClick={()=>ver(frequentes.slice(0,10),"Erros que mais caem")}>Erros que mais caem <b>{Math.min(10,frequentes.length)}</b></button>}
      </div>
      <div className="cd-etiquetas" role="group" aria-label="Áreas, uma ou mais"><button type="button" aria-pressed={!filtro.areas.length} onClick={()=>mudarFiltro({areas:[],assunto:""})}>Todas as áreas</button>
        {[...areas,...filtro.areas.filter(a=>!areas.some(x=>x[0]===a)).map((a):[string,number]=>[a,0])].map(([a,n])=><button type="button" key={a} aria-pressed={filtro.areas.includes(a)}
          onClick={()=>mudarFiltro({assunto:"",areas:filtro.areas.includes(a)?filtro.areas.filter(x=>x!==a):[...filtro.areas,a]})}><i className="rv-cor" style={{background:corDaArea(a)}}/>{a} <span>{n}</span></button>)}</div>
      {filtrado&&<p className="rv-acoes" role="status"><span>{milhar(pendentes.length)} {pendentes.length===1?"pendência":"pendências"} no recorte, {milhar(vencidas)} {vencidas===1?"vencida":"vencidas"}.</span><button type="button" className="cd-vinculo" onClick={()=>mudarFiltro(FILTRO)}>Limpar filtros</button></p>}
    </section>}

    <section className="rv-secao rv-alvo" id="rv-sessao">
      <div className="rv-dupla">
        <article className="rv-folha"><Cabeca titulo="Quanto tempo você tem agora?" texto="Uma sessão pequena também vale."/>
          <Segmentos nome="Escolher por tempo ou por questões" valor={unidade} aoMudar={porUnidade} opcoes={[["tempo","Por tempo"],["questoes","Por questões"]]}/>
          {unidade==="tempo"?<div className="rv-tempos">{[5,10,15].map(v=><button type="button" key={v} aria-pressed={tempo===v} onClick={()=>definirTempo(v)}><b>{v} min</b><small>umas {Math.max(1,Math.floor(v*60/segundos))} questões</small></button>)}</div>
            :<label className="rv-quantas">Quantas questões<input type="number" inputMode="numeric" min={1} max={Math.max(1,fila.length)} value={quantidade} onChange={e=>definirQuantidade(Math.max(1,Math.min(200,Math.floor(+e.target.value)||1)))}/></label>}
          <button type="button" className="cd-botao" disabled={!fila.length} onClick={()=>ver(montada,"Sessão no seu tempo")}>Ver minha sessão <ArrowRight size={16} aria-hidden="true"/></button>
          <p className="rv-nota">{fila.length?idsHoje.length?"Começa pelas de hoje; se couber mais, adianta as dos próximos dias.":"Sessão extra, com o que venceria nos próximos dias.":"Ainda não há questões na revisão."} {segundos===SEGUNDOS_PADRAO?"Tempo estimado em 40 segundos por questão.":"Tempo medido nas suas revisões."}</p>
        </article>
        <article className="rv-folha"><Cabeca titulo={vencidasGerais?milhar(vencidasGerais)+(vencidasGerais===1?" vencida":" vencidas")+", um passo por vez":"Sua fila está em dia"} texto="O ritmo espalha o acumulado pelos próximos dias."/>
          <dl className="rv-numeros rv-numeros--dois"><div><dt>Em dia até</dt><dd>{previsao.foraDaJanela?"mais de um ano":previsao.fim?dataDe(previsao.fim):"já está"}</dd></div><div><dt>Seu ritmo</dt><dd>{ritmo.limite+" por dia"}</dd></div></dl>
          {previsao.depoisDaProva>0&&<p className="rv-alerta"><b>{quantas(previsao.depoisDaProva)} {previsao.depoisDaProva===1?"ficaria":"ficariam"} para depois da prova</b>, em {dataDe(inicioDaChave(prova))}.{previsao.necessario?" Para ver todas antes, seriam umas "+previsao.necessario+" por dia de estudo.":""} <a href="#/cronograma">Ver o cronograma</a></p>}
          <p className="rv-nota">Conta só o que já está na fila, sem erros novos.</p>
          <button type="button" className="cd-leve" onClick={()=>irA("rv-ritmo")}>Simular outro ritmo</button></article>
      </div>
      {fila.length>0&&<article className="rv-folha"><Cabeca titulo="Onde uma revisão ajuda mais?"/>
        <div className="rv-prioridades">{([["certeza","Erros com certeza","Vale conferir o raciocínio que parecia seguro."],["reincidentes","Erros que voltaram","Releia a explicação antes de tentar outra vez."],["incertas","Dúvidas e chutes","Hora de trocar a sorte pelo raciocínio."]] as [Situacao,string,string][]).map(([estado,nome,texto])=>{
          const ids=daSituacao(estado);
          return <div key={estado}><strong>{milhar(ids.length)}</strong><h3>{nome}</h3><p>{texto}</p><button type="button" className="cd-leve" disabled={!ids.length} onClick={()=>ver(ids.slice(0,curta),nome)}>Revisar uns 5 min</button></div>})}</div></article>}
      {leituras.length>0&&<article className="rv-folha"><Cabeca titulo="Leituras ligadas aos seus erros" texto="Entender antes de repetir costuma render mais."/>
        <ul className="rv-leituras">{leituras.map(({r,n})=><li key={r.id}><a href={"#/resumos/"+r.id}><BookOpen size={17} aria-hidden="true"/><span><b>{r.titulo}</b><small>{n===1?"1 erro seu":n+" erros seus"} neste assunto · {r.minutos} min de leitura</small></span><ChevronRight size={17} aria-hidden="true"/></a></li>)}</ul></article>}
    </section>

    <section className="rv-secao rv-alvo" id="rv-calendario"><Cabeca titulo="O que vem pela frente?" texto="O que já foi feito e o que está planejado. Toque num dia para ver e revisar."/>
      <Calendario {...{mapa,eventos,plano,agora,dia,minutos,curta}} folgas={ritmo.folgas} aoRevisar={ver}/></section>

    <section className="rv-secao rv-alvo" id="rv-aprendizado">
      {erroRetratos&&<p className="rv-folha rv-aviso" role="alert">Não foi possível salvar o histórico da fila de hoje neste navegador.</p>}
      <Analise {...{registros:registrosDoFiltro,eventos,historico,mapa,plano,retratos,agora}} teto={ritmo.limite} aoDia={chave=>mostrarDia({chave})}/></section>

    <section className="rv-secao rv-alvo" id="rv-fila">
      <Cabeca titulo="Cada pendência, com o motivo" texto="Quando venceu, para quando está planejada e por que vale rever.">
        <label>Ordenar<select value={ordem} onChange={e=>{mudarOrdem(e.target.value as Ordem);paginar(0)}}>{Object.entries(ORDENS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></Cabeca>
      {!fila.length?<Vazio titulo={filtrado?"Nenhuma pendência neste recorte":"Nenhuma questão na revisão, ainda"} texto={filtrado?"Experimente limpar os filtros.":"Responda algumas questões: o que você errar ou acertar na dúvida aparece aqui."}>
          {filtrado?<button type="button" className="cd-leve" onClick={()=>mudarFiltro(FILTRO)}>Limpar filtros</button>:<a className="cd-leve" href="#/treinar">Treinar agora</a>}</Vazio>
        :<ul className="cd-lista">{fila.slice(pagina*POR_PAGINA,(pagina+1)*POR_PAGINA).map(id=>{
          const q=mapa.get(id)!, r=todos[id], v=vencimentoDe(r), p=planejada.get(id), h=dados.historico.filter(t=>t.id===id).sort((a,b)=>a.data-b.data);
          return <li key={id} className="rv-item"><div><small>{q.tema} · {origem(q)}</small><h3>{q.subtema||"Assunto não classificado"}</h3><p>{motivo(id,r,niveis,agora)}</p>
              <small>{v===null?"":(vencida(r,agora)?"Venceu ":"Vence ")+dataDe(v)+" · "}{p?p===inicioDia(agora)?"planejada para hoje":"planejada para "+dataDe(p):"sem dia no ritmo atual"}</small></div>
            <span className="rv-acoes"><button type="button" className="cd-leve" aria-expanded={aberta===id} onClick={()=>abrir(aberta===id?"":id)}>Histórico</button><button type="button" className="cd-leve" onClick={()=>ver([id],"Uma questão, com calma")}>Revisar</button></span>
            {aberta===id&&<div className="rv-trajeto"><ol>{h.map(t=><li key={t.data}><time>{new Date(t.data).toLocaleString("pt-BR",{timeZone:FUSO_DIA,dateStyle:"short",timeStyle:"short"})}</time>
              <span className="cd-etiqueta" data-tom={t.certa===null?undefined:t.certa?"acerto":"erro"}>{t.certa===null?"Sem correção":t.certa?"Acertou":"Errou"}</span>{t.confianca&&<span>{{chute:"chute",duvida:"na dúvida",seguro:"com certeza"}[t.confianca]}</span>}</li>)}</ol>
              <a className="cd-vinculo" href={linkQuestao(id)}>Abrir a questão e o comentário</a></div>}</li>})}</ul>}
      {fila.length>POR_PAGINA&&<div className="rv-paginas"><button type="button" className="cd-leve" disabled={!pagina} onClick={()=>{paginar(pagina-1);irA("rv-fila")}}>Anterior</button><span>Página {pagina+1} de {Math.ceil(fila.length/POR_PAGINA)}</span>
        <button type="button" className="cd-leve" disabled={(pagina+1)*POR_PAGINA>=fila.length} onClick={()=>{paginar(pagina+1);irA("rv-fila")}}>Próxima</button></div>}
    </section>

    <section className="rv-secao rv-alvo" id="rv-extras"><Flashcards agora={agora}/>
      <article className="rv-folha"><Cabeca titulo="Cada revisão conta" texto="Pequenos passos também constroem uma história."><a className="cd-leve" href="#/conquistas">Ver as conquistas</a></Cabeca>
        <ul className="rv-emblemas">{emblemas.map(e=><li key={e.id}><Medalha id={e.id} tamanho={56} bloqueada={!e.ganhou}/><div><b>{e.nome}</b><small>{e.descricao}</small>{!e.ganhou&&<Barra valor={e.valor} meta={e.meta} rotulo={e.nome}/>}</div></li>)}</ul>
        <p className="rv-nota">Até aqui: {milhar(eventosGerais.length)} {eventosGerais.length===1?"revisão feita":"revisões feitas"}, {milhar(resgatadas(dados.historico))} com atraso resgatadas e {seq.maior} {seq.maior===1?"dia":"dias"} na maior sequência.</p></article></section>

    <section className="rv-folha rv-secao rv-alvo" id="rv-ritmo"><Cabeca titulo="Seu ritmo, com previsão antes de salvar" texto="Os intervalos de cada questão continuam os mesmos. O ritmo só diz quantas cabem por dia."/>
      <div className="rv-campos"><label>Revisões por dia<select value={rascunho.teto??"livre"} onChange={e=>rascunhar({...rascunho,retomadaEm:undefined,modo:undefined,teto:e.target.value==="livre"?null:+e.target.value})}>
          {limites.map(v=><option key={v} value={v}>Até {v}, uns {minutos(v)} min</option>)}<option value="livre">Sem limite próprio</option></select></label>
        <fieldset><legend>Dias de folga</legend><div className="rv-folgas">{DIAS.map((d,i)=>{const sim=rascunho.folgas.includes(i);
          return <button type="button" key={d} aria-pressed={sim} disabled={!sim&&rascunho.folgas.length>=6} onClick={()=>rascunhar({...rascunho,folgas:sim?rascunho.folgas.filter(x=>x!==i):[...rascunho.folgas,i]})}>{d}</button>})}</div></fieldset></div>
      {recalculado&&!semDia&&!mesmoRitmo&&<p role="status">O ritmo mudou em outra aba. Confira a nova previsão antes de aplicar.</p>}
      {semDia?<p className="rv-alerta" role="alert">As folgas das duas abas ocupam a semana inteira. Libere pelo menos um dia para estudar.</p>
        :<p className="rv-alerta" role="status">{simulacao.vencidas?simulacao.foraDaJanela?"Neste ritmo, parte do acumulado passaria de um ano.":"Neste ritmo, o acumulado de hoje acaba em "+(simulacao.fim?dataDe(simulacao.fim):"breve")+".":"Não há revisão vencida para espalhar."}
        {simulacao.depoisDaProva>0&&" "+quantas(simulacao.depoisDaProva)+(simulacao.depoisDaProva===1?" ficaria":" ficariam")+" para depois da prova."}</p>}
      <div className="rv-acoes"><button type="button" className="cd-botao" disabled={mesmoRitmo||semDia} onClick={()=>aplicar({teto:rascunho.teto,folgas:rascunho.folgas,retomadaEm:inicioSimulado,modo:!rascunho.retomadaEm&&rascunho.teto!==null&&rascunho.teto<=tetoLeve?"leve":undefined},"simulacao")}>Usar este ritmo</button>
        <button type="button" className="cd-leve" onClick={()=>rascunhar({...rascunho,teto:15,modo:undefined,retomadaEm:hoje})}>Voltar aos poucos</button>
        {!mesmoRitmo&&<button type="button" className="cd-vinculo" onClick={()=>{rascunhar(ritmo);falhar(null);avisarMudanca(false)}}>Desfazer</button>}</div>
      {falhou==="simulacao"&&<p role="alert">Não foi possível salvar o ritmo neste navegador. Sua simulação continua disponível para tentar de novo.</p>}
      {rascunho.retomadaEm&&<p className="rv-nota">Voltar aos poucos: até 5 por dia nos três primeiros dias, 10 nos quatro seguintes e 15 depois.</p>}
      <p className="rv-nota">O tempo por dia do <a href="#/cronograma">cronograma</a> também limita as revisões. Folga não quebra a sequência.</p></section>

    <section className="rv-folha rv-secao rv-alvo" id="rv-regra"><Cabeca titulo="Quando cada questão volta?" texto="O intervalo começa na última resposta. A confiança que você marcou escolhe a escada, e um erro recomeça o ciclo."/>
      <div className="rv-escadas">{([["Chute",INTERVALOS.chute],["Dúvida",INTERVALOS.duvida],["Certeza",INTERVALOS.seguro]] as [string,number[]][]).map(([nome,dias])=><div key={nome}><h3>{nome}</h3><ol>{dias.map((d,i)=><li key={i}>{d===1?"1 dia":d+" dias"}</li>)}</ol></div>)}</div>
      <p className="rv-alerta"><b>Errou? A questão já entra na fila de hoje.</b> Se você errar de novo ao refazer, ela volta amanhã, com a cabeça descansada. Acertar logo depois de ler o comentário é reaprender; o reencontro dias depois é que confirma.</p>
      <p className="rv-nota">Acertar também na última etapa encerra o ciclo, e a questão sai da fila.</p>
      <div className="rv-acoes"><button type="button" className="cd-leve" disabled={!incertas.length} onClick={()=>ver(incertas.slice(0,20),"Dúvidas e chutes")}>Refazer dúvidas e chutes</button><a className="cd-leve" href="#/erros">Abrir o caderno de erros</a></div></section>

    {previa&&<Previa {...previa} {...{mapa,niveis,agora}} registros={todos} minutos={minutos(previa.ids.length)} restantes={pendentes.filter(id=>!previa.ids.includes(id)).length} fechar={()=>prever(undefined)} comecar={()=>iniciar(previa.ids,"treino",true)}/>}
  </div>;
}
