# O que o Ped já tem do Orto

Comparação local de 22/12/2026. A unidade é a função do produto ou rotina de operação. Os arquivos auxiliares estão agrupados por função. Igual indica a mesma finalidade e fluxo principal, mesmo com outra arte ou prova. Parcial indica diferença de alcance, acesso ou integração. Não tem indica ausência de equivalente nesta pasta. O traço marca a falta de arquivo no Ped. A leitura do código não comprova ativação em produção.

Os caminhos partem da raiz de cada projeto. Os três acréscimos da tarefa 47 são o índice com foco, o retorno ao topo e a atualização da questão do dia com a aba aberta. A liberação do Atlas preserva as camadas e o Teste-se. As ligações com o acervo de ortopedia ficam fora do Ped.


## Páginas e fluxos

| Tela, função ou rotina | Orto | Ped | Situação |
|---|---|---|---|
| Dados locais e cópia | `src/paginas/Desempenho.tsx` | `src/treino/Backup.tsx` | Parcial |
| Início e jornada | `src/paginas/Inicio.tsx` | `src/paginas/Inicio.tsx`<br>`src/inicio/Painel.tsx` | Parcial |
| Treinar por filtros e prova | `src/paginas/Treinar.tsx` | `src/paginas/Treinar.tsx`<br>`src/treino/Filtros.tsx` | Parcial |
| Sessão, resposta e correção | `src/paginas/Sessao.tsx` | `src/treino/Sessao.tsx`<br>`src/treino/sessao/Questao.tsx` | Parcial |
| Resultado da sessão | `src/paginas/Resumo.tsx` | `src/treino/sessao/ResultadoSessao.tsx` | Parcial |
| Abrir questão por endereço | `src/paginas/QuestaoDireta.tsx` | `src/paginas/Treinar.tsx`<br>`src/treino/sessao/Questao.tsx` | Parcial |
| Favoritas | `src/paginas/Favoritas.tsx` | `src/treino/cadernos/Favoritas.tsx` | Parcial |
| Caderno de erros | `src/paginas/CadernoErros.tsx` | `src/treino/cadernos/CadernoErros.tsx` | Parcial |
| Revisão | `src/paginas/Revisao.tsx` | `src/treino/revisao/Revisao.tsx` | Parcial |
| Calendário de revisão | `src/paginas/RevisaoCalendario.tsx` | `src/treino/revisao/Calendario.tsx` | Parcial |
| Temas que mais caem | `src/paginas/TemasQueMaisCaem.tsx` | `src/treino/temas/Temas.tsx` | Parcial |
| Simulado Nacional | `src/paginas/SimuladoNacional.tsx` | `src/treino/nacional/Nacional.tsx` | Parcial |
| Desempenho | `src/paginas/Desempenho.tsx` | `src/treino/Desempenho.tsx` | Parcial |
| Progresso editorial do acervo | `src/paginas/Progresso.tsx` | `src/admin/Acervo.tsx` | Parcial |
| Plano de estudo | `src/paginas/PlanoEstudo.tsx` | `src/treino/cronograma/Formulario.tsx` | Parcial |
| Central de cronogramas | `src/paginas/CronogramaHub.tsx` | `src/treino/Cronograma.tsx` | Parcial |
| Painel diário | `src/paginas/CronogramaPainel.tsx` | `src/treino/Cronograma.tsx`<br>`src/treino/cronograma/Visao.tsx` | Parcial |
| Visão do plano | `src/paginas/CronogramaVisao.tsx` | `src/treino/cronograma/Visao.tsx` | Parcial |
| Calendário | `src/paginas/CronogramaCalendario.tsx` | `src/treino/cronograma/Calendario.tsx` | Parcial |
| Demonstração | `src/paginas/CronogramaFicticio.tsx` | `src/treino/modelo/exemplo.ts` | Parcial |
| Plano de cirurgia da mão | `src/paginas/CronogramaMao.tsx` | – | Não tem |
| Plano de flashcards | `src/paginas/CronogramaFlashcards.tsx` | – | Não tem |
| Central de flashcards | `src/paginas/CentralFlashcards.tsx` | `src/flashcards/Pagina.tsx` | Parcial |
| Baralhos | `src/paginas/Flashcards.tsx` | `src/flashcards/ListaBaralhos.tsx` | Parcial |
| Jogo de flashcards, só estudo no Ped | `src/paginas/FlashcardsJogo.tsx` | `src/flashcards/Estudo.tsx` | Parcial |
| Biblioteca de resumos | `src/paginas/Resumos.tsx` | `src/biblioteca/Biblioteca.tsx` | Parcial |
| Leitor | `src/paginas/LeitorResumo.tsx` | `src/biblioteca/Leitor.tsx` | Parcial |
| Resumão de frases | `src/paginas/Resumao.tsx` | – | Não tem |
| Classificações | `src/paginas/Classificacoes.tsx` | – | Não tem |
| Ultrassom | `src/paginas/UltrassomHub.tsx` | – | Não tem |
| Videoaulas | `src/paginas/Videoaulas.tsx` | – | Não tem |
| Vídeos curtos | `src/paginas/Shorts.tsx` | – | Não tem |
| Conectar ao ChatGPT | `src/paginas/ConectarChatGPT.tsx` | – | Não tem |
| Ligas | `src/paginas/Ligas.tsx` | – | Não tem |
| Ranking geral | `src/paginas/Ranking.tsx` | – | Não tem |
| Ranking por modalidade | `src/paginas/RankingModalidade.tsx` | – | Não tem |
| Ranking da Cripta | `src/paginas/RankingCripta.tsx` | – | Não tem |
| Personagens | `src/paginas/Bichos.tsx` | `src/componentes/ConhecaATurma.tsx` | Parcial |
| Conta | `src/paginas/Conta.tsx` | `src/treino/Login.tsx`<br>`src/treino/PainelConta.tsx` | Parcial |
| Indicação | `src/paginas/Indicar.tsx` | – | Não tem |
| Página não encontrada | `src/paginas/Apoio.tsx` | `src/paginas/NaoEncontrada.tsx` | Igual |
| Assinatura, apenas apresentação de planos no Ped | `src/paginas/Assinatura.tsx` | `src/paginas/Planos.tsx` | Parcial |
| Detalhes da assinatura | `src/paginas/DetalhesAssinatura.tsx` | – | Não tem |
| Condições | `src/paginas/CondicoesAssinatura.tsx` | – | Não tem |
| Administração de assinaturas | `src/paginas/AdminAssinaturas.tsx` | – | Não tem |
| Preferências de e-mail | `src/paginas/Emails.tsx` | – | Não tem |
| Contato | `src/paginas/Contato.tsx` | – | Não tem |
| Direitos autorais | `src/paginas/DireitosAutorais.tsx` | – | Não tem |
| Termos | `src/paginas/Termos.tsx` | – | Não tem |
| O projeto | `src/paginas/Sobre.tsx` | `src/paginas/Sobre.tsx` | Parcial |

## Navegação, conta e estudo

| Tela, função ou rotina | Orto | Ped | Situação |
|---|---|---|---|
| Rotas e carregamento por tela | `src/App.tsx` | `src/App.tsx` | Parcial |
| Cabeçalho e rodapé | `src/componentes/Cabecalho.tsx`<br>`src/componentes/Rodape.tsx` | `src/componentes/Cabecalho.tsx`<br>`src/componentes/Rodape.tsx` | Parcial |
| Menu e atalhos | `src/componentes/MenuGeral.tsx`<br>`src/componentes/portal/Portal.tsx` | `src/componentes/portal/Portal.tsx` | Parcial |
| Busca geral | `src/componentes/portal/BuscaPortal.tsx` | `src/componentes/portal/BuscaPortal.tsx` | Parcial |
| Retomar jornada | `src/componentes/portal/ContinuarJornada.tsx` | `src/componentes/portal/ContinuarJornada.tsx` | Parcial |
| Índice e foco por seção em O projeto | `src/componentes/IndicePagina.tsx` | `src/componentes/IndicePagina.tsx`<br>`src/paginas/Sobre.tsx` | Igual |
| Voltar ao topo em O projeto | `src/componentes/IndicePagina.tsx` | `src/componentes/IndicePagina.tsx`<br>`src/paginas/Sobre.tsx` | Igual |
| Atualizar o dia em Treinar | `src/util/usarDiaAtual.ts` | `src/util/usarDiaAtual.ts`<br>`src/paginas/Treinar.tsx` | Igual |
| Dia de São Paulo | `src/util/dia.ts` | `src/util/dia.ts` | Igual |
| Questão do dia | `src/estado/questaoDoDia.ts` | `src/estado/questaoDoDia.ts` | Igual |
| Guia da biblioteca | `src/biblioteca/GuiaTour.tsx` | `src/biblioteca/Guia.tsx` | Parcial |
| Amostra interativa | `src/componentes/inicio/AmostraRespondivel.tsx` | `src/inicio/Amostra.tsx` | Parcial |
| Tema claro e escuro | `src/estado/tema.ts` | `src/componentes/Turma.tsx` | Igual |
| Entrar e sair | `src/componentes/ModalEntrar.tsx`<br>`src/conta/ContextoConta.tsx` | `src/treino/Login.tsx`<br>`src/treino/Conta.tsx` | Parcial |
| Exigir conta | `src/componentes/ExigeConta.tsx` | `src/componentes/ConviteConta.tsx` | Parcial |
| Excluir conta | `src/componentes/acesso/ExcluirConta.tsx` | – | Não tem |
| Cópia de segurança | `src/componentes/BackupProgresso.tsx` | `src/treino/Backup.tsx` | Parcial |
| Sincronização de progresso e sessão | `src/conta/sincronizacao.ts`<br>`src/conta/sessaoSync.ts` | `src/treino/sincronia.ts`<br>`src/componentes/Nuvem.tsx` | Parcial |
| Avisos no topo | `src/componentes/AvisoSite.tsx` | `src/admin/AvisoSite.tsx` | Parcial |
| Seleção de temas | `src/componentes/SeletorMultiplo.tsx`<br>`src/componentes/SeletorArvore.tsx` | `src/treino/filtros/SeletorArvore.tsx` | Parcial |
| Ordem de alternativas | `src/dados/ordemAlternativas.ts` | `src/treino/sessao/ordemAlternativas.ts` | Parcial |
| Deslizar entre questões | `src/util/usarDeslizar.ts` | `src/treino/sessao/usarDeslizar.ts` | Igual |
| Pomodoro | `src/util/pomodoro.ts`<br>`src/componentes/PomodoroSessao.tsx` | `src/treino/sessao/pomodoro.ts`<br>`src/treino/Sessao.tsx` | Parcial |
| Tempo com aba visível | `src/util/tempoVisivel.ts` | `src/treino/Sessao.tsx` | Parcial |
| Texto do comentário | `src/componentes/TextoEditorial.tsx` | `src/treino/sessao/TextoEditorial.tsx` | Parcial |
| Ampliar figuras | `src/componentes/FiguraAmpliavel.tsx` | `src/componentes/FiguraEditorial.tsx` | Parcial |
| Avaliação de comentário | `src/componentes/AvaliarComentario.tsx` | `src/treino/sessao/AvaliarComentario.tsx` | Parcial |
| Relato de erro | `src/componentes/RelatarErro.tsx` | `src/treino/sessao/RelatarErro.tsx` | Parcial |
| Comparação com a turma | `src/componentes/ComoATurma.tsx` | `src/componentes/turma.tsx` | Parcial |
| Erros após a sessão | `src/dados/errosPosSessao.ts` | `src/treino/sessao/errosPosSessao.ts` | Parcial |
| Repetição espaçada | `src/estado/revisao.ts`<br>`src/estado/planoRevisao.ts` | `src/estado/revisao.ts`<br>`src/estado/planoRevisao.ts` | Parcial |
| Sequência de dias | `src/estado/streak.ts` | `src/estado/streak.ts` | Parcial |
| Conquistas e avisos | `src/estado/conquistas.ts`<br>`src/conquistas/AvisosConquistas.tsx` | `src/treino/Conquistas.tsx`<br>`src/treino/conquistas/AvisosConquistas.tsx` | Parcial |
| Evolução, retenção e assuntos | `src/componentes/desempenho/Evolucao.tsx`<br>`src/componentes/desempenho/Retencao.tsx`<br>`src/componentes/desempenho/Assuntos.tsx` | `src/treino/desempenho/Evolucao.tsx`<br>`src/treino/desempenho/Retencao.tsx`<br>`src/treino/desempenho/Assuntos.tsx` | Parcial |
| Calendário exportável | `src/dados/calendarioIcs.ts` | `src/treino/cronograma/apoio.ts` | Parcial |
| Roteiro de estudo | `src/dados/cronogramaRoteiro.ts` | `src/treino/plano/roteiro.ts` | Parcial |
| Chamada de edição em destaque | `src/dados/nacionalEmDestaque.ts` | `src/treino/nacional/Chamada.tsx` | Parcial |
| Entrega e retomada do Nacional | `src/dados/entregaNacional.ts`<br>`src/estado/salvamentoNacional.ts` | `src/treino/nacional/Nacional.tsx`<br>`src/treino/nacional/regras.ts` | Parcial |
| Estante e busca de resumos | `src/biblioteca/sala/Estante.tsx`<br>`src/biblioteca/busca.ts` | `src/biblioteca/Estante.tsx`<br>`src/biblioteca/Biblioteca.tsx` | Parcial |
| Ligações entre resumos | `src/biblioteca/ligacoes.ts` | `src/biblioteca/ligacoes.ts` | Parcial |
| Progresso dos cartões | `src/flashcards/progresso.ts` | `src/flashcards/progresso.ts` | Parcial |
| Arena e poderes | `src/flashcards/componentes/Arena.tsx`<br>`src/flashcards/motor/poderes.ts` | – | Não tem |
| Salão dos cem | `src/componentes/cem/SalaoCem.tsx` | – | Não tem |
| Encontros dos personagens | `src/eventos/Encontros.tsx` | – | Não tem |
| Planejador ortopédico | `src/planejador/casca/Casca.tsx` | – | Não tem |
| Simulação de ultrassom | `src/ultrassom/ui/Ultrassom.tsx` | – | Não tem |

