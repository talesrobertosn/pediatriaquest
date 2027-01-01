// Com o Vite local e o Playwright disponível, execute node scripts/testar-controles-leitura.cjs.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const texto="## X\n\n==X = Y== [[Z]]\n\n| A | B |\n|---|---|\n| "+"W".repeat(48)+" | Z |";
const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:["Z"],referencias:["X"],
  secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:3},minutos:1,palavras:12,volume:1,cor:"#12766C"};
const arquivos={"/leituras/indice.json":{livros:[livro],busca:"busca.json",previas:"previas.json"},
  "/leituras/busca.json":{z:texto},"/leituras/previas.json":{z:[["b0","X",2]]},"/leituras/z.json":{texto,referencias:[
    {livro:"X",edicao:"E",capitulo:"C",pagina:"https://example.org/x"},
    {livro:"Y",pagina:"P www.ncbi.nlm.nih.gov/books/NBK123/"},
    {livro:"Z",pagina:"www.example.org/z"}
  ]},
  "/provas/indicadores.json":{provas:[],itens:[],temas:{}},"/provas/temas.json":{}};

async function testarAlturaReduzida(p){
  const campo=p.locator(".bb-busca input"),tela=p.viewportSize();
  await campo.fill("Z");
  await p.locator(".bb-sug").waitFor();
  await campo.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  await p.setViewportSize({...tela,height:320});
  await p.waitForFunction(()=>{
    const e=document.querySelector(".bb-busca input"),r=e.getBoundingClientRect();
    return e===document.activeElement&&document.elementFromPoint(r.x+10,r.y+10)===e;
  },null,{timeout:2500});
  await p.keyboard.press("Escape");
  assert(await campo.evaluate(e=>e===document.activeElement&&e.value==="Z"&&e.getAttribute("aria-expanded")==="false"));
  await p.setViewportSize(tela);
  await p.keyboard.press("Escape");
  assert(await campo.evaluate(e=>e===document.activeElement&&!e.value));
}

