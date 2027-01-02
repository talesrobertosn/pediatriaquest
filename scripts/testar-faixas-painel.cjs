// Chrome local após build. Sem autenticação, rede ou acervo real.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs")
const pasta="src/admin/"
const app='import {createRoot} from "react-dom/client";import {NotasPorFaixa} from "./NotasComentarios";const linhas=Array.from({length:window.total},(_,i)=>({id_questao:"ID-"+i,n:3,media:8,minima:8,maxima:8,desvio:0,mensagens:0,legado:0,ultima_em:"2027-01-01",motivos:{},versoes:[]}));createRoot(document.querySelector("main div")).render(<NotasPorFaixa resumos={linhas} recentes={[]} titulo={id=>id}/>)'
const js=require("esbuild").buildSync({stdin:{contents:app,resolveDir:process.cwd()+"/"+pasta,loader:"tsx"},bundle:true,write:false,loader:{".css":"empty"},jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
 for(const total of [61,121])for(const width of [390,1440])for(const tema of ["claro","escuro"]){
  const p=await b.newPage({viewport:{width,height:844},reducedMotion:"reduce"})
  p.setDefaultTimeout(2800)
  await p.route("**/*",r=>r.abort())
  await p.setContent('<!doctype html><html data-tema="'+tema+'"><body><main class="pn"><div class="ped-admin nc"></div></main></body></html>')
  for(const nome of fs.readdirSync("dist/assets").filter(n=>/^(index|Admin)-.*css$/.test(n)))await p.addStyleTag({path:"dist/assets/"+nome})
  await p.evaluate(n=>window.total=n,total)
  await p.addScriptTag({content:js})
  const links=p.locator(".pa-lista a"),mais=p.getByRole("button",{name:/Ver mais/})
  await links.first().waitFor()
  for(let n=60;n<total;n+=60){
   if(process.env.CAPTURAS&&total===121&&n===120){
    await mais.evaluate(el=>el.scrollIntoView({block:"center"}))
    const r=await mais.boundingBox()
    assert(r.height>=44)
    await p.screenshot({path:process.env.CAPTURAS+"/faixa-"+width+"-"+tema+".png",clip:{x:Math.max(0,r.x-10),y:r.y-10,width:Math.min(300,width-r.x),height:135}})
   }
   await mais.focus()
   await p.keyboard.press("Enter")
   await p.waitForFunction(n=>document.querySelectorAll(".pa-lista a").length>n,n)
   const contagem=await p.locator("p").filter({hasText:/^Mostrando/}).allTextContents()
   const foco=await p.evaluate(()=>[document.activeElement.tagName,[...document.querySelectorAll(".pa-lista a")].indexOf(document.activeElement)])
   assert.deepEqual(contagem,["Mostrando "+Math.min(n+60,total)+" de "+total+"."])
   assert.deepEqual(foco,["A",n])
   assert.equal(await links.count(),Math.min(n+60,total))
   await p.keyboard.press("Shift+Tab")
   assert(await links.nth(n-1).evaluate(el=>el===document.activeElement))
  }
  assert.equal(await mais.count(),0)
  assert.equal(await links.evaluateAll(xs=>new Set(xs.map(x=>x.href)).size),total)
  const abas=p.locator(".nc-abas button")
  await abas.first().click()
  assert.equal(await links.count(),0)
  await abas.last().click()
  assert.equal(await links.count(),60)
  assert(await abas.last().evaluate(el=>el===document.activeElement))
  console.log(width,tema,total,"OK")
  await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,220));process.exitCode=1})
