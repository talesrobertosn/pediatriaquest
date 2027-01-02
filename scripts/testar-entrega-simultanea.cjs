// Rodar da raiz com Playwright e Chrome locais. Sem rede, conta ou acervo.
// Exercita os efeitos de Caderno e o histórico reais. Substitui o conteúdo
// da sessão por IDs e o lote a registrar por um único marcador de tempo.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),esbuild=require('esbuild')
const raiz=process.cwd()+'/src/treino'
const s=fs.readFileSync(raiz+'/Sessao.tsx','utf8')
function trecho(a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)}
const parte=s.slice(0,s.indexOf("  // Ao responder a última")).replace(/import .*from "\.\/(niveis|cota|nome)";|import .*from "\.\.\/componentes\/Cota";|import "\.\/sessao.css";/g,"")
const treinar=fs.readFileSync(raiz+'/../paginas/Treinar.tsx','utf8')
const salvar=treinar.slice(treinar.indexOf('  function salvar('),treinar.indexOf('  const favoritar='))
const app=`import{createRoot}from"react-dom/client";
const usarNome=()=>"",usarCota=()=>null,fechado=()=>false,acessoCompleto=()=>true
let agoraFake=100000, escondida=false
if(location.pathname==="/s"){
 Date.now=()=>100000+Number(localStorage.now||0)*1000
 window.docZ=crypto.randomUUID()
 window.onpageshow=e=>window.restaurou=e.persisted
}else{
 Date.now=()=>agoraFake
 Object.defineProperty(document,"visibilityState",{get:()=>escondida?"hidden":"visible"})
}
window.t=(v,h)=>{agoraFake=100000+v*1000;if(h!==undefined){escondida=h;document.dispatchEvent(new Event("visibilitychange"))}}
// Um ID positivo fictício pode cancelar o timeout real da fila via clearInterval.
window.setInterval=(fn,ms)=>{if(ms===500)window.tick=fn;return -1}
import {selecionarEstudo,chaveSessoes} from "./historico"
const chaveZ="a".repeat(36)
selecionarEstudo("Z")
localStorage[chaveSessoes]=JSON.stringify([{chave:chaveZ,titulo:"Z",modo:"simulado",ids:["z:1","z:2"],inicio:100000}])
import {acrescentar,gravar,lerDados,chaveDados} from "./historico"
let dados=lerDados(),falhaLocal=false
const avisar=v=>falhaLocal=v, atualizar=v=>dados=v,vigente=()=>true,soLer=false
${salvar}
const contar=${treinar.match(/registrar=\{(.+?)\} favoritar/)[1]}
import {progresso} from "./historico"
window.fimLista=()=>progresso({chave:chaveZ}).fim
window.ler=()=>lerDados().historico
window.preparar=()=>gravar(chaveDados,acrescentar(lerDados(),[{id:"z:0",data:1,segundos:7}]))
const orig=Storage.prototype.setItem
Storage.prototype.setItem=function(k,v){
 // Congele o estado no recibo. Recuse também a reversão ou a limpeza.
 if(window.recusaPausa&&k===api.armazenamento){
   window.recusadas=(window.recusadas||0)+1
   throw new DOMException("Z","QuotaExceededError")
 }
 if(window.bloquear&&k===chaveDados||window.cortou&&k===api.armazenamento)throw new DOMException("Z","QuotaExceededError")
 if(window.armado&&k===api.armazenamento&&JSON.parse(v).recibo)window.cortou=true
 return orig.call(this,k,v)
}
${parte.replace(/const lote=pendentes[^;]+;/,'const lote=[{id:"z:1",data,segundos:novo.itens[q.id]?.tempo/1000}];')}
 const voltarPara=null,veioDoResumo=false
 window.api={estado,armazenamento,concluir,ir,pausar,erro}
 if(estado.fim)window.viuFim=true
 return <div className="ped-sessao">
 ${s.split("\n").find(x=>x.includes('aria-label={voltarPara?')).replace('<ArrowLeft/>','')}
 ${trecho('    {!pausada&&(falhaEntrega||erro)', '    <div className={lateral')}
 {pausada&&<>
 ${trecho('        {erro&&<p className="ped-pausa-local"', '        </div>').replace('<Play/>','')}
 </div></>}
 <div style={{height:1700}}/>
 </div>
}
const root=createRoot(document.body)
function montar(){root.render(<Caderno sair={()=>root.render(<button id="volta" onClick={montar}>Z</button>)} questoes={[{id:"z:1",prova:{}},{id:"z:2",prova:{}}]} dados={{historico:[]}} modo="simulado" chave={chaveZ} registrar={contar} titulo="Z" minutos={1} soLer={false}/>)};montar()`
const js=esbuild.buildSync({stdin:{contents:app,resolveDir:raiz,loader:'tsx'},loader:{'.webp':'empty','.png':'empty','.css':'empty'},bundle:true,write:false,jsx:'automatic',define:{"import.meta.env":"{}",'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text
;(async()=>{
const http=require("node:http")
for(const cache of [true,false]){
 const server=http.createServer((req,res)=>{
  if(req.url==="/z.js"){res.setHeader("Content-Type","text/javascript");res.end(js);return}
  res.setHeader("Content-Type","text/html");res.end('<!doctype html><body>'+(req.url==='/s'?'<script src="/z.js"></script>':'X')+'</body>')
 })
 await new Promise(ok=>server.listen(0,"127.0.0.1",ok))
 const base="http://127.0.0.1:"+server.address().port
 const b=await chromium.launch({ignoreDefaultArgs:cache?["--disable-back-forward-cache"]:[],executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
if(cache)for(const ms of [59999,60000,60001])for(const evento of ["normal","perdido","imediato"]){
 const recusa=evento!=="normal"
 const c=await b.newContext({serviceWorkers:"block"})
 try{
   c.setDefaultTimeout(4000)
   if(recusa)await c.addInitScript(()=>window.addEventListener("storage",e=>e.isTrusted&&e.stopImmediatePropagation(),true))
   const abrir=async()=>{
     const a=await c.newPage()
     await a.goto(base+"/s")
     await a.waitForFunction(()=>!!window.tick||window.api?.estado.fim||window.api?.estado.pausada)
     return a
   }
   const p=await abrir(),q=await abrir()
   await p.evaluate(ms=>{preparar();localStorage.now=ms/1000;api.ir(1)},ms)
   await q.evaluate(evento=>{
     window.recusaPausa=evento!=="normal"
     if(evento==="imediato")window.dispatchEvent(new StorageEvent("storage",{
       key:api.armazenamento,newValue:localStorage[api.armazenamento]
     }))
     api.pausar()
   },evento)
   if(ms<60000){
     await q.waitForFunction(()=>api.estado.pausada)
     if(recusa){
       await q.evaluate(()=>window.recusaPausa=false)
       await q.getByRole("button",{name:"Tentar salvar a pausa"}).press("Enter")
     }
     await q.waitForFunction(()=>!api.erro)
     assert.deepEqual(await q.evaluate(()=>{
       const e=JSON.parse(localStorage[api.armazenamento])
       return [e.pos,e.pausada,e.limite-e.decorrido]
     }),[1,true,1])
     await q.evaluate(()=>{localStorage.now=90;api.pausar()})
     await q.waitForFunction(()=>!api.estado.pausada)
     await q.evaluate(()=>{localStorage.now=90.001;window.tick()})
     await q.waitForFunction(()=>api.estado.fim)
   }else await p.waitForFunction(()=>api.estado.fim)
   const nova=await abrir()
   assert.deepEqual(await nova.evaluate(()=>[api.estado.pos,api.estado.fim,api.estado.decorrido,
     api.estado.itens["z:1"].tempo,api.estado.itens["z:2"]?.tempo??0,ler().length]),
     ms<60000?[1,true,60000,59999,1,2]:[0,true,60000,60000,0,2])
   console.log("Posição no prazo aprovada",{ms,evento})
 }finally{await c.close()}
}
if(cache)for(const caso of ["fila","recusa","retomada"]){
 const recusa=caso==="recusa"
 const c=await b.newContext({serviceWorkers:"block"})
 try{
   c.setDefaultTimeout(4000)
   const abrir=async()=>{
     const a=await c.newPage()
     await a.goto(base+"/s")
     await a.waitForFunction(()=>!!window.tick||window.api?.estado.fim||window.api?.estado.pausada)
     return a
   }
   const origem=await abrir()
   await origem.evaluate(()=>{preparar();localStorage.now=10;api.ir(1)})
   await origem.waitForFunction(()=>api.estado.pos===1)
   await origem.evaluate(()=>{localStorage.now=50;window.armado=window.bloquear=true;api.concluir()})
   await origem.waitForFunction(()=>window.cortou)
   const chave=await origem.evaluate(()=>api.armazenamento)
   await origem.close()
   const fila=await c.newPage()
   await fila.goto(base+"/x")
   await fila.evaluate(k=>{navigator.locks.request("ped:entrega:"+k,()=>new Promise(ok=>window.soltar=ok))},chave)
   await fila.waitForFunction(()=>!!window.soltar)
   const abas=[await abrir(),await abrir()]
   await fila.evaluate(()=>localStorage.now=52)
   await Promise.all(abas.map(a=>a.evaluate(v=>{window.recusaPausa=v;api.pausar()},recusa)))
   for(const a of abas)await a.locator(".ped-pausa-local").waitFor()
   if(caso==="retomada"){
     // A segunda aba retomou antes que a primeira pudesse salvar a pausa.
     await fila.evaluate(()=>localStorage.now=90)
     await abas[1].getByRole("button",{name:"Retomar sessão"}).press("Enter")
     await abas[1].waitForFunction(()=>!api.estado.pausada)
   }
   await fila.evaluate(()=>soltar())
   await fila.waitForFunction(async()=>{
     const {held,pending}=await navigator.locks.query()
     return !held.length&&!pending.length
   })
   if(recusa){
     // Confirme que a recuperação e a pausa foram recusadas em cada aba.
     for(const aba of abas)await aba.waitForFunction(()=>window.recusadas>=2)
     await abas[0].evaluate(()=>window.recusaPausa=false)
     await abas[0].getByRole("button",{name:"Tentar salvar a pausa"}).press("Enter")
     await abas[0].waitForFunction(()=>!api.erro)
     assert.equal(await abas[0].evaluate(()=>document.activeElement.textContent),"Retomar sessão")
   }
   for(const a of abas){
     await a.waitForFunction(pausada=>api.estado.pausada===pausada&&!api.erro,caso!=="retomada")
     await a.close()
   }
   await fila.evaluate(()=>localStorage.now=90)
   const r=await abrir()
   assert.deepEqual(await r.evaluate(()=>[api.estado.pos,api.estado.pausada,api.estado.decorrido]),[1,caso!=="retomada",52000])
   if(caso!=="retomada")await r.evaluate(()=>api.pausar())
   await r.waitForFunction(()=>!api.estado.pausada)
   const outra=await abrir()
   await fila.evaluate(()=>localStorage.now=93)
   await Promise.all([r,outra].map(a=>a.evaluate(()=>api.concluir())))
   await r.waitForFunction(()=>api.estado.fim)
   const fim=await abrir()
   assert.deepEqual(await fim.evaluate(()=>[api.estado.pos,api.estado.fim,api.estado.decorrido,ler().map(t=>t.segundos)]),[1,true,55000,[7,45]])
   console.log("Pausa na recuperação aprovada",caso)
 }finally{await c.close()}
}
 for(const etapa of ["antes","depois","terceira","prazo"])for(const dir of ["goBack","goForward"]){
 const antes=etapa!=="depois"
 const c=await b.newContext({serviceWorkers:"block",viewport:{width:390,height:844}})
 const p=await c.newPage(),q=await c.newPage()
 c.setDefaultTimeout(3000)
 const medir=()=>p.evaluate(()=>{
   const {pos,fim,decorrido,itens}=api.estado
   return [pos,fim,decorrido,itens["z:1"]?.tempo,itens["z:2"]?.tempo,ler().map(t=>t.segundos)]
 })
 await p.goto(base+"/x");await p.goto(base+"/s")
 await p.waitForFunction(()=>!!window.api)
 const id=await p.evaluate(()=>docZ)

 await p.evaluate(()=>{preparar();localStorage.now=5})
 if(dir==="goBack")await p.goto(base+"/x")
 else await p.goBack({waitUntil:"commit",timeout:1600}).catch(e=>{if(e.name!=="TimeoutError")throw e})
 await p.waitForFunction(()=>location.pathname==="/x")
 await q.goto(base+"/s");await q.waitForFunction(()=>!!window.api)

 await q.evaluate(()=>{localStorage.now=10;api.ir(1)})
 await q.waitForFunction(()=>api.estado.pos===1)
 await q.evaluate(antes=>{localStorage.now=50;window.armado=true;window.bloquear=antes;api.concluir()},antes)
 await q.waitForFunction(()=>window.cortou)
 await q.close()
 if(etapa==="terceira"){
   const r=await c.newPage()
   await r.goto(base+"/s")
   await r.waitForFunction(()=>window.api&&!JSON.parse(localStorage[api.armazenamento]).fim)
   await r.close()
 }
 if(etapa==="prazo")await p.evaluate(()=>localStorage.now=80)
 await p[dir]({waitUntil:"commit",timeout:1600}).catch(e=>{if(e.name!=="TimeoutError")throw e})
 await p.waitForFunction(()=>location.pathname==="/s"&&!!window.api);await p.waitForTimeout(350)

 assert.deepEqual(await p.evaluate(i=>[docZ===i,restaurou],id),[cache,cache])
 const entregue=[1,true,etapa==="prazo"?60000:50000,10000,40000,[7,40]]
 const repetir=antes&&etapa!=="prazo"
 assert.deepEqual(await medir(),repetir?[1,false,50000,10000,40000,[7]]:entregue)
 if(etapa==="terceira")await p.evaluate(()=>api.concluir())
 else if(repetir)await p.locator('[role=alert] button').press('Enter')
 await p.waitForFunction(()=>api.estado.fim)
 assert.deepEqual(await medir(),entregue)
 await p.reload()
 await p.waitForFunction(()=>!!window.api)
 assert.deepEqual(await medir(),entregue)
 console.log("Retorno aprovado",{cache,etapa,dir})
 await c.close()
 }
 }finally{await b.close();server.close()}
}
const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
try{
for(const etapa of ["antes","depois","recusa","semLocks","prazo"]){
 const c=await b.newContext({serviceWorkers:"block",viewport:{width:390,height:844}})
 try{
 await c.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}))
 if(etapa==="semLocks")await c.addInitScript(()=>Object.defineProperty(navigator,"locks",{value:undefined}))
 const abrir=async()=>{
 const a=await c.newPage();await a.goto("http://localhost:5199/")
 await a.evaluate(()=>{window.eventos=0;window.addEventListener("ped:alteracao",()=>window.eventos++)})
 if(etapa==="recusa")await a.evaluate(()=>{
   const original=Storage.prototype.setItem
   Storage.prototype.setItem=function(k,v){
     if(!window.livre&&v.includes('"fim":false'))throw new DOMException("Z","QuotaExceededError")
     return original.call(this,k,v)
   }
 })
 await a.addScriptTag({content:js});await a.waitForFunction(()=>!!window.tick||window.api?.estado.fim,null,{timeout:4000})
 return a}
 const p=await abrir(),q=await c.newPage();await q.goto('http://localhost:5199/')
 const confirmado=etapa==="depois"
 await p.evaluate(()=>{window.preparar();return api.armazenamento})

 await p.evaluate(prazo=>{
   window.livre=true
   const escrever=Storage.prototype.setItem
   Storage.prototype.setItem=function(k,v){
     escrever.call(this,k,v)
     if(k===api.armazenamento&&JSON.parse(v).recibo)window.corte={...localStorage}
   }
   t(prazo?60:50);api.concluir()
 },etapa==="prazo")
 await p.waitForFunction(()=>api.estado.fim)
 const copia=await p.evaluate(ok=>ok?{...localStorage,[api.armazenamento]:corte[api.armazenamento]}:corte,confirmado)
 await p.close()
 await q.evaluate(o=>Object.assign(localStorage,o),copia)

 const abas=await Promise.all([abrir(),abrir()])
 if(etapa==="prazo"){
   for(const aba of abas)await aba.waitForFunction(()=>api.estado.fim,null,{timeout:4000})
 }else for(const aba of abas){
   assert.deepEqual(await aba.evaluate(()=>[fimLista(),api.estado.fim,api.estado.decorrido,ler().map(t=>t.segundos)]),
     [confirmado,confirmado,50000,confirmado?[7,50]:[7]])
 }
 if(!confirmado&&etapa!=="prazo"){
   await Promise.all(abas.map(async aba=>{
     await aba.evaluate(()=>{window.livre=true;t(50)})
     const botao=aba.locator('[role=alert] button')
     if(await botao.count())await botao.focus()
   }))
   if(etapa==="recusa")for(const aba of abas)assert.equal(await aba.locator('[role=alert] button').count(),1)
   await Promise.all(abas.map(async a=>await a.locator('[role=alert] button').count()
     ?a.keyboard.press('Enter'):a.evaluate(()=>api.concluir())))
   for(const aba of abas)await aba.waitForFunction(()=>api.estado.fim,null,{timeout:4000})
 }
 const nova=await abrir()
 assert.deepEqual(await nova.evaluate(()=>[fimLista(),api.estado.fim,api.estado.decorrido,ler().map(t=>t.segundos)]),
   etapa==="prazo"?[true,true,60000,[7,60]]:[true,true,50000,[7,50]])
 console.log("Interrupção aprovada",etapa)
 }finally{await c.close()}
}
for(const etapa of ["controle","sessao","historico","isolada","provisoria","semFila","dupla","recusaUma","recusaAmbas"])for(const semAviso of [false,true])for(const manual of [false,true]){
 const semLocks=["provisoria","dupla","recusaUma","recusaAmbas"].includes(etapa)
 if(etapa==="semFila"&&semAviso)continue
 if(etapa==="isolada"&&(semAviso||manual))continue
 if(etapa==="provisoria"&&(!semAviso||manual))continue
 const falha=etapa!=="controle"
 const c=await b.newContext({serviceWorkers:"block"})
 await c.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}))
 const abrir=async()=>{
 const p=await c.newPage();await p.goto("http://localhost:5199/")
 if(semLocks||etapa==="semFila"&&(!manual||c.pages().length>1))await p.evaluate(()=>Object.defineProperty(navigator,"locks",{value:undefined}))
 if(semAviso)await p.evaluate(()=>window.addEventListener("storage",e=>e.stopImmediatePropagation(),true))
 await p.addScriptTag({content:js});await p.waitForFunction(()=>!!window.tick||window.api?.estado.fim,null,{timeout:2500})
 return p}
 const p=await abrir()
 if(etapa==="provisoria"){
   // A leitura seguinte já vê a reversão, mas o aviso storage não chegou.
   await p.evaluate(()=>{
     preparar()
     window.bloquear=true
     const ler=Storage.prototype.getItem
     Storage.prototype.getItem=function(k){
       const v=ler.call(this,k)
       if(k!==api.armazenamento)return v
       Storage.prototype.getItem=ler
       window.provisorio=true
       return JSON.stringify({...JSON.parse(v),fim:true,recibo:{id:"z:1",data:159999,pendentes:[]}})
     }
     t(60);window.tick()
   })
   await p.locator('[role=alert] button').waitFor({timeout:4000})
   assert.deepEqual(await p.evaluate(()=>[window.provisorio,api.estado.fim,ler().length]),[true,false,1])
   await p.evaluate(()=>window.bloquear=false)
   await p.locator('[role=alert] button').press("Enter")
   await p.waitForFunction(()=>api.estado.fim)
   assert.deepEqual(await (await abrir()).evaluate(()=>ler().map(t=>t.segundos)),[7,60])
   console.log("Recibo transitório sem aviso aprovado")
   await c.close()
   continue
 }
 if(etapa==="isolada"){
   // Só o histórico é recusado. Sem outra aba, a tentativa seguinte deve
   // ler de novo o registro preexistente e conservar seu tempo.
   await p.evaluate(()=>{window.preparar();window.bloquear=true;window.t(60);window.tick()})
   await p.locator('[role=alert] button').waitFor({timeout:3000})
   assert.deepEqual(await p.evaluate(()=>[
     api.estado.fim,JSON.parse(localStorage[api.armazenamento]).fim,JSON.parse(localStorage[api.armazenamento]).decorrido,ler().map(t=>t.segundos)
   ]),[false,false,60000,[7]])
   await p.evaluate(()=>window.bloquear=false)
   await p.keyboard.press("Enter")
   await p.waitForFunction(()=>api.estado.fim,null,{timeout:3000})
   const reaberta=await abrir()
   assert.deepEqual(await reaberta.evaluate(()=>ler().map(t=>t.segundos)),[7,60])
   await c.close()
   console.log("Recusa isolada e recuperação aprovadas")
   continue
 }
 const q=await abrir()
 if(semLocks){
   const abas=[p,q]
   await p.evaluate(()=>window.preparar())
   await Promise.all(abas.map((a,i)=>a.evaluate(bloquear=>{
     window.bloquear=bloquear
     window.eventos=0
     window.addEventListener("ped:alteracao",()=>window.eventos++)
   },etapa==="recusaAmbas"||etapa==="recusaUma"&&i===0)))
   // Dispare as duas escritoras sem esperar a primeira concluir.
   await Promise.all(abas.map((a,i)=>a.evaluate(m=>{
     window.t(m?59.999:60)
     if(m)api.concluir();else window.tick()
   },i===0?manual:!manual)))
   if(etapa==="recusaAmbas"){
     for(const a of abas)await a.locator('[role=alert] button').waitFor({timeout:5000})
     assert.deepEqual(await p.evaluate(()=>ler().map(t=>t.segundos)),[7])
     await Promise.all(abas.map(a=>a.evaluate(()=>{
       window.bloquear=false
       document.querySelector('[role=alert] button').click()
     })))
   }
   // A aba com recusa pode permanecer no aviso se perder o evento storage.
   for(const a of abas)await a.waitForFunction(()=>api.estado.fim||
     (document.querySelector('[role=alert] button')&&JSON.parse(localStorage[api.armazenamento]).fim),
     null,{timeout:5000})
   const reaberta=await abrir()
   const [fim,ms,tempo,historico]=await reaberta.evaluate(()=>[
     api.estado.fim,api.estado.decorrido,api.estado.itens["z:1"].tempo,ler().map(t=>t.segundos)
   ])
   assert.ok(fim&&[59999,60000].includes(ms))
   assert.equal(ms,tempo)
   assert.deepEqual(historico,[7,ms/1000])
   assert.equal(await p.evaluate(()=>eventos)+await q.evaluate(()=>eventos),1)
   console.log({etapa,manual,semAviso},ms)
   await c.close()
   continue
 }
 if(etapa==="semFila"){
   await p.evaluate(m=>{
     window.bloquear=true
     window.t(m?50:60)
     if(m)api.concluir();else window.tick()
   },manual)
   await p.locator('[role=alert] button').waitFor({timeout:3000})
   await q.waitForTimeout(150)
   assert.deepEqual(await q.evaluate(()=>[!!window.viuFim,ler().length]),[false,0])
   await p.evaluate(()=>window.bloquear=false)
   await p.keyboard.press("Enter")
   await q.waitForFunction(()=>api.estado.fim,null,{timeout:3000})
   assert.equal(await q.evaluate(()=>ler().length),1)
   console.log("Observação sem Web Locks aprovada",{manual})
   await c.close()
   continue
 }
 await p.evaluate(etapa=>{
 window.bloquear=etapa==="historico"
 const save=Storage.prototype.setItem
 Storage.prototype.setItem=function(k,v){if(etapa==="sessao"&&!window.recuperada&&k===api.armazenamento&&JSON.parse(v).fim)throw new DOMException("Z","QuotaExceededError");return save.call(this,k,v)}
 navigator.locks.request("ped:entrega:"+api.armazenamento,()=>new Promise(ok=>window.soltar=ok))
 },etapa)
 await p.waitForFunction(()=>!!window.soltar)
 for(const [a,m] of [[p,manual],[q,!manual]]){
 await a.evaluate(m=>{window.t(m?59.999:60);if(m)api.concluir();else window.tick()},m)
 await a.waitForFunction(async n=>(await navigator.locks.query()).pending.length===n,a===p?1:2,{timeout:3000})
 }
 await p.evaluate(()=>soltar())
 await p.waitForFunction(()=>JSON.parse(localStorage[api.armazenamento]).fim,null,{timeout:3000})
 if(falha&&semAviso){
   await p.evaluate(()=>{window.bloquear=false;window.recuperada=true})
   await p.locator('[role=alert] button').click({timeout:3000})
 }
 await p.waitForFunction(()=>api.estado.fim,null,{timeout:3000})
 // Aguarde também a segunda operação antes de contar o histórico.
 await p.waitForFunction(async()=>{
   const {held,pending}=await navigator.locks.query()
   return !held.length&&!pending.length
 },null,{timeout:3000})
 const ms=manual!==falha?59999:60000
 const resultado=await p.evaluate(()=>{
   const e=JSON.parse(localStorage[api.armazenamento])
   return [e.decorrido,e.itens["z:1"].tempo,ler().map(x=>x.segundos)]
 })
 assert.deepEqual(resultado,[ms,ms,[ms/1000]])
 console.log({etapa,semAviso,manual},resultado)
 const terceira=await abrir()
 assert.deepEqual(await terceira.evaluate(()=>[api.estado.fim,ler().length]),[true,1])
 await c.close()
}
// Sem Web Locks, segure apenas o retorno da abertura, sem alterar o banco.
// A operação antiga deve expirar e ignorar até um retorno tardio de sucesso.
for(const caso of ["espera","recusa","observadora"]){
 const c=await b.newContext({serviceWorkers:"block"})
 await c.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}))
 const abrir=async()=>{
   const a=await c.newPage()
   await a.goto("http://localhost:5199/")
   await a.addScriptTag({content:js})
   await a.waitForFunction(()=>!!window.tick||window.api?.estado.fim)
   return a
 }
 const p=await abrir()
 await p.evaluate(caso=>{
   window.preparar()
   Object.defineProperty(navigator,"locks",{value:undefined})
   if(caso==="recusa"){
     IDBDatabase.prototype.transaction=()=>{throw new DOMException("Z","QuotaExceededError")}
   }else{
     const original=indexedDB.open.bind(indexedDB)
     indexedDB.open=(...args)=>{
       const pedido={}
       window.liberar=()=>{
         indexedDB.open=original
         const real=original(...args)
         for(const evento of ["onupgradeneeded","onsuccess","onerror"]){
           real[evento]=e=>{pedido.result=real.result;pedido[evento]?.(e)}
         }
       }
       return pedido
     }
   }
 },caso)
 const origem=caso==="observadora"?await abrir():p
 await origem.evaluate(()=>{window.t(60);window.tick()})
 if(caso==="espera"){
   const repetir=p.locator('[role=alert] button')
   await repetir.waitFor({timeout:8000})
   await p.evaluate(()=>window.liberar())
   await p.waitForTimeout(200)
   assert.deepEqual(await p.evaluate(()=>[api.estado.fim,ler().length]),[false,1])
   await repetir.click()
 }
 await p.waitForFunction(()=>api.estado.fim,null,{timeout:3000})
 assert.equal(await p.getByRole("alert").count(),0)
 const nova=await abrir()
 assert.deepEqual(await nova.evaluate(()=>[api.estado.fim,api.estado.decorrido,ler().map(t=>t.segundos)]),[true,60000,[7,60]])
 console.log(caso,"aprovado")
 await c.close()
}
// Uma aba distinta mantém a chave ocupada além do tempo de espera.
await Promise.all([false,true].flatMap(prazo=>[false,true].map(async sair=>{
 const c=await b.newContext({serviceWorkers:"block",viewport:{width:390,height:844}})
 try{
 await c.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}))
 const abrir=async()=>{
 const a=await c.newPage();await a.goto("http://localhost:5199/")
 await a.evaluate(()=>{window.eventos=0;window.addEventListener("ped:alteracao",()=>window.eventos++)})
 await a.addScriptTag({content:js});await a.waitForFunction(()=>!!window.tick||window.api?.estado.fim,null,{timeout:4000})
 return a}
 const p=await abrir(),q=await c.newPage();await q.goto('http://localhost:5199/')
 const chave=await p.evaluate(()=>{window.preparar();return api.armazenamento})
 await q.evaluate(k=>{navigator.locks.request('ped:entrega:'+k,()=>new Promise(ok=>window.soltar=ok))},chave)
 await q.waitForFunction(()=>!!window.soltar)
 await p.evaluate(v=>{window.t(v?60:50);if(v)window.tick();else api.concluir()},prazo)
 await p.waitForFunction(async()=>(await navigator.locks.query()).pending.length===1)
 const medir=()=>p.evaluate(async()=>[api.estado.fim,ler().map(t=>t.segundos),eventos,!!document.querySelector('[role=alert] button'),(await navigator.locks.query()).pending.length])
 const repetir=p.locator('[role=alert] button')
 await repetir.waitFor({timeout:8500})
 assert.deepEqual(await medir(),[false,[7],0,true,0])
 assert.ok(await repetir.evaluate(e=>e===document.activeElement))
 if(sair){
 const botao=p.getByRole("button",{name:"Sair da sessão"})
 await botao.focus();await p.keyboard.press("Enter")
 await p.locator("#volta").waitFor({timeout:2000})
 await p.locator("#volta").press("Enter")
 await botao.waitFor({timeout:2000})
 await p.waitForTimeout(150)
 }
 // A reabertura após o prazo agenda uma nova entrega. A antiga já saiu.
 if(sair&&prazo)await p.waitForFunction(async()=>(await navigator.locks.query()).pending.length===1)
 assert.equal((await medir())[4],sair&&prazo?1:0)
 await q.evaluate(()=>soltar())
 await p.waitForTimeout(220)
 const liberada=await medir()
 if(!(sair&&prazo)){
 assert.equal(liberada[0],false)
 if(liberada[3])await p.locator('[role=alert] button').click()
 else await p.evaluate(()=>api.concluir())
 }
 await p.waitForFunction(()=>api.estado.fim,null,{timeout:3000})
 const nova=await abrir()
 const final=await nova.evaluate(()=>[api.estado.fim,api.estado.decorrido,api.estado.itens['z:1']?.tempo,ler().map(t=>t.segundos)])
 const ms=prazo?60000:50000
 assert.deepEqual(final,[true,ms,ms,[7,ms/1000]])
 assert.equal(await p.evaluate(()=>eventos),1)
 console.log("Espera nativa aprovada",{prazo,sair})
 }finally{await c.close()}
})))
}finally{await b.close()}})().catch(e=>{console.error(e.message.slice(0,220));process.exitCode=1})
