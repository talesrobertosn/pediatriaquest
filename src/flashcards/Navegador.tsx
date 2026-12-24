import {Esqueleto} from "../componentes/EsperaTurma";
import {BotaoCartao} from "./Editor";
import {useMemo,useState} from "react";
import {ArrowLeft,Eye,EyeOff,Flag,Search} from "lucide-react";
import {normal} from "../biblioteca/dados";
import {situacao} from "./agenda";
import {carregarBaralho,useCarga} from "./baralhos";
import {Frente,Verso} from "./Conteudo";
import {usarCota} from "../componentes/Cota";
import {acessoCompleto} from "../treino/cota";
import {quando} from "./Estudo";
import {porArea} from "./fila";
import {marcarCartao,useProgresso,type Ficha} from "./progresso";
import type {Cartao,ItemIndice} from "./tipos";

const FILTROS = { todos: "Todas as situações", novo: "Novos", aprender: "A aprender", revisar: "A revisar hoje", espera: "Com data marcada", dominado: "Dominados", marcado: "Marcados", suspenso: "Suspensos" };
type Filtro = keyof typeof FILTROS;
const POR_VEZ = 50;
const simples = (s: string) => s.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\*+|==|\[\[|\]\]/g, "").replace(/\s+/g, " ").trim();

function estado(f: Ficha | undefined) {
  if (f?.suspenso) return "Suspenso";
  const s = situacao(f?.r);
  return s === "novo" ? "Novo" : s === "aprender" ? "A aprender" : s === "dominado" ? "Dominado" : s === "revisar" ? "Revisar hoje" : "Volta " + quando(f!.r!.proximaRevisao!);
}

