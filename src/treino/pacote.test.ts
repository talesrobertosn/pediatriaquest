import {expect,test} from "vitest";
import {auditarArquivos,confereArquivo,tamanho,validarPacote} from "./pacote";
const arquivo=(nome:string)=>({nome,integridade:"sha256-"+"A".repeat(43)+"=",bytes:10});
const p={versao:"a1b2c3d4e5f6",arquivos:["index.html","treino.json","assets/arte.webp","provas/figuras/2019-1.webp"].map(arquivo)};
test("soma somente os arquivos públicos de estudo",()=>{
  expect(tamanho(validarPacote(p))).toBe(40);
});
test("aceita o índice público e os baralhos por área",()=>{
  const arquivos=[...p.arquivos,arquivo("flashcards/indice.json"),arquivo("flashcards/neo/primeiros-dias.json")];
  expect(validarPacote({...p,arquivos}).arquivos).toEqual(arquivos);
});
test("recusa repetição, acesso privado, travessia, origem externa e arquivo sem conferência",()=>{
  for(const nome of ["treino.json","../login","https://example.invalid/x","admin","assets/../abc.js","livro.pdf","index.html?code=exemplo","flashcards/pessoais.json","flashcards/../perfil.json","flashcards/a/b/c.json","investiga/perfil.json"]){
    expect(()=>validarPacote({...p,arquivos:[...p.arquivos,arquivo(nome)]})).toThrow();
  }
  expect(()=>validarPacote({...p,arquivos:p.arquivos.slice(1)})).toThrow();
  expect(()=>validarPacote({...p,arquivos:p.arquivos.map(a=>({...a,integridade:""}))})).toThrow();
});

test("só reutiliza o conteúdo exato da nova edição, mesmo com nome e tamanho iguais",async()=>{
  const a={nome:"treino.json",bytes:3,integridade:"sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0="};
  expect(await confereArquivo(new Response("abc"),a)).toBe(true);
  expect(await confereArquivo(new Response("abd"),a)).toBe(false);
  expect(await confereArquivo(new Response("ab"),a)).toBe(false);
  expect(await confereArquivo(new Response("abc",{status:404}),a)).toBe(false);
});

test("confere a mesma versão e soma apenas o que falta ou mudou",async()=>{
  const pacote={...p,arquivos:p.arquivos.map(a=>({...a,bytes:3,integridade:"sha256-ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0="}))};
  const ler=async(nome:string)=>nome==="treino.json"?undefined:new Response(nome==="index.html"?"abd":"abc");
  expect(await auditarArquivos(pacote,ler)).toEqual({falhas:2,bytes:6});
  expect(await auditarArquivos(pacote,async()=>new Response("abc"))).toEqual({falhas:0,bytes:0});
});

test("as figuras editoriais do pacote ficam na pasta de uma área",()=>{
  const com=(nome:string)=>validarPacote({...p,arquivos:[...p.arquivos,arquivo(nome)]});
  expect(tamanho(com("vacinas/calendario.json"))).toBe(50);
  expect(tamanho(com("figuras/teste/cores-1.2.jpeg"))).toBe(50);
  for(const nome of ["figuras/../cores.jpeg","figuras/cores.jpeg","figuras/teste/livro.pdf"])
    expect(()=>com(nome)).toThrow();
});
