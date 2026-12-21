# Parte 2 · O que o Orto Questões já tem (inventário) e o destino de cada peça no Ped Questões

> Varredura feita em 21/12/2026 no repositório inteiro (código, dados, documentos, scripts). Cada linha diz o que
> existe hoje e o que acontece com aquilo no Ped Questões: **MANTER** (igual, só muda texto/cor), **ADAPTAR**
> (mesma mecânica, conteúdo ou regra diferente), **NOVO** (não existe no Orto) ou **FORA** (não faz sentido em
> pediatria, pelo menos no lançamento).

## 2.1 Rotas (páginas) do Orto e o destino de cada uma

| Rota no Orto | O que é | Destino no Ped | Rota no Ped |
|---|---|---|---|
| `#/` | Inicial: vitrine de venda sem conta; painel do dia com conta | ADAPTAR (nova arte, novos textos, calculadoras na vitrine) | `#/` |
| `#/treinar` | Montar sessão com filtros | ADAPTAR (novas áreas e provas) | `#/treinar` |
| `#/sessao` | Respondendo questões (modo foco) | MANTER + NOVO modo discursivo | `#/sessao` |
| `#/resumo` | Resultado da sessão | MANTER | `#/resumo` |
| `#/questao/:id` | Questão avulsa (destino do Google) | MANTER | `#/questao/:id` |
| `#/shorts` | Feed vertical de questões com imagem | ADAPTAR (casos com foto clínica: exantemas, dermatoses, radiografia de tórax) | `#/shorts` |
| `#/sobre`, `#/projeto` | O projeto | ADAPTAR (texto, bibliografia, avisos) | `#/sobre` |
| `#/contato` | Suporte com motivos e anexos | MANTER (e-mail e textos novos) | `#/contato` |
| `#/conta`, `#/entrar` | Entrar/criar conta e "Passaporte de estudos" | ADAPTAR (perfil pediátrico) | `#/conta` |
| `#/conta/assinatura` | Detalhes da assinatura, recibos, garantia | MANTER | `#/conta/assinatura` |
| `#/dados` | Desempenho | ADAPTAR (áreas novas, nova arte "parede de medir") | `#/desempenho` (com `#/dados` redirecionando) |
| `#/favoritas` | Questões marcadas | MANTER | `#/favoritas` |
| `#/bichos` | Sala dos mascotes e álbum de raridades | ADAPTAR → "A Turma" (Pepê, Gigi, Tatá e figurantes) | `#/turma` |
| `#/erros` | Caderno de erros | MANTER | `#/erros` |
| `#/progresso` | Progresso dos comentários do acervo | MANTER (interno/transparência) | `#/progresso` |
| `#/revisao` | Revisão espaçada | MANTER | `#/revisao` |
| `#/ranking` | Ranking (e aba da "Cripta") | ADAPTAR (sem cripta; pódio de blocos) | `#/ranking` |
| `#/conquistas` | Emblemas | ADAPTAR (emblemas com nomes de pediatria) | `#/conquistas` |
| `#/termos`, `#/condicoes-assinatura`, `#/direitos-autorais` | Jurídico | ADAPTAR (nova pessoa jurídica/marca, cláusula das calculadoras) | iguais |
| `#/assinatura` | Página de vendas e checkout | ADAPTAR (preços e argumentos novos) | `#/planos` (com `#/assinatura` redirecionando) |
| `#/admin` | Painel do administrador | ADAPTAR (projeto Supabase próprio; ver Parte 9) | `#/admin` |
| `#/emails` | E-mails de conquistas | MANTER | `#/emails` |
| `#/simulado-nacional` | Simulado mensal com ranking nacional | ADAPTAR (formato do TEP: 50 objetivas + casos) | `#/simulado-nacional` |
| `#/cronograma`, `#/plano-de-estudo` | Cronograma até a prova | ADAPTAR (data do TEP, TEP seriado R1/R2/R3, Neonatologia) | `#/cronograma` |
| `#/cronograma-mao` | Cronograma da Mão | ADAPTAR → cronograma por prova (TEP, Neo, UTI, Emergência) | `#/cronograma?prova=neo` |
| `#/temas-que-mais-caem` | Incidência por área e assunto | ADAPTAR (incidência do TEP) | `#/temas-que-mais-caem` |
| `#/resumos` e filhos | Biblioteca de resumos, frases que caem, caderno | ADAPTAR (estante de livros de pano) | `#/resumos` |
| `#/indicar`, `#/convite/:codigo` | Indique e ganhe | MANTER (arte nova: cofrinho) | iguais |
| `#/ligas` | Liga da residência | MANTER (ligas por residência de pediatria) | `#/ligas` |
| `#/flashcards/...` | Central, jogo "Cripta", torneio, torre | ADAPTAR (jogo novo: "Jogo da memória do plantão", sem monstros) | `#/flashcards` |
| `#/videos` | Videoteca | ADAPTAR → "Em breve" no lançamento | `#/videos` |
| `#/classificacoes` | Classificações ortopédicas (143 fichas) | ADAPTAR → "Escalas e classificações" (Parte 6) | `#/escalas` |
| `#/atlas/...` | Atlas 3D do esqueleto | FORA no lançamento (ideia futura: atlas do desenvolvimento e do exame físico) | — |
| `#/ultrassom` | Simulador de ultrassom musculoesquelético | FORA no lançamento (ideia futura: ultrassom do quadril infantil de Graf e transfontanelar) | — |
| `#/conectar-chatgpt` | App no ChatGPT | ADAPTAR (servidor próprio com calculadoras) | `#/conectar-chatgpt` |
| (não existe) | — | NOVO: Calculadoras ("Farmacinha") | `#/calculadoras`, `#/calculadoras/:id` |
| (não existe) | — | NOVO: Emergência por peso (folha PALS) | `#/emergencia` |
| (não existe) | — | NOVO: Vacinas interativas | `#/vacinas` |
| (não existe) | — | NOVO: Curvas de crescimento | `#/crescimento` |
| (não existe) | — | NOVO: Casos clínicos discursivos (treino da teórico-prática do TEP) | `#/casos` |
| (não existe) | — | NOVO: Plantão (PWA "Ped Plantão" que abre direto nas ferramentas) | `#/plantao` |

