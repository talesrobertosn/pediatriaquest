# Mapa Orto x Ped: o que o Orto Questões tem e o que falta no Ped

Feito em 21/12/2026, lendo o código desta pasta (`ped-base-orto`) e as ideias do Ped em
`pediatriaquest/ideias/brainstorm/` (partes 2, 3, 5, 7 e 12 a 14).

Como ler: o estado de cada recurso foi tirado do código (rotas em `src/App.tsx`, flags em
`src/especialidade/ped.ts`, portões em `src/ped/AcervoEmPreparo.tsx` e `src/componentes/ExigeConta.tsx`).
Não conferi tela por tela no navegador. Onde o brainstorm propõe algo que ainda não existe no código, está
marcado como "ideia", não como recurso.

## Resumo em cinco linhas

1. O código do Orto veio inteiro. O Ped hoje mostra a casca (inicial própria, O projeto, termos, contato) e
   esconde 20 recursos por flag.
2. Quase tudo que está "ligado" depende de questões: com `public/acervo/indice.json` vazio, o `PortaoAcervo`
   troca a página pelo aviso "em preparo". O primeiro lote de questões destrava de uma vez treino, revisão,
   caderno de erros, favoritas e desempenho.
3. Sem banco de dados (Supabase) não há conta, sincronia, ranking, cronograma, limite grátis, pagamento,
   e-mails nem painel. Não existe `.env.local`; o site roda sem contas de propósito
   (`src/conta/supabase.ts`).
4. Faltam nesta cópia as pastas de conteúdo e operação do Orto: `conteudo/`, `public/imagens/`,
   `public/biblioteca/`, `public/flashcards/`, `public/classificacoes/`, `public/blog/`, `.github/` e os
   documentos citados no `CLAUDE.md` (em `docs/` só há `DIRECAO-DE-ARTE.md`).
5. O maior trabalho não é ligar flags: é conteúdo (questões comentadas e revisadas), arte da Turma e tirar a
   ortopedia que ainda está dentro de tipos, regras e SQL (seção 5).

## 1. Funcionalidades do Orto e o estado de cada uma no Ped

Legenda do estado:

- **Funciona**: a rota abre e faz o que promete hoje.
- **Vazio**: a rota está ligada, mas o `PortaoAcervo` mostra "em preparo" porque não há questões.
- **Sem servidor**: a rota está ligada, mas precisa do Supabase para fazer algo.
- **Flag**: desligado em `src/especialidade/ped.ts` (a rota responde "página não encontrada" e some do menu).
- **N/A**: não se aplica à pediatria.

Dependências: C = conteúdo, A = arte, B = banco de dados, P = pagamento, D = decisão do dono.
Tamanho: P (dias de agente), M (uma a duas semanas), G (mais que isso, ou depende de produção contínua).

### 1.1 Estudo por questões

| Recurso | O que faz | Onde está | Estado no Ped | Depende de | Tam. | Equivalente pediátrico |
|---|---|---|---|---|---|---|
| Treinar (montar sessão) | Monta a sessão com filtros e mostra quantas questões entram | `src/paginas/Treinar.tsx`, `src/dados/acervo.ts` | Vazio | C; tirar ortopedia dos filtros (seção 5) | M | Mesmo recurso, com provas e áreas do Ped |
| Filtros | Categoria de prova, tema, assunto, prova, ano, dificuldade, com imagem, com comentário, só simulados, anuladas, situação (não respondidas, erradas, favoritas, revisar hoje, "a turma erra"), busca | `src/dados/tipos.ts` (`Filtros`, `Area`, `Situacao`), `SeletorArvore.tsx`, `SeletorMultiplo.tsx` | Vazio | C; `Area` é fixa em ortopedia; filtros de turma pedem B e assinatura | M | Mesmo recurso |
| Sessão (responder) | Uma questão por vez, riscar alternativa, confiança (seguro, dúvida, chute), comentário por alternativa, notas, relatar erro, avaliar comentário | `src/paginas/Sessao.tsx`, `CartaoQuestao.tsx`, `NotasQuestao.tsx`, `RelatarErro.tsx`, `AvaliarComentario.tsx` | Vazio | C; relato e avaliação pedem B | P | Mesmo recurso. Ideia do brainstorm: modo discursivo do TEP (não existe no código, salvo o tipo `dissertativa` autoavaliada) |
| Resumo da sessão | Resultado, erros, mapa das questões, fim de sessão | `src/paginas/Resumo.tsx`, `ModalFimSessao.tsx`, `MapaQuestoes.tsx` | Vazio | C | P | Mesmo recurso |
| Questão avulsa | Abre uma questão pelo id (destino das páginas do Google) | `src/paginas/QuestaoDireta.tsx` | Vazio | C | P | Mesmo recurso |
| Modo prova (simulado próprio) | Gabarito guardado até o fim e relógio | `EstadoSessao.simulado` em `src/dados/tipos.ts`, `Sessao.tsx` | Vazio | C | P | Mesmo recurso |
| Simulado Nacional | Edição mensal com inscrição, permutação das alternativas, correção no servidor, ranking e resultado | `src/paginas/SimuladoNacional.tsx`, `src/dados/simuladoNacional.ts`, SQL `sn_*` | Flag `simuladoNacional` | C (acervo grande), B, P (é de assinante), D | G | Simulado no formato do TEP (ideia: objetivas mais casos discursivos) |
| Revisão espaçada | Agenda cada questão respondida para o dia certo, com metas e calendário | `src/paginas/Revisao.tsx`, `RevisaoCalendario.tsx`, `src/estado/revisao.ts`, `planoRevisao.ts`, `src/componentes/revisao/` | Vazio | C | P | Mesmo recurso |
| Caderno de erros | Lista e treina o que foi errado | `src/paginas/CadernoErros.tsx` | Vazio | C | P | Mesmo recurso |
| Favoritas | Questões marcadas | `src/paginas/Favoritas.tsx` | Vazio | C | P | Mesmo recurso |
| Desempenho | Nota estimada, evolução, assuntos, retenção, calendário de calor, backup | `src/paginas/Desempenho.tsx`, `src/componentes/desempenho/`, `DesempenhoDetalhado.tsx`, `BackupProgresso.tsx` (rota `#/dados`) | Vazio | C; nota estimada usa `src/dados/incidencia.json`, que é do Orto | M | Nota estimada no TEP |
| Progresso dos comentários | Série de quantas questões já têm comentário | `src/paginas/Progresso.tsx`, `public/acervo/progresso.json` | Vazio | C | P | Mesmo recurso |
| Temas que mais caem | Incidência por área e assunto, por prova | `src/paginas/TemasQueMaisCaem.tsx`, `RankingModalidade.tsx`, `src/dados/incidencia.json`, `modalidades.ts` | Vazio (e com dados do Orto embutidos) | C (incidência do TEP), P (é de assinante) | M | Incidência do TEP |
| Pomodoro | Relógio de foco e pausa dentro da sessão | `src/componentes/PomodoroSessao.tsx`, `src/util/pomodoro.ts` | Vazio (vive dentro da sessão) | C | P | Mesmo recurso |
| Sequência de dias e questão do dia | Meta diária, chama da sequência, questão do dia | `src/estado/streak.ts`, `CartaoStreak.tsx`, `questaoDoDia.ts`, `CartaoQuestaoDoDia.tsx` | Vazio; a arte da chama é do Orto e está apagada | C, A | P | Mesmo recurso |
| Shorts | Feed vertical de questões com imagem, com cota por dia e corações | `src/paginas/Shorts.tsx`, `src/shorts/`, SQL `shorts_*` | Flag `shorts` | C (questões com imagem), B | M | Casos com foto clínica (ideia do brainstorm) |

