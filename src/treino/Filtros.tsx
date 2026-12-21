import {useMemo, useState} from "react";
import {ArrowRight, Bookmark, Check, ChevronDown, ListFilter, RefreshCcw, Search, Trash2, X} from "lucide-react";
import {Passeio} from "../componentes/Passeio";
import type {PainelProps} from "./tipos";
import {arvoreAssuntos,chaveLocal,estados,filtrar,indexar,lerSalvos,montarSessao,normalizar,ordens,padrao,tipos,type Recorte,type Salvo} from "./filtros/motor";
import "./filtros.css";

const chaves=<T extends object>(obj:T)=>Object.keys(obj) as (keyof T)[];
const alternar=(lista:string[],id:string)=>lista.includes(id)?lista.filter(x=>x!==id):[...lista,id];
const qtd=(n:number)=>n.toLocaleString("pt-BR");
const rotulo=(n:number)=>qtd(n)+(n===1?" questão":" questões");

export function Filtros({questoes,dados,iniciar}:PainelProps){
  const [f,definir]=useState<Recorte>({...padrao,chave:true});
  const base=useMemo(()=>indexar(questoes,dados),[questoes,dados]);
  const rapidas=base.filter(i=>i.q.prova.tipo==="objetiva" && i.q.prova.ano<=2019 && i.q.gabarito);

  const [salvos,gravar]=useState(lerSalvos);
  const [nome,nomear]=useState("");
  const [aviso,avisar]=useState("");
  const [termo,procurar]=useState("");
  const [abertos,abrir]=useState<string[]>([]);
  const [semente,sortear]=useState(Date.now);
  const curta=montarSessao(rapidas,{...padrao,estado:"todas",limite:10},semente);
  const atualizar=(parte:Partial<Recorte>)=>{definir({...f,...parte});avisar("")};
  const aplicar=(novo:Recorte)=>{definir(novo);procurar("");abrir([]);avisar("");nomear("")};
  function guardar(lista:Salvo[]){
    try{localStorage.setItem(chaveLocal,JSON.stringify(lista));gravar(lista);avisar("Alteração salva neste dispositivo.");nomear("")}
    catch{avisar("O navegador bloqueou o armazenamento. Você ainda pode iniciar a sessão.")}
  }
  const grupo=base.filter(x=>x.q.prova.tipo===f.tipo);
  const provas=[...new Map(grupo.map(({q})=>[q.prova.id,q.prova])).values()].sort((a,b)=>b.ano-a.ano);
  const filtradas=filtrar(grupo,f);
  const situacoes=filtrar(grupo,{...f,estado:"todas"});
  const arvore=arvoreAssuntos(grupo);
  const disponiveis=new Map<string,number>();
  for(const l of filtrar(grupo,{...f,temas:[]})) disponiveis.set(l.tema,1+(disponiveis.get(l.tema)??0));
  const mapa=new Map(grupo.map(l=>[l.q.id,l.q]));
  const ids=montarSessao(filtradas,f,semente);
  const busca=normalizar(termo);
  const selecionados=new Set(f.temas);
  const nos=arvore.filter(t=>t.filhos.some(c=>normalizar(c).includes(busca)));
  const mudaGrupo=(filhos:string[])=>{
    const todos=filhos.every(x=>selecionados.has(x));
    const novo=new Set(f.temas);
    filhos.forEach(x=>todos?novo.delete(x):novo.add(x));
    atualizar({temas:[...novo]});
  };
  const salvar=()=>{
    const n=nome.trim();
    if(!n) return;
    const resto=salvos.filter(s=>s.nome!==n);
    if(resto.length>=12){avisar("Remova um dos 12 filtros antes de salvar outro.");return}
    guardar([{nome:n,f},...resto]);
  };
  const temImagem=grupo.some(l=>l.q.imagem);
  const livres=f.tipo==="discursiva";
  return <section className="pf-painel">
    <div className="pf-sala">
      <div className="pf-boas"><span className="etiqueta">Título de Especialista em Pediatria</span>
        <h1>Treinar para o TEP</h1>
        <p>Comece com dez questões com gabarito da banca ou monte uma sessão abaixo.</p>
        <button className="botao principal" onClick={()=>iniciar(curta,"treino")}>Treino rápido · 10 questões <ArrowRight size={18}/></button>
      </div>
      <Passeio rota="treinar"/>
    </div>
    <div className="pf-topo">
      <div><h2>Monte seu treino</h2><p>{rotulo(questoes.length)} no acervo</p></div>
      <button onClick={()=>aplicar({...padrao,chave:true})}><RefreshCcw size={15}/> Restaurar padrão</button>
    </div>
    {!!salvos.length && <div className="pf-linha pf-salvos">
      <Bookmark size={17}/> Meus filtros
      {salvos.map(s=><span key={s.nome}>
        <button onClick={()=>aplicar(s.f)}>{s.nome}</button>
        <button aria-label={"Excluir filtro "+s.nome} onClick={()=>guardar(salvos.filter(x=>x!==s))}><Trash2 size={15}/></button>
      </span>)}
    </div>}
    <div className="pf-movel">
      <button onClick={()=>document.querySelector(".pf-resumo")?.scrollIntoView({block:"center"})}>Ajustar sessão</button>
      <button disabled={!ids.length} onClick={()=>iniciar(ids,f.modo)}>{f.modo==="treino"?"Treinar":"Simular"} · {rotulo(ids.length)}</button>
    </div>
    <div className="pf-colunas">
      <div className="pf-folha">
        <div role="group" aria-label="Provas" className="pf-tipos">
          {chaves(tipos).map(tipo=><button key={tipo} aria-pressed={tipo===f.tipo}
            onClick={()=>{if(tipo!==f.tipo)aplicar({...padrao,tipo,chave:tipo==="objetiva",ordem:f.ordem,modo:f.modo,limite:f.limite})}}>
            {tipos[tipo]}<small>{qtd(base.filter(l=>l.q.prova.tipo===tipo).length)}</small></button>)}
        </div>
        {livres && <p>Resposta livre, sem correção automática.</p>}
        {f.tipo==="externa" && <p>Consulte o PDF da instituição para ler os enunciados. A busca usa os dados dos cadernos.</p>}
        <label className="pf-busca"><Search size={18}/>
          <input type="search" aria-label="Buscar questões" placeholder={f.tipo==="externa"?"Instituição, ano ou especialidade":"Buscar texto, tema, prova ou ano"} value={f.busca} onChange={e=>atualizar({busca:e.target.value})}/>
        </label>
        <details className="pf-provas">
          <summary>Provas e anos <strong>{f.provas.length?"Selecionadas · "+f.provas.length:"Todas as edições"}</strong></summary>
          <div className="pf-linha">
            <button aria-pressed={!f.provas.length} onClick={()=>atualizar({provas:[]})}>Todas</button>
            {provas.map(p=><button key={p.id} aria-pressed={f.provas.includes(p.id)} onClick={()=>atualizar({provas:alternar(f.provas,p.id)})}>
              {f.tipo==="externa"?p.nome:p.ano}<small>{p.total}</small></button>)}
          </div>
        </details>
        <div className="pf-titulo"><h2>Situação</h2></div>
        <div className="pf-linha" role="group" aria-label="Situação da questão">
          {chaves(estados).filter(k=>!livres||["todas","novas","favoritas","notas"].includes(k)).map(k=>
            <button key={k} aria-pressed={f.estado===k} onClick={()=>atualizar({estado:k})}>{estados[k]} <small>{qtd(situacoes.filter(l=>l[k]).length)}</small></button>)}
        </div>
        {!livres && <label className="pf-ordem">Dificuldade pessoal
          <select value={f.dificuldade??""} onChange={e=>atualizar({dificuldade:e.target.value as Recorte["dificuldade"]})}>
            <option value="">Todas</option><option value="alta">Errei ou chutei</option>
            <option value="media">Acertei com dúvida</option><option value="baixa">Acertei sem dúvida registrada</option>
          </select>
        </label>}
        <div className="pf-linha pf-checks">
          {!livres && <label><input type="checkbox" checked={f.chave} onChange={e=>atualizar({chave:e.target.checked})}/>Com gabarito</label>}
          {temImagem && <label><input type="checkbox" checked={f.imagem} onChange={e=>atualizar({imagem:e.target.checked})}/>Com imagem</label>}
        </div>
        {f.tipo==="objetiva"&&f.chave&&<p>Desmarque “Com gabarito” para incluir as questões sem nota de 2021, 2023 e 2024.</p>}
        {arvore.some(t=>t.nome!=="Sem classificação") && <>
          <div className="pf-titulo"><h2>Temas</h2><button onClick={()=>{atualizar({temas:[]});procurar("")}}>{f.temas.length?"Limpar seleção":"Todos os temas"}</button></div>
          <label className="pf-busca"><ListFilter size={18}/>
            <input type="search" aria-label="Buscar na árvore de temas" placeholder="Localizar tema ou subtema" value={termo} onChange={e=>procurar(e.target.value)}/>
          </label>
          {f.temas.length>0 && <div className="pf-linha pf-tags">{arvore.map(t=>{
            const filhos=t.filhos.filter(c=>selecionados.has(c));
            return filhos.length===t.filhos.length?<button key={t.nome} onClick={()=>mudaGrupo(filhos)}>{t.nome}<X size={14}/></button>:
            filhos.map(c=><button key={c} onClick={()=>mudaGrupo([c])}>{c.slice(t.nome.length+1)}<X size={14}/></button>)
          })}</div>}
          <div className="pf-arvore">
            {!nos.length && <p>Nenhum tema encontrado.</p>}
            {nos.map(t=>{
              const ativos=t.filhos.filter(c=>selecionados.has(c)).length;
              const expandido=!!busca||abertos.includes(t.nome);
              const visiveis=t.filhos.filter(c=>normalizar(c).includes(busca));
              const total=t.filhos.reduce((n,c)=>n+(disponiveis.get(c)??0),0);
              return <div key={t.nome}>
                <div className="pf-ramo">
                  <label><input type="checkbox" checked={ativos===t.filhos.length}
                    ref={el=>{if(el)el.indeterminate=ativos>0&&ativos<t.filhos.length}}
                    onChange={()=>mudaGrupo(t.filhos)}/>{t.nome}</label>
                  <small>{total}</small>
                  <button aria-label={"Subtemas de "+t.nome} aria-expanded={expandido} onClick={()=>{procurar("");abrir(expandido?abertos.filter(x=>x!==t.nome):[...abertos,t.nome])}}><ChevronDown size={18}/></button>
                </div>
                {expandido && visiveis.map(c=><label key={c} className="pf-filha">
                  <input type="checkbox" checked={selecionados.has(c)} onChange={()=>mudaGrupo([c])}/>{c.slice(t.nome.length+1)}<small>{disponiveis.get(c)??0}</small>
                </label>)}
              </div>
            })}
          </div>
        </>}
      </div>

      <aside className="pf-resumo">
        <div className="pf-capa">
          <div aria-live="polite"><h2>{rotulo(filtradas.length)}</h2><span>{estados[f.estado]} · {tipos[f.tipo]}</span></div>
        </div>
        <div className="pf-miolo">
          <div className="pf-tipos" role="group" aria-label="Modo da sessão">
            <button aria-pressed={f.modo==="treino"} onClick={()=>atualizar({modo:"treino"})}>Treino</button>
            <button aria-pressed={f.modo==="simulado"} onClick={()=>atualizar({modo:"simulado"})}>Simulado</button>
          </div>
          <h3>Quantas questões?</h3>
          <div className="pf-linha pf-limite">{[5,10,20,30,50,100,0].map(n=>
            <button key={n} aria-pressed={f.limite===n} onClick={()=>atualizar({limite:n})}>{n||"Todas"}</button>)}</div>
          <label className="pf-ordem">Ordem<select value={f.ordem} onChange={e=>atualizar({ordem:e.target.value as Recorte["ordem"]})}>
            {chaves(ordens).map(o=><option key={o} value={o}>{ordens[o]}</option>)}
          </select></label>
          {!ids.length ? <div><p>Nenhuma questão combina com esses filtros.</p><button onClick={()=>aplicar({...padrao,tipo:f.tipo,estado:"todas"})}>Ver todas deste grupo</button></div>:
          <details className="pf-previa"><summary>Prévia da sessão · {qtd(ids.length)}</summary>
            {f.ordem==="mista" && <button onClick={()=>sortear(Date.now())}><RefreshCcw size={15}/> Sortear novamente</button>}
            <ol>{ids.slice(0,20).map(id=>{const q=mapa.get(id)!;return <li key={id}>{q.prova.nome} · Nº {q.numero}</li>})}</ol>
            {ids.length>20&&<p>Mais {rotulo(ids.length-20)}</p>}
          </details>}
          <div className="pf-inicio"><button disabled={!ids.length} onClick={()=>iniciar(ids,f.modo)}>{f.modo==="treino"?"Treinar":"Simular"} · {rotulo(ids.length)}<ArrowRight size={19}/></button></div>
          <details><summary>Salvar filtro</summary>
            <form onSubmit={e=>{e.preventDefault();salvar()}}>
              <input aria-label="Nome do filtro" placeholder="Nome do filtro" value={nome} maxLength={40} onChange={e=>nomear(e.target.value)}/>
              <button disabled={!nome.trim()}><Check size={16}/>{salvos.some(s=>s.nome===nome.trim())?"Atualizar":"Salvar"}</button>
            </form>
          </details>
          {aviso && <p role="status">{aviso}</p>}
        </div>
      </aside>
    </div>
  </section>
}
