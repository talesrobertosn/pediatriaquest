import {useState} from "react";
import {ArrowRight,Shuffle} from "lucide-react";
import {usarCatalogo} from "./dados";
import {programas,programasDe,listaProgramas,ehPrograma,urlR4,catalogoR4,type Programa} from "../treino/programasR4";
import {categoria} from "../treino/categorias";
import gigi from "../arte/turma/leitura-gigi-1.webp";

export function Especialidades(){
  const provas=usarCatalogo();
  const [area,mudar]=useState<Programa>("endocrinologia");
  const r4=provas?.filter(p=>categoria(p)==="r4")??[];
  const disponiveis=new Set(r4.flatMap(p=>programasDe(p.id)));
  const lista=r4.filter(p=>programasDe(p.id).includes(area));
  const anos=lista.map(p=>p.ano);
  const comuns=lista.filter(p=>programasDe(p.id).length>1).length;
  const bancas=[...new Set(lista.map(p=>p.nome.split(" · ")[0]))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  return <section className="ini-nivel vitrine-r4" aria-labelledby="r4-titulo">
    <div className="r4-painel">
      <div className="r4-chamada">
        <span>Residência R4</span>
        <h2 id="r4-titulo">Qual especialidade você quer seguir?</h2>
        <p>Pratique com questões de provas anteriores da sua área.</p>
        <img src={gigi} alt="" loading="lazy" decoding="async" width="150" height="150"/>
      </div>
      <div className="r4-escolha">
        <label>Escolha o programa
          <select value={area} onChange={e=>{if(ehPrograma(e.target.value))mudar(e.target.value)}}>
            {listaProgramas.filter(id=>id!=="geral"&&(!provas||disponiveis.has(id))).map(id=><option key={id} value={id}>{programas[id]}</option>)}
          </select>
        </label>
        <div aria-live="polite">{!!lista.length&&<>
          <strong>{lista.length} {lista.length===1?"caderno":"cadernos"} · {Math.min(...anos)}{Math.min(...anos)!==Math.max(...anos)&&" a "+Math.max(...anos)}</strong>
          <p>{bancas.join(" · ")}</p>
          {!!comuns&&<small>Inclui {comuns} {comuns===1?"prova compartilhada":"provas compartilhadas"} com outras áreas.</small>}
        </>}</div>
        <div className="r4-links"><a className="botao principal" href={urlR4(area)}>Treinar na área <ArrowRight size={16}/></a>
          <a href={catalogoR4(area)}>Ver cadernos</a></div>
      </div>
    </div>
    <a className="r4-misturar" href="#/treinar?prova=todas"><Shuffle size={18}/>Treinar todas as provas juntas <ArrowRight size={16}/></a>
  </section>;
}
