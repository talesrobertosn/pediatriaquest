import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";

const base="https://pedquestoes.com.br/ped/";
const codigo=readFileSync("public/ped-offline.js","utf8");

test("o aplicativo abre na própria pasta e oferece as três rotas do Ped",()=>{
  const manifesto=JSON.parse(readFileSync("public/manifest.webmanifest","utf8"));
  expect(manifesto).toMatchObject({name:"Ped Questões",short_name:"Ped Questões",lang:"pt-BR",
    start_url:"./",scope:"./",display:"standalone",theme_color:"#2BB3A3",background_color:"#FFFFFF",
    shortcuts:[{name:"Treinar",url:"./#/treinar"},{name:"Revisão",url:"./#/revisao"},{name:"Flashcards",url:"./#/flashcards"}]});
  for(const tamanho of [192,512])expect(manifesto.icons).toContainEqual({
    src:"gigi-q-"+tamanho+".png",sizes:tamanho+"x"+tamanho,type:"image/png"
  });
});

function servico(){
  const self={inicialPed:{versao:"teste"},registration:{scope:base},addEventListener:vi.fn()};
  const fetch=vi.fn();
  const put=vi.fn();
  const caches={match:vi.fn(),open:async()=>({put})};
  const api=runInNewContext(codigo+"\n;({estrategia,buscar,publica})",{self,URL,fetch,caches});
  return {...api,fetch,put,caches};
}
const pedido=(nome:string,opcoes={})=>({url:new URL(nome,base).href,method:"GET",headers:new Headers(),...opcoes});

test("só a casca, artes e leituras públicas passam pelo serviço",()=>{
  const {estrategia}=servico();
  for(const nome of ["assets/index-ab.js","assets/Inicio.css","assets/gigi.webp","assets/inter.woff2"])
    expect(estrategia(pedido(nome))).toBe("arte");
  for(const nome of ["leituras/indice-12345678901234567890.json","leituras/resumo-12345678901234567890.json","leituras/comentarios-12345678901234567890.json","biblioteca-tep.json","treino.json?v=12345678901234567890","provas/textos/tep-2023.json?v=12345678901234567890","provas/tep-2023.json",
    "provas/comentarios/tep-2023.json","provas/figuras/tep-2023-1.png","provas/figuras/tep-2023-1.webp","flashcards/indice.json",
    "flashcards/neonatologia/ictericia.json","figuras/area/figura.jpeg"])
    expect(estrategia(pedido(nome))).toBe("leitura");
  expect(estrategia(pedido("",{mode:"navigate"}))).toBe("pagina");
  for(const nome of ["https://exemplo.supabase.co/rest/v1/respostas","https://exemplo.supabase.co/ped/assets/x.js",
    "/assets/fora.js","auth/v1/user","rest/v1/perfil","conta/","admin/","?code=privado","index.html?token=x",
    "provas/indicadores.json?v=abc","provas/indicadores.json?v=12345678901234567890&token=x","provas/tep.json?token=x","flashcards/perfil/privado/a.json","assets/dados.json","provas/../conta","pacote.json"]){
    expect(estrategia(pedido(nome))).toBeUndefined();
    expect(estrategia(pedido(nome,{mode:"navigate"}))).toBeUndefined();
  }
  for(const opcoes of [{method:"POST"},{integrity:"sha256-teste"},...["Authorization","apikey","range"].map(h=>({headers:new Headers({[h]:"teste"})}))])
    expect(estrategia(pedido("provas/temas.json",opcoes))).toBeUndefined();
});

test("a rede renova a leitura e a cópia só entra na queda ou erro do servidor",async()=>{
  const {buscar,fetch,put,caches}=servico();
  const r=pedido("flashcards/indice.json");
  const nova={status:200,type:"basic",headers:new Headers(),clone:()=>new Response("nova")};
  fetch.mockResolvedValueOnce(nova).mockRejectedValueOnce(Error()).mockResolvedValueOnce(new Response("",{status:502}));
  expect(await buscar(r,"leitura")).toBe(nova);
  expect(caches.match).not.toHaveBeenCalled();
  expect(put).toHaveBeenCalledWith(r.url,expect.any(Response));
  caches.match.mockImplementation(async(url:string)=>url===r.url?put.mock.calls[0][1]:undefined);
  for(let i=0;i<2;i++)expect(await buscar(r,"leitura")).toBe(put.mock.calls[0][1]);
  expect(fetch).toHaveBeenCalledTimes(3);
});

test("não grava navegações, redirecionamentos, erros nem respostas privadas",async()=>{
  const {buscar,fetch,put,publica}=servico();
  const ok={status:200,type:"basic",headers:new Headers()};
  for(const alteracao of [{redirected:true},{status:403},{type:"opaque"},
    {headers:new Headers({"Cache-Control":"private"})},{headers:new Headers({"Cache-Control":"no-store"})},
    {headers:new Headers({Vary:"Cookie"})},{headers:new Headers({"Content-Type":"text/html"})}])
    expect(publica({...ok,...alteracao})).toBe(false);
  fetch.mockResolvedValue(ok);
  await buscar(pedido(""),"pagina");
  expect(put).not.toHaveBeenCalled();
});

