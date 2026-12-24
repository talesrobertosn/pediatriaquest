import {useEffect,useMemo,useState} from "react"
import {acervo} from "../treino/acervo"
import type {Questao} from "../treino/tipos"
import {chamar,link,type EdicaoAdminSN,type EstatisticasSN,type ItemAdminSN,type TipoEdicaoSN} from "../treino/nacional/api"
import {candidatas,item} from "../treino/nacional/montagem"
import {agendaPadrao,proximoMes,CONFIG_PADRAO,cotasPorArea,sortearEdicao,trocarItem,letraNova,type ItemSorteado} from "../treino/nacional/regras"
import {enderecoDaFigura} from "../treino/imagens"
import {andarMes,mesDe,nomeMes} from "./dados/tempo"
import "../treino/nacional/nacional.css"

const local=(iso:string)=>new Date(Date.parse(iso)-10800000).toISOString().slice(0,16)
const brasilia=(data:string)=>data+":00-03:00"
const mensagem="Não conseguimos consultar as edições agora. Você ainda pode montar uma prévia ou usar o rascunho privado."
export function Nacional(){
  const [consultando,consultar]=useState(true)
  const [lista,listar]=useState<EdicaoAdminSN[]>([])
  const [banco,receber]=useState<Questao[]>([])
  const [erro,avisar]=useState("")
  const [aberta,abrir]=useState<EdicaoAdminSN|null>()
  const [vez,atualizar]=useState(0),[novoMes,criarEm]=useState<string>()
  useEffect(()=>{
    let ativa=true
    avisar("");consultar(true)
    acervo().then(b=>{if(ativa)receber(b)}).catch(()=>{if(ativa)avisar("Não conseguimos abrir o acervo.")})
    chamar<EdicaoAdminSN[]>("admin_listar").then(l=>{if(ativa)listar(l)}).catch(()=>{if(ativa)avisar(mensagem)}).finally(()=>{if(ativa)consultar(false)})
    return ()=>{ativa=false}
  },[vez])
  function voltar(){abrir(undefined);atualizar(v=>v+1)}
  if(aberta!==undefined)return <Editor base={aberta} lista={lista} banco={banco} voltar={voltar} indisponivel={!!erro} novoMes={novoMes}/>
  return <div className="sn"><section>
    <h2>Simulado Nacional</h2>
    <p>Provas mensais e de véspera. Data provável do TEP em 20/11/2027.</p>
    {erro&&<p role="status">{erro}</p>}
    <div className="sn-acoes"><button className="sn-principal" disabled={consultando||!banco.length} onClick={()=>{criarEm(undefined);abrir(null)}}>Nova edição</button>
      <a href="#/simulado-nacional">Ver como aluno</a></div>
    <CalendarioDeEdicoes lista={lista} travado={consultando||!!erro||!banco.length} abrir={abrir} criar={mes=>{criarEm(mes);abrir(null)}}/>
    {lista.map(e=><div className="sn-linha" key={e.edicao}><div><b>{e.titulo} · {e.publicado?"Publicada":"Rascunho"}</b>
      <p>{e.edicao} · {e.total} questões · {e.duracao_min} min</p>
      <small>{e.inscritos} inscrições · {e.participantes} inícios · {e.entregas} entregas · Média {e.media===null?"indisponível":e.media+"%"}</small></div>
      <button disabled={consultando||!banco.length} onClick={()=>abrir(e)}>Acompanhar e editar</button></div>)}
  </section></div>
}

/** Os próximos doze meses de uma vez, como no Orto: o que já está pronto e o que falta montar. */
function CalendarioDeEdicoes({lista,travado,abrir,criar}:{lista:EdicaoAdminSN[];travado:boolean;abrir:(e:EdicaoAdminSN)=>void;criar:(mes:string)=>void}){
  const atual=mesDe(Date.now()),agora=Date.now()
  const estado=(e:EdicaoAdminSN)=>!e.publicado?"Rascunho":Date.parse(e.fecha_em)<agora?"Encerrada":Date.parse(e.abre_em)<=agora?"Aberta agora":"Publicada"
  return <><h3>Os próximos 12 meses</h3><ol className="pa-meses">{Array.from({length:12},(_,i)=>andarMes(atual,i)).map(mes=>{
    const do_mes=lista.filter(e=>e.edicao.startsWith(mes)),mensal=do_mes.some(e=>e.tipo==="mensal")
    return <li key={mes} className={do_mes.some(e=>e.publicado)?"pronta":undefined}><b>{nomeMes(mes)}</b>
      {do_mes.map(e=><button key={e.edicao} className="botao" disabled={travado} onClick={()=>abrir(e)}>{e.tipo==="vespera"?"Véspera do TEP: ":""}{estado(e)}</button>)}
      {!mensal&&<button className="botao" disabled={travado} onClick={()=>criar(mes)} aria-label={"Montar a edição de "+nomeMes(mes)}>Montar</button>}</li>
  })}</ol></>
}

