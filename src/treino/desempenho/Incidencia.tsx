import {useMemo,useState} from "react";
import {Search,ChevronRight} from "lucide-react";
import gigi from "../../arte/turma/pensando-gigi.webp";
import {taxa,type Estado} from "./metricas";
import {edicoesTep,frequencia,paraTreino,selecionarEdicoes} from "./frequencia";

type Edicoes=ReturnType<typeof edicoesTep>;
export function Edicao({edicoes,valor,mudar,todas=false}:{edicoes:Edicoes;valor:string;mudar:(v:string)=>void;todas?:boolean}) {
  return <select aria-label="Edição do TEP" value={valor} onChange={e=>mudar(e.target.value)}>
    {todas&&<option value="todas">Todas as provas</option>}
    <option value="tep">TEP · todas as objetivas</option>
    {!todas&&[5,10].map(n=><option key={n} value={n}>Últimas {n} com temas</option>)}
    {edicoes.map(e=><option key={e.id} value={e.id}>TEP {e.ano}{!todas&&!e.contadas.length?" · sem temas":""}</option>)}
  </select>;
}
const normalizar=(s:string)=>s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const percentual=new Intl.NumberFormat("pt-BR",{style:"percent",maximumFractionDigits:2});
export function Incidencia({itens,comecar}:{itens:Estado[];comecar:(lista:Estado[])=>void}) {
  const [ano,selecionar]=useState("tep");
  const [area,mudar]=useState("");
  const [busca,digitar]=useState("");
  const [ordem,ordenar]=useState("volume");
  const [porArea,agruparAreas]=useState(false);
  const [modo,treinar]=useState("todos");
  const [limite,ampliar]=useState(10);
  const edicoes=useMemo(()=>edicoesTep(itens),[itens]);
  const recorte=useMemo(()=>selecionarEdicoes(edicoes,ano),[edicoes,ano]);
  const {total,base,grupos}=useMemo(()=>frequencia(recorte,area,porArea),[recorte,area,porArea]);
  const areas=Array.from(new Set(total.map(e=>e.q.tema))).sort((a,b)=>a.localeCompare(b,"pt-BR"));
  const todas=recorte.flatMap(e=>e.itens);
  const cobertas=recorte.filter(e=>e.contadas.length);
  const ausentes=edicoes.filter(e=>!e.contadas.length);
  const lista=grupos.filter(g=>normalizar(g.chave).includes(normalizar(busca))&&
    (modo==="erros"?g.erros.length:modo==="novas"?g.novas.length:true));
  if(ordem==="edicoes")lista.sort((a,b)=>b.anos.length-a.anos.length);
  if(ordem==="erros")lista.sort((a,b)=>b.erros.length-a.erros.length);
  const limpar=()=>{mudar("");digitar("");ampliar(10);treinar("todos")};
  return <>
    <section className="ds-convite ds-frequencia"><img alt="" src={gigi}/>
      <div><h2>Onde concentrar o treino?</h2>
        <div className="ds-filtros"><Edicao edicoes={edicoes} valor={ano} mudar={v=>{selecionar(v);limpar()}}/>
          <strong role="status">{total.length} de {todas.length} objetivas com tema e gabarito</strong></div>
        {cobertas.length>0&&<p>Base de cálculo · {cobertas.length===1?"TEP "+cobertas[0].ano:
          cobertas.length+" edições de "+cobertas[cobertas.length-1].ano+" a "+cobertas[0].ano}.</p>}
        {ausentes.length>0&&<small>Fora da contagem por falta de dados · {ausentes.map(e=>e.ano).join(", ")}.</small>}
        <details><summary>Conferir cobertura por edição</summary>
          <p>Cada questão objetiva do TEP com tema e gabarito conta uma vez. A classificação é parcial. A frequência descreve apenas o acervo disponível.</p>
          <div className="ds-anos">{recorte.map(e=><span key={e.id}><b>{e.ano}</b> · {e.contadas.length}/{e.itens.length}</span>)}</div>
        </details>
      </div>
    </section>
    {!total.length?<section className="ds-papel"><h2>Sem dados para comparar temas</h2>
      <p>Você pode consultar as edições que já têm classificação.</p>
      <button className="botao" onClick={()=>selecionar("tep")}>Todas as edições</button></section>:<>
    <div className="ds-filtros" onChangeCapture={()=>ampliar(10)}>
      {["Assuntos","Áreas"].map((nome,i)=><button key={nome} aria-pressed={porArea===!!i} onClick={()=>{agruparAreas(!!i);limpar()}}>{nome}</button>)}
      {!porArea&&<select aria-label="Filtrar área" value={area} onChange={e=>mudar(e.target.value)}>
        <option value="">Todas as áreas</option>{areas.map(a=><option key={a}>{a}</option>)}</select>}
      <label className="ds-busca"><Search size={18}/><input type="search" aria-label="Buscar tema" placeholder="Buscar tema" value={busca} onChange={e=>digitar(e.target.value)}/></label>
      <select aria-label="Ordenar temas" value={ordem} onChange={e=>ordenar(e.target.value)}>
        <option value="volume">Mais questões</option><option value="edicoes">Mais edições</option><option value="erros">Mais erros meus</option>
      </select>
      <select aria-label="Escolher questões do treino" value={modo} onChange={e=>treinar(e.target.value)}>
        <option value="todos">Treino misto</option><option value="novas">Só inéditas para mim</option><option value="erros">Só meus erros</option>
      </select>
    </div>
    <section className="ds-papel">
      <div className="ds-cabeca"><h2>{lista.length} {porArea?"áreas":"assuntos"}</h2><strong>Frequência em {base.length} questões{area?" de "+area:""}</strong></div>
      <small>Acertos pela última resposta corrigida de cada questão. O treino misto começa pelas inéditas e depois pelos erros.</small>
      {!lista.length&&<button className="botao" onClick={limpar}>Sem resultados · limpar filtros</button>}
      {lista.slice(0,limite).map(g=>{
        const lote=paraTreino(g,modo);
        const n=g.respondidas.length, certas=n-g.erros.length;
        return <article className="ds-foco" key={g.chave}>
          <div>{!porArea&&<small>{g.tema}</small>}<strong>{g.nome}</strong>
            <details><summary>{g.itens.length} {g.itens.length===1?"questão":"questões"} · {percentual.format(g.itens.length/base.length)}</summary>
              <div className="ds-anos">{g.anos.map(a=><span key={a.nome}>{a.nome} · {a.itens.length}</span>)}</div>
            </details>
          </div>
          <div><b>{g.anos.length} de {cobertas.length} {cobertas.length===1?"edição":"edições"}</b>
            <progress value={g.anos.length} max={cobertas.length} aria-label={"Edições com "+g.nome}/><small>Mais recente · {g.anos[0].nome}</small></div>
          <div><strong>{n?taxa(certas,n)+" de acertos":"Sem correções"}</strong>
            <small>{n?certas+" de "+n+" corrigidas":g.novas.length+" inéditas"}</small>
            <small>{n>0&&g.erros.length+" em aberto"}</small></div>
          <button className="botao" aria-label={"Treinar "+g.nome+" · "+lote.length} onClick={()=>comecar(lote)}>Treinar {lote.length}<ChevronRight size={15}/></button>
        </article>
      })}
      {limite<lista.length&&<button className="botao" onClick={()=>ampliar(limite+10)}>Mostrar mais {Math.min(10,lista.length-limite)}</button>}
    </section></>}
  </>;
}
