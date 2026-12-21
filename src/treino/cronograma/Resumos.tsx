import {Check} from "lucide-react";
const capas=import.meta.glob("../../arte/cronograma/capa-*.webp",{eager:true,import:"default"}) as Record<string,string>;
function capa(tema:string){
  const nome=tema.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ +/g,"-");
  return capas["../../arte/cronograma/capa-"+nome+".webp"]??capas["../../arte/cronograma/capa-outros.webp"];
}
import {tinta,type Resumo} from "./apoio";

export type ResumoDoDia={resumo:Resumo;questoes:number;lido:boolean};
const url=(id:string)=>"#/resumos/"+encodeURIComponent(id);

/** Os resumos do dia. Em destaque viram livros com o objeto ilustrado da biblioteca; no detalhe do dia, linhas compactas. */
export function ListaResumos({itens,total,destaque=false}:{itens:ResumoDoDia[];total:number;destaque?:boolean}){
  const primeiro=destaque?itens.find(i=>!i.lido)?.resumo.id:undefined;
  return <ul className={"cg-resumos"+(destaque?" cg-resumos--destaque":"")}>
    {itens.map(({resumo:r,questoes,lido})=>{
      const explica=`${r.tema} · ${questoes===1?"1 questão":questoes+" das "+total+" questões"} do dia`;
      if(!destaque) return <li key={r.id}><a className={"cg-resumo"+(lido?" cg-resumo--lido":"")} href={url(r.id)} style={tinta(r.tema)}>
        <img alt="" src={capa(r.tema)} width={30} height={40} loading="lazy"/>
        <span className="cg-resumo__texto"><strong>{r.titulo}</strong><small>{explica}</small></span>
        <span className="cg-resumo__tempo">{lido?"lido":r.minutos+" min"}</span>
      </a></li>;
      const cobre=total>0?Math.min(100,Math.round(questoes/total*100)):0;
      return <li key={r.id}><a className={"cg-livro"+(lido?" cg-livro--lido":"")+(r.id===primeiro?" cg-livro--primeiro":"")} href={url(r.id)} style={tinta(r.tema)}>
        <span className="cg-livro__capa"><img alt="" src={capa(r.tema)} width={39} height={52}/></span>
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
