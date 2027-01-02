// Chrome local. Menu, endereço e filtros reais com fontes substituídas por IDs neutros.
// Executar na raiz com Playwright e esbuild disponíveis.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const raiz=process.cwd()+'/src/componentes/portal'
const s=fs.readFileSync(raiz+'/BuscaPortal.tsx','utf8')
const codigo=s.replace(/^import .*from "(?:\.\.\/\.\.\/(?:biblioteca|treino\/niveis)|\.\/usarConteudo|\.\.\/\.\.\/\.\.\/nucleo|\.\/IconeMenu|\.\/recentes|\.\.\/\.\.\/rota).*";$/gm,'')
.replace('import("../../biblioteca/dados")','Promise.resolve({carregarLigacoes:()=>new Promise(r=>window.liberar=r)})')
.replace('import("../../flashcards/baralhos")','Promise.resolve({carregarIndice:()=>[]})')
const app=`
import {createRoot} from "react-dom/client"
import {filtrar,padrao} from "../../treino/filtros/motor"
import {daConsulta} from "../../treino/filtros/consulta"
const usarAcesso=()=>"",usarConteudo=()=>({falhas:[]}),usarTextos=()=>({}),IconeMenu=()=>null,carregarLivros=async()=>[],lerRecentes=()=>[],rotaDoEndereco=()=>"/",ferramentas=[]
${codigo}
const paginas=Array.from({length:8},(_,i)=>({destino:(i<4?"/":"/calculadoras/")+"ID-0"+(i+1),rotulo:"A01 ID-0"+(i+1),texto:"Z",icone:"Z"})).concat({destino:"/B02",rotulo:"B02",texto:"Z",icone:"Z"},
 ...["NFC","NFD"].map((forma,i)=>({destino:(i?"/calculadoras/":"/")+forma,rotulo:"ZéX".normalize(forma),texto:"Z",icone:"Z"})))
window.tarde=()=>liberar({classe:new Map([1,2,3].map(n=>["tep-"+n,{tema:"Z",subtema:"A01 Z"+n}]))})
window.ids=busca=>{
 const f=typeof busca==="string"?{...padrao,estado:"todas",busca}:daConsulta(new URLSearchParams(location.hash.split("?")[1]))
 const base=[119,120,121].map(n=>({texto:"z".repeat(n),todas:true,q:{id:n,prova:{tipo:padrao.tipo}}}))
 return [f.busca.length,filtrar(base,f).map(x=>x.q.id)]
}
window.link=n=>location.hash=linkTreinar({estado:"todas",chave:false,busca:"z".repeat(n)})
createRoot(document.body).render(<BuscaPortal paginas={paginas} focar={true}/>)
`
const js=require("esbuild").buildSync({stdin:{contents:app,resolveDir:raiz,loader:"tsx"},bundle:true,write:false,jsx:"automatic",define:{"import.meta.env":"{}",'process.env.NODE_ENV':'"production"'},loader:{".css":"empty",".webp":"empty"}}).outputFiles[0].text
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
try{
const c=await b.newContext({serviceWorkers:"block"})
await c.route("**/*",r=>r.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}))
const p=await c.newPage()
const erros=[]
p.on("pageerror",e=>erros.push(e.name))
p.setDefaultTimeout(2500)
const novo=async(i=0)=>{
 await p.setViewportSize({width:i%2?1440:390,height:844})
 await p.goto("http://localhost:5199/"+Math.random())
 await p.evaluate(t=>document.documentElement.dataset.tema=t,i%4<2?"claro":"escuro")
 await montar()
}
const montar=async()=>{await p.addScriptTag({content:js});await p.waitForFunction(()=>!!window.liberar)}
const campo=p.locator("input")
await novo()
for(const n of [119,120,121]){
 const antes=await p.evaluate(n=>{link(n);return ids("z".repeat(n))},n)
 await p.reload();await montar()
 const depois=await p.evaluate(()=>ids())
 assert.deepEqual(antes,[n,[119,120,121].filter(id=>id>=n)])
 assert.deepEqual(depois,antes)
 await novo()
 await campo.fill("z".repeat(n))
 await p.waitForFunction(()=>document.querySelectorAll('[role=option]').length===1)
 await campo.press("Enter")
 assert.equal(await p.evaluate(()=>new URLSearchParams(location.hash.split("?")[1]).get("busca")),"z".repeat(n))
 await p.reload();await montar()
 assert.equal(await p.evaluate(()=>ids()[0]),n)
 console.log("Termo preservado",n)
}
for(let i=0;i<20;i++){
 await novo(i)
 await campo.fill("A01")
 await p.waitForFunction(()=>document.querySelectorAll('[role=option]').length===9)
 for(let j=0;j<7;j++)await campo.press("ArrowDown")
 await p.waitForFunction(()=>document.querySelector('[aria-selected=true] strong')?.textContent.endsWith("ID-08"))
 await p.evaluate(()=>setTimeout(tarde,600))
 await p.waitForFunction(()=>document.querySelectorAll('[role=option]').length===12)
 assert.ok(await campo.evaluate(el=>document.getElementById(el.getAttribute("aria-activedescendant"))?.querySelector("strong")?.textContent.endsWith("ID-08")))
 await campo.press("Enter")
 assert.equal(await p.evaluate(()=>location.hash),"#/calculadoras/ID-08")
}
for(let i=0;i<20;i++){
 await novo(i);await campo.fill("A01")
 await p.waitForFunction(()=>document.querySelectorAll('[role=option]').length===9)
 const imediato=await campo.evaluate(el=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"B02")
  el.dispatchEvent(new Event("input",{bubbles:true}))
  el.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}))
  return [el.value,location.hash]
 })
 assert.deepEqual(imediato,["B02",""])
 await p.waitForFunction(()=>document.querySelector('[aria-selected=true] strong')?.textContent==="B02")
 await campo.press("Enter")
 assert.equal(await p.evaluate(()=>location.hash),"#/B02")
}
for(let i=0;i<4;i++){
 await novo(i)
 await campo.fill("ze")
 await p.waitForFunction(()=>document.querySelectorAll("strong mark").length===2)
 for(const name of ["Ferramentas","Calculadoras"]){
  const titulo=p.getByRole("group",{name,exact:true}).getByRole("option").locator("strong")
  assert.equal(await titulo.textContent(),"ZéX")
  assert.equal(await titulo.locator("mark").textContent(),"Zé")
 }
}
assert.deepEqual(erros,[])
console.log("Seleção tardia e troca rápida aprovadas, 20 repetições cada")
}finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,260));process.exitCode=1})
