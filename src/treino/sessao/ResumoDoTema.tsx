import {useIndice} from "../../flashcards/baralhos";
import {usarLigacoes,normal} from "../../biblioteca/dados";
import {pontoDeVolta} from "../../biblioteca/volta";
import {linkTreinar} from "../filtros/consulta";
import {usarAcesso} from "../niveis";
import {useMemo,useState,type CSSProperties} from "react";
import {ChevronDown,ExternalLink} from "lucide-react";
import type {Questao} from "../tipos";
import {indiceDeResumos} from "../temas/areas";
import {usarLivro,usarIndiceLivros} from "../../biblioteca/arquivos";
import {urlLongo,AVISO_CLINICO,SELO_ANTIGO,urlResumo,usarLivros} from "../../biblioteca/dados";
import {Referencias} from "../../biblioteca/Referencias";
import {TextoEditorial} from "./TextoEditorial";
import {parteQueExplica,partesDoResumo,trechoMaisRelevante} from "./trechoDoResumo";

/** Primeiro o resumo que explica esta questão; depois o do mesmo assunto (pelos subtemas ou pelo título). */
export function resumoDaQuestao(livros:NonNullable<ReturnType<typeof usarLivros>>,q:Questao){
  // Primeiro o resumo que explica esta questão; depois o do mesmo assunto (pelos subtemas ou pelo título).
  const vinculada=livros.find(l=>l.ligacoes?.some(x=>x.questoes.includes(q.id)));
  if(vinculada) return vinculada;
  const longa=livros.find(l=>l.aprofundamento?.ligacoes?.some(x=>x.questoes.includes(q.id))||l.aprofundamento?.questoes?.includes(q.id));
  if(longa) return longa.aprofundamento;
  const direto=livros.find(l=>l.questoes?.includes(q.id)) ?? livros.find(l=>l.subtemas?.includes(q.subtema));
  if(direto) return direto;
  const achado=indiceDeResumos(livros)(q.subtema);
  return achado&&livros.find(l=>l.id===achado.id);
}

/**
 * O resumo do assunto, embaixo da questão corrigida. Recolhido por padrão: título, tempo de leitura e a parte que
 * mais conversa com a questão. "Ler aqui" abre o texto ali mesmo, parte por parte; "Abrir no leitor" leva ao leitor
 * de resumos na mesma parte. Sem resumo para o assunto, não aparece nada.
 */
