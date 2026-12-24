/*
 * Motivos, perguntas e limites do suporte (#/contato), do Orto Questões (src/conta/suporte.ts), sem React e sem rede.
 * A função do servidor (supabase/functions/_shared/suporte.ts) repete os ids e os títulos: mudar aqui exige mudar lá,
 * e suporte.test.ts confere.
 */
export type IdMotivo="pagar"|"assinatura"|"acesso"|"questao"|"dados"|"outro";
export type Motivo={id:IdMotivo;titulo:string;descricao:string;exemplo:string;dicas:readonly string[];pagamento?:true};
export const MOTIVOS:readonly Motivo[]=[
  {id:"pagar",titulo:"Não consegui assinar ou pagar",descricao:"Erro no Pix, no cartão ou no botão de assinar.",pagamento:true,
    exemplo:"Ex.: toquei em Gerar Pix e apareceu uma mensagem de erro. Tentei de novo e aconteceu a mesma coisa.",
    dicas:["O que você tocou e o que apareceu na tela","Se tentou mais de uma vez","Se chegou a ser cobrado"]},
  {id:"assinatura",titulo:"Minha assinatura",descricao:"Renovação, cancelamento, devolução ou cobrança.",pagamento:true,
    exemplo:"Ex.: quero cancelar a renovação, mas não encontrei onde.",
    dicas:["O que você quer fazer ou o que estranhou","A data aproximada da cobrança, se for sobre ela"]},
  {id:"acesso",titulo:"Acesso à conta",descricao:"Entrar, senha ou progresso que sumiu.",
    exemplo:"Ex.: troquei de celular e, ao entrar, meu progresso não apareceu.",
    dicas:["O e-mail da conta, se for outro","O aparelho e a mensagem que apareceu","Nunca mande senha ou código"]},
  {id:"questao",titulo:"Erro em questão",descricao:"Gabarito, enunciado, imagem ou comentário.",
    exemplo:"Ex.: o gabarito diz B, mas o comentário explica a alternativa C.",
    dicas:["A prova, o ano e o número da questão","O que está errado e o que você esperava","A fonte, se tiver (livro e página)"]},
  {id:"dados",titulo:"Meus dados",descricao:"Privacidade, cópia dos dados ou exclusão da conta.",
    exemplo:"Ex.: quero saber quais dados meus ficam guardados.",
    dicas:["O que você quer saber ou pedir"]},
  {id:"outro",titulo:"Sugestão ou outro assunto",descricao:"Ideia, elogio ou qualquer dúvida.",
    exemplo:"Ex.: seria ótimo poder separar os flashcards por tema.",
    dicas:["Pode escrever do seu jeito"]}
];
export const PLANOS_SUPORTE=["Mensal","Semestral","Anual","Não sei"] as const;
export const MEIOS_SUPORTE=["Pix","Cartão","Não cheguei a escolher"] as const;
export const motivo=(id:IdMotivo)=>MOTIVOS.find(m=>m.id===id)??MOTIVOS[MOTIVOS.length-1];

/** O motivo que a página abre, pelo link que trouxe a pessoa (?assunto=… ou ?questao=…). */
export function motivoInicial(consulta:URLSearchParams):IdMotivo{
  if(consulta.has("questao")) return "questao";
  const assunto=consulta.get("assunto");
  return assunto==="exclusao-conta"?"dados":assunto==="assinatura"||assunto==="pagar"||assunto==="acesso"?assunto:"outro";
}
/** Pedido de exclusão: o único caso em que a mensagem já vem escrita. */
export const TEXTO_EXCLUSAO="Solicito a exclusão da minha conta e dos dados pessoais associados.";
export const emailValido=(e:string)=>/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(e.trim());

export const MAX_IMAGENS=3,LADO_MAXIMO=1600;
/** Medidas depois de reduzir, mantendo a proporção; imagem pequena fica como está. */
export function medidaReduzida(largura:number,altura:number,maximo=LADO_MAXIMO){
  const fator=Math.min(1,maximo/Math.max(largura,altura,1));
  return {largura:Math.round(largura*fator),altura:Math.round(altura*fator)};
}
export const AVISOS_IMAGEM:Record<string,string>={
  nao_e_imagem:"Esse arquivo não é uma imagem. Mande um print ou uma foto (PNG ou JPG).",
  anexos_demais:"Cabem até "+MAX_IMAGENS+" imagens. Tire uma para colocar outra.",
  nao_abriu:"Não conseguimos abrir essa imagem. Salve como PNG ou JPG e anexe de novo.",
  anexo_grande:"A imagem ficou grande demais para enviar. Tente um print menor.",
  anexo_invalido:"Uma das imagens não pôde ser enviada. Tire-a e tente de novo."
};
/** Por que não foi, quando a função diz. Fora daqui, a mensagem continua na tela para copiar ou tentar de novo. */
export const FALHAS:Record<string,string>={
  muitas_mensagens:"Já chegaram algumas mensagens suas há pouco. Espere uns minutos e envie de novo.",
  email_invalido:"O e-mail para resposta parece incompleto. Confira o campo acima.",
  mensagem_curta:"A mensagem ficou curta demais para enviar."
};
