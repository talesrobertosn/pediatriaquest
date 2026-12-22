import {lembrar,Nuvem} from "../componentes/Nuvem";
import { useEffect } from "react";
import { fichas } from "../../nucleo/fontes";
import { Objeto } from "../componentes/Objeto";
import { ferramentaPorId } from "../../nucleo/registro";
import { FormularioFerramenta } from "../componentes/FormularioFerramenta";
import { NaoEncontrada } from "./NaoEncontrada";
import { usarAcesso } from "../treino/niveis";
import { BotoesConta } from "../componentes/ConviteConta";
import { SoParaVer } from "../componentes/Exemplo";

export const Calculadora = ({ id }: { id: string }) => {
  const f = ferramentaPorId(id);
  const fechada = usarAcesso("calculadoras") === "fechado";
  useEffect(() => {
    if (f) lembrar(f.id);
  }, [f]);
  if (!f) return <NaoEncontrada />;
  const ficha=fichas[f.id];
  return (
    <div className="pagina calc-detalhe">
      <div className="calc-voltar"><a href="#/calculadoras">← Calculadoras</a><span>{f.grupo}</span></div>
      <details className="calc-trocar"><summary>Trocar calculadora</summary><Nuvem atual={id}/></details>
      <div className="calc-titulo"><Objeto id={id}/><h1>{f.nome}</h1></div>
      <p className="publico">{f.publico}</p>
      <p className="calc-desc">{f.descricao}</p>
      {f.fonteExterna && <p className="calc-alerta">Esta tabela não está nos livros da biblioteca; fonte: <a href={f.fonteExterna.url} target="_blank" rel="noopener noreferrer">{f.fonteExterna.texto} <span>(abre em nova aba)</span></a>.</p>}
      <button type="button" className="botao" onClick={()=>{
        document.getElementById("fonte-calculo")?.focus();
      }}>Consultar fonte</button>
      {fechada ? <>
        <div className="calc-trava"><p><strong>Entre para preencher.</strong> Você pode ver os campos, a explicação e a fonte. Para fazer a conta, é preciso ter uma conta no site.</p><BotoesConta /></div>
        <SoParaVer motivo="calculadora"><FormularioFerramenta key={f.id} ferramenta={f} /></SoParaVer>
      </> : <FormularioFerramenta key={f.id} ferramenta={f} />}
      <section className="bloco detalhes">
        <h2>Entenda a conta</h2>
        <h3>O que é</h3>
        <p>{f.descricao} {f.publico}</p>
        <h3>Como usar</h3>
        <p>Preencha os campos na unidade indicada. Use “Próximo campo” para localizar o que falta e “Ver resultado” para conferir a conta.</p>
        {f.metodo && <p>{f.metodo}</p>}
        <h3>Interpretação</h3>
        <p>{f.cuidado}</p>
        <h3 id="fonte-calculo" tabIndex={-1}>Fonte</h3>
        {ficha ? <ul>{ficha.fontes.map(ref=><li key={ref.texto}>
          {ref.url ? <a href={ref.url} target="_blank" rel="noopener noreferrer">{ref.texto} <span>(abre em nova aba)</span></a> : ref.texto}
        </li>)}</ul> : <p>Fonte a confirmar.</p>}
        {f.revisao!=="aprovada" && <p><strong>Aguardando revisão da pediatra.</strong> {ficha && <><br/>Fonte a confirmar<br/>{ficha.pendencia}</>}</p>}
        <p className="origem">
          {f.origem.pasta.startsWith("terceiros/")
            ? <>Motor de cálculo: {f.origem.projeto}, licença {f.origem.licenca} (<a href="#/creditos">créditos</a>).</>
            : <>Motor de cálculo: próprio do Ped Questões, com testes automáticos.</>}{" "}
          Revisão clínica: {f.revisao === "aprovada" ? "aprovada" : "pendente"}.
        </p>
      </section>
    </div>
  );
};
