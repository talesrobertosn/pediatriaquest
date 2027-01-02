const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

async function conferir(b,width,tema){
  const p=await b.newPage({viewport:{width,height:width===1440?900:844},deviceScaleFactor:2,hasTouch:width<640,reducedMotion:"reduce",serviceWorkers:"block"})
  p.setDefaultTimeout(12000)
  await p.addInitScript(t=>{
    localStorage.setItem("ped:tema",t==="noite"?"escuro":"claro")
    localStorage.setItem("ped:leitor:visual:v2",JSON.stringify({tema:t}))
  },tema)
  // Só marcadores neutros. A prévia e o corte são calculados pelo leitor.
  const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:[],referencias:["X"],ligacoes:[{secao:"X",questoes:["tep-2000:1"]}],
    secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:8},minutos:1,palavras:12,volume:1,cor:"#12766C"}
  const texto="# Z\n\n## X\n\n"+"Z\n\n".repeat(7)+"2000:1 ".repeat(10)+"\n\n| 2000:1 | X | Y |\n|---|---|---|\n| A | B | C |\n\n| X | Y | Z |\n|---|---|---|\n| A | B | C |\n\n"+"Z\n\n".repeat(100)+"ZZ_FINAL"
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
    if(u.pathname==="/provas/indicadores.json")return r.fulfill({json:{provas:[{id:"tep-2000",nome:"Z"}],itens:[[{numero:1}]],temas:{}}})
    if(u.pathname.startsWith("/provas/"))return r.abort()
    return r.continue()
  })
  await p.goto(base+"/#/resumos/z")
  const corte=p.locator(".lr .corte-conta")
  await corte.waitFor()
  await p.evaluate(()=>document.fonts.ready)
  // O botão seguinte não deve capturar o limite de toque da linha anterior.
  const grupo=p.locator(".lr-pagina p").filter({has:p.locator("button.te-questao")}).first()
  await grupo.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}))
  const pontos=await grupo.evaluate(el=>[...el.querySelectorAll("button.te-questao")].map(botao=>{
    const r=botao.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    const acertos=Array.from({length:44},(_,i)=>botao.contains(document.elementFromPoint(x,y+i-21.5))).filter(Boolean).length
    return {x,y,acertos}
  }))
  assert.equal(pontos.length,10)
  assert(pontos.every(ponto=>ponto.acertos===44))
  if(width<640){
    assert(pontos.at(-1).y>pontos[0].y)
    await grupo.evaluate(el=>el.addEventListener("click",e=>{
      e.preventDefault()
      e.stopPropagation()
      el.dataset.atingido=String([...el.querySelectorAll("button")].indexOf(e.target.closest("button")))
    },{capture:true,once:true}))
    await p.touchscreen.tap(pontos[0].x,pontos[0].y+21.5)
    assert.equal(await grupo.getAttribute("data-atingido"),"0")
  }
  if(process.env.CAPTURAS)await grupo.screenshot({path:process.env.CAPTURAS+"/grupo-"+width+"-"+tema+".png"})
  const alvo=p.locator(".te-tabela thead button.te-questao")
  await alvo.waitFor({state:"attached",timeout:4000})
  await alvo.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}))
  for(const espera of [0,450]){
    await p.waitForTimeout(espera)
    const m=await alvo.evaluate(e=>{
      const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
      const pontos=vertical=>Array.from({length:44},(_,i)=>i-21.5).filter(d=>
        e.contains(document.elementFromPoint(x+(vertical?0:d),y+(vertical?d:0)))).length
      return [pontos(true),pontos(false),getComputedStyle(e.closest("thead")).clip]
    })
    assert.deepEqual(m,[44,44,"auto"])
  }
  const simples=p.locator(".te-tabela thead").nth(1)
  assert.equal(await simples.evaluate(e=>getComputedStyle(e).clip!=="auto"),width<=640)
  assert.equal(await p.getByText("ZZ_FINAL",{exact:true}).count(),0)
  assert(await p.locator(".lr-rolagem").evaluate(e=>e.scrollWidth===e.clientWidth))
  await alvo.focus()
  await p.keyboard.press("Shift+Tab")
  await p.keyboard.press("Tab")
  assert(await alvo.evaluate(e=>e===document.activeElement))
  if(process.env.CAPTURAS)await p.screenshot({path:process.env.CAPTURAS+"/tabela-"+width+"-"+tema+".png"})
  const fechar=async()=>{
    const dialog=p.locator(".lr-prova[open]")
    await dialog.waitFor({timeout:3500})
    await p.keyboard.press("Escape")
    await dialog.waitFor({state:"detached"})
  }
  await p.keyboard.press("Enter")
  await fechar()
  if(width<640){
    await alvo.tap()
    await fechar()
  }
  assert(await corte.isVisible())
  console.log(width,tema,"OK")
  await p.close()
}
;(async()=>{
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const w of [390,320,1440])for(const tema of ["claro","noite"])await conferir(b,w,tema)}
  finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
