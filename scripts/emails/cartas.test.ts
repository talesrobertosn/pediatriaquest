import {describe,expect,test} from "vitest"
import {CENARIOS,candidatas,cenario,conferirTexto,contexto,escrever,impedimento,montar,selecionar,sortear,type Condicoes,type Pessoa,type Tipo} from "../../supabase/functions/_shared/cartas.ts"
import {TEXTOS} from "../../supabase/functions/_shared/cartas-textos.ts"

const cond:Condicoes={agora:new Date("2026-12-23T15:00:00Z"),vendas:true,convites:true}
const dia=(n:number)=>new Date(Date.parse("2026-12-23T12:00:00Z")+n*864e5).toISOString().slice(0,10)
const instante=(n:number)=>new Date(cond.agora.getTime()+n*864e5).toISOString()
const pessoa=(x:Partial<Pessoa>={}):Pessoa=>({id:"00000000-0000-4000-8000-000000000001",nome:"ANA lima",email:"ana@example.invalid",bloqueio:null,criada:dia(-200),
 questoes:0,avaliadas:0,certas:0,primeira:null,ultima:null,semana:0,anterior:null,retomada:null,mes:{respostas:0,avaliadas:0,certas:0,dias:0,antes:0},
 data_prova:null,cronograma:false,assinante:false,acesso:null,simulado:null,preferencias:{estudo:true,conquistas:true,relatorio:true,acesso:true,novidades:false},cartas:[],no_envio:false,...x})
const estudou=(q:number,parada:number,x:Partial<Pessoa>={})=>pessoa({questoes:q,avaliadas:q,certas:Math.round(q*.7),primeira:dia(-parada-5),ultima:dia(-parada),...x})
const pix=(resta:number)=>({plano:"mensal",meio:"pix",fim:instante(resta),renova:false})
const sim=(x:object)=>({edicao:"2026-12",titulo:"Simulado de dezembro",abre:instante(-1),fecha:instante(1),entregue:false,acertos:null,total:null,...x})
const recebeu=(tipo:Tipo,dias:number,versao="v1",ref="x")=>({tipo,versao,ref,em:instante(-dias)})
const tipos=(p:Pessoa,c=cond)=>candidatas(p,c).map(x=>x.tipo)
/** Uma pessoa que cabe em cada cenário. Serve aos testes de seleção e aos de texto. */
const caso:Record<Tipo,Pessoa>={
 pix_hoje:estudou(300,1,{assinante:true,acesso:pix(.2)}),pix_3:estudou(300,1,{assinante:true,acesso:pix(2.6)}),
 vespera:estudou(300,1,{data_prova:dia(1)}),depois_prova:estudou(300,1,{data_prova:dia(-2)}),reta_final:estudou(300,1,{data_prova:dia(20)}),
 simulado_lembrete:pessoa({simulado:sim({})}),simulado_resultado:pessoa({simulado:sim({abre:instante(-9),fecha:instante(-1),entregue:true,acertos:42,total:60})}),
 boas_vindas:pessoa({criada:dia(0)}),primeiras_10:estudou(12,1),nunca_comecou:pessoa({criada:dia(-5)}),comecou_parou:estudou(12,5),
 pausa_3:estudou(60,4),parado_7:estudou(60,12,{data_prova:dia(90)}),voltou:estudou(60,0,{anterior:dia(-20),retomada:dia(0)}),marco:estudou(1010,1),
 cronograma_pronto:estudou(40,1,{cronograma:true}),relatorio:estudou(60,1,{mes:{respostas:80,avaliadas:80,certas:60,dias:9,antes:40}}),
 acesso_terminou:estudou(300,1,{acesso:pix(-3)}),convite:estudou(60,1,{preferencias:{estudo:true,conquistas:true,relatorio:true,acesso:true,novidades:true}})
}
const quando=(t:Tipo):Condicoes=>t==="relatorio"?{...cond,agora:new Date("2026-12-03T15:00:00Z")}:cond
const achada=(t:Tipo)=>{const c=t==="relatorio"?{tipo:t,ref:"2026-12"}:candidatas(caso[t],quando(t)).find(x=>x.tipo===t);expect(c,t).toBeTruthy();return c!}

