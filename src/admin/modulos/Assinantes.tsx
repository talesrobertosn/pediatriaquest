import {lazy,Suspense} from "react";
import type {Parte} from "../rotas";
import {PRECOS,reais,tabelaDePrecos} from "../dados/dinheiro";
import type {Assinante} from "../dados/fontes";
import {Cabeca,Carregando,ComFonte,Quadro,Selo,type Tom} from "../ui/kit";

export const promessaAssinantes={oque:"Assinaturas",itens:["Quem assina, o plano, o valor pago e o meio de pagamento","Quem renova sozinho, quem cancelou e até quando tem acesso","Pagamentos em atraso e planos que vencem em 30 dias"]};
export const situacoes:Record<Assinante["situacao"],[string,Tom]>={ativa:["Ativa","ok"],cancelada:["Cancelada","neutro"],atrasada:["Em atraso","erro"],vencida:["Vencida","neutro"],pendente:["Aguardando pagamento","aviso"],recusada:["Pagamento recusado","erro"]};
export const SituacaoAssinante=({a}:{a:Assinante})=><Selo tom={situacoes[a.situacao][1]}>{situacoes[a.situacao][0]}</Selo>;
export const meios={cartao:"Cartão",pix:"Pix"};
const Lista=lazy(()=>import("./ListaAssinantes"));

export function Precos(){
  return <Quadro titulo="Preços do site" descricao="Lidos da fonte única de preços do projeto. O painel não muda preço."><ul className="pn-precos">{tabelaDePrecos().map(p=>
    <li key={p.id}><b>{p.nome}</b><strong>{reais(p.centavos)}</strong><small>{p.meses===1?"por mês":"a cada "+PRECOS[p.id].meses+" meses, "+reais(p.porMes)+" por mês"}</small></li>)}</ul></Quadro>;
}
export function Assinantes({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="assinantes" promessa={promessaAssinantes}>{lista=><Suspense fallback={<Carregando linhas={8}/>}><Lista lista={lista}/></Suspense>}</ComFonte><Precos/></>;
}
