import {EsperaTurma,Esqueleto} from "../../componentes/EsperaTurma";
import {Barras,Comparacao,ResumoReal,usarProvaReal} from "../Percentuais"
import {useEffect,useState} from "react"
import {comTexto} from "../acervo"
import {abrirRodada,acrescentar,chaveDados,gravar,lerDados,vigiarConta} from "../historico"
import {usarComentario} from "../comentarios"
import {Comentario} from "../sessao/Comentario"
import type {Questao,Tentativa} from "../tipos"
import {chamar,type ResultadoSN,type RankingSN,type ItemGabaritoSN} from "./api"
import {letraOriginal,prontidaoPorArea,relogio,resumirCorrecao} from "./regras"
import {Texto} from "./Prova"

function Correcao({q,g}:{q:Questao;g:ItemGabaritoSN}){
  const comentario=usarComentario(q,true)
  const real=usarProvaReal(q,q.gabarito===letraOriginal(g.permutacao,g.gabarito),g.marcada??undefined)
  return <><Texto q={q}/>
    {real&&<ResumoReal real={real} ano={q.prova.ano} ordem={g.permutacao}/>}
    {[...g.permutacao].map((original,i)=><div key={original}><p><b>{"ABCDE"[i]} (original {original})</b> {q.alternativas?.["ABCDE".indexOf(original)]}</p>
      {real&&<Barras real={real} letra={original} certa={original===q.gabarito}/>}</div>)}
    {q.gabarito===letraOriginal(g.permutacao,g.gabarito)?
      <div className="ped-sessao"><Comentario q={q} {...comentario} alternativas={q.alternativas??[]} originais={q.letras??"ABCDE".slice(0,q.alternativas?.length)} ordem={g.permutacao}
        escolhida={g.marcada?letraOriginal(g.permutacao,g.marcada):undefined}/></div>:
      <p>O gabarito do acervo mudou. Sua nota segue a chave desta edição.</p>}
  </>
}

function registrar(r:ResultadoSN,lista:ItemGabaritoSN[]){
  const antes=lerDados(),data=Date.parse(r.entregue_em)
  const marcadas=lista.filter(g=>g.marcada)
  // A edição guarda o tempo da prova inteira. Rateamos os segundos só entre as respondidas.
  const novas:Tentativa[]=marcadas.map((g,i)=>({id:g.id_questao,resposta:letraOriginal(g.permutacao,g.marcada!),
    certa:g.marcada===g.gabarito,data,modo:"simulado",segundos:Math.floor(r.segundos/marcadas.length)+Number(i<r.segundos%marcadas.length)}))
  const dados=acrescentar(antes,novas)
  if(dados.historico.length!==antes.historico.length&&gravar(chaveDados,dados))
    window.dispatchEvent(new CustomEvent("ped:alteracao",{detail:{antes,dados}}))
}

