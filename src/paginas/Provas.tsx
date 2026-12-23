import {useEffect,useMemo,useState,useRef} from "react";
import {registros,ler,gravar,chaveSessao,versaoConta} from "../treino/historico";
import type {PainelProps,Prova,Questao} from "../treino/tipos";
import {usePalco} from "../arte/animada/relogio";
import {useTurma} from "../componentes/Turma";
import manha from "../arte/estudo/sala-dia.webp";
import noite from "../arte/estudo/sala-noite.webp";

function SalaDeProva(){
  const {escuro,pausa}=useTurma();
  const luz=useRef<HTMLSpanElement>(null);
  const mover=useMemo(()=>{
    let tempo=0;
    return (dt:number)=>{
      tempo+=dt;
      if(luz.current) luz.current.style.transform=`translateX(${8*Math.sin(tempo*.24)}%)`;
    };
  },[]);
  const {ref,visivel}=usePalco(pausa,mover);
  return <span ref={ref} className="provas-sala" aria-hidden="true">
    {visivel&&<img src={escuro?noite:manha} alt="" width={1120} height={184} loading="lazy" decoding="async"/>}
    <span ref={luz}/>
  </span>;
}

function banca(p:Prova){
  if(p.tipo==="simulado") return "Ped Simulados";
  if(p.tipo!=="externa") return "TEP";
  return p.id.startsWith("sbp-ten-")?"TEN":p.nome.split(" · ")[0];
}

export function catalogar(questoes:Questao[],dados:PainelProps["dados"]){
  const historico=registros(dados);
  const grupos=new Map<string,Questao[]>();
  for(const q of questoes){
    const lista=grupos.get(q.prova.id)??[];
    lista.push(q);
    grupos.set(q.prova.id,lista);
  }
  return [...grupos.values()].map(lista=>{
    const p=lista[0].prova;
    const comentarios=lista.filter(q=>q.comentada||q.comentario||q.conceito).length;
    const estados=[
      p.tipo==="discursiva"?"Discursiva":p.tipo==="simulado"?"Gabarito do Ped Questões":
      p.tipo==="objetiva"&&p.ano===2021?"Chave provisória, não oficial":
      lista.some(q=>q.gabarito)?p.preliminar?"Gabarito preliminar da banca":"Com gabarito":"Sem gabarito oficial",
      lista.some(q=>!q.gabarito&&q.provavel)&&"Resposta provável",
      comentarios===lista.length?"Comentada":comentarios?"Parcialmente comentada":"Sem comentários",
      p.tipo==="externa"&&lista.some(q=>!q.enunciado?.trim())&&"Tenha a prova em mãos"
    ].filter(Boolean);
    const ids=lista.map(q=>q.id);
    return {p,banca:banca(p),estados,ids,erros:ids.filter(id=>historico[id]?.c===false)};
  }).sort((a,b)=>b.p.ano-a.p.ano||a.p.nome.localeCompare(b.p.nome,"pt-BR",{numeric:true}));
}

const tipos={objetiva:"TEP objetivas",discursiva:"Discursivas",externa:"Outras provas",simulado:"Ped Simulados"};
const porPagina=12;
const chaveTipo="ped:provas:tipo:v1";
const normalizar=(texto:string)=>texto.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

export function buscarProvas(provas:ReturnType<typeof catalogar>,busca:string){
  const termos=normalizar(busca).trim().split(/\s+/);
  return provas.filter(({p,banca})=>{
    const texto=normalizar([p.nome,p.ano,banca,tipos[p.tipo]].join(" "));
    return termos.every(t=>texto.includes(t));
  });
}

// A busca só acompanha a navegação nesta aba, durante a mesma sessão da conta.
type Retorno={conta:number;tipo:string;filtro:string;ano:string;busca:string;limite:number;edicao:string};
let retorno:Retorno|undefined;

