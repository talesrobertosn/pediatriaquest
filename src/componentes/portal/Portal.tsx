import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, History, Search, X } from "lucide-react";
import { ferramentas } from "../../../nucleo/registro";
import { secoes } from "../../secoes";
import { Objeto } from "../Objeto";
import { Personagem } from "../Personagem";
import { useTurma } from "../Turma";
import "./portal.css";

const inicio = {id:"", nome:"Início", resumo:"Voltar ao quintal", grupo:"Projeto", pronto:true};
const paginas = [...secoes, inicio];
const calculos = ferramentas.map(f => ({
  id:"calculadoras/"+f.id, nome:f.nome, resumo:f.descricao, grupo:"Calculadoras · "+f.grupo, pronto:true
}));
const destinos = [...paginas, ...calculos];
const principais = ["treinar","resumos","calculadoras","cronograma","desempenho","minha-pagina"];
const ilustracoes:Record<string,string> = {
  "":"sobre", "minha-pagina":"livro", pressao:"plantao",
  "imc":"crescimento","estatura-para-idade":"crescimento","peso-para-idade":"crescimento"
};
const normalizar = (t:string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const chave = "ped:portal:recentes";
const rota = () => location.hash.replace(/^#\/?/,"");
function recentes():string[] {
  try {
    const ids:unknown = JSON.parse(sessionStorage.getItem(chave) ?? "[]");
    return Array.isArray(ids) ? ids.filter(id=>destinos.some(d=>d.id===id && d.pronto)) : [];
  } catch {return []}
}
export function registrarVisita() {
  const id = rota();
  if (!id || !destinos.some(d=>d.id===id && d.pronto)) return;
  try {sessionStorage.setItem(chave, JSON.stringify([id,...recentes().filter(r=>r!==id)].slice(0,4)))}
  catch { /* O menu também funciona sem armazenamento. */ }
}

export function Portal({fechar}:{fechar?:()=>void}) {
  const [busca,digitar] = useState("");
  const [anterior] = useState(()=>recentes().find(r=>r!==rota()));
  const ultima = destinos.find(d=>d.id===anterior);
  const {guia} = useTurma();
  const campo = useRef<HTMLInputElement>(null);
  const Titulo = fechar ? "h2" : "h1";
  const Subtitulo = fechar ? "h3" : "h2";
  const termo = normalizar(busca);
  const [livros,definir]=useState<(typeof inicio)[]>([]);
  useEffect(()=>{
    const controle=new AbortController();
    fetch(import.meta.env.BASE_URL+"biblioteca-tep.json",{signal:controle.signal})
      .then(r=>r.json()).then((lista:{id:string;area:string;titulo:string}[])=>definir(
        lista.map(l=>({id:"resumos/"+encodeURIComponent(l.id),nome:l.titulo,grupo:"Biblioteca",resumo:"Resumo · "+l.area,pronto:true}))
      )).catch(()=>{ /* a busca de páginas continua disponível sem a biblioteca */ });
    return ()=>controle.abort();
  },[]);
  const resultados = termo ? [...destinos,...livros].filter(d=>{
    const texto = normalizar([d.nome,d.grupo,d.resumo,d.id].join(" "));
    return termo.split(/\s+/).every(t=>texto.includes(t));
  }) : [];

  function link(d:typeof inicio) {
    const id = d.id.split("/").at(-1)!;
    return <a key={d.id} href={"#/"+d.id} aria-current={rota()===d.id?"page":undefined} onClick={fechar}>
      {id==="conquistas" ? <span className="pp-medalha" aria-hidden/> : <Objeto id={d.grupo==="Biblioteca"?"livro":ilustracoes[id]??id}/>}
      <span><strong>{d.nome}</strong><small>{!d.pronto?"Em construção":d.resumo}</small></span>
    </a>;
  }
  return <div className="ped-portal">
    <div className="pp-topo">
      <div className="pp-titulo">
        <Personagem quem={guia} tamanho={64} movimento={termo?"pensando":"aceno"}/>
        <Titulo>Menu</Titulo>
        {fechar && <button aria-label="Fechar o menu" onClick={fechar}><X/></button>}
      </div>
      <div className="pp-busca">
        <Search size={20} aria-hidden/>
        <input type="text" role="searchbox" autoComplete="off" ref={campo} aria-label="Buscar páginas, resumos e calculadoras"
          placeholder="Buscar páginas, resumos e calculadoras" value={busca} onChange={e=>digitar(e.target.value)}
          onKeyDown={e=>{
            if(e.key==="Enter" && resultados.length===1 && !e.nativeEvent.isComposing) {
              fechar?.();
              location.hash="#/"+resultados[0].id;
            }
          }}/>
        {busca && <button aria-label="Limpar busca" onClick={()=>{digitar("");campo.current?.focus()}}><X size={18}/></button>}
      </div>
    </div>
    <div className="pp-conteudo" key={termo?"busca":"todos"}>
      {termo ? <>
        <p role="status">{resultados.length===0?"Nenhum resultado. Tente outro nome ou tema.":resultados.length===1?"1 resultado. Pressione Enter para abrir.":resultados.length+" resultados"}</p>
        <nav className="pp-lista" aria-label="Resultados">{resultados.map(link)}</nav>
      </> : <>
        {ultima && <a className="pp-recente" href={"#/"+ultima.id} onClick={fechar}>
          <History size={19} aria-hidden/><span>Voltar a <strong>{ultima.nome}</strong></span><ArrowRight size={19} aria-hidden/>
        </a>}
        <nav className="pp-destaques" aria-label="Atalhos">
          {principais.map(id=>paginas.find(p=>p.id===id)).map(p=>p && link(p))}
        </nav>
        <div className="pp-grupos">
          {["Estudar","Acompanhar","Plantão","Projeto"].map(grupo=>
            <nav key={grupo} aria-label={grupo}>
              <Subtitulo>{grupo}</Subtitulo>
              {paginas.filter(d=>d.grupo===grupo && !principais.includes(d.id)).map(link)}
            </nav>)}
        </div>
      </>}
    </div>
  </div>;
}

export function MenuModal({buscar, encerrar}:{buscar:boolean;encerrar:()=>void}) {
  const caixa = useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el = caixa.current!;
    el.showModal();
    if(buscar) el.querySelector("input")?.focus();
    const fechar = ()=>el.close();
    window.addEventListener("hashchange",fechar);
    return ()=>{
      window.removeEventListener("hashchange",fechar);
      el.close();
    };
  },[buscar]);
  return createPortal(
    <dialog className="pp-modal" ref={caixa} aria-label="Menu" onClose={e=>{if(!e.currentTarget.open) encerrar()}}
      onKeyDown={e=>{
        e.stopPropagation();
        if(e.key==="Tab"){
          const itens = e.currentTarget.querySelectorAll<HTMLElement>("button,input,a[href]");
          const primeiro = itens[0], ultimo = itens[itens.length-1];
          if(e.shiftKey && e.target===primeiro){e.preventDefault();ultimo.focus()}
          if(!e.shiftKey && e.target===ultimo){e.preventDefault();primeiro.focus()}
        }
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
          e.preventDefault();caixa.current?.querySelector("input")?.focus();
        }
      }}
      onClick={e=>{if(e.target===e.currentTarget) e.currentTarget.close()}}>
      <Portal fechar={()=>caixa.current?.close()}/>
    </dialog>,document.body
  );
}