describe("Quem recebe",()=>{
 test("cada cenário tem ao menos uma pessoa que cabe nele",()=>{for(const c of CENARIOS)if(c.id!=="relatorio")expect(tipos(caso[c.id]),c.id).toContain(c.id)
  expect(tipos({...caso.relatorio,primeira:"2026-11-01",ultima:"2026-12-02"},quando("relatorio"))).toContain("relatorio");expect(tipos(caso.relatorio)).not.toContain("relatorio")})
 test("limites de dias e de quantidade",()=>{
  expect(tipos(estudou(60,2))).not.toContain("pausa_3");expect(tipos(estudou(60,6))).toContain("pausa_3");expect(tipos(estudou(60,7))).toContain("parado_7");expect(tipos(estudou(60,61))).not.toContain("parado_7")
  expect(tipos(estudou(129,1))).toContain("marco");expect(tipos(estudou(131,1))).not.toContain("marco");expect(tipos(estudou(99,1))).not.toContain("marco")
  expect(candidatas(estudou(2050,1),cond).find(x=>x.tipo==="marco")?.ref).toBe("2000")
  expect(tipos(pessoa({criada:dia(-61)}))).toEqual([]);expect(tipos(estudou(300,1,{data_prova:dia(31)}))).not.toContain("reta_final")
  expect(tipos(estudou(300,1,{anterior:dia(-9),retomada:dia(0)}))).not.toContain("voltou")
  // A data de prova que passou explica a pausa: não chega cobrança de estudo.
  expect(tipos(estudou(300,10,{data_prova:dia(-10)}))).not.toContain("parado_7")
  expect(()=>candidatas(pessoa({data_prova:"2027-02-30"}),cond)).not.toThrow()})
 test("Pix: com cartão renovando ou já renovado, nenhum aviso",()=>{
  expect(tipos(pessoa({assinante:true,acesso:{...pix(.2),renova:true}}))).not.toContain("pix_hoje")
  expect(tipos(pessoa({assinante:true,acesso:{...pix(.2),meio:"cartao"}}))).not.toContain("pix_hoje")
  expect(tipos(pessoa({assinante:true,acesso:pix(30)}))).toEqual([]);expect(tipos(pessoa({assinante:true,acesso:pix(1.1)}))).toEqual([])
  expect(tipos(pessoa({assinante:true,acesso:pix(-3)}))).not.toContain("acesso_terminou")
  expect(selecionar(caso.pix_hoje,cond).carta?.tipo??"").not.toMatch(/^pix/)})
 test("conta sem e-mail confirmado, da equipe, suspensa ou de teste nunca recebe",()=>{
  for(const b of ["sem_email","sem_confirmar","equipe","suspensa","teste"])for(const t of Object.keys(caso) as Tipo[])
   if(t!=="relatorio")expect(impedimento({...caso[t],bloqueio:b},achada(t),cond)).toBe(b)
  expect(selecionar({...caso.marco,no_envio:true},cond)).toEqual({carta:null,motivo:"no_envio"})
  expect(selecionar({...caso.marco,bloqueio:"equipe"},cond)).toEqual({carta:null,motivo:"equipe"})})
 test("preferência de cada categoria vale, e impedir uma carta não esconde a outra",()=>{
  for(const c of CENARIOS.filter(c=>c.id!=="relatorio"))expect(impedimento({...caso[c.id],preferencias:{...caso[c.id].preferencias,[c.categoria]:false}},achada(c.id),cond),c.id).toBe("preferencia")
  const p=estudou(110,1,{cronograma:true});expect(selecionar(p,cond).carta?.tipo).toBe("marco")
  expect(selecionar({...p,preferencias:{...p.preferencias,conquistas:false}},cond).carta?.tipo).toBe("cronograma_pronto")})
 test("convite só com novidades ligadas pela pessoa, vendas abertas e convites ligados",()=>{
  expect(selecionar(caso.convite,cond).carta?.tipo).toBe("convite")
  expect(selecionar({...caso.convite,preferencias:{...caso.convite.preferencias,novidades:false}},cond).carta).toBeNull()
  expect(selecionar(caso.convite,{...cond,vendas:false}).motivo).toBe("convites_fechados");expect(selecionar(caso.convite,{...cond,convites:false}).motivo).toBe("convites_fechados")
  expect(tipos({...caso.convite,assinante:true})).not.toContain("convite")})
 test("48 horas entre cartas, 3 em 14 dias, e o Pix fica fora da conta",()=>{
  const p=caso.marco,com=(...cartas:Pessoa["cartas"])=>selecionar({...p,cartas},cond)
  expect(com(recebeu("reta_final",1.9)).motivo).toBe("intervalo");expect(com(recebeu("reta_final",2.1)).carta?.tipo).toBe("marco")
  expect(com(recebeu("reta_final",3),recebeu("voltou",6),recebeu("primeiras_10",13)).motivo).toBe("intervalo")
  expect(com(recebeu("reta_final",3),recebeu("voltou",6),recebeu("primeiras_10",15)).carta?.tipo).toBe("marco")
  expect(com(recebeu("pix_3",1),recebeu("pix_hoje",.5),recebeu("pix_3",3)).carta?.tipo).toBe("marco")
  expect(impedimento({...caso.pix_hoje,cartas:[recebeu("marco",.1),recebeu("voltou",3),recebeu("reta_final",5)]},achada("pix_hoje"),cond)).toBeNull()
  expect(impedimento({...caso.relatorio,cartas:[recebeu("marco",.1)]},achada("relatorio"),cond)).toBeNull()
  expect(com(recebeu("relatorio",1)).motivo).toBe("intervalo")})
 test("a mesma carta não volta, nem outra sobre o mesmo assunto em 30 dias",()=>{
  for(const t of ["marco","cronograma_pronto","pix_3","acesso_terminou"] as Tipo[]){const c=achada(t);expect(impedimento({...caso[t],cartas:[recebeu(t,40,"v1",c.ref)]},c,cond),t).toBe("ja_recebeu")}
  expect(impedimento({...caso.parado_7,cartas:[recebeu("pausa_3",8)]},achada("parado_7"),cond)).toBe("mesmo_assunto")
  expect(impedimento({...caso.parado_7,cartas:[recebeu("pausa_3",31)]},achada("parado_7"),cond)).toBeNull()
  expect(impedimento({...caso.convite,cartas:[recebeu("convite",31,"v1","")]},achada("convite"),cond)).toBeNull()})
})