### 1.2 Ferramentas de estudo

| Recurso | O que faz | Onde está | Estado no Ped | Depende de | Tam. | Equivalente pediátrico |
|---|---|---|---|---|---|---|
| Cronograma | Plano dia a dia até a prova, com ajustes, calendário, exportar para agenda e mini simulados | `src/paginas/PlanoEstudo.tsx`, `Cronograma*.tsx`, `AgendaCronograma.tsx`, `src/dados/planoEstudo.ts`, SQL `planos_estudo` | Vazio; além disso é de assinante e grava no servidor | C, B, P, D (data da prova: hoje é `DATA_TEOT` em `src/dados/calendarioProvas.ts`) | G | Cronograma do TEP |
| Cronograma da Mão | Segundo cronograma, para Cirurgia da Mão | `src/paginas/CronogramaMao.tsx`, `src/dados/cronogramaMao.ts` | Flag `cronogramaMao` | D | M | Cronograma por prova (Neonatologia, Intensiva, Emergência): decidir |
| Biblioteca de resumos | Leitor de capítulos com marcações, notas, caderno, busca e ligação com as questões | `src/paginas/Resumos.tsx`, `LeitorResumo.tsx`, `src/biblioteca/`, SQL `biblioteca_catalogo` | Vazio | C (resumos), A (cenário do salão é do Orto) | G (produção) | Resumos por diretriz e por capítulo |
| Frases que caem (antigo Resumão) | Uma frase por assunto, tirada dos comentários | `src/paginas/Resumao.tsx`, `src/dados/resumao.ts`, `public/acervo/resumao.json` | Vazio | C | P (o gerador existe: `scripts/gerar_resumao.py`) | Mesmo recurso |
| Flashcards (central e estudo) | Cartas com lacuna geradas das questões, estudo calmo com revisão espaçada | `src/paginas/Flashcards.tsx`, `CentralFlashcards.tsx`, `src/flashcards/` | Flag `flashcards` | C (fábrica precisa de comentários), B (progresso e limite), A | G | Mesmo recurso |
| Torneio de Flashcards (Cripta, Torre) | Jogo com batalha, corridas, ranking por dificuldade | `src/paginas/FlashcardsJogo.tsx`, `RankingCripta.tsx`, `src/flashcards/motor/`, `efeitos/`, SQL `flashcards_corridas` | Flag `flashcards` | A (o jogo é todo arte e som do Orto), B, D | G | Jogo novo, sem monstros (ideia do brainstorm). Decidir |
| Classificações | 143 fichas: tipos lado a lado, comparação entre livros, "monte a conduta", teste, medidor por ângulo | `src/paginas/Classificacoes.tsx`, `src/classificacoes/`, SQL `classificacoes_vistas` | Flag `classificacoes` | C, D | G | Escalas e escores (Apgar, Glasgow pediátrico, Silverman e afins). O formato da ficha serve; o conteúdo é todo novo |
| Atlas 3D | Esqueleto em 3D com ossos, fraturas e questões ligadas | `src/atlas3d/`, `QuadroAtlas.tsx` | Flag `atlas3d` | A, C, D | G | Decidir. Fora do lançamento no brainstorm |
| Ultrassom | Simulador com transdutor e corte ao vivo por região | `src/ultrassom/`, `src/paginas/UltrassomHub.tsx` | Flag `ultrassom` | D | G | Decidir. O código já tem quadril do bebê e obstetrícia; fora do lançamento no brainstorm |
| Planejador cirúrgico | Planejamento em radiografia (app separado) | `src/planejador/`, `planejador/`, `vite.planejador.config.ts` | Flag `planejador`; fora do build | Nenhuma | Nenhum | N/A |
| Videoaulas | Videoteca do YouTube com capítulos, questões por capítulo, legenda, progresso e "Avise-me" | `src/paginas/Videoaulas.tsx`, `src/videoaulas/`, SQL `videos_*` | Flag `videoaulas` | C (vídeos gravados), B, D | G | Mesmo recurso. Os 33 arquivos em `src/videoaulas/dados/` são de ortopedia e precisam sair |
| Blog | Páginas estáticas em `public/blog/` | Só o link no menu (`src/componentes/portal/rotas.ts`); a pasta não veio | Flag `blog` | C, D | M | Mesmo recurso |
| ChatGPT | Servidor para o ChatGPT buscar questões com a conta do aluno, e a bolinha de atalho | `supabase/functions/chatgpt/`, `src/paginas/ConectarChatGPT.tsx`, `BolinhaChatGPT.tsx` | Flag `chatgpt` | B, C, D | M | Mesmo recurso |

