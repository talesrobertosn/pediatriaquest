import {afterEach,expect,it,vi} from "vitest";
import {consultarGoogle} from "./opcaoGoogle";

const config={url:"https://exemplo.invalid",chave:"teste"};
afterEach(()=>vi.unstubAllGlobals());

it.each([[true,"ativo"],[false,"desativado"],[null,"falha"],["true","falha"]] as const)(
  "interpreta disponibilidade %s sem iniciar login",async(google,esperado)=>{
    const fetch=vi.fn().mockResolvedValue(Response.json({external:{google}}));
    vi.stubGlobal("fetch",fetch);
    const sinal=new AbortController().signal;
    expect(await consultarGoogle(config,sinal)).toBe(esperado);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(config.url+"/auth/v1/settings",{headers:{apikey:"teste"},signal:sinal});
  });

it("permite recuperar a consulta após erro de rede, HTTP ou resposta incompleta",async()=>{
  const fetch=vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(Response.json({external:{google:true}},{status:503}))
    .mockResolvedValueOnce(new Response("{")).mockResolvedValueOnce(Response.json({external:{google:true}}));
  vi.stubGlobal("fetch",fetch);
  for(const estado of ["falha","falha","falha","ativo"])
    expect(await consultarGoogle(config,new AbortController().signal)).toBe(estado);
});
