import {describe,expect,test} from "vitest";
import {coortesDeCompra,comprasDe,eventosDe,mediana,porDia,projetarMes,realizado,repetidas,retencaoPorTipo,semanasDoMes,serie,situacao} from "./negocio";
import {modeloDeHoje,projetar} from "./projecao";
import {filas,temasFracos} from "./triagem";
import {emJson,emMarkdown,tabelas} from "./relatorio";
import type {Pessoa} from "../pessoas";
import type {Assinante,Cobranca} from "./fontes";

const pessoa=(id:string,cadastro:string,p:Partial<Pessoa>={})=>({id,nome:"Pessoa "+id,email:id+"@example.test",cadastro,ultima:null,login:null,etapa:null,prova:null,equipe:false,copia:false,confirmado:true,hoje:0,semana:0,dias:0,tentativas:0,questoes:0,corrigidas:0,acertos:0,avaliadas:0,certas:0,...p}) as Pessoa;
const paga=(id:string,conta:string,quando:string,c:Partial<Cobranca>={})=>({id,conta,nome:null,email:null,plano:"mensal",centavos:1000,devolvidos:0,situacao:"aprovada",meio:"pix",criada:quando,paga:quando,primeira:true,motivo:null,...c}) as Cobranca;
const agora=Date.parse("2026-12-20T15:00:00Z");

