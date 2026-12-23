import {categorias,type Categoria} from "../treino/categorias";
import {linkTreinar} from "../treino/filtros/consulta";

/** O que cada pessoa vem buscar. Sem quantidades: a página de vendas só mostra o total geral (Tales, 23/12/2026). */
export type Objetivo={id:"tep"|Categoria;nome:string;titulo:string;texto:string;destino:string};
const de=(c:Categoria,titulo:string,texto:string):Objetivo=>({id:c,nome:categorias[c].curto,titulo,texto,destino:linkTreinar({tipo:"externa",categoria:c})});
export const objetivos:Objetivo[]=[
  {id:"tep",nome:"TEP",titulo:"Treine com as provas do próprio TEP",
    texto:"As provas da Sociedade Brasileira de Pediatria, por edição ou por tema, com objetivas e discursivas. A maioria das objetivas já tem comentário.",destino:"#/treinar?prova=objetiva"},
  de("r4","Escolha a especialidade e treine para ela","As provas de pré-requisito em Pediatria, separadas pelo programa de destino. Algumas provas servem a mais de um programa, e isso aparece na lista."),
  de("r1","Só a parte de pediatria do acesso direto","As questões de pediatria das provas de R1, sem precisar garimpar a prova inteira."),
  de("revalida","A pediatria do Revalida e do Enamed","As questões de pediatria dessas provas reunidas em um treino só."),
  de("concurso","Para a vaga de pediatra","Provas de prefeituras, estados e hospitais públicos, com as questões da especialidade."),
  de("ten","Para o título em Neonatologia","As provas da Sociedade Brasileira de Pediatria para o título em Neonatologia.")
];
