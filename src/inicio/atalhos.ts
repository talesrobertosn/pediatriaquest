import {investigacao,type IconeMenu as Nome} from "../componentes/portal/rotas";

type Icone={destino:string;nome:string;icone:Nome|number};

/** Ferramentas com quadro próprio em Quadros.tsx. Ferramenta nova ganha um quadro e entra aqui (hub.test.ts confere). */
export const QUADROS=["/exantemas","/vacinas",...(investigacao?["/investiga"]:[]),"/atlas","/flashcards","/temas","/calculadoras","/conquistas"];
// Número: casa da faixa pintada dos atalhos (src/arte/turma/atalhos.webp).
export const ATALHOS:Icone[]=[
  {destino:"/treinar",nome:"Treinar",icone:"treinar"},
  {destino:"/provas",nome:"Provas",icone:"menu-13"},
  {destino:"/resumos",nome:"Resumos",icone:"resumos"},
  {destino:"/revisao",nome:"Revisão",icone:0},
  {destino:"/erros",nome:"Caderno de erros",icone:1},
  {destino:"/simulado-nacional",nome:"Simulado Nacional",icone:"menu-14"},
  {destino:"/ranking",nome:"Ranking",icone:"menu-7"},
  {destino:"/desempenho",nome:"Desempenho",icone:"desempenho"},
  {destino:"/cronograma",nome:"Cronograma",icone:"cronograma"},
  {destino:"/favoritas",nome:"Favoritas",icone:4},
  {destino:"/treinar/historico",nome:"Suas sessões",icone:"menu-3"},
  {destino:"/minha-pagina",nome:"Minha página",icone:"livro"},
];
