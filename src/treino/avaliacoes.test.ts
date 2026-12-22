import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {selecionarEstudo} from "./historico";
import {guardarAvaliacao,lerAvaliacoes,linhaDaAvaliacao,reenviarPendentes,salvarAvaliacao} from "./avaliacoes";
import {ajudouComNota,distribuicaoNotas,efeitoReescritas,faixaDaNota,ordenarResumos,saldoNotas,type ResumoNota} from "./notasComentario";

const banco=new Map<string,string>();
beforeEach(()=>{
  banco.clear();
  vi.stubGlobal("window",new EventTarget());
  vi.stubGlobal("StorageEvent",Event);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>banco.get(k)??null,setItem:(k:string,v:string)=>banco.set(k,v),removeItem:(k:string)=>banco.delete(k)});
  selecionarEstudo(null);
});
afterEach(()=>vi.unstubAllGlobals());
const nota=(n:number)=>({nota:n,util:ajudouComNota(n)});

test("a nota fica no aparelho quando o envio falha e segue depois",async()=>{
  expect(await salvarAvaliacao("tep-2019:1",nota(8),async()=>false)).toBe(false);
  expect(lerAvaliacoes()["tep-2019:1"]).toMatchObject({nota:8,enviada:false});
  const enviadas:string[]=[];
  await reenviarPendentes(async id=>{enviadas.push(id);return true});
  expect(enviadas).toEqual(["tep-2019:1"]);
  expect(lerAvaliacoes()["tep-2019:1"].enviada).toBe(true);
  await reenviarPendentes(async id=>{enviadas.push(id);return true});
  expect(enviadas).toHaveLength(1);
});
test("mudar a nota durante o envio não marca a nova como enviada",async()=>{
  await salvarAvaliacao("a:1",nota(3),async()=>{guardarAvaliacao("a:1",{...nota(9),enviada:false});return true});
  expect(lerAvaliacoes()["a:1"]).toMatchObject({nota:9,enviada:false});
});
test("no máximo dez reenvios por visita, parando na primeira falha",async()=>{
  for(let i=0;i<14;i++) guardarAvaliacao("a:"+i,{...nota(7),enviada:false});
  let n=0;
  await reenviarPendentes(async()=>{n++;return true});
  expect(n).toBe(10);
  n=0;
  await reenviarPendentes(async()=>{n++;return false});
  expect(n).toBe(1);
});
test("cada conta tem as suas notas",()=>{
  selecionarEstudo("ana");
  guardarAvaliacao("a:1",{...nota(7),enviada:false});
  selecionarEstudo("bia");
  expect(lerAvaliacoes()).toEqual({});
});
test("nota boa não leva motivo",()=>{
  expect(linhaDaAvaliacao("a:1",{...nota(8),motivo:"raso",observacao:"  ",enviada:false})).toEqual({item:"a:1",nota:8,motivo:null,observacao:null,versao:null});
  expect(linhaDaAvaliacao("a:1",{...nota(4),motivo:"raso",observacao:" curto ",versao:"2026-12-21",enviada:false})).toMatchObject({motivo:"raso",observacao:"curto",versao:"2026-12-21"});
});

const r=(x:Partial<ResumoNota>):ResumoNota=>({id_questao:"a:1",n:3,media:8,minima:7,maxima:9,desvio:1,mensagens:0,legado:0,ultima_em:"",motivos:{},versoes:[],...x});
test("faixas do painel",()=>{
  expect(faixaDaNota(r({media:5.9}))).toBe("prioridade");
  expect(faixaDaNota(r({n:1,media:2,minima:2,mensagens:1}))).toBe("prioridade");
  expect(faixaDaNota(r({n:1,media:5,minima:5}))).toBe("atencao");
  expect(faixaDaNota(r({media:7.4}))).toBe("atencao");
  expect(faixaDaNota(r({n:2,media:9.5,minima:9}))).toBe("post");
  expect(faixaDaNota(r({}))).toBe("normal");
  expect(ordenarResumos([r({media:5}),r({media:3})],"prioridade").map(x=>x.media)).toEqual([3,5]);
});
test("distribuição, saldo e efeito da reescrita",()=>{
  const d=distribuicaoNotas([10,9,5].map(n=>({id_questao:"a:1",...nota(n),atualizado_em:""})));
  expect(d.total).toBe(3);
  expect(saldoNotas(d.contagem)).toBe(33);
  expect(efeitoReescritas([r({versoes:[{comentario_em:"a",n:2,media:4},{comentario_em:"b",n:2,media:8}]})])[0].ganho).toBe(4);
});
