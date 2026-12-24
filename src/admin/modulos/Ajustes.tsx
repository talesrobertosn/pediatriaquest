import {useState} from "react";
import {RefreshCw} from "lucide-react";
import {numero} from "../indicadores";
import type {Parte} from "../rotas";
import {tamanho} from "../dados/calculos";
import type {Acesso,Fontes,UsoServidor} from "../dados/fontes";
import {dataHora,haQuanto} from "../dados/tempo";
import {usarFonte,usarGravar,usarReler} from "../dados/usarFonte";
import {usarConfirmacao} from "../ui/Confirmar";
import {Barras} from "../ui/graficos";
import {Cabeca,Carregando,ComFonte,Escolha,Faixa,Pares,Quadro,Selo,Vazio} from "../ui/kit";
import {Precos} from "./Assinantes";

export {Exportar} from "./Exportar";
const ligado=(v:boolean)=><Selo tom={v?"ok":"neutro"}>{v?"Ligado":"Desligado"}</Selo>;
const promessa={oque:"Acesso e pagamentos",itens:["Se a venda está aberta","O limite de questões e de flashcards de quem não assina","Quem mudou, quando e o quê"]};
/** Do Orto (modulos/Ajustes.tsx): nada é salvo sozinho, e toda mudança mostra o antes e o depois. */
export function AcessoPagamentos({parte}:{parte:Parte}){
  const acesso=usarFonte("acesso");
  return <><Cabeca parte={parte}/>
    {acesso.estado==="carregando"?<Carregando/>:acesso.estado==="pronto"?<Controles a={acesso.dados}/>:
      <ComFonte fonte="configuracao" promessa={promessa}>{c=><Quadro titulo="Como está agora" descricao={c.atualizado?"Última mudança em "+dataHora(c.atualizado)+".":undefined}>
        <Pares itens={[["Pagamentos",ligado(c.pagamentos_ativos)],["Limite para quem não assina",ligado(c.limite_ativo)],["Questões por dia",c.limite_diario===null?"Sem limite definido":c.limite_diario]]}/></Quadro>}</ComFonte>}
    <Precos/>
  </>;
}
const nomes:Record<keyof Acesso,string>={vendas:"Venda de assinaturas",limite:"Limite para quem não assina",questoes:"Questões a cada 24 horas",flashcards:"Flashcards a cada 24 horas"};
const dito=(v:boolean|number)=>typeof v==="number"?numero(v):v?"ligado":"desligado";
const diferencas=(a:Acesso,b:Acesso)=>(Object.keys(nomes) as (keyof Acesso)[]).filter(k=>a[k]!==b[k]).map(k=>nomes[k]+": de "+dito(a[k])+" para "+dito(b[k]));
function Controles({a}:{a:Fontes["acesso"]}){
  const [rascunho,mudar]=useState<Partial<Record<keyof Acesso,boolean|string>>>({}),gravar=usarGravar("acesso"),reler=usarReler("acesso"),[perguntar,pergunta]=usarConfirmacao(),[recado,dizer]=useState<{texto:string;erro?:boolean}|null>(null);
  const novo:Acesso={vendas:(rascunho.vendas??a.vendas) as boolean,limite:(rascunho.limite??a.limite) as boolean,questoes:Number(rascunho.questoes??a.questoes),flashcards:Number(rascunho.flashcards??a.flashcards)};
  const muda=diferencas(a,novo),certo=[novo.questoes,novo.flashcards].every(n=>Number.isInteger(n)&&n>=1&&n<=10000);
  async function salvar(){
    const r=await gravar({...novo,esperado:a.atualizado},"ped_acesso_mudar_admin");
    if(r.certo){mudar({});return dizer({texto:"Mudança guardada. Já vale no site."})}
    if(r.codigo==="40001"){await reler();mudar({});return dizer({texto:"Outra pessoa mudou a configuração antes de você. Nada foi gravado. Confira os valores novos.",erro:true})}
    dizer({texto:"Não foi possível guardar. Confira a conexão e tente de novo.",erro:true});
  }
  const chave=(k:"vendas"|"limite",texto:string)=><label className="pn-marcar"><input type="checkbox" checked={novo[k]} onChange={e=>mudar({...rascunho,[k]:e.target.checked})}/><span><b>{nomes[k]} <Selo tom={a[k]?"ok":"neutro"}>{a[k]?"Ligado agora":"Desligado agora"}</Selo></b><small>{texto}</small></span></label>;
  const campo=(k:"questoes"|"flashcards")=><label className="pn-campo">{nomes[k]}<input inputMode="numeric" value={String(rascunho[k]??a[k])} onChange={e=>mudar({...rascunho,[k]:e.target.value.replace(/\D/g,"").slice(0,5)})}/></label>;
  return <>
    <div className="pn-duas">
      <Quadro titulo="Venda e limite gratuito" descricao={"Última mudança em "+dataHora(a.atualizado)+"."}><div className="pn-pilha">
        {chave("vendas","Desligada, ninguém inicia uma assinatura nova. Quem já assina continua. A venda também depende da chave do servidor de pagamentos, que não muda por aqui.")}
        {chave("limite","Ligado, quem não assina responde até a quantidade abaixo. Desligado, todo mundo usa sem limite.")}
        <div className="pn-duas pn-juntas">{campo("questoes")}{campo("flashcards")}</div>
        {!certo&&<Faixa tom="erro">Use de 1 a 10.000 por dia.</Faixa>}
        {muda.length>0&&certo&&<div aria-live="polite"><h3>O que muda</h3><ul className="pn-regras">{muda.map(m=><li key={m}>{m}</li>)}</ul></div>}
        <div className="pn-acoes"><button type="button" className="pn-botao" disabled={!muda.length||!certo} onClick={()=>perguntar({titulo:"Mudar o acesso agora?",sim:"Mudar para todos",texto:<><p>Vale na hora para todo o site:</p><ul className="pn-regras">{muda.map(m=><li key={m}>{m}</li>)}</ul></>,fazer:salvar})}>Revisar e guardar</button>
          <button type="button" className="pn-botao contorno" disabled={!Object.keys(rascunho).length} onClick={()=>mudar({})}>Desfazer</button></div>
        <div role="status">{recado&&<Faixa tom={recado.erro?"erro":"neutro"}>{recado.texto}</Faixa>}</div></div></Quadro>
      <div className="pn-pilha">
        <Quadro titulo="Contas antigas"><p className="pn-mudo">Quem criou a conta antes da abertura das vendas usa o site sem limite até o fim do prazo. Este painel só mostra o prazo; ele não muda junto com os outros valores.</p>
          <Pares itens={[["Contas criadas antes de",dataHora(a.antigas_antes)],["Sem limite até",dataHora(a.antigas_ate)],["Contas nessa condição",numero(a.antigas)]]}/></Quadro>
        <Quadro titulo="O que já mudou">{a.mudancas.length?<ol className="pn-mudancas">{a.mudancas.map(m=><li key={m.em}><b>{dataHora(m.em)}{m.autor?", "+m.autor:""}</b><small>{diferencas(m.antes,m.depois).join(". ")}</small></li>)}</ol>:<Vazio titulo="Nenhuma mudança feita por aqui ainda."/>}</Quadro>
      </div></div>{pergunta}</>;
}

