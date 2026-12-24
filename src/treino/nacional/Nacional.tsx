import {EsperaDaRota} from "../../componentes/EsperaTurma";
import {Retrato} from "../../componentes/Retrato";
import {useEffect,useState} from "react"
import {CalendarDays,ClipboardCheck,Clock3,ChartColumn} from "lucide-react"
import {usarNome} from "../nome"
import {contaPed} from "../imagens"
import {acervo} from "../acervo"
import {contaDoEstudo} from "../historico"
import {guardarVoltar} from "../passagem"
import {usarSituacao,usarMeta} from "../situacaoConta"
import type {Questao} from "../tipos"
import {AgendaIndisponivel,chamar,link,type EdicaoSN,type InicioSN} from "./api"
import {contagem,dataPorExtenso,evolucaoHistorico,icsDaEdicao,segundosRestantes,situacao,tempoCurto} from "./regras"
import {Prova} from "./Prova"
import {Ranking,Resultado} from "./Resultado"
import gigi from "../../arte/turma/caderno-gigi.webp"
import "../sessao.css"
import "./nacional.css"

type Publicada=EdicaoSN & {edicao:string;abre_em:string;fecha_em:string;titulo:string;duracao_min:number;total:number}
const titulo="Simulado Nacional"
const tep="Data provável do TEP • 20/11/2027"

function calendario(e:Publicada){
  const arquivo=icsDaEdicao(e,"https://pedquestoes.com.br/"+link(e.edicao))
  const a=document.createElement("a")
  a.href=URL.createObjectURL(new Blob([arquivo],{type:"text/calendar;charset=utf-8"}))
  a.download="simulado-"+e.edicao+".ics"
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}

function Orientacao(){
  return <section><h2>Como funciona</h2><div className="sn-passos">
    <div><CalendarDays/><h3>Escolha a edição</h3>Entre na conta e guarde a data. Você também pode começar direto no dia.</div>
    <div><Clock3/><h3>Reserve o tempo</h3>O relógio começa quando você confirma e continua mesmo com a página fechada.</div>
    <div><ClipboardCheck/><h3>Revise e entregue</h3>Marque dúvidas e altere as respostas até a entrega. Cada conta faz a prova uma vez.</div>
    <div><ChartColumn/><h3>Compare a nota</h3>Veja a correção, compare seus acertos com a turma e refaça as questões que errou.</div>
  </div></section>
}
function Duvidas(){
  return <section><h2>Dúvidas frequentes</h2>
    <details><summary>Posso começar perto do encerramento?</summary>Sim. O encerramento é o limite para começar. Você terá a duração inteira para responder.</details>
    <details><summary>E se a internet cair?</summary>Continue na mesma aba. O site tenta reenviar as marcações. Ao zerar, a prova trava. Há cinco minutos para o envio chegar. Depois, só valem as respostas já recebidas.</details>
    <details><summary>Como é a classificação?</summary>Vale um ponto por acerto. Empates se resolvem pelo menor tempo e depois pela primeira entrega. Só entregas no prazo entram na classificação e nas médias. A lista pública aparece com dez entregas no prazo, sem nomes.</details>
  </section>
}

export default function Nacional({edicao}:{edicao:string|null}){
  const situacaoConta=usarSituacao()
  usarMeta()
  const dono=contaDoEstudo()
  return <Pagina key={JSON.stringify([edicao,situacaoConta,dono])} edicao={edicao} dono={dono}/>
}

