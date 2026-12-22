import { letraExibida, letraGuardada } from "./ordemAlternativas";
import { usarComentario } from "../comentarios";
import { Comentario } from "./Comentario";
import { Resultado } from "./Resultado";
import { RelatarErro } from "./RelatarErro";
import { usarTurma } from "../turma";
import { useRef, useState, type CSSProperties, type RefObject } from "react";
import { Bookmark, Check, ExternalLink, Flag, Link2, NotebookPen, Scissors, X } from "lucide-react";
import { Enunciado, Figura, FigurasDaQuestao } from "./Leitura";
import { AtalhosAdmin } from "../../admin/questoes/AtalhosAdmin";
import { confiancas, pontuar, type Confianca, type Item } from "./motor";
import type { Questao, SessaoProps } from "../tipos";

type Props = Pick<SessaoProps,"dados"|"anotar"|"favoritar"> & {
  botaoNotas:RefObject<HTMLButtonElement>;
  ordem:string|null; q:Questao; item:Item; trocar:(parcial:Item)=>void; escolher:(letra:string)=>void; riscar:(letra:string)=>void;
  corrigir:boolean; leitura:boolean; etiquetas:boolean; seguidas:number;
};

export function Cartao({botaoNotas,ordem,q,item,trocar,escolher,riscar,corrigir,leitura,etiquetas,seguidas,dados,anotar,favoritar}:Props) {
  const [notas,abrirNotas] = useState(false);
  const favorita = dados.favoritas.includes(q.id);
  const livro = q.prova.tipo==="discursiva";
  const externa = q.prova.tipo==="externa";
  const provisoria = q.prova.ano===2021 && q.prova.tipo==="objetiva";
  const certa = pontuar(q,item.valor);
  const nota = dados.notas[q.id] ?? "";
  const alternativas = q.alternativas ?? q.letras?.split("").map(()=>"") ?? [];
  const originais=q.letras ?? "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const rotulo=(letra:string)=>ordem?letraExibida(ordem,letra)+" aqui · "+letra+" na prova":letra;
  const fonte = q.prova.fonte;
  // O comentário só é pedido depois da correção (no simulado, só depois da entrega).
  const comentado = usarComentario(q,corrigir);
  const comentario = !!comentado.comentario;
  const abriuCorrigida = useRef(corrigir).current;
  const letras=originais.slice(0,alternativas.length);
  const turma=usarTurma(q,letras,corrigir);
  const [copiado,avisarCopia]=useState("");
  async function copiarLink(){
    try{await navigator.clipboard.writeText(location.origin+location.pathname+"#/questao/"+q.id);avisarCopia("Link da questão copiado.")}
    catch{avisarCopia("Não deu para copiar o link neste navegador.")}
  }
  return <article className="ped-cartao">
    <div className="ped-linha ped-metadados">
      <strong>{q.prova.nome} · {livro ? "Caso" : "Questão"} {q.numero}</strong>
      <div className="ped-linha">
        <button title="Favorita (F)" aria-label="Favorita" aria-pressed={favorita} onClick={()=>favoritar(q.id)}><Bookmark fill={favorita?"currentColor":"none"}/></button>
        <button title="Rever nesta sessão (R)" aria-label="Marcar para rever" aria-pressed={!!item.revisar} onClick={()=>trocar({revisar:!item.revisar})}><Flag/></button>
        <button ref={botaoNotas} aria-keyshortcuts="A" title="Minhas notas (A)" aria-label="Minhas notas" aria-expanded={notas} data-nota={!!nota} onClick={()=>abrirNotas(!notas)}><NotebookPen/></button>
        <button title="Copiar o link da questão" aria-label="Copiar o link da questão" onClick={()=>void copiarLink()}><Link2/></button>
      </div>
    </div>
    {copiado && <small role="status">{copiado}</small>}
    {etiquetas && <p className="ped-tags">{[...new Set([q.area,q.tema,q.subtema].filter(Boolean))].join(" · ")}</p>}
    {notas && <label className="ped-notas">Minhas notas
      <textarea autoFocus data-nota-questao="" onKeyDown={e=>{
        if(e.key!=="Escape"||e.nativeEvent.isComposing)return;
        e.preventDefault();
        abrirNotas(false);
        botaoNotas.current?.focus();
      }} value={nota} rows={4} onChange={e=>anotar(q.id,e.target.value)} placeholder="O que quero lembrar na revisão?" />
      <small>Armazenadas neste navegador. Não inclua dados pessoais.</small>
    </label>}
    {fonte && <a className="ped-fonte" target="_blank" rel="noreferrer" href={fonte+(q.pagina?"#page="+q.pagina:"")}>
      {q.pagina ? "Abrir PDF na página "+q.pagina : "Consultar caderno original"} <ExternalLink/>
    </a>}
    {externa && !q.enunciado && <p>Leia a questão {q.numero} no PDF da instituição e selecione a alternativa abaixo.</p>}
    {q.enunciado && <Enunciado texto={q.enunciado} grifos={item.grifos ?? []} salvar={grifos=>trocar({grifos})}/>}
    {q.imagem && <Figura tamanho={q.tamanhoImagem} url={import.meta.env.BASE_URL+"provas/"+q.imagem} indice={q.numero}/>}
    <FigurasDaQuestao q={q}/>
    {!livro && !q.gabarito && <p className="ped-aviso">Sem gabarito confirmado. Esta questão não entra na nota.</p>}
    {ordem&&<small>Alternativas em ordem de revisão. As letras originais aparecem na correção.</small>}
    {livro ? <label className="ped-notas">Sua resposta
      <textarea rows={7} placeholder="Escreva a resposta sem dados pessoais" readOnly={corrigir} value={item.valor ?? ""} onChange={e=>trocar({valor:e.target.value})}/>
      <small>Resposta livre, sem correção automática.</small></label> :
    !(leitura && corrigir && comentario) && <div className={externa ? "ped-opcoes ped-externa" : "ped-opcoes"} role="group" aria-label="Alternativas">
      {alternativas.map((_,i)=>{
        const exibida=originais[i];
        const letra=letraGuardada(ordem,exibida);
        const texto=alternativas[originais.indexOf(letra)];
        const marcada=item.valor===letra;
        const riscada=!!item.riscos?.includes(letra) && !corrigir;
        const estado=corrigir && q.gabarito ? q.gabarito===letra?"certa":marcada?"errada":"" : "";
        const pct=turma?.porLetra?.[letra];
        return <div className="ped-opcao" key={letra} data-estado={estado} data-riscada={riscada} data-marcada={marcada}
          data-recua={corrigir&&!!q.gabarito&&!estado} data-turma={pct!==undefined} data-pegadinha={turma?.pegadinha===letra}
          style={pct!==undefined?{"--turma":pct+"%"} as CSSProperties:undefined}>
          <button type="button" aria-pressed={marcada} disabled={corrigir} onClick={()=>escolher(letra)}>
            <b>{exibida}</b><span>{texto}</span>{estado==="certa"?<Check aria-hidden="true"/>:estado==="errada"?<X aria-hidden="true"/>:null}
            {estado&&<em className="ped-marca-opcao">{estado==="certa"?marcada?"Sua resposta, correta":"Gabarito":"Sua resposta"}</em>}
          </button>
          {pct!==undefined&&<span className="ped-turma"><b>{pct}%</b><small>da turma</small></span>}
          {!corrigir && <button className="ped-riscar" aria-label={"Riscar alternativa "+exibida} title={"Riscar "+exibida} aria-pressed={riscada} onClick={()=>riscar(letra)}><Scissors/></button>}
        </div>;
      })}
    </div>}
    {!corrigir && <div className="ped-linha ped-confianca" role="group" aria-label="Confiança na resposta">
      {(Object.keys(confiancas) as Confianca[]).map(k=><button key={k} aria-pressed={item.confianca===k}
        onClick={()=>trocar({confianca:item.confianca===k?undefined:k})}>{confiancas[k]}</button>)}
      <small>Sem marcar, vale como certeza. Acerto com dúvida ou chute volta antes para revisão.</small>
    </div>}
    {corrigir && <Resultado {...{q,item,dados,turma,certa,rotulo,ordem,seguidas}} agora={!abriuCorrigida} comentada={comentario} pronto={!["parado","carregando"].includes(comentado.estado)}/>}
    {corrigir && !!q.baseadaEm?.length && <p>Baseada em: {q.baseadaEm.map((chave,i)=>{
      const [id,numero]=chave.split(":");
      const nome=id.replace(/^tep-(\d{4})$/,"TEP $1").replace(/^discursiva-(\d{4})$/,"TEP $1 discursiva");
      return <span key={i}>{i>0 && ", "}<a href={"#/questao/"+chave}>{nome}, questão {numero}</a></span>;
    })}</p>}
    {corrigir && <Comentario q={q} comentario={comentado.comentario} estado={comentado.estado} tentar={comentado.tentar}
      escolhida={item.valor} alternativas={alternativas} originais={originais} rotulo={rotulo} ordem={ordem}/>}
    {corrigir && <RelatarErro id={q.id}/>}
    {provisoria && <small>O PedCurso identifica a prova como 2021. O documento rotulado 2022 repete a prova. A chave é provisória.</small>}
    {q.prova.tipo!=="simulado" && <small>Material histórico para estudo. As orientações podem ter mudado.</small>}
    {corrigir && <AtalhosAdmin q={q}/>}
  </article>;
}