type Props={base:EdicaoAdminSN|null;lista:EdicaoAdminSN[];banco:Questao[];voltar:()=>void;indisponivel:boolean;novoMes?:string}
function Editor({base,lista,banco,voltar,indisponivel,novoMes}:Props){
  const sugerido=novoMes??proximoMes(lista.map(e=>e.edicao))
  const [mes,mudarMes]=useState(base?.edicao.slice(0,7)??sugerido)
  const [dia,prova]=useState("2027-11-20")
  const [tipo,mudarTipo]=useState<TipoEdicaoSN>(base?.tipo??"mensal")
  const mensal=(m:string)=>"TEP · "+m.split("-").reverse().join("/")
  const [titulo,nomear]=useState(base?.titulo??mensal(mes))
  const [descricao,descrever]=useState(base?.descricao??"")
  const [destaque,destacar]=useState(base?.destaque_inicio??true)
  const [abre,inicio]=useState(base?local(base.abre_em):agendaPadrao(mes).abre)
  const [fecha,fim]=useState(base?local(base.fecha_em):agendaPadrao(mes).fecha)
  const [total,tamanho]=useState(base?.total??50)
  const [minutos,duracao]=useState(base?.duracao_min??120)
  const [provas,fontes]=useState(base?.config.provas??CONFIG_PADRAO.provas)
  const [pesoRecentes,pesar]=useState(base?.config.peso_recentes??2)
  const [anosRecentes,anos]=useState(base?.config.anos_recentes??5)
  const [nivelAltoPct,nivel]=useState(base?.config.nivel_alto_pct??60)
  const [manual,cotas]=useState<Record<string,number>|undefined>(base?.config.cotas)
  const [itens,definir]=useState<ItemAdminSN[]>(base?.itens??[])
  const [rodada,sortear]=useState(base?Number(base.config.variante??0)+1:0)
  const [erro,avisar]=useState("")
  const [ocupado,aguardar]=useState(false)
  const [estatisticas,ver]=useState<EstatisticasSN>()
  const bloqueado=!!base?.participantes
  const aberta=base?.publicado&&Date.parse(base.abre_em)<=Date.now()
  const edicao=base?.edicao??mes+(tipo==="mensal"?"":"-vespera-tep")
  const mapa=useMemo(()=>new Map(banco.map(q=>[q.id,q])),[banco])
  const pool=useMemo(()=>candidatas(banco,provas),[banco,provas])
  const usadas=new Set(lista.filter(e=>e.publicado&&e.edicao!==edicao).flatMap(e=>e.ids))
  const opcoes={total,pesoRecentes,anosRecentes,nivelAltoPct,usadas,anoAtual:Number(mes.slice(0,4)),cotas:manual}
  const automaticas=cotasPorArea(pool,Math.max(0,Math.min(200,total)),opcoes)
  const distribuicao=manual??Object.fromEntries(automaticas.map(c=>[c.area,c.alvo]))
  const soma=Object.values(distribuicao).reduce((s,n)=>s+n,0)
  const invalida=soma!==total||automaticas.some(c=>{
    const n=distribuicao[c.area]??0
    return !Number.isInteger(n)||n<0||n>pool.filter(q=>q.area===c.area).length
  })
  useEffect(()=>{
    if(base)chamar<EstatisticasSN>("admin_estatisticas",{p_edicao:base.edicao}).then(ver).catch(()=>avisar("Estatísticas indisponíveis."))
  },[base])
  function limpar(){definir([]);cotas(undefined);avisar("")}
  function datas(m:string,t:TipoEdicaoSN,d=dia){
    if(titulo===mensal(mes)||titulo==="Véspera do TEP")nomear(t==="mensal"?mensal(m):"Véspera do TEP")
    mudarMes(m);mudarTipo(t);limpar()
    if(!m){inicio("");fim("");return}
    const a=agendaPadrao(m,t==="vespera"?d:undefined)
    inicio(a.abre);fim(a.fecha)
  }
  function montar(){
    const novos=sortearEdicao(pool,rodada?edicao+"~"+rodada:edicao,opcoes)
    definir(novos.map(i=>item(i,mapa.get(i.id)!)))
    sortear(rodada+1);avisar("")
  }
  function trocar(ordem:number){
    const atual:ItemSorteado[]=itens.map(i=>({...pool.find(c=>c.id===i.id_questao)!,id:i.id_questao,area:i.area,foco:i.foco,ordem:i.ordem,permutacao:i.permutacao,gabaritoNovo:letraNova(i.permutacao,i.gabarito_original)}))
    const nova=trocarItem(pool,atual,ordem,edicao,usadas)
    if(!nova){avisar("Não há outra questão disponível nessa área.");return}
    definir(itens.map(i=>i.ordem===ordem?item(nova,mapa.get(nova.id)!):i))
    avisar("")
  }
  async function salvar(publicar:boolean){
    if(publicar&&!confirm("Publicar esta edição para todas as contas nas datas indicadas?"))return
    if(base?.publicado&&!publicar&&!confirm("Retirar esta edição da agenda dos alunos?"))return
    aguardar(true);avisar("")
    try{
      await chamar("admin_salvar",{p_edicao:edicao,p_tipo:tipo,p_titulo:titulo,p_descricao:descricao,p_destaque_inicio:destaque,
        p_abre_em:aberta?base!.abre_em:brasilia(abre),p_fecha_em:base&&fecha===local(base.fecha_em)?base.fecha_em:fecha+":59-03:00",
        p_duracao_min:minutos,p_itens:itens,p_publicar:publicar,p_aberto_a_todos:true,
        p_config:{variante:Math.max(0,rodada-1),provas,peso_recentes:pesoRecentes,anos_recentes:anosRecentes,nivel_alto_pct:nivelAltoPct,cotas:distribuicao}})
      voltar()
    }catch(e){
      avisar(e instanceof Error&&e.message.includes("participantes")?"A prova já começou para alguém. Reabra a edição antes de editar.":"Não foi possível salvar. Confira as datas, a duração, as questões e a conexão.")
    }finally{aguardar(false)}
  }
  const repetida=!base&&lista.some(e=>e.edicao===edicao)
  const impedir=ocupado||indisponivel||repetida||!!(aberta&&fecha<local(base!.fecha_em))||!mes||!abre||!fecha||abre>=fecha||titulo.trim().length<3||itens.length!==total||minutos<10||minutos>360||!Number.isInteger(minutos)
  return <div className="sn">
    <div className="sn-acoes"><button onClick={voltar}>Voltar às edições</button>{base&&<a href={link(edicao)}>Ver página da edição</a>}</div>
    {estatisticas&&<section><h3>Acompanhamento</h3>
      <p>{estatisticas.inscritos} inscrições · {estatisticas.participantes} inícios · {estatisticas.entregas} entregas · {estatisticas.no_tempo} no prazo</p>
      <details><summary>Médias por área e questões mais erradas</summary>
        {estatisticas.por_area.map(a=><p key={a.area}>{a.area} · {a.media}%</p>)}
        {estatisticas.mais_erradas.map(i=><p key={i.ordem}><a href={"#/questao/"+i.id_questao}>Questão {i.ordem}</a> · {i.erros} erros em {i.total} entregas</p>)}
      </details></section>}
    <section><h3>Agenda em horário de Brasília</h3>
      <div className="sn-campos">
        <label>Tipo<select disabled={!!base} value={tipo} onChange={e=>datas(e.target.value==="vespera"?dia.slice(0,7):sugerido,e.target.value as TipoEdicaoSN)}><option value="mensal">Mensal</option><option value="vespera">Véspera do TEP</option></select></label>
        {tipo==="vespera"&&!base?<label>Dia provável do TEP<input type="date" value={dia} onChange={e=>{const d=e.target.value;prova(d);datas(d.slice(0,7),tipo,d)}}/></label>:<label>Mês<input disabled={!!base} type="month" value={mes} onChange={e=>datas(e.target.value,tipo)}/></label>}
        <label>Título<input value={titulo} maxLength={120} onChange={e=>nomear(e.target.value)}/></label>
        <label>Descrição<textarea value={descricao} onChange={e=>descrever(e.target.value)}/></label>
        <label>Abertura<input disabled={aberta} type="datetime-local" value={abre} onChange={e=>inicio(e.target.value)}/></label>
        <label>Último início<input type="datetime-local" value={fecha} onChange={e=>fim(e.target.value)}/></label>
        <label>Minutos<input type="number" disabled={bloqueado} min={10} max={360} value={minutos} onChange={e=>duracao(+e.target.value)}/></label>
      </div>
      <div className="sn-acoes"><label><input type="checkbox" checked={destaque} onChange={()=>destacar(!destaque)}/>Destacar no Início</label></div>
      {repetida&&<p role="alert">Já existe uma edição desse tipo para o mês. Abra a edição pela lista.</p>}
      {aberta&&<p>Após a abertura, só é possível estender o último início.</p>}
    </section>
    {!bloqueado&&<section><h3>Montagem da prova</h3>
      <div className="sn-acoes">{CONFIG_PADRAO.provas.map(p=><label key={p}><input type="checkbox" checked={provas.includes(p)} onChange={()=>{fontes(provas.includes(p)?provas.filter(v=>v!==p):[...provas,p]);limpar()}}/>{p}</label>)}</div>
      <div className="sn-campos">
        <label>Questões<input type="number" value={total} min={10} max={200} list="sn-tamanhos" onChange={e=>{tamanho(+e.target.value);limpar()}}/><datalist id="sn-tamanhos">{[50,80,100,120].map(n=><option key={n} value={n}/>)}</datalist></label>
        <label>Peso dos recentes<input type="number" min={1} max={10} value={pesoRecentes} onChange={e=>{pesar(+e.target.value);limpar()}}/></label>
        <label>Anos recentes<input type="number" min={1} max={30} value={anosRecentes} onChange={e=>{anos(+e.target.value);limpar()}}/></label>
        <label>Alta incidência (%)<input type="number" min={0} max={100} value={nivelAltoPct} onChange={e=>{nivel(+e.target.value);limpar()}}/></label>
      </div>
      <details><summary>Cotas por área · {soma} de {total}</summary>
        <div className="sn-campos">{automaticas.map(c=><label key={c.area}>{c.area}<input type="number" min={0} max={total} value={distribuicao[c.area]??0}
          onChange={e=>{definir([]);cotas({...distribuicao,[c.area]:+e.target.value})}}/></label>)}</div>
        <button onClick={limpar}>Voltar ao automático</button>
      </details>
      {invalida&&<p>Confira a soma e se há questões suficientes em cada área.</p>}
      <button disabled={invalida||!mes||!Number.isInteger(total)||total<10||total>200||pesoRecentes<1||pesoRecentes>10||anosRecentes<1||anosRecentes>30||nivelAltoPct<0||nivelAltoPct>100} onClick={montar}>{itens.length?"Refazer sorteio":"Sortear questões"}</button>
    </section>}
    <section><h3>Prévia · {titulo}</h3><p>{descricao}</p>
      <p>{total} questões · {minutos} minutos · {abre.replace("T"," ")} até {fecha.replace("T"," ")}</p>
      {bloqueado&&<p>Há participantes. A duração e o conteúdo da prova estão protegidos.</p>}
      {indisponivel&&<p>{mensagem}</p>}
      {erro&&<p role="alert">{erro}</p>}
      <div className="sn-acoes">
        {!bloqueado&&<button disabled={impedir} onClick={()=>salvar(false)}>{base?.publicado?"Retirar da agenda":"Salvar rascunho"}</button>}
        <button disabled={impedir} className="sn-principal" onClick={()=>salvar(true)}>{base?.publicado?"Atualizar edição publicada":"Publicar edição"}</button>
      </div>
      {itens.map(i=>{
        const q=mapa.get(i.id_questao)
        return <details key={i.id_questao}><summary>{i.ordem}. {i.area} · {q?.prova.nome} · {q?.numero}{usadas.has(i.id_questao)?" · Já usada":""}</summary>
          <p>{q?.enunciado}</p>
          {q?.imagem&&<img className="pa-figura" loading="lazy" src={import.meta.env.BASE_URL+"provas/"+q.imagem} alt="Figura da questão" data-dimensoes="reserva" width={800} height={600} decoding="async"/>}
          {q?.figuras?.map(f=><img className="pa-figura" key={f.arquivo} src={enderecoDaFigura(f.arquivo)??undefined} alt={f.legenda} data-dimensoes="reserva" width={800} height={600} decoding="async" loading="lazy"/>)}
          {[...i.permutacao].map((l,j)=><p key={l}>{"ABCDE"[j]}. {q?.alternativas?.["ABCDE".indexOf(l)]}{i.gabarito_original===l&&" (correta)"}</p>)}
          {!bloqueado&&<button onClick={()=>trocar(i.ordem)}>Trocar por outra da área</button>}
        </details>
      })}
    </section>
  </div>
}
