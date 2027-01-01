// Com o Vite local e o Playwright disponível, execute node scripts/testar-foco-estante.cjs.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const livro={id:"z",arquivo:"z.json",titulo:"Z",area:"X",subtemas:["Z"],referencias:["X"],
  secoes:[{id:"b0",titulo:"X",nivel:2}],abertura:{partes:1,blocos:3},minutos:1,palavras:12,volume:1,cor:"#12766C"};
const arquivos={"/leituras/indice.json":{livros:[],busca:"b.json",previas:"p.json"},"/leituras/b.json":{},"/leituras/p.json":{},
  "/provas/indicadores.json":{provas:[],itens:[],temas:{}},"/provas/temas.json":{}};

arquivos["/leituras/indice.json"].livros=Array.from({length:24},(_,i)=>({
  ...livro,id:"z"+i,area:i<12?"X":"X"+i+"-".repeat(10)
}));

async function percorrer(p,seletor){
  const grupo=p.locator(seletor).first();
  const itens=grupo.locator("button,a");
  const n=await itens.count();
  assert(n>=10);
  await grupo.evaluate(g=>g.scrollIntoView({block:"center"}));
  await itens.first().focus();
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("Tab");
  const topo=await p.evaluate(()=>scrollY);
  for(const sentido of [1,-1]){
    for(let i=sentido===1?0:n-2;i>=0&&i<n;i+=sentido){
      if(sentido<0||i)await p.keyboard.press(sentido>0?"Tab":"Shift+Tab");
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const dados=await grupo.evaluate(g=>{
        const a=document.activeElement,r=a.getBoundingClientRect(),b=g.getBoundingClientRect();
        const ordem=Array.from(g.querySelectorAll("button,a")).sort((x,y)=>x.offsetTop-y.offsetTop||x.offsetLeft-y.offsetLeft);
        const sobreposto=Array.from(g.parentElement.querySelectorAll(".bbc-seta")).some(seta=>{
          const s=seta.getBoundingClientRect();
          return s.width>0&&s.top<r.bottom&&s.bottom>r.top&&s.left<r.right&&s.right>r.left;
        });
        return {sobreposto,indice:ordem.indexOf(a),inicio:r.left-Math.max(0,b.left),fim:Math.min(innerWidth,b.right)-r.right,
          topo:scrollY,centro:a.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
      });
      assert(!dados.sobreposto&&dados.indice===i&&dados.inicio>=-0.5&&dados.fim>=-0.5&&dados.centro&&dados.topo===topo,
        seletor+" "+sentido+" "+i+" "+JSON.stringify(dados)+" topo inicial "+topo);
    }
  }
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
 try{
  for(const width of [390,1440])for(const tema of ["claro","escuro"]){
    const p=await browser.newPage({viewport:{width,height:844},reducedMotion:"reduce",serviceWorkers:"block"});
    await p.route("**/*",r=>{
      const u=new URL(r.request().url());
      if(u.origin!==base)return r.abort();
      const dados=arquivos[u.pathname.startsWith("/leituras/indice-")?"/leituras/indice.json":u.pathname];
      return dados?r.fulfill({json:dados}):r.continue();
    });
    await p.goto(base+"/#/resumos");
    await p.locator(".bbc-filtro").first().waitFor();
    await p.evaluate(async t=>{document.documentElement.dataset.tema=t;await document.fonts.ready},tema);
    await percorrer(p,".bbc-filtros");
    await percorrer(p,".bbc-fileira__trilho");
    await p.evaluate(()=>{
      sessionStorage.setItem("ped:livros:sessao:grupo","Favoritos");
      sessionStorage.setItem("ped:livros:sessao:busca","Z");
    });
    await p.reload();
    const campo=p.locator(".bb-busca input"),status=p.locator(".bb-busca [role=status]");
    await campo.focus();
    await p.locator(".bb-sug__nada").waitFor();
    assert.equal(await p.locator(".bb-sug [role=option]").count(),0);
    assert.equal(await status.textContent(),"Os filtros escondem 24 resultados.");
    await p.locator(".bb-vazio button").click();
    await campo.focus();
    assert.equal(await campo.inputValue(),"Z");
    assert.equal(await status.textContent(),"24 resumos encontrados");
    await p.keyboard.press("ArrowUp");
    await p.locator(".bb-sug [aria-selected=true] .bb-sug__todos").waitFor();
    assert(await p.locator(".bb-sug [aria-selected=true]").evaluate(e=>{
      const r=e.getBoundingClientRect(),b=e.closest(".bb-sug").getBoundingClientRect();
      return r.top>=b.top&&r.bottom<=b.bottom&&r.height>=44;
    }));
    console.log(width,tema,"OK");
    await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
