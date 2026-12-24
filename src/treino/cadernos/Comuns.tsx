import {Brisa} from "../../componentes/Brisa";
import {useEffect,type ReactNode} from "react";
import {CalendarCheck,ChartNoAxesColumn,Heart,Medal,Target,TrendingUp,Trophy,type LucideIcon} from "lucide-react";
import {Personagem} from "../../componentes/Personagem";
import {useTurma} from "../../componentes/Turma";
import {cenaLarga} from "../../componentes/pinturas";
import type {Questao} from "../tipos";
import "./cadernos.css";

/*
 * O que o Caderno de erros, as Favoritas e a Revisão têm em comum: o topo com a cena da casa, a navegação entre as
 * seções do estudo, os segmentos, as etiquetas de tema e o "Desfazer". A organização é a do Orto Questões; a arte e as
 * cores são as do Ped.
 */

const cenas=import.meta.glob("../../arte/casa/{treinar,biblioteca,revisao}-{dia,noite}{,-cel}.webp",{eager:true,import:"default"}) as Record<string,string>;
export type CenaDoTopo="treinar"|"biblioteca"|"revisao";

const SECOES:[string,string,LucideIcon][]=[["desempenho","Desempenho",ChartNoAxesColumn],["revisao","Revisão",CalendarCheck],["erros","Caderno de erros",Target],
  ["favoritas","Favoritas",Heart],["temas","Temas que mais caem",TrendingUp],["conquistas","Conquistas",Trophy],["ranking","Ranking",Medal]];
/** `fila` é quantas questões estão na revisão de hoje. */
export function SecoesDoEstudo({atual,fila}:{atual:string;fila:number}){
  return <nav className="cd-secoes cd-nao-imprime" aria-label="Seu estudo">{SECOES.map(([id,nome,Icone])=>
    <a key={id} href={"#/"+id} aria-current={atual===id?"page":undefined}><Icone size={17} aria-hidden="true"/>{nome}
      {id==="revisao"&&fila>0&&<b><span className="so-leitor">, para hoje: </span>{fila}</b>}</a>)}</nav>;
}

export function Topo({id,selo,icone:Icone,cena,titulo,placas,children}:{id:string;selo:string;icone:LucideIcon;cena:CenaDoTopo;titulo:string;placas?:ReactNode;children:ReactNode}){
  const {escuro}=useTurma();
  return <section className="cd-topo" aria-labelledby={id}>
    <div className="cd-topo__texto">
      <p className="cd-selo"><Icone size={15} aria-hidden="true"/> {selo}</p>
      <h1 id={id}>{titulo}</h1>
      {children}
    </div>
    <span className="cd-topo__cena ped-moldura"><img {...cenaLarga(cenas,`../../arte/casa/${cena}-${escuro?"noite":"dia"}.webp`,cena==="revisao"?1620:1254)} alt="" width={cena==="revisao"?1620:1254} height={cena==="revisao"?540:410} decoding="async" draggable={false} {...{fetchpriority:"high"}}/><Brisa tipo="po"/></span>
    {placas&&<dl className="cd-placas">{placas}</dl>}
  </section>;
}
export function Placa({icone:Icone,nome,valor,apoio,dica}:{icone:LucideIcon;nome:string;valor:ReactNode;apoio:string;dica?:string}){
  return <div title={dica}><dt><Icone size={15} aria-hidden="true"/> {nome}</dt><dd><strong>{valor}</strong><small>{apoio}</small></dd></div>;
}

export function Segmentos<T extends string>({nome,opcoes,valor,aoMudar}:{nome:string;opcoes:(readonly [T,string,number?])[];valor:T;aoMudar:(v:T)=>void}){
  return <div className="cd-segmentos" role="group" aria-label={nome}>{opcoes.map(([v,rotulo,n])=>
    <button type="button" key={v} aria-pressed={valor===v} onClick={()=>aoMudar(v)}>{rotulo}{n!==undefined&&<span>{n}</span>}</button>)}</div>;
}
export function Etiquetas({nome,todas,opcoes,valor,aoMudar}:{nome:string;todas:string;opcoes:[string,number][];valor:string;aoMudar:(v:string)=>void}){
  return <div className="cd-etiquetas" role="group" aria-label={nome}>
    <button type="button" aria-pressed={!valor} onClick={()=>aoMudar("")}>{todas}</button>
    {opcoes.map(([t,n])=><button type="button" key={t} aria-pressed={valor===t} onClick={()=>aoMudar(t)}>{t} <span>{n}</span></button>)}
  </div>;
}
export function Passos({titulo,passos,resumido}:{titulo:string;passos:[string,ReactNode][];resumido?:boolean}){
  return <section className={"cd-passos cd-nao-imprime"+(resumido?" cd-passos--resumido":"")}>
    <h2>{titulo}</h2>
    <ol>{passos.map(([nome,texto],i)=><li key={nome}><b aria-hidden="true">{i+1}</b><div><strong>{nome}</strong><p>{texto}</p></div></li>)}</ol>
  </section>;
}
export function Vazio({titulo,texto,children}:{titulo:string;texto?:string;children?:ReactNode}){
  const {guia}=useTurma();
  return <div className="cd-vazio" role="status"><Personagem quem={guia} movimento="pensando" tamanho={104}/>
    <div><h2>{titulo}</h2>{texto&&<p>{texto}</p>}{children}</div></div>;
}
/** Aviso que some sozinho depois de seis segundos. */
export function Desfazer({texto,voltar,encerrar}:{texto:string;voltar:()=>void;encerrar:()=>void}){
  useEffect(()=>{const t=window.setTimeout(encerrar,6000);return ()=>clearTimeout(t)});
  return <p className="cd-desfazer" role="status"><span>{texto}</span><button type="button" onClick={voltar}>Desfazer</button></p>;
}

/** Conta valores, do mais frequente ao menos frequente. */
export function contar(valores:string[]):[string,number][]{
  const mapa=new Map<string,number>();
  for(const v of valores) if(v) mapa.set(v,(mapa.get(v)??0)+1);
  return [...mapa].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"pt-BR"));
}
export const semAcento=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
export const casaBusca=(q:Questao,nota:string|undefined,busca:string)=>{
  const texto=semAcento([q.tema,q.subtema,q.area,q.enunciado,q.prova.nome,q.prova.ano,q.numero,nota].join(" "));
  return semAcento(busca).split(/\s+/).every(t=>texto.includes(t));
};
export const linkQuestao=(id:string)=>"#/questao/"+encodeURIComponent(id);
export const origem=(q:Questao)=>q.prova.nome+" · nº "+q.numero;
export const dataCurta=(ms:number)=>new Date(ms).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",timeZone:"America/Sao_Paulo"}).replace(".","");
export const milhar=(n:number)=>n.toLocaleString("pt-BR");
export const maiuscula=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
/** "Nome, resto da frase", ou a frase sozinha com maiúscula quando não há nome. */
export const comNome=(nome:string,frase:string)=>nome?nome+", "+frase:maiuscula(frase);
