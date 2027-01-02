import {useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent,type ReactNode} from "react";
import {ArrowRight,Search,UserRound,X} from "lucide-react";
import {tabularDialogo} from "../../componentes/usarFocoModal";
import {compondoBusca} from "../../componentes/composicaoBusca";
import {selecionarPessoas,type Pessoa} from "../pessoas";
import {areas,buscarPartes,enderecoDe,linkDaPessoa} from "../rotas";
import {usarMesa} from "../dados/usarFonte";
import {SeloAcesso,usarAcessos} from "./acesso";

// Feche antes da remoção do elemento para o navegador devolver o foco à origem.
function usarDialogo(){
  const caixa=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=caixa.current!;
    const ativo=document.activeElement;
    const origem=ativo instanceof HTMLInputElement||ativo instanceof HTMLTextAreaElement?ativo:null;
    // O campo de uma linha pode voltar ao início assim que perde o foco.
    const topo=origem?.scrollTop??0,esquerda=origem?.scrollLeft??0;
    if(!el.open)el.showModal();
    return ()=>{
      // O Chrome zera a seleção ao devolver o foco. Leia só as posições
      // imediatamente antes de fechar, inclusive se mudaram com a janela aberta.
      if(!origem){
        el.close();
        return;
      }
      const {selectionStart,selectionEnd,selectionDirection}=origem;
      el.close();
      if(document.activeElement!==origem||selectionStart===null||selectionEnd===null||origem.selectionStart===null)return;
      origem.setSelectionRange(selectionStart,selectionEnd,selectionDirection??undefined);
      origem.scrollTop=topo;
      origem.scrollLeft=esquerda;
    };
  },[]);
  return caixa;
}

/** A ficha que abre pela direita, por cima da lista. Esc, o fundo e o botão fecham. */
export function Gaveta({titulo,fechar,children}:{titulo:string;fechar:()=>void;children:ReactNode}){
  const caixa=usarDialogo();
  const sair=useRef(fechar);
  sair.current=fechar;
  return <dialog ref={caixa} className="pn-gaveta" aria-label={titulo} onKeyDown={tabularDialogo}
    onCancel={e=>{e.preventDefault();sair.current()}} onClick={e=>{if(e.target===e.currentTarget)sair.current()}}>
    <div><header><b>{titulo}</b><button type="button" className="pn-icone" onClick={()=>sair.current()} aria-label="Fechar"><X size={20}/></button></header>{children}</div>
  </dialog>;
}

type Achado={chave:string;nome:string;nota:string;href:string;pessoa?:boolean};
export function Paleta({fechar}:{fechar:()=>void}){
  const caixa=usarDialogo(),lista=useRef<HTMLUListElement>(null);
  const [busca,buscar]=useState(""),[ativo,escolher]=useState(0),[pessoas,definir]=useState<Pessoa[]>([]);
  const mesa=usarMesa(),{acesso}=usarAcessos();
  useEffect(()=>{
    let vivo=true;
    void mesa.ler("pessoas").then(r=>{if(vivo&&r.estado==="pronto")definir(r.dados)});
    return ()=>{vivo=false};
  },[]);
  const achados=useMemo<Achado[]>(()=>[
    ...buscarPartes(busca).map(p=>({chave:p.id,nome:p.nome,nota:areas.find(a=>a.id===p.area)!.nome,href:enderecoDe(p.id)})),
    ...(busca.trim().length>1?selecionarPessoas(pessoas,busca,"Todos","Última atividade").slice(0,6):[])
      .map(p=>({chave:p.id,nome:p.nome||"Nome não informado",nota:p.email||"Sem e-mail",href:linkDaPessoa(p.id),pessoa:true}))
  ],[busca,pessoas]);
  const atual=Math.min(ativo,achados.length-1);
  function tecla(e:KeyboardEvent<HTMLInputElement>){
    if(compondoBusca(e))return;
    const passo=e.key==="ArrowDown"?1:e.key==="ArrowUp"?-1:0;
    if(passo&&achados.length){
      e.preventDefault();
      const n=(atual+passo+achados.length)%achados.length;
      escolher(n);lista.current?.querySelectorAll("a")[n]?.scrollIntoView({block:"nearest"});
    }
    // Clicar no link de verdade: o editor de questão pergunta antes de perder o que não foi salvo.
    if(e.key==="Enter"){e.preventDefault();lista.current?.querySelectorAll("a")[atual]?.click()}
  }
  return <dialog ref={caixa} className="pn-paleta" aria-label="Buscar no painel" onKeyDown={tabularDialogo}
    onCancel={e=>{e.preventDefault();fechar()}} onClick={e=>{if(e.target===e.currentTarget)fechar()}}>
    <div>
      <label><Search size={18} aria-hidden="true"/><span className="pn-leitor">Buscar no painel</span>
        <input type="search" role="combobox" aria-expanded="true" aria-controls="pn-achados" aria-activedescendant={achados.length?"pn-achado-"+atual:undefined} autoComplete="off" autoFocus
          value={busca} onChange={e=>{buscar(e.target.value);escolher(0)}} onKeyDown={tecla} placeholder="Tela, nome ou e-mail"/></label>
      <button type="button" className="pn-icone" onClick={fechar} aria-label="Fechar"><X size={20}/></button>
      <ul id="pn-achados" ref={lista} role="listbox" aria-label="Resultados">{achados.map((a,i)=><li key={a.chave} role="presentation">
        <a id={"pn-achado-"+i} role="option" aria-selected={i===atual} tabIndex={-1} href={a.href} onClick={e=>{if(!e.defaultPrevented)fechar()}} onPointerMove={()=>escolher(i)}>
          {a.pessoa?<UserRound size={17} aria-hidden="true"/>:<ArrowRight size={17} aria-hidden="true"/>}<span>{a.nome} {a.pessoa&&<SeloAcesso a={acesso.get(a.chave)}/>}</span><small>{a.nota}</small></a></li>)}</ul>
      {!achados.length&&<p role="status">Nada encontrado com essa busca.</p>}
    </div>
  </dialog>;
}
