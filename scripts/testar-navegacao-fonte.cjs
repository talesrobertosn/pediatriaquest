// Preferência real do Chrome em perfil temporário. A raiz CSS sozinha não muda os limites em rem.
const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const fs=require("node:fs"),os=require("node:os"),path=require("node:path")
const base="http://localhost:"+(process.env.PORTA||5173)

async function testar(fonte){
  const perfil=fs.mkdtempSync(path.join(os.tmpdir(),"ped-fonte-"))
  let ctx
  try{
    fs.mkdirSync(path.join(perfil,"Default"))
    fs.writeFileSync(path.join(perfil,"Default","Preferences"),JSON.stringify({
      webkit:{webprefs:{default_font_size:fonte}}
    }))
    ctx=await chromium.launchPersistentContext(perfil,{
      executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      serviceWorkers:"block",reducedMotion:"reduce"
    })
    const p=await ctx.newPage()
    await p.route("**/*",r=>{
      const u=new URL(r.request().url())
      if(u.origin!==base||r.request().method()!=="GET")return r.abort()
      if(u.pathname.startsWith("/leituras/"))return r.fulfill({json:{livros:[]}})
      if(u.pathname==="/provas/temas.json")return r.fulfill({json:{}})
      if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
      return r.continue()
    })
    await p.goto(base+"/#/resumos")
    await p.locator(".bb-busca input").waitFor()
    assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).fontSize),fonte+"px")
    for(const width of [320,390,1440,...[18,40,63,68,75,83].flatMap(n=>[n*fonte,n*fonte+1])]){
      await p.setViewportSize({width,height:844})
      await p.evaluate(()=>document.fonts.ready)
      const ok=await p.evaluate(()=>{
        if(document.documentElement.scrollWidth>innerWidth)return false
        const barra=document.querySelector(".navegacao-mobile")
        if(!barra.offsetHeight)return document.querySelector(".cabecalho__acoes").getBoundingClientRect().right<=innerWidth
        if(barra.offsetHeight>parseFloat(getComputedStyle(document.body).paddingBottom)+1)return false
        return [...barra.querySelectorAll(".navegacao-mobile__rotulo")].every(el=>{
          const r=el.parentElement.getBoundingClientRect(),t=el.getBoundingClientRect()
          return t.left>=r.left-1&&t.right<=r.right+1&&r.height>=44
        })
      })
      assert(ok,"Navegação fora dos limites em "+width+" com fonte "+fonte)
    }
    console.log(fonte,"OK")
  }finally{
    await ctx?.close()
    fs.rmSync(perfil,{recursive:true,force:true})
  }
}
;(async()=>{for(const fonte of [16,20,24,32])await testar(fonte)})()
