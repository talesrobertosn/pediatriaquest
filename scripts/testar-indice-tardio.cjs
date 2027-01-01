const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function conferir(b,width,tema,erro){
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
  let tentativas=0,liberar
  const liberado=new Promise(r=>{liberar=r})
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
    if(u.pathname==="/provas/indicadores.json"){
      await liberado
      return erro&&tentativas++===0?r.fulfill({status:404,body:""}):r.fulfill({json:{provas:[{id:"X"}],itens:[[]],temas:{}}})
    }
    if(u.pathname.startsWith("/provas/"))return r.abort()
    return r.continue()
  })
  await p.goto(base+"/#/resumos/z")
  const corte=p.locator(".lr .corte-conta")
  await corte.waitFor()
  await p.evaluate(()=>document.fonts.ready)
  const primeiro=p.locator(".lr-bloco").first()
  const alvo=p.locator(".lr .te-curta").first()
  await p.locator(".lr-rolagem").evaluate(e=>{e.scrollTop=89})
  if(width<640)await alvo.evaluate(e=>e.focus({preventScroll:true}))
  await p.waitForTimeout(100)
  const medir=()=>primeiro.evaluate(e=>e.getBoundingClientRect().top)
  const antes=await medir()
  const resposta=p.waitForResponse(r=>new URL(r.url()).pathname==="/provas/indicadores.json")
  liberar()
  await resposta
  if(erro)await p.locator(".lr-capa [role=alert]").waitFor()
  await p.waitForTimeout(150)
  const depois=await medir()
  console.log(width,tema,erro?"erro":"sucesso",antes,depois)
  assert(Math.abs(antes-depois)<=1,"O índice tardio deslocou o bloco")
  assert.equal(await p.locator(".lr-capa [role=alert]").count(),erro?1:0)
  assert(await p.locator(".lr-rolagem").evaluate(e=>e.scrollWidth===e.clientWidth))
  if(width<640)assert(await alvo.evaluate(e=>e===document.activeElement))
  if(process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/"+(erro?"erro":"ok")+"-"+width+"-"+tema+".png"})
  if(erro){
    const repetir=p.locator(".lr-capa [role=alert] button")
    assert(await repetir.evaluate(e=>{
      const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
      return Array.from({length:44},(_,i)=>i-21.5).every(d=>
        e.contains(document.elementFromPoint(x,y+d))&&e.contains(document.elementFromPoint(x+d,y)))
    }),"Alvo de nova tentativa menor que 44 px")
    const recuperou=p.waitForResponse(r=>new URL(r.url()).pathname==="/provas/indicadores.json"&&r.ok())
    if(width<640)await repetir.tap()
    else await repetir.press("Enter")
    await recuperou
    await repetir.waitFor({state:"detached"})
    await p.waitForTimeout(150)
    assert(Math.abs(antes-await medir())<=1,"A recuperação deslocou o bloco")
  }
  if(width<640){
    await alvo.focus()
    for(const tecla of ["Tab","Shift+Tab"]){
      for(let i=0;i<7;i++){
        await p.keyboard.press(tecla)
        assert(await p.evaluate(()=>{
          const e=document.activeElement
          const r=e.getBoundingClientRect()
          return e.matches(".te-curta")&&r.bottom+5<=document.querySelector(".lr-pilula").getBoundingClientRect().top
            &&r.top>=document.querySelector(".lr-rolagem").getBoundingClientRect().top
        }),"O indicador ou a barra encobriu a referência com foco")
      }
      if(process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/foco-"+tecla+"-"+width+"-"+tema+".png"})
    }
  }
  await p.close()
}
;(async()=>{
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const w of [390,320,1440])for(const tema of ["claro","noite"])for(const erro of [true,false])await conferir(b,w,tema,erro)}
  finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
