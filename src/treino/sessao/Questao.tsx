import { letraExibida, letraGuardada } from "./ordemAlternativas";
import {TextoEditorial} from "./TextoEditorial";
import {semEco} from "./ecoAlternativa";
import { useState } from "react";
import { Bookmark, Check, ExternalLink, Flag, Highlighter, NotebookPen, Scissors, X } from "lucide-react";
import { Enunciado, Figura } from "./Leitura";
import { confiancas, pontuar, type Confianca, type Item } from "./motor";
import type { Questao, SessaoProps } from "../tipos";

type Props = Pick<SessaoProps,"dados"|"anotar"|"favoritar"> & {
  ordem:string|null; q:Questao; item:Item; trocar:(parcial:Item)=>void; escolher:(letra:string)=>void; riscar:(letra:string)=>void;
  corrigir:boolean; leitura:boolean; etiquetas:boolean;
};

export function Cartao({ordem,q,item,trocar,escolher,riscar,corrigir,leitura,etiquetas,dados,anotar,favoritar}:Props) {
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
  const comentario = Boolean(q.comentario || q.conceito || q.correta || q.alerta || Object.keys(q.porAlternativa ?? q.incorretas ?? {}).length);
  const analises = {...q.incorretas,...q.porAlternativa};
  if (q.gabarito && q.correta) analises[q.gabarito]=q.correta;
  const letras=Object.keys(analises).sort((a,b)=>Number(b===q.gabarito)-Number(a===q.gabarito));
  return <article className="ped-cartao">
    <div className="ped-linha ped-metadados">
      <strong>{q.prova.nome} · {livro ? "Caso" : "Questão"} {q.numero}</strong>
      <div className="ped-linha">
        <button title="Favorita (F)" aria-label="Favorita" aria-pressed={favorita} onClick={()=>favoritar(q.id)}><Bookmark fill={favorita?"currentColor":"none"}/></button>
        <button title="Rever nesta sessão (R)" aria-label="Marcar para rever" aria-pressed={!!item.revisar} onClick={()=>trocar({revisar:!item.revisar})}><Flag/></button>
        <button title="Minhas notas" aria-label="Minhas notas" aria-expanded={notas} data-nota={!!nota} onClick={()=>abrirNotas(!notas)}><NotebookPen/></button>
      </div>
    </div>
    {etiquetas && <p className="ped-tags">{[...new Set([q.area,q.tema,q.subtema].filter(Boolean))].join(" · ")}</p>}
    {notas && <label className="ped-notas">Minhas notas
      <textarea autoFocus value={nota} rows={4} onChange={e=>anotar(q.id,e.target.value)} placeholder="O que quero lembrar na revisão?" />
      <small>Armazenadas neste navegador. Não inclua dados pessoais.</small>
    </label>}
    {fonte && <a className="ped-fonte" target="_blank" rel="noreferrer" href={fonte+(q.pagina?"#page="+q.pagina:"")}>
      {q.pagina ? "Abrir PDF na página "+q.pagina : "Consultar caderno original"} <ExternalLink/>
    </a>}
    {externa && !q.enunciado && <p>Leia a questão {q.numero} no PDF da instituição e selecione a alternativa abaixo.</p>}
    {q.enunciado && <Enunciado texto={q.enunciado} grifos={item.grifos ?? []} salvar={grifos=>trocar({grifos})}/>}
    {q.imagem && <Figura url={import.meta.env.BASE_URL+"provas/"+q.imagem} indice={q.numero}/>}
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
        return <div className="ped-opcao" key={letra} data-estado={estado} data-riscada={riscada} data-marcada={marcada}>
          <button type="button" aria-pressed={marcada} disabled={corrigir} onClick={()=>escolher(letra)}>
            <b>{exibida}</b><span>{texto}</span>{estado==="certa"?<Check aria-label="Correta"/>:estado==="errada"?<X aria-label="Incorreta"/>:null}
          </button>
          {!corrigir && <button className="ped-riscar" aria-label={"Riscar alternativa "+exibida} title={"Riscar "+exibida} aria-pressed={riscada} onClick={()=>riscar(letra)}><Scissors/></button>}
        </div>;
      })}
    </div>}
    {!corrigir && <div className="ped-linha ped-confianca" role="group" aria-label="Confiança na resposta">
      {(Object.keys(confiancas) as Confianca[]).map(k=><button key={k} aria-pressed={item.confianca===k}
        onClick={()=>trocar({confianca:item.confianca===k?undefined:k})}>{confiancas[k]}</button>)}
    </div>}
    {corrigir && <div className="ped-correcao" role="status" data-certa={certa}>
      <strong>{!item.valor?.trim() ? "Em branco" : livro ? "Resposta registrada" : certa===null ? "Sem nota" : certa ? "Você acertou" : "Você marcou "+rotulo(item.valor)}</strong>
      {!livro && q.gabarito && <p>{provisoria ? "Chave provisória do PedCurso" : "Gabarito da banca"} · {q.gabarito}{ordem&&" na prova · "+letraExibida(ordem,q.gabarito)+" aqui"}</p>}
      {!livro && !q.gabarito && q.destaque && <p>O arquivo recebido destaca {q.destaque}. A banca não confirmou essa chave neste material.</p>}
      {item.confianca && <small>{confiancas[item.confianca]}</small>}
    </div>}
    {corrigir && comentario && <section className="ped-comentario">
      <h2><Highlighter/> Comentário</h2>
      {ordem&&<p>As letras citadas no comentário seguem o caderno original.</p>}
      {q.alerta && <p className="ped-aviso">{q.alerta}</p>}
      {(q.conceito || q.comentario) && <><h3>Conceito-chave</h3><TextoEditorial texto={q.conceito || q.comentario || ""} realce/></>}
      {livro && q.correta && <TextoEditorial texto={q.correta} realce/>}
      {letras.map(k=>{
        const texto=alternativas[originais.indexOf(k)];
        return <section key={k} className="ped-explica" data-correta={q.gabarito===k}>
          <h3>{rotulo(k)} · {q.gabarito===k?"Resposta correta":"Análise da alternativa"}{k===item.valor?" · Sua escolha":""}</h3>
          {texto && <p>{texto}</p>}
          <TextoEditorial texto={semEco(analises[k],texto)} realce/>
        </section>
      })}
      {!!q.referencias?.length && <details><summary>Referências</summary><ol>
        {q.referencias.map((r,i)=><li key={i}>{typeof r==="string"?r:[r.livro,r.edicao,r.capitulo,r.pagina].filter(Boolean).join(" · ")}</li>)}
      </ol></details>}
    </section>}
    {provisoria && <small>O PedCurso identifica a prova como 2021. O documento rotulado 2022 repete a prova. A chave é provisória.</small>}
    <small>Material histórico para estudo. As orientações podem ter mudado.</small>
  </article>;
}
