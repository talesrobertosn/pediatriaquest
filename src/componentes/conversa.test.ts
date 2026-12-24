import {describe,expect,test} from "vitest";
import * as falas from "./falas";
import {JANELA,SONECA,criarConversa,embaralhar,horaDeBrasilia,tempoDeLeitura,type Contexto} from "./conversa";
import {posicionar} from "./posicaoBalao";

const DIA=Date.parse("2026-12-24T15:00:00-03:00");
const semente=(n=7)=>()=>(n=(n*16807)%2147483647)/2147483647;
const nova=(ditos=["hora-gigi","hora-pepe","hora-tata"])=>{
  const memoria={baralhos:{},ditos,total:0};
  return {memoria,conversar:criarConversa(falas,memoria)};
};
const contexto=(mais:Partial<Contexto>={}):Contexto=>({agora:DIA,ausencia:0,meta:()=>false,presente:()=>false,acaso:semente(),...mais});

describe("baralho",()=>{
  test("tem todas as cartas e não abre com a última que saiu",()=>{
    for(let n=1;n<60;n++){
      const cartas=embaralhar(9,semente(n),4);
      expect([...cartas].sort()).toEqual([0,1,2,3,4,5,6,7,8]);
      expect(cartas[8]).not.toBe(4);
    }
  });
  test.each(["gigi","pepe","tata"] as const)("%s só repete depois de dizer tudo",quem=>{
    const {conversar}=nova(),acaso=semente(3);
    const lista=quem==="gigi"?falas.dicas.map(d=>d.texto):[...falas.falasProprias[quem]];
    const ditas=lista.map((_,i)=>conversar(quem,contexto({agora:DIA+i*(JANELA+1),acaso})).texto);
    expect([...ditas].sort()).toEqual([...lista].sort());
    expect(conversar(quem,contexto({agora:DIA+lista.length*(JANELA+1),acaso})).texto).not.toBe(ditas.at(-1));
  });
  test("continua de onde parou ao recarregar e tolera memória de outra versão",()=>{
    const {memoria,conversar}=nova();
    conversar("pepe",contexto());
    const salva=JSON.parse(JSON.stringify(memoria));
    expect(salva.baralhos.pepe).toHaveLength(falas.falasProprias.pepe.length-1);
    salva.baralhos.pepe=[9999,-1,"x"];
    expect(falas.falasProprias.pepe).toContain(criarConversa(falas,salva)("pepe",contexto()).texto);
  });
});

describe("contexto",()=>{
  test("a hora é a de Brasília",()=>{
    expect(["04:59","05:00","12:00","18:00"].map(h=>horaDeBrasilia(Date.parse(`2026-12-24T${h}:00-03:00`)))).toEqual(["madrugada","manha","tarde","noite"]);
  });
  test("cumprimenta uma vez pela hora, e a volta vem antes",()=>{
    const {conversar}=nova([]);
    expect(falas.falasDaVolta.tata).toContain(conversar("tata",contexto({ausencia:5})).texto);
    expect(falas.falasDaHora.tarde.tata).toContain(conversar("tata",contexto({ausencia:5,agora:DIA+10000})).texto);
    expect(falas.falasProprias.tata).toContain(conversar("tata",contexto({ausencia:5,agora:DIA+20000})).texto);
  });
  test("comemora a meta uma vez por dia",()=>{
    const {conversar}=nova();
    const meta=()=>true;
    expect(falas.falasDaMeta.pepe).toContain(conversar("pepe",contexto({meta})).texto);
    expect(falas.falasProprias.pepe).toContain(conversar("pepe",contexto({meta,agora:DIA+10000})).texto);
    expect(falas.falasDaMeta.pepe).toContain(conversar("pepe",contexto({meta,agora:DIA+864e5})).texto);
  });
  test("a Gigi sempre dá uma dica, com ou sem abertura",()=>{
    const {conversar}=nova([]);
    for(let i=0;i<14;i++)expect(conversar("gigi",contexto({agora:DIA+i*900,ausencia:9,meta:()=>true,acaso:semente(i+1)})).dica).toBeDefined();
  });
});

