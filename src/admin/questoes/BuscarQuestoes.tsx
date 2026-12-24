import {useMemo,useState} from "react";
import {acervo} from "../../treino/acervo";
import type {Questao} from "../../treino/tipos";
import {numero,texto} from "../indicadores";
import {linkDoEditor} from "./AtalhosAdmin";

type Linha={q:Questao;busca:string};
let linhas:Promise<Linha[]>|undefined;
/** Acha a questão pelo que está escrito nela (do Orto, src/admin/modulos/Editor.tsx). O acervo só é lido no primeiro uso. */
export function BuscarQuestoes(){
  const [lista,receber]=useState<Linha[]>(),[abrindo,abrir]=useState(false),[falha,avisar]=useState(false),[busca,buscar]=useState(""),[area,filtrar]=useState(""),[falta,limitar]=useState("");
  async function ler(){
    if(lista||abrindo)return;
    abrir(true);avisar(false);
    try{linhas??=acervo().then(l=>l.map(q=>({q,busca:texto([q.id,q.prova.nome,q.numero,q.area,q.tema,q.subtema,q.enunciado].join(" "))})));receber(await linhas)}catch{linhas=undefined;avisar(true)}finally{abrir(false)}
  }
  const areas=useMemo(()=>[...new Set(lista?.map(l=>l.q.area))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[lista]);
  const termos=texto(busca).trim().split(/\s+/).filter(t=>t.length>1),pediu=termos.length>0||!!area||!!falta;
  const achadas=useMemo(()=>pediu?(lista??[]).filter(l=>(!area||l.q.area===area)&&(!falta||(falta==="gabarito"?!l.q.gabarito&&!!l.q.alternativas?.length:!l.q.tema||l.q.tema==="Sem classificação"))&&termos.every(t=>l.busca.includes(t))):[],[lista,busca,area,falta]);
  return <article><h3>Procurar pelo texto</h3>
    <div className="pa-filtros" onFocus={()=>void ler()}>
      <label>Palavras da questão, tema ou prova<input type="search" value={busca} onChange={e=>{buscar(e.target.value);void ler()}} placeholder="Ex. bronquiolite oxigênio"/></label>
      <label>Área<select value={area} onChange={e=>filtrar(e.target.value)}><option value="">Todas</option>{areas.map(a=><option key={a}>{a}</option>)}</select></label>
      <label>O que falta<select value={falta} onChange={e=>limitar(e.target.value)}><option value="">Tanto faz</option><option value="gabarito">Sem gabarito</option><option value="tema">Sem tema</option></select></label>
    </div>
    <p role="status">{abrindo?"Abrindo as questões…":falha?"Não foi possível abrir as questões. Toque no campo para tentar de novo.":pediu&&lista?numero(achadas.length)+(achadas.length===1?" questão encontrada.":" questões encontradas.")+(achadas.length>30?" Mostrando 30. Escreva mais para achar.":""):""}</p>
    {achadas.length>0&&<ul className="pa-lista">{achadas.slice(0,30).map(({q})=><li key={q.id}><div><b>{q.prova.nome}, questão {q.numero}</b><small>{q.area}, {q.tema}</small><p>{(q.enunciado??"").replace(/\s+/g," ").slice(0,180)}</p></div><a href={linkDoEditor(q.id)} aria-label={"Editar "+q.prova.nome+", questão "+q.numero}>Editar</a></li>)}</ul>}
  </article>;
}
