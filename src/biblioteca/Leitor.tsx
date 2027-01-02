import {linkPublico} from "../rota";
import {pontoDeVolta,restaurar,voltar} from "./volta";
import {Editor as EditorCartao} from "../flashcards/Editor";
import {usarFocoModal} from "../componentes/usarFocoModal";
import {idDeLeitura,urlLongo} from "./dados";
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {
  ArrowRight,Bookmark,BookOpen,Check,ChevronLeft,ChevronRight,ChevronUp,ChevronDown,CircleHelp,Eye,EyeOff,Flag,List,Maximize,Minimize,
  NotebookPen,PencilLine,Search,Star,StickyNote,Target,Trash2,X,
} from "lucide-react";
import {useTurma} from "../componentes/Turma";
import {gravar,ler} from "../treino/historico";
import {organizarSecoes} from "./leitor/citacoes";
import {Lista,PainelQuestoes,usarQuestoes} from "./leitor/Questoes";
import {BlocoEditorial} from "./leitor/BlocoEditorial";
import {criarAncora,resolverAncora,type EstadoAncora,type TrechoAncora} from "./leitor/ancoras";
import {buscar,cores,mapear,pintar,type Mapa,type Marca} from "./leitor/texto";
import {areaDoCatalogo,SELO_ANTIGO,gruposDaEstante,chaveMarcas,leituraDe,lerLeituras,lerMarcas,praticar,questoesDoResumo,separarQuestoes,semMovimento,linkResumo,urlResumo,usarEstante,usarLigacoes,type Livro,type FichaLivro} from "./dados";
import {Guia,type PassoGuia} from "./Guia";
import {Referencias} from "./Referencias";
import {previaDe} from "./porta";
import {CorteConta,PortaoConta} from "../componentes/ConviteConta";
import {LIMITES} from "../treino/cota";
import {usarSituacao} from "../treino/situacaoConta";
import "./leitor.css";

/**
 * O leitor de resumos, na estrutura do leitor de e-book do Orto Questões: tela inteira, barra com índice, busca,
 * marcador, notas e aparência, rolagem ou páginas, grifo por seleção, nota na margem e retomada do ponto de parada.
 * Os grifos continuam em ped:leitor:v1:<id> (mesmo formato) e são pintados sobre o texto, sem mexer nele.
 */
type Tema="claro"|"sepia"|"noite";
type Visual={fonte:number;largura:number;espaco:number;tema:string;modo:"rolagem"|"paginas";familia:"livro"|"moderna";justificar:boolean};
type Painel=""|"indice"|"busca"|"notas"|"aparencia";
type Resolvida=Marca&{estado:EstadoAncora;trechos:TrechoAncora[]};
type Aviso={texto:string;rotulo?:string;acao?:()=>void};

const CHAVE_VISUAL="ped:leitor:visual:v2",VISUAL_ANTIGO="ped:leitor:visual:v1";
const NOME_COR:Record<string,string>={amarelo:"Amarelo",verde:"Verde",azul:"Azul",rosa:"Rosa",lilas:"Lilás"};
const ESPACOS=[["Justo",1.45],["Normal",1.7],["Amplo",1.95]] as const;
const LARGURAS=[["Estreita",560],["Média",680],["Larga",820]] as const;
const maisPerto=(v:number,lista:readonly (readonly [string,number])[])=>lista.reduce((a,b)=>Math.abs(b[1]-v)<Math.abs(a[1]-v)?b:a)[1];
const ATALHOS=[["/","Buscar no texto"],["I","Índice"],["N","Notas e destaques"],["A","Aparência"],["M","Marcar a página"],["F","Modo concentração"],["T","Tela cheia"],["← →","Página anterior e próxima"],["Esc","Fechar o painel"]];

const PASSOS:PassoGuia[]=[
  {titulo:"O leitor de resumos",texto:"Aqui a leitura ocupa a tela toda. Em um minuto você conhece as ferramentas."},
  {alvo:'[data-guia="lr-indice"]',titulo:"Índice",texto:"Pule para qualquer parte do resumo. A parte em que você está fica marcada."},
  {alvo:'[data-guia="lr-busca"]',titulo:"Busca no texto",texto:"Ache uma palavra dentro do resumo e passe pelos resultados com Enter."},
  {alvo:'[data-guia="lr-marcar"]',titulo:"Marcar a página",texto:"Deixe um marcador no ponto em que está. Ele aparece em Notas."},
  {alvo:'[data-guia="lr-notas"]',titulo:"Grifos e notas",texto:"Selecione um trecho para grifar com uma cor ou escrever uma nota. Tudo fica neste navegador e também em Meu caderno."},
  {alvo:'[data-guia="lr-aparencia"]',titulo:"Aparência",texto:"Tema, tamanho da letra, espaço, largura, e leitura por rolagem ou por páginas. As preferências ficam salvas."},
];

function lerVisual(escuro:boolean):Visual{
  // Padrão de leitura escolhido pelo Tales em 23/12/2026: coluna larga, letra de 19 a 20, entrelinha normal, justificado,
  // em rolagem. Quem já tinha ajustes começa do padrão novo e conserva só o tema e a família da letra.
  const antigo=ler<Partial<Visual>|null>(VISUAL_ANTIGO,null)??{};
  const s=ler<Partial<Visual>|null>(CHAVE_VISUAL,null)??{tema:antigo.tema,familia:antigo.familia};
  const letra=typeof window!=="undefined"&&window.innerWidth>=900?20:19;
  const num=(v:unknown,min:number,max:number,padrao:number)=>typeof v==="number"&&v>=min&&v<=max?v:padrao;
  return {
    fonte:num(s.fonte,14,28,letra),largura:num(s.largura,400,1000,820),espaco:num(s.espaco,1.2,2.4,1.7),
    // "site" era o padrão antigo: segue o tema do site. Sem preferência salva, o papel é sépia de dia e escuro à noite.
    tema:s.tema==="claro"||s.tema==="sepia"||s.tema==="noite"?s.tema:s.tema==="site"?(escuro?"noite":"claro"):(escuro?"noite":"sepia"),
    modo:s.modo==="paginas"?"paginas":"rolagem",familia:s.familia==="moderna"?"moderna":"livro",justificar:s.justificar!==false,
  };
}
const trecho=(m:{ancora:Marca["ancora"]},max=140)=>{const t=m.ancora.trechos.map(x=>x.exato).join(" ").replace(/\s+/g," ").trim();return t.length>max?t.slice(0,max).trimEnd()+"…":t};

