import {useEffect,useRef,useState} from "react";
import {Search,Star,Clock3,X,LayoutGrid,List,ArrowUpRight} from "lucide-react";
import {ferramentas} from "../../nucleo/catalogo";
import {LIMITES} from "../treino/cota";
import {fechado,usarAcesso} from "../treino/niveis";
import {PortaoConta} from "./ConviteConta";
import "../calculadoras.css";

import {Objeto} from "./Objeto";
import {Passeio} from "./Passeio";

const objetos:Record<string,string>={
  Neonatologia:"apgar","Pronto-socorro":"emergencia","Hidratação e glicose":"hidratacao",
  "Crescimento e nutrição":"taxa", Crescimento:"crescimento","Terapia intensiva":"plantao","Via aérea e sedação":"vacinas"
};
const grupos=[...new Set(ferramentas.map(f=>f.grupo))];
const curtos:Record<string,string>={
  "pecarn-menor-2":"PECARN < 2 anos","pecarn-2-ou-mais":"PECARN ≥ 2 anos",
  "hidratacao-manutencao":"Hidratação de manutenção","taxa-infusao-glicose":"Glicose · TIG",
  "superficie-corporal":"Superfície corporal","imc":"IMC","estatura-para-idade":"Estatura por idade",
  pressao:"Pressão arterial",phoenix:"Sepse · Phoenix",
  "tubo-traqueal":"Tubo traqueal","sequencia-rapida":"Intubação · sequência rápida","sedacao-analgesia":"Sedação e analgesia",
  "anestesico-local":"Anestésico local","pas":"Apendicite · PAS","asma-nih":"Asma · NIH","asma-wood":"Asma · Wood",
  "capurro-somatico":"Idade gestacional · Capurro","alvarado":"Apendicite · Alvarado","pram":"Asma · PRAM"
};
const normalizar=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const ler=(chave:string)=>{
  try{const v=JSON.parse(localStorage.getItem(chave)??"[]");return ferramentas.map(f=>f.id).filter(id=>Array.isArray(v)&&v.includes(id))}
  catch{return []}
};
export function recentes(){
  try{return (sessionStorage.getItem("ped-recentes")??sessionStorage.getItem("ped-ultima")??"").split(",").filter(Boolean)}catch{return []}
}
export function lembrar(id:string){
  try{sessionStorage.setItem("ped-recentes",[id,...recentes().filter(x=>x!==id)].slice(0,4).join(","));sessionStorage.setItem("ped-ultima",id)}catch{/* somente navegação */}
}
export function Nuvem({atual}:{atual?:string}){
  const previa=usarAcesso("demaisCalculadoras")==="fechado"&&LIMITES;
  const [compacta,compactar]=useState(()=>{
    try{return localStorage.getItem("ped:calc:modo")==="atalhos"}catch{return false}
  });
  function modo(atalhos:boolean){
    compactar(atalhos);
    try{localStorage.setItem("ped:calc:modo",atalhos?"atalhos":"indicacoes")}catch{ /* Vale nesta tela. */ }
  }
  const [grupo,filtrar]=useState("");
  const [busca,buscar]=useState("");
  const [favoritas,fixar]=useState(()=>ler("ped:calc:favoritas"));
  const [aviso,avisar]=useState(false);
  const [portao,abrirPortao]=useState(false);
  const campo=useRef<HTMLInputElement>(null);
  const ultimas=recentes();
  const termos=normalizar(busca).split(/\s+/);
  const ordem=(id:string)=>favoritas.includes(id)?-2:ultimas.includes(id)?ultimas.indexOf(id):10;
  const lista=ferramentas.filter(f=>{
    const texto=normalizar([f.nome,curtos[f.id],f.descricao,f.grupo,f.id,f.publico].join(" "));
    return (!grupo||grupo===f.grupo)&&termos.every(t=>texto.includes(t));
  }).sort((a,b)=>ordem(a.id)-ordem(b.id));
  useEffect(()=>{
    if(atual)return;
    function focar(e:KeyboardEvent){
      if(e.key==="/" && !e.ctrlKey && !e.metaKey && !(e.target instanceof HTMLInputElement)){
        e.preventDefault();campo.current?.focus()
      }
    }
    window.addEventListener("keydown",focar);
    return ()=>window.removeEventListener("keydown",focar);
  },[atual]);
  function alternar(id:string){
    if(fechado("calculadoras")){abrirPortao(true);return}
    const nova=favoritas.includes(id)?favoritas.filter(x=>x!==id):[...favoritas,id];
    fixar(nova);
    try{localStorage.setItem("ped:calc:favoritas",JSON.stringify(nova))}catch{avisar(true)}
  }
  return <div className="calc-nuvem">
    {portao&&<PortaoConta motivo="calculadora" fechar={()=>abrirPortao(false)}/>}
    {!atual&&<div className="calc-abertura">
      <div className="calc-chamada"><span>Consultório da turma</span><h1>Calculadoras</h1>
        <p>Pesquise pelo nome, pela sigla ou pelo assunto. Confira a faixa etária antes de calcular.</p>
        <div>
        <a className="botao" href="#/calculadoras/curvas">Curvas de crescimento</a>
        <a className="botao" href="#/calculadoras/pressao">Pressão arterial</a></div>
      </div>
      <Passeio rota="calculadoras"/>
    </div>}
    {previa&&<p>A conta grátis libera as curvas de crescimento e a pressão arterial. Você pode consultar as demais calculadoras ou <a href="#/planos">ver os planos</a> para preenchê-las.</p>}
    {!atual&&<div className="calc-orientacao">
      <h2>Qual cálculo você procura?</h2>
      <span>Somente para estudo. Confira se a ferramenta já passou por revisão médica.</span>
    </div>}
    <div className="calc-busca">
      <Search size={20} aria-hidden/>
      <input ref={campo} type="search" autoComplete="off" placeholder={atual?"Buscar por nome ou tema":"Busque por Apgar, TIG, asma…"} aria-label="Buscar calculadora"
       value={busca} onChange={e=>buscar(e.target.value)} onKeyDown={e=>{
         if(e.key==="Escape"){buscar("");filtrar("")}
         if(e.key==="Enter" && lista.length===1) location.hash="#/calculadoras/"+lista[0].id;
       }}/>
      {!atual&&!busca&&<kbd>/</kbd>}
      {busca && <button aria-label="Limpar busca" onClick={()=>{buscar("");campo.current?.focus()}}><X size={19}/></button>}
    </div>
    {!atual&&<div className="calc-bancada" role="group" aria-label="Filtrar por área">
      {["",...grupos].map(g=><button type="button" key={g} aria-pressed={grupo===g}
        onClick={()=>filtrar(grupo===g?"":g)} onPointerMove={e=>{
          if(e.pointerType!=="mouse") return;
          const rect=e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--giro",((e.clientX-rect.left)/rect.width-.5)*24+"deg");
        }}><Objeto id={objetos[g]??"calculadoras"}/>{g||"Todas"}</button>)}
    </div>}
    {!atual&&!busca&&!grupo&&!compacta&&favoritas.length>0&&<div className="calc-favoritas">
      <strong>Favoritas</strong>{ferramentas.filter(f=>favoritas.includes(f.id)).map(f=>
        <a key={f.id} href={"#/calculadoras/"+f.id}>{curtos[f.id]??f.nome}</a>)}
    </div>}
    {!atual&&<div className="calc-modos">
      <h3 aria-live="polite">{grupo||"Todas as áreas"} <small>({lista.length})</small></h3>
      {(grupo||busca)&&<button className="calc-limpar" onClick={()=>{buscar("");filtrar("");campo.current?.focus()}}>Limpar filtros</button>}
      <div role="group" aria-label="Visualização">
        <button aria-pressed={!compacta} onClick={()=>modo(false)}><LayoutGrid size={16}/>Com indicação</button>
        <button aria-pressed={compacta} onClick={()=>modo(true)}><List size={16}/>Atalhos</button>
      </div>
    </div>}
    <div className="calc-atalhos" data-detalhada={!atual&&!compacta} aria-label="Acesso rápido" role="group">
      {lista.map(f=>{
        const marcada=favoritas.includes(f.id);
        return <span className="calc-pilula" key={f.id} data-fixada={marcada}>
          <a href={"#/calculadoras/"+f.id} aria-current={f.id===atual?"page":undefined} title={f.nome}>
            {!marcada&&ultimas.includes(f.id)&&<Clock3 size={15} aria-label="Recente"/>}
            {!atual&&!compacta?<><span className="calc-area"><Objeto id={objetos[f.grupo]??"calculadoras"}/>{f.grupo}</span>
              <strong>{f.nome} <ArrowUpRight aria-hidden size={17}/></strong>
              <span className="calc-explica">{f.descricao}</span>
              <span className="calc-publico">{f.publico}</span></>:curtos[f.id]??f.nome}
          </a>
          <button type="button" aria-pressed={marcada} aria-label={(marcada?"Desafixar ":"Fixar ")+f.nome} title={marcada?"Desafixar":"Fixar no início"} onClick={()=>alternar(f.id)}>
            <Star size={16} fill={marcada?"currentColor":"none"}/>
          </button>
        </span>
      })}
    </div>

    <p role="status" className="calc-legenda">{aviso?"Não foi possível salvar as favoritas neste navegador.":lista.length===0?"Nenhuma calculadora encontrada. Limpe a busca ou mude a área.":lista.length===1?"Pressione Enter na busca para abrir.":"Toque na estrela para fixar. As recentes aparecem com um relógio."}</p>
  </div>
}
