import {lerConsulta} from "../rota";
import {programasDe,programas,ehPrograma,documentoPrograma,paginaPrograma,urlR4,listaProgramas} from "../treino/programasR4";
import {useEffect,useMemo,useState,useRef} from "react";
import {registros,ler,gravar,chaveSessao,versaoConta} from "../treino/historico";
import {semEnunciado,type PainelProps,type Prova,type Questao} from "../treino/tipos";
import {categoria,categorias,especialidades,listaCategorias} from "../treino/categorias";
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
      p.tipo==="externa"&&lista.some(semEnunciado)&&"Tenha a prova em mãos"
    ].filter(Boolean);
    const ids=lista.map(q=>q.id);
    return {p,banca:banca(p),grupo:grupoDe(p),areas:categoria(p)==="r4"?programasDe(p.id).map(id=>programas[id]):p.tipo==="externa"?especialidades(p):[],estados,ids,erros:ids.filter(id=>historico[id]?.c===false)};
  }).sort((a,b)=>b.p.ano-a.p.ano||a.p.nome.localeCompare(b.p.nome,"pt-BR",{numeric:true}));
}

const grupoDe=(p:Prova)=>categoria(p)??p.tipo;
const grupos:Record<string,string>={objetiva:"TEP objetivas",discursiva:"TEP discursivas",
  ...Object.fromEntries(listaCategorias.map(c=>[c,categorias[c].nome])),simulado:"Ped Simulados"};
const porPagina=12;
const chaveTipo="ped:provas:tipo:v1";
const normalizar=(texto:string)=>texto.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

export function buscarProvas(provas:ReturnType<typeof catalogar>,busca:string){
  const termos=normalizar(busca).trim().split(/\s+/);
  return provas.filter(({p,banca,grupo,areas})=>{
    const texto=normalizar([p.nome,p.ano,banca,grupos[grupo],...areas].join(" "));
    return termos.every(t=>texto.includes(t));
  });
}