async function testarBusca(p){
  const campo=p.locator(".bb-busca input"),limpar=p.getByRole("button",{name:"Limpar a busca",exact:true});
  const fileiras=p.locator(".bbc-fileira"),total=await fileiras.count();
  assert(total>0);
  for(const teclado of [false,true]){
    assert.equal(await limpar.count(),0);
    await campo.fill(teclado?"ZZZ":"Z");
    await limpar.scrollIntoViewIfNeeded();
    assert.equal(await fileiras.count(),0);
    if(!teclado){
      const sugestoes=p.locator(".bb-sug [role=option]");
      assert(await sugestoes.count()>0);
      assert(await sugestoes.evaluateAll(itens=>itens.every(e=>e.offsetWidth>=44&&e.offsetHeight>=44)));
    }
    const alvo=await limpar.evaluate(e=>{
      const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      const c=document.querySelector(".bb-busca input").getBoundingClientRect();
      const toca=(a,b)=>e.contains(document.elementFromPoint(a,b));
      return {largura:r.width,altura:r.height,separado:c.width>0&&c.right<=r.left,
        toque:[-21.5,21.5].every(d=>toca(x+d,y)&&toca(x,y+d))};
    });
    assert(alvo.largura>=44&&alvo.altura>=44&&alvo.separado&&alvo.toque,JSON.stringify(alvo));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(teclado){
      await p.keyboard.press("Tab");
      assert(await limpar.evaluate(e=>e.matches(":focus-visible")&&getComputedStyle(e).outlineStyle!=="none"));
      await p.keyboard.press("Enter");
    }else await limpar.click();
    await fileiras.first().waitFor();
    assert.equal(await fileiras.count(),total);
    assert.equal(await limpar.count(),0);
    assert.equal(await p.locator(".bb-sug:visible").count(),0);
    assert(await campo.evaluate(e=>e===document.activeElement&&!e.value&&e.getAttribute("aria-expanded")==="false"));
  }
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
 try{
  const p=await browser.newPage({reducedMotion:"reduce",serviceWorkers:"block"});
  // A aba nova recebe um marcador local. Nenhuma consulta a terceiros.
  await p.context().route("https://www.ncbi.nlm.nih.gov/books/NBK123/",r=>r.fulfill({body:"Z",contentType:"text/plain"}));
  await p.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin!==base)return r.abort();
    return arquivos[u.pathname]?r.fulfill({json:arquivos[u.pathname]}):r.continue();
  });
  const medir=async seletor=>{
    const lista=p.locator(seletor+":visible");
    await lista.first().waitFor();
    await p.keyboard.press("Tab");
    for(const elemento of await lista.all()){
      await elemento.focus();
      const [w,h,foco,cabe]=await elemento.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return [r.width,r.height,e.matches(":focus-visible")&&getComputedStyle(e).outlineStyle!=="none",e.scrollWidth<=e.clientWidth+1];
      });
      assert(w>=44&&h>=44&&foco&&cabe,seletor+" "+w+"×"+h+" foco="+foco);
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await p.goto(base+"/#/resumos");
  for(const tela of ["estante","leitor"]){
    if(tela==="leitor")await p.evaluate(()=>location.hash="#/resumos/z");
    for(const width of tela==="estante"?[320,390,1440]:[390,1440])for(const tema of ["claro","escuro"]){
      await p.setViewportSize({width,height:844});
      await p.evaluate(t=>document.documentElement.dataset.tema=t,tema);
      if(tela==="estante"){
        await p.locator(width<860?".bbc-filtro--lista:first-child":".bbc-filtro--lista:last-child").waitFor();
        await testarBusca(p);
        await testarAlturaReduzida(p);
        await medir(".bbc-filtro");
        await medir(".bbc-fileira__tudo");
      }else{
        await p.locator(".lr").evaluate((l,t)=>l.dataset.tema=t==="escuro"?"dia":"noite",tema);
        await medir(".lr-ferr");
        const links=p.locator(".te-referencias").getByRole("link",{name:/abre em nova aba/});
        assert.equal(await links.count(),2);
        await medir(".te-referencias a");
        await p.keyboard.press("Shift+Tab");
        assert(await links.first().evaluate(e=>e===document.activeElement&&e.href==="https://example.org/x"));
        await p.keyboard.press("Tab");
        assert(await links.last().evaluate(e=>e===document.activeElement&&e.href==="https://www.ncbi.nlm.nih.gov/books/NBK123/"
          &&e.target==="_blank"&&e.relList.contains("noopener")&&e.relList.contains("noreferrer")));
        const limites=await p.evaluate(()=>[".te-referencias",".lr-pilula"].map(s=>document.querySelector(s).getBoundingClientRect()));
        assert(limites[0].bottom<=limites[1].top,"Indicador sobre as referências com foco");
        const nova=p.context().waitForEvent("page",{timeout:5000});
        await p.keyboard.press("Enter");
        const aba=await nova;
        await aba.waitForURL("https://www.ncbi.nlm.nih.gov/books/NBK123/",{timeout:5000});
        assert.equal(aba.url(),"https://www.ncbi.nlm.nih.gov/books/NBK123/");
        assert(await aba.evaluate(()=>!window.opener));
        await aba.close();
        await p.bringToFront();
        const tabela=p.locator(".lr-pagina .te-tabela");
        assert(await tabela.evaluate(e=>e.scrollWidth<=e.clientWidth));
        assert.equal(await p.locator(".lr-pagina mark.te-destaque").textContent(),"X = Y");
        if(width===390){
          await medir(".te-curta");
          await p.locator(".te-curta").press("Enter");
          await p.locator("dialog.te-referencia[open]").waitFor();
          await p.keyboard.press("Escape");
          await p.locator("dialog.te-referencia[open]").waitFor({state:"hidden"});
          assert(await p.locator(".te-curta").evaluate(e=>document.activeElement===e));
        }
      }
      console.log(tela,width,tema,"OK");
    }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