### 1.3 Jogo, comunidade e eventos

| Recurso | O que faz | Onde está | Estado no Ped | Depende de | Tam. | Equivalente pediátrico |
|---|---|---|---|---|---|---|
| Ranking | Posição por questões diferentes respondidas, geral e 7 dias, com movimento | `src/paginas/Ranking.tsx`, `src/componentes/cem/`, SQL `ranking_*` | Sem servidor (a rota não tem flag; sem Supabase mostra aviso) | B, A (escadaria e cavaleiros são do Orto) | M | Mesmo recurso, com arte nova |
| Ligas da residência | Liga privada por serviço, com placar | `src/paginas/Ligas.tsx`, SQL `ligas`, `ligas_membros` | Flag `ligas` | B, P (é de assinante) | P | Ligas por residência de pediatria |
| Conquistas e emblemas | Cerca de 290 emblemas, vitrine de 3, avisos de expectativa e comemoração | `src/estado/conquistas.ts`, `src/conquistas/`, `Medalha.tsx`, `Inventario.tsx`, `public/emblemas/` (293 imagens do Orto) | Flag `conquistas` | A (emblemas novos), B, D (nomes) | G | Mesma mecânica, nomes e arte de pediatria |
| Sala dos bichos | Álbum dos mascotes do Orto | `src/paginas/Bichos.tsx`, `src/componentes/mascote/` | Flag `salaDosBichos` | A | M | A Turma (Pepê, Gigi, Tatá) |
| Eventos sazonais | Encontros com personagens, conquistas do dia, Natal | `src/eventos/`, `src/natal/` | Flag `eventosSazonais` | A, D | M | Datas da pediatria (ideia do brainstorm) |
| Indique e ganhe | Código de convite, dias de cortesia para os dois | `src/paginas/Indicar.tsx`, `src/conta/indicacao.ts`, SQL `indicacoes*` | Flag `indicacao` | B, P, D (regra do prêmio) | P | Mesmo recurso |

### 1.4 Conta, planos e operação

| Recurso | O que faz | Onde está | Estado no Ped | Depende de | Tam. | Equivalente pediátrico |
|---|---|---|---|---|---|---|
| Conta e perfil | Entrar, criar conta, Google, recuperar senha, passaporte de estudos, completar perfil, excluir conta | `src/paginas/Conta.tsx`, `src/conta/`, `ModalEntrar.tsx`, `CompletarPerfil.tsx`, função `excluir-conta` | Sem servidor | B, D (perfil: etapa, serviço, provas); `src/conta/perfilEstudo.ts` é de ortopedia | M | Perfil pediátrico |
| Sincronia entre aparelhos | Progresso por item com versão, leitura incremental, um aparelho ativo | `src/conta/sincronizacao.ts`, `sessaoSync.ts`, `aparelho.ts`, `IndicadorSincronia.tsx`, SQL `progresso_usuario`, `sessoes_aparelho` | Sem servidor (o progresso fica só no navegador) | B | P | Mesmo recurso |
| Limite grátis | Número de questões novas por 24 horas, autorizado no servidor | `src/estado/limiteDiario.ts`, `LimiteRespostas.tsx`, SQL `autorizar_resposta`, `janela_gratis` | Desligado (`VITE_LIMITES_HABILITADOS`) | B, D (o número) | P | Mesmo recurso |
| Planos e pagamento | Página de planos, cartão recorrente e Pix pelo Mercado Pago, recibos, cancelamento, garantia, preço antigo guardado | `src/paginas/Assinatura.tsx`, `DetalhesAssinatura.tsx`, `CondicoesAssinatura.tsx`, `src/dados/planos.ts`, funções `criar-checkout`, `criar-pix`, `webhook-mercado-pago`, `gerenciar-plano` | Flag `planos` | B, P, D (preços, pessoa jurídica, textos) | G | Mesmo recurso |
| Cofre de conteúdo | Questões, comentários, resumos e flashcards saem do banco com cota por conta, e não como arquivo público | `src/dados/cofre.ts`, `vite.config.ts` (`CAMINHOS_PROTEGIDOS`), `scripts/conteudo/sincronizar.mjs`, esquema `conteudo` | Desligado (`VITE_CONTEUDO_PROTEGIDO`) | B, C | M | Mesmo recurso |
| Painel do administrador | Pessoas, crescimento, receita, cobranças, triagem de relatos, editor de questões com imagem, simulados, e-mails, ajustes, segurança, exportar | `src/admin/` (cerca de 30 módulos em `src/admin/modulos/`), `src/paginas/AdminAssinaturas.tsx` | Flag `admin` | B (quase tudo é função `*_admin`) | M para ligar; G para a fila "Para a pediatra" (ideia, não existe) | Mesmo recurso |
| E-mails automáticos | Cartas de marco, lembretes, relatório mensal e quinzenal, campanhas diárias, renovação de Pix, central com fila | funções `enviar-email` e `hub-emails`, `supabase/functions/_shared/cartas*.ts`, `hub-regras.ts`, `src/paginas/Emails.tsx`, SQL `email_*` | Flag `admin` (rota `#/emails`); nada enviado | B, D (domínio de e-mail, remetente, tom); os textos citam TEOT e ortopedia | G | Mesmo recurso, textos novos |
| Suporte e contato | Formulário com motivo e até 3 imagens, enviado por e-mail | `src/paginas/Contato.tsx`, função `suporte` | Funciona como página; o envio precisa do servidor | B, D (endereço de contato) | P | Mesmo recurso |
| Avisos do site | Faixa de aviso no topo, cookies, termos atualizados, armazenamento cheio | `AvisoSite.tsx`, `AvisoCookies.tsx`, `AvisoTermos.tsx`, `AvisoArmazenamento.tsx`, SQL `avisos_site` | Funciona no navegador; a faixa pede B | B | P | Mesmo recurso |
| Termos, condições, direitos autorais | Textos jurídicos e aceite com versão | `src/paginas/Termos.tsx`, `CondicoesAssinatura.tsx`, `DireitosAutorais.tsx`, `src/estado/termos.ts` | Funciona, mas o texto ainda cita ortopedia (5 menções em `Termos.tsx`) | D (revisão jurídica) | P | Texto novo |
| Inicial | Vitrine sem conta e painel do dia com conta | `src/ped/InicioPed.tsx` (Ped) e `src/paginas/Inicio.tsx` (Orto, chamada quando houver acervo) | Funciona (versão do Ped) | A, C | M | Quarto da Turma (`docs/DIRECAO-DE-ARTE.md`) |
| O projeto | Página sobre o site | `src/ped/SobrePed.tsx` | Funciona | D (texto final) | P | Mesmo recurso |
| Menu e busca | Catálogo do menu, busca de páginas, atalhos | `src/componentes/portal/`, `MenuGeral.tsx`, `Cabecalho.tsx`, `Rodape.tsx` | Funciona; ícones em pixel apagados | A | P | Mesmo recurso |
| PWA e uso com rede ruim | Instalar como aplicativo, cache do acervo e das artes, aviso de versão nova | `public/sw.js`, `public/manifest.webmanifest`, `src/util/instalacao.ts`, `novaVersao.ts` | Funciona (manifesto e ícones já são do Ped) | Nenhuma | Nenhum | Mesmo recurso |
| SEO | Páginas estáticas por assunto e por questão, guias, sitemap, páginas de destino | `scripts/gerar_paginas_seo.py`, `gerar_guias_seo.py`, `gerar_sitemap.py`, `textos_seo.py` e vizinhos | Flag `paginasEstaticas`; `public/robots.txt` bloqueia tudo | C, D (abrir aos buscadores) | M | Mesmo recurso; os textos dos geradores são de ortopedia |
| Integrações | Supabase, Mercado Pago, Resend (e-mail), login Google, pixel da Meta, pixel da OpenAI, YouTube, ChatGPT | `src/conta/google.ts`, `VITE_META_PIXEL_ID` e `VITE_OPENAI_PIXEL_ID`, `src/videoaulas/PlayerYoutube.tsx` | Nenhuma ligada | D (contas), B | M | Mesmas |
| Publicação | No Orto, GitHub Actions publica e sincroniza o cofre | A pasta `.github/` não veio nesta cópia | Não existe | D (onde hospedar, domínio já comprado) | M | Fluxo próprio do Ped |

