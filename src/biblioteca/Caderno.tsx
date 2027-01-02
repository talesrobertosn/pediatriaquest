import {tamanhoVisivel,manterNaAltura} from "./alturaVisivel";
import {linkPublico,rotaDoLink} from "../rota";
import {Retrato} from "../componentes/Retrato";
import {usarFocoModal} from "../componentes/usarFocoModal";
import gigiCaderno from "../arte/turma/caderno-gigi.webp";
import tataLivros from "../arte/turma/biblioteca-vazia-tata.webp";
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type MouseEvent as Clique} from "react";
import {ChevronLeft,ChevronRight,Download,NotebookPen,Search,Star,Trash2} from "lucide-react";
import {vigiarConta,gravar} from "../treino/historico";
import {cores,type Marca} from "./leitor/texto";
import {idDeLeitura,urlLongo,areaDoCatalogo,areasNaEstante,chaveMarcas,estadoDe,leituraDe,lerMarcas,normal,parouEm,pctDe,linkResumo,urlResumo,usarEstante,type FichaLivro as Livro} from "./dados";
import {Capa} from "./Estante";
import "./biblioteca.css";

/** Meu caderno de estudo (#/resumos/caderno): os grifos e notas de todos os resumos, como no caderno do Orto. */
type Item={livro:Livro;marca:Marca;texto:string;secao:string};
const NOME_COR:Record<string,string>={amarelo:"Amarelo",verde:"Verde",azul:"Azul",rosa:"Rosa",lilas:"Lilás"};

export function montarCaderno(livros:Livro[],marcasDe:(id:string)=>Marca[]):Item[]{
  return livros.flatMap(livro=>marcasDe(idDeLeitura(livro)).filter(m=>!m.marcador).map(marca=>{
    const n=Number(marca.ancora.trechos[0].bloco.slice(1));
    let secao="Abertura";
    for(const s of livro.secoes)if(s.nivel===2&&Number(s.id.slice(1))<=n)secao=s.titulo;
    return {livro,marca,secao,texto:marca.ancora.trechos.map(t=>t.exato).join(" ").replace(/\s+/g," ").trim()};
  }));
}
/** O caderno em Markdown, para guardar ou imprimir. */
export function exportarCaderno(itens:Item[]){
  const linhas=["# Meu caderno de estudo · Ped Questões",""];
  let ultimo="";
  for(const i of itens){
    if(i.livro.id!==ultimo){ultimo=i.livro.id;linhas.push(`## ${i.livro.titulo} (${i.livro.area})`,"")}
    linhas.push(`> ${i.texto}`,"");
    if(i.marca.nota.trim())linhas.push(`Nota: ${i.marca.nota.trim()}`,"");
    linhas.push(`_${i.secao} · ${NOME_COR[i.marca.cor]??i.marca.cor}${i.marca.favorita?" · favorito":""}_`,"");
  }
  return linhas.join("\n");
}

type Filtro=""|"notas"|"favoritos";
type Ordem="resumo"|"recentes";
type Retorno={
  mesmaConta:ReturnType<typeof vigiarConta>;busca:string;area:string;cor:string;so:Filtro;ordem:Ordem;
  marca:string;titulo:boolean;topo:number;entrada:number;
};
// Só a última saída para o leitor, em memória nesta aba. A busca pode conter uma nota.
let retorno:Retorno|undefined;
type Rascunho={base:string;nota:string};
let pendencias:{mesmaConta:ReturnType<typeof vigiarConta>;notas:Map<string,Rascunho>}|undefined;
function lerRetorno(){
  if(retorno?.mesmaConta()&&history.state?.pedCaderno===retorno.entrada)return retorno;
}

