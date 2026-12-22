import {exigeConta} from "../situacaoConta";

/**
 * A gaveta da página modelo. Desempenho, Cronograma, Conquistas e Minha página leem e gravam sozinhos no navegador
 * (plano, sessões, emblemas). Na página de exemplo do visitante, essas chaves passam por aqui: a tela lê o exemplo e
 * o que ela tentar gravar morre na memória. Só vale para visitante e só na página que abriu a gaveta; por isso nunca
 * encobre o que é de quem entrou.
 */
let aberta:{pagina:string;valores:Map<string,unknown>}|undefined;
const DO_ESTUDO=/^(?:ped:(?:ritmo|cronograma|rodadas|conquistas|vitrine|perfil|certeza-vista|livros|revisao):|ped-sessao:|ped:estudo:v1:.*sessao:)/;
const paginaAtual=()=>location.hash.replace(/^#\/?/,"").split(/[/?]/)[0];

export function abrirGaveta(pagina:string,valores:Map<string,unknown>){aberta={pagina,valores}}
export function fecharGaveta(valores:Map<string,unknown>){if(aberta?.valores===valores) aberta=undefined}
export const gavetaDoModelo=(chave:string)=>
  aberta&&DO_ESTUDO.test(chave)&&exigeConta()&&paginaAtual()===aberta.pagina?aberta.valores:undefined;
