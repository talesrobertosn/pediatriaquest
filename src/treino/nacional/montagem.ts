import {estimada} from "../chaves"
import type {Questao} from "../tipos"
import {edicoesTep} from "../desempenho/frequencia"
import {montarRanking} from "../temas/ranking"
import {ordemParaRevisao} from "../sessao/ordemAlternativas"
import type {CandidataNacional,ItemSorteado} from "./regras"
import type {ItemAdminSN,LetraSN} from "./api"

export function candidatas(banco:Questao[],provas:string[]):CandidataNacional[]{
  const edicoes=edicoesTep(banco.map(q=>({q,dominada:false,devida:false,erros:0})))
  const niveis=new Map(montarRanking(edicoes).assuntos.map(a=>[a.area+"/"+a.nome,a.nivel]))
  const vistas=new Set<string>()
  return banco.flatMap(q=>{
    const prova=q.prova.tipo==="simulado"?"Ped Simulados":q.prova.tipo==="objetiva"&&q.prova.id.startsWith("tep-")?"TEP":""
    const texto=q.enunciado?.trim().replace(/\s+/g," ").toLowerCase()
    const n=q.alternativas?.length??0
    const letras="ABCDE".slice(0,n)
    if(estimada(q)||!provas.includes(prova)||!texto||vistas.has(texto)||n<2||n>5||q.alternativas?.some(a=>!a.trim())||
      (q.letras??letras)!==letras||!q.gabarito||q.gabarito.length!==1||!letras.includes(q.gabarito))return []
    vistas.add(texto)
    return [{id:q.id,area:q.tema,areaSlug:q.tema,foco:q.subtema,nivel:niveis.get(q.tema+"/"+q.subtema)??0,
      prova,ano:q.prova.ano||null,gabarito:q.gabarito as LetraSN,nAlternativas:n}]
  })
}

// Protege figuras, referências a letras e séries numéricas pelas mesmas regras da Revisão.
export function item(i:ItemSorteado,q:Questao):ItemAdminSN{
  const permutacao=ordemParaRevisao({...q,prova:{...q.prova,tipo:"objetiva"}},i.permutacao)??"ABCDE".slice(0,i.nAlternativas)
  return {ordem:i.ordem,id_questao:i.id,area:i.area,foco:i.foco,gabarito_original:i.gabarito,permutacao}
}
