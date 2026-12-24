import {SalaDaTurma} from "./conquistas/SalaDaTurma";
import {tabularDialogo} from "../componentes/usarFocoModal";
import {useEffect,useRef,useState} from "react";
import {ArrowRight,Flame,Star,X} from "lucide-react";
import {META_STREAK_DIARIA} from "../estado/streak";
import {useRota} from "../rota";
import {FAMILIAS,NIVEIS,VITRINE_MAXIMO,usarAlbum,usarVitrine,type Item} from "./conquistas/album";
import {Barra,Medalha,Pose} from "./conquistas/Medalha";
import bau from "../arte/emblemas/bau-secreto.webp";
import {gravar,ler} from "./historico";
import {usarPerfil} from "./minha/perfil";
import type {PainelProps} from "./tipos";
import "./minha-pagina.css";
import "./conquistas.css";

type Filtro="proximas"|"conquistadas"|"todas";
const ROTULOS:Record<Filtro,string>={proximas:"Próximas",conquistadas:"Conquistadas",todas:"Todas"};
const chaveFiltro="ped:conquistas:filtro";
const quando=(em:number|null)=>em?"Conquistado em "+new Date(em).toLocaleDateString("pt-BR"):"Conquistado";

function ItemArmario({e,naVitrine,familia}:{e:Item;naVitrine:boolean;familia?:string}){
  const oculta=e.secreta&&!e.ganhou;
  return <li className={"arm-item arm-item--"+e.nivel+(e.ganhou?" arm-item--tem":"")+(oculta?" arm-item--secreta":"")+(e.emBreve?" arm-item--breve":"")}>
    <span className="arm-item__arte">
      {oculta?<img className="arm-misterio" src={bau} alt="" width={84} height={84} decoding="async" loading="lazy"/>:<Medalha id={e.id} tamanho={84} bloqueada={!e.ganhou}/>}
      {naVitrine&&<span className="arm-item__vitrine" title="Na sua vitrine"><Star size={12}/></span>}
    </span>
    {familia&&<small className="arm-item__familia">{familia}</small>}
    <strong>{oculta?"Conquista secreta":e.nome}</strong>
    <small className="arm-item__descricao">{oculta?"Continue estudando para descobrir.":e.descricao}</small>
    {!oculta&&e.nivel!=="comum"&&<small className="arm-item__nivel">{NIVEIS[e.nivel]}</small>}
    {e.ganhou?<small className="arm-item__ok">{quando(e.em)}</small>:e.emBreve?<small className="arm-item__breve">Em breve</small>:
      !oculta&&<Barra valor={e.valor} meta={e.meta} rotulo={e.nome}/>}
  </li>;
}

/** Janela para escolher até três emblemas conquistados para a vitrine da ficha. */
function EscolherVitrine({aoFechar,ganhos,atuais,salvar}:{aoFechar:()=>void;ganhos:Item[];atuais:number[];salvar:(ids:number[])=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [escolhidos,definir]=useState(atuais);
  useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal()},[]);
  const alternar=(id:number)=>definir(l=>l.includes(id)?l.filter(x=>x!==id):l.length>=VITRINE_MAXIMO?l:[...l,id]);
  return <dialog onKeyDown={tabularDialogo} ref={ref} className="arm-janela" aria-label="Escolher emblemas da vitrine" onClose={aoFechar}
    onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
    <div className="arm-janela__corpo">
      <button type="button" className="arm-janela__fechar" aria-label="Fechar" onClick={()=>ref.current?.close()}><X size={20}/></button>
      <div><p className="cad-olho">Vitrine</p><h2>Escolha até {VITRINE_MAXIMO} emblemas</h2>
        <p>Eles aparecem na sua ficha, em Minha página. Ficam guardados só neste aparelho. Para o ranking, a escolha é feita na página do Ranking.</p></div>
      <div className="arm-slots arm-slots--janela" aria-label="Escolhidos">
        {Array.from({length:VITRINE_MAXIMO},(_,i)=>{const e=ganhos.find(g=>g.id===escolhidos[i]);
          return <span key={i} className={"arm-slot"+(e?" arm-slot--cheio":"")}>{e?<Medalha id={e.id} tamanho={48} rotulo={e.nome}/>:<span aria-hidden="true">{i+1}</span>}</span>})}
      </div>
      {!ganhos.length?<p>Você ainda não tem emblemas para mostrar. O primeiro chega com a primeira questão respondida.</p>:
        <ul className="arm-escolha">{ganhos.map(e=>{const marcado=escolhidos.includes(e.id);
          return <li key={e.id}><button type="button" aria-pressed={marcado} disabled={!marcado&&escolhidos.length>=VITRINE_MAXIMO} onClick={()=>alternar(e.id)}>
            <Medalha id={e.id} tamanho={52}/><span>{e.nome}</span></button></li>})}</ul>}
      <div className="arm-janela__acoes">
        <button type="button" className="botao" onClick={()=>definir([])} disabled={!escolhidos.length}>Limpar</button>
        <button type="button" className="botao principal" onClick={()=>{salvar(escolhidos);ref.current?.close()}}>Salvar vitrine</button>
      </div>
    </div>
  </dialog>;
}