## 2.2 Camadas globais (aparecem em todas as páginas)

No Orto, o `App.tsx` empilha: pular para o conteúdo, cabeçalho, aviso do site, aviso de armazenamento e cofre,
crachá do perfil, rodapé, bolinha do ChatGPT, convite diário (indique e ganhe), aviso de cookies, confirmação de
hóspede e, depois de 2,5 s, avisos de conquistas, conquistas do dia, convite para assinar e vídeo novo.

**No Ped:** a mesma pilha, com três diferenças: (1) a "bolinha" passa a abrir também a **busca de
calculadoras** ("dose de...") e não só o ChatGPT; (2) o convite diário é entregue pelo Pepê engatinhando (ou pelo
Tatá rolando) em vez da coruja e do gato; (3) entra o **aviso de uso clínico** na primeira vez que alguém abre
uma calculadora (aceite registrado no aparelho).

## 2.3 Página inicial sem conta (Orto) → o que muda

O Orto tem 14 blocos: herói com cena pintada e questão de amostra respondível, faixa de provas do acervo,
prateleira de Shorts, vídeos, avisos (limite, Simulado Nacional), "o que o site faz por você" (4 passos),
faixa de planos, "por dentro do site" (banners de ranking e classificações, estante de resumos com o gato,
atlas, ultrassom, caixas "o que a prova mais cobra"), "um plano até a prova" (cronograma, flashcards, calculadora
"quantas questões até a prova"), cartão de planos, convite final, Instagram e bloco de SEO.

**Tudo isso é bom e fica, reorganizado.** A grande mudança: a vitrine do Ped tem **duas portas** em vez de uma.
Porta 1, "Estudar para o TEP" (o caminho do Orto). Porta 2, "Usar no plantão" (calculadoras abertas, sem
cadastro). A Parte 5 detalha a página bloco a bloco.

## 2.4 Página inicial com conta (Orto) → o que muda

O painel do Orto tem: aviso de vencimento, herói com a "missão do dia" (continuar, cronograma, revisão ou treino
rápido), trilha da sequência (fogueira e tochas da semana), Shorts, vídeos, barra de atalhos, banners, avisos,
"seu progresso" (caminho até a prova, semana, para hoje, onde rende mais, conquistas), "explorar" (cronograma,
estante, atlas, ultrassom, indique, treinar por tema com névoa, simulados, flashcards, vitrine do assinante,
quantas questões até a prova) e fim (planos, Instagram).

