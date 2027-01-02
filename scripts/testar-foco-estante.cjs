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

async function reduzirAltura(p,width){
  const cdp=await p.context().newCDPSession(p);
  const escala=pageScaleFactor=>cdp.send("Emulation.setPageScaleFactor",{pageScaleFactor});
  const ajustar=async height=>{
    await p.setViewportSize({width,height});
    await p.waitForTimeout(200);
  };
  const estante=p.locator(".bb-modo button").first();
  const ficha=p.locator("button.bb-linha__acao").last();
  try{
    for(const zoom of [1,2])for(const [alvo,y] of [[estante,99],[estante,359],[ficha,359]]){
      await escala(1);
      await ajustar(844);
      await alvo.focus();
      await p.keyboard.press("Shift+Tab");
      await p.keyboard.press("Tab");
      await alvo.evaluate((e,y)=>scrollBy({top:e.getBoundingClientRect().top-y,behavior:"instant"}),y);
      await escala(zoom);
      await p.waitForTimeout(180);
      const antes=await p.evaluate(()=>scrollY);
      if(alvo===ficha){
        await p.keyboard.press("Enter");
        await p.locator(".bb-inspecao").waitFor();
      }
      await ajustar(420);
      if(alvo===ficha){
        await p.keyboard.press("Escape");
        await p.locator(".bb-inspecao").waitFor({state:"hidden"});
        await p.waitForTimeout(180);
      }
      assert(await alvo.evaluate((e,z)=>{
        const v=visualViewport,r=e.getBoundingClientRect();
        const limite=Math.min(v.offsetTop+v.height,document.querySelector(".navegacao-mobile").getBoundingClientRect().top);
        return v.scale===z&&document.activeElement===e&&r.top>=v.offsetTop&&r.bottom<=limite;
      },zoom),"Controle fora da altura útil com zoom "+zoom);
      if(y===99)assert.equal(await p.evaluate(()=>scrollY),antes);
      const fim=await p.evaluate(()=>scrollY);
      await ajustar(844);
      assert.equal(await p.evaluate(()=>scrollY),fim);
    }
  }finally{
    await escala(1);
    await cdp.detach();
  }
}

async function mudarLargura(p,width){
  const ajustar=async largura=>{
    await p.setViewportSize({width:largura,height:844});
    await p.waitForTimeout(300);
  };
  async function manter(alvo,largura){
    await alvo.focus();
    await p.keyboard.press("Shift+Tab");
    await p.keyboard.press("Tab");
    assert(await alvo.evaluate(e=>e===document.activeElement));
    await ajustar(largura);
    assert(await alvo.evaluate(e=>{
      const r=e.getBoundingClientRect();
      return e===document.activeElement&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
        e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }), "Foco fora de alcance em "+largura+" "+alvo);
  }
  const lista=p.locator(".bbc-filtro--lista");
  await ajustar(859);
  await manter(lista,860);
  await manter(lista,859);
  await ajustar(1440);
  await manter(p.locator(".bbc-filtro:not(.bbc-filtro--lista)").last(),390);
  await ajustar(860);
  await manter(p.locator(".bbc-cartao").last(),390);
  await ajustar(860);
  await p.keyboard.press("Enter");
  await p.locator(".bb-inspecao").waitFor();
  await ajustar(390);
  await p.keyboard.press("Escape");
  await p.locator(".bbc-cartao:focus").waitFor();
  assert(await p.locator(".bbc-cartao").last().evaluate(e=>{
    const r=e.getBoundingClientRect();
    return e===document.activeElement&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+3));
  }));
  const campo=p.locator(".bb-busca input");
  await campo.fill("Z");
  await ajustar(860);
  assert(await campo.evaluate(e=>e===document.activeElement&&e.value==="Z"));
  await campo.fill("");
  await ajustar(width);
  if(width===390){
    await p.locator(".bbc-cartao").first().tap();
    await p.locator(".bb-inspecao").waitFor();
    await ajustar(860);
    assert(await p.locator(".bb-inspecao").evaluate(e=>e.contains(document.activeElement)));
    await p.locator(".bb-inspecao__fechar").tap();
    await ajustar(width);
    await lista.tap();
    const estante=p.locator(".bb-modo button").first();
    await estante.waitFor();
    await reduzirAltura(p,width);
    await ajustar(860);
    const ficha=p.locator("button.bb-linha__acao").last();
    for(const toque of [false,true]){
      if(toque)await ficha.tap();
      else{
        await ficha.focus();
        await p.keyboard.press("Enter");
      }
      await p.locator(".bb-inspecao").waitFor();
      await ajustar(toque?860:390);
      if(toque)await p.locator(".bb-inspecao__fechar").tap();
      else await p.keyboard.press("Escape");
      await p.locator(".bb-inspecao").waitFor({state:"hidden"});
      await p.waitForTimeout(200);
      assert(await ficha.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return e===document.activeElement&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
    }
    await estante.tap();
    await lista.waitFor();
    await ajustar(width);
    assert.equal(await p.locator(".bbc-filtro--lista").count(),1);
  }
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
 try{
  for(const width of [390,1440])for(const tema of ["claro","escuro"]){
    const p=await browser.newPage({viewport:{width,height:844},hasTouch:width===390,reducedMotion:"reduce",serviceWorkers:"block"});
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
    await mudarLargura(p,width);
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
