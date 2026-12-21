import {Check} from "lucide-react";
import {tinta,type Resumo} from "./apoio";

export type ResumoDoDia={resumo:Resumo;questoes:number;lido:boolean};
const capas=import.meta.glob("../../arte/cronograma/capa-*.webp",{eager:true,import:"default"}) as Record<string,string>;
/** A capa ilustrada do tema (livro fechado na cor dele); tema sem capa própria usa a neutra. */
const capaDe=(tema:string)=>capas[`../../arte/cronograma/capa-${tema.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z]+/g,"-")}.webp`]
  ??capas["../../arte/cronograma/capa-outros.webp"];
const Capa=({tema,largura}:{tema:string;largura:number})=><img className="cg-capa" src={capaDe(tema)} alt="" width={largura} height={largura*4/3}
  loading="lazy" decoding="async" draggable={false}/>;
const url=(id:string)=>"#/resumos/"+encodeURIComponent(id);

/** Os resumos do dia. Em destaque viram livros com o objeto ilustrado da biblioteca; no detalhe do dia, linhas compactas. */
export function ListaResumos({itens,total,destaque=false}:{itens:ResumoDoDia[];total:number;destaque?:boolean}){
  const primeiro=destaque?itens.find(i=>!i.lido)?.resumo.id:undefined;
  return <ul className={"cg-resumos"+(destaque?" cg-resumos--destaque":"")}>
    {itens.map(({resumo:r,questoes,lido})=>{
      const explica=`${r.tema} · ${questoes===1?"1 questão":questoes+" das "+total+" questões"} do dia`;
      if(!destaque) return <li key={r.id}><a className={"cg-resumo"+(lido?" cg-resumo--lido":"")} href={url(r.id)} style={tinta(r.tema)}>
        <Capa tema={r.tema} largura={33}/>
        <span className="cg-resumo__texto"><strong>{r.titulo}</strong><small>{explica}</small></span>
        <span className="cg-resumo__tempo">{lido?"lido":r.minutos+" min"}</span>
      </a></li>;
      const cobre=total>0?Math.min(100,Math.round(questoes/total*100)):0;
      return <li key={r.id}><a className={"cg-livro"+(lido?" cg-livro--lido":"")+(r.id===primeiro?" cg-livro--primeiro":"")} href={url(r.id)} style={tinta(r.tema)}>
        <span className="cg-livro__capa"><Capa tema={r.tema} largura={51}/></span>
        <span className="cg-livro__corpo">
          {r.id===primeiro && <em className="cg-livro__selo">Comece por este</em>}
          <strong>{r.titulo}</strong>
          <small>{explica}</small>
          <span className="cg-livro__cobre" title={`Tema de ${cobre}% das questões do dia`}><i style={{width:`${Math.max(4,cobre)}%`}}/></span>
        </span>
        <span className="cg-livro__ler">{lido?<><Check size={14}/> lido</>:<>Ler<small>{r.minutos} min</small></>}</span>
      </a></li>;
    })}
  </ul>;
}
