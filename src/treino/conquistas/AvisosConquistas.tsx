import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {X} from "lucide-react";
import {ler,gravar} from "../historico";
import type {Dados,Questao} from "../tipos";
import {FAMILIAS,NIVEIS,chaveConquistas,emQuestao,lerGuardado,ordenarPendentes,usarAlbum,type Item} from "./album";
import {Medalha} from "./Medalha";
import "./avisos.css";

const DURACAO=7000;
const OCUPADO='dialog[open], [role="dialog"][aria-modal="true"]';

/** Pode aparecer agora? Nunca com uma questão aberta, uma janela por cima ou alguém escrevendo. */
function livre(){
  if(document.visibilityState!=="visible"||emQuestao(location.hash))return false;
  if(document.activeElement?.matches('input, textarea, select, [contenteditable="true"]'))return false;
  return !document.querySelector(OCUPADO);
}

/**
 * Aviso discreto de conquista, no canto da tela. Cada emblema novo avisa uma vez só;
 * vários ao mesmo tempo viram um cartão (o mais raro, "e mais N").
 */
export function AvisosConquistas({dados,questoes}:{dados:Dados;questoes:Questao[]}){
  const {emblemas,avisos}=usarAlbum(dados,questoes);
  const [aviso,mostrar]=useState<{emblema:Item;outras:number}|null>(null);
  const [saindo,sair]=useState(false);
  const atuais=useRef(emblemas);atuais.current=emblemas;
  const fim=useRef<number>(),ocupado=useRef(false);
  function fechar(){
    clearTimeout(fim.current);ocupado.current=false;
    sair(true);
    fim.current=window.setTimeout(()=>{mostrar(null);sair(false)},matchMedia("(prefers-reduced-motion: reduce)").matches?0:250);
  }
  useEffect(()=>{
    if(!avisos){mostrar(null);return}
    const apagar=()=>{clearTimeout(fim.current);ocupado.current=false;mostrar(null);sair(false)};
    const passo=()=>{
      if(ocupado.current){if(!livre())apagar();return}
      if(!livre())return;
      const guardado=lerGuardado(ler(chaveConquistas,null));
      if(!guardado?.pendentes.length)return;
      const fila=ordenarPendentes(guardado.pendentes).map(id=>atuais.current.find(e=>e.id===id)).filter((e):e is Item=>!!e&&e.ganhou);
      // Grava antes de mostrar: outra aba não repete a mesma comemoração.
      gravar(chaveConquistas,{...guardado,pendentes:[]});
      if(!fila.length)return;
      ocupado.current=true;sair(false);mostrar({emblema:fila[0],outras:fila.length-1});
      fim.current=window.setTimeout(fechar,DURACAO);
    };
    const timer=window.setInterval(passo,900);
    window.addEventListener("hashchange",apagar);
    return ()=>{clearInterval(timer);clearTimeout(fim.current);window.removeEventListener("hashchange",apagar)};
  },[avisos]);
  if(!aviso)return createPortal(<div className="nc-vivo" role="status" aria-live="polite"/>,document.body);
  const e=aviso.emblema;
  const familia=FAMILIAS.find(f=>f.id===e.familia)?.titulo??"";
  const outras=aviso.outras?` E mais ${aviso.outras} ${aviso.outras===1?"conquista":"conquistas"}.`:"";
  return createPortal(<div className="nc-vivo" role="status" aria-live="polite" aria-atomic="true">
    <aside className={`nc nc--${e.nivel}${saindo?" nc--saindo":""}`} aria-label={`Conquista desbloqueada: ${e.nome}. ${e.descricao}${outras}`}>
      <button type="button" className="nc__fechar" aria-label="Dispensar aviso de conquista" onClick={fechar}><X size={18}/></button>
      <p className="nc__etiqueta">Conquista desbloqueada</p>
      <div className="nc__miolo">
        <div className="nc__arte" aria-hidden="true"><span className="nc__halo"/><Medalha id={e.id} tamanho={88}/></div>
        <div className="nc__mensagem"><strong className="nc__titulo">{e.nome}</strong><p className="nc__texto">{e.descricao}{outras}</p></div>
      </div>
      <div className="nc__rodape"><span className="nc__metal"><b>{NIVEIS[e.nivel]}</b> · {familia}</span>
        <a className="nc__link" href={"#/conquistas/"+e.id} onClick={fechar}>Ver no armário <span aria-hidden="true">→</span></a></div>
      <span className="nc__tempo" aria-hidden="true"/>
    </aside>
  </div>,document.body);
}
