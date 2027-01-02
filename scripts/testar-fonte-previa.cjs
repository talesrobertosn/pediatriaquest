const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function conferir(b,width,tema){
  const p=await b.newPage({viewport:{width,height:width===1440?900:844},deviceScaleFactor:2,hasTouch:width<640,reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(12000)
  await p.addInitScript(t=>{
    localStorage.setItem("ped:tema",t==="noite"?"escuro":"claro")
    localStorage.setItem("ped:leitor:visual:v2",JSON.stringify({tema:t,fonte:28}))
  },tema)
  // Só marcadores neutros. A prévia e o corte são calculados pelo leitor.
  const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:[],referencias:["X"],
    secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:8},minutos:1,palavras:12,volume:1,cor:"#12766C"}
  const texto="# Z\n\n## X\n\n[[Z1]] [[Z2]] [[Z3]] [[Z4]]"+"\n\nX [[Z, X 1, Y 2]]".repeat(50)+"\n\nZZ_FINAL"
  await p.route("**/*",async r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    if(u.pathname==="/src/treino/imagens.ts"){
      const response=await r.fetch()
      const body=(await response.text()).replace(/const contaPed = [^;]+;/,'const contaPed = () => ({url:"https://example.invalid",chave:"Z"});')
      return r.fulfill({response,body})
    }
    if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros:[livro]}})
    if(u.pathname==="/leituras/z.json")return r.fulfill({json:{texto,referencias:[]}})
    if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
    return r.continue()
  })
  await p.goto(base+"/#/resumos/z")
  const corte=p.locator(".lr .corte-conta")
  await corte.waitFor()
  await p.evaluate(()=>document.fonts.ready)
  const fonte=p.locator(".lr .te-curta").last()
  await fonte.evaluate(e=>(e.offsetWidth?e:e.nextElementSibling).scrollIntoView({block:"center"}))
  await p.waitForTimeout(250)
  const m=await fonte.evaluate(e=>{
    const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
    const atinge=(x,y)=>e.contains(document.elementFromPoint(x,y))
    const contar=vertical=>Array.from({length:44},(_,i)=>i-21.5).filter(d=>atinge(x+(vertical?0:d),y+(vertical?d:0))).length
    const leitor=e.closest(".lr"),rolagem=leitor.querySelector(".lr-rolagem"),fim=leitor.querySelector(".corte-conta")
    return {aberta:!!e.closest("[data-bloco]")&&!!(e.compareDocumentPosition(fim)&Node.DOCUMENT_POSITION_FOLLOWING),
      horizontal:contar(false),vertical:contar(true),largura:r.width,x,y,
      excesso:Math.max(document.documentElement.scrollWidth-innerWidth,rolagem.scrollWidth-rolagem.clientWidth)}
  })
  console.log(width,tema,m)
  if(process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/Fonte-"+width+"-"+tema+".png"})
  assert.equal(await p.getByText("ZZ_FINAL",{exact:true}).count(),0)
  assert(m.aberta)
  assert.equal(m.excesso,0)
  if(width<=640){
    assert.equal(m.vertical,44)
    assert.equal(m.horizontal,44)
    await p.touchscreen.tap(m.x,m.y+20)
    const dialog=p.locator(".te-referencia[open]")
    await dialog.waitFor()
    const posicao=await p.locator(".lr-rolagem").evaluate(e=>e.scrollTop)
    await p.keyboard.press("Escape")
    await p.keyboard.press("Enter")
    await dialog.waitFor()
    // Fechar e reabrir no mesmo turno, antes do evento assíncrono close.
    await fonte.evaluate(async e=>{
      for(let i=0;i<5;i++){
        const d=document.querySelector(".te-referencia[open]")
        if(!d)throw Error("Diálogo ausente")
        const fechou=new Promise(resolve=>d.addEventListener("close",resolve,{once:true}))
        d.close()
        e.click()
        await fechou
        await new Promise(resolve=>requestAnimationFrame(resolve))
        if(!d.open||!d.isConnected||!d.contains(document.activeElement))throw Error("Reabertura perdida")
      }
    })
    await dialog.getByText("Fechar",{exact:true}).click()
    await p.locator(".te-referencia").waitFor({state:"detached"})
    assert(await fonte.evaluate(e=>e===document.activeElement))
    assert.equal(await p.locator(".lr-rolagem").evaluate(e=>e.scrollTop),posicao)
    // Com a letra máxima, testar as duas bordas próximas à quebra de linha.
    const grupo=p.locator(".te-curta").first().locator("xpath=ancestor::*[@data-bloco][1]")
    for(const zoom of ["100%","200%"]){
      await grupo.evaluate((e,z)=>{e.style.zoom=z;e.scrollIntoView({block:"center"})},zoom)
      const vizinhas=grupo.locator(".te-curta")
      const caixas=await vizinhas.evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON()))
      const i=caixas.findIndex(c=>c.top>caixas[0].bottom-1)
      assert(i>0,"Era esperada uma segunda linha de fontes")
      // Verificar cada quarto de pixel antes de o toque fazer o navegador rolar.
      assert(await vizinhas.evaluateAll(es=>es.every(e=>{
        const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
        for(let d=-21.5;d<=21.5;d+=0.25){
          if(!e.contains(document.elementFromPoint(x,y+d)))return false
        }
        return true
      })))
      for(const [j,y] of [[i-1,caixas[i-1].bottom-1],[i,caixas[i].top+1],
        [0,caixas[0].y+caixas[0].height/2+21.5],[i,caixas[i].y+caixas[i].height/2-21.5]]){
        const r=caixas[j]
        await p.touchscreen.tap(r.x+r.width/2,y)
        await dialog.waitFor()
        assert.equal(await dialog.locator("p").textContent(),"Z"+(j+1))
        await p.keyboard.press("Escape")
        await p.locator(".te-referencia").waitFor({state:"detached"})
      }
    }
  }else{
    assert.equal(m.largura,0)
    assert(await p.locator(".lr .te-fonte").last().isVisible())
  }
  assert(await corte.locator(".corte-conta__cartao").isVisible())
  assert.equal(await p.locator(".lr .lr-fim").count(),0)
  await p.close()
}
;(async()=>{
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const w of [390,320,1440])for(const tema of ["claro","noite"])await conferir(b,w,tema)}
  finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
