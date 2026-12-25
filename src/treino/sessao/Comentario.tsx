import {Esqueleto} from "../../componentes/EsperaTurma";
import {chaveDeCorrecao} from "./motor";
import {useLayoutEffect,useMemo,useRef} from "react";
import {usarLivros} from "../../biblioteca/dados";
import {pontoDeVolta,restaurar} from "../../biblioteca/volta";
import {indiceMencoes} from "./mencoes";
import {BookOpen,Check,Hourglass,Target,TriangleAlert,X} from "lucide-react";
import type {Questao} from "../tipos";
import {respostaOficial,type Comentario as Dados,type EstadoComentario} from "../comentarios";
import {TextoEditorial,TextoEmLinha,Mencoes} from "./TextoEditorial";
import {semEco} from "./ecoAlternativa";
import {ResumoDoTema} from "./ResumoDoTema";
import {AvaliarComentario} from "./AvaliarComentario";
import {letraExibida} from "./ordemAlternativas";
import "./comentario.css";

/**
 * A questão depois de corrigida, na estrutura do Orto Questões: cabeçalho do comentário, atalhos ("Neste
 * comentário"), aviso sobre o gabarito, conceito-chave, por que a correta está certa, por que as outras não
 * servem e, embaixo, o material de apoio (resumo do tema e referências) e a nota do comentário.
 */
type Props={
  q:Questao; comentario:Dados|null; estado:EstadoComentario; tentar:()=>void;
  avaliarItem?:(indice:number,total:number)=>React.ReactNode;
  escolhida?:string; alternativas:string[]; originais:string;   ordem:string|null;
};

const suave=()=>!window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// "A) Qual...", "1.2) Qual...", "ITEM I) Qual..." e "CASO 1: ..." já trazem o número do caderno.
export const jaNumerado=(pergunta:string)=>/^(?:(?:item|caso) )?[A-Z0-9][\w.]{0,3}(?:, [^)]{1,20})?\)|^(?:item|caso) /i.test(pergunta);