describe("O texto",()=>{
 const todos=(f:(t:Tipo,id:string,x:{assunto:string;corpo:string})=>void)=>{for(const t of Object.keys(TEXTOS) as Tipo[])for(const v of TEXTOS[t])for(const c of [quando(t),{...quando(t),vendas:false,convites:false}])
  if(!v.so||v.so(contexto(caso[t],c,achada(t).ref)))f(t,v.id,escrever(caso[t],achada(t),c,v.id))}
 test("de 2 a 5 versões por carta, sem id repetido, todas dentro das regras",()=>{
  for(const c of CENARIOS){const ids=TEXTOS[c.id].map(v=>v.id);expect(new Set(ids).size).toBe(ids.length);expect(ids.length,c.id).toBeGreaterThanOrEqual(2);expect(ids.length).toBeLessThanOrEqual(5)}
  let n=0
  todos((t,id,x)=>{n++
   expect(conferirTexto(x),t+id).toBeNull();expect(x.assunto.length,t+id+": "+x.assunto).toBeLessThanOrEqual(55);expect(x.assunto).not.toMatch(/!/)
   expect(x.assunto+x.corpo,t+id).not.toMatch(/—|\p{Extended_Pictographic}|Orto|R\$|grátis!|sumiu|culpa|obrigad[oa]|bem-vind|querid|residentes? cansad/iu)
   expect(x.corpo).not.toMatch(/\b(rapidinho|pouquinho|carinho|minutinho)/i)})
  expect(n).toBeGreaterThan(80)})
 test("com venda fechada, nenhuma carta leva aos planos; sem novidades, o fim do acesso não convida",()=>{
  for(const t of ["pix_3","pix_hoje","acesso_terminou"] as Tipo[])for(const v of TEXTOS[t]){
   expect(escrever(caso[t],achada(t),{...cond,vendas:false},v.id).corpo).not.toMatch(/planos|renovar agora/)
   if(t!=="acesso_terminou")expect(escrever(caso[t],achada(t),cond,v.id).corpo).toContain("#/planos")}
  for(const v of TEXTOS.acesso_terminou)expect(escrever(caso.acesso_terminou,achada("acesso_terminou"),cond,v.id).corpo).not.toContain("planos")})
 test("número pequeno ou acerto baixo não aparece",()=>{
  const p=estudou(110,1,{certas:40});for(const v of TEXTOS.marco)expect(escrever(p,{tipo:"marco",ref:"100"},cond,v.id).corpo).not.toContain("%")
  expect(contexto(pessoa({questoes:9}),cond).questoes).toBeNull();expect(contexto(pessoa({questoes:40,avaliadas:29,certas:29}),cond).acerto).toBeNull()})
 test("sorteio não repete versão até acabar, depois volta a mais antiga",()=>{
  const c=achada("pausa_3"),vistas:string[]=[];let p=caso.pausa_3
  for(let i=0;i<3;i++){const v=sortear(p,c,cond).id;expect(vistas).not.toContain(v);vistas.push(v);p={...p,cartas:[recebeu("pausa_3",90-i*30,v),...p.cartas]}}
  expect(sortear(p,c,cond).id).toBe(vistas[0]);expect(sortear(caso.pausa_3,c,cond).id).toBe(sortear(caso.pausa_3,c,cond).id)
  expect(new Set([0,1,2].map(n=>sortear(caso.pausa_3,c,cond,n).id)).size).toBe(3)})
 test("texto editado: um link, só do site, e nada de HTML passa",()=>{
  const ok={assunto:"Um assunto",corpo:"Um parágrafo com tamanho bom.\n\n[Abrir](https://pedquestoes.com.br/#/treinar)"}
  expect(conferirTexto(ok)).toBeNull()
  for(const corpo of ["curto","Veja em https://exemplo.invalid o que mudou.","[Abrir](https://exemplo.invalid/x) e mais um texto","[Abrir](https://pedquestoes.com.br.exemplo.invalid) e mais texto",ok.corpo+"\n\n[Outro](https://pedquestoes.com.br/)","Olá undefined, tudo certo por aí?","x".repeat(6001)])expect(conferirTexto({...ok,corpo}),corpo.slice(0,40)).toBeTruthy()
  expect(conferirTexto({...ok,assunto:"Duas\nlinhas"})).toBeTruthy()
  const m=montar("ANA lima",{assunto:"<b>oi</b>",corpo:"Um <script>x</script> & \"aspas\".\n\n• um\n• dois\n\n[Abrir](https://pedquestoes.com.br/#/treinar)"},"estudo","https://pedquestoes.com.br/#/emails?u=1&t=2")
  expect(m.html).not.toMatch(/<script|<b>/);expect(m.html).toContain('<a style="color:#17665d" href="https://pedquestoes.com.br/#/treinar">Abrir</a>');expect(m.html).toContain("• um<br>• dois")
  expect(m.html).toContain("u=1&amp;t=2");expect(m.texto).toContain("Oi, Ana!");expect(m.texto).toContain("Abrir: https://pedquestoes.com.br/#/treinar");expect(m.texto).toContain("Equipe Ped Questoes")})
 test("toda carta tem categoria e descrição",()=>{for(const c of CENARIOS)expect(cenario(c.id).descricao.length).toBeGreaterThan(20)})
})
