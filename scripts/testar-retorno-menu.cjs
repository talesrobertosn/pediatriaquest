const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function testar(b,tema,fonte){
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(5000)
  await p.addInitScript(t=>localStorage.setItem("ped-tema",t),tema)
  let erros=0
  p.on("pageerror",()=>erros++)
  await p.route("**/*",r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    if(u.pathname==="/flashcards/indice.json"){
      const indice={versao:1,baralhos:[{area:"X",subtema:"ZZZ999",caminho:"z",cobrado:0,ids:[]}]}
      return r.fulfill({json:indice})
    }
    if(u.pathname.startsWith("/leituras/"))return r.fulfill({json:{livros:[]}})
    if(u.pathname==="/provas/temas.json")return r.fulfill({json:{}})
    if(u.pathname==="/treino.json"||u.pathname.startsWith("/provas/"))
      return r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
    return r.continue()
  })
  await p.goto(base+"/#/resumos")
  const menu=p.locator(".navegacao-mobile__menu"),ultimo=p.locator('.rodape a:visible').last()
  await menu.waitFor()
  await ultimo.waitFor()
  await p.evaluate(()=>document.fonts.ready)
  const hit=e=>{
    const r=e.getBoundingClientRect(),b=document.querySelector(".navegacao-mobile").getBoundingClientRect()
    return [document.activeElement===e,e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),r.top>=0&&r.bottom<=(e.closest(".navegacao-mobile,dialog")?innerHeight:b.top)+.1,Math.round(r.y),Math.round(b.y)]
  }
  for(const [width,height] of [[320,420],[390,844],[339,420],[340,420]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(150)
    await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
    await p.waitForTimeout(100)
    await ultimo.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}))
    assert((await ultimo.evaluate(hit)).slice(1,3).every(Boolean))
    await p.locator(".rodape a:visible").nth(-2).focus()
    await p.keyboard.press("Tab")
    await p.waitForTimeout(100)
    const tab=await ultimo.evaluate(hit)
    await p.keyboard.press("Tab")
    for(let i=0;i<6;i++)await p.keyboard.press("Tab")
    const abre=await menu.evaluate(hit)
    assert(tab.slice(0,3).every(Boolean)&&abre.slice(0,3).every(Boolean))
    const y=await p.evaluate(()=>scrollY)
    await menu.press("Enter")
    const dialog=p.locator(".pt--janela[open]")
    await dialog.waitFor()
    await p.evaluate(()=>document.fonts.ready)
    assert(await dialog.evaluate(el=>{
      const conta=el.querySelector(".ped-link-conta").getBoundingClientRect()
      const titulo=el.querySelector(".pt-saudacao__texto strong")
      const caixa=titulo.getBoundingClientRect()
      return caixa.left+titulo.scrollWidth<=conta.left&&el.scrollWidth<=el.clientWidth
    }))
    if(process.env.CAPTURAS&&[320,390].includes(width))
      await p.screenshot({path:process.env.CAPTURAS+"/menu-"+width+"-"+tema+"-"+fonte+".png"})
    await p.keyboard.press("Shift+Tab")
    const ultimoMenu=dialog.locator(".pt-chao a").last()
    assert((await ultimoMenu.evaluate(hit)).slice(0,3).every(Boolean))
    assert(await ultimoMenu.evaluate(e=>e.offsetHeight>=44))
    await p.keyboard.press("Control+k")
    const campo=dialog.locator("input")
    await campo.fill("ZZZ999")
    await p.setViewportSize({width:width===339?340:width===340?339:width,height:320})
    await p.waitForTimeout(300)
    const opcoes=dialog.locator('[role=option]')
    await opcoes.nth(1).waitFor()
    await p.keyboard.press("ArrowDown")
    const ultima=opcoes.last()
    await p.waitForFunction(()=>{
      const opcoes=document.querySelectorAll(".pt--janela [role=option]")
      const e=opcoes[opcoes.length-1]
      if(e?.getAttribute("aria-selected")!=="true")return false
      const r=e.getBoundingClientRect()
      return [r.top+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.x+r.width/2,y)))
    })
    assert((await ultima.evaluate(hit))[1])
    await p.keyboard.press("ArrowUp")
    const busca=await campo.evaluate(hit)
    assert.equal(await campo.inputValue(),"ZZZ999")
    await p.keyboard.press("Escape")
    assert.equal(await campo.inputValue(),"")
    await p.keyboard.press("Escape")
    await dialog.waitFor({state:"detached"})
    const volta=await menu.evaluate(hit)
    await p.setViewportSize({width,height})
    await p.waitForTimeout(200)
    const delta=await p.evaluate(y=>Math.round(scrollY-y),y)
    assert(busca.slice(0,3).every(Boolean)&&volta.slice(0,3).every(Boolean))
    assert.equal(delta,0)
    assert.equal(erros,0)
    console.log(fonte,tema,width,"OK")
  }
  await p.close()
}
;(async()=>{
  for(const fonte of [16,32]){
    const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",args:["--blink-settings=defaultFontSize="+fonte]})
    try{await Promise.all(["claro","escuro"].map(t=>testar(b,t,fonte)))}finally{await b.close()}
  }
})()
