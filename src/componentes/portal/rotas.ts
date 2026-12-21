/**
 * O catálogo do menu (Portal do Aventureiro, 31/10/2026): todas as páginas do menu num lugar só, com o nome, a frase
 * curta, o ícone em pixel (public/pixel/menu/<icone>.png, scripts/gerar_icones_menu.py), as regras de acesso e as
 * palavras de quem procura (para a busca). O menu, a busca e os atalhos leem daqui: renomear aqui muda em todo lugar.
 */
export type IconeMenu =
  | 'treinar' | 'revisao' | 'flashcards' | 'cronograma' | 'resumos' | 'atlas'
  | 'cronograma-mao' | 'temas' | 'torneio' | 'simulado' | 'ranking' | 'liga' | 'conquistas'
  | 'desempenho' | 'erros' | 'favoritas' | 'relatorio' | 'conta' | 'assinatura' | 'indicar' | 'suporte' | 'projeto' | 'admin' | 'entrar'
  | 'blog' | 'videoaulas' | 'ultrassom' | 'classificacoes'

/** Páginas estáticas fora do aplicativo (o blog, lido pelo Google): o link é o endereço de verdade, não a rota por hash. */
export const ehExterno = (destino: string) => destino.startsWith('/blog/')


export interface Pagina {
  destino: string
  rotulo: string
  texto: string
  icone: IconeMenu
  /** Recurso do assinante: quem não assina vê o cadeado e abre a prévia. */
  assinante?: boolean
  /** Selo discreto de novidade. */
  novo?: string
  /** Palavras de quem procura (sem acento). */
  chaves?: string
}

import { ESPECIALIDADE, rotaDisponivel } from '../../especialidade'

/** Só as páginas de recursos ligados nesta especialidade (especialidade/ped.ts). */
const ligadas = (paginas: Pagina[]) => paginas.filter((p) => rotaDisponivel(p.destino))

export const PRINCIPAIS: Pagina[] = ligadas([
  { destino: '/treinar', rotulo: 'Treinar', texto: 'Monte sua sessão de questões.', icone: 'treinar', chaves: 'questoes fazer praticar sessao estudar prova treino' },
  { destino: '/revisao', rotulo: 'Revisão', texto: 'Reveja o que precisa lembrar.', icone: 'revisao', chaves: 'revisar repeticao espacada voltar' },
  { destino: '/flashcards', rotulo: 'Flashcards', texto: 'Memorize com revisões rápidas.', icone: 'flashcards', chaves: 'cartas cards memorizar jogo' },
  { destino: '/cronograma', rotulo: 'Cronograma', texto: 'Seu plano, dia após dia.', icone: 'cronograma', assinante: true, chaves: 'plano de estudo calendario dia agenda meta' },
  { destino: '/videos', rotulo: 'Vídeos', texto: 'Vídeos por capítulo, com a questão de cada um.', icone: 'videoaulas', novo: 'Novo', chaves: 'video videoaula aula assistir youtube capitulo professor explicacao' },
  { destino: '/resumos', rotulo: 'Resumos', texto: 'Estude pelos livros de referência.', icone: 'resumos', chaves: 'livro capitulo resumo biblioteca leitura ler' },
  // Classificações (08/12/2026): 10 abertas a todos; as outras, para assinantes (a página mostra o convite).
  { destino: '/classificacoes', rotulo: 'Classificações', texto: 'Os tipos lado a lado, da imagem à conduta.', icone: 'classificacoes', novo: 'Novo', chaves: 'classificacao classificacoes tipos garden neer weber salter harris gustilo anderson sanders hawkins herring bado lichtman fratura tipo grau estagio' },
  { destino: '/atlas', rotulo: 'Atlas 3D', texto: 'Explore ossos, fraturas e anatomia.', icone: 'atlas', novo: 'Novo', chaves: 'anatomia 3d osso esqueleto classificacao fratura musculo nervo modelo tridimensional' },
])

export interface Grupo { id: string; titulo: string; itens: Pagina[] }

