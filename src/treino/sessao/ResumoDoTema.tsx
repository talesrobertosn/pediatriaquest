import {Esqueleto} from "../../componentes/EsperaTurma";
import {useEffect,useMemo,useRef,useState,type CSSProperties,type MouseEvent} from "react";
import {BookOpen} from "lucide-react";
import {useIndice} from "../../flashcards/baralhos";
import {usarLigacoes,normal,semMovimento,urlLongo,SELO_ANTIGO,urlResumo,usarLivros} from "../../biblioteca/dados";
import {usarLivro,usarIndiceLivros} from "../../biblioteca/arquivos";
import {Capa} from "../../biblioteca/Capa";
import {useTurma} from "../../componentes/Turma";
import {linkTreinar} from "../filtros/consulta";
import {usarAcesso} from "../niveis";
import type {Questao} from "../tipos";
import {indiceDeResumos} from "../temas/areas";
import {parteQueExplica,partesDoResumo,trechoMaisRelevante} from "./trechoDoResumo";
import "./convite-livro.css";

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

/** Tempo da abertura do livro antes de ir para o leitor (o CSS anima em 560 ms). */
const ABERTURA_MS=560;
const minuscula=(t:string)=>/^[A-ZÀ-Ú][a-zà-ú]/.test(t)?t.charAt(0).toLowerCase()+t.slice(1):t;

/**
 * Do Orto (src/biblioteca/EstudarAssunto.tsx): o livro do assunto no fim da questão, que respira, espia e abre ao
 * clicar. Leva ao leitor de resumos, no trecho que explica a questão. Sem resumo para o assunto, não aparece.
 */
export function ResumoDoTema({q}:{q:Questao}){
  const {valor:livros,tentar:reabrir}=usarIndiceLivros();
  const {pausa}=useTurma();
  const [abrindo,abrir]=useState(false),[longe,afastar]=useState(false);
  const [no,ligar]=useState<HTMLElement|null>(null);
  const relogio=useRef<number>(undefined),pronto=useRef(false);
  const inteiro=usarAcesso("resumoInteiro")==="livre";
  const ficha=useMemo(()=>livros?resumoDaQuestao(livros,q):undefined,[livros,q.id,q.subtema]);
  const {valor:livro}=usarLivro(inteiro?ficha:undefined);
  const alvo=useMemo(()=>{
    if(!livro)return;
    const partes=partesDoResumo(livro.blocos),explica=parteQueExplica(partes,livro.ligacoes,q.id);
    if(explica)return {bloco:explica.bloco,secao:explica.secao,explicada:true};
    const certa=q.gabarito&&q.alternativas?.[(q.letras ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ").indexOf(q.gabarito)];
    const perto=trechoMaisRelevante(partes,[q.enunciado,certa,certa].filter(Boolean).join(" "));
    if(perto?.parte.titulo&&perto.pontos>0)return {bloco:perto.parte.id,secao:perto.parte.titulo,explicada:false};
  },[livro,q]);
  // O livro só se mexe na tela: fora dela, a animação para.
  useEffect(()=>{
    if(!no)return;
    const olho=new IntersectionObserver(([x])=>afastar(!x.isIntersecting),{rootMargin:"80px 0px"});
    olho.observe(no);
    return ()=>olho.disconnect();
  },[no]);
  useEffect(()=>{abrir(false);return ()=>clearTimeout(relogio.current)},[q.id]);
  if(livros===undefined)return <section className="ped-resumo" aria-busy="true"><Esqueleto parado>Abrindo o resumo…</Esqueleto></section>;
  if(livros===null)return <section className="ped-resumo" role="alert">Não foi possível abrir o resumo. <button className="ped-principal" onClick={reabrir}>Tentar de novo</button></section>;
  if(!ficha)return <Continuar q={q}/>;
  const destino=(livros.includes(ficha)?urlResumo:urlLongo)(ficha.id,alvo?.bloco);
  // O clique guarda a posição da questão mais acima (abrirComVolta). Aqui ele só espera o livro abrir e se repete.
  const clicar=(e:MouseEvent<HTMLAnchorElement>)=>{
    if(pronto.current){pronto.current=false;return}
    if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||pausa||semMovimento())return;
    e.preventDefault();
    if(abrindo)return;
    abrir(true);
    const link=e.currentTarget;
    relogio.current=window.setTimeout(()=>{pronto.current=true;link.click();abrir(false)},ABERTURA_MS);
  };
  return <section ref={ligar} className={"ped-convite"+(abrindo?" ped-convite--abrindo":"")+(longe?" ped-convite--longe":"")} style={{"--capa":ficha.cor} as CSSProperties} aria-label="Resumo deste tema">
    <div className="ped-convite__palco">
      {["a","b","c","d"].map(x=><i key={x} className={"ped-convite__brilho ped-convite__brilho--"+x} aria-hidden="true"/>)}
      <a className="ped-convite__livro" href={destino} tabIndex={-1} aria-hidden="true" onClick={clicar}>
        <span className="ped-convite__flutua"><span className="ped-convite__corpo">
          <span className="ped-convite__fundo"/><span className="ped-convite__miolo"/>
          <span className="ped-convite__folha"/><span className="ped-convite__folha ped-convite__folha--1"/><span className="ped-convite__folha ped-convite__folha--2"/><span className="ped-convite__folha ped-convite__folha--3"/>
          <span className="ped-convite__fita"/><span className="ped-convite__verso"/>
          <span className="ped-convite__tampa"><Capa livro={ficha}/></span>
        </span></span>
        <span className="ped-convite__chao"/>
      </a>
    </div>
    <div className="ped-convite__texto">
      <span className="ped-convite__selo">Biblioteca Ped Questões</span>
      <h4>{alvo?.explicada?"Esta questão está explicada num resumo":"Tem um resumo sobre este tema"}</h4>
      <p>{alvo?.explicada?<>A explicação está em <strong>“{alvo.secao}”</strong>, no resumo de {minuscula(ficha.titulo)}.</>
        :alvo?<>A parte que mais ajuda aqui é <strong>“{alvo.secao}”</strong>, no resumo de {minuscula(ficha.titulo)}.</>
        :<>O resumo de <strong>{minuscula(ficha.titulo)}</strong> organiza o assunto para a prova.</>}</p>
      <div className="ped-convite__acoes">
        <a className="ped-principal ped-convite__botao" href={destino} onClick={clicar}><BookOpen aria-hidden="true"/>{alvo?.explicada?"Ler o trecho que explica":"Ler o resumo"}</a>
        <small>~{ficha.minutos} min · {ficha.area}{inteiro?"":" · primeira parte aberta"}{ficha.antigo?" · "+SELO_ANTIGO:""}</small>
      </div>
      <Continuar q={q}/>
    </div>
  </section>;
}

function Continuar({q}:{q:Questao}){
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
  if(!simulados&&!baralho)return null;
  return <nav className="ped-continuar" aria-label="Continuar estudando">
    <span>Continuar estudando</span>
    {simulados&&<a href={simulados}>Ped Questões Simulados</a>}
    {baralho&&<a href={"#/flashcards/estudar/"+baralho.caminho}>Revisar em flashcards</a>}
  </nav>;
}