export function Conquistas({dados,questoes,iniciar}:PainelProps){
  const rota=useRota();
  const {emblemas,sequencia:s,marco,faltam}=usarAlbum(dados,questoes);
  const {perfil}=usarPerfil();
  const {vitrine,salvar,falha}=usarVitrine(emblemas);
  const [escolhendo,escolher]=useState(false);
  const [filtro,filtrar]=useState<Filtro>(()=>{const f=ler<string>(chaveFiltro,"proximas");return f in ROTULOS?f as Filtro:"proximas"});
  const [familia,definirFamilia]=useState("");
  const ganhos=emblemas.filter(e=>e.ganhou);
  const pedido=emblemas.find(e=>String(e.id)===rota[1]);
  const destaque=pedido&&(!pedido.secreta||pedido.ganhou)?pedido:undefined;
  useEffect(()=>{
    if(!destaque)return;
    const t=setTimeout(()=>{
      const alvo=document.getElementById("conquista-selecionada");
      alvo?.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
      alvo?.focus({preventScroll:true});
    },150);
    return ()=>clearTimeout(t);
  },[destaque?.id]);
  const grupos=FAMILIAS.filter(f=>!familia||f.id===familia).map(f=>{
    const todas=f.ids.map(id=>emblemas.find(e=>e.id===id)).filter((e):e is Item=>!!e);
    // Secretas fechadas vão para o baú; abertas aparecem como as outras.
    const visiveis=todas.filter(e=>!e.secreta||e.ganhou);
    const lista=filtro==="conquistadas"?visiveis.filter(e=>e.ganhou):
      filtro==="proximas"?visiveis.filter(e=>!e.ganhou&&!e.emBreve).slice(0,1):visiveis;
    return {f,lista,feitas:todas.filter(e=>e.ganhou).length,total:todas.length};
  }).filter(g=>g.lista.length);
  const secretas=emblemas.filter(e=>e.secreta&&!e.ganhou).length;
  const feitos=new Set(dados.historico.map(t=>t.id));
  const lote=questoes.filter(q=>q.prova.tipo==="objetiva"&&q.gabarito)
    .sort((a,b)=>Number(feitos.has(a.id))-Number(feitos.has(b.id))).slice(0,faltam||META_STREAK_DIARIA);
  const nome=perfil.nome||"Você";
  return <section className="arm">
    <header className="arm-galeria" aria-labelledby="arm-titulo">
      <div className="arm-galeria__texto">
        <p className="arm-rotulo">Armário de emblemas</p>
        <h1 id="arm-titulo">Conquistas</h1>
        <p>Cada questão, cada dia de estudo e cada revisão destravam emblemas da Turma. Escolha três para a vitrine da sua ficha.</p>
      </div>
      <div className="arm-placar">
        <Pose pose="trofeu" tamanho={92}/>
        <strong>{ganhos.length}<small>/{emblemas.length}</small></strong>
        <span>emblemas conquistados</span>
      </div>
    </header>

    <div className="arm-corpo">
      <div className="sala-conquistas">
      <SalaDaTurma ganhos={ganhos} vitrine={vitrine} editar={()=>escolher(true)}/>
      <button type="button" className="arm-jogador" onClick={()=>escolher(true)} aria-label={nome+": escolher emblemas da vitrine"}>
        <span className="arm-jogador__nome">{nome}</span>
        <span className="arm-slots">
          {Array.from({length:VITRINE_MAXIMO},(_,i)=>{const e=emblemas.find(g=>g.id===vitrine[i]);
            return <span key={i} className={"arm-slot"+(e?" arm-slot--cheio":"")}>{e?<Medalha id={e.id} tamanho={48} rotulo={e.nome}/>:<span aria-hidden="true">+</span>}</span>})}
        </span>
        <span className="arm-jogador__fogo"><Flame size={20}/>{s.atual} {s.atual===1?"dia seguido":"dias seguidos"}</span>
        <span className="arm-jogador__cta"><Star size={16}/>{vitrine.length?"Trocar os emblemas da vitrine":`Escolher meus ${VITRINE_MAXIMO} emblemas`}</span>
        <small>Recorde de {s.recorde} {s.recorde===1?"dia":"dias"}{marco?" · próximo marco em "+marco+" dias":""} · {s.metaHojeAtingida?"meta de hoje cumprida":s.emRisco?"responda hoje para manter a sequência":META_STREAK_DIARIA+" respostas por dia mantêm a sequência"}</small>
      </button>
      </div>
      {falha&&<p role="alert">A vitrine só foi alterada nesta tela. O navegador não permitiu salvar.</p>}

      {destaque&&<div id="conquista-selecionada" tabIndex={-1} aria-label={"Conquista selecionada: "+destaque.nome}>
        <p className="cad-olho">Conquista selecionada</p>
        <ul className="arm-grade arm-grade--proximas"><ItemArmario e={destaque} naVitrine={vitrine.includes(destaque.id)} familia={FAMILIAS.find(f=>f.id===destaque.familia)?.titulo}/></ul>
      </div>}

      <div className="arm-filtros" role="group" aria-label="Mostrar">
        <div className="arm-segmentado">
          {(Object.keys(ROTULOS) as Filtro[]).map(v=><button key={v} type="button" aria-pressed={filtro===v} onClick={()=>{filtrar(v);gravar(chaveFiltro,v)}}>{ROTULOS[v]}</button>)}
        </div>
        <label className="arm-familia-escolha"><span>Família</span>
          <select value={familia} onChange={e=>definirFamilia(e.target.value)}><option value="">Todas</option>{FAMILIAS.map(f=><option key={f.id} value={f.id}>{f.titulo}</option>)}</select></label>
        <button type="button" className="botao principal arm-treinar" disabled={!lote.length} onClick={()=>iniciar(lote.map(q=>q.id),"treino")}>Treinar agora · {lote.length} {lote.length===1?"questão":"questões"} <ArrowRight size={18}/></button>
      </div>
      {filtro==="proximas"&&<p className="arm-nota">A próxima meta de cada família. Toque em "Todas" para ver os {emblemas.length} emblemas.</p>}

      {filtro==="proximas"&&!familia&&grupos.length>0&&<ul className="arm-grade arm-grade--proximas">
        {grupos.map(({f,lista})=><ItemArmario key={f.id} e={lista[0]} naVitrine={false} familia={f.titulo}/>)}
      </ul>}
      {!(filtro==="proximas"&&!familia)&&grupos.map(({f,lista,feitas,total})=><div key={f.id} className="arm-familia">
        <h2>{f.titulo} <small>{feitas}/{total}</small></h2>
        {f.id==="sessoes"&&<p className="arm-nota">Emblemas de sessão contam as sessões guardadas neste navegador. Depois de conquistados, ficam para sempre.</p>}
        <ul className="arm-grade">{lista.map(e=><ItemArmario key={e.id} e={e} naVitrine={vitrine.includes(e.id)}/>)}</ul>
      </div>)}
      {!grupos.length&&<p className="arm-vazio">{filtro==="conquistadas"?"Nenhuma conquista aqui ainda. Continue estudando: a primeira vem rápido.":"Tudo conquistado por aqui."}</p>}

      {!familia&&filtro!=="conquistadas"&&secretas>0&&<div className="arm-bau">
        <img className="arm-misterio" src={bau} alt="" width={84} height={84} decoding="async" loading="lazy"/>
        <span><strong>{secretas} {secretas===1?"conquista secreta":"conquistas secretas"}</strong><small>Elas se revelam quando você as desbloqueia. Continue estudando.</small></span>
      </div>}
      <p className="arm-nota">Dados deste navegador, no horário de Brasília. <a href="#/minha-pagina/preferencias">Avisos de conquista</a> · <a href="#/ranking">Ranking da turma</a> · <a href="#/minha-pagina">Minha página</a></p>
    </div>
    {escolhendo&&<EscolherVitrine aoFechar={()=>escolher(false)} ganhos={ganhos} atuais={vitrine} salvar={salvar}/>}
  </section>;
}
