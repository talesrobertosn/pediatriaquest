import {describe,expect,it} from "vitest";
import type {Pessoa} from "./pessoas";
import type {Assinante,AvisoPagamento,Cobranca,Decisao,Sinal} from "./dados/fontes";
import {baseEm,carteira,entradas,esperado,foto,mesmaAltura,porMes,porPeriodo,ritmoDeNovas,somarMeses,taxaDoPix,vencimentos} from "./dados/carteira";
import {aparelho,lerFicha,linhaDoTempo,recadoDe,type FichaDaConta} from "./dados/ficha";
import {acessoDe,acessosDosAssinantes,escolherPessoas,fila,lerFiltro,pedeDecisao,risco,serve} from "./dados/sinais";

const D=86400000,agora=Date.parse("2026-12-24T15:00:00Z"),iso=(t:number)=>new Date(t).toISOString();
const assinante=(m:Partial<Assinante>={}):Assinante=>({id:"a",conta:"c1",nome:"Ana Teste",email:"ana@example.test",plano:"mensal",situacao:"ativa",meio:"pix",centavos:1000,inicio:iso(agora-10*D),vence:iso(agora+20*D),renova:false,cancelada:null,motivo:null,...m});
const cobranca=(m:Partial<Cobranca>={}):Cobranca=>({id:"p",conta:"c1",nome:"Ana Teste",email:null,plano:"mensal",centavos:1000,devolvidos:0,situacao:"aprovada",meio:"pix",criada:iso(agora),paga:iso(agora),primeira:false,motivo:null,...m});
const sinal=(m:Partial<Sinal>={}):Sinal=>({conta:"c1",plano:null,ate:null,renova:false,venceu:null,especial:null,especial_ate:null,visto:null,oculto:false,usadas:0,bateu:false,compra:null,compra_meio:null,compra_plano:null,compra_centavos:null,compra_estado:null,compra_expira:null,semana:0,anterior:0,mes:0,...m});
const pessoa=(m:Partial<Pessoa>={}):Pessoa=>({id:"c1",nome:"Ana Teste",email:"ana@example.test",etapa:null,prova:null,cadastro:iso(agora-60*D),login:null,ultima:null,equipe:false,copia:true,confirmado:true,hoje:0,semana:0,dias:0,tentativas:0,questoes:0,corrigidas:0,acertos:0,avaliadas:0,certas:0,...m});

