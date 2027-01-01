const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function testar(b,tema,fonte){
  const p=await b.newPage({hasTouch:true,viewport:{width:320,height:844},reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(5000)
  await p.addInitScript(t=>localStorage.setItem("ped-tema",t),tema)
  let erros=0
  p.on("pageerror",()=>erros++)
  await p.route("**/*",r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    return r.continue()
  })
  await p.goto(base+"/")
  const menu=p.locator(".navegacao-mobile__menu")
  await menu.waitFor()
  await p.evaluate(()=>document.fonts.ready)
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.tema),tema)
  assert.equal(await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)),fonte)
  for(const width of [320,339,340,360,375,390,640]){
    await p.setViewportSize({width,height:844})
    await p.waitForTimeout(250)
    const medidas=await p.evaluate(()=>{
      const barra=document.querySelector(".navegacao-mobile")
      const botoes=[...barra.querySelectorAll(":scope > :is(button,a)")]
      return botoes.map(e=>{
        const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
        const rotulo=e.querySelector(".navegacao-mobile__rotulo").getBoundingClientRect()
        const pontos=Array.from({length:44},(_,i)=>i-21.5)
        const alvo=(x,y)=>e.contains(document.elementFromPoint(x,y))
        return [Math.round(r.width*100)/100,pontos.filter(d=>alvo(x+d,y)).length,pontos.filter(d=>alvo(x,y+d)).length,
          Math.round((r.width-rotulo.width)*10)/10,Math.round(r.y),Math.round(r.height)]
      })
    })
    assert.equal(medidas.length,7)
    for(const [largura,x,y,folga] of medidas){
      assert(largura>=44&&x===44&&y===44&&folga>=0,JSON.stringify({fonte,tema,width,medidas}))
    }
    assert(await p.locator(".navegacao-mobile").evaluate(nav=>{
      const r=nav.getBoundingClientRect()
      return r.left>=0&&r.right<=innerWidth&&r.height<=parseFloat(getComputedStyle(document.body).paddingBottom)+1
        &&[...nav.querySelectorAll(".navegacao-mobile__rotulo")].every(e=>{
          const texto=e.getBoundingClientRect(),pai=e.parentElement.getBoundingClientRect()
          return texto.top>=pai.top&&texto.bottom<=pai.bottom&&texto.left>=0&&texto.right<=innerWidth
        })
    }),JSON.stringify({fonte,tema,width,medidas}))
    if(process.env.CAPTURAS&&[320,390].includes(width)&&[16,32].includes(fonte))
      await p.locator(".navegacao-mobile").screenshot({path:process.env.CAPTURAS+"/barra-"+width+"-"+tema+"-"+fonte+".png"})
    if([320,340,360,375,390].includes(width)){
      const r=await menu.boundingBox()
      await p.touchscreen.tap(r.x+r.width/2-20,r.y+r.height/2)
      await p.locator(".pt--janela[open]").waitFor()
      await p.keyboard.press("Escape")
      await p.locator(".pt--janela[open]").waitFor({state:"hidden"})
      await p.waitForFunction(()=>document.activeElement?.matches(".navegacao-mobile__menu"))
    }
  }
  await p.setViewportSize({width:1440,height:900})
  await menu.waitFor({state:"hidden"})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  if(process.env.CAPTURAS&&fonte===16)
    await p.locator(".cabecalho").first().screenshot({path:process.env.CAPTURAS+"/topo-1440-"+tema+".png"})
  assert.equal(erros,0)
  console.log(fonte,tema,"OK")
  await p.close()
}
;(async()=>{
  for(const fonte of [16,17,20,24,32]){
    const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",args:["--blink-settings=defaultFontSize="+fonte]})
    try{await Promise.all(["claro","escuro"].map(t=>testar(b,t,fonte)))}finally{await b.close()}
  }
})()
