import {confere,type Consulta,type Leitura,type Teste} from "./fontes";
import type {IdPlano} from "./dinheiro";

type Meio="cartao"|"pix"|null;
export type Pagamento={id:string;pedido:string;plano:IdPlano;meio:Meio;centavos:number;estado:string;aprovado:string|null;atualizado:string;inicio:string|null;fim:string|null};
export type Pedido={id:string;plano:IdPlano;meio:Meio;centavos:number;estado:string;criado:string;expira:string|null;atualizado:string|null};
export type Registro={id:number;acao:string;detalhe:Record<string,unknown>;situacao:"andamento"|"feito"|"falhou";quando:string;autor:string|null};
export type FichaDaConta={
  dias:{dia:string;respostas:number;questoes:number;avaliadas:number;certas:number}[];horas:number[];
  estudos:{inicio:string;fim:string;respostas:number;avaliadas:number;certas:number;simulado:boolean|null}[];
  /** [questão, primeira resposta certa, última resposta certa] */
  questoes:[string,0|1,0|1][];
  conta:{id:string;nome:string|null;email:string|null;cadastro:string;confirmado:string|null;login:string|null;google:boolean;equipe:boolean;favoritas:number;notas:number};
  visto:string|null;acessos:{criado:string;aparelho:string|null}[];
  emails:{assunto:string;modelo:string;criado:string;estado:string}[];
  assinatura:{ativa?:boolean;plano:IdPlano;ate:string|null;meio:Meio;renova:boolean;desistir_ate?:string|null}|null;
  pagamentos:Pagamento[];pedidos:Pedido[];
  avisos:{id:string;tipo:string;recurso:string|null;recebido:string;situacao:string;erro:string|null}[];
  especial:{tipo:"cortesia"|"teste";ate:string|null;vale:boolean}|null;
  limite:{ligado:boolean;questoes:number;usadas:number}|null;ranking:{apelido:string|null;oculto:boolean};
  registros:Registro[];
};
const {cadeia,logico,contagem,instante,dia,plano,meio,ou,um,lista,forma}=confere;
const nota:Teste=v=>v===0||v===1;
const valida=forma({
  dias:lista(forma({dia,respostas:contagem,questoes:contagem,avaliadas:contagem,certas:contagem})),
  horas:v=>Array.isArray(v)&&v.length===24&&v.every(contagem),
  estudos:lista(forma({inicio:instante,fim:instante,respostas:contagem,avaliadas:contagem,certas:contagem})),
  questoes:lista(v=>Array.isArray(v)&&cadeia(v[0])&&nota(v[1])&&nota(v[2])),
  conta:forma({id:cadeia,nome:ou(cadeia),email:ou(cadeia),cadastro:instante,confirmado:ou(instante),login:ou(instante),google:logico,equipe:logico,favoritas:contagem,notas:contagem}),
  visto:ou(instante),acessos:lista(forma({criado:instante,aparelho:ou(cadeia)})),
  emails:lista(forma({assunto:cadeia,modelo:cadeia,criado:instante,estado:cadeia})),
  assinatura:ou(forma({plano,ate:ou(instante),meio,renova:logico})),
  pagamentos:lista(forma({id:cadeia,pedido:cadeia,plano,meio,centavos:contagem,estado:cadeia,aprovado:ou(instante),atualizado:instante,inicio:ou(instante),fim:ou(instante)})),
  pedidos:lista(forma({id:cadeia,plano,meio,centavos:contagem,estado:cadeia,criado:instante,expira:ou(instante)})),
  avisos:lista(forma({id:cadeia,tipo:cadeia,recurso:ou(cadeia),recebido:instante,situacao:cadeia,erro:ou(cadeia)})),
  especial:ou(forma({tipo:um("cortesia","teste"),ate:ou(instante),vale:logico})),
  limite:ou(forma({ligado:logico,questoes:contagem,usadas:contagem})),ranking:forma({apelido:ou(cadeia),oculto:logico}),
  registros:lista(forma({id:contagem,acao:cadeia,detalhe:v=>!!v&&typeof v==="object",situacao:um("andamento","feito","falhou"),quando:instante,autor:ou(cadeia)}))
});
/** null: a conta não existe mais. */
export async function lerFicha(consultar:Consulta,conta:string):Promise<Leitura<FichaDaConta|null>>{
  try{
    const {data,error}=await consultar("ped_ficha_admin",{conta});
    if(error)return {estado:error.code==="42501"?"restrito":["PGRST202","42883"].includes(error.code??"")?"ausente":"falha"};
    return data===null||valida(data)?{estado:"pronto",dados:data as FichaDaConta|null}:{estado:"falha"};
  }catch{return {estado:"falha"}}
}

