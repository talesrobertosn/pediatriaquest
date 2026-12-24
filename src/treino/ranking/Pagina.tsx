import {EsperaTurma} from "../../componentes/EsperaTurma";
import {useEffect,useState,type FormEvent} from "react";
import {RotateCw} from "lucide-react";
import dia from "../../arte/casa/ranking-dia.webp";
import noite from "../../arte/casa/ranking-noite.webp";
import {BotoesConta} from "../../componentes/ConviteConta";
import {useTurma} from "../../componentes/Turma";
import {contaDoEstudo} from "../historico";
import {usarSituacao} from "../situacaoConta";
import {buscarRanking,conferirApelido,paraSubir,participar,type Leitura,type Periodo,type Ranking} from "./api";
import "./ranking.css";

const mil=(n:number)=>n.toLocaleString("pt-BR");
const questoes=(n:number)=>mil(n)+(n===1?" questão":" questões");
const PERIODOS:[Periodo,string][]=[["geral","Geral"],["semana","Últimos 7 dias"]];

export default function PaginaRanking(){
  const {escuro}=useTurma();
  const situacao=usarSituacao(),ativa=situacao==="ativa"&&!!contaDoEstudo();
  const [periodo,trocar]=useState<Periodo>("geral");
  const [vez,refazer]=useState(0);
  const [lido,definir]=useState<{periodo:Periodo;leitura:Leitura}|null>(null);
  useEffect(()=>{
    if(!ativa){definir(null);return}
    let vivo=true;
    buscarRanking(periodo).then(leitura=>{if(vivo) definir({periodo,leitura})});
    return ()=>{vivo=false};
  },[ativa,periodo,vez]);
  // Enquanto o outro período carrega, a lista anterior não aparece com o nome trocado.
  const leitura=lido?.periodo===periodo?lido.leitura:null;
  const r=leitura?.estado==="pronto"?leitura.ranking:null;
  const recarregar=()=>refazer(n=>n+1);

  return <div className="rk">
    <header className="rk-topo">
      <div className="rk-topo__texto">
        <h1>Ranking</h1>
        <p>Quem mais respondeu questões na turma. Conta o volume, não o acerto: cada questão diferente vale um ponto.</p>
        {ativa&&leitura?.estado!=="fechado"&&<div className="rk-periodo" role="group" aria-label="Período do ranking">
          {PERIODOS.map(([id,nome])=><button key={id} type="button" aria-pressed={periodo===id} onClick={()=>trocar(id)}>{nome}</button>)}
          <button type="button" className="rk-atualizar" onClick={recarregar} aria-label="Atualizar o ranking" title="Atualizar"><RotateCw size={17} aria-hidden="true"/></button>
        </div>}
      </div>
      <div className="rk-cena"><img src={escuro?noite:dia} alt="" width={1620} height={540} decoding="async" {...{fetchpriority:"high"}}/></div>
    </header>

    {situacao==="conferindo"?<EsperaTurma>Conferindo sua conta…</EsperaTurma>:
    !ativa?<section className="rk-aviso"><h2>Entre para ver o ranking</h2>
      <p>Com a conta, você acompanha a turma e escolhe se quer aparecer, com um apelido. Criar não pede cartão.</p><BotoesConta/></section>:
    !leitura?<div className="rk-espera" role="status"><span className="so-leitor">Carregando o ranking…</span><i/><i/><i/><i/></div>:
    leitura.estado==="fechado"?<section className="rk-aviso"><h2>O ranking ainda não abriu</h2>
      <p>Estamos terminando de ligar a contagem da turma. As questões que você responde com a conta aberta já ficam guardadas e vão contar.</p>
      <a className="botao principal" href="#/treinar">Responder questões</a></section>:
    !r?<section className="rk-aviso"><h2>Não conseguimos carregar o ranking</h2><p>Confira a conexão e tente de novo.</p>
      <button type="button" className="botao" onClick={recarregar}>Tentar de novo</button></section>:
    <div className="rk-corpo">
      <div className="rk-lista"><Lista r={r} periodo={periodo}/></div>
      <PerfilRanking r={r} periodo={periodo} aoMudar={recarregar}/>
    </div>}

    <section className="rk-regras" aria-labelledby="rk-regras-t">
      <h2 id="rk-regras-t">Como funciona</h2>
      <dl>
        <div><dt>O que conta</dt><dd>Questões diferentes, com resposta corrigida e a conta aberta. Refazer a mesma não soma. No empate, fica à frente quem entrou antes.</dd></div>
        <div><dt>Quando muda</dt><dd>A lista é refeita a cada 10 minutos. O período de 7 dias dá chance a quem começou agora.</dd></div>
        <div><dt>Quem aparece</dt><dd>Só quem escolhe participar{r?", a partir de "+questoes(r.minimo)+" respondidas":""}. A turma vê o apelido e o total. Nome, e-mail e acertos não aparecem.</dd></div>
      </dl>
    </section>
  </div>;
}

