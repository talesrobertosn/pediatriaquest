import {IconeMenu} from "../../componentes/portal/IconeMenu"
import {ArrowRight} from "lucide-react"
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
  const aguardando=!d.minha_situacao&&dias>0
  const acao=d.minha_situacao==="entregue"?"Ver resultado":d.minha_situacao?"Continuar a prova":aguardando?"Ver simulado":"Começar a prova"
  const detalhes=[d.titulo,d.total>0?d.total+(d.total===1?" questão":" questões"):"",d.duracao_min>0?d.duracao_min+" min":"",
    aguardando&&d.inscrito?"Inscrição confirmada":"",aguardando?"Abre em "+dias+(dias===1?" dia":" dias"):""]
  return <a className="ini-simulado" href={link(d.edicao)}>
    <IconeMenu nome="menu-14"/>
    <span className="ini-planos__texto"><strong>Simulado Nacional</strong><span>{detalhes.filter(Boolean).join(" · ")}</span></span>
    <span className="botao principal">{acao}<ArrowRight size={18} aria-hidden="true"/></span>
  </a>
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
