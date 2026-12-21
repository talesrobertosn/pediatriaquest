import {Rever} from "./Rever";
import {cores,type Marca} from "./leitor/texto";
import {useEffect,useMemo,useState} from "react";
import {Star,Search,BookOpen,CheckCircle,ArrowRight} from "lucide-react";
import {Objeto} from "../componentes/Objeto";
import {gravar,ler} from "../treino/historico";
import {Leitor} from "./Leitor";
import "./biblioteca.css";

type Resumo={id:string;titulo:string;area:string;texto:string};
const normal=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const icones=["livro","apgar","vacinas","cronograma","hidratacao","pecarn","crescimento","taxa","resumos","treinar","plantao","calculadoras","desempenho"];
const lista=(tipo:string)=>ler<string[]>("ped:livros:"+tipo,[]);
const url=(id:string)=>"#/resumos/"+encodeURIComponent(id);
let cache:Resumo[]|undefined;

export function Biblioteca({id,marca}:{id?:string;marca?:string}){
  const [todos,carregar]=useState<Resumo[]>(cache??[]);
  const [revisando,rever]=useState(false);
  const [erro,falha]=useState(false);
  const [busca,buscar]=useState(()=>ler<string>("ped:livros:busca",""));
  const [area,escolher]=useState(()=>ler<string>("ped:livros:area",""));
  const [grupo,filtrar]=useState(()=>ler<string>("ped:livros:grupo","Todos"));
  const [cor,selecionar]=useState(()=>ler<string>("ped:livros:cor",""));
  const [favoritos,marcar]=useState(()=>lista("favoritos"));
  const [lidos,atualizar]=useState(()=>lista("lidos"));
  const [aviso,avisar]=useState(false);
  const ultimo=ler<{id:string;titulo:string}|null>("ped:livros:ultimo",null);
  const livro=todos.find(l=>l.id===id);
  const areas=useMemo(()=>[...new Set(todos.map(l=>l.area))].sort((a,b)=>a.localeCompare(b,"pt-BR")),[todos]);
  useEffect(()=>{
    if(cache)return;
    const c=new AbortController();
    fetch(import.meta.env.BASE_URL+"biblioteca-tep.json",{signal:c.signal,cache:"no-cache"})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then((itens:Resumo[])=>{cache=itens;carregar(itens)})
      .catch(()=>{if(!c.signal.aborted)falha(true)});
    return ()=>c.abort();
  },[]);
  useEffect(()=>{if(livro)gravar("ped:livros:ultimo",{id:livro.id,titulo:livro.titulo})},[livro]);
  function alternar(tipo:"favoritos"|"lidos",k:string){
    const itens=tipo==="favoritos"?favoritos:lidos;
    const novo=itens.includes(k)?itens.filter(x=>x!==k):[...itens,k];
    (tipo==="favoritos"?marcar:atualizar)(novo);
    avisar(!gravar("ped:livros:"+tipo,novo));
  }
  const indexados=useMemo(()=>todos.map(l=>{
    const salvas=ler<Marca[]>("ped:leitor:v1:"+l.id,[]);
    const grifos=Array.isArray(salvas)?salvas.filter(m=>m && typeof m.nota==="string" && m.ancora?.trechos?.length && cores.includes(m.cor)):[];
    return {l,grifos,indice:normal(l.titulo+" "+l.area+" "+l.texto)};
  }),[todos]);
  const comGrifos=indexados.some(x=>x.grifos.length);
  const palavras=normal(busca).split(/\s+/);
  const selecionados=indexados.flatMap(({l,indice,grifos})=>{
    if(area && l.area!==area || grupo==="Favoritos"&&!favoritos.includes(l.id) ||
      grupo==="Lidos"&&!lidos.includes(l.id) || grupo==="Por ler"&&lidos.includes(l.id))return [];
    const cabecalho=normal(l.titulo+" "+l.area);
    const marcas=grifos.filter(m=>{
      if(cor && m.cor!==cor || grupo==="Notas"&&!m.nota.trim())return false;
      const trecho=normal(m.nota+" "+m.ancora.trechos.map(t=>t.exato).join(" "));
      return palavras.every(s=>trecho.includes(s)||cabecalho.includes(s));
    });
    if(!marcas.length && (cor || grupo==="Grifos" || grupo==="Notas" || !palavras.every(s=>indice.includes(s))))return [];
    return [{l,marcas}];
  });
  const visiveis=selecionados.map(x=>x.l);
  const cartoes=selecionados.flatMap(({l,marcas})=>marcas.map(marca=>({livro:l.id,titulo:l.titulo,area:l.area,marca})));
  const persistir=(k:"busca"|"grupo"|"area"|"cor",v:string)=>{gravar("ped:livros:"+k,v);({area:escolher,grupo:filtrar,busca:buscar,cor:selecionar})[k]?.(v)};
  if(erro || (id && todos.length && !livro))return <section><h1>Resumo indisponível</h1><a href="#/resumos">Voltar à biblioteca</a></section>;
  if(!todos.length)return <p role="status">Abrindo a biblioteca…</p>;
  const avisoClinico=<p className="bib-aviso">Prévia para estudo do TEP. Os textos aguardam revisão clínica e não devem orientar atendimento.</p>;
  const avisoLocal=aviso&&<p role="alert">Não foi possível gravar no navegador.</p>;
  const indice=livro?todos.indexOf(livro):-1;
  if(livro)return <>{avisoClinico}{avisoLocal}<Leitor marca={marca} resumo={livro} voltar={()=>{location.hash="#/resumos"}} concluir={()=>alternar("lidos",livro.id)} lido={lidos.includes(livro.id)}/>
    <nav className="bib-rodape" aria-label="Outras leituras">
      <a href="#/resumos">Voltar à biblioteca</a>
      {todos[indice+1] && <a href={url(todos[indice+1].id)}>Próximo resumo · {todos[indice+1].titulo} →</a>}
    </nav></>;
  if(revisando)return <>{avisoClinico}<Rever itens={cartoes} sair={()=>rever(false)}/></>;
  return <section className="bib">
    <div className="bib-topo">
      <div><span className="etiqueta">Biblioteca do TEP</span><h1>Resumos</h1>
        <p>{todos.length} textos em {areas.length} áreas · {todos.filter(l=>lidos.includes(l.id)).length} lidos</p></div>
      {ultimo && todos.some(l=>l.id===ultimo.id) && <a className="bib-retomar" href={url(ultimo.id)}><BookOpen/><span>Última leitura<strong>{ultimo.titulo}</strong></span><ArrowRight/></a>}
    </div>
    {avisoClinico}{avisoLocal}
    <div className="bib-filtros">
      <label><Search size={19}/><input type="search" aria-label="Buscar nos resumos" placeholder="Buscar assunto ou trecho" value={busca} onChange={e=>persistir("busca",e.target.value)}/></label>
      <select aria-label="Área" value={area} onChange={e=>persistir("area",e.target.value)}><option value="">Todas as áreas</option>{areas.map(a=><option key={a}>{a}</option>)}</select>
      {(comGrifos||cor) && <select aria-label="Cor do grifo" value={cor} onChange={e=>persistir("cor",e.target.value)}>
        <option value="">Todas as cores</option>{cores.map(c=><option key={c} value={c}>Grifo · {c==="lilas"?"lilás":c}</option>)}
      </select>}
      <div>{["Todos","Favoritos","Por ler","Lidos",...(comGrifos?["Grifos","Notas"]:[])].map(g=><button key={g} aria-pressed={g===grupo} onClick={()=>persistir("grupo",g)}>{g}</button>)}</div>
    </div>
    <p className="bib-contagem" role="status">{visiveis.length} {visiveis.length===1?"resumo":"resumos"} {area||cor||grupo!=="Todos"||busca?<button onClick={()=>{persistir("cor","");persistir("area","");persistir("grupo","Todos");persistir("busca","")}}>Limpar filtros</button>:null}</p>
    {!comGrifos && <p className="bib-contagem">Selecione um trecho durante a leitura para criar cartões de revisão com seus grifos.</p>}
    {!!cartoes.length&&<button className="rever-iniciar" onClick={()=>{rever(true);window.scrollTo(0,0)}}>Revisar grifos · {cartoes.length}</button>}
    {areas.map((a,n)=>{
      const grupo=visiveis.filter(l=>l.area===a);
      if(!grupo.length)return null;
      return <section key={a} className="bib-area"><h2>{a}</h2>
        <div className="bib-estante">{grupo.map(l=><article key={l.id} className={"bib-volume tom-"+n%5}>
          <a href={url(l.id)}>
            <Objeto id={icones[n%icones.length]}/>
            <h3>{l.titulo}</h3>
            <span>{lidos.includes(l.id)?<><CheckCircle size={16}/> Lido</>:Math.ceil(l.texto.split(/\s+/).length/200)+" min de leitura"}</span>
          </a>
          <button aria-label={"Favoritar "+l.titulo} aria-pressed={favoritos.includes(l.id)} onClick={()=>alternar("favoritos",l.id)}><Star size={20} fill={favoritos.includes(l.id)?"currentColor":"none"}/></button>
        </article>)}</div>
      </section>
    })}
  </section>
}
