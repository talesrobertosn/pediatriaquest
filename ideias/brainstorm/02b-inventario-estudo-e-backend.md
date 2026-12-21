## 2.12 Ferramentas de estudo do Orto (além do treino) → destino no Ped

### Biblioteca de resumos (`#/resumos`) → MANTER o motor, TROCAR a cena

O que existe: salão pintado com objetos vivos e coruja; catálogo em fileiras (Continuar lendo, Cobre seus erros
recentes, Mais cobrados, uma fileira por área); lista por livro/área; busca sem acento com plural, sinônimos e
uma letra trocada; leitor de tela cheia (rolagem ou paginado; claro, sépia, escuro; fonte, entrelinha, largura;
índice "você está aqui"; grifos em 5 cores; notas; atalhos; chips das questões que caíram abrindo num painel
lateral; "Treinar o capítulo"; fim do capítulo com próximo, destaques, vídeo do tema e frases que caem); âncoras
robustas (Web Annotation) e junção entre aparelhos; cópia bloqueada; paywall (35% de prévia); páginas estáticas
para o Google; tempo de leitura e emblemas; caderno com todas as marcações, filtros e exportação em Markdown;
"Estudar este assunto na Biblioteca" dentro da questão; recomendação de resumos pelos erros. 258 resumos hoje.

Formato: `conteudo/biblioteca/<livro><ed>-<cap>-<tema>.md` com YAML (`id`, `versao`, `titulo`, `especialidade`,
`acesso`, `livro`, `edicao`, `capitulo`, `fonte`, `resumo`, `subtemas`), seções com radar
(`confirmado|fundamento|clinico|oportunidade`), `> Na prova:`, blocos `!questoes` e `!figura`.

**No Ped:** o mesmo motor, com três mudanças. (1) Cena: estante de livros de pano com Gigi na escadinha (Parte
4). (2) Fonte dos resumos: além de capítulos de livro, **resumos de diretriz** (cada documento científico da SBP,
cada manual do Ministério da Saúde vira um resumo) com o campo `validade` e um selo "Diretriz vigente em
MM/AAAA". (3) Resumos "de bolso" (1 tela) para plantão, ligados às calculadoras.

### Temas que mais caem e Frases que caem → MANTER

Incidência só de provas oficiais; quatro níveis por quartil dentro da área; cada assunto vira treino de 20;
prévia gratuita com 2 assuntos de prioridade máxima por área; alimenta cronograma, flashcards e biblioteca.
Frases que caem = as linhas "Na prova" dos comentários, por área. **No Ped:** igual, com a incidência do TEP (ver
Parte 7).

### Flashcards → MANTER o motor, TROCAR o jogo

Motor: 5.674 flashcards no Orto (lacuna estilo Anki, tipos Relâmpago, Conceito, Imagem, Na prova, Classificação,
Tabela, Par confundível, Anatomia, Armadilha), raridade pela incidência, dificuldade pelo acerto da questão,
fábrica automática a partir dos comentários, repetição espaçada (chute 1-3-7-14 dias; dúvida 3-7-21-45; seguro
10-30-90-180), autoavaliação Errei/Hesitei/Sabia, limite de 10 por dia no grátis, modo Estudo calmo, cronograma de
flashcards (ritmo de novos por dia, revisões vencidas antes), central com "uma ação certa para hoje".
Jogo "Cripta do Residente": masmorra, torre de 100 andares, bestiário ortopédico, patronos, loja.

**No Ped:** o motor fica inteiro. O jogo vira **"Plantão Maluco"**: o aluno é o plantonista de um pronto-socorro
de desenho animado, os flashcards são "pacientes" que chegam na sala de espera (Pepê, a capivara de pijama, o
sapinho de pelúcia com "febre"), cada acerto dá alta, a fila não pode encher; a cada 10 altas vem um "caso
especial" (chefe) com várias perguntas encadeadas. Novo tipo de flashcard: **"Dose relâmpago"** (peso → dose,
ligado ao motor de calculadoras) e **"Calendário"** (idade → vacinas). Sem monstros, sem caveira.

