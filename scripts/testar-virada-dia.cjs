// Chrome isolado. Apenas IDs, horários e contadores. Nenhuma sessão iniciada.
const {chromium}=require("playwright");
const {build}=require("esbuild");
const fs=require("node:fs");
const assert=require("node:assert/strict");
const meia=Date.parse("2027-02-01T03:00:00Z"),dia=86400000;
const fonte=`
import {createRoot} from "react-dom/client";
import {Turma} from "./src/componentes/Turma";
import {lerProgresso} from "./src/flashcards/progresso";
import {Cronograma} from "./src/treino/Cronograma";
import {Desempenho} from "./src/treino/Desempenho";
const meia=${meia},dia=${dia};
// Apenas o estado de agendamento do cartão em memória.
lerProgresso().cartoes["z-1"]={r:{c:true,primeiraEm:meia-dia,proximaRevisao:meia}};
localStorage["ped:cronograma:v2"]??=JSON.stringify({v:2,inicio:"2027-01-25"});
localStorage["ped:ritmo:v1"]??=JSON.stringify({folgas:[],minutos:60,novas:10,dataProva:"2027-03-01"});
const props={dados:{historico:[],favoritas:[],notas:{},agenda:{
  z0:{q:meia-60000,tentativas:2,proximaRevisao:meia+10*dia},
  z1:{q:meia-dia*2,tentativas:2,proximaRevisao:meia},
  z2:{q:meia-dia*2,tentativas:2,proximaRevisao:meia+dia}
}},questoes:Array.from({length:80},(_,i)=>({id:"z"+i,numero:i+1,tema:"X",assunto:"Y",prova:{id:"p",nome:"P",ano:2026}})),iniciar(){throw Error("sessão inesperada")}};
if(window.agendaSintetica) props.dados.agenda=window.agendaSintetica;
if(window.reduzir) delete props.dados.agenda.z2;
const raiz=createRoot(document.querySelector("#app"));
window.painel=(comAgenda=true)=>raiz.render(<Turma><Cronograma {...props}/><Desempenho {...props} aba="revisao" dados={comAgenda?props.dados:{...props.dados,agenda:{}}}/></Turma>);
window.painel(!window.adiar);
`;
async function pacote(){
  const r=await build({stdin:{contents:fonte,resolveDir:process.cwd(),loader:"jsx"},bundle:true,write:false,jsx:"automatic",outfile:"out.js",
    banner:{js:"const semArte=()=>({});"},define:{__LIVROS_PED__:"[]",__SITE_PED__:"{}",__CONTA_PED__:"{}",__TEMAS_PED__:"[]","import.meta.glob":"semArte","import.meta.env":'{"PROD":true,"DEV":false,"BASE_URL":"/"}',"process.env.NODE_ENV":'"production"'},
    loader:{".css":"empty",".webp":"empty",".png":"empty",".svg":"empty"},
    plugins:[{name:"agenda",setup(b){
      b.onLoad({filter:/cronograma\/apoio\.ts$/},({path})=>({loader:"ts",contents:fs.readFileSync(path,"utf8")
        .replace("export function useResumos(){",'$& return [{id:"x",tema:areaDoCatalogo("X"),titulo:"X",versao:1,minutos:1}];')}));
      // Na análise, um único carimbo neutro habilita os gráficos sem histórico de respostas.
      b.onLoad({filter:/revisao\/Analise\.tsx$/},({path})=>({loader:"tsx",contents:fs.readFileSync(path,"utf8")
        .replace("const [periodo,definir]",'if(localStorage["ped:revisao:retratos"]) eventos=[{id:"z0",em:Date.now()-86400000,intervalo:1}]; const [periodo,definir]')}));
      // Isola a seleção do acervo para trabalhar sem conteúdo nem gabarito.
      b.onLoad({filter:/plano\/roteiro\.ts$/},({path})=>({loader:"ts",contents:fs.readFileSync(path,"utf8")
        .replace(/export const elegivel=.*?;/,'export const elegivel=q=>q.id.startsWith("z");')}));
      b.onLoad({filter:/treino\/historico\.ts$/},({path})=>({loader:"ts",contents:fs.readFileSync(path,"utf8")
        .replace("export function registros(dados:Dados) {","$& if(dados.agenda) return dados.agenda;")}));
    }}]});
  return r.outputFiles[0].text;
}
async function estado(p){
  await p.clock.runFor(100);await p.waitForTimeout(150);
  return p.evaluate(()=>{
    const el=s=>document.querySelector(s);
    return {
      cartoes:Number(el(".rv-flash p")?.textContent.match(/\d+/)?.[0]??0),
      meta:el(".cg-questoes h3 small")?.textContent.match(/\d+/g)?.slice(0,2),
      hoje:el(".cg-hoje .cg-rotulo")?.textContent.match(/\d+/)?.[0],
      marcado:el('.cg-dia[aria-pressed=true] .cg-dia__n')?.textContent.match(/\d+/)?.[0],
      atual:!!el('.cg-dia--hoje[aria-pressed=true]'),
      data:el("#rv-topo")?.textContent.match(/\d{2}\/\d{2}/)?.[0],
      progresso:el(".rv-anel")?.getAttribute("aria-label").match(/\d+/g),
      metas:Object.entries(JSON.parse(localStorage["ped:cronograma:v2"]||"{}").marcas||{}).map(([d,m])=>[d,m.meta?.total])
    };
  });
}
async function metasEntreAbas(contexto,p,url,js,cota){
  const outra=await contexto.newPage();
  await outra.goto(url);
  await p.evaluate(bloquear=>{
    window.adiar=true;
    if(bloquear){
      const gravar=Storage.prototype.setItem;
      Storage.prototype.setItem=function(chave,valor){
        if(chave==="ped:revisao:dias-meta") throw new DOMException("Cota","QuotaExceededError");
        gravar.call(this,chave,valor);
      };
    }
  },cota);
  await p.evaluate(js);
  await estado(p);
  await outra.evaluate(()=>{
    localStorage["ped:revisao:dias-meta"]=JSON.stringify(["2027-01-30"]);
    const e=JSON.parse(localStorage["ped:cronograma:v2"]);
    e.marcas["2027-01-30"]={leitura:true};
    e.atualizadoEm++;
    localStorage["ped:cronograma:v2"]=JSON.stringify(e);
  });
  await p.evaluate(()=>window.painel());
  await estado(p);
  await p.evaluate(()=>document.querySelector(".cg-passo--leitura button[aria-pressed]").click());
  const ler=()=>p.evaluate(()=>({
    dias:JSON.parse(localStorage["ped:revisao:dias-meta"]),
    sequencia:document.querySelector("#rv-topo [title] dd strong")?.textContent.match(/\d+/)?.[0],
    hojeConta:document.querySelector("#rv-topo [title] dd small")?.textContent==="hoje já conta",
    aviso:!!document.querySelector("#rv-topo [role=alert]"),
    leituras:Object.entries(JSON.parse(localStorage["ped:cronograma:v2"]).marcas).filter(([,v])=>v.leitura).map(([d])=>d).sort()
  }));
  await estado(p);
  const dias=["2027-01-30","2027-01-31"];
  const completo={dias,sequencia:"2",hojeConta:true,aviso:false,leituras:dias};
  assert.deepEqual(await ler(),cota?{...completo,dias:dias.slice(0,1),sequencia:"1",hojeConta:false,aviso:true}:completo);
  await p.reload();
  await p.evaluate(js);
  await estado(p);
  assert.deepEqual(await ler(),completo);
  await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await estado(p);
  assert.deepEqual(await ler(),completo);
  console.log(cota?"recuperação após cota":"metas e leituras em duas abas","ok");
}
async function testarRetratos(contexto,p,url,js,evento){
  const chave="ped:revisao:retratos";
  const medir=async aba=>{
    await estado(aba);
    return aba.evaluate(chave=>{
      const dados=JSON.parse(localStorage[chave]);
      const grafico=document.querySelector('[aria-label^="Retratos da fila"]')?.closest("figure");
      const linhas=grafico?.querySelectorAll("tbody tr");
      return {n:dados.length,distintos:new Set(dados.map(o=>o.dia)).size,
        anterior:dados.at(-2)?.dia,ultimo:dados.at(-1),linhas:linhas?.length,
        pontos:grafico?.querySelectorAll('g[data-serie="0"] circle').length,
        legenda:grafico?.querySelector("figcaption")?.textContent.match(/\d+/g),
        aviso:!!document.querySelector("#rv-aprendizado [role=alert]")};
    },chave);
  };
  await p.evaluate(({chave,meia,dia,evento})=>{
    const n=evento==="limite"?180:2;
    localStorage[chave]=JSON.stringify(Array.from({length:n},(_,i)=>({
      dia:new Date(meia-(n+1-i)*dia).toISOString().slice(0,10),pendentes:5,vencidas:2
    })));
    if(evento.startsWith("cota")){
      const gravar=Storage.prototype.setItem;
      window.recuperar=()=>Storage.prototype.setItem=gravar;
      Storage.prototype.setItem=function(k,v){
        if(k===chave) throw new DOMException("Cota","QuotaExceededError");
        gravar.call(this,k,v);
      };
    }
  },{chave,meia,dia,evento});
  await p.evaluate(js);
  const antes=await medir(p);
  const quantidade=evento==="limite"?180:3;
  const cota=evento.startsWith("cota"),abas=evento==="abas"||evento==="cotaAbas";
  assert.equal(antes.n,cota?2:quantidade);
  assert.equal(antes.linhas,antes.n);
  assert.equal(antes.pontos,antes.n);
  assert.equal(antes.aviso,cota);
  if(evento==="cotaGrafico"){
    await p.clock.runFor(200);
    await p.evaluate(()=>{window.recuperar();window.dispatchEvent(new Event("focus"))});
  }else if(abas){
    const outra=await contexto.newPage();
    await outra.goto(url);
    await outra.evaluate(()=>window.reduzir=true);
    await outra.evaluate(js);
    const menor=await medir(outra);
    assert.equal(menor.ultimo.pendentes,2);
    assert.deepEqual(await medir(p),menor);
    await p.evaluate(()=>{window.recuperar?.();window.dispatchEvent(new Event("focus"))});
    await outra.close();
  }else{
    await p.locator('[aria-label^="Retratos da fila"]').press("ArrowLeft");
    assert.deepEqual((await medir(p)).legenda,["30","01","2027","2","5"]);
    await p.clock.setSystemTime(meia+2*dia+1000);
    await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
  }
  if(evento==="limite"){
    assert.deepEqual((await medir(p)).legenda,["30","01","2027","2","5"]);
    const alvo=p.locator('[aria-label^="Retratos da fila"]');
    await alvo.evaluate(el=>el.querySelector("svg").dispatchEvent(new MouseEvent("mouseout",{bubbles:true})));
    assert.equal((await medir(p)).legenda[0],"03");
    await alvo.press("Home");
    await alvo.press("End");
  }
  const depois=await medir(p);
  for(const campo of ["n","distintos","pontos","linhas"]) assert.equal(depois[campo],quantidade);
  assert.equal(depois.aviso,false);
  assert.equal(depois.anterior,evento==="limite"?"2027-01-31":"2027-01-30");
  assert.equal(depois.ultimo.pendentes,abas?2:3);
  assert.equal(depois.ultimo.dia,evento==="limite"?"2027-02-03":"2027-01-31");
  assert.equal(depois.legenda.at(-1),String(depois.ultimo.pendentes));
  await p.reload();
  if(abas) await p.evaluate(()=>window.reduzir=true);
  await p.evaluate(js);
  assert.deepEqual(await medir(p),depois);
  console.log(evento,quantidade,"dias conferidos");
}