export function Comentario({q,comentario:c,estado,tentar,avaliarItem,escolhida,alternativas,originais,ordem}:Props){
  const raiz=useRef<HTMLElement>(null);
  const livros=usarLivros();
  const buscar=useMemo(()=>livros?indiceMencoes(livros,q.subtema):undefined,[livros,q.subtema]);
  useLayoutEffect(()=>{
    const ponto=pontoDeVolta(q.id);
    if(!ponto||!raiz.current||livros===undefined||estado==="carregando"||estado==="parado")return;
    // Ao voltar do leitor, as seções do painel só existem depois de chegar o resumo.
    const elemento=raiz.current;
    const esperando=()=>elemento.querySelector('.ped-resumo[aria-busy="true"]');
    if(!esperando())return restaurar(ponto,elemento);
    const observar=new MutationObserver(()=>{
      if(esperando())return;
      observar.disconnect();
      restaurar(ponto,elemento);
    });
    observar.observe(elemento,{childList:true,subtree:true,attributeFilter:["aria-busy"]});
    return ()=>observar.disconnect();
  },[livros,estado,q.id]);
  const livro=q.prova.tipo==="discursiva";
  const gabarito=chaveDeCorrecao(q);

  const texto=(letra:string)=>alternativas[originais.indexOf(letra)]||undefined;
  const letras=originais.slice(0,alternativas.length).split("");
  const analisadas=Object.keys(c?.incorretas ?? {});
  // Todas as outras letras aparecem, mesmo sem análise: sumir com uma deixaria a dúvida se o comentário está incompleto.
  // Com a ordem nova, tudo aqui segue a letra que a pessoa viu, na sequência da tela.
  const vista=(letra:string)=>letraExibida(ordem,letra);
  const erradas=(letras.length?letras:analisadas).filter(l=>l!==gabarito).sort((a,b)=>vista(a).localeCompare(vista(b)));
  const idParte=(parte:string)=>"ped-cm-"+q.id.replace(/[^a-z0-9]/gi,"-")+"-"+parte;
  const partes:[string,string][]=[];
  if(c?.conceito) partes.push(["conceito","Conceito-chave"]);
  if(c&&!livro){
    if(gabarito) partes.push(["correta","Por que a "+vista(gabarito)]);
    if(erradas.length) partes.push(["alternativas",gabarito?"As outras":"Alternativas"]);
  }
  if(c) partes.push(["apoio","Material de apoio"]);
  const irPara=(parte:string)=>document.getElementById(idParte(parte))?.scrollIntoView({behavior:suave()?"smooth":"auto",block:"start"});

  const apoio=<Apoio q={q} id={idParte("apoio")} referencias={c?.referencias}/>;

  if(!c) return <section ref={raiz} className="ped-comentario ped-cm cm" aria-label="Comentário">
    {estado==="carregando" && <Esqueleto parado altura={260}>Carregando o comentário…</Esqueleto>}
    {estado==="falhou" && <p className="ped-cm-espera" role="status">O comentário não pôde ser carregado. <button type="button" className="ped-cm-vinculo" onClick={tentar}>Tentar de novo</button></p>}
    {estado==="pronto" && <p className="ped-cm-preparo">
      <Hourglass aria-hidden="true"/>
      <span><strong>Comentário em preparo.</strong> {livro?"Sua resposta fica guardada para comparar quando ele chegar.":gabarito?(!q.gabarito?"Resposta provável: ":q.prova.tipo==="simulado"?"Gabarito do Ped Questões: ":"Por enquanto vale o gabarito da banca: ")+vista(gabarito)+".":"Esta questão está sem gabarito confirmado."}</span>
    </p>}
    {estado!=="carregando" && apoio}
  </section>;

  return <section ref={raiz} className="ped-comentario ped-cm cm" aria-label="Comentário">
    <header className="ped-cm-cabeca">
      <span className="ped-cm-cabeca__icone" aria-hidden="true"><BookOpen/></span>
      <div>
        <h2>Comentário</h2>
        <p>{livro?(respostaOficial(c)?"O que a banca espera na resposta e o conceito por trás dela.":"Uma resposta possível, montada com os livros citados, e o conceito por trás dela."):"O conceito, por que a correta está certa e por que as outras não servem."}</p>
      </div>
    </header>

    {partes.length>=3 && <nav className="ped-cm-indice" aria-label="Neste comentário">
      <span>Neste comentário</span>
      {partes.map(([parte,nome])=><button key={parte} type="button" onClick={()=>irPara(parte)}>{nome}</button>)}
    </nav>}

    {ordem && <p className="ped-cm-nota">Se o texto citar alguma letra, é a da prova: {[...ordem].filter(l=>vista(l)!==l).map(l=>vista(l)+" aqui é "+l+" na prova").join(", ")}.</p>}

    <Mencoes.Provider value={buscar}>
    {livro&&c.discursiva&&c.itens&&<>
      <h3 className="ped-cm-secao">Confira cada item</h3>
      {c.itens.map((item,i,lista)=><details className="ped-modelo" key={i}>
        <summary>{jaNumerado(item.pergunta)?null:<>Item {i+1} · </>}<TextoEmLinha texto={item.pergunta}/></summary>
        <TextoEditorial texto={item.resposta} realce/>
        {avaliarItem?.(i,lista.length)}
      </details>)}
      {c.respostaModelo&&<details className="ped-modelo">
        <summary>Resposta-modelo completa</summary>
        <TextoEditorial texto={c.respostaModelo} realce/>
      </details>}
    </>}
    {c.alerta && <div className="ped-cm-alerta" role="note">
      <TriangleAlert aria-hidden="true"/>
      <p><strong>Atenção nesta questão.</strong> <TextoEmLinha texto={c.alerta}/></p>
    </div>}

    {c.conceito && <section className="ped-cm-conceito" id={idParte("conceito")}>
      <h3 className="ped-cm-rotulo"><Target aria-hidden="true"/> Conceito-chave</h3>
      <TextoEditorial texto={c.conceito} realce/>
    </section>}

    {livro ? c.correta?.trim() && <section className="ped-cm-alt ped-cm-alt--certa">
      <h3 className="ped-cm-rotulo"><Check aria-hidden="true"/> Resposta comentada</h3>
      <TextoEditorial texto={c.correta} realce/>
    </section> : <>
      {gabarito
        ? <h3 className="ped-cm-secao" id={idParte("correta")}>Por que a {vista(gabarito)} está certa</h3>
        : <h3 className="ped-cm-secao" id={idParte("alternativas")}>Alternativa por alternativa</h3>}
      {!gabarito && c.correta?.trim() && <TextoEditorial texto={c.correta} realce/>}
      <div className="ped-cm-alternativas">
        {gabarito && <article className="ped-cm-alt ped-cm-alt--certa">
          <header>
            <b>{vista(gabarito)}</b>
            <strong>{texto(gabarito) ?? "Alternativa correta"}</strong>
            <span className="ped-cm-selos">
              <i data-tipo="certa"><Check aria-hidden="true"/> {!q.gabarito?"Resposta provável":q.prova.ano===2021&&q.prova.tipo==="objetiva"?"Chave provisória":q.prova.preliminar?"Gabarito preliminar":"Gabarito"}</i>
              {escolhida===gabarito && <i data-tipo="sua">Sua escolha</i>}
            </span>
          </header>
          {c.correta?.trim()
            ? <TextoEditorial texto={semEco(c.correta,texto(gabarito))} realce/>
            : <p className="ped-cm-espera">A explicação da alternativa correta está em preparo.</p>}
        </article>}

        {gabarito && erradas.length>0 && <h3 className="ped-cm-secao ped-cm-secao--meio" id={idParte("alternativas")}>Por que as outras não servem</h3>}
        {erradas.map(letra=>{
          const analise=c.incorretas?.[letra]?.trim();
          const sua=escolhida===letra;
          return <article key={letra} className={"ped-cm-alt"+(sua?" ped-cm-alt--marcada":escolhida?" ped-cm-alt--discreta":"")}>
            <header>
              <b>{vista(letra)}</b>
              <strong>{texto(letra) ?? "Alternativa"}</strong>
              <span className="ped-cm-selos">
                {sua ? <i data-tipo="erro"><X aria-hidden="true"/> Sua escolha</i> : <i>{gabarito?"Incorreta":"Análise"}</i>}
              </span>
            </header>
            {analise
              ? <TextoEditorial texto={semEco(analise,texto(letra))} realce/>
              : <p className="ped-cm-espera">Sem análise desta alternativa.</p>}
          </article>;
        })}
      </div>
    </>}

    </Mencoes.Provider>
    {apoio}
    <AvaliarComentario key={q.id} id={q.id} versao={c.geradoEm}/>
  </section>;
}

type Ref=NonNullable<Questao["referencias"]>[number];
const linhaDaReferencia=(r:Ref)=>typeof r==="string"?r:[r.livro,r.edicao,r.capitulo,r.pagina&&"p. "+r.pagina].filter(Boolean).join(". ");

/** "Material de apoio": o resumo do tema e as referências do comentário, como no fim da questão do Orto. */
function Apoio({q,id,referencias}:{q:Questao;id:string;referencias?:Ref[]}){
  const assunto=q.subtema&&q.subtema!=="Sem subtema"?q.subtema:q.tema;
  return <section className="ped-apoio" id={id} aria-label="Material de apoio">
    <header>
      <span>Material de apoio</span>
      <h3>{assunto}</h3>
    </header>
    <ResumoDoTema q={q}/>
    {!!referencias?.length && <details className="ped-apoio__referencias">
      <summary>Referências · {referencias.length}</summary>
      <ol>{referencias.map((r,i)=><li key={i}>{linhaDaReferencia(r)}</li>)}</ol>
    </details>}
  </section>;
}
