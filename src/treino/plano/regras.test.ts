import {test,expect} from "vitest";
import {normalizar} from "../ritmo";
import {DIA_MINIMO,faseDoDia,filaPorTema,roteiro,saldoDeCredito,type Ajustes} from "./roteiro";
import type {Dados,Questao,Tentativa} from "../tipos";

// Segunda, 21/12/2026, 9h em São Paulo.
const hoje=Date.parse("2026-12-21T12:00:00Z"),DIA=86400000;
const prova=(id:string,ano:number,tipo:"objetiva"|"discursiva"="objetiva")=>({id,ano,nome:id,tipo,total:100,corrigidas:100,fonte:""});
const q:Questao[]=Array.from({length:200},(_,i)=>({id:"q"+i,numero:i+1,area:"",tema:["A","B","C","D"][i%4],subtema:i%8<4?"Comum":"Raro"+(i%16),gabarito:"A",prova:prova("tep-2019",2019)}));
const fora:Questao[]=[{id:"x1",numero:1,area:"",tema:"A",subtema:"Comum",gabarito:"A",prova:prova("tep-2023",2023)},
  {id:"x2",numero:2,area:"",tema:"A",subtema:"Comum",gabarito:"A",prova:prova("outra-2018",2018)},
  {id:"x3",numero:3,area:"",tema:"A",subtema:"Comum",gabarito:null,prova:prova("tep-2018",2018)}];
const t=(id:string,certa:boolean,quando:number,modo:"treino"|"simulado"="treino"):Tentativa=>({id,resposta:certa?"A":"B",certa,data:quando,modo,segundos:40});
const com=(h:Tentativa[]):Dados=>({historico:[...h].sort((a,b)=>a.data-b.data),favoritas:[],notas:{}});
const vazio=com([]);
// 60 min por dia, 10 novas por dia, sem data: cada dia de estudo tem 10 novas.
const base=normalizar({minutos:60,novas:10});
const dia=(n:number)=>new Date(hoje+n*DIA).toISOString().slice(0,10);

test("reserva: três de dez questões de sexta feitas na quarta ficam com a sexta e não mexem na meta de quarta",()=>{
  const antes=roteiro(q,vazio,base,hoje);
  const sexta=antes.dias[4],idsSexta=[...sexta.novas];
  expect(idsSexta).toHaveLength(10);
  const reservas={[sexta.data]:{em:hoje+2*DIA,ids:idsSexta}};
  const quarta=hoje+2*DIA+3600000;
  // Segunda e terça feitas; na quarta, três da sexta e nenhuma do dia.
  const feitoAntes=[...antes.dias[0].novas,...antes.dias[1].novas].map((id,i)=>t(id,true,hoje+(i<10?0:DIA)+i*1000));
  const d=com([...feitoAntes,...idsSexta.slice(0,3).map((id,i)=>t(id,true,quarta+i*1000))]);
  const p=roteiro(q,d,base,quarta+60000,{reservas});
  expect(p.dias[0].data).toBe(dia(2));
  expect(p.novasHoje).toBe(0);
  expect(p.usadas).toBe(0);
  expect(p.dias[0].novas).toHaveLength(10);
  expect(p.dias[2].data).toBe(sexta.data);
  expect(p.dias[2].novas).toEqual(idsSexta.slice(3));
  expect(p.dias[2].credito).toBe(3);
  // Nenhum outro dia repete uma questão reservada.
  const outras=p.dias.filter(x=>x.data!==sexta.data).flatMap(x=>x.novas);
  expect(outras.filter(id=>idsSexta.includes(id))).toEqual([]);
  expect(new Set(p.dias.flatMap(x=>x.novas)).size).toBe(p.dias.flatMap(x=>x.novas).length);
  // Na sexta, as três já contam como feitas e faltam sete.
  const naSexta=roteiro(q,d,base,hoje+4*DIA,{reservas});
  expect(naSexta.feitasHoje).toBe(3);
  expect(naSexta.dias[0].novas).toEqual(idsSexta.slice(3));
  expect(naSexta.metaHoje.total).toBe(10);
});