**No Ped:** mesma lógica de "uma próxima ação óbvia". A fogueira e as tochas viram a **carteirinha de adesivos
da semana** (cada dia estudado ganha um adesivo; sete adesivos completam a cartela) e o **Pepê que cresce**
com a sequência e o nível. A barra de atalhos ganha **Calculadoras** e **Emergência** em primeiro lugar para
quem marcou no perfil que está em plantão (residente R1 a R3), e **Cronograma** primeiro para quem marcou "vou
fazer o TEP este ano".

## 2.5 Planos, limites e regras comerciais do Orto (para copiar a mecânica)

- Preços Orto: mensal R$ 39,90; semestral R$ 209,40 (R$ 34,90/mês); anual R$ 358,80 (R$ 29,90/mês, destaque).
  Preço antigo travado para quem já assinava; 30 dias para renovar pelo preço antigo.
- Preço de inauguração garantido enquanto a assinatura seguir ativa e paga (Cláusula 6.4).
- Limite grátis: 20 respostas novas a cada 24 h (janela que começa na primeira resposta); flashcards 10 a cada
  24 h; o painel decide; todas as frases sobre o grátis passam por `fraseGratis(uso)`.
- Indicação: link `#/convite/CODIGO`; o amigo responde 20 questões e os dois ganham 7 dias; até 12 amigos.
- Pix: pagamento único, renovação abre 7 dias antes. Cartão: recorrente, desligável. Garantia de 7 dias com
  reembolso por botão. Ampliar plano emenda no fim do período. Recibos.
- Pagamento pelo Mercado Pago (Edge Functions `criar-pix`, `criar-checkout`, `webhook-mercado-pago`).
- Cupom: só existe como cláusula (11.4), não implementado.
- Convite para assinar: grande a partir de 50 respostas (1 vez a cada 30 h), pequeno a partir de 20.

**No Ped:** a mecânica inteira fica. Preço e plano grátis estão na Parte 10.

## 2.6 Página de vendas do Orto (18 blocos) → base da página de planos do Ped