export function Leitor({livro,livros,blocoInicial}:{livro:Livro;livros:FichaLivro[];blocoInicial:string|null}){
  const chave=idDeLeitura(livro);
  const longo=!livro.versao&&livros.some(l=>l.id===livro.id&&l.aprofundamento);
  const {escuro}=useTurma();
  const est=usarEstante();
  // Na prévia, o livro já vem cortado (porta.ts): a leitura para em até 35% e o convite fica no lugar do resto.
  const previa=previaDe(livro),semConta=usarSituacao()!=="ativa",[portao,abrirPortao]=useState(false);
  const todas=usarLigacoes(),ligacoes=previa?null:todas;
  const [visual,definirVisual]=useState(()=>lerVisual(escuro));
  const [marcas,definirMarcas]=useState(()=>previa&&semConta?[]:lerMarcas(chave));
  const [falha,avisarFalha]=useState(false);
  const [mapa,definirMapa]=useState<Mapa|null>(null);
  const [painel,abrirPainel]=useState<Painel>("");
  const [foco,focar]=useState(false);
  const [cheia,definirCheia]=useState(false);
  const [pos,definirPos]=useState({bloco:"",pct:0,pagina:0,paginas:1});
  const [trechoCartao,usarTrecho]=useState("");
  const [selecao,selecionar]=useState<{ancora:Marca["ancora"];x:number;y:number;abaixo:boolean}|null>(null);
  const [cartao,abrirCartao]=useState<{id:string;x:number;y:number}|null>(null);
  const [aviso,avisar]=useState<Aviso|null>(null);
  const [termo,buscarPor]=useState("");
  const [nBusca,irBusca]=useState(0);
  const [filtroCor,filtrarCor]=useState("");
  const [guia,definirGuia]=useState(false);
  const [praticando,definirPraticando]=useState(false);
  const raiz=useRef<HTMLDivElement>(null),rolagem=useRef<HTMLDivElement>(null),artigo=useRef<HTMLElement>(null);
  const ultimaCor=useRef(ler<string>("ped:livros:cor","amarelo"));
  const posRef=useRef({bloco:"",fracao:0,pct:0});
  const concluiu=useRef(false);
  const paginado=visual.modo==="paginas";
  const lido=est.lidos.includes(chave),favorito=est.favoritos.includes(livro.id);
  const {provas,simulados}=useMemo(()=>separarQuestoes(questoesDoResumo(ligacoes,livro)),[ligacoes,livro]);
  const ordenados=useMemo(()=>gruposDaEstante(livros).flatMap(a=>a.itens),[livros]);
  const proximo=ordenados[ordenados.findIndex(l=>l.id===livro.id)+1];
  const estudo=usarQuestoes();
  const secoes=useMemo(()=>organizarSecoes(livro,estudo.banco),[livro,estudo.banco]);
  const blocosEditoriais=useMemo(()=>livro.blocos.map(b=>
    <BlocoEditorial key={b.id} bloco={b} acoes={{abrir:estudo.abrir,existe:id=>estudo.banco.has(id),citar:secoes.porBloco.get(b.id)!}}/>
  ),[livro,secoes,estudo.abrir,estudo.banco]);
  const chaveConvite=chaveMarcas(livro.id)+":sem-convite";
  const [dispensado,dispensar]=useState(()=>ler(chaveConvite,false));
  const progresso=(id:string,lida:boolean)=>{
    const ids=secoes.indice.get(id)??[];
    const falta=ids.some(i=>!estudo.respostas.has(i));
    return [lida?"Lida":"Não lida",ids.length?(falta?"Há questões por responder":"Todas respondidas"):""].filter(Boolean).join(" · ");
  };
  const partes=useMemo(()=>livro.secoes.filter(s=>s.nivel===2),[livro]);

  // ── Tela inteira sobre o site: o resto da página fica inerte enquanto o leitor está aberto ──
  useEffect(()=>{
    const app=document.getElementById("raiz"),html=document.documentElement;
    const antes=html.style.overflow;
    html.style.overflow="hidden";app?.setAttribute("inert","");
    gravar("ped:livros:ultimo",{id:livro.id,titulo:livro.titulo});
    const tela=()=>definirCheia(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",tela);
    return ()=>{html.style.overflow=antes;app?.removeAttribute("inert");document.removeEventListener("fullscreenchange",tela);if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})};
  },[livro.id,livro.titulo]);
  useLayoutEffect(()=>{if(artigo.current)definirMapa(mapear(artigo.current))},[livro.id,secoes]);
  useEffect(()=>{if(!aviso)return;const t=window.setTimeout(()=>avisar(null),7000);return ()=>window.clearTimeout(t)},[aviso]);

  const ajustar=(m:Partial<Visual>)=>{const novo={...visual,...m};definirVisual(novo);avisarFalha(!gravar(CHAVE_VISUAL,novo))};
  // Relê antes de cada edição, inclusive ao desfazer. Só reaplica operações
  // ainda não gravadas, sem restaurar a lista antiga de outra aba.
  type Mudanca={nova?:Marca;indice?:number;campos?:Partial<Marca>}|null;
  const pendentes=useRef(new Map<string,Mudanca>());
  const [falhaMarcas,avisarMarcas]=useState(false);
  const atuais=useCallback(()=>{
    const lista=lerMarcas(chave);
    for(const [id,m] of pendentes.current){
      const i=lista.findIndex(x=>x.id===id);
      if(!m){if(i>=0)lista.splice(i,1);continue}
      if(i<0&&m.nova)lista.splice(m.indice??lista.length,0,{...m.nova,...m.campos});
      if(i>=0&&m.campos)lista[i]={...lista[i],...m.campos};
    }
    return lista;
  },[chave]);
  useEffect(()=>{
    if(previa&&semConta)return;
    const sincronizar=(e:StorageEvent)=>{
      if(e.storageArea===localStorage&&(!e.key||e.key===chaveMarcas(chave)))definirMarcas(atuais());
    };
    window.addEventListener("storage",sincronizar);
    return ()=>window.removeEventListener("storage",sincronizar);
  },[atuais,chave,previa,semConta]);
  const salvarMarcas=(id:string,m:Mudanca)=>{
    if(previa&&semConta){abrirPortao(true);return}
    const anterior=pendentes.current.get(id);
    pendentes.current.set(id,m?.campos?{...anterior,campos:{...anterior?.campos,...m.campos}}:m);
    const lista=atuais();
    definirMarcas(lista);
    const ok=gravar(chaveMarcas(chave),lista);
    if(ok)pendentes.current.clear();
    avisarMarcas(!ok);
  };

  // ── Grifos: âncoras resolvidas e pintadas por cima do texto ──
  const resolvidas=useMemo<Resolvida[]>(()=>mapa?marcas.map(m=>({...m,...resolverAncora(m.ancora,mapa.ordem,mapa.textos)}))
    // Na prévia, o destaque da parte fechada não aparece, mas continua guardado.
    .filter(m=>!previa||m.estado!=="orfa"):[],[marcas,mapa]);
  const destaques=resolvidas.filter(m=>!m.marcador),marcadores=resolvidas.filter(m=>m.marcador);
  useEffect(()=>{
    if(!mapa)return;
    const limpar=cores.map(cor=>pintar(cor,resolvidas.filter(m=>m.cor===cor&&!m.marcador&&m.estado!=="orfa").flatMap(m=>m.trechos.map(mapa.faixa))));
    return ()=>limpar.forEach(f=>f?.());
  },[resolvidas,mapa]);
  const comNota=useMemo(()=>{const r=new Map<string,Resolvida>();for(const m of destaques)if(m.nota.trim()&&m.estado!=="orfa"&&!r.has(m.trechos[0].bloco))r.set(m.trechos[0].bloco,m);return r},[destaques]); // eslint-disable-line react-hooks/exhaustive-deps
  const marcados=useMemo(()=>new Set(resolvidas.filter(m=>m.marcador&&m.estado!=="orfa").map(m=>m.trechos[0].bloco)),[resolvidas]);

  // Ao voltar à coluna, o primeiro bloco pode ser outro. Um marcador já
  // visível na página deve continuar disponível para remoção.
  const [marcadorDaPagina,indicarMarcador]=useState("");
  useLayoutEffect(()=>{
    const sc=rolagem.current;
    if(!sc||!mapa||!paginado||marcados.has(pos.bloco)){
      indicarMarcador("");
      return;
    }
    const caixa=sc.getBoundingClientRect();
    const alvo=[...marcados].find(id=>{
      const r=mapa.blocos.get(id)?.getClientRects()[0];
      return r&&r.left>=caixa.left-2&&r.left<caixa.right-2;
    });
    indicarMarcador(alvo??"");
  },[mapa,paginado,marcados,pos,visual]);
  const blocoMarcado=marcados.has(pos.bloco)?pos.bloco:marcadorDaPagina;

  // ── Busca no texto ──
  const achados=useMemo(()=>mapa?buscar(mapa.textos,termo):[],[mapa,termo]);
  useEffect(()=>{
    if(!mapa||painel!=="busca")return;
    const a=pintar("busca",achados.map(mapa.faixa)),b=pintar("ativa",achados[nBusca]?[mapa.faixa(achados[nBusca])]:[]);
    return ()=>{a?.();b?.()};
  },[achados,nBusca,mapa,painel]);

  // ── Posição: bloco e fração dentro dele, nunca pixels ──
  const medir=useCallback(()=>{
    const sc=rolagem.current;
    if(!sc||!mapa)return;
    const caixa=sc.getBoundingClientRect();
    let bloco="",fracao=0,pct=0,pagina=0,paginas=1;
    if(paginado){
      if(sc.scrollTop)sc.scrollTop=0;
      const passo=sc.clientWidth||1;
      paginas=Math.max(1,Math.ceil((sc.scrollWidth-2)/passo));
      pagina=Math.min(paginas-1,Math.round(sc.scrollLeft/passo));
      pct=paginas>1?pagina/(paginas-1)*100:100;
      // Uma mudança de largura pode revelar blocos anteriores na mesma página.
      // Conserve o destino enquanto ele continua visível, inclusive ao girar de volta.
      const visivel=(el:Element)=>[...el.getClientRects()].some(r=>r.left>=caixa.left-2&&r.left<caixa.right-2&&r.bottom>caixa.top&&r.top<caixa.bottom);
      const anterior=mapa.blocos.get(posRef.current.bloco);
      if(anterior&&visivel(anterior))bloco=posRef.current.bloco;
      else for(const [id,el] of mapa.blocos){
        if(visivel(el)){bloco=id;break}
      }
    }else{
      const sobra=sc.scrollHeight-sc.clientHeight;
      pct=sobra>4?Math.min(100,sc.scrollTop/sobra*100):100;
      const linha=caixa.top+Math.min(120,caixa.height*.25);
      for(const [id,el] of mapa.blocos){
        const r=el.getBoundingClientRect();
        if(r.bottom>linha){bloco=id;fracao=r.height?Math.max(0,Math.min(1,(linha-r.top)/r.height)):0;break}
      }
    }
    if(previa)pct*=previa.fracao;
    if(!bloco)bloco=mapa.ordem[pct>50?mapa.ordem.length-1:0]??"";
    posRef.current={bloco,fracao,pct};
    definirPos(p=>p.bloco===bloco&&Math.round(p.pct)===Math.round(pct)&&p.pagina===pagina&&p.paginas===paginas?p:{bloco,pct,pagina,paginas});
  },[mapa,paginado]);

  const irPara=useCallback((bloco:string,fracao=0,suave=false)=>{
    const sc=rolagem.current,el=mapa?.blocos.get(bloco);
    if(!sc||!el)return false;
    const caixa=sc.getBoundingClientRect(),comportamento=suave&&!semMovimento()?"smooth":"auto";
    if(paginado){
      posRef.current.bloco=bloco;
      const r=el.getClientRects()[0]??el.getBoundingClientRect();
      const passo=sc.clientWidth||1;
      sc.scrollTo({left:Math.max(0,Math.floor((r.left-caixa.left+sc.scrollLeft+2)/passo))*passo,behavior:comportamento});
    }else{
      const r=el.getBoundingClientRect();
      sc.scrollTo({top:Math.max(0,r.top-caixa.top+sc.scrollTop+fracao*r.height-Math.min(120,caixa.height*.25)+2),behavior:comportamento});
    }
    return true;
  },[mapa,paginado]);
  const irTrecho=(t:TrechoAncora)=>{
    const sc=rolagem.current,r=mapa?.faixa(t)?.getClientRects()[0];
    if(!sc||!r){irPara(t.bloco);return}
    const caixa=sc.getBoundingClientRect();
    if(paginado){const passo=sc.clientWidth||1;sc.scrollTo({left:Math.max(0,Math.floor((r.left-caixa.left+sc.scrollLeft+2)/passo))*passo})}
    else if(r.top<caixa.top+70||r.bottom>caixa.bottom-90)sc.scrollTo({top:Math.max(0,r.top-caixa.top+sc.scrollTop-caixa.height*.35)});
  };
  const virar=useCallback((lado:number)=>{
    const sc=rolagem.current;
    if(!sc)return;
    if(paginado){const passo=sc.clientWidth||1;sc.scrollTo({left:Math.max(0,Math.round(sc.scrollLeft/passo)+lado)*passo,behavior:semMovimento()?"auto":"smooth"})}
    else sc.scrollBy({top:lado*sc.clientHeight*.85,behavior:semMovimento()?"auto":"smooth"});
  },[paginado]);

  const ajustarPaginas=useRef(()=>{});
  // No modo de páginas, cada coluna tem a largura da janela de leitura; a medida muda com a tela e com a largura escolhida.
  useLayoutEffect(()=>{
    const sc=rolagem.current,art=artigo.current;
    if(!sc||!art)return;
    // A última página precisa caber inteira na janela: o artigo ganha a largura exata de n páginas.
    const aplicar=()=>{
      art.style.minWidth="";
      if(!paginado){art.style.removeProperty("--lr-passo");return}
      const passo=sc.clientWidth||1;
      art.style.setProperty("--lr-passo",passo+"px");
      art.style.minWidth=Math.max(1,Math.ceil((sc.scrollWidth-2)/passo))*passo+"px";
    };
    ajustarPaginas.current=aplicar;
    aplicar();
    if(typeof ResizeObserver==="undefined")return;
    let largura=sc.clientWidth,altura=sc.clientHeight;
    const ro=new ResizeObserver(()=>{
      if(sc.clientWidth===largura&&sc.clientHeight===altura)return;
      largura=sc.clientWidth;altura=sc.clientHeight;
      const {bloco,fracao}=posRef.current;
      aplicar();
      requestAnimationFrame(()=>{if(bloco)irPara(bloco,fracao);medir()});
    });
    ro.observe(sc);
    return ()=>ro.disconnect();
  },[paginado,irPara,medir]);

  // As letras chegam depois da primeira pintura e mudam a paginação.
  useEffect(()=>{let vivo=true;document.fonts?.ready.then(()=>{if(vivo){ajustarPaginas.current();medir()}});return ()=>{vivo=false}},[medir]);
  // Ao abrir: o trecho pedido no endereço, ou o ponto em que a pessoa parou.
  const aberto=useRef(false);
  useEffect(()=>{
    if(!mapa||aberto.current)return;
    const quadro=requestAnimationFrame(()=>{
      aberto.current=true;
      const salva=leituraDe(livro,est.leituras,est.lidos);
      const ponto=pontoDeVolta(chave);
      if(ponto&&rolagem.current)restaurar(ponto,rolagem.current,true);
      else if(blocoInicial&&(irPara(blocoInicial)||previa&&irPara(mapa.ordem[mapa.ordem.length-1]))){/* veio do índice da ficha ou da busca; parte fechada: onde a prévia termina */}
      else if(salva?.bloco&&!salva.concluidoEm&&salva.bloco!==mapa.ordem[0]&&irPara(salva.bloco,salva.fracao))
        avisar({texto:"Continuando de onde você parou.",rotulo:"Ir ao início",acao:()=>rolagem.current?.scrollTo({top:0,left:0})});
      concluiu.current=!!salva?.concluidoEm;
      medir();
    });
    return ()=>cancelAnimationFrame(quadro);
  },[mapa]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mudou a aparência: o texto reflui, a posição (bloco e fração) continua a mesma.
  // Na rolagem, o índice tardio não deve alinhar o primeiro bloco à força
  // enquanto a capa ainda está visível. Só as colunas precisam ser repaginadas.
  const secoesPaginadas=paginado?secoes:null;
  const primeira=useRef(true);
  useLayoutEffect(()=>{
    if(primeira.current){primeira.current=false;return}
    const {bloco,fracao,pct}=posRef.current;
    ajustarPaginas.current();
    const quadro=requestAnimationFrame(()=>{if(bloco&&pct>0)irPara(bloco,fracao);medir()});
    return ()=>cancelAnimationFrame(quadro);
  },[visual.fonte,visual.espaco,visual.largura,visual.familia,visual.justificar,visual.modo,foco,secoesPaginadas,dispensado]); // eslint-disable-line react-hooks/exhaustive-deps

  // Grava a posição (com folga) enquanto lê, e ao sair.
  const gravarPos=useRef(()=>{});
  const posicaoProcessada=useRef("");
  const blocoExterno=useRef("");
  const identificarPosicao=useCallback(()=>{
    const {bloco,fracao,pct}=posRef.current;
    return JSON.stringify([chave,bloco,fracao,Math.round(pct)]);
  },[chave]);
  useEffect(()=>{
    // Uma outra aba pode gravar entre a última rolagem e o fim dos 900 ms.
    // Ignorar apenas essa posição, sem impedir a próxima rolagem deliberada.
    const externa=(e:StorageEvent)=>{
      if(e.key==="ped:livros:leituras"){
        try{
          const antes=JSON.parse(e.oldValue??"null")?.[chave];
          const depois=JSON.parse(e.newValue??"null")?.[chave];
          if(JSON.stringify(antes)===JSON.stringify(depois))return;
        }catch{return}
      }else if(e.key!==null&&e.key!==chaveMarcas(chave)+":pos")return;
      if(e.storageArea!==localStorage)return;
      blocoExterno.current=posRef.current.bloco;
      posicaoProcessada.current=identificarPosicao();
    };
    // O carregamento da fonte pode mudar a fração sem o leitor ter rolado.
    // Para blocos longos, a próxima interação libera também o avanço dentro do bloco.
    const retomar=()=>{
      if(!blocoExterno.current)return;
      blocoExterno.current="";
      posicaoProcessada.current=identificarPosicao();
    };
    const eventos=["wheel","pointerdown","keydown","touchstart"] as const;
    const container=raiz.current;
    for(const nome of eventos)container?.addEventListener(nome,retomar,{capture:true,passive:true});
    window.addEventListener("storage",externa);
    return ()=>{
      window.removeEventListener("storage",externa);
      for(const nome of eventos)container?.removeEventListener(nome,retomar,true);
    };
  },[chave,identificarPosicao]);
  gravarPos.current=()=>{
    const {bloco,fracao,pct}=posRef.current;
    if(!bloco)return;
    // O histórico pode restaurar a mesma página depois que outra aba avançou.
    // Só voltar a gravar se houve movimento ou se a tentativa anterior falhou.
    const posicao=identificarPosicao();
    if(blocoExterno.current===bloco||posicaoProcessada.current===posicao)return;
    blocoExterno.current="";
    const chavePosicao=chaveMarcas(chave)+":pos";
    if(previa){
      // A prévia não pode substituir o ponto da leitura integral ao sair.
      // Consultar de novo porque outra aba pode ter avançado desde a abertura.
      const salva=lerLeituras()[chave];
      const anterior=salva?.bloco||ler<string>(chavePosicao,"");
      if(anterior&&/^b\d+$/.test(anterior)&&(
        !livro.blocos.some(b=>b.id===anterior)||
        (anterior===previa.continuar&&salva?.progresso>Math.round(previa.fracao*100))
      ))return;
    }
    const salva=gravar(chavePosicao,bloco);
    const detalhada=est.salvarLeitura(chave,{bloco,fracao,progresso:Math.round(pct)});
    posicaoProcessada.current=salva&&detalhada?posicao:"";
  };
  useEffect(()=>{
    if(!pos.bloco)return;
    const t=window.setTimeout(()=>gravarPos.current(),900);
    return ()=>window.clearTimeout(t);
  },[pos.bloco,Math.round(pos.pct/2)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{
    const sair=()=>gravarPos.current();
    window.addEventListener("pagehide",sair);
    return ()=>{window.removeEventListener("pagehide",sair);sair()};
  },[]);
  // Chegou ao fim: o resumo entra nos lidos (dá para desmarcar no cartão final).
  useEffect(()=>{
    if(pos.pct<99||concluiu.current||!pos.bloco||!aberto.current)return;
    concluiu.current=true;
    if(!est.lidos.includes(chave)){est.alternar("lidos",chave,true);est.salvarLeitura(chave,{progresso:100,concluidoEm:Date.now()})}
  },[pos.pct,pos.bloco]); // eslint-disable-line react-hooks/exhaustive-deps
  const alternarLido=()=>{
    concluiu.current=true;
    if(lido){est.alternar("lidos",chave,false);est.salvarLeitura(chave,{concluidoEm:undefined,progresso:Math.min(95,Math.round(pos.pct))},true)}
    else{est.alternar("lidos",chave,true);est.salvarLeitura(chave,{progresso:100,concluidoEm:Date.now()})}
  };

  // ── Seleção: o menu de cores aparece junto do trecho ──
  useEffect(()=>{
    if(!mapa)return;
    let t=0;
    const ler=()=>{
      const s=window.getSelection();
      if(!s||s.isCollapsed||!s.rangeCount||!artigo.current?.contains(s.anchorNode)){selecionar(null);return}
      const ancora=mapa.selecionar(chave);
      if(!ancora||!ancora.trechos.some(x=>x.exato.trim())){selecionar(null);return}
      const r=s.getRangeAt(0).getBoundingClientRect();
      const toque=matchMedia("(pointer: coarse)").matches;
      const abaixo=toque||r.top<130;
      selecionar({ancora,x:Math.max(0,Math.min(window.innerWidth,r.left+r.width/2)),y:abaixo?Math.min(window.innerHeight-70,r.bottom+(toque?34:10)):r.top-10,abaixo});
    };
    const mudou=()=>{window.clearTimeout(t);t=window.setTimeout(ler,220)};
    document.addEventListener("selectionchange",mudou);
    return ()=>{document.removeEventListener("selectionchange",mudou);window.clearTimeout(t)};
  },[mapa,livro.id]);

  const criar=(cor:string,comNota:boolean)=>{
    if(!selecao)return;
    if(previa&&semConta){window.getSelection()?.removeAllRanges();selecionar(null);abrirPortao(true);return}
    const nova:Marca={id:crypto.randomUUID(),ancora:selecao.ancora,cor,nota:"",criadaEm:Date.now()};
    salvarMarcas(nova.id,{nova});
    ultimaCor.current=cor;gravar("ped:livros:cor",cor);
    const {x,y}=selecao;
    window.getSelection()?.removeAllRanges();selecionar(null);
    if(comNota)abrirCartao({id:nova.id,x,y});
    else avisar({texto:"Trecho destacado.",rotulo:"Desfazer",acao:()=>salvarMarcas(nova.id,null)});
  };
  const mudar=(id:string,m:Partial<Marca>)=>salvarMarcas(id,{campos:m});
  const remover=(id:string)=>{
    const lista=atuais(),indice=lista.findIndex(m=>m.id===id),era=lista[indice];
    if(!era){definirMarcas(lista);abrirCartao(null);return}
    salvarMarcas(id,null);abrirCartao(null);
    avisar({texto:era?.marcador?"Marcador removido.":"Destaque removido.",rotulo:"Desfazer",acao:()=>salvarMarcas(id,{nova:era,indice})});
  };
  const marcarPagina=()=>{
    if(previa&&semConta){abrirPortao(true);return}
    if(!mapa||!pos.bloco)return;
    const existente=marcadores.find(m=>m.estado!=="orfa"&&m.trechos[0].bloco===blocoMarcado);
    if(existente){remover(existente.id);return}
    const texto=mapa.textos.get(pos.bloco)??"";
    const ancora=criarAncora(chave,1,mapa.ordem,mapa.textos,{bloco:pos.bloco,offset:0},{bloco:pos.bloco,offset:Math.min(90,texto.length)});
    if(!ancora)return;
    const nova:Marca={id:crypto.randomUUID(),ancora,cor:"amarelo",nota:"",marcador:true,criadaEm:Date.now()};
    salvarMarcas(nova.id,{nova});
    avisar({texto:"Página marcada. Ela fica em Notas.",rotulo:"Desfazer",acao:()=>salvarMarcas(nova.id,null)});
  };

  // Toque em um grifo abre o cartão dele; no modo de páginas, toque nas bordas vira a página.
  const tocar=(e:React.MouseEvent)=>{
    if(!mapa||!window.getSelection()?.isCollapsed)return;
    if((e.target as HTMLElement).closest("a,button,input,textarea,summary"))return;
    const d=document as Document&{caretPositionFromPoint?:(x:number,y:number)=>{offsetNode:Node;offset:number}|null;caretRangeFromPoint?:(x:number,y:number)=>Range|null};
    let no:Node|null=null,n=0;
    const p=d.caretPositionFromPoint?.(e.clientX,e.clientY);
    if(p){no=p.offsetNode;n=p.offset}
    else{const r=d.caretRangeFromPoint?.(e.clientX,e.clientY);if(r){no=r.startContainer;n=r.startOffset}}
    const ponto=no?mapa.ponta(no,n):null;
    const dentro=(t:TrechoAncora)=>[...(mapa.faixa(t)?.getClientRects()??[])].some(r=>e.clientX>=r.left-2&&e.clientX<=r.right+2&&e.clientY>=r.top-2&&e.clientY<=r.bottom+2);
    const alvo=ponto&&destaques.find(m=>m.estado!=="orfa"&&m.trechos.some(t=>t.bloco===ponto.bloco&&ponto.offset>=t.inicio&&ponto.offset<=t.fim&&dentro(t)));
    if(alvo){abrirCartao({id:alvo.id,x:e.clientX,y:e.clientY});return}
    if(cartao){abrirCartao(null);return}
    if(paginado&&rolagem.current){
      const c=rolagem.current.getBoundingClientRect(),x=(e.clientX-c.left)/c.width;
      if(x<.16)virar(-1);else if(x>.84)virar(1);
    }
  };
  const toque=useRef<{x:number;y:number}|null>(null);

  // ── Teclado ──
  const alternarPainel=(p:Painel)=>{abrirPainel(a=>a===p?"":p);abrirCartao(null)};
  const telaCheia=()=>{if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});else raiz.current?.requestFullscreen?.().catch(()=>{})};
  const teclas=useRef((_:KeyboardEvent)=>{});
  teclas.current=e=>{
    if(guia||portao||trechoCartao||estudo.fila.length)return;
    const alvo=e.target as HTMLElement|null;
    const emCampo=!!alvo&&(/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)||alvo.isContentEditable);
    if(e.key==="Escape"){
      if(cartao)abrirCartao(null);else if(selecao){window.getSelection()?.removeAllRanges();selecionar(null)}
      else if(painel)abrirPainel("");else if(foco)focar(false);
      else return;
      e.preventDefault();return;
    }
    if(e.key===" "&&alvo?.closest("button,summary"))return;
    if(emCampo||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.key.toLowerCase();
    if(k==="/"){e.preventDefault();abrirPainel("busca")}
    else if(k==="i")alternarPainel("indice");
    else if(k==="n")alternarPainel("notas");
    else if(k==="a")alternarPainel("aparencia");
    else if(k==="m")marcarPagina();
    else if(k==="f")focar(v=>!v);
    else if(k==="t")telaCheia();
    else if(k==="?")definirGuia(true);
    else if(paginado&&(k==="arrowright"||k==="pagedown"||k===" ")){e.preventDefault();virar(e.shiftKey&&k===" "?-1:1)}
    else if(paginado&&(k==="arrowleft"||k==="pageup")){e.preventDefault();virar(-1)}
    else if(paginado&&k==="home"){e.preventDefault();rolagem.current?.scrollTo({left:0})}
    else if(paginado&&k==="end"){e.preventDefault();rolagem.current?.scrollTo({left:rolagem.current.scrollWidth})}
  };
  useEffect(()=>{const f=(e:KeyboardEvent)=>teclas.current(e);window.addEventListener("keydown",f);return ()=>window.removeEventListener("keydown",f)},[]);
  // O foco entra no leitor ao abrir, para o teclado e o leitor de tela começarem aqui.
  useEffect(()=>{raiz.current?.focus({preventScroll:true})},[]);

  const quadro=useRef(0);
  const aoRolar=()=>{cancelAnimationFrame(quadro.current);quadro.current=requestAnimationFrame(medir)};
  const secaoAtual=useMemo(()=>{const n=Number(pos.bloco.slice(1));let a="";for(const s of livro.secoes)if(Number(s.id.slice(1))<=n)a=s.id;return a},[pos.bloco,livro]);
  const tituloDaSecao=(bloco:string)=>{const n=Number(bloco.slice(1));let a="Abertura";for(const s of partes)if(Number(s.id.slice(1))<=n)a=s.titulo;return a};
  const pct=Math.round(pos.pct),restam=Math.max(0,Math.ceil(livro.minutos*(1-pos.pct/100)));
  const marcaAberta=cartao?resolvidas.find(m=>m.id===cartao.id):undefined;
  const praticarTema=async(ids:string[],titulo:string)=>{
    definirPraticando(true);gravarPos.current();
    if(!await praticar(ids,titulo+" · "+livro.titulo).catch(()=>false)){definirPraticando(false);avisar({texto:"Não foi possível abrir as questões agora. Tente de novo."})}
  };
  const convite=(id:string)=>{
    const ids=secoes.inicio.get(id);
    if(dispensado||!ids?.length)return null;
    const primeira=ids.find(i=>!estudo.respostas.has(i));
    return <div className="lr-convite">
      <button type="button" aria-haspopup="dialog" onClick={()=>estudo.abrir([primeira??ids[0]])}>
        <Target size={17} aria-hidden="true"/>{primeira?"Tente uma questão antes":"Rever questão"}</button>
      <button type="button" aria-label="Dispensar convites neste resumo" onClick={()=>{
        dispensar(true);avisarFalha(!gravar(chaveConvite,true));
      }}><X size={16}/></button>
    </div>;
  };
  const estilo={"--lr-fonte":visual.fonte+"px","--lr-linha":String(visual.espaco),"--lr-largura":visual.largura+"px","--capa":livro.cor} as CSSProperties;
  const botao=(nome:string,rotulo:string,icone:ReactNode,p:Painel,extra?:ReactNode)=><button type="button" className="lr-ferr" data-guia={"lr-"+nome} aria-expanded={painel===p} aria-controls="lr-painel" onClick={()=>alternarPainel(p)} aria-label={rotulo} title={rotulo}>{icone}<span>{rotulo}</span>{extra}</button>;

  const origem=history.state?.pedOrigem;
  return createPortal(<div className="lr" ref={raiz} tabIndex={-1} data-tema={visual.tema as Tema} data-modo={visual.modo} data-familia={visual.familia} data-foco={foco||undefined} data-justo={visual.justificar||undefined} style={estilo} role="region" aria-label={"Leitor: "+livro.titulo}>
    <header className="lr-barra">
      <a className="lr-voltar" href={origem||linkPublico("resumos")} onClick={origem?voltar:undefined} aria-label={origem?"Voltar à questão":"Voltar à Biblioteca"}><ChevronLeft size={20}/><span>{origem?"Questão":"Biblioteca"}</span></a>
      <div className="lr-ident">
        <small>{areaDoCatalogo(livro.area)} · Resumo do TEP</small>
        <b>{livro.titulo}</b>
        <span className={"lr-salvo"+(falhaMarcas||falha||est.falha?" lr-salvo--falha":"")} role="status">{falhaMarcas||falha||est.falha?"Não foi possível salvar neste navegador":<>Salvo neste navegador · {pct}% lido</>}</span>
      </div>
      <nav className="lr-ferramentas" aria-label="Ferramentas de leitura">
        {botao("indice","Índice",<List size={19}/>,"indice")}
        {botao("busca","Buscar",<Search size={19}/>,"busca")}
        <button type="button" className="lr-ferr" data-guia="lr-marcar" aria-pressed={!!blocoMarcado} onClick={marcarPagina} aria-label="Marcar página" title="Marcar a página"><Flag size={19} fill={marcados.has(pos.bloco)?"currentColor":"none"}/><span>Marcar página</span></button>
        {botao("notas","Notas",<PencilLine size={19}/>,"notas",marcas.length?<i className="lr-conta">{marcas.length}</i>:null)}
        {botao("aparencia","Aparência",<b className="lr-aa" aria-hidden="true">Aa</b>,"aparencia")}
        {typeof document.documentElement.requestFullscreen==="function"&&<button type="button" className="lr-ferr lr-ferr--so-icone lr-ferr--largo" aria-pressed={cheia} onClick={telaCheia} title="Tela cheia" aria-label="Tela cheia">{cheia?<Minimize size={19}/>:<Maximize size={19}/>}</button>}
        <button type="button" className="lr-ferr lr-ferr--so-icone lr-ferr--largo" aria-pressed={foco} onClick={()=>focar(true)} title="Modo concentração" aria-label="Modo concentração"><Eye size={19}/></button>
        <button type="button" className="lr-ferr lr-ferr--so-icone" onClick={()=>definirGuia(true)} title="Ajuda" aria-label="Ajuda do leitor"><CircleHelp size={19}/></button>
      </nav>
      <span className="lr-progresso" role="progressbar" aria-label="Progresso da leitura" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{width:pos.pct+"%"}}/></span>
    </header>

    <div className="lr-rolagem" ref={rolagem} onScroll={aoRolar} onClick={tocar}
      onTouchStart={e=>{toque.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}}
      onTouchEnd={e=>{
        const a=toque.current;toque.current=null;
        if(!a||!paginado||!window.getSelection()?.isCollapsed)return;
        const dx=e.changedTouches[0].clientX-a.x,dy=e.changedTouches[0].clientY-a.y;
        if(Math.abs(dx)>56&&Math.abs(dx)>Math.abs(dy)*1.6)virar(dx<0?1:-1);
      }}>
      <article className="lr-pagina" ref={artigo}>
        <header className="lr-capa">
          <p className="lr-trilha"><a href={linkPublico("resumos")}>Biblioteca</a><ChevronRight size={13}/><span>{areaDoCatalogo(livro.area)}</span></p>
          <p className="lr-capitulo"><span>Resumo</span><b>{livro.volume}</b><i/></p>
          <h1>{livro.titulo}</h1>
          {livro.id==="doencas-exantematicas" && <a className="botao" href="#/exantemas">Manual de exantemas</a>}
          <p className="lr-meta"><span>~{livro.minutos} min de leitura</span><span>{partes.length+(previa?.fechadas??0)} partes</span>{provas.length>0&&<span>Com questões de prova</span>}{simulados.length>0&&<span>Ped Simulados</span>}</p>
          {previa&&<p className="lr-dica">O começo deste resumo é aberto. {semConta&&!LIMITES?"Para ler até o fim, destacar e anotar, entre na sua conta.":"A leitura até o fim faz parte do plano."}</p>}
          {/* Em colunas, medir o aviso real enquanto o índice carrega evita mudar de página se falhar. */}
          {(estudo.falha||(paginado&&!estudo.indicePronto))&&<p role="alert" style={{visibility:estudo.falha?"visible":"hidden"}}>Não foi possível abrir as questões. <button type="button" onClick={estudo.tentar}>Tentar de novo</button></p>}
          {livro.antigo&&<p className="lr-antigo">Este resumo é da {SELO_ANTIGO}. O texto novo deste tema, completo e com as questões comentadas, está a caminho.</p>}
        </header>
        {convite("")}
        {livro.blocos.map((b,i)=><div className={"lr-bloco"+(b.nivel?" lr-bloco--titulo lr-bloco--n"+b.nivel:"")+(marcados.has(b.id)?" lr-marcado":"")} key={b.id}>
          <div data-bloco={b.id}>{blocosEditoriais[i]}</div>
          {convite(b.id)}
          {secoes.fim.has(b.id)&&<Lista ids={secoes.fim.get(b.id)!} estudo={estudo}/>}
          {comNota.has(b.id)&&<button type="button" className="lr-margem" aria-label="Abrir a nota deste trecho" title={comNota.get(b.id)!.nota}
            onClick={e=>{e.stopPropagation();const r=e.currentTarget.getBoundingClientRect();abrirCartao({id:comNota.get(b.id)!.id,x:r.left,y:r.bottom})}}><StickyNote size={16}/></button>}
        </div>)}
        {previa?<CorteConta motivo="resumo" destino={{rota:(longo?urlLongo:urlResumo)(livro.id,previa.continuar).slice(1)}}/>:<>
        <Referencias lista={livro.referencias}/>
        <section className="lr-fim" aria-label="Fim do resumo">
          <p className="lr-fim__selo">{lido?<><Check size={15} strokeWidth={3}/> Leitura concluída</>:"Fim do resumo"}</p>
          <h2>{lido?<>Você concluiu <em>{livro.titulo}</em></>:<>Você chegou ao fim de <em>{livro.titulo}</em></>}</h2>
          <p className="lr-fim__texto">{provas.length||simulados.length?"Pratique o que você leu neste resumo.":"Seus grifos e notas deste resumo estão em Meu caderno."}</p>
          <div className="lr-fim__acoes">
            {!longo&&livros.some(l=>l.id===livro.id&&l.aprofundamento)&&<a className="lr-acao lr-acao--forte" href={urlLongo(livro.id)}><BookOpen size={18}/><span><b>Aprofundar</b><small>Ler o resumo completo</small></span></a>}
            {longo&&<a className="lr-acao" href={linkResumo(livro.id)}><BookOpen size={18}/><span>Voltar ao compacto</span></a>}
            {([["Questões de prova",provas],["Ped Simulados",simulados]] as const).map(([nome,ids])=>ids.length>0&&
              <button key={nome} type="button" className="lr-acao lr-acao--forte" disabled={praticando} onClick={()=>praticarTema(ids,nome)}>
                <Target size={18}/><span><b>{nome}</b><small>Praticar este tema</small></span>
              </button>)}
            {proximo&&<a className="lr-acao" href={linkResumo(proximo.id)}><ArrowRight size={18}/><span><b>Próximo resumo</b><small>{proximo.titulo}</small></span></a>}
            {destaques.length>0&&<button type="button" className="lr-acao" onClick={()=>abrirPainel("notas")}><NotebookPen size={18}/><span><b>Revisar meus destaques</b><small>{destaques.length} neste resumo</small></span></button>}
            <button type="button" className="lr-acao" aria-pressed={favorito} onClick={()=>est.alternar("favoritos",livro.id)}><Star size={18} fill={favorito?"currentColor":"none"}/><span><b>{favorito?"Nos favoritos":"Favoritar"}</b><small>{favorito?"Toque para tirar":"Para achar depressa na estante"}</small></span></button>
            <a className="lr-acao" href={linkPublico("resumos")}><BookOpen size={18}/><span><b>Voltar à Biblioteca</b><small>Escolher outro resumo</small></span></a>
          </div>
          <button type="button" className="lr-fim__lido" aria-pressed={lido} onClick={alternarLido}>{lido?"Desmarcar como lido":"Marcar como lido"}</button>
        </section>
        </>}
        <p className="lr-clinico">Material de estudo para prova. Não orienta atendimento.</p>
      </article>
    </div>

    {paginado?<footer className="lr-pe">
      <button type="button" onClick={()=>virar(-1)} disabled={pos.pagina===0} aria-label="Página anterior"><ChevronLeft size={20}/></button>
      <p role="status">Página <b>{pos.pagina+1}</b> de {pos.paginas}<span> · ~{restam} min restantes</span></p>
      <button type="button" onClick={()=>virar(1)} disabled={pos.pagina>=pos.paginas-1} aria-label="Próxima página"><ChevronRight size={20}/></button>
    </footer>:<p className="lr-pilula" aria-hidden="true">{pct}% · {restam>0?`~${restam} min restantes`:"fim do resumo"}</p>}
    {foco&&<button type="button" className="lr-sair-foco" onClick={()=>focar(false)}><EyeOff size={16}/> Sair da concentração</button>}

    {painel&&<aside className="lr-painel" id="lr-painel" aria-label={{indice:"Índice",busca:"Buscar no texto",notas:"Notas e destaques",aparencia:"Aparência"}[painel]}>
      <header className="lr-painel__topo">
        <h2>{{indice:"Índice",busca:"Buscar no texto",notas:"Notas e destaques",aparencia:"Aparência"}[painel]}</h2>
        <button type="button" className="lr-painel__fechar" onClick={()=>abrirPainel("")} aria-label="Fechar o painel"><X size={20}/></button>
      </header>
      <div className="lr-painel__corpo">
        {painel==="indice"&&<>
          <p className="lr-painel__apoio">{pct}% lido · {restam>0?`~${restam} min restantes`:"leitura no fim"}</p>
          <ol className="lr-indice">
            <li><button type="button" aria-current={!secaoAtual?"location":undefined} onClick={()=>{rolagem.current?.scrollTo({top:0,left:0});abrirPainel("")}}><i>0</i><span>Abertura</span><small>{!secaoAtual&&"Você está aqui · "}{progresso("",lido||!!secaoAtual)}</small></button></li>
            {livro.secoes.map(s=>{
              const n=partes.indexOf(s)+1,atual=secaoAtual===s.id,proxima=livro.secoes.find(p=>p.nivel<=s.nivel&&Number(p.id.slice(1))>Number(s.id.slice(1)));
              const passou=lido||!!proxima&&Number(proxima.id.slice(1))<=Number(pos.bloco.slice(1)||0);
              return <li key={s.id} className={(s.nivel===3?"lr-indice__sub":"")+(passou?" lr-indice__lida":"")}>
                <button type="button" aria-current={atual?"location":undefined} onClick={()=>{irPara(s.id,0,true);abrirPainel("")}}><i>{s.nivel===2?n:""}</i><span>{s.titulo}</span><small>{atual&&"Você está aqui · "}{progresso(s.id,passou)}</small></button>
              </li>;
            })}
          </ol>
          {!!previa?.fechadas&&<p className="lr-painel__apoio">As outras partes abrem com {semConta&&!LIMITES?"a sua conta":"o plano"}.</p>}
        </>}
        {painel==="busca"&&<>
          <div className="lr-busca">
            <Search size={18}/>
            <input autoFocus type="search" aria-label="Buscar no texto" placeholder="Palavra ou trecho" value={termo} enterKeyHint="search"
              onChange={e=>{buscarPor(e.target.value);irBusca(0)}}
              onKeyDown={e=>{if(e.key==="Enter"&&achados.length){const n=(nBusca+(e.shiftKey?achados.length-1:1))%achados.length;irBusca(n);irTrecho(achados[n])}}}/>
            <button type="button" disabled={!achados.length} aria-label="Resultado anterior" onClick={()=>{const n=(nBusca+achados.length-1)%achados.length;irBusca(n);irTrecho(achados[n])}}><ChevronUp size={18}/></button>
            <button type="button" disabled={!achados.length} aria-label="Próximo resultado" onClick={()=>{const n=(nBusca+1)%achados.length;irBusca(n);irTrecho(achados[n])}}><ChevronDown size={18}/></button>
          </div>
          <p className="lr-painel__apoio" role="status">{achados.length?`${nBusca+1} de ${achados.length} ${achados.length===1?"resultado":"resultados"}`:termo.trim()?"Nada encontrado neste resumo.":"A busca ignora acentos e maiúsculas."}</p>
          <ul className="lr-achados">{achados.slice(0,80).map((a,i)=>{
            const t=mapa?.textos.get(a.bloco)??"";
            return <li key={i}><button type="button" aria-current={i===nBusca?"true":undefined} onClick={()=>{irBusca(i);irTrecho(a);if(window.innerWidth<832)abrirPainel("")}}>
              <small>{tituloDaSecao(a.bloco)}</small>
              <span>…{t.slice(Math.max(0,a.inicio-46),a.inicio)}<mark>{a.exato}</mark>{t.slice(a.fim,a.fim+70)}…</span>
            </button></li>;
          })}</ul>
        </>}
        {painel==="notas"&&<>
          <p className="lr-painel__apoio">Selecione um trecho do texto para destacar ou anotar. Fica neste navegador: evite dados pessoais. <a href="#/resumos/caderno">Abrir Meu caderno</a></p>
          {destaques.length>0&&<div className="lr-cores" role="group" aria-label="Filtrar por cor">
            <button type="button" className="lr-chip" aria-pressed={!filtroCor} onClick={()=>filtrarCor("")}>Todas</button>
            {cores.filter(c=>destaques.some(m=>m.cor===c)).map(c=><button key={c} type="button" className="lr-ponto" data-cor={c} aria-pressed={filtroCor===c} aria-label={NOME_COR[c]} title={NOME_COR[c]} onClick={()=>filtrarCor(filtroCor===c?"":c)}/>)}
          </div>}
          {marcadores.length>0&&<section className="lr-lista" aria-label="Marcadores">
            <h3>Marcadores</h3>
            {marcadores.map(m=><div className="lr-item lr-item--marcador" key={m.id}>
              <button type="button" className="lr-item__ir" disabled={m.estado==="orfa"} onClick={()=>{irPara(m.trechos[0].bloco,0,true);if(window.innerWidth<832)abrirPainel("")}}><Bookmark size={15} fill="currentColor"/><span><b>{m.estado==="orfa"?"Trecho alterado":tituloDaSecao(m.trechos[0].bloco)}</b><small>{trecho(m,70)}</small></span></button>
              <button type="button" className="lr-item__apagar" onClick={()=>remover(m.id)} aria-label="Remover o marcador"><Trash2 size={16}/></button>
            </div>)}
          </section>}
          <section className="lr-lista" aria-label="Destaques">
            {destaques.length>0&&<h3>Destaques</h3>}
            {destaques.length===0&&marcadores.length===0&&<p className="lr-vazio">Nenhum destaque neste resumo ainda.</p>}
            {destaques.filter(m=>!filtroCor||m.cor===filtroCor).sort((a,b)=>mapa?mapa.ordem.indexOf(a.trechos[0].bloco)-mapa.ordem.indexOf(b.trechos[0].bloco)||a.trechos[0].inicio-b.trechos[0].inicio:0).map(m=><div className={"lr-item"+(m.estado==="orfa"?" lr-item--orfa":"")} key={m.id} data-cor={m.cor}>
              <button type="button" className="lr-item__ir" disabled={m.estado==="orfa"} onClick={()=>{irTrecho(m.trechos[0]);if(window.innerWidth<832)abrirPainel("")}}>
                <span><small>{m.estado==="orfa"?"O texto deste trecho mudou na revisão. Seu destaque foi guardado.":tituloDaSecao(m.trechos[0].bloco)}{m.favorita?" · favorito":""}</small><q>{trecho(m)}</q></span>
              </button>
              <textarea rows={m.nota?2:1} aria-label="Nota do destaque" placeholder="Escrever uma nota" value={m.nota} onChange={e=>mudar(m.id,{nota:e.target.value})}/>
              <button type="button" className="lr-item__apagar" onClick={()=>remover(m.id)} aria-label="Remover o destaque"><Trash2 size={16}/></button>
            </div>)}
          </section>
        </>}
        {painel==="aparencia"&&<>
          <h3 className="lr-rotulo">Tema</h3>
          <div className="lr-temas" role="group" aria-label="Tema">
            {([["claro","Claro"],["sepia","Sépia"],["noite","Escuro"]] as const).map(([t,nome])=><button key={t} type="button" data-amostra={t} aria-pressed={visual.tema===t} onClick={()=>ajustar({tema:t})}><b>Aa</b><i/><i/><i/><span>{nome}</span></button>)}
          </div>
          <p className="lr-previa" aria-hidden="true">O texto do resumo aparece assim, com a letra, o espaço e o tema que você escolher.</p>
          <h3 className="lr-rotulo">Tamanho da letra</h3>
          <div className="lr-passo">
            <button type="button" disabled={visual.fonte<=14} onClick={()=>ajustar({fonte:visual.fonte-1})} aria-label="Diminuir a letra">A−</button>
            <output aria-label="Tamanho da letra">{visual.fonte}</output>
            <button type="button" disabled={visual.fonte>=28} onClick={()=>ajustar({fonte:visual.fonte+1})} aria-label="Aumentar a letra">A+</button>
          </div>
          <h3 className="lr-rotulo">Espaço entre linhas</h3>
          <div className="lr-opcoes" role="group" aria-label="Espaço entre linhas">{ESPACOS.map(([nome,v])=><button key={nome} type="button" aria-pressed={maisPerto(visual.espaco,ESPACOS)===v} onClick={()=>ajustar({espaco:v})}>{nome}</button>)}</div>
          <h3 className="lr-rotulo">Largura do texto</h3>
          <div className="lr-opcoes" role="group" aria-label="Largura do texto">{LARGURAS.map(([nome,v])=><button key={nome} type="button" aria-pressed={maisPerto(visual.largura,LARGURAS)===v} onClick={()=>ajustar({largura:v})}>{nome}</button>)}</div>
          <h3 className="lr-rotulo">Letra</h3>
          <div className="lr-opcoes" role="group" aria-label="Letra">
            <button type="button" className="lr-letra-livro" aria-pressed={visual.familia==="livro"} onClick={()=>ajustar({familia:"livro"})}>Livro</button>
            <button type="button" aria-pressed={visual.familia==="moderna"} onClick={()=>ajustar({familia:"moderna"})}>Moderna</button>
          </div>
          <h3 className="lr-rotulo">Leitura</h3>
          <div className="lr-opcoes" role="group" aria-label="Leitura">
            <button type="button" aria-pressed={!paginado} onClick={()=>ajustar({modo:"rolagem"})}>Rolagem</button>
            <button type="button" aria-pressed={paginado} onClick={()=>ajustar({modo:"paginas"})}>Páginas</button>
          </div>
          <label className="lr-chave"><input type="checkbox" checked={visual.justificar} onChange={e=>ajustar({justificar:e.target.checked})}/> Texto justificado</label>
          <label className="lr-chave"><input type="checkbox" checked={foco} onChange={e=>focar(e.target.checked)}/> Modo concentração (esconde a barra)</label>
          <h3 className="lr-rotulo lr-so-teclado">Atalhos do teclado</h3>
          <dl className="lr-atalhos lr-so-teclado">{ATALHOS.map(([t,d])=><div key={t}><dt><kbd>{t}</kbd></dt><dd>{d}</dd></div>)}</dl>
        </>}
      </div>
    </aside>}

    {selecao&&!cartao&&<div className={"lr-menu"+(selecao.abaixo?" lr-menu--abaixo":"")} style={{left:"clamp(min(180px, 50vw), "+selecao.x+"px, max(50vw, 100vw - 180px))",top:selecao.y}} role="toolbar" aria-label="Destacar o trecho selecionado" onPointerDown={e=>e.preventDefault()} onMouseDown={e=>e.preventDefault()}>
      {cores.map(c=><button key={c} type="button" className="lr-ponto" data-cor={c} aria-label={"Destacar em "+NOME_COR[c].toLowerCase()} title={NOME_COR[c]} onClick={()=>criar(c,false)}/>)}
      <span className="lr-menu__fio"/>
      <button type="button" className="lr-menu__nota" onClick={()=>criar(ultimaCor.current,true)}><PencilLine size={16}/> Nota</button>
      <button type="button" className="lr-menu__nota" aria-label="Criar cartão do trecho" onClick={()=>{
        usarTrecho(selecao.ancora.trechos.map(t=>t.exato).join("\n").trim());
        window.getSelection()?.removeAllRanges();selecionar(null);
      }}>Cartão</button>
    </div>}

    {trechoCartao&&<EditorCartao inicial={{assunto:livro.titulo,frente:"",verso:trechoCartao}} fechar={()=>usarTrecho("")}/>}
    {marcaAberta&&cartao&&<CartaoMarca marca={marcaAberta} x={cartao.x} y={cartao.y} mudar={m=>mudar(marcaAberta.id,m)} remover={()=>remover(marcaAberta.id)} fechar={()=>abrirCartao(null)}/>}

    {aviso&&<div className="lr-aviso" role="status">
      <span>{aviso.texto}</span>
      {aviso.acao&&<button type="button" onClick={()=>{aviso.acao!();avisar(null)}}>{aviso.rotulo}</button>}
      <button type="button" className="lr-aviso__x" onClick={()=>avisar(null)} aria-label="Fechar o aviso"><X size={16}/></button>
    </div>}
    {!!estudo.fila.length&&<PainelQuestoes estudo={estudo}/>}
    {portao&&<PortaoConta motivo="grifo" fechar={()=>abrirPortao(false)}/>}
    {guia&&<Guia id="leitor" titulo="Ajuda do leitor" passos={PASSOS} aoFechar={()=>definirGuia(false)}/>}
  </div>,document.body);
}