test("crédito: pediu dez extras, concluiu quatro, e só quatro saem do próximo dia de estudo",()=>{
  const p0=roteiro(q,vazio,base,hoje);
  const meta=p0.metaHoje;
  expect(meta).toEqual({total:10,novas:10,desconto:0});
  const doDia=p0.dias[0].novas,extras=p0.dias[1].novas.slice(0,4);
  const d=com([...doDia,...extras].map((id,i)=>t(id,true,hoje+i*1000)));
  // Ainda hoje: o excedente já aparece e o dia seguinte fica com seis.
  const noDia=roteiro(q,d,base,hoje+3600000,{marcas:{[dia(0)]:{meta,extra:10}}});
  expect(noDia.excedenteHoje).toBe(4);
  expect(noDia.dias[0].novas).toHaveLength(0);
  expect(noDia.dias[1].novas).toHaveLength(6);
  expect(noDia.dias[2].novas).toHaveLength(10);
  // No dia seguinte, sem ter reaberto o painel: a meta registrada e o histórico dão o mesmo crédito.
  const amanha=roteiro(q,d,base,hoje+DIA,{marcas:{[dia(0)]:{meta,extra:10}}});
  expect(amanha.saldo).toBe(4);
  expect(amanha.metaHoje).toEqual({total:6,novas:6,desconto:4});
  expect(amanha.dias[1].novas).toHaveLength(10);
  // Depois de consumido, o crédito não volta.
  const marcas={[dia(0)]:{meta},[dia(1)]:{meta:amanha.metaHoje}};
  const d2=com([...d.historico,...amanha.dias[0].novas.map((id,i)=>t(id,true,hoje+DIA+i*1000))]);
  expect(roteiro(q,d2,base,hoje+2*DIA,{marcas}).saldo).toBe(0);
});

test("crédito e reserva juntos não descontam duas vezes",()=>{
  const p0=roteiro(q,vazio,base,hoje);
  const meta=p0.metaHoje,quarta=p0.dias[2];
  const reservas={[quarta.data]:{em:hoje,ids:[...quarta.novas]}};
  // Hoje: a meta inteira e mais três questões reservadas da quarta.
  const d=com([...p0.dias[0].novas,...quarta.novas.slice(0,3)].map((id,i)=>t(id,true,hoje+i*1000)));
  const amanha=roteiro(q,d,base,hoje+DIA,{reservas,marcas:{[dia(0)]:{meta}}});
  expect(amanha.saldo).toBe(0);
  expect(amanha.dias[0].novas).toHaveLength(10);
  expect(amanha.dias[1].novas).toHaveLength(7);
});
test("saldo de crédito soma o excedente e abate o desconto, dia a dia",()=>{
  const marcas={"2026-12-18":{meta:{total:10,novas:10,desconto:0}},"2026-12-19":{meta:{total:8,novas:8,desconto:2}},"2026-12-20":{leitura:true}};
  expect(saldoDeCredito(marcas,new Map([["2026-12-18",15],["2026-12-19",8],["2026-12-20",9]]),"2026-12-21")).toBe(3);
  expect(saldoDeCredito(marcas,new Map([["2026-12-18",4]]),"2026-12-21")).toBe(0);
});

test("recorte: novas, revisões e contagens só usam objetivas do TEP até 2019 com gabarito",()=>{
  const todas=[...q,...fora];
  const d=com([t("x1",false,hoje-DIA),t("x2",false,hoje-DIA+1),t("q0",false,hoje-DIA+2),t("x1",true,hoje+1000)]);
  const p=roteiro(todas,d,base,hoje+2000);
  expect(p.total).toBe(200);
  const usados=p.dias.flatMap(x=>[...x.novas,...x.revisar]);
  expect(usados.filter(id=>id.startsWith("x"))).toEqual([]);
  expect(p.dias[0].revisar).toEqual(["q0"]);
  expect(p.usadas).toBe(0);
});

