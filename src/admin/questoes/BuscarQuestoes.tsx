import {useLayoutEffect,useMemo,useRef,useState} from "react";
import {acervo} from "../../treino/acervo";
import type {Questao} from "../../treino/tipos";
import {numero,texto} from "../indicadores";
import {linkDoEditor} from "./AtalhosAdmin";

const LOTE=30;
type Linha={q:Questao;busca:string};
let linhas:Promise<Linha[]>|undefined;
/** Acha a questão pelo que está escrito nela (do Orto, src/admin/modulos/Editor.tsx). O acervo só é lido no primeiro uso. */
export function BuscarQuestoes(){
  const [lista,receber]=useState<Linha[]>(),[abrindo,abrir]=useState(false),[falha,avisar]=useState(false),[busca,buscar]=useState(""),[area,filtrar]=useState(""),[falta,limitar]=useState("");
  const [limite,mostrar]=useState(LOTE);
  const primeiraNova=useRef<HTMLAnchorElement>(null);
  useLayoutEffect(()=>{
    if(limite>LOTE)primeiraNova.current?.focus();
  },[limite]);
  async function ler(){
    if(lista||abrindo)return;
    abrir(true);avisar(false);
    try{linhas??=acervo().then(l=>l.map(q=>({q,busca:texto([q.id,q.prova.nome,q.numero,q.area,q.tema,q.subtema,q.enunciado].join(" "))})));receber(await linhas)}catch{linhas=undefined;avisar(true)}finally{abrir(false)}
  }
  const areas=useMemo(()=>[...new Set(lista?.map(l=>l.q.area))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[lista]);
  const palavras=texto(busca).split(/\s+/);
  const termos=palavras.filter(t=>t.length>1),pediu=termos.length>0||!!area||!!falta;
  const achadas=useMemo(()=>pediu?(lista??[]).filter(l=>(!area||l.q.area===area)&&(!falta||(falta==="gabarito"?!l.q.gabarito&&!!l.q.alternativas?.length:!l.q.tema||l.q.tema==="Sem classificação"))&&termos.every(t=>l.busca.includes(t))):[],[lista,busca,area,falta]);
  const aviso=palavras.some(t=>t.length===1)
    ? (pediu?"Termos com um só caractere não entram na busca. ":"Digite pelo menos 2 caracteres por termo.")
    : "";
  const restantes=Math.max(0,achadas.length-limite);
  return <article className="pa-procura"><h3>Procurar pelo texto</h3>
    <div className="pa-filtros" onFocus={()=>void ler()}>
      <label>Palavras da questão, tema ou prova<input type="search" value={busca} onChange={e=>{mostrar(LOTE);buscar(e.target.value);void ler()}} placeholder="Ex. bronquiolite oxigênio"/></label>
      <label>Área<select value={area} onChange={e=>{mostrar(LOTE);filtrar(e.target.value)}}><option value="">Todas</option>{areas.map(a=><option key={a}>{a}</option>)}</select></label>
      <label>O que falta<select value={falta} onChange={e=>{mostrar(LOTE);limitar(e.target.value)}}><option value="">Tanto faz</option><option value="gabarito">Sem gabarito</option><option value="tema">Sem tema</option></select></label>
    </div>
    <p role="status">{abrindo?"Abrindo as questões…":falha?"Não foi possível abrir as questões. Toque no campo para tentar de novo.":aviso+(pediu&&lista?numero(achadas.length)+(achadas.length===1?" questão encontrada.":" questões encontradas.")+(restantes?" Mostrando "+numero(limite)+".":""):"")}</p>
    {achadas.length>0&&<ul className="pa-lista">{achadas.slice(0,limite).map(({q},i)=><li key={q.id}><div><b>{q.prova.nome}, questão {q.numero}</b><small>{[q.area,q.tema].filter(Boolean).join(", ")}</small><p>{(q.enunciado??"").replace(/\s+/g," ").slice(0,180)}</p></div><a ref={i===limite-LOTE?primeiraNova:undefined} href={linkDoEditor(q.id)} aria-label={"Editar "+q.prova.nome+", questão "+q.numero}>Editar</a></li>)}</ul>}
    {restantes>0&&<button type="button" className="pn-botao contorno" onClick={()=>mostrar(limite+LOTE)}>Ver mais · {numero(Math.min(LOTE,restantes))}</button>}
  </article>;
}
