import {destinoDoCartao} from "../biblioteca/ligacoes";
import {useState} from "react";
import {ArrowUpRight,BookOpen} from "lucide-react";
import {textoDaReferencia,urlResumo,usarLivros} from "../biblioteca/dados";
import {enderecoDaFigura} from "../treino/imagens";
import {abrirRodada} from "../treino/historico";
import {indiceDeResumos} from "../treino/temas/areas";
import {TextoEditorial,TextoEmLinha} from "../treino/sessao/TextoEditorial";
import {idDaQuestao,nomeDaQuestao} from "./baralhos";
import type {Cartao} from "./tipos";

/** A legenda diz o que olhar, então na frente a figura vai sem ela. */
function Figura({ cartao, comLegenda }: { cartao: Cartao; comLegenda: boolean }) {
  const [falhou, falhar] = useState(false);
  const figura = cartao.figura!;
  const endereco = enderecoDaFigura(figura.arquivo);
  if (!endereco) return null;
  if (falhou) return <p className="fl-figura fl-figura--falhou" role="status">A figura não carregou. <button type="button" className="fl-link" onClick={() => falhar(false)}>Tentar de novo</button></p>;
  return <figure className="fl-figura">
    <a href={endereco} target="_blank" rel="noreferrer" title="Abrir a figura em tamanho grande">
      <img src={endereco} alt={comLegenda ? figura.legenda : "Figura do cartão"} onError={() => falhar(true)} data-dimensoes="reserva" width={800} height={600} decoding="async" loading="lazy"/>
    </a>
    {comLegenda && <figcaption><TextoEmLinha texto={figura.legenda} /></figcaption>}
  </figure>;
}

export function Frente({ cartao, virado }: { cartao: Cartao; virado: boolean }) {
  if(!cartao.fonte)return <div className="fl-frente fl-pessoal">{cartao.frente}</div>;
  return <div className="fl-frente">
    <TextoEditorial texto={cartao.frente} />
    {cartao.figura?.lado === "frente" && <Figura cartao={cartao} comLegenda={virado} />}
  </div>;
}

export function Verso({ cartao, subtema }: { cartao: Cartao; subtema: string }) {
  if(!cartao.fonte)return <div className="fl-verso fl-pessoal">{cartao.verso}</div>;
  return <div className="fl-verso">
    <TextoEditorial texto={cartao.verso} />
    {cartao.figura && cartao.figura.lado !== "frente" && <Figura cartao={cartao} comLegenda />}
    <p className="fl-fonte"><TextoEmLinha texto={"[[" + textoDaReferencia({ ...cartao.fonte, pagina: String(cartao.fonte.pagina) }) + "]]"} /></p>
    <Origem cartao={cartao} subtema={subtema} />
  </div>;
}

/** De onde o cartão veio: a questão e, quando existe, o resumo (primeiro o que explica a questão, depois o do assunto). */
function Origem({ cartao, subtema }: { cartao: Cartao; subtema: string }) {
  const livros = usarLivros();
  const ids = (cartao.questoes ?? []).map(idDaQuestao);
  const doAssunto = livros && indiceDeResumos(livros)(subtema);
  const alvo=destinoDoCartao(livros??[],cartao.resumo);
  const resumo = alvo?.livro ?? livros?.find(l => l.questoes?.some(q => ids.includes(q))) ?? livros?.find(l => l.subtemas?.includes(subtema)) ?? doAssunto;
  return <p className="fl-origem">
    {(cartao.questoes ?? []).map((q, i) => <button key={q} type="button" className="fl-link" title="Abrir a questão de origem"
      onClick={() => abrirRodada([ids[i]], "treino", nomeDaQuestao(q))}>{nomeDaQuestao(q)} <ArrowUpRight size={15} aria-hidden="true" /></button>)}
    {resumo && <a className="fl-link" href={urlResumo(resumo.id,alvo?.bloco)}><BookOpen size={15} aria-hidden="true" /> Resumo: {resumo.titulo}</a>}
  </p>;
}