async function testarSequencia(p,js){
  const chave="ped:revisao:dias-meta";
  const dias=Array.from({length:800},(_,i)=>new Date(meia-(i+2)*dia).toISOString().slice(0,10));
  const esperados=[...dias.slice(0,799).reverse(),"2027-01-31"];
  const medir=async()=>{
    await estado(p);
    return p.evaluate(chave=>({
      datas:JSON.parse(localStorage[chave]),
      sequencia:document.querySelector("#rv-topo [title] dd strong").textContent.match(/\d+/)[0]
    }),chave);
  };
  const perfis=[dias,[...dias.slice(0,799).reverse(),dias[0],"2027-02-29","x"]];
  for(const dados of perfis){
    await p.reload();
    await p.evaluate(({chave,dados})=>localStorage[chave]=JSON.stringify(dados),{chave,dados});
    await p.evaluate(js);
    assert.deepEqual(await medir(),{datas:esperados,sequencia:"800"});
  }
  await p.reload();
  await p.evaluate(js);
  assert.deepEqual(await medir(),{datas:esperados,sequencia:"800"});
  console.log("sequência de 800 dias conferida");
}

async function testarDatas(p,js,evento){
  const chave="ped:revisao:retratos";
  const registro=(dia,pendentes=4,vencidas=1)=>({dia,pendentes,vencidas});
  const anteriores=Array.from({length:180},(_,i)=>registro(new Date(meia-(i+2)*dia).toISOString().slice(0,10)));
  const dados=evento==="relogio"?[registro("2027-01-26"),registro("2027-01-30")]:
    evento==="invertida"||evento==="cotaOrdem"?anteriores:[
      registro("2027-01-30"),registro("2027-01-22"),registro("2027-01-30",7),
      registro("2027-01-22",-1),registro("2027-02-29"),registro("2027-01-23",2.5),
      registro("2027-01-24",1,2),registro("2027-01-25",null),registro("2027-01-31",3,0)
    ];
  await p.evaluate(({chave,dados,evento})=>{
    localStorage[chave]=JSON.stringify(dados);
    if(evento==="cotaOrdem"){
      const gravar=Storage.prototype.setItem;
      window.recuperar=()=>Storage.prototype.setItem=gravar;
      Storage.prototype.setItem=function(k,v){
        if(k===chave) throw new DOMException("Cota","QuotaExceededError");
        gravar.call(this,k,v);
      };
    }
  },{chave,dados,evento});
  await p.evaluate(js);
  await estado(p);
  const alvo=p.locator('[aria-label^="Retratos da fila"]');
  if(evento==="relogio"){
    await alvo.press("ArrowLeft");
    await p.clock.setSystemTime(meia-3*dia+60000);
    await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await estado(p);
  }
  const medir=()=>p.evaluate(chave=>{
    const grafico=document.querySelector('[aria-label^="Retratos da fila"]').closest("figure");
    const dias=Array.from(grafico.querySelectorAll("tbody th"),t=>t.textContent.split("/").reverse().join("-"));
    return {dias,pontos:grafico.querySelectorAll('g[data-serie="0"] circle').length,
      selecao:grafico.querySelector("figcaption b").textContent,
      salvos:JSON.parse(localStorage[chave]),aviso:!!document.querySelector("#rv-aprendizado [role=alert]")};
  },chave);
  if(evento==="cotaOrdem"){
    const recusado=await medir();
    assert.ok(recusado.aviso);
    assert.deepEqual(recusado.salvos,dados);
    assert.deepEqual(recusado.dias,anteriores.map(o=>o.dia).reverse());
    await p.evaluate(()=>{window.recuperar();window.dispatchEvent(new Event("focus"))});
    await estado(p);
  }
  const tela=await medir();
  const esperados=evento==="relogio"?["2027-01-26","2027-01-29","2027-01-30","2027-01-31"]:
    evento==="duplicada"?["2027-01-22","2027-01-30","2027-01-31"]:
    [...anteriores.slice(0,179).map(o=>o.dia).reverse(),"2027-01-31"];
  assert.deepEqual(tela.dias,esperados);
  assert.equal(tela.pontos,esperados.length);
  assert.deepEqual(tela.salvos.map(o=>o.dia),esperados);
  assert.equal(tela.aviso,false);
  if(evento==="duplicada") assert.deepEqual(tela.salvos.map(o=>o.pendentes),[4,7,3]);
  if(evento==="relogio") assert.equal(tela.selecao,"30/01/2027");
  await alvo.press("End");
  await estado(p);
  const fim=await medir();
  assert.equal(fim.selecao,"31/01/2027");
  await p.reload();
  await p.evaluate(js);
  await estado(p);
  assert.deepEqual(await medir(),fim);
  console.log(evento,esperados.length,"datas conferidas");
}

