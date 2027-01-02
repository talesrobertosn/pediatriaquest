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
      if(u.pathname.startsWith("/flashcards/"))return r.fulfill({json:{versao:1,baralhos:[]}})
      if(u.pathname==="/treino.json")return r.fulfill({json:{provas:[],itens:[],temas:{}}})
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
    const cdp=await ctx.newCDPSession(p)
    const compor=text=>cdp.send("Input.imeSetComposition",{text,selectionStart:text.length,selectionEnd:text.length})
    const confirmar=text=>cdp.send("Input.insertText",{text})
    const rota=p.url()
    await p.evaluate(()=>{
      const el=document.createElement("input")
      el.type="search"
      el.id="nativo"
      document.body.append(el)
      window.addEventListener("keydown",e=>{window.compondo=e.isComposing},true)
    })
    const tecla=async(key,compondo)=>{
      await p.keyboard.press(key)
      assert.equal(await p.evaluate(()=>window.compondo),compondo,key)
    }
    const ativa=el=>el.getAttribute("aria-activedescendant")
    const nativo=p.locator("#nativo")
    await nativo.focus()
    await compor("X")
    for(const key of ["ArrowDown","ArrowUp","Enter"]){
      await tecla(key,true)
      assert.equal(await nativo.inputValue(),"X")
      assert.ok(await nativo.evaluate(el=>el===document.activeElement))
    }
    await compor("")
    await nativo.fill("X")
    await compor("1")
    await tecla("Escape",true)
    console.log(width,tema,"Escape nativo preservou prefixo",(await nativo.inputValue()).startsWith("X"))
    await compor("")
    await nativo.evaluate(el=>el.remove())
    for(const seletor of [".bb-busca",".pt-busca"]){
      const menu=seletor===".pt-busca"
      if(menu)await p.keyboard.press("Control+k")
      const campo=p.locator(seletor+" input:visible").first()
      await campo.focus()
      await compor("X")
      await p.waitForTimeout(500)
      const inicial=await ativa(campo)
      assert.equal(await campo.getAttribute("aria-expanded"),"true")
      for(const key of ["ArrowUp","ArrowDown","Enter"]){
        await tecla(key,true)
        await p.waitForTimeout(100)
        assert.equal(await ativa(campo),inicial,key)
        assert.equal(await campo.getAttribute("aria-expanded"),"true",key)
        assert.equal(await campo.inputValue(),"X")
        assert.ok(await campo.evaluate(el=>el===document.activeElement))
        assert.equal(await p.locator(".bb-inspecao").count(),0)
        assert.equal(p.url(),rota)
      }
      // Confirmar o prefixo, trocar o trecho em edição e cancelar só esse trecho.
      await confirmar("X")
      await tecla("ArrowDown",false)
      await p.waitForTimeout(150)
      assert.notEqual(await ativa(campo),inicial)
      await compor("1")
      await compor("2")
      await p.waitForTimeout(400)
      assert.equal(await campo.inputValue(),"X2")
      const atual=await ativa(campo)
      if(atual)assert.ok(await p.evaluate(id=>!!document.getElementById(id),atual))
      await tecla("Escape",true)
      assert.ok((await campo.inputValue()).startsWith("X"))
      await compor("")
      await p.waitForTimeout(350)
      assert.equal(await campo.inputValue(),"X")
      assert.equal(await ativa(campo),inicial)
      await tecla("ArrowDown",false)
      assert.notEqual(await ativa(campo),inicial)
      if(!menu){
        await tecla("Enter",false)
        await p.locator(".bb-inspecao").waitFor()
        await p.keyboard.press("Escape")
        await campo.focus()
      }else{
        await tecla("ArrowUp",false)
        assert.equal(await ativa(campo),inicial)
      }
      await tecla("Escape",false)
      if(await campo.inputValue())await tecla("Escape",false)
      assert.equal(await campo.inputValue(),"")
      assert.equal(p.url(),rota)
      console.log(width,tema,seletor,"OK")
    }
  }finally{await ctx.close()}
}
;(async()=>{
 const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"})
 try{
   for(const width of [320,390,1440])for(const tema of ["claro","escuro"])
     await conferir(b,width,tema,"reduce")
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
