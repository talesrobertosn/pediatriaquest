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
