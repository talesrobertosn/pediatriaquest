import {motivos} from "./motor";
import {estimada} from "../chaves";
import {Barras,ResumoReal,usarProvaReal} from "../Percentuais";
import {BotaoCartao} from "../../flashcards/Editor";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ArrowRight, Bookmark, BookOpen, Check, Eye, EyeOff, Flag, Link2, NotebookPen, RotateCcw, Scissors, X } from "lucide-react";
import { letraExibida, letraGuardada } from "./ordemAlternativas";
import { usarComentario } from "../comentarios";
import { AcaoResponder } from "./AcaoResponder";
import { Autoavaliacao } from "./Autoavaliacao";
import { Comentario } from "./Comentario";
import { HistoricoDaQuestao, Resultado } from "./Resultado";
import { RelatarErro } from "./RelatarErro";
import { usarTurma } from "../turma";
import { Enunciado, Figura, FigurasDaQuestao } from "./Leitura";
import { AtalhosAdmin } from "../../admin/questoes/AtalhosAdmin";
import { AVISO_PROVAVEL, chaveDeCorrecao, juntarNotas, autoavaliavel, certaDoItem, type Avaliacao, type Item } from "./motor";
import type { Questao, SessaoProps } from "../tipos";

type Props = Pick<SessaoProps,"dados"|"anotar"> & {
  caixaNotas:RefObject<HTMLDetailsElement>;
  /** A ordem nova guardada na sessão, e se a pessoa pediu para ver a da prova. */
  ordem:string|null; naProva:boolean; alternarOrdem:()=>void;
  q:Questao; item:Item; trocar:(parcial:Item)=>void; escolher:(letra:string)=>void; riscar:(letra:string)=>void;
  favoritar:()=>void; marcar:()=>void; responder:()=>void; avaliar:(v:Avaliacao,notas?:Item["notasItens"])=>void;
  corrigir:boolean; simulado:boolean; etiquetas:boolean; alternarEtiquetas:()=>void; dicasTeclado:boolean;
  leitura:boolean; alternarLeitura:()=>void; lembrar:boolean; revelar:()=>void;
  desfazer?:{nome:string;acao:()=>void}; avancar:()=>void; proxima:string; avulsa?:{treinarTema?:()=>void};
};