// A busca só acompanha a navegação nesta aba, durante a mesma sessão da conta.
type Retorno={conta:number;tipo:string;filtro:string;area:string;ano:string;busca:string;limite:number;edicao:string};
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
  const entrada=lerConsulta();
  const inicial=entrada.get("programa");
  const [tipo,mudarTipo]=useState(()=>{
    const t=volta?.tipo??(entrada.get("categoria")==="r4"?"r4":ler<string>(chaveTipo,""));
    return provas.some(({grupo})=>grupo===t)?t:"";
  });
  const [filtro,filtrar]=useState(volta?.filtro??"");
  const [area,especificar]=useState(volta?.area??(tipo==="r4"&&ehPrograma(inicial)?programas[inicial]:""));
  const [ano,escolher]=useState(volta?.ano??"");
  const [busca,buscar]=useState(volta?.busca??"");
  const [limite,mostrar]=useState(volta?.limite??porPagina);
  const disponiveis=provas.filter(({grupo})=>!tipo||grupo===tipo);
  const areas=[...new Set(disponiveis.flatMap(p=>p.areas))].sort((a,b)=>a==="Pediatria geral"?-1:b==="Pediatria geral"?1:a.localeCompare(b,"pt-BR"));
  const bancas=[...new Set(disponiveis.filter(p=>!area||p.areas.includes(area)).map(p=>p.banca))].sort((a,b)=>a==="TEP"?-1:b==="TEP"?1:a.localeCompare(b,"pt-BR"));
  const lista=disponiveis.filter(p=>(!filtro||p.banca===filtro)&&(!area||p.areas.includes(area)));
  const resultado=buscarProvas(lista.filter(({p})=>!ano||p.ano===+ano),busca);
  if(!tipo&&!filtro&&!area&&!busca.trim()) resultado.sort((a,b)=>Number(b.banca==="TEP")-Number(a.banca==="TEP"));
  const visiveis=resultado.slice(0,limite);
  function selecionar(t:string){
    mudarTipo(t);gravar(chaveTipo,t);filtrar("");especificar("");escolher("");mostrar(porPagina);
  }
  return <section className="mesa-pagina">
    <SalaDeProva/>
    <header className="mesa-cabeca">
      <h1>Provas</h1>
      <p>Escolha um caderno para começar ou continuar de onde parou. Você também pode refazer só as questões que errou.</p>
    </header>
    <label className="provas-categoria">Tipo de prova
      <select value={tipo} onChange={e=>selecionar(e.target.value)}>
        <option value="">Todas</option>
        {Object.entries(grupos).filter(([t])=>provas.some(({grupo})=>grupo===t)).map(([t,n])=><option key={t} value={t}>{n}</option>)}
      </select>
    </label>
    <div className="provas-grupos" role="group" aria-label="Tipo de prova">
      <button type="button" aria-pressed={!tipo} onClick={()=>selecionar("")}>Todas</button>
      {Object.entries(grupos).filter(([t])=>provas.some(({grupo})=>grupo===t)).map(([t,n])=>
        <button key={t} type="button" aria-pressed={tipo===t} onClick={()=>selecionar(t)}>{n}</button>)}
    </div>
    <div className="provas-filtros">
      <label>Buscar prova<input type="search" placeholder="Ex. Neonatologia 2024" value={busca}
        onChange={e=>{buscar(e.target.value);mostrar(porPagina)}}/></label>
      {areas.length>1&&<label>Especialidade<select value={area} onChange={e=>{especificar(e.target.value);filtrar("");escolher("");mostrar(porPagina)}}>
        <option value="">Todas</option>
        {areas.map(a=><option key={a}>{a}</option>)}
      </select></label>}
      <label>Instituição ou prova<select value={filtro} onChange={e=>{filtrar(e.target.value);escolher("");mostrar(porPagina)}}>
        <option value="">Todas</option>
        {bancas.map(b=><option key={b}>{b}</option>)}
      </select></label>
      <label>Ano<select value={ano} onChange={e=>{escolher(e.target.value);mostrar(porPagina)}}>
        <option value="">Todos os anos</option>
        {[...new Set(lista.map(({p})=>p.ano))].map(a=><option key={a}>{a}</option>)}
      </select></label>
      {(busca||tipo||filtro||area||ano)&&<button type="button" className="mesa-link" onClick={()=>{buscar("");selecionar("")}}>Limpar filtros</button>}
      <a className="mesa-link" href="#/treinar/historico">Histórico de sessões</a>
    </div>
    {tipo==="r4"&&<p className="mesa-nota"><a className="mesa-link" href={urlR4(listaProgramas.find(id=>programas[id]===area))}>Treinar {area===programas.geral?"cadernos sem especialidade identificada":area||"R4"} em todas as instituições</a> · Confira os requisitos de ingresso no edital de cada ano.</p>}
    {!tipo&&<a className="mesa-link" href="#/treinar?prova=todas">Treinar todas as provas juntas</a>}
    <p role="status" className="mesa-nota">{!visiveis.length?"Nenhuma prova encontrada. Tente outro nome ou limpe os filtros.":resultado.length===1?"Uma prova encontrada.":visiveis.length+" de "+resultado.length+" cadernos em exibição."}</p>
    <ul className="mesa-grade">{visiveis.map(({p,ids,estados,erros,grupo,areas})=>{
      const salva=ler<{pos:number;fim:boolean;assinatura:string}|null>(chaveSessao("prova-"+p.id),null);
      const andamento=salva?.assinatura==="treino:"+ids.join("|")?salva:null;
      return <li key={p.id}><article className="provas-edicao">
        <h2>{p.nome}{!p.nome.includes(String(p.ano))&&" · "+p.ano}{p.tipo==="objetiva"?" · Objetiva":p.tipo==="discursiva"?" · Discursiva":""}</h2>
        {grupo==="r4"&&<p><strong>{areas.length>1?"Caderno compartilhado":areas[0]===programas.geral?"Programa a confirmar":"Programa"}</strong> · {areas.join(" · ")}
          {paginaPrograma(p.id)&&p.fonte&&<><br/><a className="mesa-link" href={documentoPrograma(p.id,p.fonte).split("#")[0]+"#page="+paginaPrograma(p.id)} target="_blank" rel="noreferrer">Fonte da banca, pág. {paginaPrograma(p.id)}</a></>}</p>}
        <p>{estados.filter(e=>e!=="Discursiva").join(" · ")}</p>
        <div>
          <a className="mesa-botao" href={"#/treinar/"+p.id} ref={volta?.edicao===p.id?alvo:undefined}
            onClick={e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)retorno={conta:versaoConta,tipo,filtro,area,ano,busca,limite,edicao:p.id}}}>{andamento?.fim?"Ver resultado":andamento?"Continuar na questão "+(andamento.pos+1):"Prova inteira"}</a>
          {andamento&&<button type="button" onClick={()=>iniciar(ids,"treino")}>Nova tentativa</button>}
          {!!erros.length&&<button type="button" onClick={()=>iniciar(erros,"treino",true)}>Só erradas ({erros.length})</button>}
        </div>
      </article></li>;
    })}</ul>
    {limite<resultado.length&&<div><button type="button" className="mesa-botao" onClick={()=>mostrar(n=>n+porPagina)}>Mostrar mais provas</button></div>}
    <p className="mesa-nota">Provas históricas para estudo. As recomendações podem ter mudado.</p>
  </section>;
}
