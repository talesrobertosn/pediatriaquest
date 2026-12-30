import {readFileSync} from "node:fs";
import {expect,test} from "vitest";
// @ts-expect-error módulo em JavaScript, sem tipos
import {conferirBaralhos,serializar} from "../../scripts/flashcards/publicacao.mjs";
// @ts-expect-error módulo em JavaScript, sem tipos
import {INDICE,lerArquivos} from "../../scripts/flashcards/arquivos.mjs";
import exemplo from "./exemplo/baralho-exemplo.json";

const acervo={
  biblioteca:[{id:"um-tema", titulo:"Um tema", texto:"## Seção"}],
  classes:{"tep-2017:31":{tema:"Respiratório",subtema:"Asma"},"tep-2018:1":{tema:"Respiratório",subtema:"Asma"},"outra:1":{tema:"Respiratório",subtema:"Asma"}},
  questoes:new Set(["tep-2017:31"]),temFigura:(a:string)=>a==="figuras/respiratorio/a.jpeg",
};
const cartao={id:"asma-1",frente:"Pergunta de exemplo",verso:"Resposta de exemplo",fonte:{livro:"Livro",capitulo:"cap. 1",pagina:10},questoes:["tep-2017-31"]};
const conferir=(...cartoes:object[])=>conferirBaralhos([{caminho:"respiratorio/asma",baralho:{area:"Respiratório",subtema:"Asma",cartoes}}],acervo);
const recusa=(mudanca:object)=>conferir({...cartao,...mudanca}).erros.join(" ");

test("aceita o cartão completo e monta o índice com o peso do subtema no TEP",()=>{
  const {erros,indice}=conferir(cartao,{...cartao,id:"asma-2",figura:{arquivo:"figuras/respiratorio/a.jpeg",legenda:"Fonte: livro.",lado:"frente"}});
  expect(erros).toEqual([]);
  expect(indice).toEqual({versao:1,baralhos:[{area:"Respiratório",subtema:"Asma",caminho:"respiratorio/asma",cobrado:2,ids:["asma-1","asma-2"]}]});
});
test("recusa cartão sem fonte ou com fonte incompleta",()=>{
  expect(recusa({fonte:undefined})).toContain("sem fonte");
  expect(recusa({fonte:{livro:"Livro",capitulo:"cap. 1"}})).toContain("fonte sem página");
  expect(recusa({fonte:{livro:" ",capitulo:"",pagina:1}})).toMatch(/fonte sem livro.*fonte sem capítulo/);
});
test("recusa id repetido, no mesmo arquivo ou em outro, e id fora do formato",()=>{
  expect(conferir(cartao,cartao).erros.join()).toContain("id repetido");
  const outro={area:"Respiratório",subtema:"Asma",cartoes:[cartao]};
  expect(conferirBaralhos([{caminho:"respiratorio/asma",baralho:outro},{caminho:"respiratorio/asma2",baralho:outro}],acervo).erros.join()).toContain("já usado em respiratorio/asma");
  expect(recusa({id:"Asma 1"})).toContain("id inválido");
});
test("recusa figura inexistente, no campo ou no texto, e legenda sem fonte",()=>{
  expect(recusa({figura:{arquivo:"figuras/nao-existe.jpeg",legenda:"Fonte: x"}})).toContain("figura inexistente");
  expect(recusa({verso:"Veja\n\n![Fonte: x](figuras/../x.jpeg)"})).toContain("figura inexistente");
  expect(recusa({figura:{arquivo:"figuras/respiratorio/a.jpeg",legenda:"Radiografia"}})).toContain("não começa por Fonte:");
});
test("recusa questão de origem que não existe, texto vazio, HTML, campo solto e pasta errada",()=>{
  expect(recusa({questoes:["tep-1900-1"]})).toContain("não existe: tep-1900-1");
  expect(recusa({questoes:[]})).toContain("sem questão de origem");
  expect(recusa({frente:" "})).toContain("sem frente");
  expect(recusa({verso:"<b>oi</b>"})).toContain("HTML");
  expect(recusa({font:1})).toContain("campo desconhecido");
  expect(conferirBaralhos([{caminho:"asma",baralho:{area:"Respiratório",subtema:"Bronquite",cartoes:[cartao]}}],acervo).erros).toHaveLength(2);
});
test("o baralho de exemplo segue o formato, mas é recusado se for parar em public/",()=>{
  const {acervo:real}=lerArquivos();
  const {erros}=conferirBaralhos([{caminho:"exemplo/cartoes-de-exemplo",baralho:exemplo}],real);
  expect(erros).toEqual(['exemplo/cartoes-de-exemplo: "Exemplo" com "Cartões de exemplo" não existe em provas/temas.json nem é resumo da biblioteca']);
  expect(exemplo.cartoes).toHaveLength(6);
});
test("os baralhos publicados estão certos e o índice está em dia",()=>{
  const {arquivos,erros:ilegiveis,acervo:real}=lerArquivos();
  const {erros,indice}=conferirBaralhos(arquivos,real);
  expect([...ilegiveis,...erros]).toEqual([]);
  expect(readFileSync(INDICE,"utf8").replace(/\r\n/g,"\n")).toBe(serializar(indice));
});
test("cartão aceita uma seção explícita e rejeita uma ligação incompleta",()=>{
  expect(recusa({questoes:undefined,resumo:"um-tema#secao"})).toBe("");
  expect(recusa({questoes:[],resumo:"um-tema#secao"})).toBe("");
  expect(recusa({questoes:[],resumo:"um-tema#outra"})).toContain("inexistente");
  expect(recusa({resumo:"um-tema#"})).toContain("resumo");
});
test("o resumo de uma doença pode ter baralho próprio, com o peso das questões do TEP ligadas a ele",()=>{
  const biblioteca=[{id:"bronquite",area:"Respiratório",titulo:"Bronquite plástica",texto:"## Quadro",questoes:["tep-2017:31","outra:1"]}];
  const baralho=(area:string)=>({area,subtema:"Bronquite plástica",cartoes:[{...cartao,id:"d-bronquite-01",questoes:undefined,resumo:"bronquite#quadro"}]});
  const {erros,indice}=conferirBaralhos([{caminho:"respiratorio/bronquite-plastica",baralho:baralho("Respiratório")}],{...acervo,biblioteca});
  expect(erros).toEqual([]);
  expect(indice.baralhos[0]).toMatchObject({subtema:"Bronquite plástica",cobrado:1});
  expect(conferirBaralhos([{caminho:"neurologia/bronquite-plastica",baralho:baralho("Neurologia")}],{...acervo,biblioteca}).erros.join()).toContain("não existe");
});
