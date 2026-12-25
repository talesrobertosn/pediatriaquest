import {Retrato} from "../componentes/Retrato";
import gigi from "../arte/turma/consulta-gigi-0.webp";
import {EsperaDaRota} from "../componentes/EsperaTurma";
import { usarFerramenta } from "../calculadoras/sobDemanda";
import {lembrar,Nuvem} from "../componentes/Nuvem";
import { lazy, Suspense, useEffect } from "react";
import { fichas } from "../../nucleo/fontes";
import { Objeto } from "../componentes/Objeto";
import { FormularioFerramenta } from "../componentes/FormularioFerramenta";
import { NaoEncontrada } from "./NaoEncontrada";
import { LIMITES } from "../treino/cota";
import { calculadoraDeConta, curvasDeCrescimento, usarAcesso } from "../treino/niveis";
import { BotoesConta } from "../componentes/ConviteConta";
import { AntesDeUsar, usarAceite } from "../calculadoras/Responsabilidade";
import { SoParaVer } from "../componentes/Exemplo";

declare const __DOSES_LIBERADAS__: boolean;
const Mesa = import.meta.env.DEV || __DOSES_LIBERADAS__ ? lazy(()=>import("../calculadoras/Mesa")) : null;

const Interativas = lazy(()=>import("../calculadoras/Interativas").then(m=>({default:m.Interativas})));

export const Calculadora = ({ id }: { id: string }) => {
  const curvas = curvasDeCrescimento(id);
  const interativa = curvas || id==="pressao";
  const f = usarFerramenta(id);
  const conta=usarAcesso("calculadoras"), plano=usarAcesso("demaisCalculadoras");
  const acesso=calculadoraDeConta(id)?conta:plano;
  const fechada=acesso!=="livre";
  const {aceito,aceitar}=usarAceite();
  const precisaPlano=!calculadoraDeConta(id)&&plano==="fechado"&&conta==="livre";
  const motivo=precisaPlano?"calculadoraPlano":"calculadora";
  const convite=precisaPlano?<div className="calc-trava"><p><strong>Esta calculadora faz parte do plano.</strong> Com a conta grátis, use as <a href="#/calculadoras/curvas">curvas de crescimento</a> e a <a href="#/calculadoras/pressao">pressão arterial</a>.</p><a className="botao principal" href="#/planos">Ver os planos</a></div>
    :<div className="calc-trava"><p><strong>Entre para preencher.</strong> Você pode consultar os campos, a explicação e a fonte. {!LIMITES||calculadoraDeConta(id)?"A conta grátis libera esta ferramenta.":"Esta ferramenta abre para assinantes."}</p><BotoesConta /></div>;
  useEffect(() => {
    if (f) lembrar(f.id);
  }, [f]);
  if(acesso==="conferindo") return <EsperaDaRota rota={["calculadoras",id]}/>;
  if (Mesa && (id==="doses"||id==="eletrolitos")) {
    const tela=<Mesa key={id} id={id}/>;
    return fechada ? <>{convite}<SoParaVer motivo={motivo}>{tela}</SoParaVer></> : aceito ? tela : <div className="pagina calc-detalhe"><div className="calc-voltar"><a href="#/calculadoras">← Calculadoras</a></div><AntesDeUsar aceitar={aceitar}/></div>;
  }
  if (f===undefined) return <EsperaDaRota rota={["calculadoras",id]}/>;
  if (!f) return <NaoEncontrada />;
  const ficha=fichas[f.id];
  const painel=interativa?<Suspense fallback={<EsperaDaRota rota={["calculadoras",id]}/>}><Interativas id={id} visitante={fechada} key={id+fechada}/></Suspense>:<FormularioFerramenta key={f.id} ferramenta={f} />;
  return (
    <div className="pagina calc-detalhe">
      <div className="calc-voltar"><a href="#/calculadoras">← Calculadoras</a><span>{f.grupo}</span></div>
      <details className="calc-trocar"><summary>Trocar calculadora</summary><Nuvem atual={id}/></details>
      <header className="calc-apresentacao">
      <div className="calc-titulo"><Objeto id={f.id}/><h1>{curvas?"Curvas de crescimento":interativa?"Pressão arterial":f.nome}</h1></div>
      {!interativa&&<p className="publico">{f.publico}</p>}
      <p className="calc-desc">{f.descricao}</p>
      {f.fonteExterna && <p className="calc-alerta">Esta tabela não está nos livros da biblioteca; fonte: <a href={f.fonteExterna.url} target="_blank" rel="noopener noreferrer">{f.fonteExterna.texto} <span>(abre em nova aba)</span></a>.</p>}
      <div className={interativa?"ci-linha":undefined}>
      {interativa&&<a className="botao" href={curvas?"#/calculadoras/pressao":"#/calculadoras/curvas"}>{curvas?"Pressão arterial":"Curvas de crescimento"}</a>}
      <button type="button" className="botao" onClick={()=>{
        document.getElementById("fonte-calculo")?.focus();
      }}>Consultar fonte</button>
      </div>
      <Retrato cena="curiosidade" className="calc-doutora" width={156} height={156} src={gigi} alt=""/>
      </header>
      {fechada ? <>
        {convite}
        <SoParaVer motivo={motivo}>{painel}</SoParaVer>
      </> : aceito ? painel : <AntesDeUsar aceitar={aceitar}/>}
      <section className="bloco detalhes">
        <h2>Entenda a conta</h2>
        <h3>O que é</h3>
        <p>{f.descricao} {curvas?"A faixa de idade depende do indicador.":f.publico}</p>
        <h3>Como usar</h3>
        {interativa?<p>Os resultados mudam ao preencher os campos. Os dados ficam apenas na memória da aba. Use “Limpar tudo” antes de começar outra série.</p>:<p>Preencha os campos na unidade indicada. Use “Próximo campo” para localizar o que falta e “Ver resultado” para conferir a conta.</p>}
        {f.metodo && <p>{f.metodo}</p>}
        <h3>Interpretação</h3>
        <p>{f.cuidado}</p>
        <h3 id="fonte-calculo" tabIndex={-1}>Fonte</h3>
        {ficha ? <ul>{ficha.fontes.map(ref=><li key={ref.texto}>
          {ref.url ? <a href={ref.url} target="_blank" rel="noopener noreferrer">{ref.texto} <span>(abre em nova aba)</span></a> : ref.texto}
        </li>)}</ul> : <p>Fonte a confirmar.</p>}
        {f.revisao!=="aprovada" && <p><strong>Confira estes pontos na fonte.</strong> {ficha?.pendencia}</p>}
        <p>Uso exclusivo para estudo. Analise caso a caso: o resultado não substitui a avaliação de quem atende.</p>
        <p className="origem">
          {f.origem.pasta.startsWith("terceiros/")
            ? <>Motor de cálculo: {f.origem.projeto}, licença {f.origem.licenca} (<a href="#/creditos">créditos</a>).</>
            : <>Motor de cálculo: próprio do Ped Questões, com testes automáticos.</>}{" "}
          {f.revisao === "aprovada" ? "Revisão médica individual feita." : "Sem revisão médica individual."}
        </p>
      </section>
    </div>
  );
};
