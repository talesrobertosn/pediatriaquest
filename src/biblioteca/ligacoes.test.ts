import {expect,test} from "vitest";
import {destinoDoCartao,questoesDaSecao} from "./ligacoes";
import {montar} from "./dados";
import {partesDoResumo,parteQueExplica} from "../treino/sessao/trechoDoResumo";
// @ts-expect-error módulo do Node
import {conferirSecoes} from "../../scripts/resumos/validacao.mjs";
const texto="# Livro\n## Uma parte\n\n[[Fonte]]\n\n### Outra seção\n\n==Trecho== [[Fonte]]";
const exemplo={id:"livro",titulo:"Livro",area:"Teste",subtemas:["Um tema"],texto,ligacoes:[{secao:"Outra seção",questoes:["tep-2018:3"]}]};
const ids=new Set(["tep-2018:3"]);
test("cartão, leitor e questão usam a mesma subseção sem perder o identificador do bloco",()=>{
  const livros=montar([exemplo]),l=livros[0];
  const alvo=destinoDoCartao(livros,"um-tema#outra-secao");
  expect(alvo?.bloco).toBe("b2");
  expect(questoesDaSecao(l,"Outra seção")).toEqual([...ids]);
  expect(parteQueExplica(partesDoResumo(l.blocos),l.ligacoes,"tep-2018:3")?.bloco).toBe(alvo?.bloco);
  expect(destinoDoCartao(livros,"livro#ausente")).toBeUndefined();
});
test("exige fonte em cada seção e verifica figuras e questões nas duas formas de ligação",()=>{
  expect(conferirSecoes(exemplo,ids)).toEqual([]);
  const erros=conferirSecoes({...exemplo,questoes:["tep-1900:1"],texto:texto.replace("[[Fonte]]","")+"\n!questoes central=tep-1900:2\n!fim\n!figura 1 imagem=x/y.jpeg\n!fim"},ids,()=>false);
  expect(erros).toHaveLength(4);
  expect(erros.join(" ")).toMatch(/seção sem fonte/);
  expect(erros.join(" ")).toMatch(/figura inexistente/);
});
