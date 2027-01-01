import {readFileSync} from "node:fs";
import {afterEach,expect,test,vi} from "vitest";
import {gerarLeituras,medirFiguras} from "../../scripts/leituras";
import {montar,type Indice,type Resumo} from "./modelo";
import {cortarLivro,previaDe} from "./porta";
import {validarPacote} from "../treino/pacote";
import type {Prova} from "../treino/tipos";

const ler=(nome:string)=>JSON.parse(readFileSync("public/"+nome+".json","utf8"));
const fonte:Resumo[]=ler("biblioteca-tep");
const prova=ler("provas/comentarios/tep-1998");
const arquivos=gerarLeituras(fonte,{"tep-1998":prova});
const indice:Indice=JSON.parse(arquivos.get("indice.json")!);
function rede(){
  const buscar=vi.fn(async(url:string)=>{
    const json=arquivos.get(url.split("/").pop()!);
    return new Response(json,{status:json?200:404});
  });
  vi.stubGlobal("fetch",buscar);
  return buscar;
}
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules()});

test("o índice não carrega textos, preserva as seções e separa as duas versões",async()=>{
  const buscar=rede();
  const {carregarLivros,carregarLivro,fichaAberta}=await import("./arquivos");
  const fichas=await carregarLivros();
  expect(buscar).toHaveBeenCalledTimes(1);
  expect(arquivos.get("indice.json")).not.toContain('"texto":');
  expect(fichas.every(f=>!("blocos" in f))).toBe(true);
  for(const [i,l] of montar(fonte).entries()){
    const f=fichas[i];
    expect(f).toMatchObject({id:l.id,secoes:l.secoes,volume:l.volume,palavras:l.palavras,antigo:l.antigo});
    expect(f.partesPortal??f.secoes.map(s=>s.titulo)).toEqual([...l.texto.matchAll(/^##+\s+(.+)$/gm)].map(m=>m[1].trim()));
    const corte=cortarLivro(l);
    expect(fichaAberta(f).secoes).toEqual(corte.secoes);
    expect(previaDe(fichaAberta(f))).toEqual(corte.previa);
    if(l.aprofundamento){
      expect(f.aprofundamento!.arquivo).not.toBe(f.arquivo);
      expect((await carregarLivro(f.aprofundamento!)).texto).toBe(l.aprofundamento.texto);
    }
  }
  const [l]=montar(fonte);
  const [livro,previa]=await Promise.all([carregarLivro(fichas[0]),carregarLivro(fichas[0],true)]);
  expect(livro.blocos).toEqual(l.blocos);
  expect(livro.referencias).toEqual(l.referencias);
  expect(previa.texto).toEqual(cortarLivro(l).texto);
  expect(buscar).toHaveBeenCalledTimes(2+fonte.filter(l=>l.aprofundamento).length);
});

test("a busca do visitante usa só prévias e a completa mantém a entrada original",async()=>{
  const buscar=rede();
  const {textosDaBusca}=await import("./arquivos");
  const abertas=await textosDaBusca(true);
  expect(buscar.mock.calls.map(([url])=>url.split("/").pop())).toEqual(["indice.json",indice.previas]);
  const todas=await textosDaBusca(false);
  for(const l of montar(fonte)){
    expect(abertas.get(l.id)?.texto).toBe(cortarLivro(l).texto);
    expect(todas.get(l.id)?.texto).toBe(l.texto);
  }
});

test("a mudança de conteúdo troca o endereço e a falha permite nova tentativa",async()=>{
  const nova=gerarLeituras([{...fonte[0],texto:fonte[0].texto+"\n"}],{});
  const atual:Indice=JSON.parse(nova.get("indice.json")!);
  expect(atual.livros[0].arquivo).not.toBe(indice.livros[0].arquivo);
  const buscar=rede();
  const {carregarLivro}=await import("./arquivos");
  buscar.mockResolvedValueOnce(new Response(null,{status:503}));
  await expect(carregarLivro(indice.livros[0])).rejects.toThrow();
  expect((await carregarLivro(indice.livros[0])).texto).toBe(fonte[0].texto);
  expect(buscar).toHaveBeenCalledTimes(2);
});

test("a correção compartilha o bloco e não baixa a prova inteira",async()=>{
  const buscar=rede();
  const {carregarComentario}=await import("../treino/comentarios");
  const consultar=(numero:number)=>carregarComentario({numero,prova:{id:"tep-1998"} as Prova});
  for(const numero of [1,2,5,6])expect(await consultar(numero)).toEqual(prova[numero]??null);
  expect(await consultar(9999)).toBeNull();
  expect(buscar).toHaveBeenCalledTimes(3);
  expect(buscar.mock.calls.every(([url])=>url.includes("leituras/comentarios"))).toBe(true);
});

test("o pacote aceita as leituras e recusa caminhos inesperados",()=>{
  const pacote=(extra:string)=>({versao:"a".repeat(12),arquivos:["index.html","treino.json",...Array.from(arquivos.keys(),n=>"leituras/"+n),extra]
    .map(nome=>({nome,bytes:1,integridade:"sha256-"+"A".repeat(43)+"="}))});
  expect(()=>validarPacote(pacote("leituras/indice-12345678901234567890.json"))).not.toThrow();
  expect(()=>validarPacote(pacote("leituras/../indice.json"))).toThrow();
});

test("as medidas viajam só com o arquivo correspondente, sem estimar as ausentes",async()=>{
  const texto="!figura 1 imagem=z/a.jpeg\nX\n!fim\n\n!figura 2 imagem=z/b.jpeg\nY\n!fim";
  const pacote=gerarLeituras([{id:"z",area:"Z",titulo:"Z",texto}],{},new Map([
    ["z/a.jpeg",[400,300]],["z/c.jpeg",[123,456]],
  ]));
  const json=pacote.get("indice.json")!;
  expect(json).not.toContain("dimensoes");
  const ficha=JSON.parse(json).livros[0];
  const arquivo=pacote.get(ficha.arquivo)!;
  expect(JSON.parse(arquivo).dimensoes).toEqual({"z/a.jpeg":[400,300]});
  vi.stubGlobal("fetch",async()=>new Response(arquivo));
  const {carregarLivro}=await import("./arquivos");
  const livro=await carregarLivro(ficha);
  expect(livro.blocos[0].extra).toMatchObject({largura:400,altura:300});
  expect(livro.blocos[1].extra).not.toHaveProperty("largura");
});

test("cada figura de cada versão nova chega ao leitor com as medidas do arquivo",async()=>{
  const medidas=await medirFiguras();
  const pacote=gerarLeituras(fonte,{},medidas);
  const {livros}:Indice=JSON.parse(pacote.get("indice.json")!);
  vi.stubGlobal("fetch",async(url:string)=>new Response(pacote.get(url.split("/").pop()!)));
  const {carregarLivro}=await import("./arquivos");
  const falhas:string[]=[];
  for(const [i,ficha] of livros.flatMap(f=>f.aprofundamento?[f,f.aprofundamento]:[f]).entries()){
    const livro=await carregarLivro(ficha);
    for(const {id,extra} of livro.blocos){
      if(extra?.tipo!=="figura")continue;
      const tamanho=medidas.get(extra.arquivo);
      if(!tamanho||extra.largura!==tamanho[0]||extra.altura!==tamanho[1])falhas.push("z"+i+"/"+id);
    }
  }
  expect(falhas).toEqual([]);
});