## Atlas 3D

| Tela, função ou rotina | Orto | Ped | Situação |
|---|---|---|---|
| Girar, ampliar, recortar, isolar e selecionar | `src/atlas3d/motor/Motor.ts` | `src/atlas3d/motor/Motor.ts` | Igual |
| Modelos, Draco e cache por camada | `src/atlas3d/motor/carregador.ts`<br>`public/atlas3d/v1/LICENCAS.md` | `src/atlas3d/motor/carregador.ts`<br>`public/atlas3d/v1/LICENCAS.md` | Igual |
| Busca, regiões e vistas prontas | `src/atlas3d/dados/busca.ts`<br>`src/atlas3d/dados/presets.ts` | `src/atlas3d/dados/busca.ts`<br>`src/atlas3d/dados/presets.ts` | Igual |
| Explorar, favoritos e recentes | `src/atlas3d/ui/PainelExplorar.tsx` | `src/atlas3d/ui/PainelExplorar.tsx` | Igual |
| Modos, camadas, exportar e compartilhar, sem trava de plano no Ped | `src/atlas3d/ui/Atlas.tsx` | `src/atlas3d/ui/Atlas.tsx` | Parcial |
| Teste-se | `src/atlas3d/ui/ModoEstudo.tsx` | `src/atlas3d/ui/ModoEstudo.tsx` | Igual |
| Fichas anatômicas e rótulos | `src/atlas3d/ui/FichaAnatomica.tsx`<br>`src/atlas3d/ui/Rotulos.tsx` | `src/atlas3d/ui/FichaAnatomica.tsx`<br>`src/atlas3d/ui/Rotulos.tsx` | Igual |
| Da questão ao Atlas e volta | `src/atlas3d/ui/VerNoAtlas.tsx`<br>`src/atlas3d/ui/PainelQuestoes.tsx` | – | Não tem |
| Classificações de lesões | `src/atlas3d/ui/SecaoBiblioteca.tsx` | – | Não tem |

## Administração, edição e publicação

| Tela, função ou rotina | Orto | Ped | Situação |
|---|---|---|---|
| Painel e pessoas | `src/admin/Painel.tsx`<br>`src/admin/dados/pessoas.ts` | `src/admin/Admin.tsx`<br>`src/admin/pessoas.ts` | Parcial |
| Editor de questões e imagens | `src/componentes/EditarQuestaoAdmin.tsx`<br>`src/admin/modulos/Editor.tsx`<br>`src/admin/FotoComentarioJanela.tsx` | `src/admin/questoes/EditorQuestao.tsx`<br>`src/admin/questoes/JanelaImagem.tsx` | Parcial |
| Avisos | `src/admin/modulos/AvisoTopo.tsx` | `src/admin/EditorAviso.tsx` | Parcial |
| Simulados | `src/admin/modulos/Simulados.tsx` | `src/admin/Simulados.tsx`<br>`src/admin/Nacional.tsx` | Parcial |
| Notas e triagem | `src/admin/modulos/notasHub.tsx`<br>`src/admin/modulos/Triagem.tsx` | `src/admin/NotasComentarios.tsx`<br>`src/admin/triagem.ts` | Parcial |
| Indicadores de estudo | `src/admin/dados/metricas.ts` | `src/admin/indicadores.ts`<br>`src/admin/Estudo.tsx` | Parcial |
| Importação de prova e gabarito | `scripts/importar_pdf.py`<br>`scripts/gabarito.py` | – | Não tem |
| Catálogo de questões | `scripts/gerar_indice.py` | `vite.config.ts` | Parcial |
| Checar acervo | `scripts/validar_acervo.py` | `scripts/conferir-arquivos.mjs` | Parcial |
| Aplicar comentários | `scripts/aplicar_comentarios.py` | `scripts/comentarios/publicar.mjs` | Parcial |
| Verificar e publicar resumos | `scripts/biblioteca/checar_resumo.py`<br>`scripts/biblioteca/gerar.mjs` | `scripts/resumos/conferir.mjs`<br>`scripts/resumos/publicar.mjs` | Parcial |
| Produzir e publicar cartões | `scripts/flashcards/fabrica.py` | `scripts/flashcards/publicar.mjs` | Parcial |
| Validar simulados | `scripts/simulados/checar_simulados.py` | `scripts/simulados/conferir.mjs` | Parcial |
| Gerar simulado nacional | `scripts/gerar_simulado_nacional.mjs` | `src/admin/montagem.ts` | Parcial |
| Figuras de livros | `scripts/figuras_livro.py` | `scripts/figuras.mjs` | Parcial |
| Páginas públicas e mapa do site | `scripts/gerar_paginas_seo.py`<br>`scripts/gerar_sitemap.py` | `scripts/sitePublico.ts` | Parcial |
| Pacote e publicação | `.github/workflows/publicar.yml` | `.github/workflows/pages.yml` | Parcial |
| Verificação de PR | `.github/workflows/verificar-pr.yml` | – | Não tem |
| Instalação como aplicativo | `src/util/instalacao.ts`<br>`public/sw.js` | – | Não tem |

## Serviços do servidor

| Tela, função ou rotina | Orto | Ped | Situação |
|---|---|---|---|
| Tutor conectado | `supabase/functions/chatgpt/index.ts` | – | Não tem |
| Checkout | `supabase/functions/criar-checkout/index.ts` | – | Não tem |
| Pix | `supabase/functions/criar-pix/index.ts` | – | Não tem |
| Envio de e-mail | `supabase/functions/enviar-email/index.ts` | – | Não tem |
| Exclusão de conta | `supabase/functions/excluir-conta/index.ts` | – | Não tem |
| Gestão do plano | `supabase/functions/gerenciar-plano/index.ts` | – | Não tem |
| Campanhas e fila | `supabase/functions/hub-emails/index.ts` | – | Não tem |
| Atendimento | `supabase/functions/suporte/index.ts` | – | Não tem |
| Notificação do Mercado Pago | `supabase/functions/webhook-mercado-pago/index.ts` | – | Não tem |

Cada linha reúne arquivos de uma mesma família. O arquivo do Ped indica onde a parte disponível está implementada. Os caminhos nesta seção omitem a pasta indicada na primeira coluna. A comparação inclui as rotinas executáveis dos diretórios do produto, scripts de manutenção e migrações. Não inclui o acervo, imagens, protótipos, dependências nem testes avulsos de fixtures.


## Detalhamento por módulo e rotina