function Lista({r,periodo}:{r:Ranking;periodo:Periodo}){
  if(!r.lista.length) return <section className="rk-aviso"><h2>{periodo==="semana"?"Pouca gente nos últimos 7 dias":"A turma está se formando"}</h2>
    <p>A lista aparece quando houver pelo menos {r.gente} participantes{periodo==="semana"?" com respostas na semana":""}. {r.participantes===0?"Ainda não há nenhum.":r.participantes===1?"Por enquanto, há 1.":"Por enquanto, há "+r.participantes+"."}</p></section>;
  const podio=r.lista.slice(0,3),resto=r.lista.slice(3);
  return <section aria-label={"Classificação, "+(periodo==="semana"?"últimos 7 dias":"geral")}>
    <ol className="rk-podio">
      {podio.map(l=><li key={l.posicao} data-lugar={l.posicao} data-voce={l.voce||undefined}>
        <b className="rk-podio__lugar">{l.posicao}º</b><strong>{l.apelido}{l.voce&&<small>você</small>}</strong><span>{questoes(l.total)}</span></li>)}
    </ol>
    {resto.length>0&&<ol className="rk-linhas" start={4}>
      {resto.map(l=><li key={l.posicao} data-voce={l.voce||undefined}><b>{l.posicao}º</b><strong>{l.apelido}{l.voce&&<small>você</small>}</strong><span>{mil(l.total)}</span></li>)}
    </ol>}
  </section>;
}

export function PerfilRanking({r,periodo,aoMudar}:{r:Ranking;periodo:Periodo;aoMudar:()=>void}){
  const {voce}=r,total=periodo==="semana"?voce.semana:voce.geral,subir=paraSubir(r);
  const [editando,editar]=useState(false);
  const [nome,escrever]=useState(voce.apelido??"");
  const [erro,falhar]=useState("");
  const [salvando,salvar]=useState(false);
  async function enviar(apelido:string|null){
    salvar(true);
    const problema=await participar(apelido);
    salvar(false);falhar(problema);
    if(!problema){editar(false);if(apelido===null) escrever("");aoMudar()}
  }
  function aoEnviar(e:FormEvent){
    e.preventDefault();
    const c=conferirApelido(nome);
    if("erro" in c) return falhar(c.erro);
    void enviar(c.apelido);
  }
  const formulario=<form className="rk-forma" onSubmit={aoEnviar} noValidate>
    <label htmlFor="rk-apelido">Seu apelido no ranking</label>
    <input id="rk-apelido" value={nome} maxLength={40} autoComplete="off" aria-invalid={!!erro} aria-describedby="rk-apelido-nota" onChange={e=>{escrever(e.target.value);falhar("")}}/>
    <p id="rk-apelido-nota" className={erro?"rk-erro":undefined} role={erro?"alert":undefined}>{erro||"Fica visível para a turma. Não precisa ser o seu nome."}</p>
    <div className="rk-acoes"><button type="submit" className="botao principal" disabled={salvando}>{salvando?"Salvando…":voce.apelido?"Salvar":"Participar"}</button>
      {editando&&<button type="button" className="rk-leve" onClick={()=>{editar(false);escrever(voce.apelido??"");falhar("")}}>Cancelar</button>}</div>
  </form>;
  return <aside className="rk-voce" aria-labelledby="rk-voce-t">
    <h2 id="rk-voce-t">{voce.apelido??"Você"}</h2>
    <p className="rk-voce__total"><b>{mil(total)}</b> {total===1?"questão diferente":"questões diferentes"}{periodo==="semana"?" em 7 dias":""}</p>
    {!voce.apelido?<><p>Você ainda não aparece no ranking.{voce.geral<r.minimo&&" A lista começa em "+questoes(r.minimo)+"."}</p>{formulario}</>:<>
      <p>{voce.posicao?<>Você está em <strong>{voce.posicao}º</strong> lugar.{subir&&" "+(subir.faltam===1?"Falta ":"Faltam ")+questoes(subir.faltam)+" para o "+subir.posicao+"º."}</>:
        voce.geral<r.minimo?"Faltam "+questoes(r.minimo-voce.geral)+" para entrar na lista.":r.participantes<r.gente?"Você já está participando.":periodo==="semana"&&!total?"Responda uma questão para entrar na lista da semana.":"Sua posição aparece na próxima atualização."}</p>
      {editando?formulario:<div className="rk-acoes"><a className="botao principal" href="#/treinar">Treinar</a>
        <button type="button" className="rk-leve" onClick={()=>editar(true)}>Trocar apelido</button>
        <button type="button" className="rk-leve" disabled={salvando} onClick={()=>{if(window.confirm("Sair do ranking? Seu apelido deixa de aparecer e você pode voltar quando quiser."))void enviar(null)}}>Sair do ranking</button></div>}
      {!editando&&erro&&<p className="rk-erro" role="alert">{erro}</p>}
    </>}
  </aside>;
}