/** Todos os cartões, com busca no texto, filtro por baralho e situação, marcar e suspender. */
export function Navegador({ baralhos, meus=false }: { meus?:boolean; baralhos: ItemIndice[] }) {
  const progresso = useProgresso();
  const [busca, buscar] = useState("");
  const [onde, escolher] = useState("");
  const [filtro, filtrar] = useState<Filtro>("todos");
  const [limite, ampliar] = useState(POR_VEZ);
  const [erro, falhar] = useState(false);
  const { valor, tentar } = useCarga(JSON.stringify(baralhos.flatMap(b=>b.pessoais?.map(c=>[c.id,c.em])??[])),  async () => (await Promise.all(baralhos.map(async b => {
    const cartoes:Cartao[] = b.pessoais ?? (await carregarBaralho(b.caminho)).cartoes;
    return cartoes.map(cartao => ({ cartao, dono: b, procura: normal([cartao.frente, cartao.verso, cartao.fonte?.livro??"meu", b.subtema].map(simples).join(" ")) }));
  }))).flat());
  const lista = useMemo(() => {
    const palavras = normal(busca).split(/\s+/).filter(Boolean);
    return (valor ?? []).filter(({ cartao, dono, procura }) => {
      const f = progresso.cartoes[cartao.id];
      if (onde && dono.caminho !== onde && !dono.caminho.startsWith(onde + "/")) return false;
      if (filtro === "marcado" ? !f?.marcado : filtro === "suspenso" ? !f?.suspenso : filtro !== "todos" && (f?.suspenso || situacao(f?.r) !== filtro)) return false;
      return palavras.every(p => procura.includes(p));
    });
  }, [valor, progresso, busca, onde, filtro]);
  const mudar = (acao: () => void) => { acao(); ampliar(POR_VEZ); };

  return <section className="fl">
    <header className="fl-barra"><a className="fl-link" href="#/flashcards"><ArrowLeft size={17} aria-hidden="true" /> Baralhos</a><h1>{meus?"Meus cartões":"Todos os cartões"}</h1></header>
    {meus&&<nav className="fl-atalhos"><BotaoCartao/>{baralhos.length>0&&<a className="fl-link" href="#/flashcards/estudar/meus">Estudar meus cartões</a>}</nav>}
    <div className="fl-filtros">
      <label className="fl-busca"><Search size={17} aria-hidden="true" /><input type="search" value={busca} onChange={e => mudar(() => buscar(e.target.value))} placeholder="Buscar no texto dos cartões" aria-label="Buscar no texto dos cartões" /></label>
      <select aria-label="Baralho" value={onde} onChange={e => mudar(() => escolher(e.target.value))}>
        <option value="">Todos os baralhos</option>
        {porArea(baralhos).map(a => <optgroup key={a.caminho} label={a.nome}>
          <option value={a.caminho}>{a.nome}, tudo</option>
          {a.baralhos.map(b => <option key={b.caminho} value={b.caminho}>{b.subtema}</option>)}
        </optgroup>)}
      </select>
      <select aria-label="Situação" value={filtro} onChange={e => mudar(() => filtrar(e.target.value as Filtro))}>
        {Object.entries(FILTROS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select>
    </div>
    {erro && <p className="fl-erro" role="alert">Não foi possível guardar neste navegador.</p>}
    {valor === undefined ? <Esqueleto forma="lista">Abrindo os cartões…</Esqueleto>
      : valor === null ? <p role="alert">Não foi possível abrir os cartões. <button type="button" className="fl-link" onClick={tentar}>Tentar de novo</button></p>
      : <>
        {(meus||onde)&&<p className="fl-total" role="status">{lista.length === 1 ? "1 cartão" : lista.length.toLocaleString("pt-BR") + " cartões"}</p>}
        <ul className="fl-lista">{lista.slice(0, limite).map(({ cartao, dono }) =>
          <Linha key={cartao.id} cartao={cartao} dono={dono} ficha={progresso.cartoes[cartao.id]} falhar={falhar} />)}</ul>
        {!lista.length && <p className="fl-nada">{meus&&!baralhos.length?"Crie seu primeiro cartão aqui, em uma questão ou ao selecionar um trecho de um resumo.":"Nenhum cartão com esses filtros."}</p>}
        {lista.length > limite && <button type="button" className="fl-acao" onClick={() => ampliar(n => n + POR_VEZ)}>Mostrar mais {Math.min(POR_VEZ, lista.length - limite)}</button>}
      </>}
  </section>;
}

function Linha({ cartao, dono, ficha, falhar, inicial=false }: { inicial?:boolean; cartao: Cartao; dono: ItemIndice; ficha?: Ficha; falhar: (v: boolean) => void }) {
  const [aberto, abrir] = useState(inicial && (!cartao.fonte || acessoCompleto() === true));
  const { pedir, janela } = usarCota("flashcard");
  const { suspenso = false, marcado = false } = ficha ?? {};
  return <li data-suspenso={suspenso}>
    <details open={aberto} onToggle={e => abrir(e.currentTarget.open)}>
      <summary onClick={e => {
        if (aberto || !cartao.fonte || acessoCompleto() === true) return;
        e.preventDefault();
        void pedir([{ id: cartao.id, semente: JSON.stringify(ficha?.r ?? 0) }]).then(pode => { if (pode?.has(cartao.id)) abrir(true); });
      }}><span className="fl-lista__frente">{simples(cartao.frente)}</span><small>{!cartao.fonte&&"Meu · "}{dono.subtema} · {estado(ficha)}</small></summary>
      {aberto && <div className="fl-lista__cartao"><Frente cartao={cartao} virado /><hr /><Verso cartao={cartao} subtema={dono.subtema} /></div>}
    </details>{janela}
    <span className="fl-lista__acoes">
      {!cartao.fonte&&<BotaoCartao cartao={cartao}/>}
      <button type="button" className="fl-acao" title="Marcar" aria-pressed={marcado} onClick={() => falhar(!marcarCartao(cartao.id, { marcado: !marcado }))}><Flag size={16} fill={marcado ? "currentColor" : "none"} aria-hidden="true" /><span>{marcado ? "Marcado" : "Marcar"}</span></button>
      <button type="button" className="fl-acao" title={suspenso ? "Reativar" : "Suspender"} aria-pressed={suspenso} onClick={() => falhar(!marcarCartao(cartao.id, { suspenso: !suspenso }))}>{suspenso ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}<span>{suspenso ? "Reativar" : "Suspender"}</span></button>
    </span>
  </li>;
}

/** Abrir um resultado não conta como revisão. Só precisamos baixar o baralho dono do cartão. */
export function CartaoDaBusca({baralhos,id}:{baralhos:ItemIndice[];id:string}){
  const dono=baralhos.find(b=>b.ids.includes(id));
  const {valor,tentar}=useCarga(id,()=>dono&&!dono.pessoais?carregarBaralho(dono.caminho):Promise.resolve(null));
  const cartao=dono?.pessoais?.find(c=>c.id===id)??valor?.cartoes.find(c=>c.id===id);
  const progresso=useProgresso();
  const [erro,falhar]=useState(false);
  return <section className="fl">
    <header className="fl-barra"><a className="fl-link" href="#/flashcards/cartoes">Todos os cartões</a><h1>{dono?.subtema??"Cartão"}</h1></header>
    {erro&&<p role="alert">Não foi possível guardar neste navegador.</p>}
    {valor===undefined?<Esqueleto parado>Abrindo o cartão…</Esqueleto>
      :dono&&cartao?<ul className="fl-lista"><Linha inicial cartao={cartao} dono={dono} ficha={progresso.cartoes[id]} falhar={falhar}/></ul>
      :dono&&valor===null?<p role="alert">Não foi possível abrir o cartão. <button className="fl-link" onClick={tentar}>Tentar de novo</button></p>
      :<p>Cartão não encontrado.</p>}
  </section>;
}