/** Limites publicados em supabase.com/pricing. O servidor não sabe qual plano foi contratado, então alguém da equipe diz. */
const MB=1048576,limitesDoPlano={free:{nome:"Free",banco:500*MB,arquivos:1024*MB,ativas:50000},pro:{nome:"Pro",banco:8192*MB,arquivos:102400*MB,ativas:100000}} as const;
export function UsoSupabase({parte}:{parte:Parte}){
  const reler=usarReler("uso"),[medindo,medir]=useState(false);
  return <><Cabeca parte={parte} acoes={<button type="button" className="pn-botao contorno" disabled={medindo} onClick={async()=>{medir(true);await reler();medir(false)}}><RefreshCw size={16} aria-hidden="true"/>{medindo?"Medindo…":"Medir agora"}</button>}/>
    <ComFonte fonte="uso" promessa={{oque:"Uso do Supabase",itens:["O tamanho do banco e dos arquivos, com o limite do plano","Contas ativas nos últimos 30 dias","As tabelas e as pastas que mais ocupam espaço"]}}>{u=><Medidas u={u}/>}</ComFonte></>;
}
function Medidas({u}:{u:UsoServidor}){
  const guardado=usarFonte("planoServidor"),gravar=usarGravar("planoServidor"),[recado,dizer]=useState("");
  const plano=guardado.estado==="pronto"?guardado.dados.plano:null,l=plano?limitesDoPlano[plano]:null;
  const itens=[
    {nome:"Banco de dados",usado:u.banco_bytes,limite:l?.banco??u.limites.banco_bytes,formato:tamanho,texto:"Questões respondidas, contas e pagamentos."},
    {nome:"Arquivos",usado:u.arquivos_bytes,limite:l?.arquivos??u.limites.arquivos_bytes,formato:tamanho,texto:"Imagens enviadas pelo editor."},
    {nome:"Contas ativas em 30 dias",usado:u.ativas_30_dias,limite:l?.ativas??u.limites.ativas,formato:numero,texto:numero(u.contas)+" contas no total."}
  ].map(i=>({...i,pct:i.limite?100*i.usado/i.limite:null}));
  const pior=itens.filter(i=>i.pct!==null).sort((a,b)=>b.pct!-a.pct!)[0],faixa=(p:number)=>p>=90?["Perto do limite","erro"] as const:p>=70?["Vale acompanhar","aviso"] as const:["Com folga","ok"] as const;
  return <>
    {pior&&<Faixa tom={pior.pct!>=90?"erro":pior.pct!>=70?"aviso":"neutro"} titulo={faixa(pior.pct!)[0]}>O mais cheio é {pior.nome.toLowerCase()}, com {pior.pct!<1?"menos de 1":Math.round(pior.pct!)}% do limite. Medido {haQuanto(u.medido)}.</Faixa>}
    {guardado.estado==="pronto"&&<Quadro titulo="Plano contratado" descricao={plano?"Escolhido pela equipe em "+dataHora(guardado.dados.mudou)+". Só serve para comparar o uso; não muda nada no Supabase.":"O servidor não sabe qual é o plano. Escolha para ver quanto falta para o limite."}>
      <Escolha rotulo="Plano do Supabase" valor={plano??""} mudar={async v=>{if(v){const r=await gravar({novo:v});dizer(r.certo?"Plano guardado.":"Não foi possível guardar.")}}} opcoes={[["free","Free"],["pro","Pro"]]}/><p role="status" className="pn-certo">{recado}</p></Quadro>}
    <div className="pn-tres">{itens.map(i=><Quadro key={i.nome} titulo={i.nome}><p className="pn-grande">{i.formato(i.usado)}</p>
      {i.pct===null?<p className="pn-mudo">Escolha o plano para comparar com o limite.</p>:<><progress className={faixa(i.pct)[1]} max={100} value={Math.min(100,i.pct)} aria-label={i.nome+": "+Math.round(i.pct)+"% do limite"}/><p><b>{i.pct<1&&i.pct>0?"Menos de 1":Math.round(i.pct)}%</b> de {i.formato(i.limite!)} <Selo tom={faixa(i.pct)[1]}>{faixa(i.pct)[0]}</Selo></p></>}<p className="pn-mudo">{i.texto}</p></Quadro>)}</div>
    <div className="pn-duas"><Quadro titulo="Tabelas que mais ocupam" descricao={"Com os índices. O banco inteiro tem "+tamanho(u.banco_bytes)+"."}>{u.tabelas.length?<Barras total={u.banco_bytes} formato={tamanho} itens={u.tabelas.map(t=>({nome:t.nome,valor:t.bytes,nota:numero(t.linhas)+" linhas"}))}/>:<Vazio titulo="Nenhuma tabela informada."/>}</Quadro>
      <Quadro titulo="Pastas de arquivos" descricao={"Ao todo, "+tamanho(u.arquivos_bytes)+"."}>{u.baldes.length?<Barras total={u.arquivos_bytes} formato={tamanho} itens={u.baldes.map(b=>({nome:b.nome,valor:b.bytes,nota:numero(b.arquivos)+" arquivos"}))}/>:<Vazio titulo="Nenhum arquivo enviado."/>}</Quadro></div>
    <p className="pn-mudo">A barra pede atenção em 70% e avisa perigo em 90%. O Supabase conta as contas ativas pelo mês de cobrança, então o número dele pode ser um pouco diferente. O tráfego de saída aparece só no painel do próprio Supabase.</p></>;
}