test("o índice versionado respeita o cache HTTP e a nova tentativa, mantendo a reserva offline",async()=>{
  const {buscar,estrategia,fetch,caches}=servico();
  const nome="provas/indicadores.json";
  for(const cache of ["force-cache","reload"]){
    const r=pedido(nome+"?v=12345678901234567890",{cache});
    expect(estrategia(r)).toBe("leitura");
    fetch.mockResolvedValueOnce(new Response("ok"));
    await buscar(r,"leitura");
    expect(fetch).toHaveBeenLastCalledWith(r,{credentials:"omit",cache});
  }
  fetch.mockRejectedValueOnce(Error());
  caches.match.mockResolvedValueOnce(undefined).mockResolvedValueOnce(new Response("reserva"));
  expect(await (await buscar(pedido(nome+"?v=12345678901234567890"),"leitura")).text()).toBe("reserva");
  expect(caches.match).toHaveBeenCalledWith(base+nome,expect.anything());
});

test("Manual e Investiga recuperam os seis arquivos públicos da instalação sem rede",async()=>{
  const {estrategia,buscar,caches,fetch}=servico();
  const prefixo="ped-estudo-v1:"+base;
  const cache=prefixo+":teste";
  fetch.mockRejectedValue(Error());
  for(const pasta of ["exantemas","investiga"]){
    for(const arquivo of ["achados","doencas","casos"]){
      const r=pedido(pasta+"/"+arquivo+".json");
      expect(estrategia(r)).toBe("pacote");
      caches.match.mockResolvedValueOnce(undefined).mockResolvedValueOnce(Response.json({cache}))
        .mockResolvedValueOnce(new Response("instalado"));
      expect(await (await buscar(r,"pacote")).text()).toBe("instalado");
      expect(caches.match).toHaveBeenLastCalledWith(r.url,{cacheName:cache});
    }
    for(const outro of ["perfil.json","casos.json?token=x","casos/privado.json"])
      expect(estrategia(pedido(pasta+"/"+outro))).toBeUndefined();
  }
});

test.each(["treino.json?v=12345678901234567890","provas/indicadores.json?v=12345678901234567890","flashcards/indice.json"])(
  "uma leitura antiga não esconde a edição instalada de %s",async nome=>{
    const {buscar,caches,fetch,put}=servico();
    const prefixo="ped-estudo-v1:"+base,cache=prefixo+":atual";
    const r=pedido(nome),chave=r.url.split("?")[0];
    let instalado=true;
    caches.match.mockImplementation(async(url:string,op:{cacheName:string})=>{
      if(url===base+"pacote.json"&&op.cacheName===prefixo)return Response.json({cache});
      if(url===chave&&op.cacheName===cache&&instalado)return new Response("instalado");
      if(url===chave&&op.cacheName==="ped-leituras:"+base)return new Response("leitura");
    });
    fetch.mockRejectedValueOnce(Error()).mockResolvedValueOnce(new Response("",{status:503})).mockRejectedValueOnce(Error());
    for(let i=0;i<2;i++)expect(await (await buscar(r,"leitura")).text()).toBe("instalado");
    instalado=false;
    expect(await (await buscar(r,"leitura")).text()).toBe("leitura");
    expect(put).not.toHaveBeenCalled();
  }
);

test("sem rede, a entrada acompanha o pacote completo mesmo quando a casca mudou",async()=>{
  const {estrategia,buscar,caches,fetch,put}=servico();
  const prefixo="ped-estudo-v1:"+base,cache=prefixo+":a";
  let disponivel=true;
  caches.match.mockImplementation(async(url:string,op:{cacheName:string})=>{
    if(url===base+"pacote.json"&&op.cacheName===prefixo)return Response.json({cache});
    if(url!==base+"index.html")return;
    if(op.cacheName===cache&&disponivel)return new Response("a");
    if(op.cacheName==="ped-aplicativo:"+base+":teste")return new Response("b");
  });
  for(const rota of ["","resumos/","resumos/z/"]){
    const r=pedido(rota,{mode:"navigate"});
    expect(estrategia(r)).toBe("pagina");
    const abrir=async()=>await (await buscar(r,"pagina")).text();
    disponivel=true;
    fetch.mockResolvedValueOnce(new Response("c")).mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(new Response("",{status:503})).mockRejectedValueOnce(Error());
    expect(await abrir()).toBe("c");
    expect(await abrir()).toBe("a");
    expect(await abrir()).toBe("a");
    disponivel=false;
    expect(await abrir()).toBe("b");
  }
  expect(put).not.toHaveBeenCalled();
});
