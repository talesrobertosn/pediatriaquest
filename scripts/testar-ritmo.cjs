// Testa o ritmo nos dois painéis em um perfil descartável. Sem iniciar sessões.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pacote,estado,meia,dia}=require("./testar-virada-dia.cjs");
const url="https://local.test/";
const chave="ped:ritmo:v1";
const usar="#rv-ritmo .cd-botao",desfazer="#rv-ritmo .cd-vinculo",retomar="#rv-ritmo .cd-leve";
const ajustar=".cg-topo__acoes .cg-btn--vidro:last-child";
const salvar=".cg-btn--forte.cg-btn--grande",cancelar=".cg-btn--fantasma";
const clicar=async(p,s)=>{
  await p.evaluate(s=>document.querySelector(s).click(),s);
  await estado(p);
};
async function selecionar(p,n,seletor="#rv-ritmo select"){
  await p.evaluate(({n,seletor})=>{
    const el=document.querySelector(seletor);
    el.value=String(n);
    el.dispatchEvent(new Event("change",{bubbles:true}));
  },{n,seletor});
  await estado(p);
}
async function medir(p){
  await estado(p);
  return p.evaluate(chave=>{
    const el=s=>document.querySelector(s);
    const plano=JSON.parse(localStorage[chave]);
    return {teto:plano.teto,folgas:plano.folgas,limite:plano.limite,retomada:plano.retomadaEm,
      rev:Number(el(".rv-anel").getAttribute("aria-label").match(/\d+/g)[1]),
      cg:Number(el(".cg-questoes h3 small")?.textContent.match(/\d+/g)?.[1]??0),
      simulacao:el("#rv-ritmo .rv-alerta").textContent.match(/\d{2}\/\d{2}/)?.[0],
      escolha:el("#rv-ritmo select").value,
      aviso:!!el("#rv-ritmo [role=alert]"),outro:!!el(".rv-carga [role=alert]")};
  },chave);
}
(async()=>{
  const js=await pacote();
  const b=await chromium.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
  try{
    const contexto=await b.newContext({timezoneId:"America/Sao_Paulo",serviceWorkers:"block"});
    await contexto.route("**/*",r=>r.request().url()===url?r.fulfill({contentType:"text/html",body:'<link rel="icon" href="data:,"><div id="app"></div>'}):r.abort());
    await contexto.clock.install({time:new Date(meia-60000)});
    await contexto.clock.pauseAt(new Date(meia-10000));
    const erros=[];
    const abrir=async p=>{
      await p.goto(url);
      await p.evaluate(({chave,meia,dia})=>{
        localStorage[chave]??=JSON.stringify({teto:30,limite:30,folgas:[],novas:0,minutos:60,dataProva:"2027-03-01"});
        window.agendaSintetica=Object.fromEntries(Array.from({length:80},(_,i)=>["z"+i,{q:meia-3*dia,tentativas:2,proximaRevisao:meia-2*dia}]));
      },{chave,meia,dia});
      await p.evaluate(js);
      await estado(p);
    };
    const pagina=async()=>{
      const p=await contexto.newPage();
      p.on("pageerror",e=>erros.push(e.name));
      await abrir(p);
      return p;
    };
    const p=await pagina(),outra=await pagina();
    // Interage com a Revisão em p e o Cronograma em outra, como nas rotas reais.
    const dadosPlano=()=>outra.evaluate(k=>[localStorage[k],localStorage["ped:cronograma:v2"]],chave);
    const antes=await dadosPlano();
    await clicar(outra,ajustar);
    await selecionar(outra,15,'[aria-labelledby="cg-f2"] select');
    await outra.evaluate(()=>{
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k==="ped:cronograma:v2"){
          Storage.prototype.setItem=set;
          throw new DOMException("X","QuotaExceededError");
        }
        return set.call(this,k,v);
      };
    });
    await clicar(outra,salvar);
    assert.deepEqual(await dadosPlano(),antes);
    assert.equal(await outra.locator(".cg-nota--erro[role=alert]").count(),1);
    assert.equal(await outra.locator('[aria-labelledby="cg-f2"] select').inputValue(),"15");
    await p.evaluate(()=>{
      const k="ped:cronograma:v2",e=JSON.parse(localStorage[k]);
      e.marcas["2027-01-31"].leitura=true;
      e.atualizadoEm++;
      localStorage[k]=JSON.stringify(e);
    });
    await clicar(outra,salvar);
    assert.equal(JSON.parse((await dadosPlano())[1]).marcas["2027-01-31"].leitura,true);
    await abrir(outra);
    assert.equal((await medir(outra)).cg,10);
    await clicar(outra,ajustar);
    await selecionar(outra,60,'[aria-labelledby="cg-f2"] select');
    await clicar(outra,salvar);
    await abrir(p);
    console.log("segunda gravação recusada, nova tentativa e reabertura");
    const conferir=async(n,fim)=>{
      const r=await medir(p),c=await medir(outra);
      assert.equal(r.rev,n,"Revisão");
      assert.equal(c.cg,n,"Cronograma");
      if(fim)assert.equal(r.simulacao,fim);
      assert.deepEqual(erros,[]);
    };
    await conferir(30,"02/02");
    const inicial=await medir(p);
    await clicar(p,retomar);
    assert.equal((await medir(p)).simulacao,"08/02");
    assert.equal((await medir(p)).teto,30);
    await clicar(p,desfazer);
    assert.deepEqual(await medir(p),inicial);
    await clicar(p,retomar);
    await p.evaluate(()=>{
      const gravar=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k==="ped:ritmo:v1"){
          Storage.prototype.setItem=gravar;
          throw new DOMException("Cota","QuotaExceededError");
        }
        gravar.call(this,k,v);
      };
    });
    await clicar(p,usar);
    const erro=await medir(p);
    assert.ok(erro.aviso&&!erro.outro);
    assert.equal(erro.teto,30);
    assert.equal(erro.escolha,"15");
    await clicar(p,usar);
    assert.equal((await medir(p)).aviso,false);
    await conferir(5,"08/02");
    await abrir(p);
    await abrir(outra);
    await conferir(5,"08/02");
    for(const acao of [cancelar,salvar]){
      await clicar(outra,ajustar);
      await clicar(outra,acao);
      assert.equal((await medir(outra)).retomada,"2027-01-31");
      await conferir(5,"08/02");
    }
    console.log("simulação, recusa, nova tentativa e retomada preservada");
    const avancar=async deslocamento=>{
      await contexto.clock.setSystemTime(meia+(deslocamento-1)*dia+3600000);
      for(const aba of [p,outra]) await aba.evaluate(()=>window.dispatchEvent(new Event("focus")));
    };
    for(const [d,n] of [[2,5],[3,10],[6,10],[7,15]]){
      await avancar(d);
      await conferir(n);
      console.log("dia",d+1,"teto",n);
    }
    await selecionar(p,30);
    await clicar(outra,ajustar);
    await selecionar(outra,15,'[aria-labelledby="cg-f2"] select');
    await clicar(outra,salvar);
    const recalculado=await medir(p);
    assert.equal(recalculado.escolha,"30");
    assert.equal(recalculado.limite,10);
    await clicar(p,usar);
    await conferir(10,recalculado.simulacao);
    assert.equal((await medir(p)).retomada,undefined);
    console.log("tempo do Cronograma e prévia recalculada");
    await clicar(outra,ajustar);
    await clicar(p,".rv-folgas button:first-child");
    const folga=await medir(p);
    assert.deepEqual(folga.folgas,[]);
    await clicar(p,usar);
    assert.equal((await medir(p)).rev,0);
    assert.ok(await outra.locator(salvar).isDisabled());
    await clicar(outra,cancelar);
    await conferir(0,folga.simulacao);
    await abrir(outra);
    await abrir(p);
    await conferir(0,folga.simulacao);
    assert.deepEqual((await medir(p)).folgas,[0]);
    console.log("folga, conflito no formulário e reabertura");
    const diaLivre=i=>".rv-folgas button:nth-child("+(i+1)+")";
    await clicar(p,diaLivre(1));
    await clicar(outra,diaLivre(3));
    await clicar(outra,usar);
    await clicar(p,usar);
    assert.deepEqual((await medir(p)).folgas,[0,1,3]);
    await abrir(outra);
    await clicar(p,diaLivre(2));
    await clicar(outra,diaLivre(4));
    await clicar(outra,diaLivre(5));
    await clicar(outra,diaLivre(6));
    await clicar(outra,usar);
    assert.equal(await p.locator(".rv-folgas button[aria-pressed=true]").count(),7);
    assert.ok(await p.locator(usar).isDisabled());
    assert.equal(await p.locator("#rv-ritmo [role=alert]").count(),1);
    await clicar(p,diaLivre(6));
    await clicar(p,usar);
    await abrir(outra);
    assert.deepEqual((await medir(outra)).folgas,[0,1,2,3,4,5]);
    console.log("folgas independentes e limite de seis dias");
    await clicar(outra,ajustar);
    await p.evaluate(()=>{
      const k="ped:cronograma:v2",e=JSON.parse(localStorage[k]);
      e.opcoes.diasLeves=[6];
      e.atualizadoEm++;
      localStorage[k]=JSON.stringify(e);
    });
    await clicar(outra,salvar);
    assert.ok(await outra.locator(salvar).isDisabled());
    await clicar(outra,".cg-nota--erro button");
    await clicar(outra,ajustar);
    await clicar(outra,salvar);
    assert.deepEqual(JSON.parse((await dadosPlano())[1]).opcoes.diasLeves,[6]);
    console.log("conflito de opções e recarga explícita");
    await clicar(p,retomar);
    await avancar(20);
    const simulado=await medir(p);
    await clicar(p,usar);
    const aplicado=await medir(p);
    assert.equal(aplicado.retomada,"2027-02-20");
    assert.equal(aplicado.rev,5);
    assert.equal(aplicado.simulacao,simulado.simulacao);
    await selecionar(p,30);
    await clicar(outra,ajustar);
    await selecionar(outra,60,'[aria-labelledby="cg-f2"] select');
    await clicar(outra,salvar);
    await clicar(p,desfazer);
    const revertido=await medir(p);
    await abrir(p);
    assert.deepEqual(await medir(p),revertido);
    console.log("retomada após suspensão e desfazer com ajuste externo");
    assert.deepEqual(erros,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