const recados:Record<string,string>={
  ausente:"O servidor ainda não tem esta função. Nada mudou.",
  rede:"Sem conexão. Confira na ficha se a ação chegou a ser gravada antes de repetir.",
  falha:"O servidor não concluiu. Atualize a ficha antes de tentar de novo.",
  acesso:"A sua conta não tem permissão para isto. Entre de novo.",
  origem:"Este endereço não pode fazer a ação.",indisponivel:"O serviço está fora do ar. Tente daqui a pouco.",pedido:"O pedido chegou incompleto.",
  motivo:"Escreva o motivo, com pelo menos três letras.",confirme:"Digite a palavra de confirmação.",
  sem_renovacao:"Não há renovação do cartão ligada nesta conta.",falha_ao_gerenciar:"O Mercado Pago não confirmou. Nada mudou por aqui. Tente de novo em alguns minutos.",
  pagamento:"Este pagamento não foi encontrado nesta conta.",valor:"O valor não bate com o que foi pago. Atualize a ficha.",ja_devolvido:"Este pagamento já foi devolvido.",
  nao_pago:"Este pagamento não está aprovado, então não há o que devolver.",
  devolucao_pendente:"O Mercado Pago recebeu o pedido e ainda não confirmou. O acesso muda quando a confirmação chegar.",
  reembolso_recusado:"O Mercado Pago recusou a devolução. Confira o saldo da conta por lá.",
  texto:"O texto não passou na conferência.",correio_desligado:"O envio de e-mails está desligado no servidor.",sem_email:"Esta conta não tem e-mail confirmado.",
  email_recusado:"O e-mail desta pessoa recusou mensagens antes. Fale por outro caminho.",correio:"O correio não aceitou a mensagem. Nada foi enviado.",aviso:"Este aviso não existe mais."
};
export const recadoDe=(erro:string)=>recados[erro]??recados.falha;

/** "Chrome no Windows", a partir do que o navegador diz de si. */
export function aparelho(agente:string|null){
  if(!agente)return "Aparelho não informado";
  const navegador=/Edg\//.test(agente)?"Edge":/OPR\//.test(agente)?"Opera":/SamsungBrowser/.test(agente)?"Samsung Internet":/Firefox|FxiOS/.test(agente)?"Firefox":/Chrome|CriOS/.test(agente)?"Chrome":/Safari/.test(agente)?"Safari":"Navegador";
  const sistema=/iPhone/.test(agente)?"iPhone":/iPad/.test(agente)?"iPad":/Android/.test(agente)?"Android":/Windows/.test(agente)?"Windows":/Mac OS/.test(agente)?"Mac":/Linux/.test(agente)?"Linux":"";
  return sistema?navegador+" no "+sistema:navegador;
}
export const estadosPagamento:Record<string,[string,"ok"|"aviso"|"erro"|"neutro"]>={
  approved:["Pago","ok"],authorized:["Autorizado","ok"],paused:["Pausado","aviso"],pending:["Aguardando","aviso"],in_process:["Em análise","aviso"],
  rejected:["Recusado","erro"],cancelled:["Cancelado","neutro"],refunded:["Devolvido","neutro"],charged_back:["Contestado","erro"],in_mediation:["Em disputa","erro"]
};
export const estadoPagamento=(e:string)=>estadosPagamento[e]??[e,"neutro"] as [string,"neutro"];

export type Evento={tipo:"estudo"|"acesso"|"email"|"compra"|"painel";em:string;titulo:string;nota?:string};
const nomesAcoes:Record<string,string>={cortesia:"Cortesia dada",retirar_cortesia:"Cortesia retirada",teste:"Marcada como conta de teste",retirar_teste:"Deixou de ser conta de teste",observacao:"Observação",
  desconectar:"Desconectada dos aparelhos",ocultar_ranking:"Retirada do ranking",mostrar_ranking:"De volta ao ranking",reembolso:"Reembolso",encerrar_renovacao:"Renovação encerrada",escrever:"Carta escrita",reprocessar:"Aviso processado de novo"};
export const nomeDaAcao=(r:Registro)=>r.acao==="cortesia"&&r.detalhe.prorrogou?"Cortesia com novo prazo":nomesAcoes[r.acao]??r.acao;
/** Tudo o que a pessoa fez e recebeu, do mais recente ao mais antigo. */
export function linhaDoTempo(f:FichaDaConta):Evento[]{
  const minutos=(a:string,b:string)=>Math.max(1,Math.round((Date.parse(b)-Date.parse(a))/60000));
  return [
    ...f.estudos.map((e):Evento=>({tipo:"estudo",em:e.inicio,titulo:(e.simulado?"Fez simulado: ":"Estudou: ")+e.respostas+(e.respostas===1?" resposta":" respostas"),
      nota:(e.avaliadas?Math.round(100*e.certas/e.avaliadas)+"% de acerto, ":"")+"cerca de "+minutos(e.inicio,e.fim)+" min"})),
    ...f.acessos.map((a):Evento=>({tipo:"acesso",em:a.criado,titulo:"Entrou na conta",nota:aparelho(a.aparelho)})),
    ...f.emails.map((e):Evento=>({tipo:"email",em:e.criado,titulo:"Recebeu: "+e.assunto,nota:e.estado})),
    ...f.pagamentos.map((p):Evento=>({tipo:"compra",em:p.aprovado??p.atualizado,titulo:"Pagamento "+estadoPagamento(p.estado)[0].toLowerCase(),nota:"plano "+p.plano+(p.meio?", "+(p.meio==="pix"?"Pix":"cartão"):"")})),
    ...f.pedidos.filter(p=>!f.pagamentos.some(g=>g.pedido===p.id)).map((p):Evento=>({tipo:"compra",em:p.criado,titulo:"Abriu uma compra",nota:"plano "+p.plano+(p.meio?", "+(p.meio==="pix"?"Pix":"cartão"):"")})),
    ...f.registros.map((r):Evento=>({tipo:"painel",em:r.quando,titulo:nomeDaAcao(r),nota:r.autor?"por "+r.autor:undefined})),
    {tipo:"acesso" as const,em:f.conta.cadastro,titulo:"Criou a conta"}
  ].sort((a,b)=>Date.parse(b.em)-Date.parse(a.em));
}
