import {expect,test} from "vitest";
import {tamanho,validarPacote} from "./pacote";
const arquivo=(nome:string)=>({nome,integridade:"sha256-"+"A".repeat(43)+"=",bytes:10});
const p={versao:"a1b2c3d4e5f6",arquivos:["index.html","treino.json","assets/arte.webp","provas/figuras/2019-1.png"].map(arquivo)};
test("soma somente os arquivos públicos de estudo",()=>{
  expect(tamanho(validarPacote(p))).toBe(40);
});
test("recusa repetição, acesso privado, travessia, origem externa e arquivo sem conferência",()=>{
  for(const nome of ["treino.json","../login","https://example.invalid/x","admin","assets/../abc.js","livro.pdf","index.html?code=exemplo"]){
    expect(()=>validarPacote({...p,arquivos:[...p.arquivos,arquivo(nome)]})).toThrow();
  }
  expect(()=>validarPacote({...p,arquivos:p.arquivos.slice(1)})).toThrow();
  expect(()=>validarPacote({...p,arquivos:p.arquivos.map(a=>({...a,integridade:""}))})).toThrow();
});