export function Provas({questoes,dados,iniciar}:PainelProps){
  const provas=useMemo(()=>catalogar(questoes,dados),[questoes,dados]);
  const [volta]=useState(()=>retorno?.conta===versaoConta&&provas.some(({p})=>p.id===retorno?.edicao)?retorno:undefined);
  const alvo=useRef<HTMLAnchorElement>(null);
  useEffect(()=>{
    retorno=undefined;
    if(!volta)return;
    const id=requestAnimationFrame(()=>{
      alvo.current?.focus({preventScroll:true});
      alvo.current?.scrollIntoView({block:"center"});
    });
    return ()=>cancelAnimationFrame(id);
  },[volta]);
  const [tipo,mudarTipo]=useState(()=>{
    const t=volta?.tipo??ler<string>(chaveTipo,"");
    return provas.some(({p})=>p.tipo===t)?t:"";
  });
  const [filtro,filtrar]=useState(volta?.filtro??"");
  const [ano,escolher]=useState(volta?.ano??"");
  const [busca,buscar]=useState(volta?.busca??"");
  const [limite,mostrar]=useState(volta?.limite??porPagina);
  const disponiveis=provas.filter(({p})=>!tipo||p.tipo===tipo);
  const bancas=[...new Set(disponiveis.map(p=>p.banca))].sort((a,b)=>a==="TEP"?-1:b==="TEP"?1:a.localeCompare(b,"pt-BR"));
  const lista=disponiveis.filter(p=>!filtro||p.banca===filtro);
  const resultado=buscarProvas(lista.filter(({p})=>!ano||p.ano===+ano),busca);
  if(!tipo&&!filtro&&!busca.trim()) resultado.sort((a,b)=>Number(b.banca==="TEP")-Number(a.banca==="TEP"));
  const visiveis=resultado.slice(0,limite);
  function selecionar(t:string){
    mudarTipo(t);gravar(chaveTipo,t);filtrar("");escolher("");mostrar(porPagina);
  }
  return <section className="mesa-pagina">
    <SalaDeProva/>
    <header className="mesa-cabeca">
      <h1>Provas</h1>
      <p>Escolha um caderno para começar ou continuar de onde parou. Você também pode refazer só as questões que errou.</p>
    </header>
    <div className="provas-filtros">
      <label>Buscar prova<input type="search" placeholder="Ex. Neonatologia 2024" value={busca}
        onChange={e=>{buscar(e.target.value);mostrar(porPagina)}}/></label>
      <label>Tipo<select value={tipo} onChange={e=>selecionar(e.target.value)}>
        <option value="">Todos os tipos</option>
        {Object.entries(tipos).filter(([t])=>provas.some(({p})=>p.tipo===t)).map(([t,n])=><option key={t} value={t}>{n}</option>)}
      </select></label>
      <label>Instituição ou prova<select value={filtro} onChange={e=>{filtrar(e.target.value);escolher("");mostrar(porPagina)}}>
        <option value="">Todas</option>
        {bancas.map(b=><option key={b}>{b}</option>)}
      </select></label>
      <label>Ano<select value={ano} onChange={e=>{escolher(e.target.value);mostrar(porPagina)}}>
        <option value="">Todos os anos</option>
        {[...new Set(lista.map(({p})=>p.ano))].map(a=><option key={a}>{a}</option>)}
      </select></label>
      {(busca||tipo||filtro||ano)&&<button type="button" className="mesa-link" onClick={()=>{buscar("");selecionar("")}}>Limpar filtros</button>}
      <a className="mesa-link" href="#/treinar/historico">Histórico de sessões</a>
    </div>
    <p role="status" className="mesa-nota">{!visiveis.length?"Nenhuma prova encontrada. Tente outro nome ou limpe os filtros.":visiveis.length===1?"Uma prova encontrada.":visiveis.length+" provas em exibição."}</p>
    <ul className="mesa-grade">{visiveis.map(({p,ids,estados,erros})=>{
      const salva=ler<{pos:number;fim:boolean;assinatura:string}|null>(chaveSessao("prova-"+p.id),null);
      const andamento=salva?.assinatura==="treino:"+ids.join("|")?salva:null;
      return <li key={p.id}><article className="provas-edicao">
        <h2>{p.nome}{!p.nome.includes(String(p.ano))&&" · "+p.ano}{p.tipo==="objetiva"?" · Objetiva":p.tipo==="discursiva"?" · Discursiva":""}</h2>
        <p>{estados.filter(e=>e!=="Discursiva").join(" · ")}</p>
        <div>
          <a className="mesa-botao" href={"#/treinar/"+p.id} ref={volta?.edicao===p.id?alvo:undefined}
            onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)retorno={conta:versaoConta,tipo,filtro,ano,busca,limite,edicao:p.id}}}>{andamento?.fim?"Ver resultado":andamento?"Continuar na questão "+(andamento.pos+1):"Prova inteira"}</a>
          {andamento&&<button type="button" onClick={()=>iniciar(ids,"treino")}>Nova tentativa</button>}
          {!!erros.length&&<button type="button" onClick={()=>iniciar(erros,"treino",true)}>Só erradas ({erros.length})</button>}
        </div>
      </article></li>;
    })}</ul>
    {limite<resultado.length&&<div><button type="button" className="mesa-botao" onClick={()=>mostrar(n=>n+porPagina)}>Mostrar mais provas</button></div>}
    <p className="mesa-nota">Provas históricas para estudo. As recomendações podem ter mudado.</p>
  </section>;
}