test("dia leve tem a quantidade própria e a folga prevalece quando os dois coincidem",()=>{
  const plano=normalizar({minutos:60,novas:30,folgas:[3]});
  const p=roteiro(q,vazio,plano,hoje,{opcoes:{diasLeves:[2,3],qtdLeve:5}});
  expect(p.dias[0]).toMatchObject({tipo:"estudo"});
  expect(p.dias[0].novas).toHaveLength(30);
  expect(p.dias[1]).toMatchObject({tipo:"leve"});
  expect(p.dias[1].novas).toHaveLength(5);
  expect(p.dias[2]).toMatchObject({tipo:"folga",folga:true});
  expect(p.dias[2].novas).toHaveLength(0);
});

test("semana difícil reduz só a semana marcada e o ritmo normal volta na seguinte",()=>{
  const plano=normalizar({minutos:60,novas:30});
  const p=roteiro(q,vazio,plano,hoje,{opcoes:{semanasDificeis:["2026-12-21"]}});
  expect(p.dias.slice(0,7).every(x=>x.tipo==="dificil" && x.novas.length===DIA_MINIMO)).toBe(true);
  expect(p.dias[7]).toMatchObject({tipo:"estudo"});
  expect(p.dias[7].novas).toHaveLength(30);
  // Desmarcar devolve o plano de antes.
  expect(roteiro(q,vazio,plano,hoje,{opcoes:{semanasDificeis:[]}}).dias[0].novas).toHaveLength(30);
});

test("dia do mini-simulado: o mini ocupa o lugar de 30 questões, dentro do tempo escolhido",()=>{
  const plano=normalizar({minutos:60,novas:40});
  const aj:Ajustes={inicio:dia(-14)};
  const p=roteiro(q,vazio,plano,hoje,aj);
  expect(p.capacidade).toBe(40);
  expect(p.dias[0].mini).toBe(true);
  expect(p.dias[0].novas).toHaveLength(10);
  expect(p.dias[1].novas).toHaveLength(40);
  // Mini entregue: as 30 respostas já gastaram o tempo, e o dia não desconta de novo.
  const feito=com(q.slice(0,30).map((x,i)=>t(x.id,true,hoje+i*1000,"simulado")));
  expect(roteiro(q,feito,plano,hoje+60000,{...aj,miniFeitoHoje:true}).dias[0].novas).toHaveLength(10);
  // Com 30 min por dia o mini não cabe: o dia segue normal e o mini fica opcional.
  const curto=roteiro(q,vazio,normalizar({minutos:30,novas:40}),hoje,aj);
  expect(curto.dias[0].mini).toBe(false);
  expect(curto.dias[0].novas).toHaveLength(20);
});

test("teto de recuperação: depois de um atraso a meta sobe no máximo 25% sobre a planejada",()=>{
  // 200 questões em 10 dias pedem 20 por dia; a meta planejada era 12.
  const plano=normalizar({minutos:120,novas:50,dataProva:dia(10)});
  const livre=roteiro(q,vazio,plano,hoje);
  expect(livre.cota).toBe(20);
  expect(livre.tetoAtivo).toBe(false);
  const p=roteiro(q,vazio,plano,hoje,{planejada:12});
  expect(p.cota).toBe(15);
  expect(p.tetoAtivo).toBe(true);
  expect(p.fora).toBe(50);
  expect(roteiro(q,vazio,plano,hoje,{planejada:30}).tetoAtivo).toBe(false);
});

test("tempo real do aluno muda quantas questões cabem no dia",()=>{
  expect(roteiro(q,vazio,normalizar({minutos:60,novas:50}),hoje,{minutosQuestao:3}).capacidade).toBe(20);
  expect(roteiro(q,vazio,normalizar({minutos:60,novas:50}),hoje).capacidade).toBe(40);
});

