import {expect,test} from "vitest";
import {readFileSync} from "node:fs";
import {separar} from "./leitor/texto";
// @ts-ignore script do publicador
import {publicarResumo} from "../../scripts/resumos/publicacao.mjs";
const texto=`# Teste
## Parte {radar=confirmado}
!tabela Dados (fonte de teste)
| A | B |
| --- | --- |
| a | b |
!fim
!figura 2 imagem=teste/cores.jpeg
Fonte: Exemplo.
!fim
!questoes central=tep-2018:3 relacionadas=tep-2019:2,tep-2019:3 treino=ped-simulado-teste:1
conceito: Um

como: Dois
armadilha: Três
!fim`;
test("Reconhece blocos, limpa a marca do título e deriva as ligações",()=>{
  const b=separar(texto);
  expect(b).toHaveLength(4);
  expect(b[0]).toMatchObject({texto:"Parte",radar:"confirmado"});
  expect(b[1].extra).toMatchObject({tipo:"tabela",titulo:"Dados (fonte de teste)"});
  expect(b[2].extra).toMatchObject({arquivo:"teste/cores.jpeg",numero:"2"});
  expect(b[3].extra).toMatchObject({tipo:"questoes",linhas:[["conceito","Um"],["como","Dois"],["armadilha","Três"]]});
  const origem={id:"teste",titulo:"Teste",area:"Área",referencias:["Teste"],texto:texto.replace(/!figura[^]*?!fim/,"")+"\n"+"texto ".repeat(3500)};
  const {item}=publicarResumo("teste",origem);
  expect(item.ligacoes).toEqual([{secao:"Parte",questoes:["tep-2018:3","tep-2019:2","tep-2019:3","ped-simulado-teste:1"]}]);
});
test("Preserva os blocos e os identificadores das anotações sem diretivas",()=>{
  for(const {texto} of JSON.parse(readFileSync("public/biblioteca-tep.json","utf8"))){
    if(/^!(?:questoes|tabela|figura) |\{radar=/m.test(texto))continue;
    const antigos=texto.replace(/\r/g,"").trim().replace(/^#\s+[^\n]*\n?/,"").replace(/^(#{2,3} [^\n]+)/gm,"\n\n$1\n\n").split(/\n\s*\n/).map((s:string)=>s.trim()).filter(Boolean);
    expect(separar(texto).map(b=>[b.id,b.texto])).toEqual(antigos.map((s:string,i:number)=>["b"+i,s.replace(/^#{2,3}\s/,"")]));
  }
});