async function testarCalendario(p,js){
  await p.evaluate(js);
  const verificar=async (dia,atual=false)=>{
    await estado(p);
    const marcado=p.locator('.rv-cal__grade button[aria-pressed=true]');
    assert.equal(await marcado.count(),1);
    assert.equal(await marcado.isEnabled(),true);
    assert.equal(await marcado.getAttribute("aria-current"),atual?"date":null);
    const nome=new Date(dia+"T12:00:00Z").toLocaleDateString("pt-BR",{
      timeZone:"America/Sao_Paulo",weekday:"long",day:"numeric",month:"long"
    });
    assert.ok((await marcado.getAttribute("aria-label")).startsWith(nome));
    assert.ok((await p.locator(".rv-cal__data").textContent()).toLowerCase().startsWith(nome));
  };
  const clicar=seletor=>p.evaluate(s=>document.querySelector(s).click(),seletor);
  const mes='.rv-cal__nav .cd-segmentos button:last-child';
  const semana='.rv-cal__nav .cd-segmentos button:first-child';
  const hoje='.rv-cal__nav span button:nth-child(2)';
  const anterior='.rv-cal__nav span button:first-child';
  await verificar("2027-01-31",true);
  await p.clock.runFor(10400);
  await verificar("2027-02-01",true);
  await clicar(mes);
  // Sexta-feira, com a segunda da mesma semana no ano anterior.
  const atalho=p.locator(".rv-calor button:nth-last-child(32)");
  await p.emulateMedia({reducedMotion:"reduce"});
  for(const tecla of ["Enter","Space"]){
    await atalho.focus();
    await p.keyboard.press(tecla);
    await verificar("2027-01-01");
    assert.ok(await p.evaluate(()=>document.activeElement.matches('.rv-cal__grade button[aria-pressed=true]')));
    await p.keyboard.press("Tab");
    assert.equal(await p.evaluate(()=>document.activeElement.querySelector(".rv-cal__num")?.textContent),"2");
  }
  await clicar(semana);
  await verificar("2027-01-01");
  await clicar(mes);
  await p.clock.setSystemTime(meia+dia+100);
  await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await verificar("2027-01-01");
  await clicar(hoje);
  await verificar("2027-02-02",true);
  for(let i=0;i<6;i++) await clicar(anterior);
  await verificar("2026-08-04");
  await clicar(semana);
  await verificar("2026-08-04");
  assert.ok(await p.locator(anterior).isDisabled());
  await clicar(hoje);
  await verificar("2027-02-02",true);
  console.log("calendário semanal e mensal, histórico e limite inferior conferidos");
}