/** O cartão de um destaque: cor, nota (salva enquanto escreve), favorito e remover. */
function CartaoMarca({marca,x,y,mudar,remover,fechar}:{marca:Resolvida;x:number;y:number;mudar:(m:Partial<Marca>)=>void;remover:()=>void;fechar:()=>void}){
  const caixa=usarFocoModal();
  const [pos,definir]=useState<CSSProperties>({left:x,top:y,visibility:"hidden"});
  useLayoutEffect(()=>{
    const el=caixa.current;
    if(!el)return;
    if(window.innerWidth<832){definir({});return}
    const l=el.offsetWidth,a=el.offsetHeight;
    definir({left:Math.max(12,Math.min(window.innerWidth-l-12,x-l/2)),top:y+18+a>window.innerHeight-12?Math.max(12,y-a-18):y+18});
  },[x,y,marca.id]);
  useEffect(()=>{if(!marca.nota)caixa.current?.querySelector("textarea")?.focus()},[marca.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="lr-cartao" ref={caixa} style={pos} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Destaque" onClick={e=>e.stopPropagation()}>
    <q className="lr-cartao__trecho" data-cor={marca.cor}>{trecho(marca,170)}</q>
    <div className="lr-cartao__cores" role="group" aria-label="Cor do destaque">
      {cores.map(c=><button key={c} type="button" className="lr-ponto" data-cor={c} aria-pressed={marca.cor===c} aria-label={NOME_COR[c]} title={NOME_COR[c]} onClick={()=>mudar({cor:c})}/>)}
    </div>
    <textarea rows={3} aria-label="Nota" placeholder="Escreva uma nota sobre este trecho" value={marca.nota} onChange={e=>mudar({nota:e.target.value})}/>
    <div className="lr-cartao__acoes">
      <button type="button" aria-pressed={!!marca.favorita} onClick={()=>mudar({favorita:!marca.favorita})}><Star size={15} fill={marca.favorita?"currentColor":"none"}/> {marca.favorita?"Favorito":"Favoritar"}</button>
      <button type="button" onClick={remover}><Trash2 size={15}/> Remover</button>
      <button type="button" className="lr-cartao__ok" onClick={fechar}>Pronto</button>
    </div>
  </div>;
}
