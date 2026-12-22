import {BotaoCartao} from "./Editor";
import {useMemo,useState} from "react";
import {ChevronDown,LayoutList,Search} from "lucide-react";
import {normal} from "../biblioteca/dados";
import {emblemaDaArea} from "../treino/temas/areas";
import {EmblemaArea} from "../treino/temas/EmblemaArea";
import {contar,montarFila,noRecorte,porArea,saldoDoDia,type Contagem} from "./fila";
import {LIMITE_MAXIMO,mudarLimites,useEstudoSemLogin,useProgresso,type Progresso} from "./progresso";
import {usarAcesso} from "../treino/niveis";
import type {ItemIndice} from "./tipos";

/** A entrada: os baralhos por área e subtema, com o que há para hoje em cada um. */
export function ListaBaralhos({ baralhos }: { baralhos: ItemIndice[] }) {
  const progresso = useProgresso();
  const [busca, buscar] = useState("");
  const fechado = usarAcesso("flashcards") === "fechado";
  const agora = Date.now();
  const saldo = saldoDoDia(progresso, agora);
  const semLogin = useEstudoSemLogin(progresso);
  const areas = useMemo(() => {
    const q = normal(busca);
    return porArea(baralhos).map(a => ({ ...a, baralhos: normal(a.nome).includes(q) ? a.baralhos : a.baralhos.filter(b => normal(b.subtema).includes(q)) })).filter(a => a.baralhos.length);
  }, [baralhos, busca]);
  const contagem = (itens: ItemIndice[]) => contar(montarFila(itens.flatMap(b => b.ids), progresso, agora, saldo));
  const tudo = contagem(noRecorte(baralhos, ""));
  const total = tudo.novos + tudo.aprender + tudo.revisar;

  return <section className="fl">
    <header className="fl-cabeca">
      <div>
        <h1>Flashcards</h1>
        <p>{!baralhos.length ? "Pergunta na frente, resposta no verso, e cada cartão volta no dia certo."
          : total ? <>Para hoje, <strong>{total.toLocaleString("pt-BR")} {total === 1 ? "cartão" : "cartões"}</strong> em todos os baralhos.</> : "Tudo em dia. Os próximos cartões voltam na data marcada."}</p>
      </div>
      {total > 0 && <a className="fl-mostrar" href="#/flashcards/estudar">Estudar tudo</a>}
    </header>
    <nav className="fl-atalhos"><BotaoCartao/><a className="fl-link" href="#/flashcards/meus">Meus cartões</a><a className="fl-link" href="#/flashcards/agenda">Agenda de flashcards</a></nav>
    {semLogin && <SemLogin {...semLogin} />}
    {!baralhos.length ? <div className="fl-vazio">
      <h2>Os primeiros baralhos estão chegando</h2>
      <p>Cada cartão sai de uma questão comentada e mostra o livro, o capítulo e a página de onde veio. Assim que o primeiro baralho for publicado, ele aparece aqui.</p>
      <p><a className="fl-link" href="#/treinar">Treinar questões</a> <a className="fl-link" href="#/revisao">Revisar as questões de hoje</a></p>
    </div> : <>
      <div className="fl-ferramentas">
        <label className="fl-busca"><Search size={17} aria-hidden="true" /><input type="search" value={busca} onChange={e => buscar(e.target.value)} placeholder="Buscar área ou subtema" aria-label="Buscar área ou subtema" /></label>
        <a className="fl-link" href="#/flashcards/cartoes"><LayoutList size={17} aria-hidden="true" /> Todos os cartões</a>
      </div>
      <div className="fl-baralhos">
        <p className="fl-colunas" aria-hidden="true"><span>Baralho</span><span>Novos</span><span>A aprender</span><span>A revisar</span></p>
        {areas.map(a => <details key={a.caminho} open>
          <summary>
            <ChevronDown size={17} className="fl-seta" aria-hidden="true" />
            {emblemaDaArea(a.nome) < 13 && <EmblemaArea area={a.nome} />}
            <a href={"#/flashcards/estudar/" + a.caminho} aria-label={"Estudar " + a.nome}>{a.nome}</a>
            <Numeros {...contagem(a.baralhos)} />
          </summary>
          <ul>{a.baralhos.map(b => <li key={b.caminho}><a href={"#/flashcards/estudar/" + b.caminho}>
            <span>{b.subtema}</span><Numeros {...contagem([b])} />
          </a></li>)}</ul>
        </details>)}
        {!areas.length && <p className="fl-nada">Nenhum baralho com esse nome.</p>}
      </div>
      {!fechado && <Limites key={progresso.limites.em} progresso={progresso} saldo={saldo} />}
    </>}
  </section>;
}

function Numeros({ novos, aprender, revisar }: Contagem) {
  return <span className="fl-numeros">
    <b data-tipo="novos" data-zero={!novos}>{novos}<span className="fl-so-leitor"> novos, </span></b>
    <b data-tipo="aprender" data-zero={!aprender}>{aprender}<span className="fl-so-leitor"> a aprender, </span></b>
    <b data-tipo="revisar" data-zero={!revisar}>{revisar}<span className="fl-so-leitor"> a revisar</span></b>
  </span>;
}

export function Limites({ progresso, saldo }: { progresso: Progresso; saldo: ReturnType<typeof saldoDoDia> }) {
  const [novos, mudarNovos] = useState(String(progresso.limites.novos));
  const [revisoes, mudarRevisoes] = useState(String(progresso.limites.revisoes));
  const [erro, falhar] = useState(false);
  const igual = Number(novos) === progresso.limites.novos && Number(revisoes) === progresso.limites.revisoes;
  const campo = (rotulo: string, valor: string, mudar: (v: string) => void, feitos: number) => <label>
    <span>{rotulo}</span>
    <input type="number" inputMode="numeric" min={0} max={LIMITE_MAXIMO} value={valor} onChange={e => mudar(e.target.value)} />
    <small>{feitos} hoje</small>
  </label>;
  return <form className="fl-limites" onSubmit={e => { e.preventDefault(); falhar(!mudarLimites(Number(novos), Number(revisoes))); }}>
    <div><h2>Limite por dia</h2><p>Vale para a soma de todos os baralhos. Os cartões que você errou voltam no mesmo dia, fora do limite.</p></div>
    {campo("Novos", novos, mudarNovos, saldo.novosFeitos)}
    {campo("Revisões", revisoes, mudarRevisoes, saldo.revisoesFeitas)}
    <button type="submit" className="fl-acao" disabled={igual || !novos || !revisoes}>Guardar</button>
    {erro && <p className="fl-erro" role="alert">Não foi possível guardar neste navegador.</p>}
  </form>;
}

function SemLogin({ cartoes, trazer }: { cartoes: number; trazer: () => boolean }) {
  const [erro, falhar] = useState(false);
  return <p className="fl-sem-login">
    <span>Este aparelho tem {cartoes === 1 ? "1 cartão estudado" : cartoes + " cartões estudados"} sem login. {erro && <strong role="alert">Não foi possível copiar agora.</strong>}</span>
    <button type="button" className="fl-link" onClick={() => falhar(!trazer())}>É meu, levar para a conta</button>
  </p>;
}