const TODOS_OS_GRUPOS: Grupo[] = [
  {
    id: 'estudar', titulo: 'Estudar',
    itens: [
      // Ultrassom (04/12/2026): a página de entrada é aberta a todos; o simulador é do assinante (o cadeado avisa).
      { destino: '/ultrassom', rotulo: 'Ultrassom', texto: 'Deslize o transdutor e veja o corte ao vivo.', icone: 'ultrassom', assinante: true, novo: 'Novo', chaves: 'ultrassom ultrassonografia ecografia eco usg sonoanatomia transdutor doppler infiltracao bloqueio agulha manguito tendao graf fast obstetricia' },
      { destino: '/cronograma-mao', rotulo: 'Cronograma da Mão', texto: 'Prepare-se para ingresso e título em Cirurgia da Mão.', icone: 'cronograma-mao', assinante: true, chaves: 'cirurgia da mao plano estudo sbcm simao ingresso titulo residencia data da prova' },
      // Calculadoras do Ped (21/12/2026): em teste até a revisão da pediatra; o aviso fica na própria página.
      { destino: '/calculadoras', rotulo: 'Calculadoras', texto: 'Escores, regras e contas do plantão.', icone: 'temas', novo: 'Em teste', chaves: 'calculadora calculadoras escore conta apgar holliday segar hidratacao imc superficie corporal pecarn westley silverman phoenix sepse pressao arterial crescimento peso estatura glicose tig' },
      { destino: '/temas-que-mais-caem', rotulo: 'Temas que mais caem', texto: 'Veja os assuntos mais cobrados por prova.', icone: 'temas', assinante: true, chaves: 'incidencia mais cobrado o que cai assuntos prova' },
      { destino: '/flashcards/cripta', rotulo: 'Torneio de Flashcards', texto: 'Aprenda com flashcards em formato de jogo.', icone: 'torneio', chaves: 'cripta jogo cartas torneio' },
      // Blog (Tales, 09/11/2026): páginas estáticas em public/blog/, abertas a todos e no sitemap.
      { destino: '/blog/', rotulo: 'Blog Ped Questões', texto: 'Como estudar por questões e dicas para o R1.', icone: 'blog', novo: 'Novo', chaves: 'blog artigos como estudar questoes estudo ativo metodo r1 r2 residencia curso pediatria dicas' },
    ],
  },
  {
    id: 'competir', titulo: 'Competir',
    itens: [
      { destino: '/simulado-nacional', rotulo: 'Simulado Nacional', texto: 'Teste seus conhecimentos em um simulado nacional.', icone: 'simulado', assinante: true, chaves: 'prova simulado nota posicao nacional' },
      { destino: '/ranking', rotulo: 'Ranking', texto: 'Acompanhe sua posição e evolução.', icone: 'ranking', chaves: 'posicao classificacao pontos missoes' },
      { destino: '/ligas', rotulo: 'Liga da Residência', texto: 'Participe da competição entre serviços.', icone: 'liga', assinante: true, chaves: 'liga servico residencia equipe' },
      { destino: '/conquistas', rotulo: 'Conquistas', texto: 'Explore seus emblemas e recompensas.', icone: 'conquistas', chaves: 'emblemas medalhas trofeus vitrine inventario' },
      { destino: '/bichos', rotulo: 'Sala dos bichos', texto: 'Conheça o esqueleto, o gato e a coruja.', icone: 'conquistas', novo: 'Novo', chaves: 'mascote mascotes gato coruja esqueleto album raridades bichos personagens' },
    ],
  },
  {
    id: 'acompanhar', titulo: 'Acompanhar',
    itens: [
      { destino: '/dados', rotulo: 'Seu desempenho', texto: 'Analise seus acertos e pontos de melhoria.', icone: 'desempenho', chaves: 'estatistica acerto desempenho grafico evolucao' },
      { destino: '/erros', rotulo: 'Caderno de erros', texto: 'Revisite as questões que você errou.', icone: 'erros', chaves: 'errei erradas erros' },
      { destino: '/favoritas', rotulo: 'Favoritas', texto: 'Acesse suas questões marcadas.', icone: 'favoritas', chaves: 'estrela salvas marcadas' },
      // O relatório chega por e-mail todo dia 1º (assinantes); a página da conta mostra a escolha de receber.
      { destino: '/conta/assinatura?relatorio', rotulo: 'Relatório do mês', texto: 'Consulte sua evolução mensal.', icone: 'relatorio', assinante: true, chaves: 'relatorio mensal evolucao mes email' },
    ],
  },
]

