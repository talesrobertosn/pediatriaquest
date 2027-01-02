const {chromium}=require("playwright"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict")
// Dois builds locais com nomes de módulos diferentes. O primeiro é a aba já
// aberta. O segundo passa a responder somente após a tela inicial carregar.
// Uso: node scripts/testar-troca-versao.cjs pasta-anterior pasta-atual
assert(process.argv[2]&&process.argv[3],"Informe as duas compilações")
const A=path.resolve(process.argv[2]),B=path.resolve(process.argv[3]),origem="http://localhost:5196"
async function prova(b,modo,width){
 const c=await b.newContext({viewport:{width,height:844},serviceWorkers:"block",reducedMotion:"reduce"})
 let pasta=A,docs=0,antigos=[],falhas=[],erros=0
 try{
  const p=await c.newPage()
  p.setDefaultTimeout(12000)
  // Adia a pré-carga para exercitar um destino ainda não visitado.
  await p.addInitScript(()=>{window.requestIdleCallback=()=>1})
  p.on("pageerror",()=>erros++)
  await p.route("**/*",r=>{
   const u=new URL(r.request().url()),f=u.pathname.endsWith("/")?u.pathname.slice(1)+"index.html":u.pathname.slice(1)
   if(u.origin!==origem||r.request().method()!=="GET"||f.includes(".."))return r.abort()
   if(r.request().isNavigationRequest())docs++
   if(f.startsWith("leituras/"))return r.fulfill({json:{livros:[]}})
   if(f==="provas/catalogo.json")return r.fulfill({json:[]})
   if(f==="provas/temas.json")return r.fulfill({json:{}})
   if(f.startsWith("provas/"))return r.fulfill({json:{provas:[{id:"X"}],itens:[[{numero:1}]],temas:{"X:1":{area:"X",tema:"X",subtema:"X"}}}})
   if(f.endsWith(".json"))return r.fulfill({json:{}})
   if(pasta===A&&f.endsWith(".js"))antigos.push(f)
   const local=path.join(pasta,f)
   if(!fs.existsSync(local)||modo==="dupla"&&pasta===B&&/^assets\/Biblioteca-.*\.js$/.test(f)){
     if(f.endsWith(".js"))falhas.push(f)
     return r.fulfill({status:404,body:""})
   }
   return r.fulfill({path:local,headers:{"cache-control":"no-store"}})
  })
  const rascunho=modo==="menu"
  await p.goto(origem+(rascunho?"/#/contato":"/#/termos"))
  if(rascunho)await p.locator(".sp-form textarea").fill("X-407")
  else await p.waitForSelector("main#conteudo")
  await p.waitForTimeout(550)
  const alvo=rascunho?"Portal-":modo.startsWith("protegida")?"Treinar-":"Biblioteca-"
  assert(!antigos.some(x=>x.includes("/"+alvo)))
  pasta=B
  if(rascunho)await p.keyboard.press("Control+k")
  else await p.evaluate(destino=>location.hash=destino,modo.startsWith("protegida")?"#/cronograma":"#/resumos")
  const destino=rascunho?"#menu-falhou":modo==="simples"?".bb-busca input":".pagina-caiu"
  await p.locator(destino).waitFor()
  await p.waitForTimeout(750)
  assert(falhas.some(x=>x.includes("/"+alvo)),"O módulo anterior precisa falhar")
  assert.equal(docs,rascunho||modo.startsWith("protegida")?1:2)
  if(rascunho){
    await p.keyboard.press("Escape")
    await p.locator("#menu-falhou").waitFor({state:"hidden"})
    assert.equal(await p.locator(".sp-form textarea").inputValue(),"X-407")
  }else if(modo==="protegida-inicio"){
    await p.locator(".pagina-caiu a").click()
    await p.locator(".ini").waitFor()
    assert.equal(docs,2)
  }else if(modo==="protegida-atualizar"){
    await p.locator(".pagina-caiu button").click()
    await p.locator(".cg").first().waitFor()
    assert.equal(docs,2)
  }else if(modo==="dupla"){
    await p.evaluate(()=>window.dispatchEvent(new Event("online")))
    await p.waitForTimeout(600)
    assert.equal(docs,2)
    assert(await p.locator(".pagina-caiu").isVisible())
  }
  assert.equal(erros,0)
  console.log(width,modo,docs,"OK")
 }finally{await c.close()}
}
;(async()=>{
 const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{for(const w of [390,1440])for(const caso of ["simples","dupla","menu","protegida-inicio","protegida-atualizar"])await prova(b,caso,w)}
 finally{await b.close()}
})().catch(e=>{console.error(e.name,e.message.slice(0,105));process.exitCode=1})
