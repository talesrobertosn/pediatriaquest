import {recentes} from "../componentes/Nuvem";
import {rodadas,progresso} from "../treino/historico";
import { ArrowRight, CornerUpLeft } from "lucide-react";
import { ferramentas } from "../../nucleo/registro";
import { Quarto } from "../componentes/Quarto";
import { Objeto } from "../componentes/Objeto";
import { nomes, useTurma } from "../componentes/Turma";
import { secoes } from "../secoes";

const destaques = ["hidratacao-manutencao", "apgar", "pecarn-menor-2", "taxa-infusao-glicose"];
const atalhos = ["treinar", "calculadoras", "resumos", "cronograma", "desempenho", "sobre"];

export function Inicio() {
  const { guia } = useTurma();
  const ultima = ferramentas.find(f => f.id === recentes()[0]);
  const treino = rodadas().find(r=>!progresso(r).fim);
  const hoje = new Date();
  const hora = hoje.getHours();
  const saudacao = hora < 6 || hora >= 18 ? "Boa noite" : hora < 12 ? "Bom dia" : "Boa tarde";
  return <>
    <section className="heroi">
      <div className="boas-vindas">
        <span className="data-dia">{hoje.toLocaleDateString("pt-BR", {weekday:"long", day:"numeric", month:"long"})}</span>
        <h1>{treino || ultima ? <>{saudacao}! Vamos <em>continuar?</em></> : <>Pediatria para a prova <em>e o plantão.</em></>}</h1>
        <p className="lide">{treino ? treino.titulo+" · Questão "+(progresso(treino).pos+1)+" de "+treino.ids.length+"." : ultima ? "Sua última ferramenta foi " + ultima.nome + "." :
          "Treine com provas do TEP e consulte as calculadoras de pediatria."}</p>
        <div className="acoes">
          <a className="botao principal" href={treino ? "#/sessao/"+treino.chave : ultima ? "#/calculadoras/"+ultima.id : "#/treinar"}>
            {treino ? <><CornerUpLeft size={19}/> Retomar {treino.modo}</> : ultima ? <><CornerUpLeft size={19}/> Retomar ferramenta</> : <>Treinar questões <ArrowRight size={19}/></>}
          </a>
          <a className="link-casa" href="#/menu">Ver menu</a>
        </div>
      </div>
      <div className="palco">
        <Quarto/>
      </div>
      <p className="legenda">Toque na turma para escolher sua companhia. <b>Agora com {nomes[guia]}.</b></p>
    </section>
    <nav className="atalhos" aria-label="Atalhos">
      {atalhos.map(id => <a key={id} href={"#/"+id}><Objeto id={id}/>{secoes.find(s=>s.id===id)?.nome}</a>)}
    </nav>
    <section className="bloco">
      <div className="linha-titulo"><h2>Uso no plantão</h2><a className="link-casa" href="#/calculadoras">Ver todas <ArrowRight size={17}/></a></div>
      <div className="grade">
        {destaques.map(id => {
          const f = ferramentas.find(x => x.id === id);
          if (!f) return null;
          return <a className="cartao" key={id} href={"#/calculadoras/"+id}>
            <Objeto id={id}/><span className="etiqueta">{f.grupo}</span>
            <h3>{f.nome}</h3><p>{f.descricao}</p>
          </a>;
        })}
      </div>
    </section>
    <a className="convite" href="#/sobre"><Objeto id="livro"/><span><strong>Conheça a turma</strong>Descubra os gestos de Gigi, Pepê e Tatá.</span><ArrowRight/></a>
  </>;
}
