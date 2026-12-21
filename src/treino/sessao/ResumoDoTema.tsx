import {useMemo,useState,type CSSProperties} from "react";
import {BookOpen,ChevronDown,ExternalLink} from "lucide-react";
import type {Questao} from "../tipos";
import {indiceDeResumos} from "../temas/areas";
import {AVISO_CLINICO,urlResumo,usarLivros} from "../../biblioteca/dados";
import {TextoEditorial} from "./TextoEditorial";
import {partesDoResumo,trechoMaisRelevante} from "./trechoDoResumo";

/**
 * O resumo do assunto, embaixo da questão corrigida. Recolhido por padrão: título, tempo de leitura e a parte que
 * mais conversa com a questão. "Ler aqui" abre o texto ali mesmo, parte por parte; "Abrir no leitor" leva ao leitor
 * de resumos na mesma parte. Sem resumo para o assunto, não aparece nada.
 */
export function ResumoDoTema({q}:{q:Questao}){
  const livros=usarLivros();
  const [aberto,abrir]=useState(false);
  const livro=useMemo(()=>{
    if(!livros) return undefined;
    const achado=indiceDeResumos(livros)(q.subtema);
    return achado&&livros.find(l=>l.id===achado.id);
  },[livros,q.subtema]);
  const partes=useMemo(()=>livro?partesDoResumo(livro.blocos):[],[livro]);
  const trecho=useMemo(()=>{
    const certa=q.gabarito&&q.alternativas?.[(q.letras ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ").indexOf(q.gabarito)];
    return trechoMaisRelevante(partes,[q.enunciado,certa,certa].filter(Boolean).join(" "));
  },[partes,q]);
  if(!livro||!trecho) return null;
  const idPainel="ped-resumo-"+livro.id;
  const comTitulo=partes.filter(p=>p.titulo);
  return <section className="ped-resumo" style={{"--capa":livro.cor} as CSSProperties} aria-label="Resumo deste tema">
    <div className="ped-resumo__topo">
      <span className="ped-resumo__capa" aria-hidden="true"><i>{livro.volume}</i></span>
      <div className="ped-resumo__texto">
        <span className="ped-resumo__selo">Resumo do tema · {livro.area}</span>
        <h4>{livro.titulo}</h4>
        <p className="ped-resumo__meta">~{livro.minutos} min de leitura{comTitulo.length>1?" · "+comTitulo.length+" partes":""}</p>
      </div>
    </div>
    {!aberto && <p className="ped-resumo__trecho">
      {trecho.parte.titulo && <strong>{trecho.pontos>0?"A parte que mais ajuda aqui: ":"Começa por: "}{trecho.parte.titulo}.</strong>} <span>{trecho.texto}</span>
    </p>}
    <div className="ped-resumo__acoes">
      <button type="button" className="ped-principal" aria-expanded={aberto} aria-controls={idPainel} onClick={()=>abrir(!aberto)}>
        <ChevronDown aria-hidden="true" data-virado={aberto}/>{aberto?"Recolher o resumo":"Ler aqui"}
      </button>
      <a href={urlResumo(livro.id,trecho.parte.titulo?trecho.parte.id:undefined)}><BookOpen aria-hidden="true"/>Abrir no leitor</a>
    </div>
    {aberto && <div className="ped-resumo__painel" id={idPainel}>
      {partes.map(p=>p.titulo
        ? <details key={p.id} open={p===trecho.parte}>
            <summary><span>{p.titulo}</span>{p===trecho.parte&&trecho.pontos>0&&<em>mais perto desta questão</em>}<ChevronDown aria-hidden="true"/></summary>
            <div className="ped-resumo__parte">
              {p.blocos.map(b=>b.nivel===3?<h5 key={b.id}>{b.texto.replace(/\*\*|==/g,"")}</h5>:<TextoEditorial key={b.id} texto={b.texto}/>)}
              <a className="ped-resumo__ir" href={urlResumo(livro.id,p.id)}>Abrir esta parte no leitor <ExternalLink aria-hidden="true"/></a>
            </div>
          </details>
        : <div key={p.id} className="ped-resumo__parte ped-resumo__parte--solta">{p.blocos.map(b=><TextoEditorial key={b.id} texto={b.texto}/>)}</div>)}
      <p className="ped-resumo__aviso">{AVISO_CLINICO}</p>
    </div>}
  </section>;
}
