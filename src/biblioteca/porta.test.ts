import {readFileSync} from "node:fs";
import {expect,test} from "vitest";
import {montar,type Resumo} from "./dados";
import {FRACAO_ABERTA,cortarLivro,peso,previaDe} from "./porta";

const livros=montar(JSON.parse(readFileSync("public/biblioteca-tep.json","utf8")) as Resumo[]);
const soma=(b:Parameters<typeof peso>[0][])=>b.reduce((s,x)=>s+peso(x),0);

test("todo resumo do visitante para em até 35% do texto, e nunca fica vazio",()=>{
  expect(FRACAO_ABERTA).toBe(.35);
  expect(livros.length).toBeGreaterThan(0);
  for(const l of livros){
    const c=cortarLivro(l);
    expect(soma(c.blocos),l.id).toBeLessThanOrEqual(soma(l.blocos)*FRACAO_ABERTA+1);
    expect(c.previa.fracao,l.id).toBeLessThanOrEqual(FRACAO_ABERTA+.001);
    expect(c.previa.fracao,l.id).toBeGreaterThan(.1);
    expect(c.blocos.length,l.id).toBeGreaterThan(0);
  }
});
test("o que ficou fechado não viaja no livro cortado",()=>{
  for(const l of livros){
    const c=cortarLivro(l),aberto=c.blocos.map(b=>b.texto).join("\n\n");
    expect(c.texto).toBe(aberto);
    const fim=l.blocos[l.blocos.length-1];
    expect(c.blocos.some(b=>b.id===fim.id),l.id).toBe(false);
    expect(c.secoes.every(s=>c.blocos.some(b=>b.id===s.id)),l.id).toBe(true);
    expect(l.blocos.some(b=>b.id===c.previa.continuar),l.id).toBe(true);
  }
});
test("a prévia não termina em título e não deixa negrito aberto",()=>{
  for(const l of livros){
    const ultimo=cortarLivro(l).blocos.at(-1)!;
    expect(ultimo.nivel,l.id).toBeFalsy();
    if(ultimo.texto.endsWith("…")) expect((ultimo.texto.split("**").length-1)%2,l.id).toBe(0);
  }
});
test("cortar não mexe no livro inteiro, que continua sem prévia",()=>{
  const l=livros[0],antes=l.blocos.length;
  cortarLivro(l);
  expect(l.blocos.length).toBe(antes);
  expect(previaDe(l)).toBeUndefined();
});
