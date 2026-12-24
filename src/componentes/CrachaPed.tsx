import {formacao} from "../treino/formacao";
import {escolherNome} from "../treino/nome";
import type {Campo} from "../treino/passosPerfil";
import "./crachaPed.css";

type Props={meta:Record<string,unknown>;campo?:Campo;valor?:string;pronto?:boolean};
const curto=(v:string)=>v.replace("TEP, Título de Especialista em Pediatria","TEP")
  .replace("Atualização em pediatria","Atualização").replace("Residência médica","Residência")
  .replace("Residente de pediatria, ","Pediatria ").replace("Estudante de medicina","Estudante");
export function CrachaPed({meta,campo,valor="",pronto}:Props){
  const f=formacao(meta.ped_formacao);
  const nome=campo==="nome"?valor:escolherNome(meta,"");
  const sobrenome=typeof meta.sobrenome==="string"?meta.sobrenome:"";
  const iniciais=((nome[0]??"")+(sobrenome[0]??"")).toLocaleUpperCase("pt-BR");
  const foco=campo==="uf"?"local":campo==="prova"?"provas":campo;
  const vazio=<i className="cracha__vazio"/>;
  const ler=(c:keyof typeof f)=>curto(c===campo?valor:f[c]);
  return <span className="cracha" data-foco={foco} aria-hidden="true">
    <span className="cracha__cordao"/><span className="cracha__presilha"/>
    <span className="cracha__balanco"><span className="cracha__cartao">
      <span className="cracha__furo"/><span className="cracha__faixa">PED QUESTÕES</span>
      <span className="cracha__corpo">
        <span className="cracha__foto">{iniciais||<img src="/gigi-q-48.png" width="44" height="44" alt="" decoding="async" loading="lazy"/>}</span>
        <span className="cracha__etapa" data-campo="etapa">{ler("etapa")||vazio}</span>
      </span>
      <span className="cracha__nome" data-campo="nome">{nome?[nome,sobrenome].join(" "):vazio}</span>
      <span className="cracha__servico" data-campo="servico">{ler("servico")||vazio}</span>
      <span className="cracha__rodape">
        <span className="cracha__uf" data-campo="local">{ler("uf")||"··"}</span>
        <span className="cracha__provas" data-campo="provas">{ler("prova")?<b>{ler("prova")}</b>:vazio}</span>
      </span>
      {pronto&&<span className="cracha__carimbo">PRONTO</span>}
    </span></span>
  </span>;
}
