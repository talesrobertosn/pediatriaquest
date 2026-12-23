import {useState} from "react";
import {ArrowRight,ChevronDown,ChevronLeft,ChevronRight,Shuffle} from "lucide-react";
import {usarCatalogo} from "./dados";
import {programas,programasDe,listaProgramas,ehPrograma,urlR4,catalogoR4,type Programa} from "../treino/programasR4";
import {categoria} from "../treino/categorias";
import gigi from "../arte/turma/leitura-gigi-1.webp";

const ilustracoes=import.meta.glob<string>("../arte/r4/*.webp",{eager:true,import:"default"});

export function Especialidades(){
  const provas=usarCatalogo();
  const [escolhida,mudar]=useState<Programa>("endocrinologia");
  const r4=provas?.filter(p=>categoria(p)==="r4")??[];
  const disponiveis=new Set(r4.flatMap(p=>programasDe(p.id)));
  const areas=listaProgramas.filter(id=>id!=="geral"&&(!provas||disponiveis.has(id)));
  if(!areas.length) return null;
  const area=areas.includes(escolhida)?escolhida:areas[0];
  const indice=areas.indexOf(area);
  const ir=(passo:number)=>mudar(areas[(indice+passo+areas.length)%areas.length]);
  const arte=ilustracoes[`../arte/r4/${area}.webp`]??gigi;
  const lista=r4.filter(p=>programasDe(p.id).includes(area));
  const total=lista.reduce((s,p)=>s+p.total,0);
  const anos=lista.map(p=>p.ano);
  const comuns=lista.filter(p=>programasDe(p.id).length>1).length;
  const bancas=[...new Set(lista.map(p=>p.nome.split(" · ")[0]))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  return <section className="ini-nivel vitrine-r4" aria-labelledby="r4-titulo">
    <header className="ini-cabeca">
      <div>
        <span className="ini-selo">Residência R4 · {areas.length} especialidades</span>
        <h2 id="r4-titulo">Treine para a seleção de R4</h2>
      </div>
    </header>
    <div className="r4-painel">
      <div className="r4-chamada">
        <img key={area} src={arte} alt="" loading="lazy" decoding="async" width="900" height="600"
          onError={e=>{if(e.currentTarget.getAttribute("src")!==gigi) e.currentTarget.src=gigi}}/>
      </div>
      <div className="r4-escolha">
        <div className="r4-controles">
          <label>
            Escolher área <ChevronDown size={17} aria-hidden="true"/>
            <select aria-label="Escolher especialidade de R4" value={area} onChange={e=>{if(ehPrograma(e.target.value))mudar(e.target.value)}}>
              {areas.map(id=><option key={id} value={id}>{programas[id]}</option>)}
            </select>
          </label>
          <button type="button" aria-label="Especialidade anterior" onClick={()=>ir(-1)}><ChevronLeft size={20} aria-hidden="true"/></button>
          <span aria-hidden="true">{indice+1} / {areas.length}</span>
          <button type="button" aria-label="Próxima especialidade" onClick={()=>ir(1)}><ChevronRight size={20} aria-hidden="true"/></button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h3>{programas[area]}</h3>
          {!!lista.length&&<>
            <strong>{total.toLocaleString("pt-BR")} {total===1?"questão":"questões"} de {lista.length} {lista.length===1?"prova":"provas"} · {Math.min(...anos)}{Math.min(...anos)!==Math.max(...anos)&&" a "+Math.max(...anos)}</strong>
            <p>{bancas.join(" · ")}</p>
            {!!comuns&&<small>Inclui {comuns} {comuns===1?"prova compartilhada":"provas compartilhadas"} com outras áreas.</small>}
          </>}
        </div>
        <div className="r4-links"><a className="botao principal" href={urlR4(area)}>Treinar para a seleção <ArrowRight size={16}/></a>
          <a href={catalogoR4(area)}>Ver cadernos</a></div>
      </div>
    </div>
    <div className="r4-mais">
      <a className="r4-misturar" href={catalogoR4("geral")}>Ver provas sem especialidade identificada</a>
      <a className="r4-misturar" href="#/treinar?prova=todas"><Shuffle size={18}/>Misturar R4, TEP e outras provas <ArrowRight size={16}/></a>
    </div>
  </section>;
}
