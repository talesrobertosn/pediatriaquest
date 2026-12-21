## 2.14 Treinar, sessão, revisão, simulados e desempenho no Orto → destino no Ped

Esta é a parte mais madura do Orto e vai **quase inteira** para o Ped, com troca de textos, áreas e provas.

### Montagem do treino (`Treinar.tsx`)

- Topo com cena que muda com a hora, frase personalizada com o nome, botão "Sessão rápida de 10", link para o
  cronograma do dia.
- Filtros salvos (até 12 por conta) e o próprio endereço `#/treinar?...` como filtro compartilhável (áreas,
  temas, subtemas, provas, anos, dificuldade, imagem, comentário, simulados, anuladas, ordem, limite, situação,
  busca, foco).
- Abas numeradas: **1. Prova** (categoria de área com contagem; origem "provas + simulados", "só oficiais", "só
  simulados"); **2. Assunto** (busca no texto que baixa o índice sob demanda; árvore tema › subtema com contagem);
  **3. Situação** (todas, não respondidas, erradas, acertadas, favoritas, revisar hoje, incertas, dominadas e, para
  assinante, "a turma erra" e "a turma acerta e você errou"); **4. Mais filtros** (prova de origem, ano,
  dificuldade, só com imagem, só com comentário, anuladas, embaralhar, esconder etiquetas).
- Painel "Sua sessão": quantidade (5 a 100, todas ou digitada), modo **Estudo** (comentário a cada resposta) ou
  **Prova** (cronômetro de 1 a 4 h, gabarito no fim), resumo com duração estimada, botão que diz exatamente o que
  vai começar, "limpar tudo" com desfazer, e, quando dá zero, as duas mudanças mínimas que trazem questões de volta.
- Extras: vídeo do tema, "treinar como prova", Shorts, treinos rápidos de 10.

**No Ped:** igual, com estas trocas e acréscimos:
- Aba 1 vira **"Para qual prova?"**: TEP (título), TEP seriado (R1, R2, R3), Neonatologia, Medicina Intensiva
  Pediátrica, Emergência Pediátrica, Residência R1 (só pediatria), Residência R3 (áreas pediátricas), Todas.
- Situações novas: **"Diretriz atualizada"** (questões cujo gabarito mudou com diretriz nova, marcadas com alerta)
  e **"Casos discursivos"**.
- Placeholder da busca: "bronquiolite, Kawasaki, icterícia..."
- Opção nova: **"Modo TEP real"**: 50 objetivas ABCD em sequência + casos discursivos, no tempo da prova.

### Tela da questão (`Sessao.tsx`, `CartaoQuestao.tsx`)

Barra fixa (X de N, frases vivas, cronômetro, Pomodoro, mapa, atalhos, personalizar), trilha de blocos por
questão, faixa do cronograma, navegação por setas e deslizar, personalização (fundo branco ou bege, placar, mapa,
Pomodoro 25/50, revisão em ordem nova), dica de primeira vez, aviso de limite, fim de sessão com resumo.
No cartão: origem, selos (simulado, gabarito não oficial, anulada), ferramentas (etiquetas, favoritar, marcar
para revisão, copiar link, modo leitura), enunciado com marcação editorial, imagens ampliáveis, recuperação
ativa opcional, alternativas com riscar (tesoura ou Shift+número), grifo, desfazer, **confiança antes de
responder** (certeza, dúvida, chute), resultado com o nome da pessoa, **porcentagem da turma por alternativa**
(assinante), comentário estruturado (alerta, conceito, por que a certa, por que cada errada), fonte do comentário
(resumo, livro, edição, capítulo), material de apoio (classificação, vídeo, resumo, atlas, referências), **nota
do comentário de 1 a 10** com motivos, minhas anotações (sincronizadas), histórico da questão, relatar erro (com
aviso por e-mail quando corrigido). Questões **dissertativas já existem** (`tipo:'dissertativa'`, rascunho salvo,
resposta esperada, autoavaliação Acertei / Acertei em parte / Errei).

**No Ped:** tudo isso fica. O material de apoio troca o atlas por **"Calcular"** (abre a calculadora citada na
questão com os dados do enunciado já preenchidos, quando houver peso e idade) e **"Escala"** (abre a ficha da
escala citada). A dissertativa vira o **modo "Caso do TEP"**, muito mais rico (Parte 5, página Casos clínicos).

### Ordem das alternativas, revisão, caderno, favoritas

- Primeira vez na ordem da prova; nas revisões, ordem nova com a correta em letra diferente; alternativas
  numéricas só invertem; comentário reordenado junto.
- Revisão espaçada: chute 1-3-7-14 dias, dúvida 3-7-21-45, certeza 10-30-90-180; errou volta hoje; dominada sai
  da fila; ritmo diário (padrão 30, modo leve de 5 min, retomada gradual), distribuição do excesso, folgas.
- Página de revisão: "N para hoje", "só 5 minutos", adiantar, filtros, ordem (recomendada, atraso, reincidência,
  incidência), "erros que mais caem", plano de resgate, calendário, análise de retenção, fila com motivo.
- Caderno de erros: "ainda erro" x "já recuperei", erro com certeza, refazer, imprimir, "onde há mais a ganhar".
- Favoritas com filtros e "desfazer".

**No Ped:** MANTER tudo. Arte: cantinho da leitura com Gigi e o sapinho de pelúcia.

### Simulados

- **Simulado Nacional:** mensal (50 em 120 min) e véspera (50 a 120), sorteio determinístico só com oficiais,
  proporção por área com peso para os últimos 5 anos, 60% de incidência alta, no máximo 1/3 do mesmo ano,
  alternativas permutadas, salvamento contínuo, entrega automática no prazo, correção no servidor, ranking por
  acertos e tempo, percentil, evolução entre edições, inscrição com lembrete por e-mail, não gasta o limite.
- Modo Prova em qualquer recorte; "treinar como prova" com simulados autorais; mini-simulado do cronograma a cada
  14 dias.

**No Ped:** o Simulado Nacional imita o **formato do TEP**: 50 objetivas ABCD + 4 a 5 casos discursivos,
pesos 4 e 6, corte de 50% em cada parte. A parte discursiva é corrigida por **gabarito de pontos** (o aluno marca
o que escreveu contra uma lista de itens esperados, cada um com peso) e, para assinantes, com **correção assistida
por IA** opcional usando o gabarito oficial de pontos da banca (Parte 11). Ranking separado por parte e nota final
ponderada, como na prova real.

### Ranking, ligas, modalidades, conquistas, mascotes, eventos

- Ranking por questões diferentes respondidas (mínimo 5, top 50, geral e 7 dias, movimento, emblemas e sequência ao
  lado do nome, cerimônia do novo campeão), privacidade com apelido.
- Ligas privadas por residência (assinante).
- "Ranking por modalidade" = ranking de assuntos que mais caem por prova (não de pessoas).
- Conquistas: 65 famílias e cerca de 288 emblemas, níveis bronze a mítico, vitrine de 3, avisos com "expectativa" e
  "comemoração" e regras rígidas de frequência.
- Sequência diária (meta de 5 por dia, marcos até 1000), imagem para compartilhar.
- Mascotes e álbum de raridades (easter eggs).
- Eventos sazonais e "conquistas do dia".

**No Ped:** a mecânica fica, com nomes e artes novos. Exemplos de emblemas de pediatria (para a Parte 5.18):
"Primeiro choro" (1ª questão), "Apgar 10" (10 acertos seguidos), "Marco motor" (7 dias seguidos), "Curva no
percentil 97" (top 3% do ranking), "Carteirinha completa" (todas as áreas com 80%), "Mamada da madrugada"
(questão entre 2h e 4h), "Plantão de 24 h" (100 questões num dia), "Dente de leite" (primeiro dia de sequência),
"Desfralde" (abandonou o modo estudo e fez a primeira prova), "Alta hospitalar" (caderno de erros zerado),
"Teste do pezinho" (fez o diagnóstico inicial), "Puericultor" (todas as consultas de puericultura certas),
"Neonatologista de ouro", "Agosto Dourado" (sequência no mês do aleitamento), "Dia das Crianças" (12/10), "Dia do
Pediatra" (27/07).

### Desempenho

Nota estimada na prova (acerto de primeira vez por tema com encolhimento, ponderado pela incidência, faixa de
90%, confiança, exige 30 respostas), comparação com a turma, cronograma planejado x feito, evolução, assuntos com
prioridade = incidência x distância de 80%, erros e retenção, calendário de calor de 364 dias, por prova, por dia
da semana, "sua próxima sessão", backup e importação, exemplo fictício.

**No Ped:** a **nota estimada vira "Nota estimada no TEP"** com as duas partes (objetiva e discursiva) e a regra de
corte de 50% em cada uma ("hoje você passaria na objetiva, mas não na teórico-prática"). Arte: parede de medir com
a Gigi medindo o Pepê (Parte 4).

### Limite grátis e sincronização

Limite de 20 questões novas por janela de 24 h com autorização idempotente no servidor; flashcards 10; avisos;
o Simulado Nacional não gasta. Sincronização por item em `progresso_usuario` com versão, leitura incremental,
conflito por campo, um aparelho ativo, sessão em andamento sincronizada.

**No Ped:** MANTER. Calculadoras não contam em limite nenhum.

### Tamanho do Orto hoje (referência de escala)

10.560 questões no índice (10.197 sem cópias), 11 temas, cerca de 292 subtemas, 4.545 autorais, 1.181 com imagem,
todas com comentário; TARO de 2006 a 2026 (cerca de 100 por ano). 258 resumos, 5.674 flashcards, 143
classificações, 33 vídeos, 288 emblemas. **É isso que o Ped herda de método; o conteúdo começa do zero.**
