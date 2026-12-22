import {useEffect,useRef,useState} from "react";
import {Search,Star,Clock3,X} from "lucide-react";
import {ferramentas} from "../../nucleo/catalogo";
import {fechado} from "../treino/niveis";
import {PortaoConta} from "./ConviteConta";
import "../calculadoras.css";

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
    return termos.every(t=>texto.includes(t));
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
    <div className="calc-busca">
      <Search size={20} aria-hidden/>
      <input ref={campo} type="search" autoComplete="off" placeholder="Buscar por nome ou tema" aria-label="Buscar calculadora"
       value={busca} onChange={e=>buscar(e.target.value)} onKeyDown={e=>{
         if(e.key==="Enter" && lista.length===1) location.hash="#/calculadoras/"+lista[0].id;
       }}/>
      {busca && <button aria-label="Limpar busca" onClick={()=>{buscar("");campo.current?.focus()}}><X size={19}/></button>}
    </div>
    <div className="calc-atalhos" aria-label="Acesso rápido" role="group">
      {lista.map(f=>{
        const marcada=favoritas.includes(f.id);
        return <span className="calc-pilula" key={f.id} data-fixada={marcada}>
          <a href={"#/calculadoras/"+f.id} aria-current={f.id===atual?"page":undefined} title={f.nome}>
            {!marcada&&ultimas.includes(f.id)&&<Clock3 size={15} aria-label="Recente"/>}
            {curtos[f.id]??f.nome}
          </a>
          <button type="button" aria-pressed={marcada} aria-label={"Fixar "+f.nome} title={marcada?"Desafixar":"Fixar no início"} onClick={()=>alternar(f.id)}>
            <Star size={16} fill={marcada?"currentColor":"none"}/>
          </button>
        </span>
      })}
    </div>
    <p role="status" className="calc-legenda">{aviso?"Não foi possível salvar as favoritas neste navegador.":lista.length===0?"Nenhuma calculadora encontrada. Limpe a busca para ver todas.":lista.length===1?"Pressione Enter na busca para abrir.":"Toque na estrela para fixar. As recentes aparecem com um relógio."}</p>
  </div>
}
