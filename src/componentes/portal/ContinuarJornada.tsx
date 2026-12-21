import { ArrowRight } from "lucide-react";
import { IconeMenu } from "./IconeMenu";
import type { Jornada } from "./jornada";
import { href } from "./rotas";

/**
 * Continue sua jornada: no alto, o cartão grande da sessão em andamento (retoma a MESMA sessão); ao lado, três cartões
 * com o mesmo peso: o cronograma, a revisão de hoje e o último resumo. Quando um deles não tem dado, o cartão vira um
 * convite para a ferramenta, e a grade nunca fica torta. Os números vêm do que está salvo neste aparelho.
 */
const BLOCOS = 20;

export function ContinuarJornada({ jornada, aoIr }: { jornada: Jornada; aoIr?: () => void }) {
  const { pendente, plano, revisarHoje, leitura } = jornada;
  const pct = pendente ? Math.round((pendente.feitas / pendente.total) * 100) : 0;
  const cheios = Math.round((pct / 100) * BLOCOS);
  const dias = plano.diasAteProva;
  return (
    <section className="pt-jornada" aria-labelledby="pt-jornada-titulo">
      <h3 id="pt-jornada-titulo" className="pt-rotulo">Continue sua jornada</h3>
      <div className="pt-jornada-topo">
        {pendente ? (
          <a className="pt-sessao" href={href(pendente.destino)} onClick={aoIr} aria-label={`Continuar de onde parei: ${pendente.titulo}, ${pendente.feitas} de ${pendente.total} questões respondidas`}>
            <span className="pt-sessao__moldura" aria-hidden="true"><IconeMenu nome="treinar" /></span>
            <span className="pt-sessao__texto">
              <span className="pt-sessao__eyebrow">Sessão em andamento</span>
              <strong>Continuar de onde parei</strong>
              <span className="pt-sessao__conta">{pendente.titulo} · <b>{pendente.feitas}</b> de <b>{pendente.total}</b> respondidas</span>
              <span className="pt-blocos" aria-hidden="true">
                {Array.from({ length: BLOCOS }, (_, i) => <i key={i} className={i < cheios ? "cheio" : undefined} />)}
                <b>{pct}%</b>
              </span>
            </span>
            <span className="pt-sessao__acao">Retomar <ArrowRight size={16} aria-hidden="true" /></span>
          </a>
        ) : (
          <a className="pt-sessao pt-sessao--nova" href={href("/treinar")} onClick={aoIr}>
            <span className="pt-sessao__moldura" aria-hidden="true"><IconeMenu nome="treinar" /></span>
            <span className="pt-sessao__texto">
              <span className="pt-sessao__eyebrow">Nenhuma sessão aberta</span>
              <strong>Começar uma sessão</strong>
              <span className="pt-sessao__conta">Escolha os temas e a quantidade de questões.</span>
            </span>
            <span className="pt-sessao__acao">Treinar <ArrowRight size={16} aria-hidden="true" /></span>
          </a>
        )}
      </div>

      <ul className="pt-painel">
        <li>{plano.temData && dias !== null ? (
          <a className="pt-cartao pt-cartao--crono" href={href("/cronograma")} onClick={aoIr}>
            <span className="pt-cartao__topo"><IconeMenu nome="cronograma" /><span>Cronograma</span></span>
            <span className="pt-cartao__meio">
              {dias > 0 && <b className="pt-cartao__numero">{dias}</b>}
              <span className="pt-cartao__linhas">
                <strong>{dias < 0 ? "A data da prova já passou" : dias === 0 ? "Hoje é o TEP" : dias === 1 ? "dia até o TEP" : "dias até o TEP"}</strong>
                <small>{dias < 0 ? "Hora de montar o próximo plano." : plano.respostasHoje === 1 ? "1 resposta hoje." : `${plano.respostasHoje} respostas hoje.`}</small>
              </span>
            </span>
            <span className="pt-cartao__acao">Ver o plano de hoje <ArrowRight size={14} aria-hidden="true" /></span>
          </a>
        ) : (
          <a className="pt-cartao pt-cartao--convite" href={href("/cronograma")} onClick={aoIr}>
            <span className="pt-cartao__topo"><IconeMenu nome="cronograma" /><span>Cronograma</span></span>
            <span className="pt-cartao__linhas"><strong>Seu plano até a prova</strong><small>Informe a data do TEP e o seu ritmo de estudo.</small></span>
            <span className="pt-cartao__acao">Montar o cronograma <ArrowRight size={14} aria-hidden="true" /></span>
          </a>
        )}</li>
        <li><a className={"pt-cartao pt-cartao--revisao" + (jornada.temHistorico ? "" : " pt-cartao--convite")} href={href("/revisao")} onClick={aoIr}>
          <span className="pt-cartao__topo"><IconeMenu nome="medalha-8" /><span>Revisões de hoje</span></span>
          <span className="pt-cartao__meio">
            {revisarHoje > 0 && <b className="pt-cartao__numero">{revisarHoje}</b>}
            <span className="pt-cartao__linhas">
              <strong>{revisarHoje === 1 ? "questão volta hoje" : revisarHoje > 0 ? "questões voltam hoje" : jornada.temHistorico ? "Tudo em dia" : "Nada para rever ainda"}</strong>
              <small>{revisarHoje ? "Revise antes de avançar: é o que mais fixa." : jornada.temHistorico ? "Nada para revisar hoje." : "As questões respondidas voltam aqui no dia certo."}</small>
            </span>
          </span>
          <span className="pt-cartao__acao">{revisarHoje ? "Revisar agora" : "Abrir a revisão"} <ArrowRight size={14} aria-hidden="true" /></span>
        </a></li>
        <li>{leitura ? (
          <a className="pt-cartao pt-cartao--leitura" href={href("/resumos/" + encodeURIComponent(leitura.id))} onClick={aoIr}>
            <span className="pt-cartao__topo"><IconeMenu nome="resumos" /><span>Último resumo</span></span>
            <span className="pt-cartao__linhas">
              <strong className="pt-cartao__titulo">{leitura.titulo}</strong>
              <small>{leitura.lido ? "Marcado como lido." : "Volta no trecho em que você parou."}</small>
            </span>
            <span className="pt-cartao__acao">{leitura.lido ? "Reler" : "Continuar lendo"} <ArrowRight size={14} aria-hidden="true" /></span>
          </a>
        ) : (
          <a className="pt-cartao pt-cartao--convite" href={href("/resumos")} onClick={aoIr}>
            <span className="pt-cartao__topo"><IconeMenu nome="resumos" /><span>Resumos</span></span>
            <span className="pt-cartao__linhas"><strong>Os resumos do TEP</strong><small>Comece um resumo e ele fica aqui para você continuar.</small></span>
            <span className="pt-cartao__acao">Abrir a biblioteca <ArrowRight size={14} aria-hidden="true" /></span>
          </a>
        )}</li>
      </ul>
    </section>
  );
}
