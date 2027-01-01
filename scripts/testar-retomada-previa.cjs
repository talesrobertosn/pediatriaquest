const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

// Vite local e perfis descartáveis. Nenhum pedido sai do servidor de testes.
async function conferir(b,width,tema,parcial=false){
  const ctx=await b.newContext({viewport:{width,height:width===1440?900:844},deviceScaleFactor:2,hasTouch:width<640,reducedMotion:"reduce",serviceWorkers:"block"})
  const p=await ctx.newPage()
  p.setDefaultTimeout(12000)
  await p.addInitScript(({t,parcial})=>{
    localStorage.setItem("ped-tema",t==="noite"?"escuro":"claro")
    localStorage.setItem("ped:leitor:visual:v2",JSON.stringify({tema:t,fonte:28,modo:parcial?"paginas":"rolagem"}))
  },{t:tema,parcial})
  // Só marcadores neutros. A prévia e o corte são calculados pelo leitor.
  const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:[],referencias:["X"],
    secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:8},minutos:1,palavras:12,volume:1,cor:"#12766C"}
  const texto="# Z\n\n## X\n\n"+(parcial?"X ".repeat(6000):"X\n\n".repeat(100))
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
    if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[],itens:[],temas:{}}})
    return r.continue()
  })
  await p.goto(base+"/#/resumos/z")
  const corte=p.locator(".lr .corte-conta")
  await corte.waitFor()
  const chave="ped:livros:leituras",pos="ped:leitor:v1:z:pos"
  if(parcial){
    const ultimo=p.locator(".lr [data-bloco]").last()
    const bloco=await ultimo.getAttribute("data-bloco")
    assert(await ultimo.evaluate(e=>e.textContent.includes("…")))
    const leitura={bloco,fracao:.86,progresso:86,em:3}
    await p.evaluate(({chave,pos,leitura})=>{
      localStorage.setItem(chave,JSON.stringify({z:leitura}))
      localStorage.setItem(pos,JSON.stringify(leitura.bloco))
    },{chave,pos,leitura})
    await p.reload()
    await corte.waitFor()
    await p.waitForTimeout(1300)
    await p.evaluate(()=>window.dispatchEvent(new Event("pagehide")))
    assert.deepEqual(await p.evaluate(chave=>JSON.parse(localStorage.getItem(chave)).z,chave),leitura)
    console.log(width,tema,"parcial OK")
    await ctx.close()
    return
  }
  const leitura={bloco:"b75",fracao:.5,progresso:75,em:3}
  const compacta={...leitura,bloco:"b3"}
  const outra=await p.context().newPage()
  await outra.route("**/*",r=>r.fulfill({body:"",contentType:"text/html"}))
  await outra.goto(base)
  const definir=z=>outra.evaluate(({chave,pos,z,compacta})=>{
    localStorage.setItem(chave,JSON.stringify({z,"z-compacto":compacta}))
    localStorage.setItem(pos,JSON.stringify("b75"))
  },{chave,pos,z,compacta})
  const ler=()=>outra.evaluate(({chave,pos})=>[JSON.parse(localStorage.getItem(chave)),JSON.parse(localStorage.getItem(pos))],{chave,pos})
  const sair=()=>p.evaluate(()=>window.dispatchEvent(new Event("pagehide")))
  await definir(leitura)
  await p.reload()
  await corte.waitFor()
  assert.equal(await p.locator('[data-bloco="b75"]').count(),0)
  await p.waitForTimeout(1200)
  await sair()
  assert.deepEqual(await ler(),[{z:leitura,"z-compacto":compacta},"b75"])
  await definir(undefined)
  await sair()
  assert.deepEqual(await ler(),[{"z-compacto":compacta},"b75"])
  await outra.evaluate(pos=>localStorage.removeItem(pos),pos)
  await p.locator('[data-bloco="b14"]').evaluate(e=>e.scrollIntoView({block:"center"}))
  await p.waitForFunction(chave=>JSON.parse(localStorage.getItem(chave)).z?.progresso>0,chave)
  const [dados,bloco]=await ler()
  assert.equal(bloco,dados.z.bloco)
  assert.deepEqual(dados["z-compacto"],compacta)
  await definir(leitura)
  await sair()
  assert.deepEqual(await ler(),[{z:leitura,"z-compacto":compacta},"b75"])
  console.log(width,tema,"OK")
  await p.context().close()
}
;(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
  try{for(const parcial of [false,true])await Promise.all([390,1440].flatMap(w=>["claro","noite"].map(t=>conferir(b,w,t,parcial))))}
  finally{await b.close()}
})()
