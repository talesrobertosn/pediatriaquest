import {Retrato} from "../componentes/Retrato";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,ChevronRight,Download,FileText,Home,Mail,Moon,RefreshCw,Search,Settings,Star,Sun,TrendingUp,Users,Wallet,type LucideIcon} from "lucide-react";
import {RecuperarPagina} from "../componentes/RecuperarPagina";
import {useTurma} from "../componentes/Turma";
import {numero,type Indicadores} from "./indicadores";
import {areas,enderecoDe,grupos,lerRota,partesDe,type IdArea,type IdParte} from "./rotas";
import {criarMesa,Fontes,usarFonte} from "./dados/usarFonte";
import {hora} from "./dados/tempo";
import {pendente} from "./triagem";
import {Paleta} from "./ui/sobreposicoes";
import {Tela} from "./Tela";
import gigi from "../arte/turma/retrato-gigi.webp";

const icones:Record<IdArea,LucideIcon>={agora:Home,pessoas:Users,crescimento:TrendingUp,assinantes:Star,financeiro:Wallet,conteudo:FileText,emails:Mail,ajustes:Settings};

export function Casca({rota,dados,conferir}:{rota:string[];dados:Indicadores;conferir:()=>Promise<boolean>}){
  const [versao,renovar]=useState(0);
  const [situacao,avisar]=useState<""|"lendo"|"falhou">("");
  const mesa=useMemo(()=>criarMesa(versao,()=>void conferir()),[versao,conferir]);
  // Confere o acesso e lê tudo de novo sem desmontar a tela: o que está sendo escrito fica.
  const atualizar=useCallback(async()=>{
    avisar("lendo");
    const deu=await conferir();
    if(deu)renovar(n=>n+1);
    avisar(deu?"":"falhou");
  },[conferir]);
  return <Fontes mesa={mesa}><Moldura rota={rota} dados={dados} versao={versao} situacao={situacao} atualizar={()=>void atualizar()}/></Fontes>;
}

