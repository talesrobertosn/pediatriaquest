import {useState} from "react";
import {Download} from "lucide-react";
import {numero,texto} from "../indicadores";
import {baixar} from "../pessoas";
import {linkDaPessoa,type Parte} from "../rotas";
import {comAcesso,resumoAssinantes} from "../dados/calculos";
import {decimal,nomesPlanos,planos,reais,tabelaDePrecos} from "../dados/dinheiro";
import type {Assinante} from "../dados/fontes";
import {data} from "../dados/tempo";
import {Barras} from "../ui/graficos";
import {Busca,Cabeca,ComFonte,Escolha,Numeros,Quadro,Quem,Selo,Tabela,type Tom} from "../ui/kit";

export const promessaAssinantes={oque:"Assinaturas",itens:["Quem assina, o plano, o valor pago e o meio de pagamento","Quem renova sozinho, quem cancelou e até quando tem acesso","Pagamentos em atraso e planos que vencem em 30 dias"]};
const situacoes:Record<Assinante["situacao"],[string,Tom]>={ativa:["Ativa","ok"],cancelada:["Cancelada","neutro"],atrasada:["Em atraso","erro"],vencida:["Vencida","neutro"],pendente:["Aguardando pagamento","aviso"],recusada:["Pagamento recusado","erro"]};
export const SituacaoAssinante=({a}:{a:Assinante})=><Selo tom={situacoes[a.situacao][1]}>{situacoes[a.situacao][0]}</Selo>;
export const meios={cartao:"Cartão",pix:"Pix"};

export function Precos(){
  return <Quadro titulo="Preços do site" descricao="Lidos da fonte única de preços do projeto. O painel não muda preço."><ul className="pn-precos">{tabelaDePrecos().map(p=>
    <li key={p.id}><b>{p.nome}</b><strong>{reais(p.centavos)}</strong><small>{p.meses===1?"por mês":"a cada "+p.meses+" meses, "+reais(p.porMes)+" por mês"}</small></li>)}</ul></Quadro>;
}
export function Assinantes({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="assinantes" promessa={promessaAssinantes}>{lista=><Lista lista={lista}/>}</ComFonte><Precos/></>;
}
const abas={vigentes:"Com acesso",renovam:"Renovam",saem:"Não renovam",atrasadas:"Em atraso",todas:"Todas"};
function Lista({lista}:{lista:Assinante[]}){
  const [aba,abrir]=useState<keyof typeof abas>("vigentes"),[busca,buscar]=useState("");
  const r=resumoAssinantes(lista);
  const da:Record<keyof typeof abas,Assinante[]>={vigentes:r.vigentes,renovam:r.vigentes.filter(a=>a.renova),saem:r.vigentes.filter(a=>!a.renova),atrasadas:lista.filter(a=>a.situacao==="atrasada"),todas:lista};
  const vistos=da[aba].filter(a=>texto([a.nome,a.email].join(" ")).includes(texto(busca)));
  return <>
    <section className="pn-quadro pn-destaque" aria-label="Resumo"><Numeros itens={[
      {nome:"Com acesso pago",valor:r.vigentes.length,nota:numero(r.renovam)+" renovam, "+numero(r.saem)+" não"},
      {nome:"Valor por mês",valor:reais(r.mensal),nota:"planos ativos divididos pelos meses"},
      {nome:"Em atraso",valor:r.atrasadas},{nome:"Vencem em 30 dias",valor:r.vencemEm30.length}]}/></section>
    <Quadro titulo="Por plano"><Barras itens={planos.map(p=>({nome:nomesPlanos[p],valor:r.vigentes.filter(a=>a.plano===p).length}))} total={r.vigentes.length}/></Quadro>
    <Quadro titulo="Lista" justo>
      <div className="pn-filtros"><Busca rotulo="Buscar por nome ou e-mail" valor={busca} mudar={buscar}/>
        <button type="button" className="pn-botao contorno" disabled={!vistos.length} onClick={()=>baixar("assinantes",[["Nome","E-mail","Plano","Situação","Valor","Início","Vence","Renova"],...vistos.map(a=>[a.nome,a.email,nomesPlanos[a.plano],situacoes[a.situacao][0],decimal(a.centavos),data(a.inicio),a.vence&&data(a.vence),a.renova?"Sim":"Não"])])}><Download size={16} aria-hidden="true"/>Exportar seleção</button></div>
      <Escolha rotulo="Situação" valor={aba} mudar={abrir} opcoes={(Object.keys(abas) as (keyof typeof abas)[]).map(k=>[k,abas[k],da[k].length] as const)}/>
      <Tabela key={aba+busca} rotulo="Assinantes" linhas={vistos} chave={a=>a.id} href={a=>linkDaPessoa(a.conta)} vazio="Nenhuma assinatura nesta seleção." colunas={[
        {titulo:"Pessoa",celula:a=><Quem nome={a.nome} email={a.email}/>},
        {titulo:"Plano",celula:a=>nomesPlanos[a.plano]},
        {titulo:"Situação",celula:a=><><SituacaoAssinante a={a}/>{a.situacao==="cancelada"&&comAcesso(a)&&<small>com acesso até vencer</small>}</>},
        {titulo:"Valor",numero:true,celula:a=>reais(a.centavos)},
        {titulo:"Pagamento",celula:a=>a.meio?meios[a.meio]:"Não informado"},
        {titulo:"Vence em",numero:true,celula:a=>a.vence?data(a.vence):"Sem data"}]}/>
    </Quadro>
  </>;
}
