// Chrome local após build. Sem autenticação, rede ou acervo real.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs")
const pasta="src/admin/questoes/"
const fonte=fs.readFileSync(pasta+"BuscarQuestoes.tsx","utf8")
 .replace('import {acervo} from "../../treino/acervo";','const acervo=async()=>Array.from({length:61},(_,i)=>({id:"ID-"+(i+1),numero:i+1,area:i<45?"AA":"BB",tema:i<35?"":"TT",prova:{nome:"ZZ"}}));')
 .replace('import {linkDoEditor} from "./AtalhosAdmin";',fs.readFileSync(pasta+"AtalhosAdmin.tsx","utf8").match(/^export const linkDoEditor=.*$/m)[0])
assert(!fonte.includes('from "../../treino/acervo"'))
const app=fonte+'\nimport {createRoot} from "react-dom/client";createRoot(document.querySelector("main div")).render(<BuscarQuestoes/>)'
const js=require("esbuild").buildSync({stdin:{contents:app,resolveDir:process.cwd()+"/"+pasta,loader:"tsx"},bundle:true,write:false,jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'}}).outputFiles[0].text
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
 for(const width of [390,1440])for(const tema of ["claro","escuro"]){
  const p=await b.newPage({viewport:{width,height:844},reducedMotion:"reduce"})
  p.setDefaultTimeout(2800)
  await p.route("**/*",r=>r.abort())
  await p.setContent('<!doctype html><html data-tema="'+tema+'"><body><main class="pn"><div class="ped-admin"></div></main></body></html>')
  for(const nome of fs.readdirSync("dist/assets").filter(n=>/^(index|Admin)-.*css$/.test(n)))await p.addStyleTag({path:"dist/assets/"+nome})
  await p.addScriptTag({content:js})
  const campo=p.locator("input"),status=p.getByRole("status"),links=p.locator("li a"),mais=p.getByRole("button",{name:/Ver mais/})
  await campo.waitFor()
  await p.keyboard.press("Tab")
  await p.keyboard.type("7")
  await p.waitForFunction(()=>document.querySelectorAll("select option").length===6)
  const aviso=await status.textContent()
  await campo.fill("ZZ 7")
  await links.first().waitFor()
  console.log(width,tema,"digito",!!aviso,"misto",await status.textContent())
  assert.match(await status.textContent(),/um só caractere/)
  await campo.fill("ZZ")
  assert.match(await status.textContent(),/^61 .*30\.$/)
  assert((await mais.boundingBox()).height>=44)
  assert((await links.first().boundingBox()).height>=44)
  if(process.env.CAPTURAS){
   await mais.scrollIntoViewIfNeeded()
   await p.screenshot({path:process.env.CAPTURAS+"/painel-"+width+"-"+tema+".png"})
  }
  await p.keyboard.press("Tab");await p.keyboard.press("Tab")
  const ids=[]
  for(let i=1;i<=61;i++){
   await p.keyboard.press("Tab")
   if(i===31||i===61){
    assert.equal(await mais.evaluate(el=>el===document.activeElement),true)
    await p.keyboard.press("Enter")
    await p.waitForFunction(i=>document.querySelectorAll("li a").length>=i,i)
    assert.match(await status.textContent(),i===31?/^61 .*60\.$/:/^61 [^.]+\.$/)
    assert(await p.evaluate(()=>{
     const a=document.activeElement,r=a.getBoundingClientRect()
     return a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    }))
   }
   const id=await p.evaluate(()=>document.activeElement.getAttribute("href"))
   if(!id)break
   ids.push(id)
  }
  console.log("IDs",ids.length,new Set(ids).size,ids.at(-1))
  assert.match(aviso,/2 caracteres/)
  assert.deepEqual(ids,Array.from({length:61},(_,i)=>"#/admin/questoes/ID-"+(i+1)))
  assert.equal(await campo.inputValue(),"ZZ")
  assert.equal(await p.locator("li small").first().textContent(),"AA")
  assert.equal(await mais.count(),0)
  const [area,falta]=await p.locator("select").all()
  for(const [controle,valor,total] of [[area,"AA",45],[falta,"tema",35],[area,"BB",0],[area,"",35],[falta,"",61],[campo,"ID",61]]){
   await controle.focus()
   if(controle===campo)await controle.fill(valor)
   else await controle.selectOption(valor)
   assert(await controle.evaluate(el=>document.activeElement===el))
   assert.equal(await links.count(),Math.min(30,total))
   assert((await status.textContent()).startsWith(total+" "))
   if(total>30)await mais.click()
   assert.equal(await links.count(),Math.min(60,total))
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log("Filtros e foco OK")
  await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,220));process.exitCode=1})
