const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)
const livros=Array.from({length:7},(_,n)=>({
  id:"z"+n,arquivo:"z.json",titulo:"ZZ"+n,area:"X",subtemas:[],referencias:[],
  secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:1},minutos:1,palavras:1,volume:n+1,cor:"#12766C"
}))

async function testar(b,width,tema){
  const p=await b.newPage({viewport:{width,height:844},reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(5000)
  await p.addInitScript(t=>localStorage.setItem("ped-tema",t),tema)
  await p.route("**/*",r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros}})
    if(u.pathname.startsWith("/leituras/"))return r.fulfill({json:{texto:"Z",referencias:[]}})
    if(u.pathname==="/provas/temas.json")return r.fulfill({json:{}})
    if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
    return r.continue()
  })
  await p.goto(base+"/#/resumos")
  const campo=p.locator(".bb-busca input")
  await campo.fill("ZZ")
  await p.locator(".bb-sug").waitFor()
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.tema),tema)
  const opcoes=await p.locator(".bb-sug [role=option]").evaluateAll(itens=>itens.map(e=>e.id))
  assert(opcoes.length>=6)
  const conferir=async id=>{
    await p.waitForFunction(id=>{
      const campo=document.querySelector(".bb-busca input"),item=document.getElementById(id)
      if(!item||campo!==document.activeElement||campo.getAttribute("aria-activedescendant")!==id)return false
      return [campo,item].every(e=>{
        const r=e.getBoundingClientRect()
        return [r.top+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.x+r.width/2,y)))
      })
    },id,{timeout:2200})
  }
  await campo.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}))
  await p.keyboard.press("ArrowUp")
  await conferir(opcoes.at(-1))
  await p.setViewportSize({width,height:320})
  await conferir(opcoes.at(-1))
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await conferir(opcoes.at(-1))
  if(process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/sug-"+width+"-"+tema+".png"})
  for(const id of opcoes){
    await p.keyboard.press("ArrowDown")
    await conferir(id)
  }
  await p.keyboard.press("ArrowUp")
  await conferir(opcoes.at(-2))
  await p.setViewportSize({width,height:844})
  await conferir(opcoes.at(-2))
  await p.keyboard.press("Escape")
  assert(await campo.evaluate(e=>e===document.activeElement&&e.value==="ZZ"&&!e.hasAttribute("aria-activedescendant")))
  await p.keyboard.press("Escape")
  assert(await campo.evaluate(e=>e===document.activeElement&&!e.value))
  console.log(width,tema,opcoes.length,"OK")
  await p.close()
}

;(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const width of [320,390,641,1440])for(const tema of ["claro","escuro"])await testar(b,width,tema)}
  finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,140));process.exitCode=1})