| Tela, função ou rotina | Orto | Ped | Situação |
|---|---|---|---|
| Produção de campanhas e peças em `marketing/aulas/01-coluna-toracolombar/` | `conferir.py`<br>`montar.py`<br>`narracao.py`<br>`piloto.py`<br>`produzir.py`<br>`rodar-sempre.sh` | – | Não tem |
| Produção de campanhas e peças em `marketing/aulas/01-coluna-toracolombar/capitulos/` | `01_abertura.py`<br>`02_exame_neurologico.py`<br>`03_classificacoes.py`<br>`04_explosao.py`<br>`05_osteoporotica.py`<br>`06_imagem_e_regioes.py`<br>`07_chance_e_acessos.py`<br>`08_corticoide_e_arma_de_fogo.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/aulas/01-coluna-toracolombar/capitulos/` | `09_anquilosada_e_complicacoes.py`<br>`10_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/` | `gerar.mjs`<br>`telas.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/classificacoes/` | `sprites.js` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/estilos/` | `ordem.mjs`<br>`sortear.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/estilos/errata/` | `arte_errata.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/estilos/modelo-padrao/` | `gerar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-10-13-torneio-flashcards/` | `gerar_post.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-10-18-kienbock-nivelamento/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-10-27-atlas-3d/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-10-28-mao-cronograma/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-03-jornal-talo-vertical/` | `pintar_cenas.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-10-oficina-encaixe/` | `arte_oficina.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-13-errata-metastases/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-13-glenopolar/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-17-serralheria-cotovelo/` | `arte_dobradica.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-22-carta-bayne-klug/` | `capturar-telas.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-24-semana/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-25-shorts/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-25-shorts/telas/` | `ver.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-11-27-video-salter-harris/` | `cena.py`<br>`filme.py`<br>`musica.py`<br>`narracao.py`<br>`video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/2026-12-07-teot-aospine/` | `capturar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/classificacoes-ortopedicas/` | `carta.py`<br>`cenario.py`<br>`paisagem.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/classificacoes-ortopedicas/ep01-schatzker/` | `capa.py`<br>`capturar.mjs`<br>`montar.py`<br>`narracao.py`<br>`planalto.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/posts/classificacoes-ortopedicas/stories-01-schatzker-iii/` | `narracao.py`<br>`stories.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/instagram/resumos-biblioteca/` | `capturar.mjs`<br>`gerar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/kit/` | `conferir.mjs`<br>`indice.mjs`<br>`proximo.mjs`<br>`questao.mjs`<br>`registrar.mjs`<br>`renderizar.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/kit/lib/` | `comum.mjs` | – | Não tem |
| Produção de campanhas e peças em `marketing/kit/modelos/` | `base.js`<br>`comum-cofre-mecanica.js` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/01-coluna-toracolombar/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/02-lesoes-fisarias/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/02-lesoes-fisarias/capitulos/` | `01_abertura.py`<br>`02_a_fise_por_dentro.py`<br>`03_salter_harris_e_alem.py`<br>`04_quanto_cada_fise_cresce.py`<br>`05_parada_de_crescimento_e_barra.py`<br>`06_fise_distal_do_femur.py`<br>`07_tibia_proximal_e_tuberosidade.py`<br>`08_tillaux_e_triplanar.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/02-lesoes-fisarias/capitulos/` | `09_fises_do_membro_superior.py`<br>`10_fises_especiais.py`<br>`11_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/03-anatomia-mao-punho/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/03-anatomia-mao-punho-parte-2/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/03-anatomia-mao-punho-parte-2/capitulos/` | `01_abertura.py`<br>`02_tuneis_do_punho.py`<br>`03_grupos_do_antebraco_e_fasciotomia.py`<br>`04_vias_de_acesso.py`<br>`05_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/03-anatomia-mao-punho-parte-3/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/03-anatomia-mao-punho-parte-3/capitulos/` | `01_abertura.py`<br>`02_intrinsecos_e_eminencia_tenar.py`<br>`03_tunel_do_carpo_e_guyon.py`<br>`04_ligamentos_do_punho.py`<br>`05_vasos_extensor_e_articulacoes.py`<br>`06_polias_flexor_e_espacos.py`<br>`07_nervo_e_embriologia.py`<br>`08_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/03-anatomia-mao-punho/capitulos/` | `01_abertura.py`<br>`02_ossos_do_carpo.py`<br>`03_mao_por_fora_e_mapa_da_palma.py`<br>`04_mediano_e_radial.py`<br>`05_nervo_ulnar_pele_e_veias.py`<br>`06_variacoes_e_martin_gruber.py`<br>`07_riche_cannieu_e_exame_do_ulnar.py`<br>`08_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/04-genuvaro-genuvalgo-torcoes/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/04-genuvaro-genuvalgo-torcoes/capitulos/` | `01_abertura.py`<br>`02_alinhamento_normal.py`<br>`03_valgo_patologico.py`<br>`04_blount_e_displasia.py`<br>`05_blount_por_dentro.py`<br>`06_langenskiold.py`<br>`07_osteotomias_e_adolescente.py`<br>`08_perfil_rotacional.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/04-genuvaro-genuvalgo-torcoes/capitulos/` | `09_encurvamentos_tibia.py`<br>`10_coxa_vara.py`<br>`11_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/05-cabeca-do-radio-e-cotovelo/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/05-cabeca-do-radio-e-cotovelo-parte-2/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/05-cabeca-do-radio-e-cotovelo-parte-2/capitulos/` | `01_abertura.py`<br>`02_coronoide.py`<br>`03_triade_terrivel.py`<br>`04_instabilidade_posteromedial_em_varo.py`<br>`05_olecrano_e_monteggia_posterior.py`<br>`06_complicacoes_e_revisao.py`<br>`07_simulado_relampago.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/05-cabeca-do-radio-e-cotovelo/capitulos/` | `01_abertura.py`<br>`02_quem_segura_o_cotovelo.py`<br>`03_luxacao_simples.py`<br>`04_luxacao_simples_cirurgia.py`<br>`05_instabilidade_posterolateral.py`<br>`06_cabeca_do_radio_lesao_e_classificacao.py`<br>`07_cabeca_do_radio_zona_segura_e_sem_cirurgia.py`<br>`08_cabeca_do_radio_tratamento.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/05-cabeca-do-radio-e-cotovelo/capitulos/` | `09_cabeca_do_radio_complicacoes_e_essex_lopresti.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/06-lesoes-do-manguito-rotador/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/06-lesoes-do-manguito-rotador-parte-2/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/06-lesoes-do-manguito-rotador-parte-2/capitulos/` | `01_abertura_e_classificar_a_rotura.py`<br>`02_a_imagem.py`<br>`03_historia_natural_e_quando_operar.py`<br>`04_o_reparo_por_dentro.py`<br>`05_irreparaveis_e_transferencias.py`<br>`06_o_subescapular.py`<br>`07_tendinite_calcaria.py`<br>`08_artropatia_e_protese_reversa.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/06-lesoes-do-manguito-rotador-parte-2/capitulos/` | `09_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/06-lesoes-do-manguito-rotador/capitulos/` | `01_abertura_e_os_quatro_musculos.py`<br>`02_pegada_cabo_e_intervalo.py`<br>`03_os_testes.py`<br>`04_o_exame_em_numeros.py`<br>`05_os_tres_impactos_e_os_estagios_de_neer.py`<br>`06_os_acromiale_e_a_acromioplastia.py`<br>`07_a_acromioclavicular_vizinha_do_impacto.py`<br>`08_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca-parte-2/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca-parte-2/capitulos/` | `01_abertura_quem_luxa_e_o_que_vem_junto.py`<br>`02_os_centros_de_ossificacao.py`<br>`03_estabilizadores_e_a_apofise_medial.py`<br>`04_nervos_e_arteria.py`<br>`05_reducao_pela_idade_e_mover_cedo.py`<br>`06_complicacoes_da_luxacao.py`<br>`07_epicondilo_medial_diagnostico_e_encarceramento.py`<br>`08_epicondilo_medial_quem_opera.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca-parte-2/capitulos/` | `09_luxacoes_raras_liga_infantil_e_revisao.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca-parte-3/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca-parte-3/capitulos/` | `01_abertura_e_pronacao_dolorosa_quem_e_por_que.py`<br>`02_pronacao_dolorosa_quadro_imagem_e_reducao.py`<br>`03_colo_do_radio_quem_quebra_e_o_mecanismo.py`<br>`04_exame_imagem_e_classificacoes.py`<br>`05_quanto_aceitar_e_as_manobras_fechadas.py`<br>`06_metaizeau_e_as_complicacoes.py`<br>`07_olecrano.py`<br>`08_coronoide_a_idade_e_os_tres_casos.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca-parte-4/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca/capitulos/` | `01_abertura_e_quem_quebra_o_que.py`<br>`02_o_fragmento_anatomia_mecanismo_e_desvio.py`<br>`03_diagnostico_e_a_obliqua_interna.py`<br>`04_classificacoes.py`<br>`05_tratamento_gesso_e_fios.py`<br>`06_a_via_que_poupa_a_irrigacao.py`<br>`07_complicacoes_da_fratura_consolidada.py`<br>`08_pseudartrose_e_o_ulnar_tardio.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/07-cotovelo-da-crianca/capitulos/` | `09_fratura_do_capitulo_e_revisao.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/08-anatomia-do-ombro/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/08-anatomia-do-ombro/capitulos/` | `01_abertura.py`<br>`02_ossos_e_ossificacao.py`<br>`03_articulacao_e_estabilidade.py`<br>`04_esternoclavicular_e_acromioclavicular.py`<br>`05_os_musculos.py`<br>`06_cintura_escapular_e_paralisias.py`<br>`07_espacos_e_vasos.py`<br>`08_plexo_e_nervos_do_braco.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/08-anatomia-do-ombro/capitulos/` | `09_vias_de_acesso_e_portais.py`<br>`10_imagem_fraturas_e_infiltracoes.py`<br>`11_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/12-anatomia-do-quadril/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/12-anatomia-do-quadril/capitulos/` | `01_abertura.py`<br>`02_femur_e_circulacao.py`<br>`03_ossificacao_e_radiologia.py`<br>`04_anel_pelvico_e_forames.py`<br>`05_capsula_e_musculos_da_pelve.py`<br>`06_nervos_e_plexos.py`<br>`07_a_coxa.py`<br>`08_vias_do_quadril.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/12-anatomia-do-quadril/capitulos/` | `09_vias_do_acetabulo_e_parafusos.py`<br>`10_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/16-instabilidade-anterior-do-ombro/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/16-instabilidade-anterior-do-ombro/capitulos/` | `01_abertura_e_quem_luxa.py`<br>`02_a_anatomia_que_segura.py`<br>`03_as_lesoes.py`<br>`04_historia_e_exame.py`<br>`05_imagem_e_osso.py`<br>`06_tratamento.py`<br>`07_latarjet.py`<br>`08_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/20-fratura-do-umero-proximal/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/20-fratura-do-umero-proximal/capitulos/` | `01_abertura_e_quem_fratura.py`<br>`02_neer_e_as_forcas.py`<br>`03_classificacoes_e_imagem.py`<br>`04_irrigacao_e_hertel.py`<br>`05_osteonecrose.py`<br>`06_quando_operar.py`<br>`07_vias_de_acesso.py`<br>`08_placa_bloqueada.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/20-fratura-do-umero-proximal/capitulos/` | `09_haste_e_fixacoes.py`<br>`10_artroplastia.py`<br>`11_complicacoes_e_revisao.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/24-lesoes-dos-tendoes-flexores/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/24-lesoes-dos-tendoes-flexores/capitulos/` | `01_abertura_e_historia.py`<br>`02_anatomia_e_zonas.py`<br>`03_bainha_polias_e_irrigacao.py`<br>`04_polia_que_falha_e_irrigacao.py`<br>`05_exame_e_momento_do_reparo.py`<br>`06_a_sutura.py`<br>`07_cicatrizacao.py`<br>`08_zona_1_e_avulsao.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/24-lesoes-dos-tendoes-flexores/capitulos/` | `09_zona_2_e_proximais.py`<br>`10_reabilitacao.py`<br>`11_complicacoes_e_tenolise.py`<br>`12_enxerto_em_um_tempo.py`<br>`13_dois_tempos.py`<br>`14_polegar_e_zonas_proximais.py`<br>`15_polias_complicacoes_e_revisao.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/28-hernia-de-disco-lombar/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/28-hernia-de-disco-lombar/capitulos/` | `01_a_hernia_em_tres_minutos.py`<br>`02_o_disco_que_degenera.py`<br>`03_o_pediculo_e_a_chave.py`<br>`04_a_ressonancia_engana.py`<br>`05_o_paciente_chega.py`<br>`06_o_exame.py`<br>`07_qual_raiz.py`<br>`07b_a_foraminal_e_as_raizes_raras.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/28-hernia-de-disco-lombar/capitulos/` | `08_o_alarme_vermelho.py`<br>`09_imagem_e_diferencial.py`<br>`10_sem_cirurgia.py`<br>`11_a_cirurgia.py`<br>`12_as_complicacoes.py`<br>`13_o_disco_toracico.py`<br>`14_o_espelho_cervical.py`<br>`15_as_raizes_cervicais.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/28-hernia-de-disco-lombar/capitulos/` | `16_simulado_relampago.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/32-lesoes-do-biceps/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/32-lesoes-do-biceps/capitulos/` | `01_o_biceps_em_tres_minutos.py`<br>`02_as_duas_cabecas.py`<br>`03_a_insercao_no_radio.py`<br>`04_cotovelo_luxado_e_cabeca_longa.py`<br>`05_a_tenodese.py`<br>`06_a_polia.py`<br>`07_o_exame_no_ombro.py`<br>`08_slap.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/32-lesoes-do-biceps/capitulos/` | `09_o_retrato_da_ruptura_distal.py`<br>`10_gancho_e_compressao.py`<br>`11_a_imagem.py`<br>`12_operar_ou_nao.py`<br>`13_o_duelo_das_vias.py`<br>`13b_o_placar_das_vias.py`<br>`14_a_reabilitacao.py`<br>`15_o_peitoral_maior.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/32-lesoes-do-biceps/capitulos/` | `16_o_triceps.py`<br>`17_simulado_relampago.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/36-paralisia-cerebral/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/36-paralisia-cerebral/capitulos/` | `01_numa_frase.py`<br>`02_little_freud_e_a_definicao.py`<br>`03_de_onde_vem.py`<br>`04_onde_esta_a_lesao.py`<br>`05_o_mapa_do_corpo.py`<br>`06_a_escada_do_gmfcs.py`<br>`07_qual_degrau.py`<br>`08_o_que_vem_junto.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/36-paralisia-cerebral/capitulos/` | `09_quem_vai_andar.py`<br>`10_antes_do_bisturi.py`<br>`11_tudo_de_uma_vez.py`<br>`12_a_regua_da_panturrilha.py`<br>`13_o_pe_que_vira.py`<br>`14_o_joelho_agachado.py`<br>`15_o_quadril_que_foge.py`<br>`16_a_mao_e_a_coluna.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/36-paralisia-cerebral/capitulos/` | `17_descendo_o_predio.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/40-fratura-da-escapula/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/40-fratura-da-escapula/capitulos/` | `01_duas_olhadas.py`<br>`02_quem_quebra_e_como.py`<br>`03_osso_grosso_osso_fino.py`<br>`04_o_anel_de_goss.py`<br>`05_o_julgamento_do_ombro_flutuante.py`<br>`06_a_sombra_do_colo.py`<br>`07_tres_colos_tres_desvios.py`<br>`08_a_senha_do_cofre.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/40-fratura-da-escapula/capitulos/` | `09_operar_ou_esperar.py`<br>`10_o_relogio_da_glenoide.py`<br>`11_quando_a_glenoide_opera.py`<br>`12_coracoide_acromio_e_espinha.py`<br>`13_a_amputacao_por_dentro.py`<br>`14_o_bumerangue_de_judet.py`<br>`15_quando_da_errado.py`<br>`16_o_veredito.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/44-fraturas-metacarpos-falanges/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/44-fraturas-metacarpos-falanges/capitulos/` | `01_seis_fichas_na_sala_de_espera.py`<br>`02_fecha_a_mao.py`<br>`03_a_posicao_que_salva_a_mao.py`<br>`04_bennett_quem_fica_e_quem_foge.py`<br>`05_rolando_e_o_conserto_da_base.py`<br>`06_o_arco_romano_e_a_luva.py`<br>`07_o_soco_do_diego.py`<br>`08_levantar_a_cabeca_e_enxerga_la.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/44-fraturas-metacarpos-falanges/capitulos/` | `09_do_esparadrapo_a_placa.py`<br>`10_a_palma_do_seu_valdir.py`<br>`11_a_ponta_do_dedo.py`<br>`12_martelo_osseo_e_jersey.py`<br>`13_falange_media_o_superficial_decide.py`<br>`14_falange_proximal_interosseos_e_condilos.py`<br>`15_o_contraforte_da_ifp.py`<br>`16_quando_a_borda_nao_tem_conserto.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/44-fraturas-metacarpos-falanges/capitulos/` | `17_a_ultima_ficha.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/49-outras-fraturas-crianca/` | `video.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/49-outras-fraturas-crianca/capitulos/` | `01_abertura.py`<br>`02_osso_da_crianca.py`<br>`03_clavicula.py`<br>`04_umero_proximal_e_diafise.py`<br>`05_mao_e_carpo.py`<br>`06_coluna_da_crianca.py`<br>`07_pelve.py`<br>`08_quadril.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/49-outras-fraturas-crianca/capitulos/` | `09_espinha_e_tuberosidade_da_tibia.py`<br>`10_tibia_proximal_e_diafise.py`<br>`11_tornozelo_e_pe.py`<br>`12_revisao_e_questoes.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/arte/coruja/` | `compor.py`<br>`gerar.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/motor/` | `ambiente.py`<br>`comum.py`<br>`conferir.py`<br>`dicionario.py`<br>`entrega.py`<br>`figuras.py`<br>`fonemas.py`<br>`frase.py` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/motor/` | `google_tts.py`<br>`juntar_voz.py`<br>`montar.py`<br>`narrar.py`<br>`pente_fino.py`<br>`produzir.py`<br>`pronuncia.py`<br>`rodar-sempre.sh` | – | Não tem |
| Produção de campanhas e peças em `marketing/videos/motor/` | `tela.py`<br>`vigia.py`<br>`voz.py`<br>`voz_gemini.py`<br>`voz_padrao.py` | – | Não tem |
| Recursos exclusivos do Orto em `planejador/app/` | `main.tsx` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `adicionar_prova.py`<br>`amostras-cartas.mjs`<br>`anexar_imagem.py`<br>`apagar_questoes.py`<br>`capturar_telas.mjs`<br>`casar_prova.py`<br>`comum.py`<br>`corrigir_anuladas.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `deteccao.py`<br>`etiquetas.py`<br>`etiquetas_do_pdf.py`<br>`exportar_acervo_para_match.py`<br>`frases_livro.py`<br>`gerar_amostras_acesso.py`<br>`gerar_amostras_inicio.py`<br>`gerar_armario.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `gerar_arte_indicar.py`<br>`gerar_coruja.py`<br>`gerar_dragao.py`<br>`gerar_emblemas_provisorios.py`<br>`gerar_fogos_menu.py`<br>`gerar_fogueira_inicio.py`<br>`gerar_gato_cenas.py`<br>`gerar_gato_fofo.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `gerar_guerreiro.py`<br>`gerar_icones.py`<br>`gerar_icones_menu.py`<br>`gerar_icones_pixel.py`<br>`gerar_incidencia.py`<br>`gerar_mascote.py`<br>`gerar_objetos_salao.py`<br>`gerar_paginas_destino.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `gerar_pixel_inicio.py`<br>`gerar_progresso.py`<br>`gerar_provas_anteriores.py`<br>`gerar_resumao.py`<br>`gerar_shorts.py`<br>`gerar_sprites_inicio.py`<br>`juntar-funcoes.mjs`<br>`letras_alternativas.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `limpar_cauda.py`<br>`listar_com_imagem.py`<br>`livros.py`<br>`medir_desempenho.mjs`<br>`otimizar_imagens.py`<br>`otimizar_png.py`<br>`pos_aplicar.sh`<br>`publicar_pr.sh` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/` | `reextrair_figuras.py`<br>`remarcar_figuras.py`<br>`selecionar_completas.py`<br>`texto_pdf.py`<br>`validar_pela_bibliografia.py` | – | Não tem |
| Pintura das cenas em `scripts/` | `gerar_cena_admin.py`<br>`gerar_cena_arena.py`<br>`gerar_cena_atlas.py`<br>`gerar_cena_banner_classificacoes.py`<br>`gerar_cena_banner_ranking.py`<br>`gerar_cena_biblioteca.py`<br>`gerar_cena_cronograma.py`<br>`gerar_cena_encadernacao.py` | – | Não tem |
| Pintura das cenas em `scripts/` | `gerar_cena_estrada.py`<br>`gerar_cena_estufa.py`<br>`gerar_cena_ferreiro.py`<br>`gerar_cena_flashcards.py`<br>`gerar_cena_gabinete.py`<br>`gerar_cena_guilda.py`<br>`gerar_cena_inicio.py`<br>`gerar_cena_jardim.py` | – | Não tem |
| Pintura das cenas em `scripts/` | `gerar_cena_maestria.py`<br>`gerar_cena_mao.py`<br>`gerar_cena_observatorio.py`<br>`gerar_cena_portal.py`<br>`gerar_cena_quarto.py`<br>`gerar_cena_salao.py`<br>`gerar_cena_taverna.py`<br>`gerar_cena_tesouro.py` | – | Não tem |
| Pintura das cenas em `scripts/` | `gerar_cena_treino.py`<br>`gerar_cena_vila.py`<br>`gerar_cenario_ranking.py` | – | Não tem |
| Páginas para pesquisa em `scripts/` | `gerar_classificacoes_seo.py`<br>`gerar_guias_seo.py`<br>`gerar_resumos_seo.py`<br>`paginas_atlas_seo.py`<br>`paginas_aulas_seo.py`<br>`paginas_provas_antigas_seo.py`<br>`paginas_ultrassom_seo.py`<br>`textos_seo.py` | `scripts/sitePublico.ts` | Parcial |
| Ferramentas de produção e manutenção em `scripts/atlas3d/` | `montar_anatomia.mjs`<br>`preparar_assets.mjs`<br>`preparar_extras.mjs`<br>`vincular_questoes.mjs` | – | Não tem |
| Páginas para pesquisa em `scripts/atlas3d/` | `capturas_seo.mjs` | `scripts/sitePublico.ts` | Parcial |
| Ferramentas de produção e manutenção em `scripts/atlas3d/blender/` | `exportar_extras.py`<br>`exportar_feminino.py`<br>`inventario.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/aula/` | `estado.py`<br>`fila.py`<br>`montar.py`<br>`proximas.py` | – | Não tem |
| Conferência editorial em `scripts/biblioteca/` | `checar_comentarios.py` | `scripts/resumos/conferir.mjs` | Parcial |
| Ferramentas de produção e manutenção em `scripts/biblioteca/` | `cobertura.py`<br>`dossie_tema.py`<br>`fila_editorial.py`<br>`fila_teot_taro.py`<br>`lote_comentarios.py`<br>`medir_profundidade.py`<br>`trava_profundidade.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `acabamento.py`<br>`arena_premium.py`<br>`arquivo.py`<br>`atalhos_inicio.py`<br>`biblioteca.py`<br>`biblioteca_horas.py`<br>`bonfire_biblioteca.py`<br>`campoflorido.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `catacumba.py`<br>`caverna.py`<br>`coliseu.py`<br>`cortina.py`<br>`covil.py`<br>`cronograma_estrada.py`<br>`escadaria_cem.py`<br>`estufa.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `exportar_bonfire_biblioteca.py`<br>`exportar_login_biblioteca.py`<br>`floresta.py`<br>`forja.py`<br>`guilda_aprendizes.py`<br>`inicio_abrigo.py`<br>`inicio_cais.py`<br>`inicio_forja.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `inicio_neve.py`<br>`inicio_observatorio.py`<br>`inicio_praca.py`<br>`inicio_sala_natal.py`<br>`inicio_vale.py`<br>`jardim.py`<br>`laboratorio.py`<br>`livro_sessao.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `login_biblioteca_natal.py`<br>`masmorra.py`<br>`otimizar_biblioteca.py`<br>`paisagens.py`<br>`passarela.py`<br>`pintor.py`<br>`podio.py`<br>`praia.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `promo.py`<br>`ruinas.py`<br>`salao.py`<br>`salao_campeoes.py`<br>`salao_cem.py`<br>`templo.py`<br>`torre.py`<br>`travessia.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `treino.py`<br>`video_anel.py`<br>`video_cirurgia.py`<br>`video_consultorio.py`<br>`video_escada_gmfcs.py`<br>`video_fortaleza.py`<br>`video_imagem.py`<br>`video_mao.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `video_oficina.py`<br>`video_pediatria.py`<br>`video_prova.py`<br>`video_reabilitacao.py`<br>`video_sombras.py`<br>`video_tribunal.py`<br>`video_urgencia.py`<br>`vila.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/` | `vilarejo.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/cenarios/steampunk/` | `parada_da_vila.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/ci/` | `impacto.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/classificacoes/` | `gerar.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/comentarios-resumos/` | `aplicar.py`<br>`catalogo.py`<br>`montar.py`<br>`pendencias.py`<br>`roteiro-print.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/conquistas/` | `gerar_expectativas.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/conteudo/` | `sincronizar.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/design/` | `comparar_visual.py`<br>`conferir_pngs.py`<br>`medir_inicio.mjs`<br>`testar_design.sh` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/eventos/` | `gerar.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/flashcards/` | `autorais.py`<br>`cronograma.py`<br>`lacunas.py`<br>`medir_desempenho.mjs`<br>`prioridade.py`<br>`testar_ambiente_vivo.mjs`<br>`testar_continuidade.mjs`<br>`testar_estacoes.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/flashcards/` | `testar_fluidez.mjs`<br>`testar_inicio_familiar.mjs`<br>`testar_leitores.mjs`<br>`testar_paisagens.mjs`<br>`testar_percurso.mjs`<br>`testar_tutorial.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/gato_cenas/` | `__init__.py`<br>`base.py`<br>`parte_a.py`<br>`parte_b.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/juridico/` | `arquivar_planos.mjs`<br>`hash_planos.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/macbook/` | `preparar.sh` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/mao/` | `biblioteca_local.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/musica/` | `conferir.py`<br>`gerar.py`<br>`sintese.py`<br>`temas.py`<br>`testar_mix.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/natal/` | `arvore.py`<br>`boneco.py`<br>`cenario_abrigo.py`<br>`cenario_acampamento.py`<br>`cenario_cais.py`<br>`cenario_cronograma.py`<br>`cenario_forja.py`<br>`cenario_neve.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/natal/` | `cenario_observatorio.py`<br>`cenario_praca.py`<br>`coruja_cachecol.py`<br>`fio_topo.py`<br>`guirlanda.py`<br>`hd2d.py`<br>`interacoes_inicio.py`<br>`luzes_chale.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/natal/` | `molduras_paginas.py`<br>`paginas_natalinas.py`<br>`passagens.py`<br>`treinar.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/planejador/` | `capturas.mjs`<br>`miniaturas.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/planejador/blender/` | `converter.py`<br>`exportar_geometria.ts`<br>`implantes.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/simulados/` | `aplicar_lote.py`<br>`auditar_estilo.py`<br>`enriquecer.py`<br>`exemplo_lote.py`<br>`extrair_capitulo.py`<br>`mapear_banca.py`<br>`registro.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/sprites/` | `acabamento_coruja.py`<br>`animais.py`<br>`aranha.py`<br>`assar.py`<br>`cavaleiro.py`<br>`cavaleiro2d.py`<br>`cavaleiro_chibi.py`<br>`cem_cavaleiros.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/sprites/` | `cem_chamas_medalhas.py`<br>`cem_estandartes.py`<br>`cogumelo.py`<br>`convite_bichos.py`<br>`coruja_nova.py`<br>`coruja_poses.py`<br>`corvo.py`<br>`dragao.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/sprites/` | `enfeites_a.py`<br>`enfeites_b.py`<br>`enfeites_c.py`<br>`enfeites_d.py`<br>`ent.py`<br>`escaravelho.py`<br>`espada_fogueira.py`<br>`esqueleto.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/sprites/` | `estacoes.py`<br>`goblin.py`<br>`golem.py`<br>`gosma.py`<br>`guardiao.py`<br>`heroi.py`<br>`indice.py`<br>`leitor_biblioteca.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/sprites/` | `login_biblioteca.py`<br>`luz_bichos.py`<br>`mimico.py`<br>`morcego.py`<br>`motor.py`<br>`raptor.py`<br>`serpente.py`<br>`vfx.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/subtemas/` | `ombro-cotovelo.py`<br>`reclassificar.py` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/ultrassom/` | `captura.mjs`<br>`hub_imagens.py`<br>`previa.mjs`<br>`prints_hub.mjs` | – | Não tem |
| Ferramentas de produção e manutenção em `scripts/videoaulas/` | `gerar_dados.mjs`<br>`gerar_ligacoes.mjs` | – | Não tem |
| Entrada e configuração em `src/` | `config.ts`<br>`main.tsx` | `src/main.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/admin/` | `imagensQuestao.ts`<br>`nav.tsx`<br>`rotas.ts` | – | Não tem |
| Consulta administrativa em `src/admin/dados/` | `consultas.ts`<br>`painel.tsx`<br>`perfilNaLista.ts` | `src/admin/pessoas.ts` | Parcial |
| Recursos exclusivos do Orto em `src/admin/dados/` | `antiFlood.ts`<br>`canais.ts`<br>`hub.ts`<br>`metas.ts`<br>`negocio.ts`<br>`projecao.ts`<br>`prontas.ts`<br>`risco.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/admin/dados/` | `usoSupabase.ts` | – | Não tem |
| Consulta administrativa em `src/admin/modulos/` | `Catalogo.tsx`<br>`Explorador.tsx`<br>`Ficha.tsx`<br>`HistoricoRodadas.tsx`<br>`Inicio.tsx`<br>`central.tsx`<br>`dia.tsx`<br>`qualidade.tsx` | `src/admin/Admin.tsx`<br>`src/admin/Estudo.tsx` | Parcial |
| Consulta administrativa em `src/admin/modulos/` | `ritmo.tsx`<br>`semanaTipica.tsx` | `src/admin/Admin.tsx`<br>`src/admin/Estudo.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/admin/modulos/` | `Ajustes.tsx`<br>`Assinaturas.tsx`<br>`Avisos.tsx`<br>`Campanhas.tsx`<br>`Cartas.tsx`<br>`ClassificacoesAdmin.tsx`<br>`Cobrancas.tsx`<br>`Crescimento.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/admin/modulos/` | `Envios.tsx`<br>`Exportar.tsx`<br>`HubEmails.tsx`<br>`Metas.tsx`<br>`Opinioes.tsx`<br>`Prontas.tsx`<br>`PulsoCrescimento.tsx`<br>`Receita.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/admin/modulos/` | `Seguranca.tsx`<br>`ShortsAdmin.tsx`<br>`UsoSupabase.tsx`<br>`VideosAdmin.tsx`<br>`calendario.tsx`<br>`cartas-comum.tsx`<br>`cartasLote.tsx`<br>`conversaoEstudo.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/admin/modulos/` | `crescimentoHub.tsx`<br>`fila.tsx`<br>`metasResumo.tsx`<br>`riscoAbandono.tsx`<br>`taxaPix.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/admin/ui/` | `Icone.tsx`<br>`ResumoPessoa.tsx`<br>`SeloClassificacoes.tsx`<br>`SeloUltrassom.tsx`<br>`SeloVideo.tsx`<br>`formato.ts`<br>`graficos.tsx`<br>`kit.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/admin/ui/` | `linhas.tsx`<br>`resumosVisuais.tsx`<br>`sobreposicoes.tsx`<br>`tabela.tsx`<br>`torres.tsx` | – | Não tem |
| Anatomia e controles em `src/atlas3d/` | `config.ts` | `src/atlas3d/config.ts` | Igual |
| Anatomia e controles em `src/atlas3d/` | `tipos.ts` | `src/atlas3d/tipos.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `anatomia.ts` | `src/atlas3d/dados/anatomia.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `faixas.ts` | `src/atlas3d/dados/faixas.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `modos.ts` | `src/atlas3d/dados/modos.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `nomes.ts` | `src/atlas3d/dados/nomes.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `nomesPt.ts` | `src/atlas3d/dados/nomesPt.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `regioes.ts` | `src/atlas3d/dados/regioes.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `relacoes.ts` | `src/atlas3d/dados/relacoes.ts` | Igual |
| Anatomia e controles em `src/atlas3d/dados/` | `temasEstudo.ts` | `src/atlas3d/dados/temasEstudo.ts` | Igual |
| Recursos exclusivos do Orto em `src/atlas3d/dados/` | `fichas.ts` | – | Não tem |
| Anatomia e controles em `src/atlas3d/ui/` | `CartaoRapido.tsx` | `src/atlas3d/ui/CartaoRapido.tsx` | Parcial |
| Anatomia e controles em `src/atlas3d/ui/` | `FichaGeral.tsx` | `src/atlas3d/ui/FichaGeral.tsx` | Parcial |
| Anatomia e controles em `src/atlas3d/ui/` | `GuiaControles.tsx` | `src/atlas3d/ui/GuiaControles.tsx` | Parcial |
| Anatomia e controles em `src/atlas3d/ui/` | `ModalDetalhes.tsx` | `src/atlas3d/ui/ModalDetalhes.tsx` | Igual |
| Anatomia e controles em `src/atlas3d/ui/` | `Navegador.tsx` | `src/atlas3d/ui/Navegador.tsx` | Parcial |
| Anatomia e controles em `src/atlas3d/ui/` | `PainelFicha.tsx` | `src/atlas3d/ui/PainelFicha.tsx` | Parcial |
| Anatomia e controles em `src/atlas3d/ui/` | `cor.ts` | `src/atlas3d/ui/cor.ts` | Igual |
| Recursos exclusivos do Orto em `src/atlas3d/ui/` | `ConviteAtlas.tsx` | – | Não tem |
| Leitura e catálogo em `src/biblioteca/` | `EstudarAssunto.tsx`<br>`PortaLeitura.tsx`<br>`ancoras.ts`<br>`conteudo.ts`<br>`estante.ts`<br>`juntar.ts`<br>`porta.ts`<br>`recomendar.ts` | `src/biblioteca/Leitor.tsx`<br>`src/biblioteca/dados.ts` | Parcial |
| Leitura e catálogo em `src/biblioteca/` | `tipos.ts`<br>`usarBiblioteca.ts` | `src/biblioteca/Leitor.tsx`<br>`src/biblioteca/dados.ts` | Parcial |
| Recursos exclusivos do Orto em `src/biblioteca/` | `FrasesDoTema.tsx`<br>`conquistas.ts`<br>`semCopia.ts`<br>`tempoLeitura.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/biblioteca/sala/` | `BarraFiltros.tsx`<br>`Biblioteca.tsx`<br>`BuscaPrincipal.tsx`<br>`CenaSalao.tsx`<br>`CorujaPixel.tsx`<br>`Inspecao.tsx`<br>`Lista.tsx`<br>`Mesa.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/biblioteca/sala/` | `NatalSalao.tsx`<br>`arrumar.ts`<br>`comum.ts`<br>`sons.ts`<br>`usarSalao.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/biblioteca/salao/` | `PrateleiraVazia.tsx`<br>`Sprite.tsx`<br>`raros.ts`<br>`segredos.ts`<br>`sprites.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/chatgpt/` | `bolinha.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/classificacoes/` | `ClassificacaoCitada.tsx`<br>`dados.ts` | – | Não tem |
| Apresentação dos planos em `src/componentes/` | `CartaoPlanos.tsx` | `src/paginas/Planos.tsx` | Parcial |
| Conta e acesso em `src/componentes/` | `BotaoGoogle.tsx`<br>`ModalConfirmarEmail.tsx`<br>`PortaoConta.tsx` | `src/treino/Conta.tsx`<br>`src/treino/Login.tsx` | Parcial |
| Dados do perfil em `src/componentes/` | `CompletarPerfil.tsx` | `src/treino/nome.ts`<br>`src/treino/minha/perfil.ts` | Parcial |
| Dados e indicadores em `src/componentes/` | `DesempenhoDetalhado.tsx`<br>`GraficosDesempenho.tsx` | `src/treino/desempenho/calculos.ts`<br>`src/treino/temas/ranking.ts` | Parcial |
| Edições nacionais em `src/componentes/` | `ChamadaSimuladoNacional.tsx` | `src/treino/nacional/api.ts`<br>`src/treino/nacional/regras.ts` | Parcial |
| Interface em `src/componentes/` | `EsperaPixel.tsx`<br>`Estados.tsx`<br>`Icone.tsx`<br>`IconePixel.tsx` | `src/App.tsx`<br>`src/componentes/portal/IconeMenu.tsx` | Parcial |
| Início e exemplos em `src/componentes/` | `AmostraQuestao.tsx`<br>`CartaoQuestaoDoDia.tsx`<br>`CartaoStreak.tsx` | `src/inicio/Amostra.tsx`<br>`src/inicio/Painel.tsx` | Parcial |
| Planejamento em `src/componentes/` | `AteAProva.tsx`<br>`ContaDias.tsx`<br>`TrocaCronograma.tsx` | `src/treino/Cronograma.tsx`<br>`src/treino/plano/roteiro.ts` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/` | `AcoesDeEmail.tsx`<br>`AmpliarPlano.tsx`<br>`AtalhoFlashcards.tsx`<br>`AvisoArmazenamento.tsx`<br>`AvisoBloqueioDiario.tsx`<br>`AvisoCofre.tsx`<br>`AvisoCookies.tsx`<br>`AvisoTermos.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/` | `AvisoVencimento.tsx`<br>`BolinhaChatGPT.tsx`<br>`BordaDeFogo.tsx`<br>`CaixasAssinante.tsx`<br>`CampoServico.tsx`<br>`CamposEtapa.tsx`<br>`CartaoCripta.tsx`<br>`CenasPixel.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/` | `ChamaPixel.tsx`<br>`Confirmar.tsx`<br>`ConviteCompartilhar.tsx`<br>`ConviteDiario.tsx`<br>`ConviteLimiteSobDemanda.tsx`<br>`CrachaPixel.tsx`<br>`EmblemasFlashcards.tsx`<br>`ErroDePagina.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/` | `IconeWhatsapp.tsx`<br>`Inventario.tsx`<br>`JanelaCentral.tsx`<br>`LimiteRespostas.tsx`<br>`MascoteAcesso.tsx`<br>`NovidadeSimulados.tsx`<br>`Painel.tsx`<br>`Premium.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/` | `QuadroAtlas.tsx`<br>`QuadroUltrassom.tsx`<br>`Recibos.tsx`<br>`RelogioPixel.tsx`<br>`RenovacaoPix.tsx`<br>`ResumoAssinatura.tsx`<br>`SecaoIndique.tsx`<br>`SeloNovo.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/` | `ServicoRanking.tsx`<br>`VitrineAssinante.tsx`<br>`anuncioVideo.ts` | – | Não tem |
| Sessão e leitura em `src/componentes/` | `Atalhos.tsx`<br>`CartaoQuestao.tsx`<br>`FonteComentario.tsx`<br>`MapaQuestoes.tsx`<br>`ModalFimSessao.tsx`<br>`NivelCobranca.tsx`<br>`NotasQuestao.tsx`<br>`ecoAlternativa.ts` | `src/treino/Sessao.tsx`<br>`src/treino/sessao/Questao.tsx` | Parcial |
| Sincronização em `src/componentes/` | `IndicadorSincronia.tsx` | `src/treino/sincronia.ts`<br>`src/treino/avisosVistos.ts` | Parcial |
| Álbum e conquistas em `src/componentes/` | `Medalha.tsx` | `src/treino/conquistas/motor.ts` | Parcial |
| Entrada em `src/componentes/acesso/` | `JornadaAcesso.tsx`<br>`QuestaoAcesso.tsx`<br>`rodizioAcesso.ts` | `src/treino/Acesso.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/acesso/` | `CenaPortal.tsx`<br>`CorujaDoPainel.tsx` | – | Não tem |
| Estudo e simulados em `src/componentes/admin/` | `contadores.ts`<br>`estudoHoje.ts`<br>`montagemSimulado.ts` | `src/admin/Estudo.tsx`<br>`src/admin/montagem.ts` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/admin/` | `agora.ts`<br>`conciliarCartoes.ts`<br>`contasTeste.ts`<br>`exportacao.ts`<br>`financeiro.ts`<br>`formatos.ts`<br>`ganhos.ts`<br>`lidos.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/admin/` | `modelosEmail.ts`<br>`pagamentos.ts`<br>`receita.ts`<br>`rotulos.ts`<br>`servicosConhecidos.ts`<br>`sinais.ts`<br>`todasCartas.ts`<br>`usarRpc.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/cem/` | `Abas.tsx`<br>`Arena.tsx`<br>`Classificacao.tsx`<br>`Escadaria.tsx`<br>`Jornada.tsx`<br>`Movimento.tsx`<br>`regras.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/conta/` | `PecasConta.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/convite/` | `BichoCarta.tsx`<br>`CartaConvite.tsx`<br>`regras.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/cronograma/` | `CenaOficina.tsx`<br>`CenaTorre.tsx`<br>`VisitaCronograma.tsx` | – | Não tem |
| Calendário em `src/componentes/desempenho/` | `Calendario.tsx` | `src/treino/desempenho/Calendario.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/desempenho/` | `NotaEstimada.tsx`<br>`ResultadoCronograma.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/espera/` | `GatoEspera.tsx`<br>`cenas.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/flashcards/` | `CenaArquivo.tsx`<br>`PanoramaFlashcards.tsx` | – | Não tem |
| Destaques e progresso em `src/componentes/inicio/` | `BannersDestaque.tsx`<br>`EstanteResumos.tsx`<br>`PainelSequencia.tsx` | `src/inicio/Painel.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/inicio/` | `CaminhoProva.tsx`<br>`estagiosFogueira.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/inicio/cena/` | `CenaDiorama.tsx`<br>`EstacaoVapor.tsx`<br>`Nevasca.tsx`<br>`cenarios.ts`<br>`clima.ts`<br>`roteiros.ts` | – | Não tem |
| Destaques e progresso em `src/componentes/inicio/jornada/` | `Jornada.tsx` | `src/inicio/Painel.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/mascote/` | `DragaoPixel.tsx`<br>`GatoPixel.tsx`<br>`Mascote.tsx`<br>`comportamentos.ts`<br>`falas.ts`<br>`falasBichos.ts`<br>`luz.ts`<br>`sprites.ts` | – | Não tem |
| Navegação em `src/componentes/portal/` | `IconePixel.tsx`<br>`rotas.ts` | `src/componentes/portal/rotas.ts`<br>`src/componentes/portal/IconeMenu.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/portal/` | `FogueiraDoMenu.tsx`<br>`NatalMenu.tsx`<br>`Visitantes.tsx` | – | Não tem |
| Painéis de revisão em `src/componentes/revisao/` | `AnaliseRevisao.tsx`<br>`ComplementosRevisao.tsx`<br>`ErrosAposSessao.tsx`<br>`GraficoRevisao.tsx`<br>`NavegacaoRevisao.tsx`<br>`PreviaRevisao.tsx`<br>`ResultadoRevisao.tsx` | `src/treino/revisao/Revisao.tsx`<br>`src/treino/sessao/RevisaoDepois.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/componentes/revisao/` | `CenaRevisao.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/vendas/` | `AvisoAbertura.tsx`<br>`AvisoPrecoGuardado.tsx`<br>`CartoesPlanos.tsx`<br>`IconesPagamento.tsx`<br>`PizzaPixel.tsx`<br>`PreviaCronograma.tsx`<br>`SecaoAtlas.tsx`<br>`SecaoBiblioteca.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/vendas/` | `SecaoClassificacoes.tsx`<br>`SecaoUltrassom.tsx`<br>`usarRevelar.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/componentes/vila/` | `TopoVila.tsx`<br>`cenas.ts` | – | Não tem |
| Álbum e conquistas em `src/conquistas/` | `CartaoConquista.tsx`<br>`catalogoAvisos.ts`<br>`chaves.ts`<br>`motorAvisos.ts` | `src/treino/conquistas/motor.ts` | Parcial |
| Conta e acesso em `src/conta/` | `administrador.ts`<br>`confirmacaoPendente.ts`<br>`erros.ts`<br>`google.ts`<br>`passagem.ts`<br>`retornoAuth.ts`<br>`supabase.ts` | `src/treino/Conta.tsx`<br>`src/treino/Login.tsx` | Parcial |
| Dados do perfil em `src/conta/` | `passosPerfil.ts`<br>`perfilEstudo.ts`<br>`perfilPendente.ts` | `src/treino/nome.ts`<br>`src/treino/minha/perfil.ts` | Parcial |
| Planejamento em `src/conta/` | `cronograma.ts` | `src/treino/Cronograma.tsx`<br>`src/treino/plano/roteiro.ts` | Parcial |
| Recursos exclusivos do Orto em `src/conta/` | `aparelho.ts`<br>`consentimento.ts`<br>`dias.ts`<br>`emailsAutomaticos.ts`<br>`emailsMarco.ts`<br>`estadoAssinatura.ts`<br>`exclusao.ts`<br>`feitos.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/conta/` | `imagemSuporte.ts`<br>`indicacao.ts`<br>`marcasDia.ts`<br>`origem.ts`<br>`perfilRanking.ts`<br>`periodoPix.ts`<br>`plano.ts`<br>`precoAntigo.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/conta/` | `premium.ts`<br>`recibo.ts`<br>`resumoAcesso.ts`<br>`suporte.ts`<br>`termos.ts`<br>`vitrineAcesso.ts` | – | Não tem |
| Sincronização em `src/conta/` | `avisosVistos.ts`<br>`modeloSync.ts` | `src/treino/sincronia.ts`<br>`src/treino/avisosVistos.ts` | Parcial |
| Recursos exclusivos do Orto em `src/convite/` | `ConviteAssinar.tsx` | – | Não tem |
| Acervo e identificadores em `src/dados/` | `acervo.ts`<br>`comentarios.ts`<br>`edicoes.ts`<br>`embaralhar.ts`<br>`letrasAcervo.ts`<br>`tipos.ts`<br>`usarIndice.ts` | `src/treino/acervo.ts`<br>`src/treino/tipos.ts` | Parcial |
| Apresentação dos planos em `src/dados/` | `planos.ts`<br>`vendas.ts` | `src/paginas/Planos.tsx` | Parcial |
| Dados e indicadores em `src/dados/` | `coresAreas.ts`<br>`desempenho.ts`<br>`exemploDesempenho.ts`<br>`gruposAssuntos.ts`<br>`incidencia.ts`<br>`notasComentario.ts`<br>`turma.ts` | `src/treino/desempenho/calculos.ts`<br>`src/treino/temas/ranking.ts` | Parcial |
| Edições nacionais em `src/dados/` | `apiSimuladoNacional.ts`<br>`provaNacional.ts`<br>`simuladoNacional.ts` | `src/treino/nacional/api.ts`<br>`src/treino/nacional/regras.ts` | Parcial |
| Início e exemplos em `src/dados/` | `frasesInicio.ts`<br>`rodizioAmostras.ts` | `src/inicio/Amostra.tsx`<br>`src/inicio/Painel.tsx` | Parcial |
| Planejamento em `src/dados/` | `calendarioCronograma.ts`<br>`calendarioProvas.ts`<br>`cronogramaMao.ts`<br>`hubCronograma.ts`<br>`planoEstudo.ts`<br>`revisoesPainel.ts`<br>`ritmos.ts`<br>`vistaCronograma.ts` | `src/treino/Cronograma.tsx`<br>`src/treino/plano/roteiro.ts` | Parcial |
| Recursos exclusivos do Orto em `src/dados/` | `carregarResumao.ts`<br>`cofre.ts`<br>`frasesAdiantar.ts`<br>`modalidades.ts`<br>`painelMao.ts`<br>`resumao.ts` | – | Não tem |
| Álbum e conquistas em `src/dados/` | `imagensEmblemas.ts` | `src/treino/conquistas/motor.ts` | Parcial |
| Dados locais em `src/estado/` | `armazenamento.ts`<br>`backup.ts`<br>`metasRevisao.ts`<br>`preferencias.ts`<br>`usarArmazenado.ts`<br>`usarContextoLocal.ts` | `src/treino/historico.ts`<br>`src/treino/backupEstudo.ts` | Parcial |
| Recursos exclusivos do Orto em `src/estado/` | `aparencia.ts`<br>`limiteDiario.ts`<br>`paisagemTreinar.ts`<br>`resumaoLido.ts`<br>`termos.ts` | – | Não tem |
| Sessão e leitura em `src/estado/` | `ordemExibida.ts`<br>`preferenciasSessao.ts`<br>`sessao.ts` | `src/treino/Sessao.tsx`<br>`src/treino/sessao/Questao.tsx` | Parcial |
| Álbum e conquistas em `src/estado/` | `usarConquistas.ts` | `src/treino/conquistas/motor.ts` | Parcial |
| Recursos exclusivos do Orto em `src/eventos/` | `ArteConquista.tsx`<br>`ConquistasDoDia.tsx`<br>`GatoBiblioteca.tsx`<br>`PreferenciaEncontros.tsx`<br>`conquistasDia.ts`<br>`memoria.ts`<br>`preferencias.ts`<br>`regras.ts` | – | Não tem |
| Agenda de cartões em `src/flashcards/` | `aprendizagem.ts`<br>`rotaNaTela.ts`<br>`tipos.ts` | `src/flashcards/agenda.ts`<br>`src/flashcards/Pagina.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/flashcards/` | `conquistas.ts`<br>`continuidade.ts`<br>`cronograma.ts`<br>`emblemas.ts`<br>`fundo.ts`<br>`opiniao.ts`<br>`rotaCronograma.ts`<br>`servidor.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/` | `travasServidor.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/biblioteca/` | `estacoes.ts`<br>`filtroAssunto.ts`<br>`horas.ts`<br>`sessao.ts` | – | Não tem |
| Estudo de cartões em `src/flashcards/componentes/` | `Cartao.tsx`<br>`Entrada.tsx`<br>`Estudo.tsx`<br>`FiltroAssuntos.tsx`<br>`Texto.tsx`<br>`Visualizador.tsx` | `src/flashcards/Estudo.tsx`<br>`src/flashcards/Conteudo.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/flashcards/componentes/` | `AparenciaFlashcards.tsx`<br>`AuraDeFogo.tsx`<br>`Cenario.tsx`<br>`Chaves.tsx`<br>`ClimaEstudo.tsx`<br>`CortinaPixels.tsx`<br>`DiarioBiblioteca.tsx`<br>`Dica.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/componentes/` | `EstacoesBiblioteca.tsx`<br>`FundoBiblioteca.tsx`<br>`Hud.tsx`<br>`LeitoresBiblioteca.tsx`<br>`ModalJogo.tsx`<br>`RankingCripta.tsx`<br>`Salas.tsx`<br>`Sprite.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/componentes/` | `Tutorial.tsx`<br>`Volume.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/dados/` | `acervo.ts`<br>`baralhoDemo.ts`<br>`faixas.ts`<br>`sprites.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/efeitos/` | `ambiente.ts`<br>`assados.ts`<br>`ataques.ts`<br>`audioArquivo.ts`<br>`bestas.ts`<br>`cenariosPintados.ts`<br>`cicloExterior.ts`<br>`deslizar.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/efeitos/` | `fauna.ts`<br>`icones.ts`<br>`mixBiblioteca.ts`<br>`numerosPixel.ts`<br>`paisagens.ts`<br>`palco.ts`<br>`personagens.ts`<br>`pintorCenas.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/efeitos/` | `pintura.ts`<br>`pixel.ts`<br>`sons.ts`<br>`tabuleiros.ts`<br>`texturas.ts`<br>`vfxIndice.ts`<br>`vfxPorAndar.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/flashcards/motor/` | `aleatorio.ts`<br>`altar.ts`<br>`bestiario.ts`<br>`herois.ts`<br>`hipnose.ts`<br>`regras.ts`<br>`selecao.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/marca/` | `Simbolo.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/natal/` | `ChocolateNatal.tsx`<br>`EnfeitesInicio.tsx`<br>`EnfeitesTreinar.tsx`<br>`InteracoesInicio.tsx`<br>`MolduraNatal.tsx`<br>`PassagemNatal.tsx`<br>`modoNatal.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/paginas/dev/` | `PreviaConquistas.tsx`<br>`PreviaConvite.tsx`<br>`PreviaCoruja.tsx`<br>`PreviaGato.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/` | `ativos.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/aprender/` | `Aprender.tsx`<br>`licoes.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/casca/` | `Glossario.tsx`<br>`Inicio.tsx`<br>`Marca.tsx`<br>`Protecao.tsx`<br>`rotas.ts`<br>`verbetes.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/estudio/` | `Estudio.tsx`<br>`ModeloImplante.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/modulos/` | `Modulo3D.tsx`<br>`ModuloFraturaRX.tsx`<br>`ModuloHexapode.tsx`<br>`ModuloHtoAtjReal.tsx`<br>`ModuloPanoramica.tsx`<br>`ModuloPerfil.tsx`<br>`ModuloSchatzkerRx.tsx`<br>`Modulos.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/modulos/` | `OssoRx.tsx`<br>`casoPanoramica.ts`<br>`ui.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/nucleo/` | `atj.ts`<br>`booleanas.ts`<br>`calibracao.ts`<br>`canalFemoral.ts`<br>`fantoma.ts`<br>`fragmentos.ts`<br>`geometria.ts`<br>`hexapode.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/nucleo/` | `historico.ts`<br>`implantes.ts`<br>`malhaImplante.ts`<br>`membro.ts`<br>`osteotomia.ts`<br>`perfilJoelho.ts`<br>`placas.ts`<br>`plano.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/nucleo/` | `rigido3d.ts`<br>`silhueta.ts`<br>`tabelasPdf.ts`<br>`visao.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/ui/` | `App.tsx`<br>`BarraExportar.tsx`<br>`Relatorio.tsx`<br>`RelatorioModulo.tsx`<br>`casos.ts`<br>`dadosExportacao.ts`<br>`desenho.ts`<br>`dicom.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/planejador/ui/` | `exportar.ts`<br>`imagemFantoma.ts`<br>`sprites.ts` | – | Não tem |
| Conta e acesso em `src/servicos/` | `supabase.ts` | `src/treino/Conta.tsx`<br>`src/treino/Login.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/shorts/` | `Icones.tsx`<br>`Vitrine.tsx`<br>`dados.ts`<br>`som.ts`<br>`sorteio.ts`<br>`volta.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/` | `atividade.ts`<br>`ligacoes.ts`<br>`numeros.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/cena/` | `anisotropia.ts`<br>`compressao.ts`<br>`corte.ts`<br>`fasciculos.ts`<br>`fluxo.ts`<br>`manobra.ts`<br>`mensagens.ts`<br>`mira.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/cena/` | `obstetricia.ts`<br>`realce.ts`<br>`rotulos.ts`<br>`tecidos.ts`<br>`trabalhador.ts`<br>`voxelizar.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/motor/` | `flow.ts`<br>`math.ts`<br>`morphology.ts`<br>`probe.ts`<br>`simulate.ts`<br>`speckle.ts`<br>`surface.ts`<br>`tissues.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/motor/` | `volume.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/` | `giro.ts`<br>`index.ts`<br>`modelos.ts`<br>`normais.ts`<br>`papel.ts`<br>`patologias.ts`<br>`tipos.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/abdome/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/cotovelo/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/coxa/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/efast/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/joelho/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/mao/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/obstetricia/` | `biometria.ts`<br>`index.ts`<br>`modelo.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/ombro/` | `caixa.ts`<br>`cortes.ts`<br>`index.ts`<br>`nervos.ts`<br>`papel.ts`<br>`tendoes.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/pe/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/pelve/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/perna/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/pescoco/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/punho/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/quadril/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/quadril-bebe/` | `index.ts`<br>`modelo.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/regioes/tornozelo/` | `index.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/ui/` | `Silhueta.tsx`<br>`Tour.tsx`<br>`agulha.ts`<br>`cena3d.ts`<br>`desafio.ts`<br>`grafNaTela.ts`<br>`nomesNoCorte.ts`<br>`obstetricia3d.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/ultrassom/ui/` | `transdutor3d.ts` | – | Não tem |
| Acervo e identificadores em `src/util/` | `id.ts` | `src/treino/acervo.ts`<br>`src/treino/tipos.ts` | Parcial |
| Dados do perfil em `src/util/` | `primeiroNome.ts` | `src/treino/nome.ts`<br>`src/treino/minha/perfil.ts` | Parcial |
| Interface em `src/util/` | `rotas.ts` | `src/App.tsx`<br>`src/componentes/portal/IconeMenu.tsx` | Parcial |
| Recursos exclusivos do Orto em `src/util/` | `cpf.ts`<br>`extenso.ts`<br>`imagemStreak.ts`<br>`nomeRanking.ts` | – | Não tem |
| Tela e imagens em `src/util/` | `imagemQuestao.ts`<br>`preCarga.ts`<br>`usarMedia.ts` | `src/atlas3d/ped.tsx`<br>`src/treino/imagens.ts` | Parcial |
| Recursos exclusivos do Orto em `src/videoaulas/` | `AulaVideo.tsx`<br>`AvisoIA.tsx`<br>`AvisoVideoNovo.tsx`<br>`EstudeOTema.tsx`<br>`PlayerYoutube.tsx`<br>`QuadroVideos.tsx`<br>`QuestaoCapitulo.tsx`<br>`VideoDoTema.tsx` | – | Não tem |
| Recursos exclusivos do Orto em `src/videoaulas/` | `agenda.ts`<br>`atividade.ts`<br>`avisos.ts`<br>`catalogo.ts`<br>`conquistas.ts`<br>`fila.ts`<br>`progresso.ts`<br>`progressoLeve.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/videoaulas/` | `sorteio.ts` | – | Não tem |
| Recursos exclusivos do Orto em `src/videoaulas/dados/` | `todos.ts` | – | Não tem |
| Recursos exclusivos do Orto em `supabase/functions/_shared/` | `cartas-prova.ts`<br>`cartas-versoes.ts`<br>`cartas.ts`<br>`cobranca-mercado-pago.ts`<br>`email.ts`<br>`http.ts`<br>`hub-regras.ts`<br>`modelo-email.ts` | – | Não tem |
| Recursos exclusivos do Orto em `supabase/functions/_shared/` | `pix.ts`<br>`precos.ts`<br>`preferencias.ts` | – | Não tem |
| Recursos exclusivos do Orto em `supabase/functions/chatgpt/` | `ferramentas.ts` | – | Não tem |
| Recursos exclusivos do Orto em `supabase/functions/excluir-conta/` | `handler.ts` | – | Não tem |
| Recursos exclusivos do Orto em `supabase/functions/suporte/` | `carta.ts` | – | Não tem |
| Dados de estudo e conta em `supabase/migrations/` | `202609120001_contas_e_progresso.sql`<br>`202610130100_flashcards_limite_e_progresso.sql`<br>`202610151700_progresso_incremental.sql`<br>`202610171300_sincronizar_progresso_restaurado.sql` | `supabase/migrations/20261221225242_progresso_ped.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `20261117120318_sincronizar_sessao_treino.sql` | `supabase/migrations/20261222002200_sessao_ped.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `202609290100_painel_admin.sql`<br>`202609290200_painel_admin_2.sql`<br>`202610031200_painel_admin_3.sql`<br>`202610060100_perfil_estudo_admin.sql`<br>`202610060400_acerto_real_admin.sql`<br>`202610220000_cache_painel_admin.sql` | `supabase/migrations/20261222011800_painel_ped.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `202610050100_editor_questoes.sql`<br>`202610050200_imagens_questoes_admin.sql` | `supabase/migrations/20261222112000_edicoes_questoes.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `202610070400_turma_recalculo.sql` | `supabase/migrations/20261222140000_turma_ped.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `20261114020000_relatos_lidos.sql` | `supabase/migrations/20261222141000_relatos_ped.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `202609230001_avaliacao_comentarios.sql`<br>`202609280200_avaliacoes_comentario_admin.sql`<br>`20261113040000_nota_comentarios.sql` | `supabase/migrations/20261222200000_avaliacoes_comentario_ped.sql` | Parcial |
| Dados de estudo e conta em `supabase/migrations/` | `202610191200_simulado_nacional_v2.sql` | `supabase/migrations/20261222221000_simulado_nacional.sql` | Parcial |
| Outras migrações do Orto em `supabase/migrations/` | `202609190001_paywall_planos.sql`<br>`202609212300_ranking_publico.sql`<br>`202609221200_ranking_periodo.sql`<br>`202609221800_ranking_ignora_reinicio.sql`<br>`202609231200_ranking_nome_fixo.sql`<br>`202609231300_ranking_nome_completo.sql`<br>`202609231400_ranking_todos.sql`<br>`202609231450_admin_assinaturas.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202609232000_ranking_apelido_livre.sql`<br>`202609261540_admin_eventos.sql`<br>`202609270900_aceites_assinatura.sql`<br>`202609280001_ranking_movimento_diario.sql`<br>`202609280100_ranking_movimento_rpg.sql`<br>`202609280300_admin_sem_limite.sql`<br>`202609300100_recursos_pagos.sql`<br>`202610010100_admin_lidos.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202610011700_pagamentos_pix.sql`<br>`202610021900_conquistas_vitrine.sql`<br>`202610040100_emails_lembretes.sql`<br>`202610040200_indicacoes.sql`<br>`202610060200_renovacao_pix_dia.sql`<br>`202610060300_lembretes_sem_spam.sql`<br>`202610070100_origem_cadastro.sql`<br>`202610070200_cronograma_simulados.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202610070300_ranking_top100.sql`<br>`202610070500_emblemas_dificeis.sql`<br>`202610080100_monitor_usuarios.sql`<br>`202610110100_limite_janela_24h.sql`<br>`202610110200_quinzenal_e_pix_antecipado.sql`<br>`202610110300_ranking_visitante.sql`<br>`202610120100_indicacoes_admin.sql`<br>`202610120200_simulado_troca_itens.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202610130200_flashcards_ranking.sql`<br>`202610130300_flashcards_ranking_dificuldade.sql`<br>`202610130400_flashcards_opinioes_beta.sql`<br>`202610130500_flashcards_faixas.sql`<br>`202610140100_cripta_tres_tentativas.sql`<br>`202610140900_cripta_uma_vida.sql`<br>`202610141300_cronograma_opcoes.sql`<br>`202610151200_cronograma_ajuste_parcial.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202610151500_contadores_admin.sql`<br>`202610151600_admin_cobrancas_assinatura.sql`<br>`202610151800_emblemas_revisao_flashcards.sql`<br>`202610152000_ficha_admin_planos_flashcards.sql`<br>`202610152100_cartas_pessoais.sql`<br>`202610152200_flashcards_continuidade.sql`<br>`202610161800_biblioteca.sql`<br>`202610181200_campanhas_diarias_email.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202610212300_desempenho_emails.sql`<br>`202610212330_ranking_cache.sql`<br>`202611020100_motivo_recusa_cartao.sql`<br>`202611020200_cortesias_no_painel.sql`<br>`202611030100_uso_supabase.sql`<br>`202611030200_reajuste_escada.sql`<br>`202611030300_administradores_no_painel.sql`<br>`202611050100_metas_e_publico.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `202611051200_cartas_prontas.sql`<br>`20261108215621_hub_emails.sql`<br>`20261108225340_hub_worker_autenticacao.sql`<br>`20261109014647_inteligencia_crescimento_financeiro.sql`<br>`20261109143037_hub_email_cenarios.sql`<br>`20261109230000_indicacoes_amigos.sql`<br>`20261110140436_admin_visitas_indicacao_24h.sql`<br>`20261113030000_aniversario_sem_ano.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `20261113031000_meus_recibos.sql`<br>`20261114010000_aviso_so_nota_ruim.sql`<br>`20261115125258_exclusao_contas.sql`<br>`20261115130108_exclusao_checkouts_pendentes.sql`<br>`20261115130814_exclusao_cache_seguro.sql`<br>`20261115191349_admin_acao_hub_contatos.sql`<br>`20261117224238_email_relatorios_autenticacao.sql`<br>`20261117224811_acesso_cortesia_resumo.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `20261117230826_email_relatorios_tempo.sql`<br>`20261124192106_cronograma_mais_espaco_para_adiantamentos.sql`<br>`20261124204936_painel_usuarios_consulta_mais_leve.sql`<br>`20261125220000_shorts.sql`<br>`20261125233000_shorts_pessoas.sql`<br>`20261126000000_shorts_fora_do_ranking.sql`<br>`20261126120000_shorts_rosa_no_painel.sql`<br>`20261201091434_videos_roxo_no_painel.sql` | – | Não tem |
| Outras migrações do Orto em `supabase/migrations/` | `20261201120000_videos_na_conta.sql`<br>`20261204020435_ultrassom_no_painel.sql`<br>`20261204020822_restringir_consulta_ultrassom.sql`<br>`20261208120000_classificacoes_vistas.sql`<br>`20261208142029_classificacoes_azul_no_painel.sql`<br>`20261211120000_cofre_conteudo.sql`<br>`20261211180000_cofre_edicoes.sql` | – | Não tem |
