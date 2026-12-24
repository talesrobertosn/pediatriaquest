import {expect,test} from "vitest";
import {areas,buscarPartes,enderecoDe,grupos,lerRota,partes,partesDe} from "./rotas";

const abrir=(hash:string)=>{const {parte,detalhe}=lerRota(hash.replace(/^#\//,"").split("/").map(decodeURIComponent));return [parte.id,detalhe]};
test("Os endereços antigos continuam abrindo no lugar certo",()=>{
  expect(abrir("#/admin")).toEqual(["comando",""]);
  expect(abrir("#/admin/usuarios")).toEqual(["usuarios",""]);
  expect(abrir("#/admin/usuarios/abc-1")).toEqual(["usuarios","abc-1"]);
  expect(abrir("#/admin/questoes")).toEqual(["questoes",""]);
  expect(abrir("#/admin/questoes/tep-2024%3A12")).toEqual(["questoes","tep-2024:12"]);
  for(const id of ["notas","simulados","aviso"])expect(abrir("#/admin/"+id)).toEqual([id,""]);
});
test("Apelidos levam à parte certa e o desconhecido abre Agora",()=>{
  expect(abrir("#/admin/cobrancas")[0]).toBe("extrato");
  expect(abrir("#/admin/pessoas/abc")).toEqual(["usuarios","abc"]);
  for(const id of ["shorts","constructor","__proto__"])expect(abrir("#/admin/"+id)).toEqual(["comando",""]);
});
test("Cada parte tem endereço próprio e volta para si mesma",()=>{
  for(const p of partes)expect(abrir(enderecoDe(p.id))[0]).toBe(p.id);
  expect(abrir(enderecoDe("questoes","tep:1"))).toEqual(["questoes","tep:1"]);
});
test("Oito áreas em quatro grupos, com as partes combinadas",()=>{
  expect(areas.map(a=>a.nome)).toEqual(["Agora","Pessoas","Crescimento","Assinantes","Financeiro","Conteúdo","E-mails","Ajustes"]);
  expect(grupos.map(g=>g.nome)).toEqual(["Hoje","Negócio","Conteúdo e contato","Sistema"]);
  expect(partesDe("financeiro").map(p=>p.nome)).toEqual(["Resumo","Metas","Extrato","Avisos do Mercado Pago"]);
  expect(partesDe("conteudo").map(p=>p.nome)).toEqual(["Relatos e avaliações","Editar questões","Simulados"]);
  expect(partesDe("emails").map(p=>p.nome)).toEqual(["Hoje","Histórico","Modelos e regras"]);
  expect(partesDe("ajustes").map(p=>p.nome)).toEqual(["Acesso e pagamentos","Aviso no topo","Exportar dados","Uso do Supabase"]);
});
test("A busca ignora acento e procura pela área",()=>{
  expect(buscarPartes("historico e-mails").map(p=>p.id)).toContain("historico");
  expect(buscarPartes("estorno")[0].id).toBe("extrato");
  expect(buscarPartes("xyz")).toEqual([]);
});
