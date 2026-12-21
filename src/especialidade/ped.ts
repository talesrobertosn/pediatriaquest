import type { Especialidade } from './tipos'

/**
 * Ped Questões: a identidade do site de pediatria.
 *
 * Regras deste arquivo: nada de data de prova, preço ou número de questões que não tenha sido conferido.
 * O que ainda não existe fica desligado em `recursos`, não prometido em texto.
 */
export const PED: Especialidade = {
  id: 'ped',
  nome: 'Ped Questões',
  nomePartes: ['Ped', 'Questões'],
  area: 'pediatria',
  profissional: 'pediatra',
  descricao:
    'Banco de questões de pediatria em preparação: provas anteriores organizadas por assunto, com comentário em cada alternativa e revisão no dia certo.',
  url: 'https://pedquestoes.com.br/',
  dominio: 'pedquestoes.com.br',
  autor: 'Tales',
  // Decisão do Tales: o Ped herda o contato do Orto até existir um endereço próprio.
  contato: 'talesroberto23@gmail.com',
  instagram: 'https://www.instagram.com/pedquestoes',
  instagramUsuario: 'pedquestoes',
  prefixoArmazenamento: 'pedquestoes:',
  rotuloSimulados: 'Ped Questões Simulados',
  tituloInicio: 'Ped Questões: banco de questões de pediatria',
  tituloProjeto: 'questões de pediatria comentadas',
  fraseRodape: 'Questões comentadas de pediatria, para a prova de título e para a residência.',
  comunidade: 'para a comunidade de pediatria',
  acervoEmPreparo: {
    titulo: 'As questões de pediatria ainda estão sendo preparadas',
    texto: 'Cada questão entra no ar depois de conferida, uma a uma. Assim que o primeiro assunto for publicado, ele aparece aqui.',
  },
  // A categoria `base` é a que entra no treino padrão e no cronograma (no Ped, a prova de título).
  provas: [
    {
      id: 'base', rotulo: 'Pediatria (TEP)', curto: 'TEP',
      descricao: 'Título de Especialista em Pediatria.',
      banca: 'Sociedade Brasileira de Pediatria (SBP)',
    },
    { id: 'neonatologia', rotulo: 'Neonatologia', curto: 'Neonatologia', descricao: 'Prova de título em Neonatologia.' },
    { id: 'utip', rotulo: 'Medicina Intensiva Pediátrica', curto: 'Intensiva pediátrica', descricao: 'Prova de título em Medicina Intensiva Pediátrica.' },
    { id: 'emergencia', rotulo: 'Emergência Pediátrica', curto: 'Emergência', descricao: 'Prova de título em Emergência Pediátrica.' },
    { id: 'residencia', rotulo: 'Residência com pré-requisito em pediatria', curto: 'Residência', descricao: 'Provas de residência que exigem pediatria como pré-requisito.' },
  ],
  // Cores por grande área (docs do Ped, Parte 4): etiquetas, lombadas dos resumos e gráficos.
  // São fundos; o texto por cima é sempre ameixa (#3B2A3A), que passa de 4,5:1 em todas.
  areas: [
    { slug: 'neonatologia', nome: 'Neonatologia', cor: '#FFB3C7' },
    { slug: 'infectologia', nome: 'Infectologia', cor: '#B5E36B' },
    { slug: 'respiratorio', nome: 'Respiratório', cor: '#6EC1FF' },
    { slug: 'crescimento-nutricao', nome: 'Crescimento e nutrição', cor: '#FF9F7A' },
    { slug: 'imunizacoes', nome: 'Imunizações', cor: '#FFD24D' },
    { slug: 'emergencia', nome: 'Emergência', cor: '#E5484D' },
    { slug: 'adolescencia', nome: 'Adolescência', cor: '#B79CFF' },
    { slug: 'cardio', nome: 'Cardio', cor: '#E0607E' },
    { slug: 'gastro', nome: 'Gastro', cor: '#FFA552' },
    { slug: 'neuro', nome: 'Neuro', cor: '#8E6CF0' },
    { slug: 'hemato-onco', nome: 'Hemato-onco', cor: '#B0435E' },
    { slug: 'endocrino', nome: 'Endócrino', cor: '#D99A4E' },
    { slug: 'nefro', nome: 'Nefro', cor: '#55C7E0' },
  ],
  corDemaisAreas: '#C9BFB5',
  recursos: {
    // Só existem no Orto.
    planejador: false,
    atlas3d: false,
    ultrassom: false,
    classificacoes: false,
    videoaulas: false,
    shorts: false,
    eventosSazonais: false,
    chatgpt: false,
    blog: false,
    cronogramaMao: false,
    salaDosBichos: false,
    // Genéricos, mas com conteúdo, arte ou servidor que o Ped ainda não tem (Fase 2).
    flashcards: false,
    conquistas: false,
    simuladoNacional: false,
    ligas: false,
    indicacao: false,
    paginasEstaticas: false,
    // Pagamento e administração: desligados nesta fase.
    planos: false,
    admin: false,
    // Os personagens do Ped (Pepê, Gigi, Tatá) chegam depois; até lá, nenhuma arte do Orto aparece.
    artePixel: false,
    // Calculadoras (nucleo/): no ar em versão de teste, com aviso fixo, até a revisão da pediatra.
    calculadoras: true,
  },
}