export function Cartao(props:Props) {
  const {caixaNotas,naProva,q,item,trocar,escolher,riscar,corrigir,simulado,etiquetas,leitura,dados,anotar}=props;
  const ordem = naProva ? null : props.ordem;
  const favorita = dados.favoritas.includes(q.id);
  const livro = q.prova.tipo==="discursiva";
  const chave=chaveDeCorrecao(q);
  const externa = q.prova.tipo==="externa";
  const provisoria = q.prova.ano===2021 && q.prova.tipo==="objetiva";
  const certa = certaDoItem(q,item);
  const nota = dados.notas[q.id] ?? "";
  const alternativas = q.alternativas?.length?q.alternativas:q.letras?.split("").map(()=>"") ?? [];
  const originais=q.letras ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const letras=originais.slice(0,alternativas.length);
  // O comentário só aparece depois da correção (no simulado, só depois da entrega).
  const comentado = usarComentario(q,corrigir);
  const comentario = !!comentado.comentario;
  const pronto = !["parado","carregando"].includes(comentado.estado);
  const abriuCorrigida = useRef(corrigir).current;
  const turma=usarTurma(q,letras,corrigir);
  const real=usarProvaReal(q,corrigir,item.valor);
  const [copiado,avisarCopia]=useState("");
  const blocoComentario=useRef<HTMLDivElement>(null);
  const rolou=useRef(false);
  const aperto=useRef<{x:number;y:number}>();
  // Como no Orto: marcar a alternativa não mexe na página. Só quem errou agora é levado, uma vez, ao comentário, e
  // quando ele já chegou. Quem acertou, ou só está relendo, fica onde está.
  useEffect(()=>{
    if(!corrigir||abriuCorrigida||rolou.current||certa!==false||!pronto) return;
    const quadro=requestAnimationFrame(()=>{
      rolou.current=true;
      blocoComentario.current?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    });
    return ()=>cancelAnimationFrame(quadro);
  },[corrigir,abriuCorrigida,certa,pronto]);
  async function copiarLink(){
    try{await navigator.clipboard.writeText(location.origin+location.pathname+"#/questao/"+q.id);avisarCopia("Link da questão copiado.")}
    catch{avisarCopia("Não deu para copiar o link neste navegador.")}
  }
  const temas=[...new Set([q.area,q.tema,q.subtema].filter(Boolean))];
  const mostrarTemas=(etiquetas||corrigir)&&temas.length>0;
  const lendo=leitura&&corrigir&&comentario&&!livro;
  const marcada=item.valor?.trim();
  return <article className="ped-cartao">
    <div className="ped-linha ped-metadados">
      <strong>{q.prova.nome}{externa&&!q.prova.nome.includes(String(q.prova.ano))&&" · "+q.prova.ano} · {livro ? "Caso" : "Questão"} {q.numero}</strong>
      <div className="ped-linha">
        {!corrigir&&<button title={(etiquetas?"Esconder":"Mostrar")+" os temas (E)"} aria-label={etiquetas?"Esconder os temas":"Mostrar os temas"} aria-pressed={etiquetas} onClick={props.alternarEtiquetas}>{etiquetas?<Eye/>:<EyeOff/>}</button>}
        <button title="Favorita (F)" aria-label="Favorita" aria-pressed={favorita} onClick={props.favoritar}><Bookmark fill={favorita?"currentColor":"none"}/></button>
        <button title="Rever nesta sessão (R)" aria-label="Marcar para rever" aria-pressed={!!item.revisar} onClick={props.marcar}><Flag fill={item.revisar?"currentColor":"none"}/></button>
        <button title="Copiar o link da questão" aria-label="Copiar o link da questão" onClick={()=>void copiarLink()}><Link2/></button>
        {corrigir&&comentario&&!livro&&<button title="Modo leitura (L)" aria-label="Modo leitura: só o enunciado e o comentário" aria-pressed={leitura} onClick={props.alternarLeitura}><BookOpen/></button>}
      </div>
    </div>
    {copiado && <small role="status">{copiado}</small>}
    {mostrarTemas && <p className="ped-tags">{temas.join(" · ")}</p>}
    {externa && !q.enunciado?.trim() && <p>O enunciado desta questão não está no site. Com a prova em mãos, marque aqui a sua alternativa.</p>}
    {q.enunciado && <Enunciado texto={q.enunciado} grifos={item.grifos ?? []} salvar={grifos=>trocar({grifos})}/>}
    {q.imagem && <Figura tamanho={q.tamanhoImagem} url={import.meta.env.BASE_URL+"provas/"+q.imagem} indice={q.numero}/>}
    <FigurasDaQuestao q={q}/>
    {!livro && !q.gabarito && (!corrigir||!q.provavel) && <p className="ped-aviso">{q.provavel?AVISO_PROVAVEL:"Sem gabarito confirmado. Esta questão não entra na nota."}</p>}
    {props.ordem&&!lendo&&!props.lembrar&&<p className="ped-ordem"><RotateCcw aria-hidden="true"/><span>{naProva?"Alternativas na ordem da prova.":"Revisão em ordem nova: raciocine, não lembre a letra."}</span>
      <button type="button" className="ped-discreto" onClick={props.alternarOrdem}>{naProva?"Voltar à ordem nova":"Ver na ordem da prova"}</button></p>}
    {props.lembrar && !corrigir ? <div className="ped-lembrar">
      <strong>Antes das opções, tente lembrar.</strong>
      <p>Responda para si o que você faria. Depois confira entre as alternativas.</p>
      <button type="button" className="ped-principal" onClick={props.revelar}>Mostrar alternativas</button>
    </div> :
    livro ? <>
      <label className="ped-notas">Sua resposta
        <textarea rows={7} placeholder="Escreva como escreveria na prova" readOnly={corrigir} value={item.valor ?? ""} onChange={e=>trocar({valor:e.target.value})}/>
        <small>{!autoavaliavel(q)?"Resposta livre, sem correção automática. Não escreva dados pessoais."
          :simulado&&!corrigir?"A resposta esperada aparece quando o simulado terminar."
          :"Ninguém corrige: depois você compara com a resposta esperada. Não escreva dados pessoais."}</small></label>
      {!corrigir&&!simulado&&<div className="ped-acao"><button type="button" className="ped-principal ped-responder" disabled={!autoavaliavel(q)&&!marcada} onClick={props.responder}>
        {!autoavaliavel(q)?marcada?"Registrar resposta":"Escreva a sua resposta":marcada?"Ver a resposta esperada":"Ver a resposta sem escrever"}</button></div>}
    </> :
    !lendo && <div className={externa && !q.alternativas?.length ? "ped-opcoes ped-externa" : "ped-opcoes"} role="group" aria-label="Alternativas">
      {real&&<ResumoReal real={real} ano={q.prova.ano} ordem={ordem}/>}
      {alternativas.map((_,i)=>{
        const exibida=originais[i];
        const letra=letraGuardada(ordem,exibida);
        const texto=alternativas[originais.indexOf(letra)];
        const sua=item.valor===letra;
        const riscada=!!item.riscos?.includes(letra) && !corrigir;
        const estado=corrigir && chave ? chave===letra?"certa":sua?"errada":"" : "";
        const pct=turma?.porLetra?.[letra];
        return <div className="ped-opcao" key={letra} data-estado={estado} data-riscada={riscada} data-marcada={sua}
          data-recua={!real&&corrigir&&!!chave&&!estado} data-turma={!real&&pct!==undefined} data-pegadinha={turma?.pegadinha===letra}
          style={pct!==undefined?{"--turma":pct+"%"} as CSSProperties:undefined}>
          <button type="button" aria-pressed={sua} disabled={corrigir}
            onPointerDown={e=>{aperto.current=e.pointerType==="mouse"?{x:e.clientX,y:e.clientY}:undefined}}
            onClick={e=>{
              // Arrastar o mouse é selecionar texto, não responder. O toque é sempre resposta.
              const a=aperto.current;aperto.current=undefined;
              if(a&&e.detail&&Math.hypot(e.clientX-a.x,e.clientY-a.y)>6) return;
              escolher(letra);
            }}>
            <b>{exibida}</b><span>{texto}</span>{estado==="certa"?<Check aria-hidden="true"/>:estado==="errada"?<X aria-hidden="true"/>:null}
            {estado&&<em className="ped-marca-opcao">{estado==="certa"?!q.gabarito?"Resposta provável":sua?"Sua resposta, correta":"Gabarito":"Sua resposta"}</em>}
          </button>
          {real?<Barras real={real} letra={letra} certa={estado==="certa"} turma={pct}/>:pct!==undefined&&<span className="ped-turma"><b>{pct}%</b><small>da turma</small></span>}
          {!corrigir && <button className="ped-riscar" aria-label={(riscada?"Restaurar":"Riscar")+" alternativa "+exibida} title={(riscada?"Restaurar ":"Riscar ")+exibida+" (Shift + "+(i+1)+")"} aria-pressed={riscada} onClick={()=>riscar(letra)}><Scissors/></button>}
        </div>;
      })}
    </div>}
    {!livro&&!corrigir&&!props.lembrar&&(simulado
      ?<p className="ped-simulado" role="status">{marcada?<>Resposta marcada: <b>{letraExibida(ordem,marcada)}</b>. Pode trocar até o fim do simulado.</>:"Marque uma alternativa. O gabarito aparece quando o simulado terminar."}</p>
      :<AcaoResponder confianca={item.confianca} marcada={!!marcada} teclas={props.dicasTeclado?letras.length:0} mudar={confianca=>trocar({confianca})}
        rotulo={marcada?"Responder "+letraExibida(ordem,marcada):"Escolha uma alternativa"} responder={props.responder}/>)}
    {corrigir && <Resultado {...{q,item,dados,turma,certa,ordem}} rotulo={l=>letraExibida(ordem,l)} agora={!abriuCorrigida} comentada={comentario}/>}
    {corrigir && !livro && certa===false && !!item.valor && !estimada(q) && <div className="ped-reflexao">
      <label>O que levou ao erro?
        <select value={item.motivo??""} onChange={e=>trocar({motivo:(e.target.value||undefined) as Item["motivo"]})}>
          <option value="">Opcional</option>
          {Object.entries(motivos).map(([id,[nome]])=><option key={id} value={id}>{nome}</option>)}
        </select>
      </label>
      <p role="status">{item.motivo&&motivos[item.motivo]?.[1]}</p>
    </div>}
    {corrigir && q.prova.preliminar && <p>Esta prova usa o gabarito preliminar da banca. Uma resposta pode ter mudado depois dos recursos.</p>}
    {corrigir && !!q.baseadaEm?.length && <p>Baseada em: {q.baseadaEm.map((chave,i)=>{
      const [id,numero]=chave.split(":");
      const nome=id.replace(/^tep-(\d{4})$/,"TEP $1").replace(/^discursiva-(\d{4})$/,"TEP $1 discursiva");
      return <span key={i}>{i>0 && ", "}<a href={"#/questao/"+chave}>{nome}, questão {numero}</a></span>;
    })}</p>}
    {corrigir && <div className="ped-ancora-comentario" ref={blocoComentario}>
      <Comentario q={q} comentario={comentado.comentario} estado={comentado.estado} tentar={comentado.tentar}
        avaliarItem={(i,total)=>{
          const nota=item.notasItens?.[i];
          if(nota) return <p>{({certa:"Acertei",parcial:"Parcial",errada:"Errei"})[nota]}</p>;
          if(item.avaliacao) return null;
          return <Autoavaliacao avaliar={valor=>{
            const notas={...item.notasItens,[i]:valor};
            const final=juntarNotas(notas,total);
            if(final) props.avaliar(final,notas);
            else trocar({notasItens:notas});
          }}/>;
        }}
        escolhida={item.valor} alternativas={alternativas} originais={originais} ordem={ordem}/></div>}
    {corrigir && autoavaliavel(q) && comentario && (!comentado.comentario?.itens?.length||item.avaliacao) && <Autoavaliacao valor={item.avaliacao} avaliar={props.avaliar}/>}
    <footer className="ped-pe">
      <details className="ped-anotacoes" ref={caixaNotas}>
        <summary aria-keyshortcuts="A"><NotebookPen aria-hidden="true"/>Minhas anotações {nota.trim()&&<b>1</b>}</summary>
        <textarea data-nota-questao="" aria-label="Minhas anotações" maxLength={20000} rows={4} value={nota} placeholder="O que vale lembrar desta questão?"
          onChange={e=>anotar(q.id,e.target.value)} onKeyDown={e=>{
            if(e.key!=="Escape"||e.nativeEvent.isComposing) return;
            e.preventDefault();
            caixaNotas.current!.open=false;
            caixaNotas.current!.querySelector("summary")?.focus();
          }}/>
        <small>Armazenadas neste navegador. Não inclua dados pessoais.</small>
      </details>
      <BotaoCartao key={q.id} assunto={q.subtema||q.tema||q.area||"Pediatria"} frente={q.enunciado??""}/>
      {corrigir && <HistoricoDaQuestao key={q.id} q={q} dados={dados}/>}
      {corrigir && <RelatarErro id={q.id}/>}
      {props.desfazer&&<button type="button" className="ped-discreto" onClick={props.desfazer.acao}><RotateCcw aria-hidden="true"/>Desfazer: {props.desfazer.nome}</button>}
    </footer>
    {corrigir && props.proxima && <button type="button" className="ped-principal ped-proxima" onClick={props.avancar}>{props.proxima}<ArrowRight aria-hidden="true"/></button>}
    {corrigir && props.avulsa && <div className="ped-linha">{props.avulsa.treinarTema&&<button type="button" className="ped-principal" onClick={props.avulsa.treinarTema}>Treinar este tema</button>}<a href="#/treinar">Montar outra sessão</a></div>}
    {provisoria && <small>A chave desta prova é provisória e não veio da banca.</small>}
    <small>{q.prova.tipo!=="simulado" && "Material histórico para estudo. As orientações podem ter mudado. · "}<span className="ped-id">{q.id}</span></small>
    {corrigir && <AtalhosAdmin q={q}/>}
  </article>;
}