export function ResumoDoTema({q}:{q:Questao}){
  const {valor:livros,tentar:reabrir}=usarIndiceLivros();
  const [aberto,abrir]=useState(()=>!!pontoDeVolta(q.id)?.painel);
  const inteiro=usarAcesso("resumoInteiro")==="livre";
  const ficha=useMemo(()=>livros?resumoDaQuestao(livros,q):undefined,[livros,q.id,q.subtema]);
  const {valor:livro,tentar}=usarLivro(inteiro?ficha:undefined);
  const partes=useMemo(()=>livro?partesDoResumo(livro.blocos):[],[livro]);
  const trecho=useMemo(()=>{
    const certa=q.gabarito&&q.alternativas?.[(q.letras ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ").indexOf(q.gabarito)];
    const relevante=trechoMaisRelevante(partes,[q.enunciado,certa,certa].filter(Boolean).join(" "));
    const explica=parteQueExplica(partes,livro?.ligacoes,q.id);
    // A questão citada no resumo abre na seção que a explica; a amostra continua sendo o parágrafo mais próximo.
    if(!explica||!relevante) return relevante&&{...relevante,bloco:relevante.parte.titulo?relevante.parte.id:undefined,explicada:false};
    const naParte=trechoMaisRelevante([explica.parte],[q.enunciado,certa,certa].filter(Boolean).join(" "))!;
    return {...naParte,pontos:1,bloco:explica.bloco,explicada:true,secao:explica.secao};
  },[partes,q,livro]);
  if(livros===undefined||(inteiro&&ficha&&livro===undefined))
    return <section className="ped-resumo" role="status" aria-busy="true">Abrindo o resumo…</section>;
  if(livros===null||livro===null)
    return <section className="ped-resumo" role="alert">Não foi possível abrir o resumo. <button className="ped-principal" onClick={livros===null?reabrir:tentar}>Tentar de novo</button></section>;
  if(!ficha||!livro||!trecho||!inteiro)return <Continuar q={q} resumo={ficha&&urlResumo(ficha.id)}/>;
  const endereco=livros?.includes(ficha)?urlResumo:urlLongo;
  const idPainel="ped-resumo-"+livro.id;
  const comTitulo=partes.filter(p=>p.titulo);
  return <section className="ped-resumo" style={{"--capa":livro.cor} as CSSProperties} aria-label="Resumo deste tema">
    <div className="ped-resumo__topo">
      <span className="ped-resumo__capa" aria-hidden="true"><i>{livro.volume}</i></span>
      <div className="ped-resumo__texto">
        <span className="ped-resumo__selo">{trecho.explicada?"Esta questão está explicada num resumo":"Resumo do tema"} · {livro.area}</span>
        <h4>{livro.titulo}</h4>
        <p className="ped-resumo__meta">~{livro.minutos} min de leitura{comTitulo.length>1?" · "+comTitulo.length+" partes":""}{livro.antigo?" · "+SELO_ANTIGO:""}</p>
      </div>
    </div>
    {!aberto && <p className="ped-resumo__trecho">
      {trecho.parte.titulo && <strong>{trecho.explicada?"Ela é comentada em: ":trecho.pontos>0?"A parte que mais ajuda aqui: ":"Começa por: "}{("secao" in trecho&&trecho.secao)||trecho.parte.titulo}.</strong>} <span>{trecho.texto}</span>
    </p>}
    <div className="ped-resumo__acoes">
      <button type="button" className="ped-principal" aria-expanded={aberto} aria-controls={idPainel} onClick={()=>abrir(!aberto)}>
        <ChevronDown aria-hidden="true" data-virado={aberto}/>{aberto?"Recolher o resumo":"Ler aqui"}
      </button>
      <Continuar q={q} resumo={endereco(livro.id,trecho.bloco)}/>
    </div>
    {aberto && <div className="ped-resumo__painel" id={idPainel}>
      {partes.map(p=>p.titulo
        ? <details key={p.id} open={p===trecho.parte}>
            <summary><span>{p.titulo}</span>{p===trecho.parte&&trecho.pontos>0&&<em>{trecho.explicada?"explica esta questão":"mais perto desta questão"}</em>}<ChevronDown aria-hidden="true"/></summary>
            <div className="ped-resumo__parte">
              {p.blocos.map(b=>b.nivel===3?<h5 key={b.id}>{b.texto.replace(/\*\*|==/g,"")}</h5>:<TextoEditorial key={b.id} texto={b.texto}/>)}
              <a className="ped-resumo__ir" href={endereco(livro.id,p.id)}>Abrir esta parte no leitor <ExternalLink aria-hidden="true"/></a>
            </div>
          </details>
        : <div key={p.id} className="ped-resumo__parte ped-resumo__parte--solta">{p.blocos.map(b=><TextoEditorial key={b.id} texto={b.texto}/>)}</div>)}
      <Referencias lista={livro.referencias} nivel={5}/>
      <p className="ped-resumo__aviso">{AVISO_CLINICO}</p>
    </div>}
  </section>;
}

function Continuar({q,resumo}:{q:Questao;resumo?:string}){
  const ligacoes=usarLigacoes();
  const {valor:baralhos}=useIndice();
  const baralho=baralhos?.find(b=>b.ids.length&&normal(b.subtema)===normal(q.subtema));
  const simulados=useMemo(()=>{
    if(!ligacoes)return;
    const ids=ligacoes.porResumo.get(normal(q.subtema))??[];
    const temas=new Set<string>();
    for(const id of ids){
      const c=ligacoes.classe.get(id);
      if(c&&id.startsWith("ped-simulado-"))temas.add(c.tema+"/"+c.subtema);
    }
    if(temas.size)return linkTreinar({tipo:"simulado",temas:[...temas]});
  },[ligacoes,q.subtema]);
  if(!resumo&&!simulados&&!baralho)return null;
  return <nav className="ped-continuar" aria-label="Continuar estudando">
    <span>Continuar estudando</span>
    {resumo&&<a href={resumo} title="Abrir no leitor">Resumo</a>}
    {simulados&&<a href={simulados}>Ped Questões Simulados</a>}
    {baralho&&<a href={"#/flashcards/estudar/"+baralho.caminho}>Flashcards</a>}
  </nav>;
}