### 1.5 Ideias do Ped que não existem no código do Orto

Estão no brainstorm (`02a`, `05c`, `05d`, `06`) e não entram na conta de "igual ao Orto": calculadoras,
emergência por peso, vacinas, curvas de crescimento, casos discursivos, modo plantão. Ficam depois da fila
da seção 4.

## 2. Banco de dados (Supabase): o que o Orto tem

Fonte: `supabase/migrations/` (107 arquivos), `supabase/functions/` (9 funções), `supabase/modelos-email/`,
`supabase/tests/`. Nada disso foi executado. Contagem por busca de texto nas migrações: 73 tabelas, 73
comandos de "enable row level security" e 288 nomes de função SQL diferentes (o brainstorm fala em cerca de 330, contando de outro jeito).

### 2.1 Tabelas por assunto

| Assunto | Tabelas | Funções principais |
|---|---|---|
| Conta e progresso | `progresso_usuario`, `perfis_publicos`, `sessoes_aparelho`, `visitas_usuario`, `feitos_diarios`, `conquistas_usuario`, `planos_estudo`, `classificacoes_vistas` | `sincronizar_progresso`, `ler_progresso_desde`, `apagar_progresso`, `registrar_aparelho`, `sinal_aparelho`, `obter_plano_estudo`, `salvar_plano_estudo`, `ajustar_opcoes_plano`, `registrar_feito`, `registrar_conquistas`, `meus_feitos` |
| Limite e acesso | `configuracao_comercial`, `configuracao_premium`, `contas_teste`, `consumo_diario`, `respostas_autorizadas`, `janela_gratis`, `acessos_cortesia` | `autorizar_resposta`, `obter_estado_conta`, `obter_acesso_premium`, `exigir_premium`, `obter_resumo_acesso` |
| Pagamento | `assinaturas` (e `privado.assinaturas`, legado), `eventos_pagamento`, `decisoes_eventos_pagamento`, `pedidos_pix`, `aceites_assinatura`, `reajuste_precos` | `confirmar_pagamento_pix`, `meus_recibos`, `meus_precos_antigos`, `tem_preco_antigo` |
| Indicação | `indicacoes`, `indicacoes_codigos` | `minha_indicacao`, `usar_convite`, `previa_convite`, `meus_amigos_indicados` |
| Ranking, turma e ligas | `ranking_cache`, `ranking_cache_estado`, `ranking_ocultos`, `ranking_posicoes_diarias`, `turma_estado`, `turma_estatisticas`, `ligas`, `ligas_membros` | `obter_ranking_com_movimento`, `obter_ranking_visitante`, `minha_posicao_ranking`, `atualizar_ranking_cache`, `definir_apelido_ranking`, `turma_acervo`, `criar_liga`, `entrar_liga`, `ranking_liga` |
| Simulados | `simulado_edicoes`, `simulado_itens`, `simulado_participacoes` (versão 1), `sn_edicoes`, `sn_itens`, `sn_inscricoes`, `sn_participacoes` (versão 2) | família `sn_*` (inscrever, iniciar, salvar, entregar, corrigir, ranking, resultado, e as de administrador) |
| Flashcards | `flashcards_progresso`, `flashcards_autorizados`, `flashcards_janela_gratis`, `flashcards_janela_cripta`, `flashcards_corridas`, `opinioes_flashcards` | `autorizar_flashcard`, `ler_progresso_flashcards`, `salvar_progresso_flashcards`, `iniciar_corrida_flashcards`, `ranking_cripta`, `faixas_flashcards` |
| Shorts | `shorts_respostas`, `shorts_coracoes`, `shorts_contagem`, `shorts_atividade` | `responder_short`, `saldo_shorts`, `alternar_coracao_short` |
| Qualidade do conteúdo | `relatos_erro`, `avaliacoes_comentario`, `questoes_edicoes`, `biblioteca_catalogo` | `relatar_erro_questao`, `salvar_edicao_questao`, `edicoes_questoes`, `registrar_catalogo_biblioteca` |
| Cofre (esquema `conteudo`) | `conteudo.itens`, `limites`, `config`, `consumo`, `consumo_dia`, `bloqueios`, `marcas`, `sincronizacoes` | `entregar_questoes`, `entregar_comentarios`, `entregar_capitulo`, `entregar_baralho`, `entregar_resumao`, `cofre_gravar`, `cofre_hashes` |
| E-mails | `preferencias_email`, `emails_enviados`, `configuracao_emails`, `email_rodadas`, `email_fila` | famílias `candidatos_*`, `destinatarios_*`, `hub_*`, `dados_carta*`, `definir_preferencias_email` |
| Administração | `administradores`, `admin_lidos`, `cache_admin`, `metas_comerciais`, `contas_fora_publico`, `anotacoes_negocio`, `avisos_site` | `eh_administrador`, `exigir_administrador`, e dezenas de `*_admin` (pessoas, funil, retenção, cobranças, relatos, simulados, uso do banco) |

