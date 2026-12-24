import {afterEach,beforeEach,expect,test,vi} from "vitest";

const banco={provas:[{id:"tep-2019"}],itens:[[{numero:1}]],temas:{}};
const rede=vi.fn<typeof fetch>();
beforeEach(()=>{
  vi.resetModules();
  vi.useFakeTimers();
  const janela=Object.assign(new EventTarget(),{setTimeout,clearTimeout});
  vi.stubGlobal("window",janela);
  vi.stubGlobal("navigator",{onLine:true});
  vi.stubGlobal("fetch",rede.mockReset());
  vi.stubGlobal("__VERSAO_ACERVO__","abc123");
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()});

test("a reconexão libera a mesma solicitação de duas telas e limpa a espera",async()=>{
  vi.stubGlobal("navigator",{onLine:false});
  rede.mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(Response.json(banco));
  const {acervo}=await import("./acervo");
  const a=acervo();
  expect(acervo()).toBe(a);
  await vi.advanceTimersByTimeAsync(800);
  expect(rede).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event("online"));
  expect((await a)[0].id).toBe("tep-2019:1");
  expect(vi.getTimerCount()).toBe(0);
  expect(rede.mock.calls[0][0]).toContain("treino.json?v=abc123");
  expect(rede.mock.calls[0][1]?.cache).toBe("force-cache");
  expect(rede.mock.calls[1][1]?.cache).toBe("reload");
  expect(acervo()).toBe(a);
});

test("queda longa termina sem repetição infinita e permite nova abertura",async()=>{
  vi.stubGlobal("navigator",{onLine:false});
  rede.mockRejectedValueOnce(new TypeError()).mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(Response.json(banco));
  const {acervo}=await import("./acervo");
  const erro=expect(acervo()).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(12000);
  await erro;
  expect(rede).toHaveBeenCalledTimes(2);
  expect(await acervo()).toHaveLength(1);
});

test.each([404,403,429])("não repete HTTP %i",async status=>{
  rede.mockResolvedValueOnce(new Response(null,{status}));
  const {acervo}=await import("./acervo");
  await expect(acervo()).rejects.toThrow();
  expect(rede).toHaveBeenCalledTimes(1);
});
test.each([new Response(null,{status:503}),new Response("{"),Response.json({})])("recarrega uma única vez após falha transitória ou JSON incompleto",async resposta=>{
  rede.mockResolvedValueOnce(resposta).mockResolvedValueOnce(Response.json(banco));
  const {acervo}=await import("./acervo");
  const pedido=acervo();
  await vi.advanceTimersByTimeAsync(750);
  expect(await pedido).toHaveLength(1);
  expect(rede).toHaveBeenCalledTimes(2);
});

test("painéis compartilham o índice sem carregar enunciados nem substituir o treino",async()=>{
  rede.mockResolvedValueOnce(Response.json(banco)).mockResolvedValueOnce(Response.json({...banco,itens:[[{numero:1,enunciado:"Teste"}]]}));
  const {indicadores,acervo}=await import("./acervo");
  const a=indicadores();
  expect(indicadores()).toBe(a);
  expect((await a)[0].enunciado).toBeUndefined();
  expect(rede.mock.calls.map(c=>c[0])).toEqual(["/provas/indicadores.json"]);
  expect((await acervo())[0].enunciado).toBe("Teste");
});

test("o índice mantém o limite da questão do dia mesmo após uma edição",async()=>{
  const {escolherQuestaoDoDia}=await import("../estado/questaoDoDia");
  const {aplicarEdicao}=await import("./edicoes");
  const {indicadores}=await import("./acervo");
  rede.mockResolvedValueOnce(Response.json({...banco,provas:[{id:"tep-2019",tipo:"objetiva",ano:2019}],
    itens:[[{numero:1,gabarito:"A",letras:"AB",caracteres:[600,20]}]]}));
  const lista=await indicadores();
  expect(escolherQuestaoDoDia(lista)?.id).toBe("tep-2019:1");
  expect(escolherQuestaoDoDia([aplicarEdicao(lista[0],{alternativas:["a".repeat(20),"b"]})])).toBeUndefined();
});

test("o índice de temas tem versão própria e só força nova leitura em caso de falha",async()=>{
  vi.stubGlobal("__VERSAO_INDICADORES__","12345678901234567890");
  rede.mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json(banco));
  const {indicadores}=await import("./acervo");
  const resultado=indicadores();
  await vi.advanceTimersByTimeAsync(800);
  expect(await resultado).toHaveLength(1);
  expect(rede.mock.calls.map(([url,op])=>[url,op?.cache])).toEqual(
    ["force-cache","reload"].map(cache=>["/provas/indicadores.json?v=12345678901234567890",cache]));
});

const indiceDe=(...ids:string[])=>({provas:ids.map(id=>({id,texto:"v-"+id})),temas:{},
  classes:[["Pneumologia","Asma","Crise"]],itens:ids.map(()=>[{numero:1,classe:0,temEnunciado:true},{numero:2}])});
const caderno=[{numero:1,enunciado:"Texto",alternativas:["a","b"]},{numero:2}];

test("a classificação repetida vai uma vez no índice e volta igual em cada questão",async()=>{
  rede.mockResolvedValueOnce(Response.json(indiceDe("tep-2019")));
  const {indicadores}=await import("./acervo");
  const [a,b]=await indicadores();
  expect(a).toMatchObject({id:"tep-2019:1",area:"Pneumologia",tema:"Asma",subtema:"Crise",temEnunciado:true});
  expect(a).not.toHaveProperty("classe");
  expect(b).toMatchObject({area:"Pediatria",tema:"Sem classificação"});
});

test("a sessão baixa só os cadernos das próprias questões, uma vez, e conserva a ordem do acervo",async()=>{
  rede.mockResolvedValueOnce(Response.json(indiceDe("tep-2018","tep-2019"))).mockResolvedValueOnce(Response.json(caderno));
  const {comTexto}=await import("./acervo");
  const lista=await comTexto(["tep-2019:2","tep-2019:1"]);
  await comTexto(["tep-2019:1"]);
  expect(lista.map(q=>q.id)).toEqual(["tep-2018:1","tep-2018:2","tep-2019:1","tep-2019:2"]);
  expect(lista[2]).toMatchObject({enunciado:"Texto",alternativas:["a","b"],tema:"Asma"});
  expect(lista[0].enunciado).toBeUndefined();
  expect(rede.mock.calls.map(c=>c[0])).toEqual(["/provas/indicadores.json","/provas/textos/tep-2019.json?v=v-tep-2019"]);
});

test("com o acervo completo já aberto, nenhum caderno é pedido",async()=>{
  rede.mockResolvedValueOnce(Response.json(banco));
  const {comTexto,acervo}=await import("./acervo");
  await acervo();
  expect((await comTexto(["tep-2019:1"]))[0].id).toBe("tep-2019:1");
  expect(rede).toHaveBeenCalledTimes(1);
});

test("sem o caderno, ou com um caderno de outra versão, vale o acervo completo",async()=>{
  for(const falha of [()=>new Response(null,{status:404}),()=>Response.json([{numero:1}])]){
    vi.resetModules();
    rede.mockReset().mockImplementation(async url=>String(url).includes("indicadores")?Response.json(indiceDe("tep-2019")):
      String(url).includes("textos")?falha():Response.json({...banco,itens:[[{numero:1,enunciado:"Completo"}]]}));
    const {comTexto}=await import("./acervo");
    expect((await comTexto(["tep-2019:1"]))[0].enunciado).toBe("Completo");
  }
});
