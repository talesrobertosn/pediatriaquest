import {useState} from "react";
import {Download} from "lucide-react";
import {numero,texto} from "../indicadores";
import {baixar} from "../pessoas";
import {linkDaPessoa,type Parte} from "../rotas";
import {recebido,resumoAssinantes} from "../dados/calculos";
import {decimal,nomesPlanos,planos,reais,somar,valorMensal} from "../dados/dinheiro";
import type {AvisoPagamento,Cobranca} from "../dados/fontes";
import {dataHora,data,haQuanto,nomeMes,nomeMesCurto} from "../dados/tempo";
import {Barras,Colunas} from "../ui/graficos";
import {Busca,Cabeca,ComFonte,Escolha,Faixa,Numeros,Pares,Quadro,Quem,Selo,Tabela,Travado,Vazio,type Tom} from "../ui/kit";
import {meios,Precos,promessaAssinantes} from "./Assinantes";

const promessaCobrancas={oque:"Dinheiro que entrou",itens:["Recebido hoje, em 7 dias, no mês e desde o começo","Comparação com o mês anterior até o mesmo dia","Mês a mês, com primeiras compras e renovações separadas"]};
export function Financeiro({parte}:{parte:Parte}){
  return <>
    <Cabeca parte={parte}/>
    <ComFonte fonte="cobrancas" promessa={promessaCobrancas}>{lista=><Recebido lista={lista}/>}</ComFonte>
    <ComFonte fonte="assinantes" curto promessa={{...promessaAssinantes,oque:"Valor dos planos ativos",itens:["Quanto os planos ativos valem por mês","A parte de cada plano","O que vence nos próximos 30 dias"]}}>{lista=>{
      const r=resumoAssinantes(lista);
      return <div className="pn-duas">
        <Quadro titulo="Quanto os planos valem por mês" descricao={"Total: "+reais(r.mensal)+". Cada plano dividido pelos seus meses, pelo valor que a pessoa pagou."}>
          <Barras formato={reais} itens={planos.map(p=>{const dele=r.vigentes.filter(a=>a.plano===p);return {nome:nomesPlanos[p],valor:valorMensal(dele),nota:numero(dele.length)+(dele.length===1?" pessoa":" pessoas")}})}/></Quadro>
        <Quadro titulo="Vencem nos próximos 30 dias" justo><Tabela rotulo="Vencimentos" linhas={r.vencemEm30} porVez={8} chave={a=>a.id} href={a=>linkDaPessoa(a.conta)} vazio="Nenhum plano vence em 30 dias." colunas={[
          {titulo:"Pessoa",celula:a=><Quem nome={a.nome}/>},{titulo:"Vence",numero:true,celula:a=>data(a.vence)},{titulo:"Valor",numero:true,celula:a=>reais(a.centavos)},{titulo:"Renova",celula:a=>a.renova?"Sim":"Não"}]}/></Quadro>
      </div>;
    }}</ComFonte>
    <Precos/>
  </>;
}
function Recebido({lista}:{lista:Cobranca[]}){
  const r=recebido(lista),meses=r.meses.slice(-12),atual=r.meses.at(-1)!;
  return <>
    <section className="pn-quadro pn-destaque" aria-label="Recebido"><Numeros itens={[
      {nome:"Recebido em "+nomeMes(atual.mes),valor:reais(r.mes),nota:"mês anterior até este dia: "+reais(r.anteriorAteODia)},
      {nome:"Hoje",valor:reais(r.hoje)},{nome:"Últimos 7 dias",valor:reais(r.semana)},
      {nome:"Desde o começo",valor:reais(r.total),nota:numero(r.pagamentos)+(r.pagamentos===1?" pagamento":" pagamentos")}]}/></section>
    <Quadro titulo="Mês a mês" descricao="Já sem o que foi devolvido, pela data do pagamento. As tarifas do Mercado Pago não estão descontadas.">
      <Colunas titulo="Recebido por mês" formato={reais} parcial rotulos={meses.map(m=>nomeMesCurto(m.mes))} series={[{nome:"Primeiras compras",valores:meses.map(m=>m.primeiras)},{nome:"Renovações",valores:meses.map(m=>m.renovacoes)}]}/></Quadro>
  </>;
}

