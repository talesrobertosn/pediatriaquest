import { investigacao, type IconeMenu } from "../componentes/portal/rotas";
import { diasEntre, hojeBR } from "../util/dia";

type Novidade = {
  data: string;
  titulo: string;
  frase: string;
  destino: string;
  imagem: IconeMenu;
  categoria: "Ferramenta" | "Provas" | "Resumo";
};

// Acrescente uma linha no início. As imagens vêm das folhas de guache do menu.
const catalogo: Novidade[] = [
  {data:"2026-12-23", titulo:"Calendário de vacinação", frase:"Compare as fontes e monte uma caderneta.", destino:"/vacinas", imagem:"vacinas", categoria:"Ferramenta"},
  {data:"2026-12-22", titulo:"Prova real", frase:"Veja o acerto e a distribuição por alternativa no TEP 2019.", destino:"/treinar?edicao=tep-2019&situacao=todas", imagem:"desempenho", categoria:"Provas"},
  {data:"2026-12-22", titulo:"As que mais derrubaram", frase:"Treine com o filtro de menor acerto no TEP.", destino:"/treinar?real=dificil&situacao=todas", imagem:"cronograma", categoria:"Provas"},
  {data:"2026-12-22", titulo:"Investiga", frase:"Explore os achados e compare hipóteses.", destino:"/investiga", imagem:"livro", categoria:"Ferramenta"},
  {data:"2026-12-22", titulo:"Calculadoras", frase:"Conheça as ferramentas de cálculo em teste.", destino:"/calculadoras", imagem:"calculadoras", categoria:"Ferramenta"},
  {data:"2026-12-22", titulo:"Simulado Nacional", frase:"Acompanhe a prova do mês e o ranking.", destino:"/simulado-nacional", imagem:"treinar", categoria:"Provas"},
  {data:"2026-12-22", titulo:"Resumos", frase:"Experimente a nova leitura por assunto.", destino:"/resumos", imagem:"resumos", categoria:"Resumo"},
  {data:"2026-12-22", titulo:"Atlas 3D", frase:"Explore a anatomia do adulto em três dimensões.", destino:"/atlas", imagem:"plantao", categoria:"Ferramenta"},
];

export const novidades = catalogo.filter(n => investigacao || n.destino !== "/investiga");

export function novo(data: string, hoje = hojeBR()) {
  const dias = diasEntre(data, hoje);
  return dias >= 0 && dias < 21;
}
