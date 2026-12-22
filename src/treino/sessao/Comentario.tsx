import {useEffect,useRef} from "react";
import {BadgeCheck,BookOpen,Check,Hourglass,Target,TriangleAlert,X} from "lucide-react";
import type {Questao} from "../tipos";
import type {Comentario as Dados,EstadoComentario} from "../comentarios";
import {TextoEditorial} from "./TextoEditorial";
import {semEco} from "./ecoAlternativa";
import {ResumoDoTema} from "./ResumoDoTema";
import "./comentario.css";

/**
 * A questão depois de corrigida, na estrutura do Orto Questões: cabeçalho do comentário, atalhos ("Neste
 * comentário"), aviso sobre o gabarito, conceito-chave, por que a correta está certa, por que as outras não
 * servem e, embaixo, o material de apoio (resumo do tema e referências).
 */
type Props={
  q:Questao; comentario:Dados|null; estado:EstadoComentario; tentar:()=>void;
  escolhida?:string; alternativas:string[]; originais:string; rotulo:(letra:string)=>string;
  ordem:string|null; rolar:boolean;
};

const suave=()=>!window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Comentario({q,comentario:c,estado,tentar,escolhida,alternativas,originais,rotulo,ordem,rolar}:Props){
  const inicio=useRef<HTMLElement>(null);
  const rolou=useRef(false);
  const livro=q.prova.tipo==="discursiva";
  const gabarito=q.gabarito||null;
  // Quem acabou de errar é levado uma vez ao começo do comentário (não à análise da letra marcada, que fica longe do conceito).
  useEffect(()=>{
    if(!rolar||!c||rolou.current||!inicio.current) return;
    rolou.current=true;
    inicio.current.scrollIntoView({behavior:suave()?"smooth":"auto",block:"start"});
  },[rolar,c]);

  const texto=(letra:string)=>alternativas[originais.indexOf(letra)]||undefined;
  const letras=originais.slice(0,alternativas.length).split("");
  const analisadas=Object.keys(c?.incorretas ?? {});
  // Todas as outras letras aparecem, mesmo sem análise: sumir com uma deixaria a dúvida se o comentário está incompleto.
  const erradas=(letras.length?letras:analisadas).filter(l=>l!==gabarito);
  const idParte=(parte:string)=>"ped-cm-"+q.id.replace(/[^a-z0-9]/gi,"-")+"-"+parte;
  const partes:[string,string][]=[];
  if(c?.conceito) partes.push(["conceito","Conceito-chave"]);
  if(c&&!livro){
    if(gabarito) partes.push(["correta","Por que a "+gabarito]);
    if(erradas.length) partes.push(["alternativas",gabarito?"As outras":"Alternativas"]);
  }
  if(c) partes.push(["apoio","Material de apoio"]);
  const irPara=(parte:string)=>document.getElementById(idParte(parte))?.scrollIntoView({behavior:suave()?"smooth":"auto",block:"start"});

  const apoio=<Apoio q={q} id={idParte("apoio")} referencias={c?.referencias}/>;

  if(!c) return <section className="ped-comentario ped-cm cm" ref={inicio} aria-label="Comentário">
    {estado==="carregando" && <p className="ped-cm-espera" role="status">Carregando o comentário…</p>}
    {estado==="falhou" && <p className="ped-cm-espera" role="status">O comentário não pôde ser carregado. <button type="button" className="ped-cm-vinculo" onClick={tentar}>Tentar de novo</button></p>}
    {estado==="pronto" && <p className="ped-cm-preparo">
      <Hourglass aria-hidden="true"/>
      <span><strong>Comentário em preparo.</strong> {livro?"Compare a sua resposta com o caderno original.":gabarito?"Por enquanto vale o gabarito da banca: "+rotulo(gabarito)+".":"Esta questão está sem gabarito confirmado."}</span>
    </p>}
    {estado!=="carregando" && apoio}
  </section>;

  return <section className="ped-comentario ped-cm cm" ref={inicio} aria-label="Comentário">
    <header className="ped-cm-cabeca">
      <span className="ped-cm-cabeca__icone" aria-hidden="true"><BookOpen/></span>
      <div>
        <h2>Comentário</h2>
        <p>{livro?"O que a banca espera na resposta e o conceito por trás dela.":"O conceito, por que a correta está certa e por que as outras não servem."}</p>
      </div>
    </header>

    {c.conferido
      ? <p className="ped-cm-selo ped-cm-selo--ok"><BadgeCheck aria-hidden="true"/> Comentário conferido pela pediatra</p>
      : <p className="ped-cm-selo"><Hourglass aria-hidden="true"/> Comentário aguardando revisão da pediatra</p>}

    {partes.length>=3 && <nav className="ped-cm-indice" aria-label="Neste comentário">
      <span>Neste comentário</span>
      {partes.map(([parte,nome])=><button key={parte} type="button" onClick={()=>irPara(parte)}>{nome}</button>)}
    </nav>}

    {ordem && <p className="ped-cm-nota">As letras citadas no texto do comentário são as do caderno original.</p>}

    {c.alerta && <div className="ped-cm-alerta" role="note">
      <TriangleAlert aria-hidden="true"/>
      <p><strong>Atenção nesta questão.</strong> {c.alerta}</p>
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
        ? <h3 className="ped-cm-secao" id={idParte("correta")}>Por que a {gabarito} está certa</h3>
        : <h3 className="ped-cm-secao" id={idParte("alternativas")}>Alternativa por alternativa</h3>}
      {!gabarito && c.correta?.trim() && <TextoEditorial texto={c.correta} realce/>}
      <div className="ped-cm-alternativas">
        {gabarito && <article className="ped-cm-alt ped-cm-alt--certa">
          <header>
            <b>{gabarito}</b>
            <strong>{texto(gabarito) ?? "Alternativa correta"}</strong>
            <span className="ped-cm-selos">
              <i data-tipo="certa"><Check aria-hidden="true"/> Gabarito</i>
              {escolhida===gabarito && <i data-tipo="sua">Sua escolha</i>}
            </span>
          </header>
          {ordem && <p className="ped-cm-nota">{rotulo(gabarito)}</p>}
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
              <b>{letra}</b>
              <strong>{texto(letra) ?? "Alternativa"}</strong>
              <span className="ped-cm-selos">
                {sua ? <i data-tipo="erro"><X aria-hidden="true"/> Sua escolha</i> : <i>{gabarito?"Incorreta":"Análise"}</i>}
              </span>
            </header>
            {ordem && <p className="ped-cm-nota">{rotulo(letra)}</p>}
            {analise
              ? <TextoEditorial texto={semEco(analise,texto(letra))} realce/>
              : <p className="ped-cm-espera">Sem análise desta alternativa.</p>}
          </article>;
        })}
      </div>
    </>}

    {apoio}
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
      <ol>{referencias.map((r,i)=><li key={i}>{linhaDaReferencia(r)}{typeof r!=="string"&&r.url&&/^https:\/\//.test(r.url)&&<> <a href={r.url} target="_blank" rel="noreferrer">Abrir a fonte oficial</a></>}</li>)}</ol>
    </details>}
  </section>;
}
