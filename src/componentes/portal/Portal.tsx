import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, X } from "lucide-react";
import { ferramentas } from "../../../nucleo/catalogo";
import { Animado } from "../Animado";
import { nomes, useTurma } from "../Turma";
import { BuscaPortal } from "./BuscaPortal";
import { ContinuarJornada } from "./ContinuarJornada";
import { IconeMenu } from "./IconeMenu";
import { lerJornada, type Jornada } from "./jornada";
import { GRUPOS, PRINCIPAIS, SO_NA_BUSCA, atualNoMenu, href, type Grupo, type Pagina } from "./rotas";
import { AcessoConta } from "../AcessoConta";
import "./portal.css";
import { CapaInvestiga } from "../../investiga/Capa";


/**
 * O menu do site, no desenho do Portal do Orto Questões: de cima para baixo, quem acompanha o estudo e a sequência,
 * a busca, os oito atalhos, a jornada (a sessão para retomar e o que está pendente hoje) e as outras páginas em
 * quatro grupos curtos. Rotas, nomes e selos vêm de rotas.ts. Abre como janela (MenuModal) e como página (#/menu).
 */
const cumprimento = (h: number) => (h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite");

function linhaDaSequencia({ streak, meta }: Jornada) {
  const hoje = Math.min(streak.hojeContagem, meta);
  if (streak.atual === 0) return streak.hojeContagem ? `Comece a sua sequência: ${hoje} de ${meta} questões hoje.` : `Responda ${meta} questões por dia para começar a sua sequência.`;
  return `${streak.atual === 1 ? "1 dia seguido" : `${streak.atual} dias seguidos`}${streak.metaHojeAtingida ? " · meta de hoje feita" : ` · hoje ${hoje} de ${meta}`}`;
}

/** As calculadoras que a pessoa marcou com a estrela entram no grupo Plantão (até quatro). */
function grupoPlantao(base: Grupo): Grupo {
  let favoritas: Pagina[] = [];
  try {
    const ids: unknown = JSON.parse(localStorage.getItem("ped:calc:favoritas") ?? "[]");
    if (Array.isArray(ids)) favoritas = ferramentas.filter((f) => ids.includes(f.id)).slice(0, 4)
      .map((f) => ({ destino: "/calculadoras/" + f.id, rotulo: f.nome, texto: "Calculadora favorita · " + f.grupo, icone: "calculadoras" as const }));
  } catch { /* sem armazenamento, só as páginas fixas */ }
  return { ...base, itens: [...favoritas, ...base.itens] };
}

function Selo({ texto }: { texto: string }) {
  return <span className={"pt-novo" + (texto === "Novo" ? "" : " pt-novo--calmo")}>{texto}</span>;
}

export function Portal({ caminho, fechar, focarBusca = false }: { caminho: string; fechar?: () => void; focarBusca?: boolean }) {
  const { guia, pausa } = useTurma();
  const [digitando, definirDigitando] = useState(false);
  const jornada = useMemo(() => lerJornada(), []);
  const grupos = useMemo(() => GRUPOS.map((g) => (g.id === "plantao" ? grupoPlantao(g) : g)), []);
  const todas = [...PRINCIPAIS, ...grupos.flatMap((g) => g.itens)];
  const atual = atualNoMenu(caminho, todas);
  const paginasBusca = [...PRINCIPAIS, ...GRUPOS.flatMap((g) => g.itens), ...SO_NA_BUSCA];
  const Titulo = fechar ? "h2" : "h1";

  return (
    <>
      <header className="pt-cabeca">
        <div className="pt-cabeca__linha">
          <div className="pt-saudacao">
            <span className="pt-saudacao__guia"><Animado personagem={guia} tamanho={64} acao="aceno" quieto={pausa || digitando || !!document.querySelector(".ped-sessao,.sn-tempo,.quarto-turma[data-pausa=true]")} /></span>
            <span className="pt-saudacao__texto">
              <strong>{cumprimento(new Date().getHours())}</strong>
              <small>{linhaDaSequencia(jornada)}</small>
            </span>
            <Titulo id="pt-titulo" className="so-leitor">Menu, com {nomes[guia]}</Titulo>
          </div>
          <AcessoConta fechar={fechar} />
          {fechar && <button type="button" className="pt-fechar" onClick={fechar} aria-label="Fechar o menu"><X size={20} aria-hidden="true" /></button>}
        </div>
        <BuscaPortal paginas={paginasBusca} aoIr={fechar} focar={focarBusca} aoDigitar={definirDigitando} />
      </header>
      <div className={"pt-corpo" + (digitando ? " pt-corpo--buscando" : "")}>
        <section aria-labelledby="pt-atalhos-titulo">
          <h3 id="pt-atalhos-titulo" className="pt-rotulo">Ferramentas de estudo</h3>
          <nav className="pt-atalhos" aria-label="Ferramentas de estudo">
            {PRINCIPAIS.map((p) => (
              <a key={p.destino} className="pt-atalho" href={href(p.destino)} onClick={fechar} aria-current={atual === p.destino ? "page" : undefined}>
                <span className="pt-atalho__icone">{p.destino==="/investiga"?<CapaInvestiga/>:<IconeMenu nome={p.icone} />}</span>
                <span className="pt-atalho__texto">
                  <strong>{p.rotulo}{p.selo && <Selo texto={p.selo} />}</strong>
                  <small>{p.texto}</small>
                </span>
              </a>
            ))}
          </nav>
        </section>

        <ContinuarJornada jornada={jornada} aoIr={fechar} />

        <div className="pt-grupos">
          {grupos.map((g) => (
            <nav key={g.id} className={`pt-grupo pt-grupo--${g.id}`} aria-labelledby={`pt-g-${g.id}`}>
              <h3 id={`pt-g-${g.id}`} className="pt-rotulo">{g.titulo}</h3>
              <ul>
                {g.itens.map((p, i) => (
                  <li key={p.rotulo}>
                    <a className="pt-item" href={href(p.destino)} onClick={fechar} aria-current={!p.trecho && atual === p.destino ? "page" : undefined}
                      style={{ "--atraso": `${i * 18}ms` } as CSSProperties}>
                      <IconeMenu nome={p.icone} />
                      <span className="pt-item__texto"><strong>{p.rotulo}{p.selo && <Selo texto={p.selo} />}</strong><small>{p.texto}</small></span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <footer className="pt-chao">
        <a href={href("/sobre")} onClick={fechar}>O projeto</a>
        <a href={href("/creditos")} onClick={fechar}>Créditos</a>
        <span>O histórico fica no navegador até você enviar uma cópia à conta.</span>
      </footer>
    </>
  );
}

export function MenuModal({ buscar, encerrar, caminho }: { buscar: boolean; encerrar: () => void; caminho: string }) {
  const caixa = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = caixa.current!;
    const anterior = document.activeElement as HTMLElement | null;
    // A devolução de foco do diálogo pode colocar o cursor no começo da busca.
    const selecao = anterior instanceof HTMLInputElement && anterior.type === "search"
      ? {campo: anterior, inicio: anterior.selectionStart, fim: anterior.selectionEnd, sentido: anterior.selectionDirection}
      : null;
    el.showModal();
    if (!buscar) el.focus();
    const fechar = () => el.close();
    window.addEventListener("hashchange", fechar);
    return () => {
      window.removeEventListener("hashchange", fechar);
      el.close();
      // A troca de largura pode ocultar a barra que abriu a janela.
      const destino = anterior?.matches(".navegacao-mobile__menu, .nav-link--menu") && !anterior.getClientRects().length
        ? [...document.querySelectorAll<HTMLElement>(".navegacao-mobile__menu, .nav-link--menu")].find(btn => btn.getClientRects().length)
        : anterior;
      destino?.focus({ preventScroll: true });
      if (selecao && document.activeElement === selecao.campo && selecao.campo.type === "search") {
        selecao.campo.setSelectionRange(selecao.inicio, selecao.fim, selecao.sentido ?? undefined);
      }
    };
  }, [buscar]);
  return createPortal(
    <dialog className="pt pt--janela" ref={caixa} aria-labelledby="pt-titulo" tabIndex={-1} onClose={(e) => { if (!e.currentTarget.open) encerrar(); }}
      onKeyDown={(e) => {
        e.stopPropagation();
        // O foco dá a volta dentro do menu (sem isso, o Tab depois do último item vai para a barra do navegador).
        if (e.key === "Tab") {
          const itens = [...e.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input")].filter((el) => el.getClientRects().length > 0);
          const primeiro = itens[0], ultimo = itens[itens.length - 1];
          if (e.shiftKey && (e.target === primeiro || e.target === e.currentTarget)) { e.preventDefault(); ultimo?.focus(); }
          else if (!e.shiftKey && e.target === ultimo) { e.preventDefault(); primeiro?.focus(); }
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); caixa.current?.querySelector("input")?.focus(); }
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <Portal caminho={caminho} fechar={() => caixa.current?.close()} focarBusca={buscar} />
    </dialog>, document.body,
  );
}
