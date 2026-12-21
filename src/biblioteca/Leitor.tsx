import {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,Bookmark,ChevronDown,ChevronUp,Highlighter,List,NotebookPen,Search,Type,X} from "lucide-react";
import {TextoEditorial,TextoEmLinha} from "../treino/sessao/TextoEditorial";
import {gravar,ler} from "../treino/historico";
import {resolverAncora,type Ancora} from "./leitor/ancoras";
import {buscar,cores,mapear,pintar,separar,type Mapa,type Marca} from "./leitor/texto";
import "./leitor.css";

type Props={marca?:string;resumo:{id:string;titulo:string;area:string;texto:string};voltar:()=>void;concluir:()=>void;lido:boolean};
const botoes=[["Índice",List],["Buscar",Search],["Notas",NotebookPen],["Aparência",Type]] as const;
const chaveVisual="ped:leitor:visual:v1";
const padrao={fonte:18,largura:680,espaco:1.8,tema:"site"};
export function Leitor(props:Props){return <Pagina key={props.resumo.id} {...props}/>}

function Pagina({marca,resumo,voltar,concluir,lido}:Props){
  const chave="ped:leitor:v1:"+resumo.id;
  const [visual,ajustar]=useState(()=>({...padrao,...ler(chaveVisual,padrao)}));
  const [marcas,definir]=useState<Marca[]>(()=>{
    const lista=ler<Marca[]>(chave,[]);
    return Array.isArray(lista)?lista.filter(m=>m?.ancora?.trechos?.length&&cores.includes(m.cor)):[];
  });
  const [retomar,guardar]=useState(()=>ler(chave+":pos",""));
  const [erro,avisar]=useState(false);
  const [painel,abrir]=useState("");
  const [termo,buscarPor]=useState("");
  const [n,mostrar]=useState(0);
  const [mapa,montar]=useState<Mapa>();
  const [atual,situar]=useState("b0");
  const [selecao,selecionar]=useState<Ancora|null>(null);
  const [cor,colorir]=useState(cores[0]);
  const corpo=useRef<HTMLElement>(null);
  const blocos=useMemo(()=>separar(resumo.texto),[resumo.texto]);
  const indice=useMemo(()=>blocos.filter((b,i)=>b.nivel||i===0),[blocos]);
  const pos=Math.max(0,blocos.findIndex(b=>b.id===atual));
  const secao=indice.reduce((s,b,i)=>Number(b.id.slice(1))<=pos?i:s,0);
  const resultados=useMemo(()=>mapa?buscar(mapa.textos,termo):[],[mapa,termo]);
  const resolvidas=useMemo(()=>mapa?marcas.map(m=>({...m,...resolverAncora(m.ancora,mapa.ordem,mapa.textos)})):[],[mapa,marcas]);
  const ir=(id:string,fechar=true)=>{
    if(fechar)abrir("");
    requestAnimationFrame(()=>mapa?.blocos.get(id)?.scrollIntoView({block:"start"}));
  };
  const abriuMarca=useRef(false);
  useEffect(()=>{
    if(!marca || !mapa || abriuMarca.current)return;
    abriuMarca.current=true;
    const destino=resolvidas.find(m=>m.id===marca);
    if(destino && destino.estado!=="orfa")ir(destino.trechos[0].bloco);
    else abrir("Notas");
  },[marca,mapa,resolvidas]);
  const salvar=(lista:Marca[])=>{definir(lista);avisar(!gravar(chave,lista))};
  function adicionar(a:Ancora,nota=false){
    salvar([...marcas,{id:String(Date.now()),cor,ancora:a,nota:""}]);
    window.getSelection()?.removeAllRanges();selecionar(null);
    if(nota)abrir("Notas");
  }
  function marcar(){
    if(!mapa)return;
    const texto=mapa.textos.get(atual)??"";
    const exato=texto.slice(0,64);
    if(exato)adicionar({capitulo:resumo.id,versao:1,prefixo:"",sufixo:texto.slice(64,96),
      trechos:[{bloco:atual,inicio:0,fim:exato.length,exato}]},true);
  }
  function estilo(parcial:Partial<typeof padrao>){
    const novo={...visual,...parcial};ajustar(novo);avisar(!gravar(chaveVisual,novo));
  }
  useLayoutEffect(()=>{if(corpo.current)montar(mapear(corpo.current))},[blocos]);
  useEffect(()=>{
    if(!mapa)return;
    const capturar=()=>selecionar(mapa.selecionar(resumo.id));
    const tecla=(e:KeyboardEvent)=>{if(e.key==="Escape"){abrir("");selecionar(null)}};
    let quadro=0;
    const acompanhar=()=>{
      cancelAnimationFrame(quadro);
      quadro=requestAnimationFrame(()=>{
        let bloco="b0";
        for(const [id,el] of mapa.blocos){
          if(el.getBoundingClientRect().top>180)break;
          bloco=id;
        }
        situar(bloco);
        if(window.scrollY>100)gravar(chave+":pos",bloco);
      });
    };
    document.addEventListener("selectionchange",capturar);
    window.addEventListener("keydown",tecla);
    window.addEventListener("scroll",acompanhar,{passive:true});
    return ()=>{cancelAnimationFrame(quadro);window.removeEventListener("scroll",acompanhar);window.removeEventListener("keydown",tecla);document.removeEventListener("selectionchange",capturar)};
  },[mapa,resumo.id,chave]);
  useEffect(()=>{
    if(!mapa)return;
    const limpar=cores.map(c=>pintar(c,resolvidas.filter(m=>m.cor===c&&m.estado!=="orfa").flatMap(m=>m.trechos.map(mapa.faixa))));
    return ()=>limpar.forEach(f=>f?.());
  },[resolvidas,mapa]);
  useEffect(()=>{
    if(!mapa||painel!=="Buscar"||!resultados[n])return;
    const alvo=mapa.faixa(resultados[n]);
    const todas=pintar("busca",resultados.map(mapa.faixa)),ativa=pintar("ativa",[alvo]);
    if(alvo)window.scrollBy({top:alvo.getBoundingClientRect().top-window.innerHeight*0.54,behavior:"instant"});
    return ()=>{todas?.();ativa?.()};
  },[painel,mapa,n,resultados]);
  return <section className="leitor-ped" data-tema={visual.tema}>
    <div className="lp-topo">
      <div className="lp-ferramentas">
        <button aria-label="Voltar à biblioteca" onClick={voltar}><ArrowLeft/></button>
        {botoes.map(([nome,Icone])=><button key={nome} aria-label={nome} title={nome} aria-expanded={painel===nome} onClick={()=>abrir(painel===nome?"":nome)}><Icone/><span>{nome}{nome==="Notas"&&marcas.length?" ("+marcas.length+")":""}</span></button>)}
        <button title="Marcar trecho atual" aria-label="Marcar trecho atual" onClick={marcar}><Bookmark/></button>
      </div>
      <progress aria-label="Posição de leitura" value={pos+1} max={blocos.length||1}/>
      {erro&&<small role="alert">Não foi possível salvar neste navegador.</small>}
      {painel&&<div className="lp-painel">
        {painel==="Índice"&&<nav aria-label="Índice do resumo"><div className="lp-linha"><button disabled={!secao} onClick={()=>ir(indice[secao-1].id)}>Seção anterior</button><button disabled={secao+1>=indice.length} onClick={()=>ir(indice[secao+1].id)}>Próxima seção</button></div>{indice.map(b=><button key={b.id} aria-current={indice[secao]===b?"location":undefined} onClick={()=>ir(b.id)}>{b.nivel?b.texto:"Introdução"}</button>)}</nav>}
        {painel==="Buscar"&&<div className="lp-linha">
          <input autoFocus type="search" aria-label="Buscar no texto" placeholder="Buscar no texto" value={termo}
            onChange={e=>{buscarPor(e.target.value);mostrar(0)}} onKeyDown={e=>{if(e.key==="Enter"&&resultados.length)mostrar((n+1)%resultados.length)}}/>
          <small role="status">{resultados.length?(n+1)+" / "+resultados.length:termo?"Sem resultados":""}</small>
          <button disabled={!resultados.length} aria-label="Resultado anterior" onClick={()=>mostrar((n+resultados.length-1)%resultados.length)}><ChevronUp/></button>
          <button disabled={!resultados.length} aria-label="Próximo resultado" onClick={()=>mostrar((n+1)%resultados.length)}><ChevronDown/></button>
        </div>}
        {painel==="Notas"&&<>
          <small>Selecione um trecho para grifá-lo. As notas ficam neste navegador. Evite dados pessoais.</small>
          {[...resolvidas].reverse().map(m=><div className="lp-nota" key={m.id}>
            <button disabled={m.estado==="orfa"} onClick={()=>ir(m.trechos[0].bloco)}>{m.estado==="orfa"?"Trecho alterado · ":""}{m.ancora.trechos.map(t=>t.exato).join(" ")}</button>
            <textarea rows={2} aria-label="Anotação" value={m.nota} placeholder="Sua anotação" onChange={e=>salvar(marcas.map(v=>v.id===m.id?{...v,nota:e.target.value}:v))}/>
            <button onClick={()=>salvar(marcas.filter(v=>v.id!==m.id))}>Remover marcação</button>
          </div>)}
        </>}
        {painel==="Aparência"&&<div className="lp-linha">
          <button disabled={visual.fonte<=15} aria-label="Diminuir fonte" onClick={()=>estilo({fonte:visual.fonte-1})}>A−</button>{visual.fonte} px
          <button disabled={visual.fonte>=28} aria-label="Aumentar fonte" onClick={()=>estilo({fonte:visual.fonte+1})}>A+</button>
          <select aria-label="Tema da leitura" value={visual.tema} onChange={e=>estilo({tema:e.target.value})}><option value="site">Do site</option><option value="sepia">Sépia</option><option value="noite">Noite</option></select>
          <select aria-label="Largura do texto" value={visual.largura} onChange={e=>estilo({largura:+e.target.value})}>{[560,680,820].map(v=><option key={v} value={v}>{v} px</option>)}</select>
          <select aria-label="Entrelinhas" value={visual.espaco} onChange={e=>estilo({espaco:+e.target.value})}>{[1.5,1.8,2].map(v=><option key={v} value={v}>Entrelinhas {v}</option>)}</select>
        </div>}
      </div>}
    </div>
    <div className="lp-folha" style={{maxWidth:visual.largura}}>
      <small>{resumo.area} · {Math.ceil(resumo.texto.split(/\s+/).length/200)} min de leitura</small>
      <h1>{resumo.titulo}</h1>
      {retomar&&retomar!=="b0"&&mapa?.blocos.has(retomar)&&<button onClick={()=>{ir(retomar);guardar("")}}>Continuar de onde parei</button>}
      <article ref={corpo} style={{fontSize:visual.fonte,lineHeight:visual.espaco}}>
        {blocos.map(b=><div data-bloco={b.id} key={b.id}>{b.nivel===2?<h2><TextoEmLinha texto={b.texto}/></h2>:b.nivel===3?<h3><TextoEmLinha texto={b.texto}/></h3>:<TextoEditorial texto={b.texto}/>}</div>)}
      </article>
      <div className="lp-linha">
        <button onClick={()=>window.scrollTo(0,0)}>Voltar ao topo</button>
        <button className="lp-concluir" aria-pressed={lido} title={lido?"Desmarcar leitura":"Marcar como lido"} onClick={concluir}>{lido?"Lido":"Marcar como lido"}</button>
        <button onClick={voltar}>Biblioteca</button>
      </div>
    </div>
    {selecao&&<div className="lp-grifar lp-linha" onPointerDown={e=>e.preventDefault()} onMouseDown={e=>e.preventDefault()}>
      {cores.map(c=><button key={c} data-cor={c} aria-label={"Grifo "+c} aria-pressed={cor===c} onClick={()=>colorir(c)}/>)}
      <button onClick={()=>adicionar(selecao)}><Highlighter/> Grifar</button>
      <button onClick={()=>adicionar(selecao,true)}>Anotar</button>
      <button aria-label="Fechar seleção" onClick={()=>selecionar(null)}><X/></button>
    </div>}
  </section>
}
