// Chrome local, perfil temporário, todos os registros em memória ou no armazenamento deste perfil.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const chave="ped:leitor:v1:z";
const livro={id:"z",titulo:"Z",arquivo:"z.json",area:"X",subtemas:[],volume:1,cor:"#12766C",
  secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:2},minutos:1,palavras:1};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
  try{
    const contexto=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:"block",reducedMotion:"reduce"});
    await contexto.route("**/*",r=>{
      const u=new URL(r.request().url());
      if(u.origin!==base||r.request().method()!=="GET")return r.abort();
      if(u.pathname.startsWith("/leituras/indice"))return r.fulfill({json:{livros:[livro]}});
      if(u.pathname==="/leituras/z.json")return r.fulfill({json:{texto:"# Z\n\n## X"+"\n\nX".repeat(50),referencias:[]}});
      if(u.pathname.startsWith("/provas/"))return r.fulfill({json:{provas:[],itens:[],temas:{}}});
      return r.continue();
    });
    const a=await contexto.newPage(),b=await contexto.newPage();
    await a.addInitScript(chave=>{
      if(localStorage.getItem(chave))return;
      const marcas=["z1","z2"].map(id=>({id,nota:"Z".repeat(550),favorita:false,cor:"amarelo",ancora:{trechos:[{bloco:"b0",exato:"X",inicio:0,fim:1}]}}));
      localStorage.setItem(chave,JSON.stringify(marcas));
    },chave);
    const url=base+"/#/resumos/caderno";
    await a.goto(url);
    const abrir=a.getByRole("button",{name:"Revisar em sequência"});
    await abrir.click();
    const modal=a.locator(".bb-revisao");
    assert(await modal.evaluate(e=>e.scrollWidth===e.clientWidth&&[...e.querySelectorAll("button,a")].every(c=>c.getBoundingClientRect().height>=44)));
    await a.keyboard.press("Escape");
    assert(await abrir.evaluate(e=>e===document.activeElement));
    await a.getByRole("button",{name:"Remover o destaque"}).first().click();
    assert(await a.getByRole("button",{name:"Desfazer a remoção"}).evaluate(e=>document.activeElement===e));
    await b.goto(url);
    await b.locator(".bb-nota-item textarea").fill("Z3");
    await b.locator(".bb-nota-item__acoes button[aria-pressed]").click();
    await a.getByRole("button",{name:"Desfazer a remoção"}).click();
    assert(await a.locator(".bb-nota-item textarea").first().evaluate(e=>document.activeElement===e));
    const dados=await a.evaluate(chave=>JSON.parse(localStorage.getItem(chave)),chave);
    assert.deepEqual(dados.map(i=>i.id),["z1","z2"]);
    assert(dados[1].nota==="Z3"&&dados[1].favorita,"Desfazer descartou a alteração independente da segunda aba");
    await b.locator(".bb-nota-item").nth(1).waitFor();
    const remover=a.getByRole("button",{name:"Remover o destaque"});
    await remover.first().click();
    await remover.first().click();
    await a.getByRole("button",{name:"Desfazer a remoção"}).click();
    assert.equal(await a.locator(".bb-nota-item textarea").inputValue(),"Z3");
    assert.equal(await a.locator(".bb-nota-item__acoes button[aria-pressed]").getAttribute("aria-pressed"),"true");
    const nota=a.locator(".bb-nota-item textarea").first();
    await nota.waitFor();
    await a.evaluate(chave=>{
      const gravar=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===chave)throw new DOMException("X","QuotaExceededError");
        return gravar.call(this,k,v);
      };
      window.retomar=()=>Storage.prototype.setItem=gravar;
    },chave);
    await nota.fill("Z4");
    const tentar=a.getByRole("button",{name:"Tentar salvar novamente"});
    await tentar.waitFor();
    assert.equal(await nota.inputValue(),"Z4");
    assert(await a.evaluate(k=>JSON.parse(localStorage[k])[0].nota==="Z3",chave));
    const arquivo=a.waitForEvent("download",{timeout:5000});
    await a.getByRole("button",{name:"Exportar minhas notas"}).click();
    const copia=await require("node:fs/promises").readFile(await (await arquivo).path(),"utf8");
    assert(copia.includes("Z4")&&!copia.includes("Z3"),"A cópia não corresponde à nota visível");
    await a.evaluate(()=>window.retomar());
    await tentar.click();
    await tentar.waitFor({state:"detached"});
    assert(await nota.evaluate(e=>document.activeElement===e),"Foco perdido após tentar de novo");
    assert(await a.evaluate(k=>JSON.parse(localStorage[k])[0].nota==="Z4",chave));
    const leitor=await contexto.newPage();
    await leitor.goto(base+"/#/resumos/z");
    await leitor.locator(".lr-capa").waitFor();
    const marcar=leitor.locator('[data-guia="lr-marcar"]');
    const desfazer=leitor.getByRole("button",{name:"Desfazer",exact:true});
    const ler=()=>leitor.evaluate(k=>JSON.parse(localStorage[k]),chave);
    await marcar.click();
    await desfazer.waitFor({timeout:4000});
    await nota.fill("Z5");
    await desfazer.click();
    assert.deepEqual((await ler()).map(m=>m.nota),["Z5"]);
    await marcar.click();
    await marcar.click();
    await nota.fill("Z6");
    await desfazer.click();
    const depois=await ler();
    assert.equal(depois.length,2);
    assert(depois.some(m=>m.marcador)&&depois.some(m=>m.nota==="Z6"));
    const fav=p=>p.locator(".lr-acao[aria-pressed]").filter({hasText:/Favorit/i});
    await a.goto(base+"/#/resumos/z");
    await fav(a).waitFor();
    const recusarFavorito=()=>a.evaluate(()=>{
      const gravar=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.endsWith(':favoritos'))throw new DOMException("X","QuotaExceededError");
        return gravar.call(this,k,v)
      };
      window.retomar=()=>Storage.prototype.setItem=gravar;
    });
    await recusarFavorito();
    await fav(a).click();
    await a.waitForTimeout(1200); // Inclui a gravação automática de posição.
    assert.equal(await fav(a).getAttribute("aria-pressed"),"false");
    const aviso=a.locator(".lr-salvo--falha");
    for(const width of [320,390,420,720,1040,1440]){
      await a.setViewportSize({width,height:844});
      assert(await aviso.evaluate(e=>e.clientHeight>0&&e.clientWidth>=e.scrollWidth&&e.closest(".lr-barra").scrollWidth<=innerWidth));
    }
    await a.evaluate(()=>window.retomar());
    await fav(a).click();
    await aviso.waitFor({state:"detached"});
    await leitor.locator('.lr-acao[aria-pressed="true"]').filter({hasText:/Favorit/i}).waitFor({timeout:5000});
    await fav(leitor).click();
    await a.locator('.lr-acao[aria-pressed="false"]').filter({hasText:/Favorit/i}).waitFor({timeout:5000});
    await a.goto(base+"/#/resumos");
    await a.setViewportSize({width:390,height:422});
    const cartao=a.locator(".bbc-cartao").first();
    await cartao.focus();
    await a.keyboard.press("Enter");
    const ficha=a.locator(".bb-inspecao");
    await ficha.waitFor();
    const favorito=ficha.locator(".bb-insp__acoes button");
    await recusarFavorito();
    await favorito.click();
    assert.equal(await ficha.locator("[role=alert]").count(),1);
    assert.equal(await favorito.getAttribute("aria-pressed"),"false");
    await a.evaluate(()=>window.retomar());
    await favorito.click();
    assert.equal(await ficha.locator("[role=alert]").count(),0);
    for(const tecla of ["Tab","Shift+Tab"])for(let j=0;j<8;j++){
      await a.keyboard.press(tecla);
      assert(await ficha.evaluate(e=>e.contains(document.activeElement)));
    }
    await a.keyboard.press("Escape");
    await ficha.waitFor({state:"detached"});
    assert(await cartao.evaluate(e=>document.activeElement===e));
    console.log("Revisão, cota, duas abas, última remoção, favoritos, foco e marcadores OK");
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1});