export function Resultado({edicao}:{edicao:string}){
  const [res,definir]=useState<{r:ResultadoSN;lista:ItemGabaritoSN[]}>()
  const [mapa,listar]=useState<Map<string,Questao>>()
  const [falha,avisar]=useState(false)
  const [aberta,abrir]=useState(0)
  const [filtro,filtrar]=useState("Todas")
  useEffect(()=>{
    let ativo=true
    const vigente=vigiarConta()
    const p={p_edicao:edicao}
    Promise.all([chamar<ResultadoSN>("resultado",p),chamar<ItemGabaritoSN[]>("gabarito",p)]).then(([r,lista])=>{
      if(!ativo||!vigente())return
      definir({r,lista})
      registrar(r,lista)
      return comTexto(lista.map(g=>g.id_questao)).then(b=>{if(ativo)listar(new Map(b.map(q=>[q.id,q])))})
    }).catch(()=>{if(ativo)avisar(true)})
    return ()=>{ativo=false}
  },[edicao])
  const aviso= falha&&<p role="alert">Parte do resultado não carregou. <button onClick={()=>location.reload()}>Tentar de novo</button></p>
  if(!res)return aviso||<EsperaTurma frase="A correção abre questão por questão, com o comentário.">Conferindo a sua nota</EsperaTurma>
  const {r,lista}=res
  const resumo=resumirCorrecao(lista,id=>mapa?.get(id)?.tema)
  const areas=prontidaoPorArea(r.por_area)
  const treinar=(ids:string[])=>{if(!abrirRodada(ids,"treino","Revisão do Simulado Nacional"))avisar(true)}
  return <>
    <section><h2>Seu resultado · {Math.round(r.acertos*100/r.total)}%</h2>
      <p>{r.acertos} acertos em {r.total} questões · {resumo.erradas} erradas · {resumo.brancas} em branco</p>
      <Comparacao linhas={lista.map(g=>({q:{id:g.id_questao,gabarito:letraOriginal(g.permutacao,g.gabarito)},certa:g.marcada===g.gabarito}))}/>
      <p>Seu tempo foi {relogio(r.segundos)}. {r.media!==null&&<>A turma acertou {r.media}% em média{r.media_segundos!==null&&" e levou "+relogio(r.media_segundos)}.</>}</p>
      {r.no_tempo?<p>Sua posição {r.encerrada?"":"parcial "}é o {r.posicao}º lugar{r.colocados>=10&&" entre "+r.colocados+" participantes, no percentil "+r.percentil}.</p>:<p>A entrega chegou depois da tolerância. Sua nota fica no histórico, fora da classificação.</p>}
      <div className="sn-distribuicao">{areas.map(a=><div key={a.area}><b>{a.area}</b> · {a.certas}/{a.total}
        <progress value={a.pct} max={100}/><small>{a.estado==="pronto"?"Ponto forte":a.estado==="caminho"?"No caminho":"Vale revisar"} · {a.pct}%{a.media!==null&&" · Turma "+a.media+"%"}</small></div>)}</div>
    </section>
    <section><h2>Correção questão por questão</h2>{aviso}
      {!!resumo.paraRever.length&&mapa&&<div className="sn-acoes">
        <button className="sn-principal" onClick={()=>treinar(resumo.paraRever)}>Refazer erros e questões em branco</button>
        {resumo.porTema.slice(0,2).map(t=><button key={t.tema} onClick={()=>treinar(t.ids)}>Rever {t.tema}</button>)}</div>}
      <div className="sn-acoes">{["Todas","Erradas e em branco","Certas"].map(f=><button key={f} aria-pressed={filtro===f} onClick={()=>filtrar(f)}>{f}</button>)}</div>
      {lista.map(g=>{
        const q=mapa?.get(g.id_questao),certa=g.gabarito===g.marcada
        if(filtro!=="Todas"&&certa!==(filtro==="Certas"))return null
        return <div key={g.ordem}>
          <button className="sn-alternativa" aria-expanded={aberta===g.ordem} onClick={()=>abrir(aberta===g.ordem?0:g.ordem)}>
            <b>{g.ordem}</b> {q?.tema} · {certa?"Acertou "+g.marcada:(g.marcada?"Marcou "+g.marcada:"Em branco")+" · Certa "+g.gabarito}</button>
          {aberta===g.ordem&&(q?<Correcao q={q} g={g}/>:mapa?<p>Questão indisponível.</p>:<Esqueleto forma="sessao">Abrindo a questão…</Esqueleto>)}
        </div>
      })}
    </section>
  </>
}

export function Ranking({edicao,areas,final}:{edicao:string;areas:{area:string}[];final:boolean}){
  const [area,escolher]=useState("")
  const [r,definir]=useState<RankingSN|null>()
  const [vez,atualizar]=useState(0)
  useEffect(()=>{
    let ativo=true
    definir(undefined)
    chamar<RankingSN>("ranking",{p_edicao:edicao,p_area:area||null}).then(d=>{if(ativo)definir(d)}).catch(()=>{if(ativo)definir(null)})
    return ()=>{ativo=false}
  },[edicao,area,vez,final])
  return <section><h2>Classificação {final?"final":"parcial"}</h2>
    <div className="sn-acoes"><select aria-label="Área da classificação" value={area} onChange={e=>escolher(e.target.value)}><option value="">Geral</option>{areas.map(a=><option key={a.area}>{a.area}</option>)}</select>
      <button onClick={()=>atualizar(n=>n+1)}>Atualizar</button></div>
    {!r?<p>{r===null?"Não conseguimos consultar a classificação agora.":"Consultando…"}</p>:r.colocados<10?<p>A lista aparece a partir de dez entregas no prazo.</p>:<>
      {r.voce&&<p>Sua posição · {r.voce.posicao}º de {r.colocados}</p>}
      {r.top.map(l=><div className="sn-linha" key={l.posicao}><b>{l.posicao}º · {l.eh_voce?"Você":l.apelido}</b><span>{l.acertos}/{l.total} · {relogio(l.segundos)}</span></div>)}
      {!area&&<details><summary>Melhores por área</summary>{r.melhores_por_area.map(a=><p key={a.area}>{a.area} · {a.apelido} · {a.certas}/{a.total}</p>)}</details>}
    </>}
  </section>
}