const estados:Record<Cobranca["situacao"],[string,Tom]>={aprovada:["Paga","ok"],pendente:["Pendente","aviso"],recusada:["Recusada","erro"],estornada:["Devolvida","neutro"],contestada:["Contestada","erro"]};
export function Extrato({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="cobrancas" promessa={{oque:"Extrato das cobranças",itens:["Cada cobrança com pessoa, plano, valor, meio e data","Pagas, pendentes, recusadas, devolvidas e contestadas","Exportação do que estiver filtrado"]}}>{lista=><ListaExtrato lista={lista}/>}</ComFonte></>;
}
function ListaExtrato({lista}:{lista:Cobranca[]}){
  const [estado,mudar]=useState<Cobranca["situacao"]|"todas">("todas"),[busca,buscar]=useState("");
  const daBusca=lista.filter(c=>texto([c.nome,c.email,c.id].join(" ")).includes(texto(busca)));
  const vistas=daBusca.filter(c=>estado==="todas"||c.situacao===estado).sort((a,b)=>Date.parse(b.criada)-Date.parse(a.criada));
  return <Quadro titulo="Cobranças" descricao={numero(vistas.length)+" na seleção, "+reais(somar(vistas.map(c=>c.centavos)))+" em valor cobrado."} justo>
    <div className="pn-filtros"><Busca rotulo="Buscar por pessoa, e-mail ou número" valor={busca} mudar={buscar}/>
      <button type="button" className="pn-botao contorno" disabled={!vistas.length} onClick={()=>baixar("extrato",[["Número","Nome","E-mail","Plano","Situação","Valor","Devolvido","Meio","Criada","Paga"],...vistas.map(c=>[c.id,c.nome,c.email,c.plano&&nomesPlanos[c.plano],estados[c.situacao][0],decimal(c.centavos),decimal(c.devolvidos),c.meio&&meios[c.meio],dataHora(c.criada),c.paga&&dataHora(c.paga)])])}><Download size={16} aria-hidden="true"/>Exportar seleção</button></div>
    <Escolha rotulo="Situação" valor={estado} mudar={mudar} opcoes={[["todas","Todas",daBusca.length],...(Object.keys(estados) as Cobranca["situacao"][]).map(k=>[k,estados[k][0],daBusca.filter(c=>c.situacao===k).length] as const)]}/>
    <Tabela key={estado+busca} rotulo="Cobranças" linhas={vistas} chave={c=>c.id} href={c=>c.conta?linkDaPessoa(c.conta):undefined} vazio="Nenhuma cobrança nesta seleção." colunas={[
      {titulo:"Pessoa",celula:c=><Quem nome={c.nome} email={c.email}/>},
      {titulo:"Plano",celula:c=><>{c.plano?nomesPlanos[c.plano]:"Não informado"}<small>{c.primeira?"primeira compra":"renovação"}</small></>},
      {titulo:"Situação",celula:c=><><Selo tom={estados[c.situacao][1]}>{estados[c.situacao][0]}</Selo>{c.motivo&&<small>{c.motivo}</small>}</>},
      {titulo:"Valor",numero:true,celula:c=><>{reais(c.centavos)}{c.devolvidos>0&&<small>devolvido: {reais(c.devolvidos)}</small>}</>},
      {titulo:"Meio",celula:c=>c.meio?meios[c.meio]:"Não informado"},
      {titulo:"Data",numero:true,celula:c=>dataHora(c.paga??c.criada)}]}/>
  </Quadro>;
}

const situacoes:Record<AvisoPagamento["situacao"],[string,Tom]>={erro:["Com erro","erro"],pendente:["Na fila","aviso"],processado:["Processado","ok"],ignorado:["Ignorado","neutro"]};
const tipos:Record<string,string>={payment:"Pagamento",subscription_preapproval:"Assinatura",subscription_authorized_payment:"Cobrança da assinatura",chargebacks:"Contestação"};
export function AvisosMercadoPago({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="avisosPagamento" promessa={{oque:"Avisos do Mercado Pago",itens:["Cada aviso recebido, com tipo, número e horário","O que foi processado, o que ficou na fila e o que deu erro","A pessoa ligada ao aviso, quando o servidor a identifica"]}}>{lista=><Caixa lista={lista}/>}</ComFonte></>;
}
function Caixa({lista}:{lista:AvisoPagamento[]}){
  const erros=lista.filter(a=>a.situacao==="erro").length;
  const [estado,mudar]=useState<AvisoPagamento["situacao"]|"todos">(erros?"erro":"todos"),[aberto,abrir]=useState("");
  const vistos=lista.filter(a=>estado==="todos"||a.situacao===estado).sort((a,b)=>Date.parse(b.recebido)-Date.parse(a.recebido)).slice(0,100);
  const a=vistos.find(x=>x.id===aberto)??vistos[0];
  return <>
    {erros>0&&<Faixa tom="erro" titulo={erros===1?"1 aviso com erro":numero(erros)+" avisos com erro"}>O site não conseguiu aplicar. Confira o pagamento no Mercado Pago.</Faixa>}
    <Quadro titulo="Avisos" descricao="Ignorado é normal: são avisos que não mudam nada. A lista mostra os 100 mais recentes." justo>
      <Escolha rotulo="Situação" valor={estado} mudar={mudar} opcoes={[["todos","Todos",lista.length],...(Object.keys(situacoes) as AvisoPagamento["situacao"][]).map(k=>[k,situacoes[k][0],lista.filter(x=>x.situacao===k).length] as const)]}/>
      {!a?<Vazio titulo="Nenhum aviso nesta seleção."/>:<div className="pn-caixa">
        <ul>{vistos.map(x=><li key={x.id}><button type="button" aria-pressed={x===a} onClick={()=>abrir(x.id)}><span><b>{tipos[x.tipo]??x.tipo}</b><small>{x.nome??"Pessoa não identificada"} · {haQuanto(x.recebido)}</small></span><Selo tom={situacoes[x.situacao][1]}>{situacoes[x.situacao][0]}</Selo></button></li>)}</ul>
        <article aria-live="polite"><h3>{tipos[a.tipo]??a.tipo}</h3>
          <Pares itens={[["Situação",situacoes[a.situacao][0]],["Recebido",dataHora(a.recebido)],["Processado",dataHora(a.processado)],["Número no Mercado Pago",a.recurso??"Não informado"],["Pessoa",a.conta?<a key="p" href={linkDaPessoa(a.conta)}>{a.nome??"Abrir ficha"}</a>:"Não identificada"]]}/>
          {a.erro&&<Faixa tom="erro" titulo="Erro registrado">{a.erro}</Faixa>}
          <Travado motivo="O painel só lê os avisos. Processar de novo depende de uma função no servidor.">Processar de novo</Travado></article>
      </div>}
    </Quadro>
  </>;
}
