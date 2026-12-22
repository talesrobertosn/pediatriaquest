import {useEffect,useRef,useState} from "react"
import {gravar,ler} from "../historico"
import {Enunciado,Figura,FigurasDaQuestao,type Grifo} from "../sessao/Leitura"
import type {Questao} from "../tipos"
import {chamar,type InicioSN,type LetraSN,type RespostasSN} from "./api"
import {relogio,resumoEntrega,segundosRestantes} from "./regras"

export function Texto({q}:{q:Questao}){
  const [grifos,salvar]=useState<Grifo[]>([])
  return <div className="ped-sessao">
    <Enunciado texto={q.enunciado??""} grifos={grifos} salvar={salvar}/>
    {q.imagem&&<Figura tamanho={q.tamanhoImagem} url={import.meta.env.BASE_URL+"provas/"+q.imagem} indice={q.numero}/>}
    <FigurasDaQuestao q={q}/>
  </div>
}

type Lote={respostas:RespostasSN;revisar?:string[]}
type Props={inicio:InicioSN;agora:number;mapa:Map<string,Questao>;sair:()=>void;dono:string|null}
export function Prova({inicio,agora,mapa,sair,dono}:Props){
  const {edicao,itens,prazo_em}=inicio
  const chave="ped:sn:"+dono+":"+edicao+":"+inicio.iniciado_em
  const [local]=useState(()=>{
    const lote=ler<Lote|null>(chave,null)
    if(!lote||typeof lote.respostas!=="object"||lote.revisar&&!Array.isArray(lote.revisar))return null
    return lote
  })
  const pendente=useRef<Lote|null>(local)
  const [respostas,marcar]=useState({...inicio.respostas,...local?.respostas})
  const [revisar,rever]=useState(local?.revisar??inicio.revisar)
  const [pos,ir]=useState(()=>Math.max(0,itens.findIndex(i=>!respostas[i.id_questao])))
  const [riscadas,riscar]=useState<Record<string,boolean>>({})
  const [status,avisar]=useState(local?"Envio pendente":"Em dia")
  const [entregando,bloquear]=useState(false)
  const [falha,erro]=useState(false)
  const enviando=useRef(false),finalizando=useRef(false)
  const segundos=segundosRestantes(prazo_em,agora)
  const fim=segundos===0
  const ids=itens.map(i=>i.id_questao)
  const {brancas,rever:duvidas}=resumoEntrega(ids,respostas,revisar)
  const {id_questao:id,permutacao}=itens[pos]
  const q=mapa.get(id)
  const [desvio]=useState(()=>Date.parse(inicio.agora)-Date.now())
  const expirou=()=>Date.now()+desvio>=Date.parse(prazo_em)
  function mudar(letra?:LetraSN){
    if(finalizando.current||expirou())return
    const lote={...pendente.current,respostas:{...pendente.current?.respostas}}
    if(letra){
      const valor=letra===respostas[id]?null:letra
      marcar({...respostas,[id]:valor})
      lote.respostas[id]=valor
    }else{
      lote.revisar=revisar.includes(id)?revisar.filter(x=>x!==id):[...revisar,id]
      rever(lote.revisar)
    }
    pendente.current=lote
    avisar(gravar(chave,lote)?"Envio pendente":"Sem espaço local. Mantenha a aba aberta.")
    void salvar()
  }
  // Só retira um lote confirmado. Se mudou durante a chamada, envia o estado mais recente em seguida.
  async function salvar(){
    const lote=pendente.current
    if(!lote||enviando.current||finalizando.current)return
    enviando.current=true
    try{
      await chamar("salvar",{p_edicao:edicao,p_respostas:lote.respostas,p_revisar:lote.revisar??null},dono)
      if(lote===pendente.current){
        pendente.current=null
        gravar(chave,null)
        avisar("Salvo na conta")
      }
    }catch(e){
      if(e instanceof Error&&e.message==="ja_entregue")sair()
      else avisar("Envio pendente. Vamos tentar novamente.")
    }finally{
      enviando.current=false
      if(pendente.current!==lote)void salvar()
    }
  }
  async function entregar(automatica=false){
    if(finalizando.current)return
    if(!automatica&&!confirm("Entregar a prova? Em branco: "+brancas+". Para rever: "+duvidas+". Depois da entrega, suas respostas ficam definitivas."))return
    finalizando.current=true;bloquear(true);erro(false)
    try{
      await chamar("entregar",{p_edicao:edicao,p_respostas:pendente.current?.respostas??{}},dono)
      gravar(chave,null)
      sair()
    }catch{
      erro(true);bloquear(false);finalizando.current=false
    }
  }
  useEffect(()=>{
    const tentar=()=>{if(fim)void entregar(true);else void salvar()}
    tentar()
    const timer=setInterval(tentar,10000)
    window.addEventListener("online",tentar)
    window.addEventListener("pagehide",salvar)
    document.addEventListener("visibilitychange",salvar)
    return ()=>{
      clearInterval(timer)
      window.removeEventListener("online",tentar)
      window.removeEventListener("pagehide",salvar)
      document.removeEventListener("visibilitychange",salvar)
    }
  },[fim])
  function navegar(i:number){ir(i);window.scrollTo(0,0)}
  return <div className="sn">
    <section className="sn-tempo"><b>Questão {pos+1} de {ids.length}</b><strong role="timer">{relogio(segundos)}</strong>
      <small role="status">{status}</small></section>
    {segundos<=900&&<b role="alert">{fim?"Tempo esgotado.":segundos<=300?"Últimos 5 minutos.":"Últimos 15 minutos."}</b>}
    {falha&&<p role="alert">Ainda não confirmamos a entrega. Confira sua conexão e tente de novo.</p>}
    {fim||entregando?<section><h2>{entregando?"Enviando suas respostas…":"Entrega pendente"}</h2>
      <button disabled={entregando} onClick={()=>entregar(true)}>Tentar de novo</button></section>:
    <div className="sn-colunas"><section>
      {q?.alternativas?.length===permutacao.length?<><Texto key={id} q={q}/>
        {[...permutacao].map((original,i)=>{
          const letra="ABCDE"[i] as LetraSN
          const chaveLetra=id+letra
          return <div className="sn-opcao" key={letra}>
          <button className="sn-alternativa" data-riscada={riscadas[chaveLetra]} aria-pressed={respostas[id]===letra} onClick={()=>{riscar({...riscadas,[chaveLetra]:false});mudar(letra)}}>
            <b>{letra}</b>{q.alternativas!["ABCDE".indexOf(original)]}</button>
          <button disabled={respostas[id]===letra} aria-label={(riscadas[chaveLetra]?"Restaurar ":"Riscar ")+letra}
            onClick={()=>riscar({...riscadas,[chaveLetra]:!riscadas[chaveLetra]})}>{riscadas[chaveLetra]?"Voltar":"Riscar"}</button>
          </div>
        })}
        <small>Toque de novo na alternativa para apagar a resposta.</small>
      </>:<p role="alert">A questão não carregou. Volte à agenda e tente continuar a prova.</p>}
      <div className="sn-acoes">
        <button disabled={!pos} onClick={()=>navegar(pos-1)}>Anterior</button>
        <button aria-pressed={revisar.includes(id)} onClick={()=>mudar()}>{revisar.includes(id)?"Desmarcar revisão":"Marcar para rever"}</button>
        {pos+1<ids.length&&<button className="sn-principal" onClick={()=>navegar(pos+1)}>Próxima</button>}
      </div>
    </section>
    <section><h2>Cartão de respostas</h2><p>{ids.length-brancas} respondidas · {brancas} em branco · {duvidas} para rever</p>
      <div className="sn-mapa">{ids.map((x,i)=><button key={x} aria-current={i===pos?"step":undefined}
        aria-label={"Questão "+(i+1)+", "+(respostas[x]??"em branco")+(revisar.includes(x)?", para rever":"")}
        data-feita={!!respostas[x]} onClick={()=>navegar(i)}>{i+1}{respostas[x]&&<small> {respostas[x]}</small>}{revisar.includes(x)?"*":""}</button>)}</div>
      <small>Cor indica resposta marcada. O asterisco indica revisão.</small>
      <div className="sn-acoes"><button className="sn-principal" onClick={()=>entregar()}>Entregar prova</button>
      <button onClick={()=>{if(confirm("Voltar à agenda? O relógio continua correndo.")){void salvar();sair()}}}>Voltar à agenda</button></div>
    </section></div>}
  </div>
}
