import {Brisa} from "../componentes/Brisa";
import {ArrowRight} from "lucide-react";
import {categoria,categorias,listaCategorias} from "../treino/categorias";
import {linkTreinar} from "../treino/filtros/consulta";
import type {Prova} from "../treino/tipos";
import {Cabeca} from "./Comuns";
import {usarCatalogo} from "./dados";
import {cartao} from "../componentes/pinturas";

/** Arte de cada prova, se houver: src/arte/objetivos/<id>.webp. Sem ela, o cartão fica só com o texto. */
const artes=import.meta.glob<string>("../arte/objetivos/*.webp",{eager:true,import:"default"});
const periodo=(provas:Prova[])=>{
  if(!provas.length) return "";
  const anos=provas.map(p=>p.ano), de=Math.min(...anos), ate=Math.max(...anos);
  return de===ate?String(ate):de+" a "+ate;
};
/** As instituições com mais cadernos na categoria, para a pessoa reconhecer a prova dela. */
function instituicoes(provas:Prova[]){
  const n=new Map<string,number>();
  for(const p of provas){const nome=p.nome.split(" · ")[0];n.set(nome,(n.get(nome)??0)+1)}
  return [...n].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"pt-BR")).slice(0,3).map(([nome])=>nome);
}

// O endereço diz a prova: sem parâmetro, o Treinar restaura o último filtro da aba.
export const DESTINO_TEP="#/treinar?prova=objetiva";

/** A divisão do acervo por quem faz a prova. Cada cartão abre o treino já filtrado. */
export function ProvasPorObjetivo(){
  const provas=usarCatalogo();
  const tep=provas?.filter(p=>p.tipo==="objetiva"||p.tipo==="discursiva")??[];
  const cartoes=[
    {id:"tep",nome:"Título de Especialista em Pediatria",publico:"Para quem vai fazer o TEP. As provas da Sociedade Brasileira de Pediatria, edição por edição.",
      lista:tep,nomes:["Objetivas","Discursivas"],destino:DESTINO_TEP},
    // "Outras vias" é a menor e a menos procurada: fecha a lista.
    ...[...listaCategorias.filter(c=>c!=="outras"),"outras" as const].map(c=>{
      const lista=provas?.filter(p=>categoria(p)===c)??[];
      return {id:c,nome:categorias[c].nome,publico:categorias[c].publico,lista,nomes:instituicoes(lista),destino:linkTreinar({tipo:"externa",categoria:c})};
    })
  ];
  return <section className="ini-nivel" aria-labelledby="ini-objetivo-titulo">
    <Cabeca id="ini-objetivo-titulo" titulo="Qual prova você vai fazer?" texto="Questões oficiais de pediatria separadas por objetivo. Quando a banca não divulgou o gabarito, a resposta vem marcada como provável ou provisória."/>
    <ul className="ini-cartoes ini-objetivos" aria-busy={!provas}>
      {cartoes.map(c=>{const arte=cartao(artes,`../arte/objetivos/${c.id}.webp`,900);return <li key={c.id} data-prova={c.id}><a className="ini-cartao" href={c.destino}>
        {arte.src&&<img {...arte} alt="" width="900" height="600" loading="lazy" decoding="async"/>}{arte.src&&<Brisa tipo="ceu"/>}
        <h3>{c.nome}</h3>
        <span className="ini-objetivos__anos">{periodo(c.lista)||"\u00a0"}</span>
        <p>{c.publico}</p>
        <span className="ini-objetivos__casas">{c.nomes.join(" · ")||"\u00a0"}</span>
        <b className="ini-ir">Treinar <ArrowRight size={16} aria-hidden="true"/></b>
      </a></li>})}
    </ul>
  </section>;
}