export function Caderno({livros}:{livros:Livro[]}){
  const est=usarEstante();
  const [versao,atualizar]=useState(0);
  const [volta]=useState(lerRetorno);
  const [busca,buscar]=useState(volta?.busca??"");
  const [area,escolher]=useState(volta?.area??"");
  const [cor,colorir]=useState(volta?.cor??"");
  const [so,filtrar]=useState<Filtro>(volta?.so??"");
  const [ordem,ordenar]=useState<Ordem>(volta?.ordem??"resumo");
  const [chaveEmRevisao,selecionar]=useState<string|null>(null);
  const [desfazer,guardar]=useState<{id:string;marca:Marca;indice:number;rascunho?:Rascunho}|null>(null);
  const [rascunhos,definirRascunhos]=useState(()=>pendencias?.mesmaConta()?pendencias.notas:new Map<string,Rascunho>());
  useLayoutEffect(()=>{
    pendencias=undefined;
    if(!rascunhos.size)return;
    const mesmaConta=vigiarConta();
    let descartou=false;
    // O link interno desmonta o Caderno antes de uma eventual recarga por troca de versão.
    const fechar=(e:BeforeUnloadEvent)=>e.preventDefault();
    const confirmarSaida=()=>{
      descartou=window.confirm("Sair sem salvar? Você perderá as notas que ainda não foram salvas.");
      return descartou;
    };
    // O navegador pode impedir um segundo cancelamento consecutivo. Nesse caso
    // mantemos a edição só em memória até a volta ao Caderno nesta mesma conta.
    const guardarNaSaida=()=>{
      if(!descartou&&mesmaConta())pendencias={mesmaConta,notas:rascunhos};
    };
    // Voltar e Avançar entre rotas da mesma página não disparam clique nem beforeunload.
    const navegacao=(window as Window & {navigation?:EventTarget}).navigation;
    const percorrer=(e:Event)=>{
      const evento=e as Event & {navigationType:string;destination:{sameDocument:boolean}};
      if(evento.navigationType==="traverse"&&evento.destination.sameDocument&&e.cancelable&&!e.defaultPrevented&&!confirmarSaida())
        e.preventDefault();
    };
    const seguir=(e:MouseEvent)=>{
      if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      const link=e.target instanceof Element?e.target.closest<HTMLAnchorElement>("a[href]"):null;
      if(!link||link.hasAttribute("download")||(link.target&&link.target!=="_self"))return;
      const destino=new URL(link.href);
      // O roteador também transforma caminhos públicos, como /resumos/, em navegação interna.
      const interna=!link.hasAttribute("target")&&rotaDoLink(link.getAttribute("href"));
      const fragmento=destino.origin===location.origin&&destino.pathname===location.pathname&&
        destino.search===location.search&&destino.hash&&destino.hash!==location.hash;
      if(!interna&&!fragmento)return;
      if(!confirmarSaida()){
        e.preventDefault();
        e.stopPropagation();
      }
    };
    navegacao?.addEventListener("navigate",percorrer);
    window.addEventListener("popstate",guardarNaSaida);
    window.addEventListener("beforeunload",fechar);
    document.addEventListener("click",seguir,true);
    return ()=>{
      navegacao?.removeEventListener("navigate",percorrer);
      window.removeEventListener("popstate",guardarNaSaida);
      window.removeEventListener("beforeunload",fechar);
      document.removeEventListener("click",seguir,true);
    };
  },[rascunhos]);
  const chaveNota=(i:Item)=>JSON.stringify([idDeLeitura(i.livro),i.marca.id]);
  const campos=useRef(new Map<string,HTMLTextAreaElement>());
  const buscaRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    const janela=window.visualViewport??window;
    let anterior=tamanhoVisivel();
    const ajustar=()=>{
      const antes=anterior;
      anterior=tamanhoVisivel();
      if(anterior.escala!==antes.escala||anterior.altura>=antes.altura)return;
      const alvo=document.activeElement;
      if(alvo?.closest(".bb-caderno")&&!alvo.closest("[role=dialog]"))manterNaAltura(alvo);
    };
    janela.addEventListener("resize",ajustar);
    return ()=>janela.removeEventListener("resize",ajustar);
  },[]);
  const desfazerRef=useRef<HTMLButtonElement>(null);
  const foco=useRef<string|null>(null);
  useLayoutEffect(()=>{
    if(!foco.current)return;
    const destino=foco.current==="desfazer"?desfazerRef.current:campos.current.get(foco.current);
    foco.current=null;
    (destino??buscaRef.current)?.focus();
  });
  const prepararVolta=(e:Clique<HTMLAnchorElement>,i:Item,titulo=false)=>{
    if(e.defaultPrevented||e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
    const entrada=Date.now();
    try{
      history.replaceState({...history.state,pedCaderno:entrada},"");
      retorno={entrada,mesmaConta:vigiarConta(),busca,area,cor,so,ordem,marca:chaveNota(i),titulo,topo:window.scrollY};
    }catch{ /* A navegação continua mesmo sem acesso ao histórico. */ }
  };
  const [falha,avisar]=useState("");
  const versoes=useMemo(()=>livros.flatMap(l=>{
    const longo=l.aprofundamento;
    return longo?[l,longo]:[l];
  }),[livros]);
  const link=(l:Livro,b?:string)=>l.versao||!livros.some(x=>x.id===l.id&&x.aprofundamento)?urlResumo(l.id,b):urlLongo(l.id,b);
  const todos=useMemo(()=>montarCaderno(versoes,lerMarcas),[livros,versao]); // eslint-disable-line react-hooks/exhaustive-deps
  const notaVisivel=(i:Item)=>rascunhos.get(chaveNota(i))?.nota??i.marca.nota;
  // Outra aba pode ter gravado exatamente o rascunho local. Não grave por cima.
  useLayoutEffect(()=>{
    if(!rascunhos.size)return;
    const iguais=todos.filter(i=>rascunhos.get(chaveNota(i))?.nota===i.marca.nota);
    if(!iguais.length)return;
    const restantes=new Map(rascunhos);
    for(const i of iguais)restantes.delete(chaveNota(i));
    definirRascunhos(restantes);
    if(!restantes.size)avisar("");
  },[todos,rascunhos]);
  const presentes=rascunhos.size?new Set(todos.map(chaveNota)):null;
  const semMarca=[...rascunhos].filter(([chave])=>!presentes?.has(chave));
  const descartar=(chave:string)=>{
    if(!window.confirm("Descartar esta nota não salva?"))return;
    definirRascunhos(atuais=>{
      const novos=new Map(atuais);
      novos.delete(chave);
      return novos;
    });
    if(rascunhos.size===1)avisar("");
    (campos.current.get(chave)??buscaRef.current??bibliotecaRef.current)?.focus();
  };
  const q=normal(busca);
  const itens=useMemo(()=>{
    const l=todos.filter(i=>(!area||areaDoCatalogo(i.livro.area)===area)&&(!cor||i.marca.cor===cor)&&(so!=="notas"||i.marca.nota.trim()||rascunhos.has(chaveNota(i)))&&(so!=="favoritos"||i.marca.favorita)
      &&(!q||normal(i.texto+" "+i.marca.nota+" "+i.livro.titulo).includes(q)||normal(rascunhos.get(chaveNota(i))?.nota??"").includes(q)));
    return ordem==="recentes"?[...l].sort((a,b)=>(b.marca.criadaEm??0)-(a.marca.criadaEm??0)):l;
  },[todos,area,cor,so,q,ordem,rascunhos]);
  useEffect(()=>{
    const chaves=new Set(versoes.map(l=>chaveMarcas(idDeLeitura(l))));
    const mudou=(e:StorageEvent)=>{if(e.storageArea===localStorage&&(!e.key||chaves.has(e.key)))atualizar(v=>v+1)};
    window.addEventListener("storage",mudou);
    return ()=>window.removeEventListener("storage",mudou);
  },[versoes]);
  const salvar=(id:string,lista:Marca[])=>{
    const ok=gravar(chaveMarcas(id),lista);
    avisar(ok?"":"Não foi possível salvar neste navegador. Libere espaço e tente de novo.");
    if(ok)atualizar(v=>v+1);
    return ok;
  };
  const mudar=(i:Item,m:Partial<Marca>|null,substituir=false)=>{
    const chave=chaveNota(i);
    const base=rascunhos.get(chave)?.base??i.marca.nota;
    // Só vale substituir a versão que a pessoa acabou de conferir.
    if(substituir&&!window.confirm("Substituir a nota salva pelo seu rascunho?"))return;
    const id=idDeLeitura(i.livro),lista=lerMarcas(id);
    const indice=lista.findIndex(x=>x.id===i.marca.id);
    if(m?.nota!==undefined){
      const nota=m.nota;
      const atual=lista[indice]?.nota;
      if(atual!==(substituir?i.marca.nota:base)&&atual!==nota){
        definirRascunhos(anteriores=>new Map(anteriores).set(chave,{base,nota}));
        if(atual!==i.marca.nota)atualizar(v=>v+1);
        return;
      }
    }
    if(indice<0){atualizar(v=>v+1);return}
    const marca=lista[indice];
    if(m===null)lista.splice(indice,1);
    else lista[indice]={...marca,...m};
    const ok=salvar(id,lista);
    if(m===null&&ok){
      foco.current="desfazer";
      guardar({id,marca,indice,rascunho:rascunhos.get(chave)});
    }
    if(ok&&m?.nota!==undefined&&rascunhos.has(chaveNota(i)))foco.current=chaveNota(i);
    if(m?.nota!==undefined||(m===null&&ok)){
      definirRascunhos(atuais=>{
        const k=chaveNota(i);
        if(ok&&!atuais.has(k))return atuais;
        const novos=new Map(atuais);
        if(!ok&&m?.nota!==undefined)novos.set(k,{base,nota:m.nota});
        else novos.delete(k);
        return novos;
      });
    }
  };
  const restaurar=()=>{
    if(!desfazer)return;
    const {id,marca,indice}=desfazer,lista=lerMarcas(id);
    // Preserva as edições feitas depois da remoção, inclusive em outra aba.
    if(!lista.some(x=>x.id===marca.id)){
      lista.splice(indice,0,marca);
      if(!salvar(id,lista))return;
    }
    const chave=JSON.stringify([id,marca.id]);
    const {rascunho}=desfazer;
    if(rascunho)definirRascunhos(atuais=>atuais.has(chave)?atuais:new Map(atuais).set(chave,rascunho));
    foco.current=chave;
    guardar(null);
  };
  const botaoDesfazer=desfazer&&<button ref={desfazerRef} className="bb-botao-linha" type="button" onClick={restaurar}>Desfazer a remoção</button>;
  const avisoDaNota=(i:Item)=>{
    const chave=chaveNota(i),rascunho=rascunhos.get(chave);
    if(!rascunho)return null;
    if(rascunho.base!==i.marca.nota&&rascunho.nota!==i.marca.nota)return <div className="bb-nota-conflito">
      <p role="status">A nota mudou em outra aba. Seu rascunho continua no campo acima.</p>
      <p><strong>Nota salva</strong></p>
      <p style={{whiteSpace:"pre-wrap"}}>{i.marca.nota||"Nota vazia"}</p>
      <div className="bb-nota-item__acoes">
        <button type="button" onClick={()=>descartar(chave)}>Manter nota salva</button>
        <button type="button" onClick={()=>mudar(i,{nota:rascunho.nota},true)}>Salvar meu rascunho</button>
      </div>
    </div>;
    return <p className="bb-nota-item__acoes" role="status">
      Nota não salva. Copie o texto antes de sair.
      <button type="button" onClick={()=>mudar(i,{nota:rascunho.nota})}>Tentar salvar novamente</button>
    </p>;
  };
  const baixar=()=>{
    // Se a gravação falhar, a cópia deve levar o texto ainda visível.
    const visiveis=itens.map(i=>({...i,marca:{...i.marca,nota:notaVisivel(i)}}));
    const url=URL.createObjectURL(new Blob([exportarCaderno(visiveis)],{type:"text/markdown;charset=utf-8"}));
    const a=document.createElement("a");
    a.href=url;a.download="caderno-ped-questoes.md";a.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const andamento=livros.map(l=>({l,r:leituraDe(l,est.leituras,est.lidos)})).filter(x=>estadoDe(x.r)==="andamento").sort((a,b)=>b.r!.em-a.r!.em).slice(0,6);
  const areas=areasNaEstante(todos.map(i=>i.livro));
  // Outra aba pode mudar a ordem ou retirar o destaque do filtro.
  const revisao=chaveEmRevisao===null?-1:itens.findIndex(i=>chaveNota(i)===chaveEmRevisao);
  const atual=itens[revisao];
  const revisar=(indice:number)=>selecionar(itens[indice]?chaveNota(itens[indice]):null);
  const emRevisao=!!atual;
  const modal=usarFocoModal(emRevisao);
  useLayoutEffect(()=>{
    // O aviso desloca os controles. Ao fechar a revisão, o modal devolve o foco sem rolar.
    const alvo=document.activeElement;
    if(!emRevisao&&alvo?.closest(".bb-caderno"))manterNaAltura(alvo);
  },[falha,emRevisao]);
  // Uma troca de destaque começa no topo. Reordenar a mesma marca preserva a leitura.
  useLayoutEffect(()=>{
    const caixa=modal.current;
    if(!caixa)return;
    caixa.scrollTop=0;
    if(caixa.scrollHeight>caixa.clientHeight)caixa.focus({preventScroll:true});
  },[modal,chaveEmRevisao]);
  useLayoutEffect(()=>{
    // Ao chegar à primeira marca, Anterior deixa de aceitar o foco.
    const caixa=modal.current;
    if(caixa&&document.activeElement?.matches(":disabled")&&caixa.contains(document.activeElement))
      caixa.focus({preventScroll:true});
  },[modal,revisao]);
  const bibliotecaRef=useRef<HTMLAnchorElement>(null);
  useLayoutEffect(()=>{
    if(!volta)return;
    const linha=campos.current.get(volta.marca)?.closest("li");
    const link=linha?.querySelector<HTMLAnchorElement>(volta.titulo?".bb-nota-item__onde a":".bb-nota-item__acoes a");
    const alvo=link??buscaRef.current??bibliotecaRef.current;
    window.scrollTo({top:volta.topo,behavior:"instant"});
    alvo?.focus({preventScroll:true});
    // Respeita o espaço reservado às barras fixas sem deslocar um alvo já visível.
    alvo?.scrollIntoView({block:"nearest",behavior:"instant"});
  },[volta]);
  useLayoutEffect(()=>{
    if(chaveEmRevisao===null||revisao>=0)return;
    selecionar(null);
    // Sem resultados, o botão que abriu a revisão fica desabilitado ou desaparece.
    if(!itens.length)(buscaRef.current??bibliotecaRef.current)?.focus();
  },[chaveEmRevisao,revisao,itens.length]);

  return <section className="bb-caderno">
    <p className="bb-caderno__trilha"><a ref={bibliotecaRef} href={linkPublico("resumos")}><ChevronLeft size={16}/> Biblioteca</a></p>
    <header className="bb-caderno__topo">
      <div style={{flex:"1 1 0",minWidth:0}}>
        <Retrato cena="leitura" src={gigiCaderno} alt="" width={150} height={150} style={{float:"right",width:"clamp(96px,14vw,150px)",height:"auto"}} decoding="async" loading="lazy"/>
        <p className="bb-placa__selo">Biblioteca do TEP</p>
        <h1>Meu caderno de estudo</h1>
        <p className="bb-caderno__apoio">{todos.length?`${todos.length} ${todos.length===1?"destaque":"destaques"} em ${new Set(todos.map(i=>i.livro.id)).size} ${new Set(todos.map(i=>i.livro.id)).size===1?"resumo":"resumos"}, ${todos.filter(i=>notaVisivel(i).trim()).length} com nota. ${rascunhos.size?"Há alterações não salvas.":"Tudo guardado neste navegador."}`:"Seus grifos e notas de todos os resumos aparecem aqui, guardados neste navegador."}</p>
      </div>
      {todos.length>0&&<div className="bb-caderno__acoes">
        <button type="button" className="bb-botao-ler" disabled={!itens.length} onClick={()=>revisar(0)}><NotebookPen size={17}/> Revisar em sequência</button>
        <button type="button" className="bb-botao-linha" disabled={!itens.length} onClick={baixar}><Download size={16}/> Exportar minhas notas</button>
      </div>}
    </header>

    {andamento.length>0&&<section className="bb-caderno__andamento" aria-label="Resumos em andamento">
      <h2>Resumos em andamento</h2>
      <div className="bb-caderno__trilho">{andamento.map(({l,r})=><a key={l.id} className="bbc-continuar" href={linkResumo(l.id)}>
        <Capa livro={l} leitura={r} mini/>
        <span className="bbc-continuar__texto"><small>{areaDoCatalogo(l.area)}</small><b>{l.titulo}</b><span>{parouEm(l,r)?`Parou em: ${parouEm(l,r)}`:"Continue de onde parou"}</span>
          <span className="bbc-continuar__pe"><span className="bbc-barra"><i style={{width:pctDe(r)+"%"}}/></span><b>{pctDe(r)}%</b></span></span>
      </a>)}</div>
    </section>}

    {falha&&<p className="bb-porta" role="alert">{falha}</p>}
    {semMarca.map(([chave,{nota}])=><div key={chave} className="bb-nota-item bb-nota-sem-marca">
      <p role="status">Este destaque não está mais no caderno. {nota?"Copie a nota antes de sair.":"A nota pendente está vazia."}</p>
      {nota&&<textarea readOnly rows={2} aria-label="Nota não salva" value={nota}/>}
      <p className="bb-nota-item__acoes"><button type="button" onClick={()=>descartar(chave)}>Descartar nota</button></p>
    </div>)}
    {todos.length===0?<div className="bb-vazio">
      <Retrato cena="descanso" src={tataLivros} alt="" width={140} height={105} decoding="async" loading="lazy"/>
      <strong>{desfazer?"Último destaque removido.":"Seu caderno ainda está em branco."}</strong>
      {botaoDesfazer}
      <p>Abra um resumo, selecione um trecho e escolha uma cor. Para anotar, toque em Nota.</p>
      <a className="bb-botao-ler" href={linkPublico("resumos")}>Escolher um resumo</a>
    </div>:<>
      <div className="bb-caderno__filtros">
        <label className="bb-caderno__busca"><Search size={18}/><input ref={buscaRef} type="search" aria-label="Buscar nos destaques e notas" placeholder="Buscar nos destaques e notas" value={busca} onChange={e=>buscar(e.target.value)}/></label>
        <label className="bb-campo"><span>Área</span><select value={area} onChange={e=>escolher(e.target.value)}><option value="">Todas</option>{areas.map(a=><option key={a}>{a}</option>)}</select></label>
        <label className="bb-campo"><span>Ordem</span><select value={ordem} onChange={e=>ordenar(e.target.value as typeof ordem)}><option value="resumo">Por resumo</option><option value="recentes">Mais recentes</option></select></label>
        <div className="bb-progresso" role="group" aria-label="Filtrar destaques">
          <button type="button" aria-pressed={!so} onClick={()=>filtrar("")}>Todos</button>
          <button type="button" aria-pressed={so==="notas"} onClick={()=>filtrar(so==="notas"?"":"notas")}>Com nota</button>
          <button type="button" aria-pressed={so==="favoritos"} onClick={()=>filtrar(so==="favoritos"?"":"favoritos")}>Favoritos</button>
          {cores.filter(c=>todos.some(i=>i.marca.cor===c)).map(c=><button key={c} type="button" className="bb-cor" data-cor={c} aria-pressed={cor===c} aria-label={NOME_COR[c]} title={NOME_COR[c]} onClick={()=>colorir(cor===c?"":c)}/>)}
        </div>
      </div>
      <p className="bb-achados" role="status"><b>{itens.length}</b> de {todos.length} {botaoDesfazer}</p>
      {!itens.length&&<p className="bb-caderno__nada">Nenhum destaque com esses filtros.</p>}
      <ul className="bb-notas">{itens.map(i=><li key={chaveNota(i)} className="bb-nota-item" data-cor={i.marca.cor} style={{"--capa":i.livro.cor} as CSSProperties}>
        <p className="bb-nota-item__onde"><a onClick={e=>prepararVolta(e,i,true)} href={link(i.livro,i.marca.ancora.trechos[0].bloco)}>{i.livro.titulo}</a><span>{i.secao}</span></p>
        <blockquote><span>{i.texto}</span></blockquote>
        <textarea ref={el=>{if(el)campos.current.set(chaveNota(i),el);else campos.current.delete(chaveNota(i))}}
          rows={i.marca.nota?2:1} aria-label="Nota" placeholder="Escrever uma nota" value={notaVisivel(i)} onChange={e=>mudar(i,{nota:e.target.value})}/>
        {avisoDaNota(i)}
        <p className="bb-nota-item__acoes">
          <button type="button" aria-pressed={!!i.marca.favorita} onClick={()=>mudar(i,{favorita:!i.marca.favorita})}><Star size={15} fill={i.marca.favorita?"currentColor":"none"}/> {i.marca.favorita?"Favorito":"Favoritar"}</button>
          <a onClick={e=>prepararVolta(e,i)} href={link(i.livro,i.marca.ancora.trechos[0].bloco)}>Abrir no resumo <ChevronRight size={14}/></a>
          <button type="button" onClick={()=>mudar(i,null)} aria-label="Remover o destaque"><Trash2 size={15}/> Remover</button>
        </p>
      </li>)}</ul>
    </>}

    {atual&&<div className="bb-fundo bb-fundo--meio" onClick={e=>{if(e.target===e.currentTarget)revisar(-1)}}>
      <div className="bb-revisao" ref={modal} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Revisar em sequência" data-cor={atual.marca.cor}
        onKeyDown={e=>{if(e.key==="Escape")revisar(-1);else if(e.key==="ArrowRight")revisar(Math.min(itens.length-1,revisao+1));else if(e.key==="ArrowLeft")revisar(Math.max(0,revisao-1))}}>
        <p className="bb-revisao__conta">{revisao+1} de {itens.length} · {atual.livro.titulo} · {atual.secao}</p>
        <blockquote><span>{atual.texto}</span></blockquote>
        {notaVisivel(atual).trim()&&<p className="bb-revisao__nota">{notaVisivel(atual)}</p>}
        {rascunhos.has(chaveNota(atual))&&<p role="status">Nota não salva neste navegador.</p>}
        <div className="bb-revisao__acoes">
          <button type="button" className="bb-botao-linha" disabled={revisao<=0} onClick={()=>revisar(revisao-1)}><ChevronLeft size={16}/> Anterior</button>
          <a className="bb-botao-texto" onClick={e=>prepararVolta(e,atual)} href={link(atual.livro,atual.marca.ancora.trechos[0].bloco)}>Abrir no resumo</a>
          {revisao<itens.length-1?<button type="button" className="bb-botao-ler" onClick={()=>revisar(revisao+1)}>Próximo <ChevronRight size={16}/></button>
            :<button type="button" className="bb-botao-ler" onClick={()=>revisar(-1)}>Concluir</button>}
        </div>
      </div>
    </div>}
  </section>;
}
