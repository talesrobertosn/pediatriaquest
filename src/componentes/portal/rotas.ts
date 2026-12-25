/**
 * O catálogo do menu: todas as páginas do site num lugar só, com o nome, a frase curta, o desenho, o selo e as
 * palavras de quem procura (para a busca). O cabeçalho, a barra do celular, o menu, a busca e o rodapé leem daqui:
 * renomear aqui muda em todo lugar. A ordem e os grupos seguem o menu do Orto Questões.
 *
 * Regra: todo destino precisa abrir uma página que existe (rotas.test.ts confere).
 */

/** Um objeto da folha src/arte/turma/objetos.webp ou um objeto da folha do menu (src/arte/turma/objetos-menu.webp, 4 x 4). */
export type IconeMenu =
  | "treinar" | "resumos" | "cronograma" | "desempenho" | "calculadoras" | "emergencia" | "vacinas"
  | "sobre" | "creditos" | "hidratacao" | "apgar" | "pecarn" | "taxa" | "crescimento" | "plantao" | "livro"
  | `menu-${number}`;

export type Selo = "Novo" | "Prévia" | "Em preparo";

export interface Pagina {
  destino: string;
  rotulo: string;
  texto: string;
  icone: IconeMenu;
  /** Selo discreto ao lado do nome. */
  selo?: Selo;
  /** O recurso mora dentro de outra página (o destino é o dela): nunca acende como página atual. */
  trecho?: boolean;
  /** Palavras de quem procura (sem acento). */
  chaves?: string;
}

export const href = (destino: string) => "#" + destino;

/** Ferramentas de estudo: os atalhos do alto do menu. */
export const investigacao = typeof __INVESTIGA_PED__ !== "undefined" && __INVESTIGA_PED__;
export const PRINCIPAIS: Pagina[] = [
  ...(investigacao ? [{ destino: "/investiga", rotulo: "Investiga", texto: "Do achado à hipótese", icone: "menu-11" as const, chaves: "diagnostico hipoteses caso" }] : []),
  { destino: "/treinar", rotulo: "Treinar", texto: "Monte sua sessão de questões.", icone: "treinar", chaves: "questoes fazer praticar sessao estudar prova treino filtros tep" },
  { destino: "/temas", rotulo: "Temas que mais caem", texto: "Veja os assuntos mais cobrados.", icone: "menu-1", chaves: "incidencia mais cobrado o que cai assuntos areas tep" },
  { destino: "/revisao", rotulo: "Revisão", texto: "Reveja o que precisa lembrar.", icone: "menu-0", chaves: "revisar repeticao espacada voltar fila hoje" },
  { destino: "/flashcards", rotulo: "Flashcards", texto: "Memorize com revisões rápidas.", icone: "menu-15", selo: "Prévia", chaves: "cartas cartoes cards memorizar anki baralho repeticao espacada" },
  { destino: "/resumos", rotulo: "Resumos", texto: "Leia os resumos do TEP por área.", icone: "resumos", selo: "Prévia", chaves: "livro capitulo resumo biblioteca leitura ler tratado" },
  { destino: "/exantemas", rotulo: "Manual de exantemas", texto: "Monte o quadro e compare doenças.", icone: "menu-10", chaves: "exantema exantematicas pele lesao manchas diagnostico hipoteses casos" },
  { destino: "/vacinas", rotulo: "Vacinas", texto: "Calendário vacinal por idade.", icone: "vacinas", selo: "Prévia", chaves: "vacina calendario vacinal imunizacao" },
  { destino: "/cronograma", rotulo: "Cronograma", texto: "Seu plano, dia após dia.", icone: "cronograma", chaves: "plano de estudo calendario dia agenda meta ritmo folga data da prova" },
  { destino: "/desempenho", rotulo: "Desempenho", texto: "Seus acertos e pontos de melhoria.", icone: "desempenho", chaves: "estatistica acerto grafico evolucao dados" },
  { destino: "/ranking", rotulo: "Ranking", texto: "Veja quem mais respondeu questões na turma.", icone: "menu-7", chaves: "classificacao posicao podio top turma colocacao apelido pontos" },
  { destino: "/atlas", rotulo: "Atlas 3D", texto: "Explore a anatomia de um adulto.", icone: "menu-12", selo: "Novo", chaves: "anatomia 3d osso esqueleto musculo nervo orgao coracao pulmao corpo humano modelo tridimensional atlas" },
  { destino: "/calculadoras", rotulo: "Calculadoras", texto: "Escores, regras e contas do plantão.", icone: "calculadoras", chaves: "calculo escore conta dose regra plantao calculos" },
  { destino: "/minha-pagina", rotulo: "Minha página", texto: "Retome o estudo e veja a meta do dia.", icone: "livro", chaves: "minha conta senha backup excluir painel inicio pessoal meta hoje retomar continuar" },
];

export interface Grupo { id: string; titulo: string; itens: Pagina[] }

