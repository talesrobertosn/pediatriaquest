// Vite local, metadados neutros e perfis descartáveis. Nenhuma conta ou leitura real.
const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const base="http://localhost:"+(process.env.PORTA||5173)
const livros=Array.from({length:15},(_,i)=>"x"+i).map((id,i)=>({id,arquivo:id+".json",titulo:id.toUpperCase(),area:"X"+i,subtemas:[],referencias:[],
  secoes:Array.from({length:8},(_,j)=>({id:"b"+j,titulo:"X"+j,nivel:2})),abertura:{partes:8,blocos:8},quantidadeBlocos:8,minutos:1,palavras:2,volume:i+1,cor:"#12766C"}))
async function conferir(b,width,tema,vista){
  const ctx=await b.newContext({viewport:{width,height:844},hasTouch:true,reducedMotion:vista,serviceWorkers:"block"})
  try{
    const p=await ctx.newPage()
    p.setDefaultTimeout(8000)
    await ctx.route("**/*",r=>{
      const u=new URL(r.request().url())
      if(u.origin!==base||r.request().method()!=="GET")return r.abort()
      if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros}})
      if(u.pathname.startsWith("/leituras/"))return r.fulfill({json:{}})
      if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[],itens:[],temas:{}}})
      return r.continue()
    })
    await p.addInitScript(({tema,ids})=>{
      localStorage["ped-tema"]=tema
      localStorage["ped:livros:vista"]=JSON.stringify("estante")
      localStorage["ped:livros:favoritos"]=JSON.stringify(ids)
    },{tema,ids:livros.map(l=>l.id)})
    await p.goto(base+"/#/resumos")
    await p.bringToFront()
    await p.locator(".bbc-filtro--lista").waitFor()
    await p.waitForTimeout(350)
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.tema),tema)
    const ajuste=async(width,height)=>{await p.setViewportSize({width,height});await p.waitForTimeout(550)}
    const origem=p.locator(".bbc-cartao").last()
    const cdp=await ctx.newCDPSession(p)
    // O toque emulado usa a origem da área ampliada, não a da janela inteira.
    const tocar=async el=>{
      const [x,y]=await el.evaluate(a=>{
        const r=a.getBoundingClientRect(),v=visualViewport
        return [r.x+r.width/2-v.offsetLeft,r.y+r.height/2-v.offsetTop]
      })
      await p.touchscreen.tap(x,y)
    }
    const medir=()=>p.evaluate(()=>{
      const a=document.activeElement,r=a.getBoundingClientRect(),v=visualViewport
      const x=r.x+r.width/2,y=r.y+r.height/2
      const acerta=py=>a.contains(document.elementFromPoint(x,py))&&py>=v.offsetTop&&py<v.offsetTop+v.height
      return {
        classe:a.className,zoom:v.scale,visivel:acerta(y)&&x>=v.offsetLeft&&x<v.offsetLeft+v.width,
        pontos:Array.from({length:44},(_,i)=>acerta(y-21.5+i)).filter(Boolean).length,
        topo:v.pageTop,
      }
    })
    // A escala já está aplicada antes de abrir. O toque não deve depender de
    // um scrollIntoView no botão Fechar feito pela automação.
    await ajuste(width,420)
    await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:2})
    for(const i of [-1,-2,-1]){
      const cartao=p.locator(".bbc-cartao").nth(i)
      await cartao.evaluate(a=>a.scrollIntoView({block:"center",inline:"center",behavior:"instant"}))
      await p.waitForTimeout(250)
      await tocar(cartao)
      await p.locator(".bb-inspecao").waitFor()
      await p.waitForTimeout(350)
      const entrada=await medir()
      assert.equal(entrada.classe,"bb-inspecao__fechar")
      assert.equal(entrada.zoom,2)
      assert.ok(entrada.visivel,JSON.stringify(entrada))
      await tocar(p.locator(".bb-inspecao__fechar"))
      await p.waitForTimeout(350)
      assert.ok(await cartao.evaluate(a=>a===document.activeElement))
      assert.ok((await medir()).visivel)
    }
    console.log(tema,width,vista,"abertura ampliada OK")
    if(vista!=="reduce"){
      // Mudar de alvo antes que a animação de entrada termine.
      await p.keyboard.press("Enter")
      await p.locator(".bb-inspecao").waitFor()
      await p.keyboard.press("Shift+Tab")
      await p.waitForTimeout(400)
      const fim=await medir()
      assert.equal(fim.classe,"bb-botao-texto")
      assert.ok(fim.visivel)
      await p.keyboard.press("Escape")
      console.log(tema,width,"troca durante a abertura OK")
      await origem.focus()
      await p.keyboard.press("Enter")
      await p.locator(".bb-inspecao").waitFor()
      await p.waitForTimeout(380)
      for(const zoom of [1,1.5,2,1]){
        await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:zoom})
        await p.waitForTimeout(150)
        for(const [tecla,classe] of [["Shift+Tab","bb-botao-texto"],["Tab","bb-inspecao__fechar"]]){
          await p.keyboard.press(tecla)
          await p.waitForTimeout(250)
          const alvo=await medir()
          assert.equal(alvo.zoom,zoom)
          assert.equal(alvo.classe,classe)
          assert.ok(alvo.visivel,JSON.stringify(alvo))
        }
      }
      await p.keyboard.press("Escape")
      console.log(tema,width,"trocas de escala OK")
      return
    }
    for(const zoom of [1,2]){
      await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:1})
      await ajuste(width,844)
      await origem.focus()
      await p.keyboard.press("Enter")
      await p.locator(".bb-inspecao").waitFor()
      await p.waitForTimeout(350)
      await cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor:zoom})
      await p.keyboard.press("Shift+Tab")
      await p.waitForTimeout(350)
      await p.evaluate(()=>document.activeElement.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"}))
      await p.waitForTimeout(150)
      const antes=await medir()
      await ajuste(width,420)
      const reduzida=await medir()
      const expandir=p.locator(".bb-inspecao .bb-botao-texto")
      await tocar(expandir)
      await p.waitForTimeout(200)
      const expandida=await medir()
      const acionado=await expandir.getAttribute("aria-expanded")
      await tocar(expandir)
      await p.waitForTimeout(200)
      const recolhida=await medir()
      assert.equal(acionado,"true")
      assert.equal(await expandir.getAttribute("aria-expanded"),"false")
      assert.ok(Math.abs(antes.topo-reduzida.topo)<=1,"página de fundo deslocada")
      await p.keyboard.press("Tab")
      await p.waitForTimeout(250)
      const tab=await medir()
      await p.keyboard.press("Shift+Tab")
      await p.waitForTimeout(250)
      const volta=await medir()
      await p.keyboard.press("Escape")
      await p.waitForTimeout(350)
      for(const estado of [antes,reduzida,expandida,recolhida,volta]){
        assert.equal(estado.classe,"bb-botao-texto")
        assert.equal(estado.zoom,zoom)
        assert.ok(estado.visivel&&estado.pontos===44,JSON.stringify(estado))
      }
      assert.equal(tab.classe,"bb-inspecao__fechar")
      assert.ok(tab.visivel)
      assert.ok(await origem.evaluate(el=>el===document.activeElement))
      assert.ok((await medir()).visivel,"cartão fora da tela")
      console.log(tema,width,zoom,"ok")
    }
  }finally{await ctx.close()}
}
;(async()=>{
 const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
   for(const width of [320,390])for(const tema of ["claro","escuro"])
     for(const movimento of ["reduce","no-preference"])await conferir(b,width,tema,movimento)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
