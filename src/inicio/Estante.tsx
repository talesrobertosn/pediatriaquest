import {linkPublico} from "../rota";
import {useEffect,useState} from "react";
import {ArrowRight} from "lucide-react";
import {ler} from "../treino/historico";
import {Capa} from "../biblioteca/Capa";
import {AVISO_CLINICO,areaDaCapa,corDaArea,type FichaLivro} from "../biblioteca/modelo";
import {usarProximidade} from "./usarProximidade";
import {biblioteca,type ResumoBiblioteca} from "./dados";
import {Cabeca} from "./Comuns";

const QUANTOS=6;
/** O que está sendo lido abre a fileira; depois, um resumo ainda não lido de cada área, para as capas não se repetirem. */
export function escolher(resumos:ResumoBiblioteca[],lendo:string|undefined,lidos:Set<string>,n=QUANTOS){
  const atual=resumos.find(r=>r.id===lendo&&!lidos.has(r.id)),areas=new Set(atual?[areaDaCapa(atual.area)]:[]);
  const variados=resumos.filter(r=>!lidos.has(r.id)&&!areas.has(areaDaCapa(r.area))&&areas.add(areaDaCapa(r.area)));
  const fila=[...(atual?[atual]:[]),...variados];
  return [...fila,...resumos.filter(r=>!fila.includes(r))].slice(0,n);
}

/** A fileira de resumos com as capas pintadas da Biblioteca. */
export function Estante(){
  const {alvo,perto}=usarProximidade();
  const [resumos,definir]=useState<ResumoBiblioteca[]|null>(null);
  const [falhou,falhar]=useState(false);
  useEffect(()=>{if(!perto)return;let ativo=true;biblioteca().then(l=>{if(ativo)definir(l)},()=>{if(ativo)falhar(true)});return ()=>{ativo=false}},[perto]);
  const salvo=ler<{id:string}|null>("ped:livros:ultimo",null)?.id;
  const guardados=ler<string[]>("ped:livros:lidos",[]),lidos=new Set(Array.isArray(guardados)?guardados:[]);
  const fila=resumos?escolher(resumos,salvo,lidos):null;
  return <section ref={alvo} className="ini-nivel" aria-labelledby="ini-estante-titulo">
    <Cabeca id="ini-estante-titulo" titulo="Resumos para ler e revisar" texto="Um assunto por vez, com as questões da prova dentro da leitura.">
      <a className="link-casa" href={linkPublico("resumos")}>Abrir a biblioteca <ArrowRight size={16} aria-hidden="true"/></a></Cabeca>
    {falhou?<p className="ini-nota">Não foi possível abrir a estante agora. <a href={linkPublico("resumos")}>Ir para a biblioteca</a></p>:
    <ul className="ini-capas" aria-busy={!fila}>
      {fila?fila.map(r=><li key={r.id}><a href={linkPublico("resumos/"+r.id)} aria-label={r.titulo+", "+r.area+", cerca de "+r.minutos+" minutos"}>
        <Capa livro={{...r,cor:corDaArea(r.area),volume:1} as FichaLivro}/>
        <span aria-hidden="true">{r.id===salvo&&!lidos.has(r.id)?"Continuar lendo":"cerca de "+r.minutos+" min"}</span>
      </a></li>):Array.from({length:QUANTOS},(_,i)=><li key={i}><span className="ini-capas__vaga"/></li>)}
    </ul>}
    <p className="ini-nota">{AVISO_CLINICO}</p>
  </section>;
}
