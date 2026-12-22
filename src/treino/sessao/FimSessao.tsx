import {tabularDialogo} from "../../componentes/usarFocoModal";
import {useLayoutEffect,useRef} from "react";
import {ArrowRight,BookOpen,Check,Flag,X} from "lucide-react";
import {Personagem} from "../../componentes/Personagem";
import {duracaoCurta} from "./calculosDaSessao";
import "./fim-sessao.css";

export type SituacaoFim="certa"|"errada"|"sem-nota"|"pulada";
type Props={total:number;acertos:number;simulado:boolean;nome:string;melhorTema:string|null;oportunidade:string|null;
  folha:SituacaoFim[];segundos:number;concluir:()=>void;ler:()=>void};

/**
 * Abre ao responder a última questão (do Orto, src/componentes/ModalFimSessao.tsx). Porcentagem e cores só a partir de
 * 50% de acerto; abaixo disso, a folha mostra que tudo foi respondido e o texto aponta o próximo passo.
 */
export function FimSessao({total,acertos,simulado,nome,melhorTema,oportunidade,folha,segundos,concluir,ler}:Props){
  const caixa=useRef<HTMLDialogElement>(null);
  const principal=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const el=caixa.current!;
    el.showModal();
    principal.current?.focus();
    return ()=>el.close();
  },[]);
  const contadas=folha.filter(s=>s==="certa"||s==="errada").length;
  const taxa=contadas?Math.round(100*acertos/contadas):null;
  const mostra=!simulado&&taxa!==null&&taxa>=50;
  const comNome=(f:string)=>nome?nome+", "+f[0].toLocaleLowerCase("pt-BR")+f.slice(1):f;
  const titulo=comNome(simulado?"Prova respondida.":mostra&&taxa>=80?"Que sessão!":"Você chegou ao fim.");
  const numeros:[string,string][]=[
    ...(mostra?[["de acerto",taxa+"%"] as [string,string]]:[]),
    [total===1?"questão":"questões",String(total)],
    ...(mostra?[[acertos===1?"acerto":"acertos",String(acertos)] as [string,string]]:[]),
    ...(segundos>0?[["de estudo",duracaoCurta(segundos)] as [string,string]]:[])
  ];
  return <dialog onKeyDown={tabularDialogo} className="ped-fim" ref={caixa} aria-labelledby="ped-fim-titulo" onCancel={e=>{e.preventDefault();ler()}}>
    <button type="button" className="ped-fim__fechar" aria-label={simulado?"Fechar e revisar antes de entregar":"Fechar e ler o comentário da última questão"} onClick={ler}><X aria-hidden="true"/></button>
    <div className="ped-fim__mesa" aria-hidden="true">
      <Personagem quem={mostra?"pepe":"gigi"} movimento={mostra?"festa":"aceno"} tamanho={116}/>
      <ol className="ped-fim__folha" data-neutra={!mostra} data-compacta={folha.length>60}>{folha.map((s,i)=><li key={i} data-situacao={s}/>)}</ol>
    </div>
    <p className="ped-fim__rotulo">{simulado?<Flag aria-hidden="true"/>:<Check aria-hidden="true"/>}{simulado?"Simulado completo":"Sessão concluída"}</p>
    <h2 id="ped-fim-titulo">{titulo}</h2>
    <dl>{numeros.map(([nome,valor])=><div key={nome}><dt>{nome}</dt><dd>{valor}</dd></div>)}</dl>
    {simulado?<p>Você respondeu todas. Entregue para ver a <b>nota</b> e o <b>gabarito</b>.</p>:<>
      {melhorTema&&<p><b>{melhorTema}</b> foi o seu ponto forte nesta sessão.</p>}
      <p>{oportunidade?<><b>{oportunidade}</b> é a próxima conquista: o resultado mostra o que revisar.</>:"O resultado mostra cada questão, o tempo e o que vale revisar."}</p></>}
    <div className="ped-fim__acoes">
      <button ref={principal} type="button" className="ped-principal" onClick={concluir}>{simulado?"Entregar o simulado":"Ver meu resultado"}<ArrowRight aria-hidden="true"/></button>
      <button type="button" onClick={ler}><BookOpen aria-hidden="true"/>{simulado?"Revisar antes de entregar":"Ler o comentário da última"}</button>
    </div>
    <small>Enter para continuar · Esc para voltar à questão</small>
  </dialog>;
}