describe("Crescimento",()=>{
  test("O dia é o de Brasília, e a série termina hoje",()=>{
    const s=serie(eventosDe([pessoa("a","2026-12-20T02:30:00Z"),pessoa("b","2026-12-20T03:30:00Z")],null),"dia",2,agora);
    expect(s.map(x=>[x.chave,x.cadastro])).toEqual([["2026-12-19",1],["2026-12-20",1]]);
  });
  test("A segunda compra não vira assinante novo, e cobrança não paga não conta",()=>{
    const c=comprasDe([paga("1","a","2026-11-10T12:00:00Z"),paga("2","a","2026-12-10T12:00:00Z",{primeira:false}),paga("3","b","2026-12-11T12:00:00Z",{paga:null,situacao:"pendente"})]);
    expect(c.map(x=>x.tipo)).toEqual(["nova","renovacao"]);
  });
  test("A janela de 30 dias só mede quem já teve 30 dias",()=>{
    const [c]=coortesDeCompra([pessoa("a","2026-12-01T12:00:00Z")],comprasDe([paga("1","a","2026-12-05T12:00:00Z")]),null,agora);
    expect(c.janelas.map(j=>[j.dias,j.pagaram,j.elegiveis])).toEqual([[7,1,1],[14,1,1],[30,0,0]]);
  });
  test("Quem chegou ontem não derruba a permanência",()=>{
    const [g]=retencaoPorTipo([pessoa("a","2026-12-19T12:00:00Z"),pessoa("b","2026-11-01T12:00:00Z",{ultima:"2026-12-15T12:00:00Z"})],null,null,"cadastro",agora);
    expect(g.marcos[0]).toMatchObject({n:7,base:1,ficaram:1});
  });
  test("Dia sem movimento entra na média, e nome repetido vira suspeita",()=>{
    expect(porDia([{em:agora,n:3}],"2026-12-18",agora)).toEqual([{dia:"2026-12-18",n:0},{dia:"2026-12-19",n:0},{dia:"2026-12-20",n:3}]);
    expect(mediana([])).toBeNull();
    expect(repetidas([pessoa("a","2026-12-01T12:00:00Z",{nome:"Ana Clara Souza"}),pessoa("b","2026-12-02T12:00:00Z",{nome:"ana souza"}),pessoa("c","2026-12-02T12:00:00Z",{nome:"Bia Lima"})])).toHaveLength(1);
  });
});
describe("Metas",()=>{
  const gente=Array.from({length:20},(_,i)=>pessoa("p"+i,"2026-12-"+String(i+1).padStart(2,"0")+"T10:00:00Z"));
  test("A projeção nunca fica abaixo do que já aconteceu",()=>{
    const p=projetarMes(gente,[],[],.5,agora);
    expect(p.cadastros.centro).toBeGreaterThanOrEqual(realizado("2026-12",gente,[],agora).cadastros);
    expect(p.cadastros.baixo).toBeLessThanOrEqual(p.cadastros.centro);
    expect(p.cadastros.alto).toBeGreaterThanOrEqual(p.cadastros.centro);
  });
  test("Perto é a partir de 90% da meta",()=>expect([situacao(100,100),situacao(90,100),situacao(89,100)]).toEqual(["acima","proximo","abaixo"]));
  test("As semanas cobrem o mês inteiro, sem buraco",()=>{
    const s=semanasDoMes("2026-12",agora);
    expect(s[0].de).toBe(1);expect(s.at(-1)!.ate).toBe(31);
    s.slice(1).forEach((x,i)=>expect(x.de).toBe(s[i].ate+1));
  });
  test("O simulador projeta 12 meses com valores finitos e diz o que mediu",()=>{
    const {modelo,medidos}=modeloDeHoje(gente,[],[] as Assinante[],agora),r=projetar(modelo);
    expect(r).toHaveLength(12);
    for(const m of r)for(const v of [m.cadastros,m.assinaturas,m.recebido,m.ativos,m.mensal])expect(Number.isFinite(v)&&v>=0).toBe(true);
    expect(medidos.has("conversao")).toBe(false);
  });
});
describe("Triagem",()=>{
  const d=(questao:string,pessoas:number,acertos:number)=>({questao,pessoas,acertos,agora:acertos});
  test("Suspeita e fácil exigem o mínimo de pessoas",()=>{
    const f=filas([d("a:1",10,2),d("a:2",10,10),d("a:3",2,0),d("a:4",10,6)],5);
    expect([f.suspeitas,f.faceis].map(l=>l.map(x=>x.questao))).toEqual([["a:1"],["a:2"]]);
  });
  test("Tema junta as questões e espera dez respostas",()=>{
    const q=new Map([["a:1",{tema:"Asma",area:"Pneumologia"}],["a:2",{tema:"Asma",area:"Pneumologia"}],["a:3",{tema:"Febre",area:"Infecto"}]]);
    expect(temasFracos([d("a:1",6,1),d("a:2",6,2),d("a:3",9,0)],q)).toEqual([{tema:"Asma",area:"Pneumologia",questoes:2,pessoas:12,acertos:3}]);
  });
});
describe("Exportar",()=>{
  const o={pessoas:[pessoa("b","2026-12-02T12:00:00Z"),pessoa("a","2026-12-01T12:00:00Z")],cobrancas:[paga("1","a","2026-12-05T12:00:00Z",{nome:"Pessoa a",email:"a@example.test"})],
    relatos:[{id:1,questao:"tep:1",tipo:"outro",texto:"Sou a Pessoa a | teste",situacao:"aberto" as const,criado:"2026-12-05T12:00:00Z",quem:"Pessoa a"}]};
  test("Sem nome, nada identifica a pessoa, e o número é o mesmo em todas as tabelas",()=>{
    const t=tabelas(o,"sem-nome"),tudo=emMarkdown(t,"sem-nome","2026-12-20T12:00:00Z")+emJson(t,"sem-nome","2026-12-20T12:00:00Z");
    expect(tudo).not.toMatch(/Pessoa [ab]\b|example\.test/);
    expect(t.find(x=>x.id==="pessoas")!.linhas.map(l=>l[0])).toEqual(["Pessoa 002","Pessoa 001"]);
    expect(t.find(x=>x.id==="cobrancas")!.linhas[0][0]).toBe("Pessoa 001");
  });
  test("Sem e-mail tira só o e-mail, e parte que falhou aparece como falha",()=>{
    const t=tabelas(o,"sem-email"),md=emMarkdown(t,"sem-email","2026-12-20T12:00:00Z");
    expect(md).toContain("Pessoa a");expect(md).not.toContain("example.test");
    expect(md).toContain("Esta parte não carregou.");expect(md).toContain("Pessoa a \\| teste");
    for(const x of t)for(const l of x.linhas)expect(l,x.id).toHaveLength(x.cabecas.length);
  });
});
