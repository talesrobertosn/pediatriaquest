const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function conferir(b,width,tema,modo){
  const p=await b.newPage({viewport:{width,height:width===1440?960:844},deviceScaleFactor:2,hasTouch:width<640,reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(12000)
  await p.addInitScript(t=>{
    localStorage.setItem("ped-tema",t==="noite"?"escuro":"claro")
    localStorage.setItem("ped:leitor:visual:v2",JSON.stringify({tema:t}))
  },tema)
  // Só marcadores neutros. A prévia e o corte são calculados pelo leitor.
  const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:[],referencias:["X"],
    secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:180},minutos:1,palavras:12,volume:1,cor:"#12766C"}
  const texto="# Z\n\n## X\n\n"+"X ".repeat(2300)+"\n\n"+"!figura 1 imagem=z/a.jpeg\nX\n!fim\n\n"+"Y\n\n".repeat(240)
  let liberar,pedidos=0
  const bloqueio=new Promise(r=>{liberar=r})
  await p.route("**/*",async r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    if(u.pathname==="/figuras/z/a.jpeg"){
      pedidos++;await bloqueio
      if(modo==="falha"&&pedidos===1)return r.abort()
      return r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#226666"/></svg>'})
    }
    if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros:[livro]}})
    if(u.pathname==="/leituras/z.json")return r.fulfill({json:{texto,referencias:[],dimensoes:modo==="sem-medidas"?undefined:{"z/a.jpeg":[400,300]}}})
    if(u.pathname==="/provas/indicadores.json")return r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
    if(u.pathname.startsWith("/provas/"))return r.abort()
    return r.continue()
  })
  await p.goto(base+"/#/resumos/z")
  const btn=p.locator("figure.fig-editorial>button").first()
  await btn.waitFor({state:"attached"})
  await p.evaluate(()=>document.fonts.ready)
  const conferirFoco=()=>btn.evaluate(e=>{
    const r=e.getBoundingClientRect(),s=e.querySelector("span").getBoundingClientRect()
    const x=r.x+r.width/2,y=r.y+r.height/2
    return e.matches(":focus-visible")&&r.width>=44&&r.height>=44&&
      s.left>=r.left&&s.right<=r.right&&s.top>=r.top&&s.bottom<=r.bottom&&
      Array.from({length:44},(_,i)=>i-21.5).every(d=>
        e.contains(document.elementFromPoint(x+d,y))&&e.contains(document.elementFromPoint(x,y+d)))
  })
  // O marcador anterior permite chegar por Tab sem interagir com outros controles.
  await btn.evaluate(e=>{
    const antes=document.createElement("button")
    antes.textContent="X"
    e.closest("figure").before(antes)
    antes.focus({preventScroll:true})
  })
  await p.keyboard.press("Tab")
  await p.waitForFunction(()=>document.activeElement?.matches(".fig-editorial>button"))
  await p.waitForTimeout(250)
  assert(await conferirFoco(),"Foco fora do botão antes da carga")
  const posicao=()=>p.locator(".lr-rolagem").evaluate(e=>e.scrollTop)
  const antes=await posicao()
  if(modo==="com-medidas"&&process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/espera-"+width+"-"+tema+".png"})
  const pontos=()=>p.locator(".fig-editorial").evaluate(e=>[e.querySelector("figcaption").getBoundingClientRect().top,e.closest(".lr-bloco").nextElementSibling.getBoundingClientRect().top])
  const inicio=await pontos()
  if(modo==="falha"){
    await p.keyboard.press("Enter")
    await p.locator(".fig-editorial dialog[open]").waitFor()
    liberar()
    const tentar=p.locator(".fig-editorial .imagem-repetir button")
    await tentar.waitFor()
    assert.deepEqual(await pontos(),inicio)
    await p.keyboard.press("Escape")
    await p.waitForFunction(()=>document.activeElement?.matches(".imagem-repetir button"))
    await p.keyboard.press("Enter")
    await p.waitForFunction(()=>document.activeElement?.matches(".fig-editorial>button"))
  }else liberar()
  await btn.locator("img").evaluate(e=>e.decode())
  assert.equal(pedidos,modo==="falha"?2:1)
  if(modo!=="sem-medidas")assert.deepEqual(await pontos(),inicio)
  assert(await conferirFoco(),"Foco fora do botão depois da carga")
  assert.equal(await posicao(),antes)
  const tamanho=await btn.boundingBox()
  assert.equal(tamanho.width,Math.min(width-40,400))
  assert(Math.abs(tamanho.width*.75-tamanho.height)<1)
  if(modo==="com-medidas"&&process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/carga-"+width+"-"+tema+".png"})
  await p.keyboard.press("Enter")
  const dialogo=p.locator("figure.fig-editorial dialog[open]")
  await dialogo.waitFor()
  await p.keyboard.press("Escape")
  await dialogo.waitFor({state:"detached"})
  assert(await conferirFoco())
  assert.equal(await posicao(),antes)
  console.log(width,tema,modo,"OK")
  await p.close()
}
;(async()=>{
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const w of [390,1440])for(const tema of ["claro","noite"])for(const modo of ["com-medidas","falha","sem-medidas"])await conferir(b,w,tema,modo)}
  finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
