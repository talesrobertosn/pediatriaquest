import {expect,test} from "vitest";
import {cartaoNaBusca,indexar,questaoNaBusca,trecho} from "./conteudo";

test("acha palavras distantes no corpo do resumo sem expor diretivas",()=>{
  const i=indexar("# Título\n!figura arquivo.png\nUma **seção** com texto de exemplo");
  expect(trecho(i,["secao","exemplo"])).toContain("Uma seção");
  expect(trecho(i,["arquivo"])).toBe("");
  expect(trecho(i,["texto","ausente"])).toBe("");
});

test("acha frente e verso e abre o cartão exato",()=>{
  const c=cartaoNaBusca({id:"a:3",frente:"Pergunta",verso:"Solução",fonte:{livro:"Teste",edicao:"1",capitulo:"1",pagina:1}},"Teste");
  expect(trecho(c.indice,["pergunta","solucao"])).toContain("Solução");
  expect(c.destino).toBe("/flashcards/cartoes/a%3A3");
});

test("acha enunciado por trecho, sem pesquisar gabarito ou comentário",()=>{
  const q=questaoNaBusca({id:"teste:5",numero:5,area:"",tema:"",subtema:"",enunciado:"Texto da questão",comentario:"oculto",
    prova:{id:"teste",nome:"Teste",tipo:"objetiva",ano:2025,total:1,corrigidas:1,fonte:""}});
  expect(trecho(q.indice,["questao"])).toBe("Texto da questão");
  expect(trecho(q.indice,["oculto"])).toBe("");
  expect(q.destino).toBe("/questao/teste%3A5");
});

test("o trecho inclui o mesmo ID com acentos compostos e decompostos",()=>{
  const texto="é".repeat(100)+" Z01";
  const esperado=trecho(indexar(texto),["z01"]);
  expect(esperado).toContain("Z01");
  expect(trecho(indexar(texto.normalize("NFD")),["z01"])).toBe(esperado);
});