### Cronograma → MANTER o motor (é o coração comercial)

Montagem em 4 passos (prova e data; tempo por dia com intensidades Leve 50%, Firme 80%, Completo 100% e
simulador "e se"; semana com folgas e dias leves de plantão; prioridades). Motor recalculado todo dia, três
passadas por incidência, blocos de 3 dias por área com 30% de mistura, dia mínimo de 10, teto de atraso de 25%,
mini-simulado a cada 14 dias, reta final de 14 dias, assunto dominado sai da fila, prontidão por área, projeção,
adiantar e puxar dias, roteiro de hoje (resumos do dia, questões, erros do cronograma), calendário, agenda, .ics
com alarme, cronograma fictício para vender (só a semana de hoje aberta). Cronograma da Mão = segundo cronograma
com dois planos independentes.

**No Ped:** um cronograma por prova (TEP, TEP seriado R1/R2/R3, Neonatologia, UTI, Emergência, R1 e R3 de
residência), usando o modelo do "Cronograma da Mão" para os secundários. Nova opção **"Sou residente: estudo
puxado pelo rodízio"**: o aluno informa o estágio do mês (berçário, enfermaria, UTI, PS, ambulatório) e o
cronograma puxa o tema do rodízio para a primeira metade do dia (estuda o que está vendo no plantão).

### Vídeos e Shorts → "Em breve" e ADAPTAR

Vídeos: catálogo com capítulos, questões por capítulo ("pausa e responde"), player próprio, progresso
sincronizado, "Avise-me", vídeo do tema em toda parte, selo "Feito com IA". Shorts: uma questão por tela, revisão
escondida, limites (1 sem conta, 5 por dia grátis), som de acerto.

**No Ped:** a página de vídeos nasce como "Sala de TV, em breve", com a fila dos primeiros 10 vídeos e o
"Avise-me" já funcionando (gera lista de interesse por tema, ótima para decidir a ordem). Shorts nascem prontos
assim que houver 200 questões com imagem (exantemas, dermatoses, radiografias de tórax, fotos de RN).

### Classificações → "Escalas e classificações" (Parte 6)

Ficha do Orto: nome, região, tipos com gravidade 1 a 4, livros com figura recortada, comparação entre livros,
"Monte a conduta" (perguntas encadeadas), teste "Qual é o tipo?", pegadinhas, extras com o **Transferidor**
(slider contínuo que muda a faixa ao vivo). 143 fichas, 10 grátis.

**No Ped:** o formato ganha o tipo `calculo` e vira a face "estudo" das calculadoras. O Transferidor é o modelo
para "valor contínuo → faixa" (bilirrubina por horas de vida, pressão arterial por percentil). O "Monte a
conduta" é o modelo dos fluxogramas (PECARN, febre no lactente).

### Atlas 3D, Ultrassom, Planejador → FORA no lançamento, com sementes reaproveitáveis

- Atlas 3D já tem o modo "Corpo inteiro" com 12 sistemas: futuro "Atlas do exame físico pediátrico" ou de
  embriologia e malformações.
- Ultrassom **já tem quadril do bebê (Graf I a III), obstetrícia de 14 a 34 semanas e e-FAST**: um "Ultrassom
  pediátrico" (quadril, transfontanelar, piloro, invaginação, pulmão) é um diferencial possível na fase 3.
- A biometria fetal (`src/ultrassom/regioes/obstetricia/biometria.ts`, tabelas OMS com percentis) é **o molde
  exato das curvas de crescimento**: aproveitar o código na calculadora de curvas.
- O padrão "todo valor normal com autor, revista e ano" (`regioes/normais.ts`) é o padrão das tabelas de
  referência (sinais vitais por idade).
- Planejador cirúrgico: fora; o motor de calibração e medida pode servir para "idade óssea" no futuro.

### ChatGPT (servidor MCP e bolinha) → ADAPTAR

Servidor MCP com OAuth (listar temas, buscar questões, abrir questão, ver resposta), conteúdo saindo do cofre com
o token do aluno, custo de IA zero (usa a conta do aluno), bolinha com atalhos por contexto. **No Ped:** mesmas
ferramentas + `calcular_dose`, `calcular_escore`, `vacinas_para_idade`, sempre com o motor e a fonte do site.