/** Os grupos do menu, sem os recursos desligados e sem grupo vazio. */
export const GRUPOS: Grupo[] = TODOS_OS_GRUPOS
  .map((g) => ({ ...g, itens: ligadas(g.itens).map((p) => (p.destino.startsWith('/conta/assinatura?relatorio') ? { ...p, destino: '/conta' } : p)) }))
  .filter((g) => g.itens.length > 0)

/** Conta e ajuda (montado na hora: depende de haver conta, assinatura e administrador). */
export function grupoConta(o: { contas: boolean; logado: boolean; premium: boolean; administrador: boolean }): Grupo {
  // Indique e ganhe abre a coluna (Tales, 10/11/2026): no fim dela, ficava abaixo da dobra do menu.
  const todos: Pagina[] = [{ destino: '/indicar', rotulo: 'Indique e ganhe', texto: 'Chame um amigo: 7 dias de tudo para os dois.', icone: 'indicar', chaves: 'indicar convidar amigo colega ganhar' }]
  const itens = todos
  if (o.contas) itens.push(o.logado
    ? { destino: '/conta', rotulo: 'Minha conta', texto: 'Perfil, preferências e informações pessoais.', icone: 'conta', chaves: 'perfil login senha preferencias' }
    : { destino: '/conta?modo=entrar', rotulo: 'Entrar ou criar conta', texto: 'Guarde o progresso em qualquer aparelho.', icone: 'entrar', chaves: 'login entrar cadastro criar conta senha' })
  itens.push(o.premium
    ? { destino: '/conta/assinatura', rotulo: 'Minha assinatura', texto: 'Consulte plano, renovação e pagamentos.', icone: 'assinatura', chaves: 'assinatura plano renovacao pagamento cartao pix' }
    : { destino: '/assinatura', rotulo: 'Planos e assinatura', texto: 'Cronograma, Simulado Nacional e o Atlas completo.', icone: 'assinatura', chaves: 'assinar preco pagar pix cartao plano planos' })
  itens.push(
    { destino: '/contato', rotulo: 'Suporte e contato', texto: 'Envie dúvidas, sugestões e problemas.', icone: 'suporte', chaves: 'ajuda suporte duvida problema contato' },
    { destino: '/sobre', rotulo: 'O projeto', texto: `Conheça a história e a proposta do ${ESPECIALIDADE.nome}.`, icone: 'projeto', chaves: 'sobre historia quem faz' },
  )
  // Só aparece para quem o servidor confirma como administrador (eh_administrador); a página e os dados do painel
  // continuam protegidos no servidor (exigir_administrador), não só escondidos aqui.
  if (o.administrador) itens.push({ destino: '/admin', rotulo: 'Painel do administrador', texto: 'Gestão da plataforma.', icone: 'admin', chaves: 'admin administrador gestao painel' })
  return { id: 'conta', titulo: 'Conta e ajuda', itens: ligadas(itens) }
}

/** Páginas que não estão no menu, mas que a busca deve achar. */
export const SO_NA_BUSCA: Pagina[] = ligadas([
  { destino: '/flashcards/biblioteca', rotulo: 'Estudar flashcards', texto: 'Direto para a Biblioteca: revisão calma, sem jogo.', icone: 'flashcards', chaves: 'flashcards biblioteca estudar calma' },
  { destino: '/resumos/frases', rotulo: 'Frases que caem', texto: 'Uma frase por assunto, dos comentários das questões de prova.', icone: 'resumos', chaves: 'resumao frases na prova vespera' },
  { destino: '/resumos/caderno', rotulo: 'Meu caderno de estudo', texto: 'Seus destaques e notas dos resumos.', icone: 'resumos', chaves: 'marcacoes notas grifos destaques caderno' },
])
