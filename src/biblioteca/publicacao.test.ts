import {readFileSync} from "node:fs";
import {expect,test} from "vitest";
// @ts-expect-error módulo em JavaScript, sem tipos
import {CAMPOS_INTERNOS,conferirBiblioteca,juntar,publicarResumo,serializar} from "../../scripts/resumos/publicacao.mjs";
import {montar,novosPrimeiro,questoesDoResumo,textoDaReferencia,type Resumo} from "./dados";
import {parteQueExplica,partesDoResumo} from "../treino/sessao/trechoDoResumo";

const corpo="# Asma\n\n## Como ler este resumo\n\n"+"Texto de aula com o livro aberto. ".repeat(700)+"\n\n### A primeira droga\n\n> **Como caiu no TEP:** tep-2019:38, tep-1900:1\n> **Armadilha:** o distrator.\n\n## Fechamento\n\nFim.";
const origem={
  id:"asma",titulo:"Asma",area:"Respiratório",subtemas:["Asma"],texto:corpo,questoes:["tep-2019:38","tep-1900:1"],
  ligacoes:[{secao:"A primeira droga",questoes:["tep-2019:38","tep-1900:1"]},{secao:"Seção que não existe",questoes:["tep-2019:38"]}],
  questoesNaoCobertas:[{id:"tep-2000:1",motivo:"anulada"}],pendencias:["conferir a dose"],geradoEm:"2026-12-21",conferido:false,
  referencias:[{livro:"Tratado de Pediatria SBP",edicao:"6ª ed. (2025)",capitulo:"Vol. 1, seção 12, cap. 11",pagina:""},{livro:"Nelson",edicao:"22ª ed.",capitulo:"185",pagina:1386}],
};
const acervo={areas:new Set(["Respiratório"]),questoes:new Set(["tep-2019:38"])};

test("publica o resumo sem os campos internos e avisa das questões e seções que não existem",()=>{
  const {item,erros,avisos}=publicarResumo("asma",origem,acervo);
  expect(erros).toEqual([]);
  expect(Object.keys(item)).toEqual(["id","titulo","area","subtemas","texto","questoes","ligacoes","referencias","geradoEm","conferido"]);
  for(const campo of CAMPOS_INTERNOS)expect(item).not.toHaveProperty(campo);
  expect(item.questoes).toEqual(["tep-2019:38"]);
  expect(item.ligacoes[0]).toEqual({secao:"A primeira droga",questoes:["tep-2019:38"]});
  expect(item.referencias[0]).toEqual({livro:"Tratado de Pediatria SBP",edicao:"6ª ed. (2025)",capitulo:"Vol. 1, seção 12, cap. 11"});
  expect(item.referencias[1].pagina).toBe("1386");
  expect(avisos.join(" ")).toContain("tep-1900:1");
  expect(avisos.join(" ")).toContain("Seção que não existe");
});
test("mede a extensão e recusa resumo sem referência, de área desconhecida, com id trocado ou com HTML",()=>{
  const recusa=(mudanca:object,id="asma")=>publicarResumo(id,{...origem,...mudanca},acervo);
  const curto=recusa({texto:"# A\n\n## B\n\nC"});
  expect(curto.erros).toEqual([]);
  expect(curto.leitura).toEqual({palavras:5,minutos:1});
  expect(recusa({referencias:[]}).item).toBeNull();
  expect(recusa({area:"Ortopedia"}).erros[0]).toContain("área desconhecida");
  expect(recusa({},"pneumonia").erros[0]).toContain("não é o nome do arquivo");
  expect(recusa({texto:corpo+"\n\n<b>negrito</b>"}).item).toBeNull();
  expect(publicarResumo("asma",null,acervo).item).toBeNull();
});
test("junta à biblioteca: troca o de mesmo id no lugar, acrescenta o que não havia e não toca nos outros",()=>{
  const antiga=[{id:"vacinas",titulo:"Vacinas",area:"Imunizações",texto:"# V"},{id:"asma",titulo:"Asma",area:"Respiratório",texto:"# A"}];
  const {item}=publicarResumo("asma",origem,acervo);
  const nova=juntar(antiga,[{...item,id:"zika"},item]);
  expect(nova.map((r:Resumo)=>r.id)).toEqual(["vacinas","asma","zika"]);
  expect(nova[0]).toBe(antiga[0]);
  expect(nova[1].texto).toBe(corpo);
  expect(juntar(nova,[item])).toEqual(nova); // reexecutável
  expect(conferirBiblioteca(nova)).toEqual([]);
  expect(conferirBiblioteca([{...item,pendencias:["x"]}])[0]).toContain("pendencias");
  expect(JSON.parse(serializar(nova))).toEqual(nova);
  expect(serializar(nova).split("\n")).toHaveLength(nova.length+3);
});
test("a biblioteca publicada não tem campo interno nem id repetido, e todo resumo novo tem referência",()=>{
  const publicada:Resumo[]=JSON.parse(readFileSync("public/biblioteca-tep.json","utf8"));
  expect(conferirBiblioteca(publicada)).toEqual([]);
  for(const r of publicada.filter(r=>r.referencias))expect(r.referencias!.length,r.id).toBeGreaterThan(0);
});
test("na estante os resumos novos vêm primeiro e os antigos ficam marcados",()=>{
  const {item}=publicarResumo("asma",origem,acervo);
  const livros=montar([{id:"velho",titulo:"Bronquiolite",area:"Respiratório",texto:"# B\n\n## Parte\n\nCurto."},item]);
  expect(livros.map(l=>l.antigo)).toEqual([true,false]);
  expect(novosPrimeiro(livros).map(l=>l.id)).toEqual(["asma","velho"]);
  expect(livros[1].minutos).toBeGreaterThan(15);
});
test("as questões do resumo juntam as do assunto com as que ele explica, e a questão abre na seção que a comenta",()=>{
  const {item}=publicarResumo("asma",origem,acervo);
  const classe=new Map([["tep-2019:38",{area:"",tema:"",subtema:"Outro"}],["tep-2015:2",{area:"",tema:"",subtema:"Asma"}]]);
  expect(questoesDoResumo({porResumo:new Map([["asma",["tep-2015:2"]]]),classe},item)).toEqual(["tep-2015:2","tep-2019:38"]);
  const [livro]=montar([item]);
  const explica=parteQueExplica(partesDoResumo(livro.blocos),livro.ligacoes,"tep-2019:38");
  expect(explica?.parte.titulo).toBe("Como ler este resumo");
  expect(explica?.secao).toBe("A primeira droga");
  expect(livro.blocos.find(b=>b.id===explica?.bloco)?.nivel).toBe(3);
  expect(parteQueExplica(partesDoResumo(livro.blocos),livro.ligacoes,"tep-2000:9")).toBeNull();
});
test("a referência mostra livro, edição, capítulo e página",()=>{
  expect(textoDaReferencia({livro:"Nelson",edicao:"22ª ed.",capitulo:"cap. 185",pagina:"1386"})).toBe("Nelson, 22ª ed., cap. 185, p. 1386");
  expect(textoDaReferencia({livro:"Tratado",pagina:"p. 12 a 14"})).toBe("Tratado, p. 12 a 14");
});