test("passadas: os assuntos que mais caem de todos os temas vêm antes de qualquer tema se aprofundar",()=>{
  const {fila,passadaDe}=filaPorTema(q,{});
  const porId=new Map(q.map(x=>[x.id,x]));
  const primeira=fila.filter(id=>passadaDe.get(id)===1);
  expect(fila.slice(0,primeira.length)).toEqual(primeira);
  expect(new Set(primeira.slice(0,8).map(id=>porId.get(id)!.tema)).size).toBe(4);
  expect(primeira.every(id=>porId.get(id)!.subtema==="Comum")).toBe(true);
  // Plano curto: 8 questões no total já passam pelos quatro temas.
  const curto=roteiro(q,vazio,normalizar({minutos:15,novas:5,dataProva:dia(2)}),hoje);
  expect(new Set(curto.dias.flatMap(x=>x.novas).map(id=>porId.get(id)!.tema)).size).toBe(4);
});
test("começar por um tema abre a fila por ele; tema dominado mantém o essencial e o resto vai para o fim",()=>{
  const porId=new Map(q.map(x=>[x.id,x]));
  const {fila,passadaDe}=filaPorTema(q,{},{comecarPor:"C",dominadas:["A"]});
  const blocoC=q.filter(x=>x.tema==="C" && passadaDe.get(x.id)===1).length;
  expect(fila.slice(0,blocoC).every(id=>porId.get(id)!.tema==="C")).toBe(true);
  const deA=fila.filter(id=>porId.get(id)!.tema==="A");
  expect(deA).toHaveLength(50);
  const essenciais=deA.filter(id=>passadaDe.get(id)===1);
  expect(essenciais.length).toBe(17);
  expect(fila.indexOf(essenciais[essenciais.length-1])).toBeLessThan(fila.filter(id=>passadaDe.get(id)===1).length);
  expect(fila.slice(-33).every(id=>porId.get(id)!.tema==="A")).toBe(true);
});
test("erros e dúvidas continuam pesando entre os temas",()=>{
  const r=Object.fromEntries(q.filter(x=>x.tema==="B").slice(0,6).map(x=>[x.id,{c:false,q:hoje,confianca:undefined}])) as never;
  const {fila}=filaPorTema(q,r);
  const porId=new Map(q.map(x=>[x.id,x]));
  const conta=(tema:string)=>fila.slice(0,24).filter(id=>porId.get(id)!.tema===tema).length;
  expect(conta("B")).toBeGreaterThan(conta("A"));
});

test("reta final por fases, inclusive quando resta um dia",()=>{
  expect([20,14,8,7,2,1].map(n=>faseDoDia(n,14))).toEqual(["novas","revisao","revisao","prova","prova","vespera"]);
  expect([4,3,2,1].map(n=>faseDoDia(n,3))).toEqual(["novas","prova","prova","vespera"]);
  expect(faseDoDia(1,0)).toBe("novas");
  const d=com([t("q0",false,hoje-DIA)]);
  const p=roteiro(q,d,normalizar({minutos:60,dataProva:dia(1),retaFinal:3}),hoje);
  expect(p.dias).toHaveLength(1);
  expect(p.dias[0]).toMatchObject({fase:"vespera",final:true,novas:[],revisar:[]});
  const semana=roteiro(q,d,normalizar({minutos:60,dataProva:dia(3),retaFinal:3}),hoje);
  expect(semana.dias.map(x=>x.fase)).toEqual(["prova","prova","vespera"]);
  expect(semana.dias[0].revisar).toEqual(["q0"]);
});

test("dia dos erros: o dia abre pelos erros anteriores, sem mudar o total do dia",()=>{
  const erros=q.slice(0,12).map((x,i)=>t(x.id,false,hoje-DIA+i*1000));
  const plano=normalizar({minutos:30,novas:20,teto:5});
  const normal=roteiro(q,com(erros),plano,hoje);
  expect(normal.dias[0].revisar).toHaveLength(5);
  const p=roteiro(q,com(erros),plano,hoje,{opcoes:{diaErros:1}});
  expect(p.dias[0].revisar).toHaveLength(12);
  expect(p.dias[0].revisar.length+p.dias[0].novas.length).toBe(normal.dias[0].revisar.length+normal.dias[0].novas.length);
  expect(roteiro(q,com(erros),plano,hoje,{opcoes:{diaErros:null}}).dias[0].revisar).toHaveLength(5);
});