describe("carteira",()=>{
  it("soma meses sem pular fevereiro",()=>{
    expect(iso(somarMeses("2027-01-31T15:00:00Z",1))).toBe("2027-02-28T15:00:00.000Z");
    expect(iso(mesmaAltura(Date.parse("2027-03-31T15:00:00Z")))).toBe("2027-02-28T15:00:00.000Z");
  });
  it("uma linha por pessoa, pelo plano que vale mais tempo, e só com acesso",()=>{
    const c=carteira([assinante(),assinante({id:"b",plano:"anual",centavos:12000,vence:iso(agora+300*D)}),assinante({id:"x",conta:"c2",situacao:"vencida",vence:iso(agora-D)}),assinante({id:"d",conta:"c3",meio:"cartao",situacao:"cancelada"})],agora);
    expect(c.map(x=>[x.conta,x.plano,x.saindo])).toEqual([["c3","mensal",true],["c1","anual",false]]);
    expect(porMes(c)).toBe(2000);
  });
  it("a chance do Pix se acumula, o cartão não, e quem desligou não entra",()=>{
    const v=vencimentos(carteira([assinante(),assinante({conta:"c2",meio:"cartao",renova:true}),assinante({conta:"c3",meio:"cartao"})],agora),agora+60*D,agora);
    expect(v).toHaveLength(4);
    expect(v.filter(x=>x.quem.meio==="pix").map(x=>esperado(x,.5))).toEqual([500,250]);
    expect(v.filter(x=>x.quem.meio==="cartao").map(x=>esperado(x,.5))).toEqual([1000,1000]);
  });
  it("separa nova, renovação e volta, e desconta o devolvido",()=>{
    const e=entradas([cobranca({id:"3",paga:iso(agora)}),cobranca({id:"1",primeira:true,paga:iso(agora-150*D)}),cobranca({id:"2",paga:iso(agora-121*D)}),cobranca({id:"4",conta:"c2",primeira:true,devolvidos:1000,situacao:"estornada"}),cobranca({id:"5",situacao:"recusada",paga:null})]);
    expect(e.map(x=>x.tipo)).toEqual(["nova","renovacao","volta","nova"]);
    expect(e.at(-1)!.valor).toBe(0);
    expect(baseEm(e,agora+D).total).toBe(1);
    const f=foto("2026-12",e,[],agora);
    expect([f.recebido,f.voltas,f.devolvidas]).toEqual([1000,1,1]);
  });
  it("com pouca gente, a taxa do Pix é a de partida e diz isso",()=>{
    expect(taxaDoPix(entradas([cobranca({paga:iso(agora-100*D)})]),agora)).toEqual({taxa:.8,fonte:"regra",renovaram:0,total:1});
    const seis=Array.from({length:6},(_,i)=>[cobranca({id:"a"+i,conta:"k"+i,paga:iso(agora-100*D)}),...(i<3?[cobranca({id:"b"+i,conta:"k"+i,paga:iso(agora-69*D)})]:[])]).flat();
    expect(taxaDoPix(entradas(seis),agora)).toMatchObject({fonte:"fechada"});
  });
  it("agrupa por período no dia de Brasília e estima só com primeiras compras",()=>{
    const e=entradas([cobranca({primeira:true,paga:"2026-12-24T02:00:00Z"}),cobranca({id:"q",paga:"2026-12-24T03:30:00Z"})]);
    expect(porPeriodo(e,"dia",2,agora).map(p=>[p.chave,p.total,p.parcial])).toEqual([["2026-12-23",1000,false],["2026-12-24",1000,true]]);
    expect(ritmoDeNovas(e,agora)*30).toBeCloseTo(1000);
  });
});

