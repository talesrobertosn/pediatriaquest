import {describe,expect,it} from "vitest"
import {createElement} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {Prova} from "./Prova"
import {candidatas,item} from "./montagem"
import {agendaPadrao,proximoMes,situacao,segundosRestantes,relogio,resumoEntrega,resumirCorrecao,letraOriginal,letraNova,sortearEdicao,prontidaoDoTema,evolucaoHistorico,icsDaEdicao,edicaoDoMes} from "./regras"
import type {Questao} from "../tipos"

const abre_em="2027-11-13T08:00:00-03:00",fecha_em="2027-11-19T23:59:00-03:00"
const prova={edicao:"2027-11-vespera-tep",titulo:"Véspera do TEP",abre_em,fecha_em,duracao_min:120}
const inicio=Date.parse(fecha_em)
const prazo_em=new Date(inicio+7200000).toISOString()
const minha={prazo_em,entregue_em:null}

describe("Agenda do Simulado Nacional",()=>{
  it("sugere o mês livre e a semana anterior ao TEP",()=>{
    expect(proximoMes(["2026-12"],new Date("2026-12-23T12:00Z"))).toBe("2027-01")
    expect(agendaPadrao("2028-02").fecha).toBe("2028-02-29T23:59")
    expect(agendaPadrao("2027-11","2027-11-20")).toEqual({abre:"2027-11-13T00:00",fecha:"2027-11-19T23:59"})
  })
  it("usa Brasília no mês e no calendário",()=>{
    expect(edicaoDoMes(new Date("2027-12-01T02:59:59Z"))).toBe("2027-11")
    const ics=icsDaEdicao(prova,"https://pedquestoes.com.br/",inicio)
    expect(ics).toContain("DTSTART:20271113T110000Z")
    expect(ics).toContain("DTEND:20271113T130000Z")
    expect(ics).toContain("TRIGGER:-PT30M")
  })
  it("inclui os dois limites para começar e mantém a duração integral",()=>{
    const ed={...prova,minha:null}
    expect(situacao(ed,Date.parse(abre_em)-1)).toBe("em-breve")
    expect(situacao(ed,Date.parse(abre_em))).toBe("aberta")
    expect(situacao(ed,inicio)).toBe("aberta")
    expect(situacao(ed,inicio+1)).toBe("encerrada")
    expect(situacao({...ed,minha},inicio+1)).toBe("andamento")
    expect(relogio(segundosRestantes(prazo_em,inicio))).toBe("02:00:00")
  })
  it("trava ao zerar e prioriza uma entrega já registrada",()=>{
    const fim=Date.parse(prazo_em)
    expect(segundosRestantes(prazo_em,fim-1)).toBe(1)
    expect(segundosRestantes(prazo_em,fim+1)).toBe(0)
    expect(situacao({...prova,minha},fim)).toBe("tempo-esgotado")
    expect(situacao({...prova,minha:{...minha,entregue_em:prazo_em}},fim)).toBe("entregue")
  })
})

function exemplo(i:number):Questao{
  const sim=i%2===0,id=sim?"ped-simulado-teste":"tep-2025"
  return {id:id+":"+i,numero:i,enunciado:"Exemplo "+i,alternativas:["Azul","Verde","Cinza","Amarelo"],gabarito:"C",
    area:"Pediatria",tema:sim?"Tema 1":"Tema 2",subtema:"Exemplo",
    prova:{id,nome:"Teste",ano:2025,tipo:sim?"simulado":"objetiva",total:20,corrigidas:20,fonte:""}}
}
describe("Prova e entrega",()=>{
  it("sorteia as duas origens, sem anuladas ou enunciados repetidos, com as cotas pedidas",()=>{
    const banco=Array.from({length:40},(_,i)=>exemplo(i+1))
    const pool=candidatas([...banco,{...exemplo(45),prova:{...exemplo(45).prova,ano:2021,id:"tep-2021"}},{...exemplo(47),gabarito:null,provavel:"A"},{...exemplo(42),gabarito:null},{...exemplo(43),enunciado:"Exemplo 1"}],["TEP","Ped Simulados"])
    expect(pool).toHaveLength(40)
    const opcoes={total:10,cotas:{"Tema 1":6,"Tema 2":4}}
    const lista=sortearEdicao(pool,prova.edicao,opcoes)
    expect(lista).toEqual(sortearEdicao(pool,prova.edicao,opcoes))
    expect(lista.filter(i=>i.prova==="TEP")).toHaveLength(4)
    expect(new Set(lista.map(i=>i.id)).size).toBe(10)
    for(const i of lista){
      const g=item(i,banco.find(q=>q.id===i.id)!)
      expect(letraOriginal(g.permutacao,letraNova(g.permutacao,g.gabarito_original))).toBe("C")
    }
  })
  it("conta em branco, revisão e nota sem confundir letras do acervo",()=>{
    expect(resumoEntrega(["1","2","3"],{"1":"A","2":null},["1","3"])).toEqual({brancas:2,rever:2})
    const chave=letraNova("CADB","C")
    const lista=["A","B",null].map((marcada,i)=>({id_questao:String(i+1),marcada,gabarito:chave}))
    expect(resumirCorrecao(lista,()=>"Teste")).toMatchObject({certas:1,erradas:1,brancas:1,paraRever:["2","3"]})
    expect(prontidaoDoTema(8,10,75)).toBe("pronto")
    expect(evolucaoHistorico([{edicao:"2027-11",acertos:1,total:3,noTempo:true},{edicao:"2027-10",acertos:2,total:4,noTempo:true}])[0]).toMatchObject({nota:33,variacao:-17})
  })
  it("mostra a ordem da edição e esconde a correção até a entrega",()=>{
    const q=exemplo(1)
    const props={agora:inicio,dono:null,sair:()=>{},mapa:new Map([[q.id,q]]),inicio:{...prova,agora:fecha_em,iniciado_em:fecha_em,prazo_em,
      itens:[{ordem:1,id_questao:q.id,permutacao:"CADB"}],revisar:[q.id],respostas:{}}}
    const html=renderToStaticMarkup(createElement(Prova,props))
    expect(html.indexOf("Cinza")).toBeLessThan(html.indexOf("Azul"))
    expect(html).toContain("Entregar prova")
    expect(html).not.toContain("Gabarito")
    expect(renderToStaticMarkup(createElement(Prova,{...props,agora:Date.parse(prazo_em)}))).not.toContain("Cinza")
  })
})

it("abre a página sem a configuração do banco, com aviso e acesso a Treinar",async()=>{
  const {default:Nacional}=await import("./Nacional")
  const html=renderToStaticMarkup(createElement(Nacional,{edicao:null}))
  expect(html).toContain("A agenda ainda não está disponível")
  expect(html).toContain("20/11/2027")
  expect(html).toContain("#/treinar")
})

it("diferencia agenda não exposta de falha transitória sem mascarar operações de prova",async()=>{
  const {erroDaChamada,AgendaIndisponivel}=await import("./api")
  for(const nome of ["obter","destaque_inicio"]){
    for(const code of ["PGRST202","42883"]){
      const erro=erroDaChamada(nome,{code,message:"detalhe interno"})
      expect(erro).toBeInstanceOf(AgendaIndisponivel)
      expect(erro.message).not.toContain("detalhe interno")
    }
    expect(erroDaChamada(nome,{code:"500",message:"rede"})).not.toBeInstanceOf(AgendaIndisponivel)
  }
  expect(erroDaChamada("entregar",{code:"PGRST202",message:"ja_entregue"}).message).toBe("ja_entregue")
})