### Peças de UI que servem às calculadoras (achado da varredura)

Não existe nenhuma calculadora de dose no Orto, mas há bases prontas: Transferidor (slider → faixa),
MontarConduta (árvore de perguntas com `porque` e `fonte`), medidores e cores de gravidade 1 a 4, teste com
placar, biometria com percentis OMS, valores normais com fonte, simulador "e se" do cronograma, cartões de
resultado do Desempenho (`dp-*`), exportação em PNG/relatório do planejador (base para "imprimir a folha de
emergência").

## 2.13 Backend do Orto (Supabase) → o que o Ped recria

### Banco

Esquemas `public`, `privado` (legado), `conteudo` (cofre do acervo, fora da API pública), `admin_interno`.
Extensões `pg_cron`, `pg_net`, Vault, Storage (bucket `questoes`). 107 migrações em `supabase/migrations/` com
cópias em `supabase/colar-no-painel/`. Cerca de 330 funções, quase todas `security definer` com
`search_path=''`. RLS ligada em tudo.

Tabelas por grupo:
- **Conta e progresso:** `progresso_usuario` (chave usuário+tipo+item, valor jsonb, versão para sincronizar sem
  conflito; tipos respondidas, favoritos, notas, histórico, biblioteca, sessão, vídeos), `perfis_publicos`
  (apelido com filtro de palavrões, emblemas, sequência), `sessoes_aparelho` (um aparelho ativo, "online"),
  `visitas_usuario` (30 dias), `feitos_diarios`, `conquistas_usuario`, `classificacoes_vistas`, `planos_estudo`.
- **Limite e paywall:** `configuracao_comercial`, `contas_teste`, `consumo_diario`, `respostas_autorizadas`,
  `janela_gratis`, `configuracao_premium`, tabelas de flashcards e de Shorts.
- **Pagamentos:** `assinaturas`, `eventos_pagamento` (caixa idempotente do webhook), `decisoes_eventos_pagamento`,
  `pedidos_pix`, `aceites_assinatura`, `reajuste_precos`, `acessos_cortesia`, `indicacoes_codigos`, `indicacoes`.
- **Administração:** `administradores`, `admin_lidos`, `cache_admin`, `metas_comerciais`, `contas_fora_publico`,
  `anotacoes_negocio`, `relatos_erro`, `avaliacoes_comentario`, `avisos_site`, `questoes_edicoes`, ranking
  (`ranking_*`), turma (`turma_*`), ligas, Simulado Nacional v2 (`sn_*`), `biblioteca_catalogo`.
- **E-mails:** `preferencias_email`, `emails_enviados`, `configuracao_emails`, `email_rodadas`, `email_fila`.
- **Cofre:** `conteudo.itens`, `limites`, `config`, `consumo`, `bloqueios`, `marcas` (marca d'água invisível que
  identifica quem vazou), `sincronizacoes`.

Agendamentos (pg_cron): ranking a cada 10 min, entrega de simulados vencidos a cada 10 min, campanhas de e-mail às
7h, relatório mensal, resumo quinzenal, processador da central de e-mails a cada minuto, lembretes de Pix.

### Edge Functions (9)

`criar-checkout` (assinatura recorrente no cartão via preapproval), `criar-pix` (cobrança Pix de 24 h com
idempotência), `webhook-mercado-pago` (público, HMAC obrigatório, eventos `payment`, `subscription_preapproval`,
`subscription_authorized_payment`, rotas de reprocessar e conciliar), `gerenciar-plano` (cancelar, reembolsar
em 7 dias, sincronizar cobrança), `enviar-email` (marcos, relatórios, lembretes, cartas, campanhas, descadastro
com HMAC), `hub-emails` (central diária por cenários, lotes de 200), `suporte` (formulário com até 3 imagens, envio
pelo Resend, limite anti-abuso), `excluir-conta` (cancela Mercado Pago, apaga Storage, exclusão transacional),
`chatgpt` (servidor MCP). Partes comuns em `_shared/` (CORS, preços, Pix, cobrança, e-mail, cartas, regras da
central).

Segredos usados (só nomes): `APP_ORIGIN`, `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_AMBIENTE`,
`MERCADO_PAGO_INTEGRACAO_VALIDADA`, `MERCADO_PAGO_RESTRITO_CONTAS_TESTE`, `MERCADO_PAGO_PAYER_EMAIL_TESTE`,
`MERCADO_PAGO_WEBHOOK_SECRET`, `PAGAMENTOS_HABILITADOS`, `RESEND_API_KEY`, `EMAIL_REMETENTE`,
`EMAIL_RESPONDER_PARA`, `EMAIL_SEGREDO`, `SUPORTE_PARA`.

### Cadastro e login

Cliente leve (`auth-js` + `postgrest-js`, PKCE), e-mail e senha com confirmação obrigatória, Google opcional
(o botão aparece sozinho se o provedor estiver ligado), recuperação de senha, modelos de e-mail do Auth em
`supabase/modelos-email/`, SMTP próprio pelo Resend, perfil em `user_metadata` (etapa, provas, serviço, cidade,
UF...), versão dos Termos aceita no cadastro e reaceite quando muda, versão das Condições aceita a cada
checkout, exclusão de conta por autoatendimento. Atenção: `src/conta/supabase.ts` traz a URL e a chave pública
do projeto do Orto como reserva, e `storageKey: 'sb-ortoquestoes-auth'`: no Ped, tudo trocado.

### Pagamentos

Cartão recorrente (preapproval do Mercado Pago, renovação automática, conciliação), Pix avulso (24 h, emenda no
fim do período, renovação nos 7 dias finais, ampliação), cancelamento com acesso até o fim, garantia de 7 dias
(o servidor tolera 10), cortesia com ou sem prazo, indicação, reajuste com preço antigo travado, recibos, travas
em três camadas (servidor, build e banco) com ordem segura de ativação e rollback documentada.

### Painel do administrador

Grupos: **Hoje** (agora/online, pessoas com ficha completa: perfil, estudo, assinatura, pagamentos, carta,
cortesia, desconectar, ocultar do ranking, reembolso forçado, excluir), **Negócio** (crescimento com série
diária, funil, retenção por coorte, origem, indicações, anotações; assinantes; financeiro com receita, previsão,
metas, extrato, avisos do Mercado Pago com reprocessar e conciliar), **Conteúdo e contato** (triagem de relatos e
notas, editor de questões com upload de imagem, simulados, opiniões, Shorts, vídeos, classificações; e-mails com
central do dia, histórico, modelos e regras), **Sistema** (ajustes de limite, recursos pagos e pagamentos, aviso
no topo, exportar CSV com nível de privacidade, segurança do cofre, uso do Supabase).

### E-mails

Resend com domínio verificado, cartas assinadas pelo Tales, List-Unsubscribe, preferências por categoria,
cadência (no máximo 1 a cada 48 h e 3 em 14 dias, transacionais fora), cerca de 40 modelos (boas-vindas,
começou e parou, sumiu, convite aos 20 e aos 50, reta final, marco, opinião, indicar, cronograma, cartão recusado,
acesso terminou, lembretes, renovação de Pix, relatório mensal e quinzenal, pagamento aprovado, campanhas diárias
como véspera da prova, depois da prova, aniversário, um ano, resultado do simulado).

### Deploy e operação

GitHub Pages com domínio próprio (`public/CNAME`, DNS no registro.br), `publicar.yml` (impacto pelo
`versao.txt`, testes, validação, geradores, sincronização do cofre com a service role, build, deploy com segunda
tentativa), `verificar-pr.yml` (só em PR pronto), vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`,
flags e pixels; secret `SUPABASE_SERVICE_ROLE_KEY`. PRs em rascunho e Publicador.

**A Parte 8 transforma tudo isto no passo a passo de criação do Ped (conta Supabase nova, Mercado Pago, Resend,
domínio, GitHub).**
