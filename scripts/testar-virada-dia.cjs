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
(async()=>{
  const js=await pacote();
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
  try{
    for(const evento of ["dias","semEspaco","marca","abandono","cota","timer","visibilitychange","focus","pageshow","manual"]){
      const contexto=await b.newContext({timezoneId:evento==="timer"?"America/Sao_Paulo":"Asia/Tokyo",serviceWorkers:"block"});
      const p=await contexto.newPage();
      const erros=[];
      p.on("pageerror",e=>erros.push(e.name));
      const url="https://local.test/";
      await contexto.route("**/*",r=>r.request().url()===url?r.fulfill({contentType:"text/html",body:'<link rel="icon" href="data:,"><div id="app"></div>'}):r.abort());
      await p.clock.install({time:new Date(meia-60000)});
      await p.clock.pauseAt(new Date(meia-10000));
      await p.goto(url);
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
