import {Conquistas} from "../treino/Conquistas";
import {AvisosConquistas} from "../treino/conquistas/AvisosConquistas";
import {MinhaPagina} from "../treino/MinhaPagina";
import {Cronograma} from "../treino/Cronograma";
import {Backup} from "../treino/Backup";
import {useEffect,useMemo,useState} from "react";
import { ArrowRight, BookOpen, CalendarCheck, ChartNoAxesColumn, Heart, History, ListFilter } from "lucide-react";
import {acervo} from "../treino/acervo";
import {acrescentar,chaveDados,chaveSessoes,gravar,lerDados,progresso,rodadas,type Rodada} from "../treino/historico";
import {escolherQuestaoDoDia} from "../estado/questaoDoDia";
import type {Dados,Modo,Questao} from "../treino/tipos";
import {Filtros} from "../treino/Filtros";
import {Sessao} from "../treino/Sessao";
import {Desempenho} from "../treino/Desempenho";
import "./Treinar.css";

const tipos = {objetiva:"Objetivas", discursiva:"Discursivas", externa:"Outras provas"};
export const abas = ["desempenho","favoritas","erros","temas","revisao"];

function Cadernos({questoes}:{questoes:Questao[]}){
  const [tipo, escolher] = useState<keyof typeof tipos>("objetiva");
  const provas = [...new Map(questoes.map(q=>[q.prova.id,q.prova])).values()].filter(p=>p.tipo===tipo);
  return <section className="pagina treino">
    <h1>Treinar por prova</h1>
    <div className="tipos">{(Object.keys(tipos) as (keyof typeof tipos)[]).map(t=><button key={t} aria-pressed={tipo===t} onClick={()=>escolher(t)}>{tipos[t]}</button>)}</div>
    <p>{provas.reduce((n,p)=>n+p.total,0).toLocaleString("pt-BR")} questões em {provas.length} cadernos. {tipo==="externa" ? "Leia o PDF da instituição e marque a resposta aqui." : tipo==="discursiva" ? "Escreva uma resposta livre para cada caso. Sem correção automática." : "Escolha uma edição do Título de Especialista em Pediatria."}</p>
    <div className="grade">{provas.map(p=><a className="cartao" href={"#/treinar/"+p.id} key={p.id}>
      <h2>{p.nome}</h2><span>{p.total} questões</span>
      <strong>{tipo==="discursiva" ? "Resposta livre" : !p.corrigidas ? "Sem nota" : p.ano===2021 && tipo==="objetiva" ? p.corrigidas+" com chave do PedCurso" : "Gabarito da banca"}</strong>
    </a>)}</div>
  </section>;
}