Herói personalizado; "Minha assinatura" para quem paga; "não falta vontade, falta tempo"; cronograma com prévia
interativa; temas que caem; biblioteca; atlas; classificações jogáveis; ultrassom; simulados ("engenharia
reversa da banca"); flashcards; "tudo o que vem junto" (8 cartões); tabela grátis x assinante (14 linhas);
garantia; FAQ (17 perguntas); planos de novo; barra fixa de preço; checkout (Pix com CPF e QR code consultado a
cada 10 s, ou cartão no Mercado Pago, com aceite das condições e eventos do Meta Pixel).

**No Ped:** mesma ordem, trocando atlas/ultrassom por **calculadoras e folha de emergência** e
"classificações jogáveis" por **"escalas jogáveis"** (Apgar, Glasgow do lactente, Silverman). Ver Parte 5.

## 2.7 Navegação do Orto → Ped

- Topo no computador (Orto): Treinar, Resumos, Vídeos, Ranking, Classificações, Cronograma, Desempenho, Menu
  (Ctrl/Cmd+K). Itens secundários somem em telas menores.
- Celular (Orto): barra de baixo estilo iOS com Início, Treinar, Shorts, Vídeos, Resumos, Cronograma, Desempenho,
  Menu.
- Menu "Portal do Aventureiro" com busca, ferramentas principais, "continuar", banner de planos e grupos
  Estudar, Competir, Acompanhar, Conta e ajuda.

**No Ped:**
- Topo no computador: **Treinar · Calculadoras · Resumos · Cronograma · Ranking · Desempenho · Menu**.
- Barra do celular (5 itens, não 8: dedo de plantonista): **Início · Treinar · Calculadoras · Resumos · Menu**.
  Pesquisa interna mostrou que barras com mais de 5 itens ficam apertadas no celular de 360 px; o Orto chega a 8.
- Menu vira **"A Casa"**: a planta baixa desenhada da casa-consultório, cada cômodo é um botão (Sala de
  brinquedos = Treinar; Farmacinha = Calculadoras; Estante = Resumos; Parede do calendário = Cronograma; Parede de
  medir = Desempenho; Quadra = Simulados; Pódio = Ranking; Cantinho da leitura = Revisão e Caderno de erros; Sala
  de TV = Vídeos; Posto de vacina = Vacinas; Ambulância = Emergência). Embaixo da planta, a mesma lista em texto
  (acessível e com busca). Nunca menu lateral (regra do Tales, 04/12/2026).

## 2.8 Design do Orto (o que se herda e o que se troca)

**Herda (regras de produto do `PRODUCT.md` e `DESIGN.md`):** a questão real e o porquê vêm primeiro; clareza
para quem está cansado; arte como diferencial com interface calma em volta; gentileza no tom; acessibilidade
(4,5:1, foco visível, teclado, menos animação, alvos de 44 px, arte `aria-hidden`); nada de mosaico de cartões
iguais, gradiente decorativo, emoji, símbolo religioso, depoimento inventado; nome real das coisas; prints no
celular (390) e no computador (1440), claro e escuro, antes de publicar; nunca menu lateral.

**Troca:** paleta (verdete e ouro → água-marinha e pêssego, Parte 4), fontes (Plus Jakarta, Jersey 10 e
Pixelify → Baloo 2/Fredoka nos títulos e Inter/Nunito no texto), os três "dialetos" (base, temporada pixel e
mundo HD-2D → base e "mundo desenho"), símbolo da marca (ladrilho com alternativas → o "e"-Pepê), mascotes.

**Regra a rediscutir com o Tales:** o Orto proíbe "imagem gerada por IA" no site e nos posts. No Ped, a
proposta (Parte 4.5) é IA **só para rascunho de ideia**, com a arte final redesenhada em vetor. Se o Tales
preferir manter a regra do Orto à risca, a arte é toda desenhada por código (SVG), o que é viável no estilo
desenho (formas simples), bem mais do que era no HD-2D.

## 2.9 Linha de produção de conteúdo do Orto (reaproveitável quase inteira)

1. **Importar provas:** `scripts/importar_pdf.py` (PyMuPDF, `--tema`, `--gabarito`, `--colunas`, `--faixa`;
   "em caso de dúvida, sinalizar e não adivinhar"; idempotente). Apoio: `texto_pdf.py`, `gabarito.py`,
   `deteccao.py`, `etiquetas.py`, `sinonimos.json`. Prova avulsa: `casar_prova.py`, `adicionar_prova.py`.
   Manutenção: `corrigir_anuladas.py`, `anexar_imagem.py`, `reextrair_figuras.py`, `validar_pela_bibliografia.py`.
2. **Índices:** `gerar_indice.py` (acervo), `gerar_incidencia.py` (temas que mais caem), `letras_alternativas.py`
   (pode embaralhar?), `gerar_shorts.py`, `gerar_resumao.py`, `gerar_amostras_inicio.py`.
3. **Registro:** um arquivo por importação em `docs/importacoes/`.
4. **Comentários:** lotes de 10 (`scripts/aula/`, `aplicar_comentarios.py`), lote em Python
   (`scripts/biblioteca/lote_comentarios.py` + `checar_comentarios.py`) e o fluxo "comentários a partir dos
   resumos" (`docs/comentarios-resumos/FLUXO.md`), sempre com trava (`flock`) para um escritor por vez.
5. **Simulados próprios:** `docs/padrao-questoes-simulado-teot-taro.md`, `scripts/simulados/` (registro, mapa da
   banca, extrair capítulo, aplicar lote, `checar_simulados.py` que recusa correta mais longa, tamanhos desiguais,
   gabarito concentrado...). Fecho "Por que esta questão foi criada".
6. **Resumos:** `docs/biblioteca/README.md` (front matter, blocos `!questoes`, `!figura`, `!tabela`, radar),
   `PILOTO-AUTOMATICO.md`, `FLUXO-MESTRE.md` (10 etapas com portões), `scripts/biblioteca/gerar.mjs`.
7. **Flashcards:** `scripts/flashcards/fabrica.py` (gera dos comentários; tipos "Na prova", "Relâmpago",
   "Imagem", "Anatomia"; quarentena do duvidoso).
8. **Classificações:** `conteudo/classificacoes/*.json` + `scripts/classificacoes/gerar.mjs`.
9. **SEO:** páginas estáticas de questões, resumos, provas antigas, guias, `llms.txt`, sitemap.
10. **Validação:** `scripts/validar_acervo.py` (ids, gabarito, taxonomia, imagens, comentário que contradiz o
    gabarito, campos permitidos...) e `scripts/pos_aplicar.sh`, depois `npx tsc -b`, `npm test`, `npm run build`,
    prints com `scripts/capturar_telas.mjs`.

**Regras editoriais (`docs/REGRAS-CONTEUDO.md`), todas valem no Ped:** explicar para um R1; todo termo e sigla
apresentados na primeira vez; mecanismo e sentido clínico; cada alternativa com motivo próprio; tamanho pela
importância (0,8 a 8 mil caracteres); ponte obrigatória para o resumo; fonte com livro, edição, capítulo e página;
estudo só com PMID; nunca travessão, itálico ou emoji; nunca trocar gabarito oficial (divergência vai em
`alerta`); epônimos e classificações em MAIÚSCULAS; livros e provas nunca no git.

**O que muda no Ped:** taxonomia (Parte 7), livros-base (Nelson, Tratado da SBP, documentos científicos da SBP,
Ministério da Saúde, Avery/Fanaroff), exemplos aprovados (`docs/exemplos/` novos, feitos com a pediatra), o
validador ganha a área `neonatologia` etc., e as **diretrizes mudam muito mais rápido em pediatria** (calendário
vacinal muda todo ano): todo comentário ganha o campo `validade` (data da diretriz) e um alerta automático quando
a diretriz citada for substituída.

**Achado importante:** o acervo do Orto já tem um tema chamado `pediatria` (ortopedia pediátrica, ids
`pediatria-0001`...). No Ped, os slugs têm de ser outros (por exemplo `neo-`, `infecto-`, `resp-`) para nunca
colidir se um dia os bancos conversarem.

## 2.10 Marketing e vídeos do Orto (reaproveitáveis)

- **Instagram:** peças em HTML/CSS → PNG (`marketing/instagram/gerar.mjs`), padrão oficial `PADRAO-AULA.md`,
  rodízio de cerca de 40 estilos aprovados (`ESTILOS.md`, `ordem.mjs`), kit de 30 posts, sem emoji, sem citar
  IA, sem total do acervo, stories com enquete A/B/C/D.
- **Vídeos:** `marketing/videos/PADRAO-VIDEO.md` (60 a 75 min, 8 a 12 capítulos, voz do Tales no Chatterbox,
  conferência com Whisper, selo "Feito com IA"), motor em `marketing/videos/motor/`.

**No Ped:** os mesmos motores, com a Turma (Pepê, Gigi, Tatá) nos posts e vídeos, e um glossário de pronúncia
novo (Kawasaki, Westley, Silverman, Capurro, Holliday-Segar...). Estilos de post que combinam muito com
pediatria: "Receituário", "Plantão das 3h14", "Caderneta" (vira **Caderneta da Criança**), "Ache os 3 erros"
(vira **"Ache os 3 erros na prescrição"**), "Cupom fiscal" (vira **"Bula"**).

## 2.11 Como os agentes trabalham hoje (base para Claude + Codex no Ped)

- `CLAUDE.md` (índice curto) + `AGENTS.md` (regras comuns a Claude e Codex) + `docs/ORIENTACOES-TALES.md`.
- Toda sessão entrega **PR em rascunho**; o **Publicador** junta e sobe quando o Tales diz "subir".
- Codex usa branches `codex/...` e lotes numerados; Claude usa `claude/...` e lotes `cNN`; divisão por capítulo
  ou por tema; um escritor por vez no acervo (`flock`); prompts prontos em `docs/prompts/`.
- Muita coisa vive fora do git, em `~/OrtoQuestoes-Biblioteca/` (livros, provas, checkpoint, `REVISAR-TALES.md`,
  ferramentas). **No Ped: `~/PedQuestoes/Biblioteca/`** com a mesma estrutura.

A Parte 12 detalha a divisão de trabalho Claude x Codex para o Ped.