export const GRUPOS: Grupo[] = [
  {
    id: "estudar", titulo: "Estudar",
    itens: [
      { destino: "/provas", rotulo: "Provas", texto: "Escolha a banca e o ano ou refaça as erradas.", icone: "menu-13", chaves: "tep ten ufg unicamp ses-pe ufcspa discursivas" },
      { destino: "/treinar/provas", rotulo: "Treinar por prova", texto: "Abra um caderno inteiro, por edição.", icone: "menu-2", chaves: "caderno edicao ano prova inteira objetivas discursivas residencia outras provas" },
      { destino: "/simulado-nacional", rotulo: "Simulado Nacional", texto: "Faça a prova do mês e compare sua nota com a turma.", icone: "menu-14", chaves: "tep simulado prova nacional ranking vespera" },
      { destino: "/treinar/historico", rotulo: "Suas sessões", texto: "Continue ou reveja as últimas sessões.", icone: "menu-3", chaves: "historico sessoes continuar retomar resultado" },
      { destino: "/treinar", rotulo: "Questão do dia", texto: "Uma por dia, no alto do Treinar.", icone: "menu-4", trecho: true, chaves: "questao do dia diaria hoje" },
    ],
  },
  {
    id: "plantao", titulo: "Plantão",
    itens: [
      { destino: "/emergencia", rotulo: "Emergência por peso", texto: "Folha de emergência com doses por peso.", icone: "emergencia", selo: "Em preparo", chaves: "emergencia peso dose parada pcr urgencia" },
    ],
  },
  {
    id: "acompanhar", titulo: "Acompanhar",
    itens: [
      { destino: "/erros", rotulo: "Caderno de erros", texto: "Revisite as questões que você errou.", icone: "menu-5", chaves: "errei erradas erros" },
      { destino: "/favoritas", rotulo: "Favoritas e anotações", texto: "Suas questões marcadas e suas notas.", icone: "menu-6", chaves: "estrela salvas marcadas favoritas anotacoes notas coracao" },
      { destino: "/conquistas", rotulo: "Conquistas", texto: "Sua sequência e seus emblemas.", icone: "menu-7", chaves: "emblemas medalhas trofeus sequencia dias seguidos album" },
      { destino: "/minha-pagina/perfil", rotulo: "Meus dados", texto: "Cadastre seu nome, formação e objetivo em Minha página.", icone: "menu-8", chaves: "perfil cadastro" },
      { destino: "/minha-pagina/assinatura", rotulo: "Dados da assinatura", texto: "Consulte sua assinatura, renovação e reembolso.", icone: "menu-8", chaves: "reembolso cancelamento pix cartao" },
      { destino: "/conta", rotulo: "Conta e backup", texto: "Acesse sua conta e salve seu progresso.", icone: "menu-8", chaves: "entrar login email cadastro nuvem sair minha conta backup exportar importar copia arquivo salvar progresso trocar de aparelho" },
    ],
  },
  {
    id: "projeto", titulo: "Projeto",
    itens: [
      { destino: "/", rotulo: "Início", texto: "Volte ao quintal da Turma.", icone: "sobre", chaves: "inicio home pagina inicial quintal casa" },
      { destino: "/sobre", rotulo: "O projeto", texto: "O que é o Ped Questões e em que pé está.", icone: "menu-9", chaves: "sobre historia quem faz turma pepe gigi tata aviso" },
      { destino: "/planos", rotulo: "Planos", texto: "Compare os três planos e veja os valores.", icone: "cronograma", chaves: "assinatura preco mensal pagamento valores acesso tep" },
      { destino: "/termos", rotulo: "Termos de uso", texto: "Conheça as regras de uso do site.", icone: "livro", chaves: "regras" },
      { destino: "/condicoes-assinatura", rotulo: "Condições da Assinatura", texto: "Compra, renovação, cancelamento e devolução.", icone: "menu-8", chaves: "plano reembolso cancelar pagamento" },
      { destino: "/privacidade", rotulo: "Privacidade", texto: "Veja como cuidamos dos seus dados.", icone: "menu-8", chaves: "lgpd dados" },
      { destino: "/contato", rotulo: "Contato", texto: "Prepare uma mensagem para a equipe.", icone: "menu-9", chaves: "email ajuda suporte" },
      { destino: "/creditos", rotulo: "Direitos autorais e fontes", texto: "Projetos abertos que servem de base.", icone: "creditos", chaves: "tep livros creditos licencas codigo aberto terceiros" },
    ],
  },
];

/** Páginas que não estão no menu, mas que a busca deve achar. */
export const SO_NA_BUSCA: Pagina[] = [
  { destino: "/treinar", rotulo: "Simulado", texto: "Escolha o modo Simulado ao montar a sessão, no Treinar.", icone: "treinar", trecho: true, chaves: "simulado prova cronometrada tempo modo" },
  { destino: "/menu", rotulo: "Todas as páginas", texto: "O menu inteiro, numa página.", icone: "livro", chaves: "menu mapa do site todas as paginas" },
];