export function Treinar({rota}:{rota:string[]}) {
  const [pagina,id] = rota;
  const [questoes,listar] = useState<Questao[]>([]);
  const [dados,atualizar] = useState(lerDados);
  const [erro,falhar] = useState(false);
  const [falhaLocal,avisar] = useState(false);
  useEffect(()=>{
    let ativo=true;
    acervo().then(q=>{if(ativo) listar(q)}).catch(()=>{if(ativo) falhar(true)});
    const sincronizar=(e:StorageEvent)=>{if(e.key===chaveDados) atualizar(lerDados())};
    window.addEventListener("storage",sincronizar);
    return ()=>{ativo=false;window.removeEventListener("storage",sincronizar)};
  },[]);
  const mapa = useMemo(()=>new Map(questoes.map(q=>[q.id,q])),[questoes]);
  const sessoes = useMemo(()=>rodadas(),[]);
  const diaria = useMemo(()=>escolherQuestaoDoDia(questoes),[questoes]);
  const atual = useMemo(():Rodada|undefined=>{
    if(pagina==="sessao") return sessoes.find(r=>r.chave===id);
    if(pagina==="treinar" && id){
      const itens=questoes.filter(q=>q.prova.id===id);
      if(itens.length) return {chave:"prova-"+id,ids:itens.map(q=>q.id),modo:"treino",inicio:0,titulo:itens[0].prova.nome};
    }
  },[pagina,id,sessoes,questoes]);
  const selecao = useMemo(()=>atual?.ids.map(i=>mapa.get(i)).filter((q):q is Questao=>!!q) ?? [],[atual,mapa]);

  if(erro) return <section><h1>Não foi possível abrir as provas</h1><button className="botao" onClick={()=>location.reload()}>Tentar novamente</button></section>;
  if(!questoes.length) return <p role="status">Abrindo cadernos…</p>;
  function salvar(acao:(d:Dados)=>Dados){
    const antes=falhaLocal?dados:lerDados();
    const novo=acao(antes);
    const ok=gravar(chaveDados,novo);
    avisar(!ok);
    atualizar(novo);
    if(ok)window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes,dados:novo}}));
    return ok;
  }
  const favoritar=(item:string)=>salvar(d=>({...d,favoritas:d.favoritas.includes(item)?d.favoritas.filter(i=>i!==item):[...d.favoritas,item]}));
  function iniciar(ids:string[],modo:Modo){
    const unicos=[...new Set(ids)].filter(i=>mapa.has(i));
    if(!unicos.length) return;
    const chave=crypto.randomUUID();
    const primeira=mapa.get(unicos[0])!;
    const titulo=unicos.every(i=>mapa.get(i)?.prova.id===primeira.prova.id)?primeira.prova.nome:"Provas variadas";
    const nova={chave,ids:unicos,modo,inicio:Date.now(),titulo};
    const lista=[nova,...rodadas()];
    if(!gravar(chaveSessoes,lista.slice(0,30))){avisar(true);return}
    for(const antiga of lista.slice(30)) localStorage.removeItem("ped-sessao:"+antiga.chave);
    location.hash="#/sessao/"+chave;
  }
  const aviso=<>{falhaLocal && <p role="alert">Sem espaço para salvar neste navegador. As alterações desta tela podem ser perdidas.</p>}<AvisosConquistas dados={dados} questoes={questoes}/></>;
  if(atual && selecao.length && selecao.length===atual.ids.length) return <>{aviso}
    <Sessao questoes={selecao} dados={dados} chave={atual.chave} modo={atual.modo}
      registrar={novas=>salvar(d=>acrescentar(d,novas))} favoritar={favoritar}
      anotar={(item,texto)=>salvar(d=>({...d,notas:{...d.notas,[item]:texto}}))}
      sair={()=>{location.hash="#/treinar"}} reiniciar={ids=>iniciar(ids,atual.modo)}/>
  </>;
  if(pagina==="minha-pagina") return <>{aviso}<MinhaPagina dados={dados} questoes={questoes} iniciar={iniciar} salvar={salvar}/></>;
  if(pagina==="conquistas") return <>{aviso}<Conquistas dados={dados} questoes={questoes} iniciar={iniciar}/></>;
  if(pagina==="cronograma") return <>{aviso}<Cronograma dados={dados} questoes={questoes} iniciar={iniciar}/></>;
  if(abas.includes(pagina)) return <>{aviso}<Desempenho aba={pagina} dados={dados} questoes={questoes} iniciar={iniciar} favoritar={favoritar}/>{pagina==="desempenho" && <Backup dados={dados} mapa={mapa} salvar={salvar}/>}</>;
  const recentes=[...sessoes];
  for(const p of new Set(questoes.map(q=>q.prova))) {
    if(localStorage.getItem("ped-sessao:prova-"+p.id)) recentes.push({chave:"prova-"+p.id,ids:questoes.filter(q=>q.prova===p).map(q=>q.id),inicio:0,modo:"treino",titulo:p.nome});
  }
  const destino=(r:Rodada)=>r.chave.startsWith("prova-")?"#/treinar/"+r.chave.slice(6):"#/sessao/"+r.chave;
  const pendente=recentes.find(r=>!progresso(r).fim);
  return <>
    {aviso}
    <nav className="mesa-ped" aria-label="Estudo">
      <a href="#/minha-pagina">Minha página</a><a href="#/treinar"><ListFilter/>Filtros</a><a href="#/treinar/provas"><BookOpen/>Por prova</a>
      <a href="#/treinar/historico"><History/>Sessões</a><a href="#/favoritas"><Heart/>Favoritas</a>
      <a href="#/revisao"><CalendarCheck/>Revisão</a><a href="#/cronograma">Cronograma</a><a href="#/desempenho"><ChartNoAxesColumn/>Desempenho</a>
    </nav>
    {pagina==="sessao" || (id && !["historico","provas"].includes(id)) ? <h1>Sessão indisponível neste navegador</h1> :
     id==="provas" ? <Cadernos questoes={questoes}/> :
     id==="historico" ? <section className="pagina"><h1>Suas sessões</h1>
       <p>As últimas 30 sessões personalizadas e os cadernos que você abriu neste navegador.</p>
       {!recentes.length && <a href="#/treinar">Montar o primeiro treino</a>}
       <div className="grade">{recentes.map(r=><a key={r.chave} className="cartao" href={destino(r)}>
         <strong>{r.titulo} · {r.modo}</strong>
         {r.inicio>0 && <small>{new Date(r.inicio).toLocaleString("pt-BR")}</small>}
         {progresso(r).fim?"Ver resultado":"Continuar"} · {r.ids.length} questões
       </a>)}</div>
     </section> : <>
      <div className="mesa-rapida">
        {pendente && <a href={destino(pendente)}>Continuar · {pendente.titulo} <ArrowRight size={16}/></a>}
        <a href="#/temas">Temas que mais caem <ArrowRight size={16}/></a>
        {diaria && <button onClick={()=>iniciar([diaria.id],"treino")}>Questão do dia · {diaria.prova.nome} <ArrowRight size={16}/></button>}
      </div>
      <Filtros questoes={questoes} dados={dados} iniciar={iniciar}/>
     </>}
     <p className="mesa-nota">Histórico, anotações e favoritas ficam neste navegador. Provas históricas para estudo. As recomendações podem ter mudado.</p>
  </>;
}