function Pagina({edicao,dono}:{edicao:string|null;dono:string|null}){
  const nome=usarNome()
  const [ed,definir]=useState<Publicada|null|undefined>(contaPed()?undefined:null)
  const [desvio,ajustar]=useState(0)
  const [agora,tique]=useState(Date.now)
  const [erro,avisar]=useState(contaPed()?"":"A agenda ainda não está disponível aqui. Você pode treinar enquanto isso.")
  const [semServico,marcarSemServico]=useState(!contaPed())
  const [vez,atualizar]=useState(0)
  const [ocupado,aguardar]=useState(false)
  const [prova,abrir]=useState<{inicio:InicioSN;mapa:Map<string,Questao>}>()
  const recarregar=()=>{abrir(undefined);definir(undefined);atualizar(n=>n+1);window.scrollTo(0,0)}
  useEffect(()=>{
    let ativo=true
    if(!contaPed()){definir(null);avisar("A agenda ainda não está disponível aqui. Você pode treinar enquanto isso.");return}
    avisar("")
    marcarSemServico(false)
    chamar<EdicaoSN>("obter",{p_edicao:edicao}).then(r=>{
      if(!ativo)return
      if(!Number.isFinite(Date.parse(r.agora))||!(r.edicao===null||typeof r.edicao==="string"&&r.edicao.trim()))throw Error("agenda inválida")
      ajustar(Date.parse(r.agora)-Date.now())
      tique(Date.parse(r.agora))
      definir(r.edicao?r as Publicada:null)
    }).catch(erro=>{
      if(!ativo)return
      definir(null)
      marcarSemServico(erro instanceof AgendaIndisponivel)
      avisar(erro instanceof AgendaIndisponivel?erro.message:"Não conseguimos consultar a agenda agora. Você pode tentar de novo em instantes.")
    })
    return ()=>{ativo=false}
  },[vez,edicao])
  useEffect(()=>{
    const atualizarHora=()=>tique(Date.now()+desvio)
    const id=setInterval(atualizarHora,1000)
    document.addEventListener("visibilitychange",atualizarHora)
    return ()=>{clearInterval(id);document.removeEventListener("visibilitychange",atualizarHora)}
  },[desvio])
  if(ed===undefined)return <EsperaDaRota rota={["simulado-nacional"]}/>
  if(!ed)return <div className="sn">
    <section className="sn-capa"><div><b>{tep}</b><h1>{titulo}</h1>
      <p>Na edição mensal, você tem duas horas para resolver 50 questões do TEP e dos Ped Simulados.</p>
      <p role="status">{erro||"Ainda não há uma edição disponível aqui. Enquanto isso, você pode montar um treino no seu ritmo."}</p>
      <div className="sn-acoes"><a className="botao principal" href="#/treinar">Treinar agora</a>
      {edicao?<a href="#/simulado-nacional">Voltar à agenda</a>:!semServico&&<button onClick={recarregar}>Consultar agenda</button>}</div></div>
      <Retrato cena="leitura" src={gigi} alt="" width={560} height={560} style={{height:"auto"}} decoding="async" {...{fetchpriority:"high"}}/></section><Orientacao/><Duvidas/></div>
  const e=ed
  const estado=situacao(e,agora)
  const antes=estado==="em-breve",emCurso=estado==="andamento",venceu=estado==="tempo-esgotado"
  const entregue=estado==="entregue",fechou=agora>Date.parse(e.fecha_em)
  const restante=segundosRestantes(e.minha?.prazo_em??e.abre_em,agora)
  const feitas=[e,...e.anteriores].flatMap(a=>a.minha?.total&&a.minha.acertos!==null?[{edicao:a.edicao,total:a.minha.total,acertos:a.minha.acertos,noTempo:a.minha.no_tempo}]:[])
  const notas=evolucaoHistorico(feitas)
  async function agir(acao:string){
    if(ocupado)return
    if(acao==="iniciar"&&!e.minha&&!confirm("Começar agora? Você terá "+e.duracao_min+" minutos seguidos. O relógio não pausa."))return
    aguardar(true);avisar("")
    try{
      if(acao==="iniciar"){
        const mapa=new Map((await acervo()).map(q=>[q.id,q]))
        const inicio=await chamar<InicioSN>("iniciar",{p_edicao:e.edicao},dono)
        const hora=Date.parse(inicio.agora)
        ajustar(hora-Date.now());tique(hora)
        abrir({inicio,mapa});window.scrollTo(0,0)
      }else{
        await chamar(acao,{p_edicao:e.edicao},dono)
        recarregar()
      }
    }catch(err){
      if(err instanceof Error&&/ja_entregue|edicao_fechada/.test(err.message))recarregar()
      else avisar("Não conseguimos confirmar. Confira sua conexão e tente novamente.")
    }finally{aguardar(false)}
  }
  if(prova)return <Prova {...prova} agora={agora} sair={recarregar} dono={dono}/>
  return <div className="sn">
    <section className="sn-capa"><div><b>{titulo} · {e.tipo==="vespera"?"Véspera":"Mensal"}</b>
      <h1>{e.titulo}</h1><p>{e.descricao||"Prepare-se para o TEP com a mesma prova que a turma faz em todo o país."}</p>
      <h2>{e.total} questões · {tempoCurto(e.duracao_min*60)}</h2>
      {antes&&<p>Abre em {contagem(restante*1000)}{e.minha_inscricao&&" · Inscrição confirmada"}</p>}
      {emCurso&&<p>{e.minha?.respondidas} respostas salvas. Restam {contagem(restante*1000)}.</p>}
      {venceu&&<p>Seu tempo acabou. Envie as últimas respostas para ver a correção.</p>}
      {estado==="encerrada"&&<p>Esta edição já encerrou.</p>}
      {entregue&&<p>{nome?nome+", sua":"Sua"} prova foi entregue. Confira o resultado abaixo.</p>}
      <div className="sn-acoes">
        {!dono&&!fechou?<a className="botao principal" onClick={()=>guardarVoltar({rota:link(e.edicao).slice(1)})} href="#/conta">Entrar para participar</a>:
          antes?<button className={e.minha_inscricao?"":"sn-principal"} disabled={ocupado} onClick={()=>agir(e.minha_inscricao?"cancelar_inscricao":"inscrever")}>{e.minha_inscricao?"Cancelar inscrição":"Quero participar"}</button>:
          (emCurso||venceu||estado==="aberta")&&<button className={estado==="aberta"?"sn-principal sn-iniciar":"sn-principal"} disabled={ocupado} onClick={()=>agir("iniciar")}>{ocupado?"Abrindo…":emCurso?"Continuar prova":venceu?"Entregar e ver resultado":"Começar a prova"}</button>}
        {!fechou&&!e.minha&&<button onClick={()=>calendario(e)}>Adicionar ao calendário</button>}
      </div>{erro&&<p role="alert">{erro}</p>}
    </div><aside><b>Horário de Brasília</b><h3>Abertura</h3>{dataPorExtenso(e.abre_em).replace(", às","/"+e.abre_em.slice(0,4)+", às")}
      <h3>Último início</h3>{dataPorExtenso(e.fecha_em).replace(", às","/"+e.fecha_em.slice(0,4)+", às")}<hr/>{tep}
      {e.inscritos&&<p>{e.inscritos} inscrições</p>}{e.participantes&&<p>{e.participantes} provas entregues</p>}</aside></section>
    {edicao&&<a href="#/simulado-nacional">Voltar à edição em destaque</a>}
    {!!e.proximas?.length&&<section><h2>Próximas edições</h2>{e.proximas.map(a=><p key={a.edicao}><a href={link(a.edicao)}>{a.titulo}</a> · {dataPorExtenso(a.abre_em)}</p>)}</section>}
    {!!e.tambem_no_ar.length&&<section>Também no ar {e.tambem_no_ar.map(a=><a key={a.edicao} href={link(a.edicao)}>{a.titulo} </a>)}</section>}
    {entregue?<Resultado edicao={e.edicao}/>:<><Orientacao/><section><h2>O que cai nesta edição</h2>
      <div className="sn-distribuicao">{e.por_area.map(a=><div key={a.area}>{a.area} · {a.n}<progress value={a.n} max={e.por_area[0].n}/></div>)}</div></section></>}
    {!antes&&<Ranking edicao={e.edicao} areas={e.por_area} final={agora>Date.parse(e.fecha_em)+(e.duracao_min+5)*60000}/>}
    {!!e.anteriores.length&&<section><h2>Edições anteriores</h2>{e.anteriores.map(a=>{
      const nota=notas.find(n=>n.edicao===a.edicao)
      return <p key={a.edicao}><a href={link(a.edicao)}>{a.titulo}</a>{nota&&" · "+nota.acertos+"/"+nota.total+" · "+nota.nota+"%"+(nota.variacao!==null?" ("+(nota.variacao>0?"+":"")+nota.variacao+" pontos)":"")}{nota&&<progress value={nota.nota} max={100}/>}</p>
    })}</section>}
    <Duvidas/>
  </div>
}