### 2.2 Políticas e segurança

- Toda tabela tem RLS ligada. A regra geral é "cada pessoa lê e escreve só o que é dela" (por exemplo em
  `progresso_usuario`, `perfis_publicos`, `avaliacoes_comentario`, `flashcards_progresso`). Leituras de
  `assinaturas`, `consumo_diario`, `janela_gratis` e `respostas_autorizadas` são só da própria pessoa.
- Quase toda escrita passa por função `security definer`, não por tabela aberta.
- Armazenamento de arquivos: um balde público `questoes`, onde só administrador envia, altera e apaga
  (`202610050200_imagens_questoes_admin.sql`).
- Agendamentos (`cron.schedule` nas migrações): cache do ranking a cada 10 minutos, campanhas de e-mail
  diárias, processador da central de e-mails a cada minuto, mais os criados por nome dentro de funções.
  As migrações não trazem `create extension`: as extensões de agendamento e de chamada de rede precisam ser
  ligadas no painel do projeto novo antes de rodar o SQL.

### 2.3 Funções de servidor (Edge Functions)

| Função | Para que serve | Segredos que pede |
|---|---|---|
| `criar-checkout` | Assinatura recorrente no cartão | Mercado Pago, `APP_ORIGIN`, `PAGAMENTOS_HABILITADOS` |
| `criar-pix` | Cobrança por Pix | os mesmos |
| `webhook-mercado-pago` | Recebe os avisos de pagamento | `MERCADO_PAGO_WEBHOOK_SECRET` |
| `gerenciar-plano` | Cancelar, reembolsar, sincronizar cobrança | Mercado Pago |
| `enviar-email` | Cartas, lembretes, relatórios, descadastro | serviço de e-mail e segredo de assinatura |
| `hub-emails` | Central diária de e-mails por cenário | os mesmos |
| `suporte` | Formulário de contato com imagens | serviço de e-mail, endereço de destino |
| `excluir-conta` | Exclusão por autoatendimento | chave de serviço |
| `chatgpt` | Servidor para o ChatGPT | nenhuma chave de IA (usa a conta do aluno) |

Partes comuns em `supabase/functions/_shared/` (preços em centavos em `precos.ts`, textos das cartas em
`cartas*.ts`, regras da central em `hub-regras.ts`). Modelos do e-mail de cadastro e de senha em
`supabase/modelos-email/`.

### 2.4 O que o Ped precisa criar num projeto novo (inventário, nada executado)

1. Projeto Supabase próprio (nunca o do Orto), com as extensões de agendamento e de rede ligadas.
2. As 107 migrações, na ordem, depois de revisadas para a pediatria (seção 5.3). Em `supabase/colar-no-painel/`
   há as mesmas em partes prontas para colar.
3. O balde `questoes` (a migração `202610050200` cria).
4. Login por e-mail com confirmação, modelos de e-mail trocados, Google opcional.
5. Primeiro administrador na tabela `administradores`.
6. As 9 funções de servidor, com os segredos do Ped (lista de nomes em `.env.example`).
7. Valores iniciais das tabelas de configuração: `configuracao_comercial` (limite grátis),
   `configuracao_premium` (o que é de assinante), `configuracao_emails`, `conteudo.limites` e `conteudo.config`.