describe("toques seguidos",()=>{
  const cinco=(quem:"gigi"|"pepe"|"tata",{conversar}=nova())=>[0,1,2,3,4].map(i=>conversar(quem,contexto({agora:DIA+i*800})));
  test("Tatá resmunga cada vez mais, dorme no quinto e acorda depois",()=>{
    const par=nova(),ditas=cinco("tata",par);
    expect(falas.insistencia.tata[0]).toContain(ditas[2].texto);
    expect(falas.insistencia.tata[1]).toContain(ditas[3].texto);
    expect(ditas[4]).toMatchObject({dorme:true,gesto:"soneca"});
    expect(falas.roncos).toContain(par.conversar("tata",contexto({agora:DIA+9000})).texto);
    expect(falas.despertares).toContain(par.conversar("tata",contexto({agora:DIA+3200+SONECA})).texto);
    expect(falas.falasProprias.tata).toContain(par.conversar("tata",contexto({agora:DIA+3200+SONECA+500})).texto);
  });
  test("Pepê vira brincadeira e a Gigi avisa que já deu aula demais",()=>{
    expect(falas.insistencia.pepe[2]).toContain(cinco("pepe")[4].texto);
    expect(falas.insistencia.gigi[2]).toContain(cinco("gigi")[4].abertura);
  });
  test("tocar em outro mascote não conta como insistência",()=>{
    const {conversar}=nova();
    const ditas=(["pepe","tata","pepe","tata"] as const).map((q,i)=>conversar(q,contexto({agora:DIA+i*500})).texto);
    expect([...falas.falasProprias.pepe,...falas.falasProprias.tata]).toEqual(expect.arrayContaining(ditas));
  });
});

test("de cinco em cinco, conversa com quem está por perto, e só com ele",()=>{
  const {conversar}=nova();
  const ditas=Array.from({length:10},(_,i)=>conversar("pepe",contexto({agora:DIA+i*9000,presente:q=>q==="tata"})));
  expect(ditas.map(f=>!!f.resposta)).toEqual([0,0,0,0,1,0,0,0,0,1].map(Boolean));
  expect(ditas[4].resposta!.quem).toBe("tata");
  expect(ditas[9].texto).not.toBe(ditas[4].texto);
  const so=nova();
  expect(Array.from({length:6},(_,i)=>so.conversar("tata",contexto({agora:DIA+i*9000}))).some(f=>f.resposta)).toBe(false);
});

test("o balão dura o tempo de ler",()=>{
  expect(tempoDeLeitura("Zzz.")).toBe(4000);
  expect(tempoDeLeitura("x".repeat(100))).toBeGreaterThan(8000);
  expect(tempoDeLeitura("x".repeat(900))).toBe(16000);
});

describe("lugar do balão",()=>{
  const balao={l:290,a:150};
  test("cabe inteiro em 320 px, em qualquer canto",()=>{
    for(const x of [0,120,250])for(const y of [0,250,500]){
      const p=posicionar({x,y,l:70,a:70},balao,{l:320,a:568},[]);
      expect(p.x).toBeGreaterThanOrEqual(8);expect(p.x+balao.l).toBeLessThanOrEqual(312);
      expect(p.y).toBeGreaterThanOrEqual(8);expect(p.y+balao.a).toBeLessThanOrEqual(560);
    }
  });
  test("a ponta sai do lado em que o balão ficou depois de esbarrar na borda",()=>{
    const ancora={x:95,y:362,l:46,a:68};
    const links=[{x:0,y:430,l:390,a:300},{x:16,y:92,l:40,a:70}];
    const p=posicionar(ancora,{l:320,a:231},{l:390,a:780},links);
    if(p.y+231<=ancora.y+12)expect(p.lado).toBe("cima");
    else expect(["direita","esquerda"]).toContain(p.lado);
  });
  test("fica em cima quando há espaço e desvia de botão",()=>{
    const ancora={x:600,y:400,l:120,a:120},tela={l:1366,a:800};
    expect(posicionar(ancora,balao,tela,[]).lado).toBe("cima");
    const botao={x:400,y:240,l:500,a:140};
    const p=posicionar(ancora,balao,tela,[botao]);
    expect(p.y>=botao.y+botao.a||p.y+balao.a<=botao.y||p.x>=botao.x+botao.l||p.x+balao.l<=botao.x).toBe(true);
  });
});
