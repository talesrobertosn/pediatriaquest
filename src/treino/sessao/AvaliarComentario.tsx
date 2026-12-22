import {useEffect,useState,type CSSProperties} from "react";
import {Check,CircleHelp,TriangleAlert,X} from "lucide-react";
import {contaDoEstudo} from "../historico";
import {contaPed} from "../imagens";
import {usarSituacao} from "../situacaoConta";
import {lerAvaliacoes,reenviarPendentes,salvarAvaliacao,type Avaliacao} from "../avaliacoes";
import {MOTIVOS_NOTA,NOTA_PEDE_MOTIVO,ajudouComNota,corDaNota,tintaDaNota,type MotivoNota} from "../notasComentario";
import {pedirRelato} from "./RelatarErro";

const NOTAS=[1,2,3,4,5,6,7,8,9,10];
const cor=(n:number)=>({"--av-cor":corDaNota(n),"--av-tinta":tintaDaNota(n)}) as CSSProperties;

/**
 * Nota de 1 a 10 para o comentário (do Orto, src/componentes/AvaliarComentario.tsx): uma linha no fim do comentário,
 * com dez quadradinhos que acendem como uma régua. O clique já envia. Nota de 1 a 5 abre, sem obrigar nada, o motivo
 * (grava ao tocar), uma frase e o relato de erro. Depois a linha encolhe para "Você deu 8 · obrigado · mudar".
 */
export function AvaliarComentario({id,versao=null}:{id:string;versao?:string|null}){
  const ativa=usarSituacao()==="ativa";
  const [atual,definir]=useState<Avaliacao|undefined>(()=>lerAvaliacoes()[id]);
  const [mudando,mudar]=useState(false);
  const [acesa,acender]=useState(0);
  const [pedindo,pedir]=useState(false);
  const [motivo,escolher]=useState<MotivoNota|null>(null);
  const [frase,escrever]=useState("");
  const [explicando,explicar]=useState(false);
  const usuario=contaDoEstudo();
  useEffect(()=>{definir(lerAvaliacoes()[id]);if(ativa) void reenviarPendentes()},[ativa,usuario,id]);
  // Sem servidor de contas (desenvolvimento local) o treino é livre e a nota fica no aparelho.
  if(!ativa&&contaPed()) return null;

  function salvar(a:Omit<Avaliacao,"enviada">){
    definir({...a,enviada:false});
    void salvarAvaliacao(id,a);
  }
  function darNota(nota:number){
    mudar(false);acender(0);escolher(null);escrever("");
    salvar({nota,util:ajudouComNota(nota),versao});
    pedir(nota<=NOTA_PEDE_MOTIVO);
  }
  if(atual&&pedindo) return <div className="ped-av ped-av--motivo">
    <p className="ped-av__pergunta"><span className="ped-av__dada" style={cor(atual.nota)}>{atual.nota}</span><span role="status">Nota registrada. Obrigado!</span>
      <button type="button" className="ped-av__fechar" aria-label="Fechar" onClick={()=>pedir(false)}><X aria-hidden="true"/></button></p>
    <p className="ped-av__sub">Se quiser, conte o que faltou. É opcional e ajuda a reescrever.</p>
    <div className="ped-linha" role="group" aria-label="O que faltou">{MOTIVOS_NOTA.map(([valor,rotulo])=>
      <button key={valor} type="button" aria-pressed={motivo===valor} onClick={()=>{
        const novo=motivo===valor?null:valor;
        escolher(novo);
        // Só o motivo: a frase em rascunho vai apenas por "Enviar a frase".
        salvar({...atual,motivo:novo??undefined});
      }}>{rotulo}</button>)}</div>
    <textarea rows={2} maxLength={1000} aria-label="Conte em uma frase" placeholder="Se quiser, conte em uma frase" value={frase} onChange={e=>escrever(e.target.value)}/>
    <div className="ped-linha ped-av__acoes">
      {ativa&&<button type="button" className="ped-av__erro" onClick={()=>{pedir(false);pedirRelato(id,"comentario")}}><TriangleAlert aria-hidden="true"/>Encontrou um erro? Relate</button>}
      {frase.trim()&&<button type="button" className="ped-principal" onClick={()=>{salvar({...atual,motivo:motivo??"outro",observacao:frase});pedir(false)}}>Enviar a frase</button>}
    </div>
  </div>;
  if(atual&&!mudando) return <div className="ped-av ped-av--feito" role="status">
    {atual.nota?<span className="ped-av__dada" style={cor(atual.nota)}>{atual.nota}</span>:<Check aria-hidden="true"/>}
    <span>Você deu {atual.nota} para este comentário. Obrigado!</span>
    <button type="button" className="ped-av__mudar" onClick={()=>mudar(true)}>Mudar</button>
  </div>;
  const titulo="ped-av-"+id;
  return <div className="ped-av ped-av--regua">
    <div className="ped-av__linha">
      <p className="ped-av__pergunta"><span id={titulo}>Nota para este comentário</span>
        <button type="button" className="ped-av__info" aria-expanded={explicando} aria-label="Por que dar nota" onClick={()=>explicar(!explicando)}><CircleHelp aria-hidden="true"/></button></p>
      <div className="ped-av__regua" role="radiogroup" aria-labelledby={titulo} onMouseLeave={()=>acender(0)}>
        {NOTAS.map(n=><button key={n} type="button" role="radio" aria-checked={atual?.nota===n} aria-label={"Nota "+n+" de 10"}
          className="ped-av__nota" data-acesa={n<=acesa} style={cor(n)}
          onMouseEnter={()=>acender(n)} onFocus={()=>acender(n)} onBlur={()=>acender(0)} onClick={()=>darNota(n)}>{n}</button>)}
      </div>
    </div>
    <p className="ped-av__sub">{explicando
      ?"Cada nota mostra quais comentários melhorar primeiro. Queremos que todo comentário seja uma aula completa, e a sua nota diz onde ainda não é. As notas são anônimas para os outros estudantes."
      :"Sua nota mostra quais comentários melhorar primeiro."}</p>
  </div>;
}