function Moldura({rota,dados,versao,situacao,atualizar}:{rota:string[];dados:Indicadores;versao:number;situacao:""|"lendo"|"falhou";atualizar:()=>void}){
  const {parte,detalhe}=lerRota(rota);
  const area=areas.find(a=>a.id===parte.area)!,irmas=partesDe(area.id);
  const [buscando,buscar]=useState(false);
  const desktop=useRef<HTMLButtonElement>(null),movel=useRef<HTMLButtonElement>(null);
  const origem=useRef<{botao:HTMLButtonElement;url:string}|null>(null);
  const abrirBusca=useCallback((alvo:EventTarget|null)=>{
    const botao=[desktop.current,movel.current].find(el=>el===alvo);
    origem.current=botao?{botao,url:location.href}:null;
    buscar(true);
  },[]);
  useEffect(()=>{
    if(buscando)return;
    const anterior=origem.current;
    origem.current=null;
    if(!anterior||anterior.botao.getClientRects().length)return;
    // Ao girar a tela, o botão que abriu a busca pode ter sido ocultado.
    const quadro=requestAnimationFrame(()=>{
      if(location.href!==anterior.url||document.activeElement!==document.body)return;
      const destino=anterior.botao===desktop.current?movel.current:desktop.current;
      if(destino?.getClientRects().length)destino.focus();
    });
    return ()=>cancelAnimationFrame(quadro);
  },[buscando]);
  const {escuro,trocar}=useTurma();
  const relatos=usarFonte("relatos");
  const abertos=relatos.estado==="pronto"?relatos.dados.filter(pendente).length:0;
  const contas:Partial<Record<IdParte,number>>={notas:abertos};
  const trilho=useRef<HTMLElement>(null),barra=useRef<HTMLElement>(null);
  useEffect(()=>{
    function atalho(e:KeyboardEvent){
      const alvo=e.target as HTMLElement;
      const escrevendo=alvo.matches?.("input,textarea,select,[contenteditable=true]");
      const paleta=(e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==="k";
      const barraDireta=e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!escrevendo;
      if((paleta||barraDireta)&&!document.querySelector("dialog[open]")){e.preventDefault();abrirBusca(alvo)}
    }
    window.addEventListener("keydown",atalho,true);
    return ()=>window.removeEventListener("keydown",atalho,true);
  },[abrirBusca]);
  // No celular, a parte e a área abertas ficam à vista dentro das próprias barras.
  useEffect(()=>{
    let vale=true;
    const mostrar=()=>{
      if(vale)for(const nav of [trilho.current,barra.current]){
        const item=nav?.querySelector<HTMLElement>("[aria-current]");
        if(nav&&item){const n=nav.getBoundingClientRect(),i=item.getBoundingClientRect();nav.scrollLeft+=i.left-n.left-(n.width-i.width)/2}
      }
    };
    mostrar();
    // A letra do site e o contador de relatos chegam depois e alargam os itens.
    void document.fonts?.ready.then(mostrar);
    return ()=>{vale=false};
  },[parte.id,abertos]);
  const conta=(id:IdParte)=>contas[id]?<i className="pn-conta" aria-label={numero(contas[id]!)+" pendentes"}>{numero(contas[id]!)}</i>:null;
  const daArea=(id:IdArea)=>partesDe(id).some(p=>contas[p.id]);
  const lendo=situacao==="lendo";
  const botaoAtualizar=<button type="button" className="pn-botao contorno" onClick={atualizar} disabled={lendo} aria-busy={lendo}><RefreshCw size={16} aria-hidden="true"/><span>{lendo?"Atualizando…":"Atualizar"}</span></button>;
  const unica=irmas.length===1;
  return <div className="pn pn-casca">
    <aside className="pn-lateral">
      <a className="pn-marca" href="#/admin"><Retrato cena="boasVindas" src={gigi} alt="" width="36" height="36" loading="lazy" decoding="async"/><span><b>Ped Questões</b><small>Administração</small></span></a>
      <button type="button" ref={desktop} className="pn-gatilho" onClick={e=>abrirBusca(e.currentTarget)} aria-keyshortcuts="Control+k Meta+k"><Search size={16} aria-hidden="true"/><span>Buscar</span><kbd>Ctrl K</kbd></button>
      <nav aria-label="Áreas do painel">{grupos.map(g=><div key={g.nome} role="group" aria-label={g.nome}><small aria-hidden="true">{g.nome}</small>{g.areas.map(a=>{
        const Icone=icones[a.id],dela=partesDe(a.id),aberta=a===area;
        return <div key={a.id}>
          <a href={enderecoDe(dela[0].id)} aria-current={aberta?(dela.length===1||parte===dela[0]?"page":"true"):undefined}><Icone size={18} aria-hidden="true"/><span>{a.nome}</span>{!aberta&&dela.map(p=><span key={p.id}>{conta(p.id)}</span>)}{dela.length>1&&<ChevronRight className="seta" size={15} aria-hidden="true"/>}</a>
          {aberta&&dela.length>1&&<ul>{dela.map(p=><li key={p.id}><a href={enderecoDe(p.id)} aria-current={p===parte?"page":undefined}>{p.nome}{conta(p.id)}</a></li>)}</ul>}
        </div>})}</div>)}</nav>
      <div className="pn-pe">
        <button type="button" onClick={trocar}>{escuro?<Sun size={17} aria-hidden="true"/>:<Moon size={17} aria-hidden="true"/>}{escuro?"Tema claro":"Tema escuro"}</button>
        <a href="#/"><ArrowLeft size={17} aria-hidden="true"/>Voltar ao site</a>
      </div>
    </aside>
    <div className="pn-principal">
      <header className="pn-topo">
        <nav className="pn-migalhas" aria-label="Onde você está"><a href="#/admin">Painel</a><ChevronRight size={14} aria-hidden="true"/>{unica?<span aria-current="page">{area.nome}</span>:<><a href={enderecoDe(irmas[0].id)}>{area.nome}</a><ChevronRight size={14} aria-hidden="true"/><span aria-current="page">{parte.nome}</span></>}</nav>
        <div className="pn-titulo-movel"><small>{unica?"Ped Questões":area.nome}</small><b>{parte.nome}</b></div>
        <span className="pn-hora" role="status">{situacao==="falhou"?"Não deu para atualizar":"Atualizado às "+hora(dados.atualizado)}</span>
        {botaoAtualizar}
        <a className="pn-botao contorno so-largo" href={enderecoDe("exportar")}><Download size={16} aria-hidden="true"/><span>Exportar</span></a>
        <button type="button" ref={movel} className="pn-icone so-movel" onClick={e=>abrirBusca(e.currentTarget)} aria-label="Buscar no painel"><Search size={20}/></button>
        <button type="button" className="pn-icone so-movel" onClick={trocar} aria-label={escuro?"Usar tema claro":"Usar tema escuro"}>{escuro?<Sun size={20}/>:<Moon size={20}/>}</button>
        <a className="pn-icone so-movel" href="#/" aria-label="Voltar ao site"><ArrowLeft size={20}/></a>
      </header>
      {!unica&&<nav className="pn-trilho" ref={trilho} aria-label={"Partes de "+area.nome}>{irmas.map(p=><a key={p.id} href={enderecoDe(p.id)} aria-current={p===parte?"page":undefined}>{p.nome}{conta(p.id)}</a>)}</nav>}
      <main id="conteudo" tabIndex={-1}><RecuperarPagina key={parte.id}><Tela parte={parte} detalhe={detalhe} dados={dados} versao={versao}/></RecuperarPagina></main>
    </div>
    <nav className="pn-barra" ref={barra} aria-label="Áreas">{areas.map(a=>{
      const Icone=icones[a.id];
      return <a key={a.id} href={enderecoDe(partesDe(a.id)[0].id)} aria-current={a===area?"true":undefined}><Icone size={21} aria-hidden="true"/><span>{a.nome}</span>{daArea(a.id)&&<i><span className="pn-leitor">, com pendências</span></i>}</a>;
    })}</nav>
    {buscando&&<Paleta fechar={()=>buscar(false)}/>}
  </div>;
}
