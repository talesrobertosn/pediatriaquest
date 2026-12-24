import {Esqueleto} from "../componentes/EsperaTurma";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,EyeOff,Flag,Undo2} from "lucide-react";
import {SaldoCota,usarCota} from "../componentes/Cota";
import {acessoCompleto} from "../treino/cota";
import {chaveDoDia,diasEntre} from "../util/dia";
import {NOTAS,prazo,type Nota} from "./agenda";
import {carregarBaralho,useCarga} from "./baralhos";
import {Frente,Verso} from "./Conteudo";
import {deAmanha,contar,montarFila,noRecorte,proximaData,proximo} from "./fila";
import {desfazerResposta,lerProgresso,marcarCartao,responderCartao,useProgresso,type Ficha} from "./progresso";
import type {ItemIndice} from "./tipos";

type Passo = { id: string; antes: Ficha | undefined; nota: Nota | null };
const plural = (n: number, um: string, varios: string) => n.toLocaleString("pt-BR") + " " + (n === 1 ? um : varios);
export function quando(ms: number, agora = Date.now()) {
  const dias = diasEntre(chaveDoDia(agora), chaveDoDia(ms));
  return dias <= 0 ? "hoje" : dias === 1 ? "amanhã" : "em " + dias + " dias";
}

/** A tela de estudo. A fila sai sempre do que está gravado: fechar no meio e voltar continua do mesmo ponto. */
export function Estudo({ baralhos, caminho, titulo, adiantar=false }: { adiantar?:boolean; baralhos: ItemIndice[]; caminho: string; titulo: string }) {
  const progresso = useProgresso();
  const donos = useMemo(() => {
    const m = new Map<string, ItemIndice>();
    for (const b of noRecorte(baralhos, caminho)) for (const id of b.ids) m.set(id, b);
    return m;
  }, [baralhos, caminho]);
  const ids = useMemo(() => [...donos.keys()], [donos]);
  const [amanha]=useState(()=>adiantar?deAmanha(ids,progresso):[]);
  const montar=useCallback((p:typeof progresso,agora=Date.now())=>{
    if(!adiantar)return montarFila(ids,p,agora);
    const lote=amanha.filter(id=>donos.has(id));
    return montarFila(lote,p,agora,undefined,true);
  },[adiantar,ids,amanha,donos]);
  const escolher = useCallback(() => { const p = lerProgresso(); return proximo(montar(p), p); }, [montar]);
  const [atual, fixar] = useState<string | null>(escolher);
  const [virado, virar] = useState(false);
  const [passos, anotar] = useState<Passo[]>([]);
  const [erro, falhar] = useState(false);
  const [recado, avisar] = useState("");
  const inicio = useRef(Date.now());
  const duracao = useRef(0);
  const mesa = useRef<HTMLElement>(null);

  const { pedir, janela } = usarCota("flashcard");
  const naTela = useRef(atual);
  naTela.current = atual;

  const agora = Date.now();
  const fila = montar(progresso, agora);
  const conta = contar(fila);
  const ficha = atual ? progresso.cartoes[atual] : undefined;
  const dono = atual ? donos.get(atual) : undefined;
  const baralho = useCarga(dono?.caminho ?? "", () => dono && !dono.pessoais ? carregarBaralho(dono.caminho) : Promise.resolve(null));
  const cartao = dono?.pessoais?.find(c=>c.id===atual) ?? baralho.valor?.cartoes.find(c => c.id === atual);
  const tipo = !ficha?.r ? "novos" : ficha.r.c ? "revisar" : "aprender";

  // O cartão na tela fica até ser respondido. Se outra aba ou outro aparelho já o respondeu, passa para o próximo.
  const naFila = !!atual && [fila.aprender, fila.revisar, fila.novos].some(l => l.includes(atual));
  useEffect(() => { if (!naFila) { fixar(escolher()); virar(false); } }, [naFila, escolher, progresso]);
  useEffect(() => { if (atual === null) duracao.current = Date.now() - inicio.current; }, [atual]);

  const seguir = useCallback((passo: Passo) => {
    falhar(false); anotar(l => [...l, passo]); virar(false); fixar(escolher());
    mesa.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [escolher]);
  const mostrar = useCallback(() => {
    if (!cartao) return;
    const abrir = () => { virar(true); avisar(""); mesa.current?.focus({ preventScroll: true }); };
    // Os cartões da própria pessoa não contam. Virar de novo o mesmo cartão, antes de avaliar, também não.
    if (dono?.pessoais || acessoCompleto() === true) { abrir(); return; }
    void pedir([{ id: cartao.id, semente: JSON.stringify(ficha?.r ?? 0) }]).then(pode => { if (pode?.has(cartao.id) && naTela.current === cartao.id) abrir(); });
  }, [cartao, dono, ficha, pedir]);
  const responder = useCallback((nota: Nota) => {
    if (!atual || !virado || !cartao) return;
    const antes = lerProgresso().cartoes[atual];
    if (!responderCartao(atual, nota)) { falhar(true); return; }
    avisar(""); seguir({ id: atual, antes, nota });
  }, [atual, virado, cartao, seguir]);
  const suspender = useCallback(() => {
    if (!atual) return;
    const antes = lerProgresso().cartoes[atual];
    if (!marcarCartao(atual, { suspenso: true })) { falhar(true); return; }
    avisar("Cartão suspenso. Ele não aparece mais até você reativar em Todos os cartões."); seguir({ id: atual, antes, nota: null });
  }, [atual, seguir]);
  const marcar = useCallback(() => {
    if (atual) falhar(!marcarCartao(atual, { marcado: !lerProgresso().cartoes[atual]?.marcado }));
  }, [atual]);
  const desfazer = useCallback(() => {
    const passo = passos[passos.length - 1];
    if (!passo) return;
    const ok = passo.nota ? desfazerResposta(passo.id, passo.antes?.r) : marcarCartao(passo.id, { suspenso: false });
    if (!ok) { falhar(true); return; }
    falhar(false); anotar(l => l.slice(0, -1)); fixar(passo.id); virar(false);
    avisar(passo.nota ? "Resposta desfeita." : "O cartão voltou para a fila.");
    mesa.current?.focus({ preventScroll: true });
  }, [passos]);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement;
      if (e.repeat || e.altKey || alvo.closest("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); desfazer(); return; }
      if (e.ctrlKey || e.metaKey) return;
      // Em cima de um botão ou link, espaço e Enter continuam sendo dele.
      if (e.key === " " && !alvo.closest("button, a, summary")) { e.preventDefault(); if (!virado) mostrar(); return; }
      if (/^[1-4]$/.test(e.key)) responder(NOTAS[Number(e.key) - 1].id);
      else if (e.key.toLowerCase() === "m") marcar();
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [virado, mostrar, responder, desfazer, marcar]);

  const barra = <header className="fl-barra">
    <a className="fl-link" href="#/flashcards"><ArrowLeft size={17} aria-hidden="true" /> Baralhos</a>
    <h1>{titulo}</h1>
    <button type="button" className="fl-acao" onClick={desfazer} disabled={!passos.length} title="Desfazer (Z)" aria-keyshortcuts="Z"><Undo2 size={17} aria-hidden="true" /><span>Desfazer</span></button>
  </header>;
  const avisos = <>
    {erro && <p className="fl-erro" role="alert">Não foi possível guardar neste navegador. Libere espaço e tente de novo; o cartão continua aqui.</p>}
    <p className="fl-recado" role="status">{recado}</p>
    <SaldoCota tipo="flashcard" />{janela}
  </>;

  if (!atual) return <section className="fl fl-estudo">{barra}{avisos}
    <Fim passos={passos} tempo={duracao.current} fila={fila} volta={proximaData(ids, progresso, agora)} limites={progresso.limites} />
  </section>;

  return <section className="fl fl-estudo" aria-label={"Estudo: " + titulo}>
    {barra}
    <ul className="fl-contagem" aria-label="Faltam hoje">
      <li data-tipo="novos" data-atual={tipo === "novos"}><b>{conta.novos}</b> {conta.novos === 1 ? "novo" : "novos"}</li>
      <li data-tipo="aprender" data-atual={tipo === "aprender"}><b>{conta.aprender}</b> a aprender</li>
      <li data-tipo="revisar" data-atual={tipo === "revisar"}><b>{conta.revisar}</b> a revisar</li>
    </ul>
    {avisos}
    <article className="fl-cartao" ref={mesa} tabIndex={-1} aria-label={virado ? "Cartão com a resposta" : "Cartão, só a pergunta"} aria-busy={!cartao}>
      <div className="fl-cartao__topo">
        <span>{dono?.pessoais&&"Meu · "}{dono?.subtema}</span>
        <span className="fl-cartao__acoes">
          <button type="button" className="fl-acao" aria-pressed={!!ficha?.marcado} onClick={marcar} title="Marcar para achar depois (M)" aria-keyshortcuts="M"><Flag size={16} fill={ficha?.marcado ? "currentColor" : "none"} aria-hidden="true" /><span>{ficha?.marcado ? "Marcado" : "Marcar"}</span></button>
          <button type="button" className="fl-acao" onClick={suspender} title="Tirar este cartão da fila"><EyeOff size={16} aria-hidden="true" /><span>Suspender</span></button>
        </span>
      </div>
      {cartao ? <>
        <Frente cartao={cartao} virado={virado} />
        {virado && <><hr /><Verso key={cartao.id} cartao={cartao} subtema={dono!.subtema} /></>}
      </> : baralho.valor === undefined ? <Esqueleto parado>Abrindo o cartão…</Esqueleto>
        : <p role="alert">Não foi possível abrir este cartão. {baralho.valor === null
          ? <button type="button" className="fl-link" onClick={baralho.tentar}>Tentar de novo</button>
          : <button type="button" className="fl-link" onClick={() => location.reload()}>Recarregar a página</button>}</p>}
    </article>
    <div className="fl-respostas">
      {!virado ? <button type="button" className="fl-mostrar" onClick={mostrar} disabled={!cartao} aria-keyshortcuts="Space">Mostrar resposta <kbd>espaço</kbd></button>
        : <div className="fl-notas" role="group" aria-label="Como foi?">
          {NOTAS.map((n, i) => <button key={n.id} type="button" data-nota={n.id} onClick={() => responder(n.id)} aria-keyshortcuts={String(i + 1)}>
            <small>{prazo(ficha?.r, n.id, agora)}</small><strong>{n.nome}</strong><kbd aria-hidden="true">{i + 1}</kbd>
          </button>)}
        </div>}
    </div>
  </section>;
}

function Fim({ passos, tempo, fila, volta, limites }: {
  passos: Passo[]; tempo: number; fila: ReturnType<typeof montarFila>; volta: number | null; limites: { novos: number; revisoes: number };
}) {
  const respostas = passos.filter(p => p.nota);
  const cartoes = new Set(respostas.map(p => p.id)).size;
  const minutos = Math.max(1, Math.round(tempo / 60000));
  return <div className="fl-fim">
    <h2>{respostas.length ? "Por hoje é isso" : "Nada para hoje aqui"}</h2>
    {respostas.length > 0 && <>
      <p>{plural(cartoes, "cartão estudado", "cartões estudados")} com {plural(respostas.length, "resposta", "respostas")}, em cerca de {minutos} min.</p>
      <dl>{NOTAS.map(n => <div key={n.id} data-nota={n.id}><dt>{n.nome}</dt><dd>{respostas.filter(p => p.nota === n.id).length}</dd></div>)}</dl>
    </>}
    {volta !== null && <p>A próxima revisão daqui volta <strong>{quando(volta)}</strong>.</p>}
    {fila.revisoesAlem > 0 && <p>{plural(fila.revisoesAlem, "revisão ficou", "revisões ficaram")} para depois: o limite de hoje é de {limites.revisoes}.</p>}
    {fila.novosAlem > 0 && <p>Ainda há {plural(fila.novosAlem, "cartão novo", "cartões novos")}. O limite de hoje é de {limites.novos}; se quiser seguir, aumente em Baralhos.</p>}
    <p className="fl-fim__acoes"><a className="fl-mostrar" href="#/flashcards">Voltar aos baralhos</a></p>
  </div>;
}
