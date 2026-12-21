/**
 * Formato do arquivo de especialidade (docs do Ped, Parte 3, seção 3.2).
 *
 * Tudo o que é identidade de um site (nome, endereço, provas, grandes áreas, textos da casca e a lista de
 * recursos ligados) mora num arquivo só, `ped.ts` hoje e `orto.ts` quando os dois saírem do mesmo código.
 * O resto do site lê daqui e nunca escreve o nome de uma especialidade.
 */

/** Recursos que podem ser ligados ou desligados por especialidade. Desligado: some dos menus e a rota vira 404. */
export type Recurso =
  /** Planejador cirúrgico (src/planejador): só no Orto. */
  | 'planejador'
  /** Atlas Ortopédico 3D (#/atlas). */
  | 'atlas3d'
  /** Simulador de ultrassom (#/ultrassom). */
  | 'ultrassom'
  /** Classificações ortopédicas (#/classificacoes). */
  | 'classificacoes'
  /** Videoteca e avisos de vídeo novo (#/videos). */
  | 'videoaulas'
  /** Shorts (#/shorts). */
  | 'shorts'
  /** Enfeites de Natal e encontros sazonais (src/natal, src/eventos). */
  | 'eventosSazonais'
  /** Conectar o ChatGPT e a bolinha do ChatGPT. */
  | 'chatgpt'
  /** Blog estático (public/blog). */
  | 'blog'
  /** Cronograma de Cirurgia da Mão (#/cronograma-mao). */
  | 'cronogramaMao'
  /** Sala dos bichos (#/bichos): os mascotes do Orto. */
  | 'salaDosBichos'
  /** Flashcards e o jogo (#/flashcards). */
  | 'flashcards'
  /** Conquistas e emblemas (#/conquistas). */
  | 'conquistas'
  /** Simulado Nacional (#/simulado-nacional). */
  | 'simuladoNacional'
  /** Liga da residência (#/ligas). */
  | 'ligas'
  /** Indique e ganhe (#/indicar, #/convite). */
  | 'indicacao'
  /** Página de planos, convites para assinar e tudo o que leva a pagamento. */
  | 'planos'
  /** Painel do administrador (#/admin). */
  | 'admin'
  /** Páginas estáticas geradas do acervo (questoes/, guias/), ligadas no rodapé. */
  | 'paginasEstaticas'
  /** Arte em pixel do Orto (public/pixel, public/mascote): cenários, bichos e ícones do menu. */
  | 'artePixel'
  /** Calculadoras do Ped (#/calculadoras): escores, regras e contas do nucleo/. */
  | 'calculadoras'

/** Uma categoria de prova do acervo (campo `ar` do índice; `base` é a que entra no treino padrão). */
export interface ProvaDaEspecialidade {
  id: string
  /** Como aparece nos filtros e listas. */
  rotulo: string
  /** Nome curto, para chips. */
  curto: string
  /** Uma linha sobre a prova, sem data nem número inventado. */
  descricao: string
  /** Quem aplica a prova, quando se aplica. */
  banca?: string
}

/** Uma grande área do conteúdo (tema do acervo), com a cor das etiquetas e dos gráficos. */
export interface GrandeArea {
  slug: string
  nome: string
  cor: string
}

export interface Especialidade {
  id: 'ped' | 'orto'
  /** Nome do site, como aparece no cabeçalho e nos títulos. */
  nome: string
  /** As duas palavras do logotipo (a primeira em negrito). */
  nomePartes: readonly [string, string]
  /** A área médica, em minúsculas, para frases ("questões de pediatria"). */
  area: string
  /** Quem já tem o título, em minúsculas, para rótulos do perfil ("pediatra"). */
  profissional: string
  descricao: string
  /** Endereço público, com a barra no fim. */
  url: string
  /** Domínio sem protocolo, para o rodapé. */
  dominio: string
  autor: string
  contato: string
  instagram: string
  instagramUsuario: string
  /** Prefixo das chaves gravadas no navegador (localStorage e sessionStorage). */
  prefixoArmazenamento: string
  /** Etiqueta das questões autorais no padrão de uma prova. */
  rotuloSimulados: string
  /** Título da aba na página inicial. */
  tituloInicio: string
  /** Complemento do título da página do projeto. */
  tituloProjeto: string
  /** Linha do rodapé, abaixo do logotipo. */
  fraseRodape: string
  /** "Feito por X, para ..." */
  comunidade: string
  /** Estado vazio enquanto o acervo não chega. */
  acervoEmPreparo: { titulo: string; texto: string }
  provas: readonly ProvaDaEspecialidade[]
  areas: readonly GrandeArea[]
  /** Cor das áreas que não estão na lista. */
  corDemaisAreas: string
  recursos: Readonly<Record<Recurso, boolean>>
}
