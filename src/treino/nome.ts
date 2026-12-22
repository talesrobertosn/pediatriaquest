import {normalizarPerfil,chavePerfil} from "./minha/perfil";
import {ler} from "./historico";
import {metaDaConta,usarMeta,usarSituacao} from "./situacaoConta";

/** O primeiro nome, quando o texto parece mesmo um nome (do Orto, Cabecalho.tsx). Senão, vazio: melhor sem nome que errado. */
export function primeiroNome(texto:unknown):string{
  const nome=typeof texto==="string"?texto.trim().split(/\s+/)[0]??"":"";
  if(nome.length<2||nome.length>20||!/^\p{L}[\p{L}'’-]*$/u.test(nome)) return "";
  return nome[0].toLocaleUpperCase("pt-BR")+(nome===nome.toLocaleUpperCase("pt-BR")?nome.slice(1).toLocaleLowerCase("pt-BR"):nome.slice(1));
}
/** O nome do cadastro, depois o da Minha página, depois o que o Google informa. */
export function nomeDoAluno():string{
  const m=metaDaConta();
  for(const opcao of [m.nome,normalizarPerfil(ler(chavePerfil,null)).nome,m.given_name,m.full_name,m.name]){
    const nome=primeiroNome(opcao);
    if(nome) return nome;
  }
  return "";
}
export function usarNome(){usarMeta();return usarSituacao()==="ativa"?nomeDoAluno():""}