/** Barra de cima (computador). Os secundários somem quando a barra aperta e continuam no Menu. */
export interface Destino { destino: string; rotulo: string; curto?: string; secundario?: boolean; selo?: string }
export const LINKS: Destino[] = [
  { destino: "/treinar", rotulo: "Treinar" },
  { destino: "/temas", rotulo: "Temas que mais caem", curto: "Temas" },
  { destino: "/resumos", rotulo: "Resumos" },
  // Pedido do Tales em 24/12/2026: o Ranking à vista, como no Orto.
  { destino: "/ranking", rotulo: "Ranking" },
  { destino: "/calculadoras", rotulo: "Calculadoras", curto: "Cálculos", secundario: true },
  { destino: "/cronograma", rotulo: "Cronograma", secundario: true },
  { destino: "/desempenho", rotulo: "Desempenho" },
];
/**
 * Barra de baixo (celular): Início, os destinos principais e o Menu (o botão entra no fim, no componente). Sete casas é
 * o que cabe em 375 px: as calculadoras e o cronograma ficam no Menu.
 */
export const LINKS_CELULAR: Destino[] = [
  { destino: "/", rotulo: "Início" },
  LINKS[0], LINKS[1], LINKS[2], LINKS[3], LINKS[6],
];

/** Páginas públicas (scripts/busca) que o rodapé liga em todas as telas: é por elas que o Google e quem chega de fora entram. */
export const GUIAS_PUBLICOS: [string, string][] = [
  ["tep/", "TEP: título de especialista"], ["residencia-r4-pediatria/", "Residência R4"], ["residencia-r1-pediatria/", "Residência R1"],
  ["revalida-pediatria/", "Revalida"], ["concurso-pediatra/", "Concurso para pediatra"], ["titulo-em-neonatologia/", "Título em Neonatologia"],
  ["simulado-tep/", "Simulado para o TEP"], ["flashcards-de-pediatria/", "Flashcards de pediatria"], ["curso-de-pediatria/", "Curso de pediatria"], ["o-que-e-o-ped-questoes/", "O que é o Ped Questões"],
];

/** Rodapé: três colunas curtas, como no Orto. */
export const RODAPE: { titulo: string; links: [string, string][] }[] = [
  { titulo: "Estudar", links: [["/treinar", "Treinar"], ["/simulado-nacional", "Simulado Nacional"], ["/temas", "Temas que mais caem"], ["/revisao", "Revisão"], ["/erros", "Caderno de erros"], ["/favoritas", "Favoritas"], ["/desempenho", "Seu desempenho"], ["/conquistas", "Conquistas"], ["/ranking", "Ranking"], ["/treinar/provas", "Questões por prova"]] },
  { titulo: "Ferramentas", links: [["/atlas", "Atlas 3D"], ["/cronograma", "Cronograma"], ["/resumos", "Resumos"], ["/exantemas", "Manual de exantemas"], ["/vacinas", "Vacinas"], ["/calculadoras", "Calculadoras"], ["/minha-pagina", "Minha página"], ["/emergencia", "Emergência por peso"]] },
  { titulo: "Projeto", links: [["/sobre", "O projeto"], ["/planos", "Planos"], ["/creditos", "Direitos autorais e fontes"], ["/minha-pagina", "Minha conta"], ["/termos", "Termos de uso"], ["/condicoes-assinatura", "Condições da Assinatura"], ["/privacidade", "Privacidade"], ["/contato", "Contato"], ["/menu", "Todas as páginas"]] },
];

/**
 * Os primeiros trechos de endereço que o site sabe abrir (src/App.tsx). "sessao" precisa de uma chave e "questao", do
 * endereço de uma questão: não entram em menu nenhum; os demais são páginas. Serve ao teste e à marcação da página atual.
 */
export const ROTAS_DO_SITE = [...(investigacao ? ["investiga"] : []), "", "treinar", "provas", "simulado-nacional", "sessao", "questao", "revisao", "erros", "favoritas", "temas", "desempenho", "cronograma",
  "minha-pagina", "conta", "flashcards", "conquistas", "ranking", "resumos", "calculadoras", "atlas", "emergencia", "exantemas", "vacinas", "sobre", "planos", "condicoes-assinatura", "termos", "privacidade", "contato", "creditos", "menu"];

/** A barra de cima acende um destino também nas páginas "filhas": a sessão é Treinar, as conquistas são Desempenho. */
export function estaEm(caminho: string, destino: string) {
  if (destino === "/") return caminho === "/";
  return caminho === destino || caminho.startsWith(destino + "/")
    || (destino === "/treinar" && /^\/(sessao|questao)\//.test(caminho))
    || (destino === "/desempenho" && caminho === "/conquistas");
}

/** Item atual do menu: igual ou "filha", e só um acende (o mais específico ganha; trechos nunca). */
export function atualNoMenu(caminho: string, paginas: Pagina[]) {
  return paginas.filter((p) => !p.trecho && (p.destino === caminho || (p.destino !== "/" && caminho.startsWith(p.destino + "/"))))
    .sort((a, b) => b.destino.length - a.destino.length)[0]?.destino;
}
