import {useState} from "react";
import {Download} from "lucide-react";
import {numero} from "../indicadores";
import {baixar,linhasExportacao} from "../pessoas";
import {estados} from "../triagem";
import type {Parte} from "../rotas";
import {tamanho} from "../dados/calculos";
import type {UsoServidor} from "../dados/fontes";
import {dataHora} from "../dados/tempo";
import {usarFonte,type Vista} from "../dados/usarFonte";
import {Barras} from "../ui/graficos";
import {Cabeca,ComFonte,Faixa,Pares,Quadro,Selo,Travado,Vazio} from "../ui/kit";
import {Precos} from "./Assinantes";

const ligado=(v:boolean)=><Selo tom={v?"ok":"neutro"}>{v?"Ligado":"Desligado"}</Selo>;
export function AcessoPagamentos({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/>
    <ComFonte fonte="configuracao" promessa={{oque:"Acesso e pagamentos",itens:["Se os pagamentos estão ligados","Se há limite diário para quem não assina e de quantas questões","Quando a configuração mudou pela última vez"]}}>{c=>
      <Quadro titulo="Como está agora" descricao={c.atualizado?"Última mudança em "+dataHora(c.atualizado)+".":undefined}><Pares itens={[["Pagamentos",ligado(c.pagamentos_ativos)],["Limite para quem não assina",ligado(c.limite_ativo)],["Questões por dia",c.limite_diario===null?"Sem limite definido":c.limite_diario]]}/></Quadro>}</ComFonte>
    <Precos/>
    <Quadro titulo="Mudar"><div className="pn-duas">
      <Travado motivo="O painel só mostra a configuração. A venda é ligada no servidor.">Ligar ou desligar pagamentos</Travado>
      <Travado motivo="Falta a função no servidor que grava e registra a mudança.">Mudar o limite gratuito</Travado></div></Quadro>
  </>;
}

export function Exportar({parte}:{parte:Parte}){
  const [anonimo,esconder]=useState(true);
  const pessoas=usarFonte("pessoas"),dias=usarFonte("dias"),relatos=usarFonte("relatos");
  const linha=<T,>(nome:string,texto:string,vista:Vista<T[]>,salvar:(d:T[])=>void)=><li key={nome}><div><b>{nome}</b><small>{texto}</small></div>
    <span className="pn-mudo">{vista.estado==="pronto"?numero(vista.dados.length)+" linhas":vista.estado==="carregando"?"Consultando…":"Não carregou"}</span>
    <button type="button" className="pn-botao" disabled={vista.estado!=="pronto"||!vista.dados.length} onClick={()=>{if(vista.estado==="pronto")salvar(vista.dados)}} aria-label={"Baixar "+nome}><Download size={16} aria-hidden="true"/>Baixar CSV</button></li>;
  return <><Cabeca parte={parte}/>
    <Faixa tom="aviso" titulo="O arquivo pode ter dados pessoais">Guarde com cuidado, não publique e apague quando terminar. O arquivo é montado no seu navegador e não passa por outro serviço.</Faixa>
    <Quadro titulo="Privacidade"><label className="pn-marcar"><input type="checkbox" checked={anonimo} onChange={e=>esconder(e.target.checked)}/><span><b>Tirar nome e e-mail</b><small>Cada pessoa vira um número, pela ordem de cadastro. O texto dos relatos continua como foi escrito.</small></span></label></Quadro>
    <Quadro titulo="Arquivos" descricao="Abrem no Excel e no Google Planilhas. Textos que começam como fórmula são neutralizados." justo><ul className="pn-arquivos">
      {linha("Pessoas","Uma linha por conta: perfil, datas e totais de estudo.",pessoas,l=>baixar(anonimo?"pessoas-sem-nome":"pessoas",linhasExportacao(l,anonimo)))}
      {linha("Movimento","Cadastros e acessos de cada dia, nos últimos 30 dias.",dias,l=>baixar("movimento",[["Dia","Cadastros","Acessos"],...l.map(d=>[d.dia,d.cadastros,d.acessos])]))}
      {linha("Erros relatados","Questão, data, situação e o texto de até 200 relatos.",relatos,l=>baixar("relatos",[["Questão","Data","Situação","Tipo","Texto"],...l.map(r=>[r.questao,r.criado,estados[r.situacao],r.tipo,r.texto])]))}
    </ul></Quadro>
  </>;
}

export function UsoSupabase({parte}:{parte:Parte}){
  return <><Cabeca parte={parte}/><ComFonte fonte="uso" promessa={{oque:"Uso do Supabase",itens:["O tamanho do banco e dos arquivos, com o limite do plano","Contas ativas nos últimos 30 dias","As tabelas e as pastas que mais ocupam espaço"]}}>{u=><Medidas u={u}/>}</ComFonte></>;
}
function Medidas({u}:{u:UsoServidor}){
  const itens=[
    {nome:"Banco de dados",usado:u.banco_bytes,limite:u.limites.banco_bytes,formato:tamanho},
    {nome:"Arquivos",usado:u.arquivos_bytes,limite:u.limites.arquivos_bytes,formato:tamanho},
    {nome:"Contas ativas em 30 dias",usado:u.ativas_30_dias,limite:u.limites.ativas,formato:numero}
  ];
  return <><p className="pn-mudo">Medido em {dataHora(u.medido)}. {numero(u.contas)} contas no total.</p>
    <div className="pn-tres">{itens.map(i=>{
      const pct=i.limite?Math.round(100*i.usado/i.limite):null;
      return <Quadro key={i.nome} titulo={i.nome}><p className="pn-grande">{i.formato(i.usado)}</p>{pct===null?<p className="pn-mudo">O servidor não informou o limite.</p>:<><progress className={pct>=90?"erro":pct>=70?"aviso":""} max={100} value={Math.min(100,pct)} aria-label={i.nome+": "+pct+"% do limite"}/><p>{pct}% de {i.formato(i.limite!)}{pct>=90?". Perto do limite.":pct>=70?". Vale acompanhar.":""}</p></>}</Quadro>})}</div>
    <div className="pn-duas"><Quadro titulo="Tabelas que mais ocupam">{u.tabelas.length?<Barras formato={tamanho} itens={u.tabelas.map(t=>({nome:t.nome,valor:t.bytes,nota:numero(t.linhas)+" linhas"}))}/>:<Vazio titulo="Nenhuma tabela informada."/>}</Quadro>
      <Quadro titulo="Pastas de arquivos">{u.baldes.length?<Barras formato={tamanho} itens={u.baldes.map(b=>({nome:b.nome,valor:b.bytes,nota:numero(b.arquivos)+" arquivos"}))}/>:<Vazio titulo="Nenhuma pasta informada."/>}</Quadro></div></>;
}