module.exports={pacote,estado,meia,dia};
if(require.main===module) (async()=>{
  const js=await pacote();
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
  try{
    const perfis=["relogio","invertida","duplicada","cotaOrdem"];
    for(const evento of ["calendario","sequencia",...perfis,"cotaGrafico","cotaAbas","abas","limite","dias","semEspaco","marca","abandono","cota","timer","visibilitychange","focus","pageshow","manual"]){
      const contexto=await b.newContext({timezoneId:evento==="timer"?"America/Sao_Paulo":"Asia/Tokyo",serviceWorkers:"block"});
      const p=await contexto.newPage();
      const erros=[];
      p.on("pageerror",e=>erros.push(e.name));
      const url="https://local.test/";
      await contexto.route("**/*",r=>r.request().url()===url?r.fulfill({contentType:"text/html",body:'<link rel="icon" href="data:,"><div id="app"></div>'}):r.abort());
      await p.clock.install({time:new Date(meia-60000)});
      await p.clock.pauseAt(new Date(meia-10000));
      await p.goto(url);
      if(evento==="calendario"||evento==="sequencia"||perfis.includes(evento)){
        if(evento==="calendario") await testarCalendario(p,js);
        else if(evento==="sequencia") await testarSequencia(p,js);
        else await testarDatas(p,js,evento);
        assert.deepEqual(erros,[]);
        await contexto.close();
        continue;
      }
      if(["cotaGrafico","cotaAbas","abas","limite"].includes(evento)){
        await testarRetratos(contexto,p,url,js,evento);
        assert.deepEqual(erros,[]);
        await contexto.close();
        continue;
      }
      if(evento==="dias"||evento==="semEspaco"){
        await metasEntreAbas(contexto,p,url,js,evento==="semEspaco");
        assert.deepEqual(erros,[]);
        await contexto.close();
        continue;
      }
      if(evento==="cota") await p.evaluate(()=>{
        const gravar=Storage.prototype.setItem;
        Storage.prototype.setItem=function(chave,valor){
          if(chave==="ped:cronograma:v2" && localStorage.getItem(chave)){
            Storage.prototype.setItem=gravar;
            throw new DOMException("Cota","QuotaExceededError");
          }
          gravar.call(this,chave,valor);
        };
      });
      await p.evaluate(js);
      const antes=await estado(p);
      if(evento==="cota"){
        assert.deepEqual(antes.metas,[]);
        assert.equal(await p.locator(".cg-nota--erro").count(),1);
      }
      assert.equal(antes.data,"31/01");
      assert.equal(antes.marcado,"31");
      assert.deepEqual(antes.progresso,["1","1"]);
      assert.equal(antes.cartoes,0);
      assert.deepEqual(antes.meta,["0","3"]);
      if(evento==="marca"||evento==="abandono"){
        const outra=await contexto.newPage();
        await outra.goto(url);
        if(evento==="marca"){
          await outra.evaluate(()=>{
            const e=JSON.parse(localStorage["ped:cronograma:v2"]);
            e.marcas["2027-01-31"].leitura=true;
            e.atualizadoEm++;
            localStorage["ped:cronograma:v2"]=JSON.stringify(e);
          });
        }else{
          await outra.evaluate(js);
          outra.on("dialog",d=>d.accept());
          await outra.evaluate(()=>Array.from(document.querySelectorAll(".cg-ajuste button")).find(b=>b.textContent==="abandonar").click());
        }
        await outra.close();
        await p.clock.runFor(10400);
        const tela=await estado(p);
        const marca=await p.evaluate(()=>JSON.parse(localStorage["ped:cronograma:v2"]).marcas["2027-01-31"]?.leitura);
        assert.deepEqual(erros,[]);
        if(evento==="marca"){
          assert.equal(marca,true);
          assert.equal(tela.hoje,"1");
          assert.deepEqual(tela.metas,[["2027-01-31",3],["2027-02-01",4]]);
        }else{
          assert.equal(tela.hoje,undefined);
          assert.deepEqual(tela.metas,[]);
          assert.equal(await p.evaluate(()=>localStorage.getItem("ped:ritmo:v1")),null);
        }
        console.log(evento,"preservado");
        await contexto.close();
        continue;
      }
      if(evento==="manual"){
        await p.evaluate(()=>{
          document.querySelector(".cg-mes__troca").click();
        });
        await estado(p);
        await p.evaluate(()=>document.querySelector(".cg-dia--hoje").closest("li").previousElementSibling.querySelector("button").click());
        assert.equal((await estado(p)).marcado,"30");
      }
      if(evento==="timer"||evento==="manual") await p.clock.runFor(10400);
      else{
        await p.clock.setSystemTime(meia+(evento==="focus"||evento==="cota"?0:2*dia)+500);
        await p.evaluate(nome=>{
          if(nome==="visibilitychange") document.dispatchEvent(new Event(nome));
          else window.dispatchEvent(nome==="pageshow"?new PageTransitionEvent(nome,{persisted:true}):new Event(nome));
        },evento==="cota"?"focus":evento);
      }
      let depois=await estado(p);
      const longa=evento==="visibilitychange"||evento==="pageshow";
      assert.equal(depois.data,longa?"03/02":"01/02");
      assert.deepEqual(depois.progresso,["0",longa?"2":"1"]);
      assert.equal(depois.cartoes,1);
      assert.deepEqual(depois.meta,["0",longa?"5":"4"]);
      assert.deepEqual(depois.metas,[["2027-01-31",3],[longa?"2027-02-03":"2027-02-01",longa?5:4]]);
      if(evento==="manual"){
        assert.equal(depois.marcado,"30");
        await p.evaluate(()=>document.querySelector(".cg-mini[aria-label]+.cg-mini").click());
        depois=await estado(p);
      }
      assert.ok(depois.atual);
      if(evento==="timer"){
        await p.clock.fastForward(dia-10600);
        await p.clock.runFor(10500);
        depois=await estado(p);
        assert.equal(depois.data,"02/02");
        assert.equal(depois.marcado,"2");
        assert.deepEqual(depois.progresso,["0","2"]);
      }
      await p.reload();
      await p.evaluate(js);
      const recarga=await estado(p);
      assert.deepEqual(erros,[]);
      assert.deepEqual(depois,recarga);
      console.log(evento,recarga.data,recarga.progresso,recarga.meta);
      await contexto.close();
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
