const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)

// Vite local e perfis descartáveis. Nenhum pedido sai do servidor de testes.
async function conferir(b,width,tema,modo="rolagem"){
  const ctx=await b.newContext({viewport:{width,height:width===1440?900:844},deviceScaleFactor:2,hasTouch:width<640,reducedMotion:"reduce",serviceWorkers:"block"})
  const p=await ctx.newPage()
  p.setDefaultTimeout(12000)
  await p.addInitScript(({t,modo})=>{
    localStorage.setItem("ped-tema",t==="noite"?"escuro":"claro")
    localStorage.setItem("ped:leitor:visual:v2",JSON.stringify({tema:t,fonte:28,modo}))
  },{t:tema,modo})
  // Só marcadores neutros. O cache do histórico precisa preservar a página do leitor.
  const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:[],referencias:["X"],
    secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:8},minutos:1,palavras:12,volume:1,cor:"#12766C"}
  const texto="# Z\n\n## X\n\n"+"X\n\n".repeat(100)
  await p.route("**/*",async r=>{
    const u=new URL(r.request().url())
    if(u.origin!==base||r.request().method()!=="GET")return r.abort()
    if(u.pathname==="/fora")return r.fulfill({contentType:"text/html",body:"X"})
    if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros:[livro]}})
    if(u.pathname==="/leituras/z.json")return r.fulfill({json:{texto,referencias:[]}})
    if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[],itens:[],temas:{}}})
    return r.continue()
  })
  await p.goto(base+"/#/resumos/z?bloco=b10")
  await p.waitForSelector(".lr [data-bloco=b75]",{state:"attached"})
  await p.evaluate(()=>document.fonts.ready)
  await p.waitForFunction(()=>!!localStorage["ped:leitor:v1:z:pos"])
  const outra=await ctx.newPage()
  await outra.route("**/*",r=>r.fulfill({contentType:"text/html",body:"X"}))
  await outra.goto(base+"/fora")
  const ler=()=>outra.evaluate(()=>[JSON.parse(localStorage["ped:livros:leituras"]||"{}").z?.bloco,JSON.parse(localStorage["ped:leitor:v1:z:pos"]||"null")])
  assert.deepEqual(await ler(),["b10","b10"])
  await p.evaluate(()=>{window.congelou=0;document.addEventListener("freeze",()=>window.congelou++)})
  await p.goto(base+"/fora")
  await outra.evaluate(()=>{
    localStorage["ped:livros:leituras"]=JSON.stringify({z:{bloco:"b75",progresso:75,fracao:.4,em:Date.now()}})
    localStorage["ped:leitor:v1:z:pos"]=JSON.stringify("b75")
  })
  await p.goBack({waitUntil:"commit",timeout:3000}).catch(e=>{if(e.name!=="TimeoutError")throw e})
  await p.waitForSelector(".lr [data-bloco=b75]",{state:"attached"})
  await p.waitForTimeout(1200)
  assert.equal(await p.evaluate(()=>window.congelou),1)
  assert.deepEqual(await ler(),["b75","b75"])
  await p.goto(base+"/fora")
  assert.deepEqual(await ler(),["b75","b75"])
  await outra.evaluate(()=>{
    localStorage.removeItem("ped:leitor:v1:z:pos")
    localStorage.removeItem("ped:livros:leituras")
  })
  await p.goBack({waitUntil:"commit",timeout:3000}).catch(e=>{if(e.name!=="TimeoutError")throw e})
  await p.waitForSelector(".lr [data-bloco=b75]",{state:"attached"})
  assert.equal(await p.evaluate(()=>window.congelou),2)
  await p.waitForTimeout(1100)
  assert.deepEqual(await ler(),[undefined,null])
  await p.locator(".lr-rolagem").evaluate(e=>e.scrollBy({top:e.clientHeight*2,left:e.clientWidth*2,behavior:"instant"}))
  await outra.waitForFunction(()=>!!localStorage["ped:leitor:v1:z:pos"],null,{timeout:5000})
  const [novo,antigo]=await ler()
  assert.equal(novo,antigo)
  assert.notEqual(novo,"b10")
  // A atualização externa durante o atraso de 900 ms prevalece sobre a posição anterior.
  await p.locator(".lr-rolagem").evaluate(e=>e.scrollBy({top:e.clientHeight,left:e.clientWidth,behavior:"instant"}))
  await p.waitForTimeout(180)
  await outra.evaluate(()=>{
    localStorage["ped:livros:leituras"]=JSON.stringify({z:{bloco:"b75",progresso:75,fracao:.6,em:Date.now()}})
    localStorage["ped:leitor:v1:z:pos"]=JSON.stringify("b75")
  })
  await p.waitForTimeout(1200)
  assert.deepEqual(await ler(),["b75","b75"])
  // Uma falha não deve contar como posição já gravada. A saída tenta de novo.
  await p.evaluate(()=>{
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
      if(k==="ped:livros:leituras"){
        Storage.prototype.setItem=set
        window.recusa=true
        throw new DOMException("X","QuotaExceededError")
      }
      return set.call(this,k,v)
    }
  })
  await p.locator(".lr-rolagem").evaluate(e=>e.scrollBy({top:e.clientHeight,left:e.clientWidth,behavior:"instant"}))
  await p.waitForFunction(()=>window.recusa)
  await p.goto(base+"/fora")
  const [apos,simples]=await ler()
  assert.equal(apos,simples)
  assert.notEqual(apos,"b75")
  assert.equal(await outra.evaluate(()=>JSON.parse(localStorage["ped:livros:leituras"]).z.progresso),75)
  console.log(width,tema,modo,novo,apos)
  await ctx.close()
}
;(async()=>{
 const b=await chromium.launch({ignoreDefaultArgs:["--disable-back-forward-cache"],executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
   for(const width of [390,1440])for(const tema of ["claro","noite"])
     await conferir(b,width,tema,tema==="claro"?"rolagem":"paginas")
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
