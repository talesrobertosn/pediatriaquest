import {afterEach,beforeEach,expect,test,vi} from "vitest";
import {aplicarEdicao,aplicarNoComentario} from "./edicoes";
import type {Questao} from "./tipos";

const host="https://abcdefghijklmnopqrst.supabase.co";
const figura={arquivo:"figuras/etica/a.jpeg",legenda:"Fonte: livro, p. 1."};
const q={id:"tep-2021:1",numero:1,enunciado:"Antigo",alternativas:["a","b","c","d"],gabarito:"B",imagem:"figuras/x.png",tamanhoImagem:[1,1],
  area:"Pediatria",tema:"T",subtema:"S",prova:{id:"tep-2021",tipo:"objetiva"}} as unknown as Questao;

test("A edição muda só os campos que traz e não altera a questão do arquivo",()=>{
  const copia=structuredClone(q);
  const nova=aplicarEdicao(q,{enunciado:"Novo",gabarito:"C",figuras:[figura]});
  expect(nova).toMatchObject({enunciado:"Novo",gabarito:"C",tema:"T",imagem:"figuras/x.png",figuras:[figura]});
  expect(q).toEqual(copia);
  expect(aplicarEdicao(q,undefined)).toBe(q);
});
test("Dá para tirar o gabarito e a figura que veio com a prova",()=>{
  const nova=aplicarEdicao(q,{gabarito:null,imagem:null});
  expect(nova.gabarito).toBeNull();
  expect(nova).not.toHaveProperty("imagem");
  expect(nova).not.toHaveProperty("tamanhoImagem");
});
test("Campo fora do formato é ignorado, sem derrubar a questão",()=>{
  const ruim={enunciado:3,alternativas:["só uma"],gabarito:"E",tema:"  ",figuras:[{arquivo:"https://outro.example/a.webp",legenda:"Fonte: x"},null]} as never;
  expect(aplicarEdicao(q,ruim)).toEqual({...q,figuras:[]});
  expect(aplicarEdicao(q,"texto" as never)).toBe(q);
});
test("O comentário junta arquivo e edição, e a edição pode criar um inteiro",()=>{
  const c={conceito:"Aula",correta:"Porque sim",alerta:"Mudou",conferido:true};
  expect(aplicarNoComentario(c,{alerta:"",conferido:false})).toEqual({...c,alerta:"",conferido:false});
  expect(aplicarNoComentario(null,{conceito:"Nova",correta:"Sim"})).toEqual({conceito:"Nova",correta:"Sim"});
  expect(aplicarNoComentario(null,{alerta:"solto"})).toBeNull();
  expect(aplicarNoComentario(c,null)).toBe(c);
});

const banco={provas:[{id:"tep-2021"}],itens:[[{numero:1,alternativas:["a","b"],gabarito:"A"}]],temas:{}};
const rede=vi.fn<(url:string|URL|Request,opcoes?:RequestInit)=>Promise<Response>>();
beforeEach(()=>{
  vi.resetModules();
  vi.stubGlobal("window",Object.assign(new EventTarget(),{setTimeout,clearTimeout}));
  vi.stubGlobal("navigator",{onLine:true});
  vi.stubGlobal("fetch",rede.mockReset());
});
afterEach(()=>vi.unstubAllGlobals());
const servir=(edicoes:()=>Response)=>rede.mockImplementation(async url=>String(url).includes("/rpc/")?edicoes():Response.json(banco));

test("Sem Supabase, o acervo vem só dos arquivos e nada é pedido ao servidor",async()=>{
  servir(()=>Response.json({}));
  const {acervo}=await import("./acervo");
  expect((await acervo())[0].gabarito).toBe("A");
  expect(rede.mock.calls.map(c=>String(c[0])).filter(u=>u.includes("rpc"))).toEqual([]);
});
test("Com Supabase, a edição entra por cima e a mudança refaz o acervo sem baixar o arquivo de novo",async()=>{
  vi.stubGlobal("__CONTA_PED__",{url:host,chave:"publica"});
  let gabarito="B";
  servir(()=>Response.json({"tep-2021:1":{gabarito}}));
  const {acervo,acervoOriginal}=await import("./acervo");
  const {avisarEdicoes}=await import("./edicoes");
  expect((await acervo())[0].gabarito).toBe("B");
  expect(acervo()).toBe(acervo());
  gabarito="A";avisarEdicoes();
  expect((await acervo())[0].gabarito).toBe("A");
  expect((await acervoOriginal())[0].gabarito).toBe("A");
  expect(rede.mock.calls.filter(c=>String(c[0]).includes("treino.json"))).toHaveLength(1);
});
test("Servidor sem a tabela ou fora do ar não atrapalha o estudo nem é chamado a cada questão",async()=>{
  vi.stubGlobal("__CONTA_PED__",{url:host,chave:"publica"});
  servir(()=>new Response(null,{status:404}));
  const {acervo}=await import("./acervo");
  const {edicaoDoComentario}=await import("./edicoes");
  expect((await acervo())[0].gabarito).toBe("A");
  expect(await edicaoDoComentario("tep-2021:1")).toBeNull();
  expect(rede.mock.calls.filter(c=>String(c[0]).includes("/rpc/"))).toHaveLength(1);
});
test("O comentário editado só é pedido para a questão que tem um",async()=>{
  vi.stubGlobal("__CONTA_PED__",{url:host,chave:"publica"});
  servir(()=>Response.json({"tep-2021:1":{comentado:true}}));
  const {edicaoDoComentario,carregarEdicoes}=await import("./edicoes");
  await carregarEdicoes();
  servir(()=>Response.json({conceito:"Editado"}));
  expect(await edicaoDoComentario("tep-2021:2")).toBeNull();
  expect(await edicaoDoComentario("tep-2021:1")).toEqual({conceito:"Editado"});
  expect(String(rede.mock.calls.at(-1)![0])).toBe(host+"/rest/v1/rpc/ped_edicao_comentario?item=tep-2021%3A1");
});

test("comentário escrito no editor conta no filtro de comentadas",()=>{
  expect(aplicarEdicao({enunciado:"x"} as {enunciado:string;comentada?:boolean},{comentado:true}).comentada).toBe(true);
  expect(aplicarEdicao({enunciado:"x"} as {enunciado:string;comentada?:boolean},{comentado:false}).comentada).toBeUndefined();
});
