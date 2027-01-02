// Rodar da raiz com Playwright e Chrome locais. Sem rede, conta ou acervo.
// Exercita os efeitos de Caderno e o histórico reais. Substitui o conteúdo
// da sessão por IDs e o lote a registrar por um único marcador de tempo.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),esbuild=require('esbuild')
const raiz=process.cwd()+'/src/treino'
const s=fs.readFileSync(raiz+'/Sessao.tsx','utf8')
function trecho(a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)}
const parte=s.slice(0,s.indexOf("  // Ao responder a última")).replace(/import .*from "\.\/(niveis|cota|nome)";|import .*from "\.\.\/componentes\/Cota";|import "\.\/sessao.css";/g,"")
const app=`import{createRoot}from"react-dom/client";
const usarNome=()=>"",usarCota=()=>null,fechado=()=>false,acessoCompleto=()=>true
let agoraFake=100000, escondida=false
Date.now=()=>agoraFake
Object.defineProperty(document,"visibilityState",{get:()=>escondida?"hidden":"visible"})
window.t=(v,h)=>{agoraFake=100000+v*1000;if(h!==undefined){escondida=h;document.dispatchEvent(new Event("visibilitychange"))}}
window.setInterval=(fn,ms)=>{if(ms===500)window.tick=fn;return 1}
import {selecionarEstudo,chaveSessoes} from "./historico"
const chaveZ="a".repeat(36)
selecionarEstudo("Z")
localStorage[chaveSessoes]=JSON.stringify([{chave:chaveZ,titulo:"Z",modo:"simulado",ids:["z:1","z:2"],inicio:100000}])
import {acrescentar} from "./historico"
function contar(lote){
 const dados=acrescentar({historico:JSON.parse(localStorage.h||"[]")},lote)
 localStorage.h=JSON.stringify(dados.historico)
}
${parte.replace(/const lote=pendentes[^;]+;/,'const lote=[{id:"z:1",data,segundos:novo.itens[q.id]?.tempo/1000}];')}
 window.api={estado,armazenamento,concluir}
 return <div className="ped-sessao">
 ${trecho('    {!pausada&&(falhaEntrega||erro)', '    <div className={lateral')}
 <div style={{height:1700}}/>
 </div>
}
createRoot(document.body).render(<Caderno questoes={[{id:"z:1",prova:{}},{id:"z:2",prova:{}}]} dados={{historico:[]}} modo="simulado" chave={chaveZ} registrar={contar} titulo="Z" minutos={1} soLer={false}/>)`
const js=esbuild.buildSync({stdin:{contents:app,resolveDir:raiz,loader:'tsx'},loader:{'.webp':'empty','.png':'empty','.css':'empty'},bundle:true,write:false,jsx:'automatic',define:{"import.meta.env":"{}",'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
try{
for(const falha of [false,true])for(const semAviso of [false,true])for(const manual of [false,true]){
 const c=await b.newContext({serviceWorkers:"block"})
 await c.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}))
 const abrir=async()=>{
 const p=await c.newPage();await p.goto("http://localhost:5199/")
 if(semAviso)await p.evaluate(()=>window.addEventListener("storage",e=>e.stopImmediatePropagation(),true))
 await p.addScriptTag({content:js});await p.waitForFunction(()=>!!window.tick,null,{timeout:2500})
 return p}
 const p=await abrir(),q=await abrir()
 await p.evaluate(falha=>{
 const save=Storage.prototype.setItem
 Storage.prototype.setItem=function(k,v){if(falha&&!window.recuperada&&k===api.armazenamento&&JSON.parse(v).fim)throw new DOMException("Z","QuotaExceededError");return save.call(this,k,v)}
 navigator.locks.request("ped:entrega:"+api.armazenamento,()=>new Promise(ok=>window.soltar=ok))
 },falha)
 await p.waitForFunction(()=>!!window.soltar)
 for(const [a,m] of [[p,manual],[q,!manual]]){
 await a.evaluate(m=>{window.t(m?59.999:60);if(m)api.concluir();else window.tick()},m)
 await a.waitForFunction(async n=>(await navigator.locks.query()).pending.length===n,a===p?1:2,{timeout:3000})
 }
 await p.evaluate(()=>soltar())
 await p.waitForFunction(()=>JSON.parse(localStorage[api.armazenamento]).fim,null,{timeout:3000})
 if(falha&&semAviso){
   await p.evaluate(()=>window.recuperada=true)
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
   return [e.decorrido,e.itens["z:1"].tempo,JSON.parse(localStorage.h).map(x=>x.segundos)]
 })
 assert.deepEqual(resultado,[ms,ms,[ms/1000]])
 console.log({falha,semAviso,manual},resultado)
 await c.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e.message.slice(0,220));process.exitCode=1})
