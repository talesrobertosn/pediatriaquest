import {expect,test} from "vitest";
import {indiceMencoes} from "./mencoes";

const titulos=["Asma","Parasitoses","Genética e erros inatos","Distúrbios hidroeletrolíticos e acidobásicos",
  "Avaliação e achados do recém-nascido","Violência e maus-tratos"];
const livros=titulos.map((titulo,i)=>({titulo,id:"r"+i}));
const buscar=indiceMencoes(livros,"parasitoses");

test("preserva o texto, limita o título e reconhece várias menções na mesma linha",()=>{
  const frase="O resumo de Asma mostra a escada. Veja o RESUMO DO ASSUNTO e o resumo de parasitoses.";
  const mencoes=buscar(frase);
  expect(mencoes.map(m=>m.texto)).toEqual(["resumo de Asma","RESUMO DO ASSUNTO","resumo de parasitoses"]);
  expect(mencoes.map(m=>m.resumo?.id)).toEqual(["r0","r1","r1"]);
  for(const m of mencoes)expect(frase.slice(m.inicio,m.inicio+m.texto.length)).toBe(m.texto);
});
test.each([
  ["de genética",2],["da genetica e erros inatos",2],["de distúrbios acidobásicos",3],
  ["da avaliação do recém-nascido",4],["sobre violência contra a criança",5],["sobre maus-tratos",5]
] as const)("reconhece resumo %s apenas se publicado",(nome,i)=>{
  const frase="resumo "+nome;
  expect(buscar(frase)[0]).toMatchObject({resumo:livros[i],texto:frase});
  expect(indiceMencoes([],"Asma")(frase)[0].resumo).toBeUndefined();
});
test("não liga fontes, fragmentos de palavras ou um assunto sem livro",()=>{
  const lista=indiceMencoes(livros,"Ortopedia")("[[resumo de Asma]] resumo de asmáticos, resumo do assunto, resumo de Ortopedia");
  expect(lista.map(m=>m.resumo)).toEqual([undefined,undefined,undefined]);
});
