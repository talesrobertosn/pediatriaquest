import { investigacao } from "../componentes/portal/rotas";
import { diasEntre, hojeBR } from "../util/dia";

type Novidade = {
  data: string;
  titulo: string;
  frase: string;
  destino: string;
  categoria: "Ferramenta" | "Provas" | "Resumo";
};

// Acrescente uma linha no início.
const catalogo: Novidade[] = [
  {data:"2026-12-24", titulo:"Novos Ped Simulados por tema", frase:"Asma, crupe, trauma, intoxicações, hipertensão, febre reumática e mais, com livro e página.", destino:"/temas", categoria:"Provas"},
  {data:"2026-12-23", titulo:"Manual de exantemas", frase:"Fotos dos livros, evolução dia a dia e casos para praticar.", destino:"/exantemas", categoria:"Ferramenta"},
  {data:"2026-12-23", titulo:"Alergia alimentar", frase:"Resumo novo, com simulados e flashcards sobre leite de vaca, dieta e anafilaxia.", destino:"/resumos/alergia-alimentar", categoria:"Resumo"},
  {data:"2026-12-23", titulo:"Responda dentro do resumo", frase:"Abra a questão da prova sem sair da leitura e veja o comentário.", destino:"/resumos/infeccao-urinaria", categoria:"Resumo"},
  {data:"2026-12-23", titulo:"Provas por objetivo", frase:"R4, R1, Revalida, concursos e título, cada um na sua categoria.", destino:"/provas", categoria:"Provas"},
  {data:"2026-12-23", titulo:"Calendário de vacinação", frase:"Compare as fontes, monte a caderneta e faça o desafio.", destino:"/vacinas", categoria:"Ferramenta"},
  {data:"2026-12-22", titulo:"Prova real", frase:"Veja o acerto e a distribuição por alternativa no TEP 2019.", destino:"/treinar?edicao=tep-2019&situacao=todas", categoria:"Provas"},
  {data:"2026-12-22", titulo:"As que mais derrubaram", frase:"Treine com o filtro de menor acerto no TEP.", destino:"/treinar?real=dificil&situacao=todas", categoria:"Provas"},
  {data:"2026-12-22", titulo:"Investiga", frase:"Explore os achados e compare hipóteses.", destino:"/investiga", categoria:"Ferramenta"},
  {data:"2026-12-22", titulo:"Calculadoras", frase:"Escores, regras e contas de pediatria para estudo.", destino:"/calculadoras", categoria:"Ferramenta"},
  {data:"2026-12-22", titulo:"Simulado Nacional", frase:"Acompanhe a prova do mês e o ranking.", destino:"/simulado-nacional", categoria:"Provas"},
  {data:"2026-12-22", titulo:"Resumos", frase:"Experimente a nova leitura por assunto.", destino:"/resumos", categoria:"Resumo"},
  {data:"2026-12-22", titulo:"Atlas 3D", frase:"Explore a anatomia do adulto em três dimensões.", destino:"/atlas", categoria:"Ferramenta"},
];

export const novidades = catalogo.filter(n => investigacao || n.destino !== "/investiga");

export function novo(data: string, hoje = hojeBR()) {
  const dias = diasEntre(data, hoje);
  return dias >= 0 && dias < 21;
}
