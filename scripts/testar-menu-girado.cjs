const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function testar(b,tema,width){
  const p=await b.newPage({viewport:{width,height:844},reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(5000)
  await p.addInitScript(t=>localStorage.setItem("ped-tema",t),tema)
  let tentativas=0,erros=0
  p.on("pageerror",()=>erros++)
  await p.route("**/*",r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    if(u.pathname==="/flashcards/indice.json"){
      tentativas++
      const indice={versao:1,baralhos:[{area:"X",subtema:"ZZZ999",caminho:"z",cobrado:0,ids:[]}]}
      return r.fulfill({json:tentativas>1?indice:width===390?{}:{baralhos:[null]}})
    }
    if(u.pathname.startsWith("/leituras/"))return r.fulfill({json:{livros:[]}})
    if(u.pathname==="/provas/temas.json")return r.fulfill({json:{}})
    if(u.pathname==="/treino.json"||u.pathname.startsWith("/provas/"))
      return r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
    return r.continue()
  })
  await p.goto(base+"/#/resumos")
  for(const destino of [width===390?1440:390,width]){
    const botao=p.getByRole("button",{name:/menu/i}).last()
    await botao.press("Enter")
    const janela=p.locator(".pt--janela[open]")
    await janela.waitFor()
    await p.keyboard.press("Control+k")
    const campo=janela.locator("input")
    await campo.fill("ZZZ999")
    await p.setViewportSize({width:destino,height:844})
    await p.waitForTimeout(400)
    assert.equal(erros,0)
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.tema),tema)
    assert(await campo.evaluate(e=>e===document.activeElement&&e.value==="ZZZ999"))
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    if(destino===width)await janela.getByRole("group",{name:"Flashcards",exact:true}).getByRole("option").filter({hasText:"ZZZ999"}).waitFor()
    await p.keyboard.press("Escape")
    assert(await campo.evaluate(e=>e===document.activeElement&&!e.value))
    await p.keyboard.press("Escape")
    await p.locator(".pt--janela").waitFor({state:"detached"})
    assert(await botao.evaluate(e=>{
      const r=e.getBoundingClientRect()
      return document.activeElement===e&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }),"O foco não voltou ao Menu visível")
    assert.notEqual(await p.evaluate(()=>getComputedStyle(document.documentElement).overflowY),"hidden")
    console.log(tema,width,destino,"OK")
  }
  assert.equal(tentativas,2)
  await p.close()
}

;(async()=>{
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const tema of ["claro","escuro"])for(const w of [390,1440])await testar(b,tema,w)}
  finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,140));process.exitCode=1})