8. No site: `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. Sem elas o site segue sem contas.
9. Os testes SQL de `supabase/tests/` (biblioteca, exclusão de conta, limite, ranking) como conferência.

Ordem segura para ligar: contas e progresso, depois ranking, depois limite grátis, depois e-mails, por último
pagamento (`PAGAMENTOS_HABILITADOS` e `MERCADO_PAGO_INTEGRACAO_VALIDADA` ficam falsos até o teste completo).

## 3. Conteúdo: o que o site espera em `public/`

Hoje só existe `public/acervo/indice.json`, vazio. Tudo abaixo é gerado por scripts; ninguém escreve esses
arquivos à mão. A coluna "gerador" diz qual script do Orto produz o arquivo.

| Arquivo | Formato em poucas linhas | Tipo no código | Gerador |
|---|---|---|---|
| `acervo/indice.json` | `{versao, geradoEm, total, temas[{slug, nome, arquivo, total}], subtemas[], provas[], anos[], questoes[]}`. Cada questão do índice é leve: `id`, `t` (tema), `s` (assuntos), `p` (prova), `a` (ano), `d` (dificuldade), `img`, `an` (anulada), `c` (tem comentário), `sim` (autoral), `ar` (categoria de prova fora da base) | `Indice`, `ItemIndice` em `src/dados/tipos.ts` | `scripts/gerar_indice.py` |
| `acervo/temas/<slug>.json` | `{questoes: [Questao]}`. Questão: `id`, `tema`, `subtemas[]`, `prova`, `ano`, `dificuldade`, `enunciado`, `imagens[{arquivo, legenda, fonte}]`, `alternativas[{letra, texto}]`, `gabarito`, `anulada`, `revisado`, `referencias[]`, `origem{arquivo, pagina, numeroOriginal}` | `Questao` | `scripts/importar_pdf.py`, `adicionar_prova.py` |
| `acervo/q/<id>.json` | Uma questão só (fatia do tema) | `Questao` | build (`fatiarAcervo` em `vite.config.ts`) |
| `acervo/comentarios/<slug>.json` | Mapa `id -> comentário`. Comentário: `conceito`, `correta`, `incorretas{letra: texto}`, `alerta`, `referencias[]`, `imagens[]`, `geradoEm`, `conferido` (falso mostra aviso de não revisado) | `ComentarioIA` | `scripts/aplicar_comentarios.py` |
| `acervo/c/<id>.json` | Um comentário só | `ComentarioIA` | build |
| `acervo/letras.json` | Quais questões ficam na ordem da prova e onde o comentário cita letra (para embaralhar alternativas sem quebrar o texto) | `LetrasAcervo` em `src/dados/ordemAlternativas.ts` | `scripts/letras_alternativas.py` |
| `acervo/progresso.json` | `{geradoEm, marcos[{data, total, ia, comunidade}]}` | `Progresso` | `scripts/gerar_progresso.py` |
| `acervo/resumao.json` | `{geradoEm, total, areas[{nome, slug, focos[{nome, nivel, n, frases[{texto, id, origem}]}]}]}` | `DadosResumao` em `src/dados/resumao.ts` | `scripts/gerar_resumao.py` |
| `acervo/shorts.json`, `acervo/shorts-capas.json` | Índice leve do feed e capas (`id`, `tema`, `arquivo`, `prova`, `ano`, `trecho`) | `src/shorts/dados.ts` | `scripts/gerar_shorts.py` |
| `imagens/<arquivo>` | Figuras das questões e dos flashcards (a pasta não existe ainda) | `Imagem` | `scripts/anexar_imagem.py`, `otimizar_imagens.py` |
| `biblioteca/indice.json`, `indice-leve.json` | `{geradoEm, capitulos[{id, versao, titulo, especialidade, livro, edicao, capitulo, resumo, acesso, minutos, secoes[], questoes[], treino[], subtemas[]}]}` | `IndiceBiblioteca` em `src/biblioteca/tipos.ts` | `scripts/biblioteca/gerar.mjs`, a partir de `conteudo/biblioteca/*.md` (pasta que não veio) |
| `biblioteca/capitulos/<id>.json` | Capítulo com `secoes[{id, titulo, radar, blocos[]}]`. Blocos: texto (`p`, `h3`, `li`, `prova`), `questoes` (ids ligados, conceito, armadilhas), `figura`, `tabela` | `Capitulo`, `Bloco` | o mesmo |
| `biblioteca/questoes/<area>.json` | Para cada questão, os resumos que a ensinam | `src/biblioteca/EstudarAssunto.tsx` | o mesmo |
| `flashcards/indice.json` | `{versao, geradoEm, total, assinatura, areas{id: {nome, arquivo, total, tipos, assuntos}}}` | `IndiceAcervo` em `src/flashcards/tipos.ts` | `scripts/flashcards/fabrica.py` |
| `flashcards/<area>.json` | `{flashcards: [{id, questao, area, assunto, tipo, raridade, dificuldade, frente (lacuna no formato {{c1::termo}}), resposta, explicacao, opcoes[], certa, imagem}]}` | `Flashcard` | `fabrica.py`, `autorais.py` |
| `classificacoes/indice.json` | `{regioes{}, classificacoes[{id, nome, regiao, publico, gratis, oQue, tipos, questoes, livros[], capa}]}` | `Indice` em `src/classificacoes/dados.ts` | `scripts/classificacoes/gerar.mjs` |
| `classificacoes/dados/<id>.json` | Ficha: `tipos[{rotulo, curto, ve, gravidade}]`, `livros[]`, `comparacao[]`, `conduta{perguntas, respostas}`, `pegadinhas[]`, `extras[]`, `questoes[]` | `Ficha` | o mesmo |
| `classificacoes/questoes/<area>.json` | Para cada questão, as fichas citadas | `Citada` | o mesmo |
| `videoaulas/<slug>/capa.jpg` e miniaturas | Imagens; os dados da aula ficam no código, em `src/videoaulas/dados/<slug>.json` (`slug`, `titulo`, `area`, `youtubeId`, `capitulos[{n, titulo, inicio, duracao, questoes[], falas[]}]`) | `Aula`, `Capitulo` em `src/videoaulas/catalogo.ts` | `scripts/videoaulas/gerar_dados.mjs` |
| `atlas3d/<versao>/` | `anatomia.json`, `estruturas.json`, `pontos.json`, `questoes.json` e modelos 3D | `src/atlas3d/` | `scripts/atlas3d/` |
| `ultrassom/hub/<nome>.webp` | Capas das regiões | `src/paginas/UltrassomHub.tsx` | `scripts/ultrassom/` |
| `questoes/`, `guias/`, `blog/` | Páginas HTML estáticas para os buscadores | fora do aplicativo | `scripts/gerar_paginas_seo.py`, `gerar_guias_seo.py` |
| `desenho/personagens/<quem>-<pose>.webp` | Ilustrações da Turma (a pasta não existe ainda) | `src/especialidade/Personagem.tsx` | ilustração pronta, nunca por código |
| `emblemas/<id>.png`, `eventos/`, `conquistas/expectativa/` | Arte dos emblemas e eventos (hoje só a do Orto, apagada por `src/especialidade/arte.ts`) | `Medalha.tsx`, `src/eventos/` | arte |

Dentro do código (não em `public/`) também há conteúdo que precisa de versão pediátrica:
`src/dados/taxonomia.json` (temas e assuntos), `src/dados/incidencia.json` (o que mais cai),
`src/dados/amostrasInicio.json` e `amostrasAcesso.json` (questões de vitrine), `src/dados/calendarioProvas.ts`
(data da prova) e `src/flashcards/dados/baralhoDemo.ts` (baralho de demonstração).

O que as equipes de conteúdo produzem, na prática:

1. Provas importadas e classificadas na taxonomia do Ped (viram `temas/*.json` e o índice).
2. Comentário por questão no formato `ComentarioIA`, com `conferido: false` até a revisora aprovar.
3. Figuras das questões.
4. Resumos em Markdown no molde de `conteudo/biblioteca/` (o molde precisa ser recuperado do Orto ou lido do
   gerador `scripts/biblioteca/gerar.mjs`).
5. Só depois disso: frases que caem, flashcards, incidência e shorts, que são derivados automáticos.

## 4. Fila recomendada de entregas

Cada item diz quem faz: **agentes** (sozinhos) ou **dono** (só ele pode).

| # | Entrega | Quem | Depende de |
|---|---|---|---|
| 1 | Tirar a ortopedia estrutural do código: `Area` e `ROTULO_AREA`, `PROVAS_DOS_SIMULADOS`, `TEMA_DA_AREA`, `config.ts` (`DESCRICAO_PROVA`, `rotuloProva`), perfil de estudo, data da prova. Tudo lendo de `src/especialidade/ped.ts` | Agentes | Nada |
| 2 | Taxonomia do Ped em `src/dados/taxonomia.json` e validador (`scripts/validar_acervo.py`) aceitando as provas e áreas do Ped | Agentes propõem, dono e revisora aprovam | Proposta em `07-conteudo.md`, seção 7.2 |
| 3 | Importar o primeiro lote de provas do TEP que estão na Biblioteca (fora do git) e publicar o índice com questões sem comentário, só em desenvolvimento | Agentes | 1, 2 |
| 4 | Comentários do primeiro lote, com `conferido: false` | Agentes | 3 |
| 5 | Revisão dos comentários e dos gabaritos que mudaram com diretriz nova | Dono (pediatra revisora) | 4; acordo com a revisora |
| 6 | Arte da Turma em `public/desenho/` e o mapa de troca em `src/especialidade/arte.ts` | Dono (ilustração) e agentes (encaixe) | `docs/DIRECAO-DE-ARTE.md` |
| 7 | Telas do treino conferidas com questões reais: treinar, sessão, resumo, revisão, erros, favoritas, desempenho | Agentes | 3 |
| 8 | Projeto Supabase do Ped criado e chaves públicas entregues | Dono (conta de banco de dados) | Nada |
| 9 | Revisão das migrações para a pediatria e aplicação em ordem: contas, progresso, sincronia, ranking | Agentes preparam o SQL; dono aplica ou autoriza | 8, 1 |
| 10 | Contas ligadas no site: entrar, perfil pediátrico, sincronia, ranking, relatar erro, avaliar comentário | Agentes | 9 |
| 11 | Derivados automáticos: frases que caem, incidência do TEP, temas que mais caem, nota estimada | Agentes | 4 com volume suficiente |
| 12 | Resumos da biblioteca (primeiros capítulos das áreas que mais caem) | Agentes escrevem, revisora confere | 3, 11 |
| 13 | Flashcards: fábrica rodando sobre os comentários, central e estudo calmo ligados. O jogo fica para depois | Agentes | 4, 10; decisão do dono sobre o jogo |
| 14 | Conquistas com nomes e emblemas de pediatria | Agentes (regras), dono (nomes e arte) | 6, 10 |
| 15 | Painel do administrador ligado, com editor de questões e triagem | Agentes | 9 |
| 16 | E-mails: domínio de envio, remetente, textos reescritos | Dono (domínio e conta de e-mail), agentes (textos) | 8 |
| 17 | Limite grátis e cofre de conteúdo | Agentes; dono decide o número | 10 |
| 18 | Planos e pagamento: preços, textos jurídicos, Mercado Pago em teste e depois de verdade | Dono (preços, conta de pagamento, pessoa jurídica); agentes (código e testes) | 10, 16 |
| 19 | Cronograma do TEP | Agentes; dono confirma a data da prova | 11, 18 (é de assinante) |
| 20 | Indicação, ligas, Simulado Nacional | Agentes | 18; volume de acervo para o simulado |
| 21 | Publicação: fluxo de build e deploy, domínio apontado, `robots.txt` liberado, páginas estáticas e sitemap | Dono (domínio, decisão de abrir); agentes (fluxo) | 5 para o que vai ao ar |
| 22 | Decisões de produto que podem esperar: escalas e escores no lugar das classificações, vídeos, shorts, blog, ChatGPT, atlas, ultrassom, cronograma por prova | Dono decide; agentes executam | Depois do lançamento |

O que só o dono resolve, em uma lista: acordo com a pediatra revisora; conta de banco de dados; conta de
pagamento e preços; conta e domínio de e-mail; apontar o domínio; nomes dos emblemas; data da prova; textos
jurídicos; se o repositório público continua recebendo este código.

O que os agentes fazem sem esperar ninguém: itens 1, 3, 4 e 7, e a preparação (sem aplicar) dos itens 2, 9,
11, 13 e 16.

## 5. Riscos: onde o código ainda pressupõe ortopedia

A casca já lê da especialidade. O que segue é estrutural e dá trabalho. Contagem por busca de TEOT, TARO,
SBCM, "ortop" e afins fora de `planejador`, `atlas3d` e `ultrassom`: cerca de 70 arquivos em `src/`.

### 5.1 Tipos e regras do acervo

- `src/dados/tipos.ts`: `Area = 'base' | 'enare' | 'coluna' | 'quadril' | 'mao'`, com `AREAS_TREINO` e
  `ROTULO_AREA` ("Ortopedia (TEOT e TARO)"). O arquivo `ped.ts` declara outras categorias (`neonatologia`,
  `utip`, `emergencia`, `residencia`), mas o tipo que o treino usa ainda é o do Orto. Enquanto isso não mudar,
  uma questão do Ped com `ar: 'neonatologia'` não tem onde entrar nos filtros.
- `Questao.area?: 'cirurgia-mao' | 'r4-enare'`, `areasAdicionais`, `ItemIndice.aa?: Array<'mao'>`: campos com
  valor fixo de ortopedia.
- `src/dados/acervo.ts`: `PROVAS_DOS_SIMULADOS = {'TEOT', 'TARO'}` e `TEMA_DA_AREA = {coluna, quadril}` decidem
  quais questões autorais entram em qual prova.
- `src/config.ts`: `DESCRICAO_PROVA`, `NOME_PROVA`, `rotuloProva` e `daProva` tratam SBCM e SIMÃO por nome.
- `src/dados/modalidades.ts` e `gruposAssuntos.ts`: agrupamentos por prova e por região do corpo.
- `src/dados/taxonomia.json` e `src/dados/incidencia.json`: dados do Orto embutidos no pacote. A nota estimada,
  os temas que mais caem e o cronograma calculam em cima deles.

### 5.2 Regras de produto

- Cronograma: `DATA_TEOT` (`src/dados/calendarioProvas.ts`), opção `soTeot` gravada no plano
  (`src/dados/planoEstudo.ts`), texto "TEOT e TEPOT" em `PlanoEstudo.tsx` (14 menções), e o segundo cronograma
  inteiro (`cronogramaMao.ts`, `painelMao.ts`).
- Conquistas: `src/estado/conquistas.ts` (22 menções) tem nomes, datas de prova e regras por prova.
- Perfil: `src/conta/perfilEstudo.ts` e `passosPerfil.ts` perguntam etapa e provas de ortopedia; o painel
  (`src/admin/dados/metas.ts`, `Metas.tsx`) segmenta o público pelas mesmas respostas.
- Vendas: `src/dados/planos.ts` tem os preços do Orto e chamadas que citam o TEOT; `src/dados/vendas.ts`,
  `src/conta/vitrineAcesso.ts` e `src/componentes/vendas/` vendem atlas, ultrassom e classificações.
- Menu: o tipo `IconeMenu` e o catálogo de `src/componentes/portal/rotas.ts` têm textos do Orto (por exemplo
  "Explore ossos, fraturas e anatomia"); hoje ficam escondidos pela flag, mas voltam se a flag for ligada.
- Comentários de código e alguns textos foram trocados em massa de "Orto Questões" para "Ped Questões"
  (exemplo: "Ped Questões Simulados" em `tipos.ts`). Isso não quebra nada, mas esconde o que ainda é regra
  do Orto: a busca por "Orto" não acha mais esses trechos.

### 5.3 Banco de dados

- `202609300100_recursos_pagos.sql` tem `'TEOT'` como valor padrão e em validação do plano de estudo; as
  migrações do cronograma (`202610070200`, `202610141300`, `20261124192106`) herdam isso.
- `202610060100_perfil_estudo_admin.sql` e `202611050100_metas_e_publico.sql` leem campos do perfil de
  ortopedia.
- `202610181200_campanhas_diarias_email.sql` tem campanhas de "véspera da prova" e "depois da prova" amarradas
  ao calendário do Orto.
- Funções de servidor: `_shared/cartas.ts`, `cartas-prova.ts`, `cartas-versoes.ts`, `email.ts`, `http.ts`,
  `hub-regras.ts`, `modelo-email.ts`, `suporte/carta.ts` e `chatgpt/` citam o Orto por nome ou endereço. Só 2
  linhas em todas as funções citam o Ped.
- `_shared/precos.ts` tem os preços do Orto em centavos, e precisa bater com `src/dados/planos.ts`.
- Nomes de tabela e de função são neutros (não há "orto" em nome de tabela). O risco está nos valores e nos
  textos, não no esquema.
- Chaves do navegador: o prefixo já é `pedquestoes:` e a sessão é `sb-pedquestoes-auth`. Nada a fazer.

### 5.4 Scripts e operação

- Cerca de 50 arquivos em `scripts/` citam ortopedia: validador do acervo, geradores de SEO
  (`textos_seo.py`, `gerar_guias_seo.py`), fábrica de flashcards (prioridades por área), simulados
  (`mapear_banca.py`), geradores de arte em pixel (não servem ao Ped).
- `package.json`: o `npm test` roda testes do planejador e de fixtures do Orto; não medi quantos passam hoje.
- Não há fluxo de publicação nesta cópia. O do Orto sincroniza o cofre com chave de serviço: recriar com
  cuidado, em repositório cujo acesso o dono definiu.
- Dependências que só servem a recursos desligados continuam no pacote: `three`, `manifold-3d`,
  `dicom-parser`, `pdfjs-dist`, `onnxruntime-web`. Só pesam se o código desligado for carregado; vale conferir
  no build.

### 5.5 Riscos de conteúdo (do brainstorm, parte 14)

- Diretriz de pediatria muda com frequência: o comentário precisa de data e de aviso quando o gabarito oficial
  ficou velho (o campo `alerta` do comentário já serve para isso).
- Permissão de uso de cada prova: o brainstorm propõe um campo de autorização por questão, que não existe em
  `Questao`.
- Nada de dose ou conduta vai ao ar sem a revisora: o campo `conferido` já existe e a tela já avisa quando é
  falso.
