import {Esqueleto} from "../../componentes/EsperaTurma";
import {useEffect,useState} from "react"
import {usarSituacao} from "../situacaoConta"
import {chamar,link,type DestaqueInicioSN} from "./api"
export function Chamada(){
  const conta=usarSituacao()
  const [d,mostrar]=useState<DestaqueInicioSN|null>(null)
  useEffect(()=>{
    let ativa=true
    mostrar(null)
    if(conta!=="conferindo")chamar<DestaqueInicioSN|null>("destaque_inicio").then(r=>{if(ativa)mostrar(r)}).catch(()=>{})
    return ()=>{ativa=false}
  },[conta])
  if(!d)return null
  const dias=Math.ceil((Date.parse(d.abre_em)-Date.now())/86400000)
  return <a className="botao" href={link(d.edicao)}>Simulado Nacional · {d.titulo} · {d.minha_situacao==="entregue"?"Ver resultado":d.minha_situacao?"Continuar":dias>0?(d.inscrito?"Inscrição confirmada · ":"")+"Abre em "+dias+(dias===1?" dia":" dias"):"Começar a prova"}</a>
}

/** O link de uma questão não deve antecipar a correção durante a prova. */
export function ConferirAvulsa({id,children}:{id:string;children:React.ReactNode}){
  const conta=usarSituacao()
  const [edicao,definir]=useState<string|null>()
  useEffect(()=>{
    let ativa=true
    if(conta!=="ativa"){definir(null);return}
    const timer=setTimeout(()=>{if(ativa){definir(null);ativa=false}},5000)
    chamar<string|null>("questao_em_prova",{p_id:id}).then(r=>{if(ativa)definir(r)}).catch(()=>{if(ativa)definir(null)}).finally(()=>clearTimeout(timer))
    return ()=>{ativa=false;clearTimeout(timer)}
  },[id,conta])
  if(edicao===undefined)return <Esqueleto pagina forma="sessao">Conferindo a questão…</Esqueleto>
  return edicao?<section><h1>Esta questão está em uma prova em andamento.</h1><p>A correção fica disponível depois da entrega.</p><a className="botao" href={link(edicao)}>Voltar ao Simulado Nacional</a></section>:children
}