describe("sinais",()=>{
  it("dá o selo certo a cada conta",()=>{
    expect(acessoDe(sinal({plano:"anual",ate:iso(agora+D),especial:"cortesia"}),agora).rotulo).toBe("Assinante anual");
    expect(acessoDe(sinal({especial:"cortesia",especial_ate:iso(agora-D),venceu:iso(agora-9*D)}),agora).rotulo).toBe("Vencido");
    expect(acessoDe(sinal({especial:"cortesia"}),agora)).toMatchObject({rotulo:"Cortesia",nota:"sem prazo"});
    expect(acessoDe(sinal({especial:"teste",plano:"mensal"}),agora).grupo).toBe("teste");
    expect(acessoDe(sinal(),agora).grupo).toBe("gratis");
  });
  it("sem a função nova, o selo sai dos assinantes",()=>{
    const m=acessosDosAssinantes([assinante({situacao:"cancelada"}),assinante({conta:"c2",situacao:"vencida",vence:iso(agora-D)}),assinante({conta:"c3",situacao:"pendente",vence:null})],agora);
    expect([m.get("c1")?.grupo,m.get("c2")?.grupo,m.has("c3")]).toEqual(["assinante","vencido",false]);
  });
  it("filtra, aceita endereço antigo e ordena pela presença",()=>{
    expect(lerFiltro("Novos")).toBe("novos");expect(lerFiltro("vencidos")).toBe("vencidos");expect(lerFiltro("qualquer")).toBe("todos");
    const s=new Map([["c2",sinal({conta:"c2",visto:iso(agora),compra:iso(agora-D)})]]),c={acesso:new Map(),sinais:s,online:new Set(["c1"])};
    expect(serve(pessoa(),"online",c,agora)).toBe(true);expect(serve(pessoa({id:"c2"}),"compra",c,agora)).toBe(true);
    expect(escolherPessoas([pessoa({login:iso(agora-D)}),pessoa({id:"c2"})],"","todos","Última atividade",c).map(p=>p.id)).toEqual(["c2","c1"]);
  });
  it("pontua o risco com motivo escrito e não assusta quem estuda",()=>{
    const q=carteira([assinante({vence:iso(agora+2*D)})],agora)[0];
    const alto=risco(pessoa({ultima:iso(agora-15*D),tentativas:9}),sinal({mes:200}),q,undefined,agora);
    expect(alto.nivel).toBe("alto");expect(alto.motivos).toHaveLength(4);
    expect(risco(pessoa({ultima:iso(agora),tentativas:9}),sinal({semana:60,mes:200}),{...q,renova:true},undefined,agora)).toMatchObject({nivel:"baixo",pontos:0});
  });
  it("aviso com erro pede decisão até ser conferido, e volta se for reaberto",()=>{
    const a:AvisoPagamento={id:"payment:1",tipo:"payment",recurso:"1",recebido:iso(agora),processado:null,situacao:"erro",erro:"x",conta:null,nome:null};
    const d=(id:number,decisao:Decisao["decisao"]):Decisao=>({id,aviso:a.id,decisao,nota:null,quando:iso(agora+id*1000),autor:null});
    expect(pedeDecisao(a,[])).toBe(true);expect(pedeDecisao(a,[d(1,"conferido")])).toBe(false);expect(pedeDecisao(a,[d(2,"reaberto"),d(1,"conferido")])).toBe(true);
    const itens=fila({pessoas:null,sinais:null,assinantes:null,avisos:[a],decisoes:[],emails:null,relatos:0,comentarios:0,agora});
    expect(itens[0]).toMatchObject({peso:0,parte:"pagamentos"});
  });
});

describe("ficha",()=>{
  const f:FichaDaConta={dias:[],horas:Array(24).fill(0),estudos:[{inicio:iso(agora-3e6),fim:iso(agora),respostas:10,avaliadas:10,certas:7,simulado:null}],questoes:[["q",1,0]],
    conta:{id:"c1",nome:"Ana Teste",email:null,cadastro:iso(agora-9*D),confirmado:null,login:null,google:false,equipe:false,favoritas:0,notas:0},visto:null,acessos:[],emails:[],assinatura:null,pagamentos:[],
    pedidos:[{id:"o",plano:"mensal",meio:"pix",centavos:1000,estado:"pending",criado:iso(agora-D),expira:null,atualizado:null}],avisos:[],especial:null,limite:null,ranking:{apelido:null,oculto:false},
    registros:[{id:1,acao:"cortesia",detalhe:{prorrogou:true},situacao:"feito",quando:iso(agora+1),autor:"Equipe"}]};
  it("lê só o contrato e distingue falta, recusa e conta apagada",async()=>{
    const com=(data:unknown,code?:string)=>lerFicha(async()=>({data,error:code?{code}:null}),"c1");
    expect(await com(f)).toEqual({estado:"pronto",dados:f});expect(await com(null)).toEqual({estado:"pronto",dados:null});
    expect(await com({...f,horas:[1]})).toEqual({estado:"falha"});expect(await com(null,"42501")).toEqual({estado:"restrito"});expect(await com(null,"PGRST202")).toEqual({estado:"ausente"});
  });
  it("monta a linha do tempo da mais nova à mais antiga",()=>{
    expect(linhaDoTempo(f).map(e=>e.titulo)).toEqual(["Cortesia com novo prazo","Estudou: 10 respostas","Abriu uma compra","Criou a conta"]);
  });
  it("fala português simples",()=>{
    expect(aparelho("Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537")).toBe("Chrome no Windows");
    expect(recadoDe("nao_existe")).toBe(recadoDe("falha"));
  });
});
