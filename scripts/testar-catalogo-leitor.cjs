// Após vite build, com Vite local e Playwright disponíveis. Só a estrutura passa para o navegador.
const sharp=require("sharp");
const {chromium}=require("playwright");
const {readFileSync,readdirSync}=require("node:fs");
const assert=require("node:assert/strict");
const base="http://localhost:"+(process.env.PORTA||5173);
const dir="dist/leituras/";
const ler=nome=>JSON.parse(readFileSync(dir+nome,"utf8"));
const indices=readdirSync(dir).filter(n=>/^indice-.*\.json$/.test(n));
assert.equal(indices.length,1);
const versoes=a=>a.flatMap(l=>[l,l.aprofundamento].filter(Boolean));
const fontes=versoes(require("../public/biblioteca-tep.json"));
const fichas=versoes(ler(indices[0]).livros);
assert.equal(fichas.length,fontes.length);
const arquivos={"/provas/indicadores.json":{provas:[],itens:[],temas:{}},"/provas/temas.json":{}};
const marcadores=new Map();
const livros=fichas.map((f,i)=>{
  const id="z"+i,arquivo=id+".json",dados=ler(f.arquivo),original=dados.texto;
  assert(f.id===fontes[i].id&&original===fontes[i].texto,id+" divergente da origem");
  const dimensoes={};
  let n=0;
  const texto=original.split("\n").map(l=>{
    const t=l.trim();
    if(!t||t==="!fim")return t;
    if(/^#{2,3} /.test(t))return t.split(" ")[0]+" S"+n++;
    if(t.startsWith("# "))return "# "+id;
    if(t.startsWith("!figura ")){
      const origem=/^!figura\s+\S+\s+imagem=(\S+)/.exec(t)?.[1];
      const pos=Object.keys(dimensoes).length;
      const chave=id+" figura "+pos;
      const tamanho=dados.dimensoes?.[origem];
      assert(Array.isArray(tamanho)&&tamanho.length===2&&tamanho.every(n=>Number.isSafeInteger(n)&&n>0),chave+" sem medidas válidas");
      const nome=id+"/f"+pos+".jpeg";
      dimensoes[nome]=tamanho;
      marcadores.set("/figuras/"+nome,{chave,origem,tamanho});
      return "!figura 1 imagem="+nome;
    }
    if(t.startsWith("!tabela "))return "!tabela X";
    if(t.startsWith("!questoes "))return "!questoes central=z:1";
    if(/^(conceito|como|armadilha):/i.test(t))return t.split(":")[0]+": X";
    if(t.startsWith("|"))return /^\|[\s:|-]+\|$/.test(t)?t:t.replace(/(?:\\\||[^|])+/g,"X");
    return "X";
  }).join("\n");
  assert.equal(n,f.secoes.length,id+" títulos");
  arquivos["/leituras/"+arquivo]={texto,referencias:["X"],dimensoes};
  return {id,arquivo,titulo:id,area:"X",referencias:["X"],volume:1,minutos:1,cor:"#12766C",
    quantidadeBlocos:f.quantidadeBlocos,secoes:f.secoes.map(({id,nivel},j)=>({id,nivel,titulo:"S"+j}))};
});

async function conferir({l,medidas}){
  const quadro=()=>new Promise(r=>requestAnimationFrame(r));
  await quadro();await quadro();await document.fonts.ready;
  const blocos=[...document.querySelectorAll(".lr-pagina [data-bloco]")];
  const falhas=[];
  for(const [i,b] of blocos.entries()){
    if(b.dataset.bloco!=="b"+i||!b.offsetHeight||!b.offsetWidth||!b.checkVisibility())falhas.push("b"+i);
  }
  const figuras=document.querySelectorAll(".lr-pagina .fig-editorial");
  for(const [i,fig] of figuras.entries()){
    const [w,h]=medidas[i]??[];
    const botao=fig.querySelector(":scope > button");
    const imagem=botao?.querySelector("img");
    if(!imagem||imagem.getAttribute("width")!==String(w)||imagem.getAttribute("height")!==String(h)
      ||Math.abs(botao.offsetHeight-Math.max(54,botao.getBoundingClientRect().width*h/w))>1)falhas.push("f"+i+" medidas "+[w,h,botao?.offsetWidth,botao?.offsetHeight,imagem?.naturalWidth,imagem?.naturalHeight]);
  }
  const tabelas=[...document.querySelectorAll(".lr-pagina table")];
  for(const [i,t] of tabelas.entries()){
    if(!t.offsetHeight||!t.offsetWidth||!t.checkVisibility())falhas.push("t"+i);
  }
  const rolagem=document.querySelector(".lr-rolagem");
  for(const [i,s] of l.secoes.entries()){
    document.querySelector('[data-guia="lr-indice"]').click();
    await Promise.resolve();
    const botoes=document.querySelectorAll(".lr-indice button");
    if(botoes.length!==l.secoes.length+1)throw Error(l.id+" índice "+botoes.length);
    botoes[i+1].click();
    await Promise.resolve();
    const el=document.querySelector('[data-bloco="'+s.id+'"] h'+s.nivel);
    const r=el?.getBoundingClientRect(),c=rolagem.getBoundingClientRect();
    if(!r||el.firstChild.textContent!==s.titulo||r.top<c.top-1||r.bottom>c.bottom+1)falhas.push(s.id+" destino");
  }
  return {blocos:blocos.length,tabelas:tabelas.length,linhas:tabelas.reduce((n,t)=>n+t.rows.length,0),
    figuras:document.querySelectorAll(".lr-pagina figure").length,falhas};
}

(async()=>{
 const {caminhoFigura}=await import("./resumos/blocos.mjs");
 for(const {chave,origem,tamanho} of marcadores.values()){
   assert(caminhoFigura(origem),chave+" caminho");
   const meta=await sharp("dist/figuras/"+origem).metadata().catch(()=>null);
   assert(meta?.autoOrient,chave+" sem imagem legível");
   assert.deepEqual(tamanho,[meta.autoOrient.width,meta.autoOrient.height],chave+" dimensões divergentes");
 }
 const browser=await chromium.launch({executablePath:process.env.CHROME||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce",serviceWorkers:"block"});
  await p.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin!==base)return r.abort();
    if(u.pathname.startsWith("/figuras/")){
      const tamanho=marcadores.get(u.pathname)?.tamanho;
      if(!tamanho)return r.abort();
      return r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+tamanho[0]+'" height="'+tamanho[1]+'"/>'});
    }
    const dados=u.pathname.startsWith("/leituras/indice")?{livros}:arquivos[u.pathname];
    return dados?r.fulfill({json:dados}):r.continue();
  });
  const totais={linhas:0,versoes:0,blocos:0,secoes:0,tabelas:0,figuras:0};
  for(const [i,l] of livros.entries()){
    await p.goto(base+"/#/resumos/"+l.id);
    await p.waitForFunction(id=>document.querySelector(".lr-capa h1")?.textContent===id,l.id,{timeout:10000});
    const medidas=Object.values(arquivos["/leituras/"+l.arquivo].dimensoes);
    const r=await p.evaluate(conferir,{l,medidas});
    const original=fontes[i].texto;
    assert.equal(r.blocos,l.quantidadeBlocos,l.id+" blocos");
    const linhas=original.split("\n").map(t=>t.trim());
    const tabela=t=>t?.startsWith("|")&&t.endsWith("|");
    assert.equal(r.tabelas,linhas.filter((t,j)=>tabela(t)&&!tabela(linhas[j-1])).length,l.id+" tabelas");
    assert.equal(r.linhas,linhas.filter(t=>tabela(t)&&!/^\|[\s:|-]+\|$/.test(t)).length,l.id+" linhas");
    assert.equal(r.figuras,(original.match(/^!figura /gm)||[]).length,l.id+" figuras");
    assert.deepEqual(r.falhas,[],l.id+" "+r.falhas.slice(0,5));
    totais.linhas+=r.linhas;totais.versoes++;totais.blocos+=r.blocos;totais.secoes+=l.secoes.length;
    totais.tabelas+=r.tabelas;totais.figuras+=r.figuras;
  }
  console.log(totais);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
