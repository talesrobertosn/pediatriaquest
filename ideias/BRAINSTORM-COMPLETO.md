# Ped Questões · Projeto completo do site

**Brainstorm de produto, design, conteúdo, infraestrutura e execução**

Preparado para o Tales em 21/12/2026, a partir da varredura completa do Orto Questões (código, dados, scripts,
documentos) e da pesquisa das provas de pediatria. Nada foi construído ainda: este documento é o projeto. Ele foi
escrito para ser lido pelo Tales, pela pediatra revisora e pelos agentes (Claude e Codex) que vão construir.

## Como ler

- **Tales:** comece pela Parte 1 (a ideia e as decisões, 2 páginas), depois a Parte 4 (arte e personagens), a
  Parte 5 (as páginas) e a Parte 15 (o que depende de você).
- **Pediatra:** Partes 6 (calculadoras), 7 (conteúdo e taxonomia) e 5.12 (casos discursivos).
- **Claude e Codex:** o documento inteiro; as Partes 2, 3, 8, 12 e 13 são o roteiro técnico.

## Sumário

1. A ideia, para quem, as decisões principais, métricas
2. O que o Orto já tem (inventário completo) e o destino de cada peça no Ped
3. Arquitetura: como o Ped nasce do código do Orto
4. Direção de arte, personagens, cenários, marca e sistema de design
5. Página por página (36 telas)
6. Calculadoras, escalas, classificações e tabelas (54 ferramentas)
7. Conteúdo: o que mais cai no TEP, taxonomia, fontes, linha de produção, metas, a pediatra
8. Infraestrutura: Supabase novo, cadastro, pagamentos, e-mails, domínio (passo a passo)
9. Painel do administrador próprio
10. Vendas: planos, preço, grátis x assinante, marketing
11. Oportunidades novas
12. Claude e Codex trabalhando juntos
13. Plano de execução por fases
14. Riscos
15. Decisões que estão com o Tales

Apêndices: glossário e fontes.

---
# Parte 1 · A ideia em uma página, as decisões e o produto

## 1.1 A ideia

**Ped Questões é o Orto Questões da pediatria, com uma coisa a mais que a ortopedia não tinha: ferramentas de
plantão.** O aluno estuda para o TEP e para as provas de área de atuação com o mesmo método que já funciona no
Orto (questão oficial, comentário que é uma miniaula, revisão no dia certo, cronograma que decide por ele, resumo
na ordem do que cai). E, no meio do plantão, abre o mesmo site para calcular a dose de amoxicilina, montar a
folha de emergência por peso, conferir o Glasgow do lactente ou ver quais vacinas faltam. A ferramenta de plantão
traz o médico todo dia; o estudo vende a assinatura.

Tudo embalado num desenho animado de TV infantil, original, com três personagens (Pepê, o bebê; Gigi, a girafa;
Tatá, o tatu-bola) e uma casa-consultório em que cada página é um cômodo.

## 1.2 Para quem

| Público | Quantos (ordem de grandeza, a confirmar) | Do que precisa | O que paga |
|---|---|---|---|
| Residente de pediatria R1, R2, R3 | Milhares por ano no Brasil | TEP seriado, TEP no R3, plantão | Assinatura anual |
| Pediatra recém-formado que vai fazer o TEP | Milhares | Prova de título, 50 objetivas + discursiva | Semestral/anual |
| Pediatra fazendo área de atuação (Neonatologia, UTI, Emergência) | Centenas a milhares | Prova específica | Plano com a área |
| Estudante de Medicina e candidato a R1 | Dezenas de milhares | Pediatria para residência | Plano estudante (fase 2) |
| Médico generalista, de UPA, de PSF que atende criança | Muito grande | Calculadoras e escalas | Grátis (porta de entrada) |
| Enfermagem pediátrica e neonatal | Grande | Calculadoras de diluição, escalas | Grátis/futuro |

## 1.3 Decisões principais (o que este projeto recomenda)

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | Mesmo código do Orto ou site separado? | **Mesmo código, como segunda especialidade**, com domínio, marca, banco e conteúdo próprios | Herda conta, pagamento, cronograma, revisão, simulados, flashcards, admin e testes sem manter tudo em dobro (Parte 3) |
| 2 | Mesmo Supabase ou novo? | **Projeto Supabase novo** | Dados de clientes, pagamentos e limites separados; o Orto não corre risco; métricas limpas (Parte 8) |
| 3 | Mesmo Mercado Pago? | **Mesma conta de vendedor, aplicação nova** (ou mesma aplicação com webhook novo), produtos com nome "Ped Questões" | Um CNPJ/CPF, extratos separados por aplicação (Parte 8) |
| 4 | Arte | **Desenho de TV infantil, original, em SVG**, três personagens | Pedido do Tales; leve; consistente; vira marca (Parte 4) |
| 5 | Personagens | **Pepê (bebê), Gigi (girafa), Tatá (tatu-bola)** | Papéis claros, silhuetas fortes, fauna brasileira (Parte 4) |
| 6 | O que lança primeiro | **Calculadoras (15) + TEP 1998-2019 comentado + treino/revisão/cronograma** | Calculadoras trazem tráfego; o TEP público dá o primeiro acervo (Parte 13) |
| 7 | Plano grátis | Calculadoras ilimitadas e sem login; 20 questões por dia; amostra de resumos | Porta de entrada larga (Parte 10) |
| 8 | Preço | Ancorar abaixo do Orto no lançamento: **R$ 34,90 mensal, R$ 29,90/mês semestral, R$ 24,90/mês anual**, com preço de inauguração garantido | Público maior e mais jovem; competir com cursinhos caros (Parte 10) |
| 9 | Diferencial de produto | **Treino da prova teórico-prática (casos discursivos)** | 60% da nota do TEP, e ninguém treina isso direito (Parte 5) |
| 10 | Quem escreve | Claude e Codex produzem; **a pediatra revisa e assina**; o Tales aprova | Credibilidade médica e segurança das doses (Parte 12) |

## 1.4 O que o Ped Questões é e não é

**É:** banco de questões oficiais comentadas; treino da discursiva; cronograma; revisão espaçada; resumos na
ordem da prova; flashcards; simulado nacional mensal; calculadoras e escalas com fonte; calendário vacinal e
curvas; ranking e ligas; tudo no celular, funcionando sem internet nas ferramentas.

**Não é:** prontuário; prescrição eletrônica; substituto de protocolo institucional; curso com professor ao vivo;
rede social. Não guarda dado de paciente.

## 1.5 Nome, marca e domínio

- Nome: **Ped Questões** (grafia alternativa aceita: PedQuestões). Fala: "Péd Questões".
- Assinatura: "Questões de pediatria comentadas e ferramentas de plantão."
- Domínio: **`pedquestoes.com.br`** (definido pelo Tales em 21/12/2026: "O site será pedquestoes.com.br"). Na
  consulta pública de 21/12/2026 ele aparecia sem registro, mas só fica garantido quando o Tales registrar no
  registro.br (Fase 0). Proposta: registrar também `pedquestoes.com`, redirecionando (Parte 15).
- Nome do repositório de ideias: `pediatriaquest` ("Pediatria Quest" é o nome de trabalho; a marca e o endereço
  usam "Ped Questões").
- Instagram: `@pedquestoes` (checar).
- Ligação com o Orto: rodapé discreto "Da mesma casa do Orto Questões"; a coruja do Orto aparece como figurante
  "prima" no Ped. Pacote combinado com desconto para quem assina os dois (Parte 10).

## 1.6 Métricas de sucesso (as que o painel precisa mostrar desde o dia 1)

| Métrica | Meta dos primeiros 6 meses (proposta) |
|---|---|
| Usuários únicos nas calculadoras por mês | 20 mil |
| Contas criadas | 5 mil |
| Conversão conta → assinante | 6% a 10% |
| Assinantes ativos | 400 a 600 |
| Retenção de assinantes no 3º mês | 75% |
| Questões oficiais comentadas no ar | 1.200 (TEP 1998-2019) + 300 de residência |
| Calculadoras revisadas pela pediatra | 30 |
| Nota média dos comentários | 8,5 de 10 |
| Erros de dose relatados e confirmados | **zero** (meta absoluta) |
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
# Parte 3 · Arquitetura: como o Ped nasce do código do Orto

## 3.1 Três caminhos possíveis

| Caminho | Como seria | Vantagem | Problema |
|---|---|---|---|
| A. Cópia (fork) num repositório novo | Copiar o repositório, trocar tudo | Isolamento total | Toda melhoria do Orto tem de ser feita duas vezes; em 6 meses os dois divergem e o custo dobra |
| B. **Mesmo repositório, duas especialidades** | Um código, uma configuração por especialidade (`ESPECIALIDADE=orto` ou `ped` no build), conteúdo em pastas separadas, dois deploys | Uma correção vale para os dois; testes comuns; os agentes já conhecem o código | Exige trabalho inicial de "desortopedizar" o código (textos, áreas e provas viram configuração) |
| C. Monorepo com pacotes | Núcleo comum como pacote, dois apps | O mais limpo a longo prazo | Reorganização grande demais agora |

**Recomendação: B agora, caminhando para C sem pressa.**

## 3.2 Como fica o caminho B na prática

1. **Arquivo de especialidade.** `src/especialidade/orto.ts` e `src/especialidade/ped.ts` exportam o mesmo
   formato: nome, domínio, cores, fontes, provas, áreas, taxonomia, textos de venda, frases, emblemas, datas de
   prova, planos e preços, personagens, flags de recursos (atlas, ultrassom, calculadoras). O build escolhe um
   pela variável `VITE_ESPECIALIDADE`.
2. **Conteúdo em pastas separadas.** `public/acervo/` vira `public/acervo-orto/` e `public/acervo-ped/`;
   `conteudo/biblioteca/` idem; `conteudo/calculadoras/` só no Ped. O gerador lê a pasta da especialidade.
3. **Tema visual por especialidade.** `estilos/tokens-orto.css` e `estilos/tokens-ped.css` (Parte 4). Os
   componentes usam só variáveis, nunca cor fixa.
4. **Arte por especialidade.** `public/pixel/` (Orto) e `public/desenho/` (Ped). Componentes de mascote ganham
   uma interface comum (`<Personagem quem="guia" pose="comemorando" />`) que resolve para a coruja no Orto e para
   a Gigi no Ped.
5. **Supabase por especialidade.** Variáveis `VITE_SUPABASE_URL` e chave diferentes em cada deploy; as
   migrações são as mesmas (com pequenas diferenças em textos e preços, parametrizadas por tabela de
   configuração, não por código SQL diferente).
6. **Dois workflows de publicação.** `publicar-orto.yml` (como hoje) e `publicar-ped.yml` (mesmo esqueleto, outro
   repositório de Pages ou outro destino). Opção simples: o repositório do Ped é um segundo repositório **só de
   publicação** que recebe o build (GitHub Pages só serve um site com domínio por repositório).
7. **Testes.** `npm test` roda os testes comuns uma vez e os de conteúdo por especialidade.

## 3.3 Trabalho de "desortopedização" (pré-requisito, tarefa do Codex ou do Claude)

A varredura achou texto e regra de ortopedia espalhados em: `src/config.ts` (`SITE`, `ROTULO_SIMULADOS`,
`DESCRICAO_PROVA`, `rotuloProva`, `PREFIXO_ARMAZENAMENTO`), `App.tsx` (`TITULOS`), `index.html`, `dados/tipos.ts`
(`Area`, `AREAS_TREINO`), `dados/acervo.ts` (`PROVAS_DOS_SIMULADOS`, `TEMA_DA_AREA`), `dados/modalidades.ts`,
`dados/planoEstudo.ts` (data do TEOT, `soTeot`), `dados/calendarioProvas.ts`, `estado/conquistas.ts`
(`DATAS_PROVA`, nomes de emblemas), `eventos/*`, `conta/perfilEstudo.ts`, `conta/passosPerfil.ts`,
`dados/frasesInicio.ts`, `dados/planos.ts`, `dados/vendas.ts`, `Treinar.tsx` (`ORDEM_PROVAS`,
`CADERNOS_DO_ENARE`), `Inicio.tsx` (`PROVAS_DO_ACERVO`), `Rodape.tsx`, `Sobre.tsx`, `Termos.tsx`,
`CondicoesAssinatura.tsx`, `portal/rotas.ts`, `componentes/mascote/falasBichos.ts`, `src/conta/supabase.ts`
(chave de reserva e `storageKey`), `supabase/functions/_shared/precos.ts`, `criar-checkout` (nome dos planos),
textos dos e-mails.

Roteiro: (1) inventário automático por `grep` de TEOT, TARO, ortoped, SBOT, Orto, Rockwood, Campbell...; (2) mover
cada um para o arquivo de especialidade; (3) testes que garantem que o build `orto` continua idêntico (comparar
prints antes e depois com `scripts/capturar_telas.mjs`); (4) só então criar o `ped.ts`. Estimativa: 1 a 2 semanas
de agente, em PRs pequenos por área do código.

## 3.4 Estrutura de pastas proposta (só o que é novo)

```
src/especialidade/          orto.ts, ped.ts, tipos.ts, index.ts (escolhe pela env)
src/ped/                    código que só existe no Ped
  calculadoras/             motor.ts, tipos.ts, dados/*.json, componentes/*.tsx
  emergencia/               folha PALS por peso
  vacinas/                  calendário interativo
  crescimento/              curvas OMS (reaproveita a biometria do ultrassom)
  casos/                    casos discursivos (modo TEP teórico-prático)
  plantao/                  PWA "Ped Plantão"
public/desenho/             arte do Ped (Parte 4)
public/acervo-ped/          acervo gerado do Ped
conteudo/ped/               biblioteca, classificações/escalas, casos, calculadoras (fonte)
docs/pedquestoes/           este brainstorm e os documentos vivos do Ped
fixtures/ped/               testes das calculadoras com casos-gabarito
~/PedQuestoes/Biblioteca/   (fora do git) livros, provas, checkpoint
```
# Parte 4 · Direção de arte e personagens

> Pedido do Tales (21/12/2026): sair do pixel art HD-2D do Orto Questões e ir para um **desenho animado de TV
> infantil**, com **3 personagens principais (2 animais e 1 humano ou meio humanoide, talvez um bebê)** e artes
> de página "como se fosse um quarto em desenho". Manter a ideia de ter arte em cada página, mudando o estilo.

## 4.1 O estilo em uma frase

**"Um desenho de TV para criança pequena, feito para adulto estudar."** Traço grosso e macio, formas redondas,
cores chapadas com uma sombra só, cenários que parecem um quarto de criança visto de frente, como palco de
desenho animado. Ternura na arte, seriedade no conteúdo: a questão, o comentário e a calculadora continuam com
tipografia limpa, contraste alto e zero infantilização do texto médico.

### Por que funciona para pediatra

- Pediatria é a especialidade que convive com desenho animado: consultório, sala de espera, carteirinha de
  vacina, adesivo de "fui corajoso". O estilo conversa com o dia a dia de quem estuda.
- Diferencia na hora de qualquer concorrente (cursinhos usam foto de banco de imagem e azul-hospital).
- Dá personagens que rendem post, figurinha, vídeo curto, brinde, adesivo e camiseta.

### O que o estilo NÃO é

- Não é cópia de nenhum desenho existente: personagens, cores e cenários são originais. Nada de "parecido com"
  personagem famoso nos prompts de geração; descrevemos atributos (forma, cor, traço), nunca o nome de uma série.
- Não é "fofo demais" no conteúdo: nenhum balão de personagem fala no meio do enunciado ou do comentário.
- Não é pixel art, nem 3D, nem foto.

## 4.2 Regras visuais (a "bíblia" do desenho)

| Item | Regra |
|---|---|
| Traço | Contorno contínuo, cor **marrom-ameixa escuro** (`#3B2A3A`), nunca preto puro. Espessura 3 a 4 px em 1x para personagem, 2 px para objetos de fundo. Pontas arredondadas. |
| Formas | Tudo derivado de círculo, gota e retângulo de canto muito arredondado. Nada de ângulo agudo, exceto quando for de propósito (agulha, raio de alerta). |
| Cor | Chapada. **Uma** sombra por objeto (10 a 15% mais escura, sempre para baixo e à direita). Brilho só nos olhos e em objetos de vidro. Sem degradê nos personagens. |
| Luz | Cenário com luz de manhã: céu ou parede clara, sombra suave no chão. Modo escuro = "hora de dormir": o mesmo quarto à noite, abajur aceso, estrelas na janela. |
| Proporção | Personagens com cabeça grande (1/3 a 1/2 da altura), olhos grandes e separados, mãos de 4 dedos. |
| Textura | Zero ruído. No máximo uma textura de papel bem leve no fundo da página. |
| Movimento | Animações curtas, elásticas ("squash and stretch"), sempre com opção de reduzir movimento respeitada. |
| Tamanho | Personagem nunca passa de 30% da altura da tela no celular durante o estudo. Na página de vendas pode ser herói. |

### Paleta proposta "Quarto de Brinquedos"

Base clara (dia):

| Nome | Uso | Hex |
|---|---|---|
| Creme de leite | Fundo da página | `#FFF8EE` |
| Papel | Cartões | `#FFFFFF` |
| Ameixa | Texto e contorno | `#3B2A3A` |
| Lavanda suave | Texto secundário | `#6F6080` |
| Água-marinha | Cor da marca (botões principais) | `#2BB3A3` |
| Água-marinha escura | Botão pressionado, links | `#178C80` |
| Pêssego | Acento quente, destaques | `#FF9F7A` |
| Amarelo-patinho | Conquistas, estrela, ofensiva | `#FFD24D` |
| Azul-céu | Informação, gráficos | `#6EC1FF` |
| Rosa-chiclete | Erros suaves, "revisar" | `#FF7BA6` |
| Verde-folha | Acerto | `#4CC26E` |
| Vermelho-tomate | Erro definitivo, alerta de dose | `#E5484D` |

Noite (modo escuro "hora de dormir"): fundo `#1E1A2E` (azul-noite), cartões `#2A2440`, texto `#F5EFFF`,
marca `#4FD1C1`, acentos iguais com 10% menos saturação. O contraste mínimo de texto continua AA (4,5:1).

**Cores por grande área** (para etiquetas, lombadas dos resumos e gráficos): Neonatologia = rosa-bebê `#FFB3C7`;
Infectologia = verde-limão `#B5E36B`; Respiratório = azul-céu; Crescimento e nutrição = pêssego; Imunizações =
amarelo-patinho; Emergência = tomate; Adolescência = lavanda `#B79CFF`; Cardio = vermelho-cereja `#E0607E`;
Gastro = laranja-cenoura `#FFA552`; Neuro = roxo-uva `#8E6CF0`; Hemato-onco = vinho `#B0435E`; Endócrino =
caramelo `#D99A4E`; Nefro = azul-piscina `#55C7E0`; demais = cinza-quente `#C9BFB5`.

### Tipografia

- Títulos e marca: uma fonte arredondada e amigável (sugestão: **Baloo 2** ou **Fredoka**, Google Fonts, gratuitas).
- Texto de estudo (enunciado, alternativas, comentário, resumo, calculadora): **Inter** ou **Nunito Sans**, que já
  segura leitura longa. Números de calculadora em fonte tabular (Inter com `font-variant-numeric: tabular-nums`).
- Nunca fonte "infantil" no texto médico.

## 4.3 Os personagens: brainstorm

O pedido é 3 principais: 2 animais e 1 humano (ou meio humanoide, ou bebê). Três propostas completas, depois a
recomendação.

<!-- ESBOCOS -->

### Proposta A · "A Turma do Plantão" (recomendada)

1. **Pepê, o bebê** (humano). 1 ano e pouco, macacão água-marinha com um estetoscópio de brinquedo pendurado no
   pescoço, uma meia sempre caindo, um tufo de cabelo em espiral. Não fala frases: balbucia e reage ("Bá!").
   É o "paciente-aluno": ele é o motivo de tudo. Aparece comemorando acerto (bate palmas), dormindo quando o
   usuário fica parado, engatinhando na barra de progresso, segurando a carteirinha de vacina. O nome conversa com
   "**Ped** Questões" (PED → Pepê).
2. **Gigi, a girafa** (animal). Professora e "enfermeira-chefe". Pescoço com marcas de régua (é literalmente uma
   curva de crescimento ambulante), óculos redondos, jaleco curto, prancheta. Calma, organizada, explica.
   Dona das **calculadoras, das curvas de crescimento, do cronograma e dos resumos**. Bordão: "Vamos medir isso
   direitinho."
3. **Tatá, o tatu-bola** (animal, fauna brasileira). Bombeiro-socorrista da turma: capacete vermelho, mochila
   com cruz, enrola-se numa bola-escudo quando "protege" (gancho para vacinas e imunidade) e sai rolando a toda
   velocidade quando é emergência. Dono da **emergência, do simulado cronometrado, do ranking e das conquistas**.
   Bordão: "Bora, que é urgência!"

Por que essa: três papéis distintos e fáceis de ler numa olhada (o bebê que cuida, a girafa que ensina e mede, o
tatu que corre e protege); dois animais com silhuetas inconfundíveis (pescoço comprido x bola); fauna brasileira
dá identidade nacional; cada um tem "território" no site, o que organiza a arte das páginas.

### Proposta B · "A Casa da Árvore"

1. **Lia**, uma menina de 6 anos que quer ser pediatra (humana, com jaleco que arrasta no chão).
2. **Doutor Pinguim**, que é o professor (sério, de gravata-borboleta).
3. **Baleia Bel**, que mede e pesa (balança no lugar da barriga).
Ponto forte: a criança "aprendiz" espelha o aluno. Ponto fraco: pinguim e baleia são pouco brasileiros e baleia
é difícil de encaixar em cenário de quarto.

### Proposta C · "Berçário do Bosque"

1. **Nino**, bebê-broto (meio humanoide: bebê com folhinha na cabeça, cresce com o progresso do aluno).
2. **Capi, a capivara** (tranquila, é a mascote da calma antes da prova).
3. **Arara Rubi** (fala muito, anuncia questões, ranking e avisos).
Ponto forte: muito brasileiro e "fofo de internet" (capivara). Ponto fraco: Nino como planta afasta do tema
bebê/criança real, e a capivara já é muito usada em marcas.

**Recomendação: Proposta A**, com dois empréstimos da C: a ideia de o bebê "crescer" com o progresso do aluno
(Pepê vai de recém-nascido a criança de 2 anos ao longo dos níveis) e uma capivara como figurante de cenário.

### 4.3.1 Ficha de cada personagem (Proposta A)

**Pepê**
- Altura: 3 cabeças. Cabeça bem redonda, bochecha rosada `#FFB3A0`, olhos ovais grandes, um dente.
- Roupa: macacão `#2BB3A3` com botões amarelos; meia direita listrada caindo.
- Acessório-assinatura: estetoscópio de brinquedo (laranja e amarelo).
- Personalidade: curioso, alegre, imita o que vê. Nunca chora de verdade no site (só "beicinho" quando o aluno
  erra, e logo passa).
- Evolução (gamificação): RN no berço (nível 1) → senta (2) → engatinha (3) → fica em pé (4) → anda (5) →
  corre com a mochila (6) → "formatura" com capelo e o TEP na mão (7). Os marcos seguem o desenvolvimento motor
  real: vira conteúdo e é coerente com a especialidade.

**Gigi**
- Altura: o pescoço sai do quadro de propósito; no celular aparece do pescoço para cima, "entrando" pela lateral.
- Cores: amarelo-patinho com manchas pêssego; marcas de régua no pescoço a cada "10 cm".
- Roupa: jaleco curto lavanda, óculos redondos, prancheta.
- Personalidade: paciente, metódica, adora tabela. É a voz dos avisos de segurança das calculadoras ("Confira a
  dose máxima!").

**Tatá**
- Forma: bola com cinco faixas na carapaça (o tatu-bola tem placas articuladas), focinho comprido, orelhas
  pequenas, patas curtas.
- Cores: carapaça cinza-quente `#C9BFB5` com faixas pêssego, capacete tomate.
- Personalidade: ágil, divertido, competitivo, um pouco atrapalhado (às vezes rola longe demais).
- Poses especiais: "bola-escudo" (vacinas, proteção), "rolando" (carregando, transições), "pódio" (ranking).

### 4.3.2 Figurantes (aparecem em cenários, sem papel fixo)

Capivara de pijama (sala de espera), passarinho que mora no relógio do quarto (cronômetro), polvo-mordedor de
brinquedo (8 braços, segura 8 seringas na farmácia), sapinho de pelúcia (caderno de erros), e uma **cameo da
coruja do Orto Questões** como "prima que estuda ortopedia" (liga as duas marcas sem misturar).

### 4.3.3 Poses necessárias (lista de produção)

Por personagem, 12 poses base: neutro, acenando, comemorando, pensando, apontando (esquerda/direita), lendo,
escrevendo, dormindo, surpreso, triste leve, correndo/engatinhando, segurando cartaz em branco (para textos
dinâmicos). Extras: Pepê nos 7 estágios; Gigi medindo, Gigi com calculadora gigante; Tatá bola-escudo, rolando,
no pódio. Total inicial: **36 poses base + 13 extras = 49 desenhos**, em SVG.

## 4.4 Cenários: o "quarto em desenho" para cada página

Ideia central: **o site é uma casa-consultório de desenho animado**. Cada página é um cômodo. A navegação vira
"andar pela casa". Todos os cenários são vistos de frente, como palco, com o chão ocupando o terço de baixo e
espaço livre no meio para o conteúdo.

| Página | Cômodo | Elementos | Personagem dono |
|---|---|---|---|
| Inicial (não logada) | Fachada da casa-consultório ao amanhecer, porta aberta | Placa "Ped Questões", janela com Pepê acenando, Tatá chegando rolando, Gigi espiando pelo telhado | Todos |
| Inicial logada (hub) | Sala de estar / sala de espera | Sofá, tapete de letras, quadro de avisos (conquistas), relógio com passarinho, porta para cada cômodo | Pepê |
| Treinar | Sala de brinquedos com mesa baixa | Blocos de montar com letras A, B, C, D, cadeirinhas, cesto de brinquedos = filtros | Pepê e Gigi |
| Sessão de questões | O mesmo quarto, bem desfocado e claro (não atrapalha a leitura) | Só um canto da mesa e Pepê pequeno no canto da barra de progresso | Pepê |
| Revisão e caderno de erros | Cantinho da leitura | Pufe, abajur, pilha de livros com marca-página, sapinho de pelúcia | Gigi |
| Simulados | Ginásio de brinquedos / pista de corrida no corredor | Cronômetro gigante, cones, bandeirinha de chegada | Tatá |
| Simulado Nacional | Quadra com arquibancada de bichinhos | Placar, faixas | Tatá |
| Desempenho | Parede de medir altura do quarto | Régua de parede com marcas e datas (curva do aluno), Gigi medindo o Pepê | Gigi |
| Ranking e ligas | Pódio de blocos no tapete | Medalhas de papelão, bandeirinhas | Tatá |
| Cronograma | Parede do quarto com calendário de adesivos | Adesivos de estrela, mural de cortiça | Gigi |
| Resumos (biblioteca) | Estante de livros de pano e livros grandes | Livros com lombada na cor da área, escadinha, almofadas | Gigi |
| Flashcards | Mesa com cartas de memória (jogo da memória) | Cartas viradas, ampulheta | Pepê |
| Calculadoras | Farmacinha / balcão de enfermagem | Balança de bebê, régua, seringas coloridas no polvo-mordedor, frascos | Gigi |
| Escalas e classificações | Consultório: maca com lençol de bichinhos | Negatoscópio infantil, quadro de olhos (Snellen com bichos) | Gigi e Tatá |
| Emergência (calculadoras de urgência) | Ambulância de brinquedo / carrinho de parada | Luzes giratórias suaves, mochila de socorro | Tatá |
| Vídeos (em breve) | Sala de TV com cortina fechada e plaquinha "Em breve" | TV antiga com antena, pipoca, Pepê de pijama esperando | Pepê |
| Vacinas (calendário interativo) | Posto de vacina de brinquedo | Carteirinha gigante, adesivos "fui corajoso" | Tatá (bola-escudo) |
| Conta e plano | Quarto do Pepê com cofrinho | Cofrinho de porquinho, porta-retrato | Pepê |
| Planos/vendas | Vitrine de loja de brinquedos | Prateleiras com os planos como "caixas de brinquedo" | Todos |
| Suporte | Telefone de lata entre duas janelas | Gigi atendendo | Gigi |
| Página 404 | Pepê se escondeu atrás da cortina | "Opa, essa página foi brincar lá fora" | Pepê |
| Carregando | Tatá rolando pela tela | — | Tatá |
| Admin | Sala dos professores (só para o Tales) | Quadro branco, café, Gigi de jaleco | Gigi |

**Dia e noite:** cada cenário tem versão dia e noite (modo escuro). Na noite, as janelas mostram lua e estrelas,
o abajur acende, Pepê aparece de pijama. Só troca a cor, a composição é a mesma, então dá para fazer em SVG com
variáveis de cor.

**Sazonais** (substituem os eventos do Orto): Natal (pinheiro de feltro no canto, Pepê de gorro), Festa Junina
(bandeirinhas, Tatá de chapéu de palha), Dia das Crianças (12/10, confete), Outubro Rosa e Novembro Azul (laço na
porta), semana da prova do TEP (contagem regressiva na porta da casa), Agosto Dourado (aleitamento materno:
laço dourado e mural). Regra herdada do Orto: enfeite sazonal só com print e OK do Tales.

## 4.5 Como produzir a arte (técnica)

### Recomendação

1. **Personagens em SVG vetorial**, desenhados a partir de uma folha-modelo (model sheet) aprovada. SVG é leve,
   fica nítido em qualquer tela, troca cor por variável (modo noite, roupas sazonais) e anima por CSS.
2. **Cenários em SVG em camadas** (fundo, meio, frente). Peças reaproveitáveis (janela, abajur, estante, tapete)
   viram um "kit de cenário" que monta cômodos novos rapidamente.
3. **Animações**: CSS para piscar, respirar, balançar; **Lottie** (arquivo JSON leve) para as poucas animações
   longas (Pepê engatinhando na barra, Tatá rolando no carregamento, comemoração de conquista).
4. **Geração com IA só como rascunho**: usar gerador de imagem para explorar ideias e poses (a partir das fichas
   acima, sem citar nenhuma marca), escolher, e redesenhar limpo em vetor. O arquivo final nunca é o PNG da IA,
   para garantir consistência e propriedade da arte.

### Fluxo de aprovação

1. Rascunhos de cada personagem (3 a 5 variações) → Tales escolhe.
2. Folha-modelo final (frente, perfil, costas, 5 expressões, paleta) → OK do Tales → vira a fonte da verdade em
   `public/desenho/personagens/` com um `LEIA-ME.md`.
3. Kit de cenário + 3 cômodos piloto (inicial, treinar, calculadoras) → OK.
4. Resto dos cômodos em lote.

### Estrutura de arquivos proposta

```
public/desenho/
  personagens/pepe/   (neutro.svg, comemorando.svg, ..., estagios/rn.svg ... formatura.svg)
  personagens/gigi/
  personagens/tata/
  figurantes/
  cenarios/kit/       (janela.svg, abajur.svg, estante.svg, tapete.svg ...)
  cenarios/inicio-dia.svg, inicio-noite.svg, treinar-dia.svg ...
  animacoes/          (lottie .json)
  sazonais/
docs/design/PED-DIRECAO-ARTISTICA.md   (esta parte, viva)
.claude/skills/arte-desenho/SKILL.md   (substitui a arte-hd2d no Ped Questões)
```

### Acessibilidade e desempenho

- Todo SVG decorativo com `aria-hidden="true"`; personagem que transmite informação (por exemplo, "acertou")
  tem texto equivalente na tela.
- Peso alvo: cenário ≤ 60 KB (SVG otimizado com SVGO), personagem ≤ 15 KB, Lottie ≤ 80 KB.
- `prefers-reduced-motion`: sem animação contínua, só troca de pose.
- Nenhuma arte atrás do texto de estudo: o cenário fica no topo (faixa de 120 a 200 px) ou na lateral no desktop.

## 4.6 Marca

- **Nome:** Ped Questões. Grafia na fala dos vídeos: "Péd Questões".
- **Logo:** a palavra "Ped" em Baloo 2 negrito água-marinha, com o "e" desenhado como a cabeça do Pepê vista de
  cima (o tufo de cabelo em espiral faz o miolo do "e"); "Questões" em ameixa. Versão ícone: só o "e"-Pepê num
  círculo água-marinha.
- **Favicon:** o círculo com o tufo em espiral.
- **Assinatura de e-mail e redes:** os três personagens espiando por cima da borda.
- **Domínio:** `pedquestoes.com.br` (definido pelo Tales em 21/12/2026). Registrar no registro.br antes de
  qualquer divulgação: até lá o endereço não aparece em arte, post ou e-mail público.

## 4.7 Prompts para explorar a arte com IA de imagem (rascunho, não arte final)

Usar em português ou inglês, sempre sem citar série, estúdio ou personagem existente.

```
Ilustração de personagem original para um site de estudo de pediatria, estilo desenho animado de TV infantil
2D, traço contínuo grosso marrom-ameixa, cores chapadas com uma sombra suave, formas arredondadas, fundo branco.
Personagem: bebê humano de cerca de 1 ano, cabeça grande e redonda, bochechas rosadas, um tufo de cabelo em
espiral, um dente, macacão verde-água com botões amarelos, meia direita listrada caindo, estetoscópio de
brinquedo laranja no pescoço. Pose: sentado, batendo palmas, muito feliz. Folha com 4 variações lado a lado.
```

```
Ilustração de personagem original, mesmo estilo (desenho de TV infantil 2D, traço grosso marrom-ameixa, cores
chapadas). Girafa professora: pelagem amarela com manchas pêssego, marcas de régua no pescoço, óculos redondos,
jaleco curto lilás, prancheta na mão, expressão calma e simpática. Corpo inteiro, fundo branco, 4 variações.
```

```
Ilustração de personagem original, mesmo estilo. Tatu-bola brasileiro socorrista: carapaça cinza-quente com
faixas pêssego, capacete vermelho de bombeiro, mochila pequena com cruz branca, focinho comprido, expressão
animada. Mostrar: em pé, e enrolado como uma bola-escudo. Fundo branco, 4 variações.
```

```
Cenário original de desenho animado infantil 2D visto de frente como um palco: quarto de brinquedos de uma
casa-consultório pediátrica, manhã clara, parede creme, tapete de letras, mesa baixa com blocos A B C D, estante
baixa, janela com céu azul. Traço grosso marrom-ameixa, cores chapadas, uma sombra suave, sem personagens,
espaço livre no centro para texto. Proporção 16:9.
```
## 4.8 Sistema de design (tokens e componentes)

### Tokens

```css
:root {                     /* dia */
  --ped-fundo: #FFF8EE;      --ped-cartao: #FFFFFF;     --ped-cartao-2: #FFF1DD;
  --ped-texto: #3B2A3A;      --ped-texto-2: #6F6080;    --ped-traco: #EADFD0;
  --ped-marca: #2BB3A3;      --ped-marca-forte: #178C80; --ped-marca-veu: #DDF5F1;
  --ped-quente: #FF9F7A;     --ped-sol: #FFD24D;        --ped-ceu: #6EC1FF;
  --ped-acerto: #2F9E5A;     --ped-erro: #D6454B;       --ped-aviso: #C98A10;
  --ped-dose-alerta: #E5484D;
  --raio-1: 8px; --raio-2: 14px; --raio-3: 22px; --raio-pilula: 999px;
  --e-1: 4px; --e-2: 8px; --e-3: 12px; --e-4: 16px; --e-5: 24px; --e-6: 32px; --e-7: 48px; --e-8: 64px;
  --sombra-1: 0 2px 0 #EADFD0;          /* sombra "de papel": sólida, curta, sem desfoque */
  --sombra-2: 0 4px 0 #E2D3C0;
  --contorno: 2px solid #3B2A3A;        /* para elementos "desenhados" (botões principais, cartões-herói) */
  --fonte-titulo: "Baloo 2", "Fredoka", system-ui, sans-serif;
  --fonte-texto: "Inter", "Nunito Sans", system-ui, sans-serif;
}
:root[data-tema="escuro"] { /* "hora de dormir" */
  --ped-fundo: #1E1A2E; --ped-cartao: #2A2440; --ped-cartao-2: #332C4D;
  --ped-texto: #F5EFFF; --ped-texto-2: #C7BCE0; --ped-traco: #3D355A;
  --ped-marca: #4FD1C1; --ped-marca-forte: #7FE3D6; --ped-marca-veu: #1F3B3E;
  --sombra-1: 0 0 0 1px #3D355A; --sombra-2: 0 0 0 1px #4A4170;
}
```

### Tipografia (escala)

| Uso | Fonte | Tamanho/peso |
|---|---|---|
| Título de página | Baloo 2 | 32 (celular) / 44 (computador), 700 |
| Título de seção | Baloo 2 | 22 / 28, 700 |
| Título de cartão | Baloo 2 | 18, 600 |
| Corpo | Inter | 17, 400, entrelinha 1,6, coluna até 72 caracteres |
| Enunciado e comentário | Inter | 18, 400, entrelinha 1,65 |
| Rótulo | Inter | 13, 700, caixa alta, espaçamento +0,06em |
| Número grande (resultado de dose, nota) | Baloo 2 | 40 a 56, 700, números tabulares |

### Componentes

- **Botão principal**: fundo água-marinha, texto branco, contorno ameixa de 2 px, sombra de papel embaixo (4 px);
  ao pressionar, "afunda" (sombra some, desce 2 px). Altura 48 px (celular) e 44 px (computador).
- **Botão secundário**: fundo cartão, contorno ameixa, texto ameixa.
- **Botão de perigo/dose**: tomate, só para "tirar do ar", "excluir" e emergência.
- **Cartão**: fundo branco, raio 22, traço `--ped-traco`, sombra de papel; cartões-herói com contorno desenhado.
- **Chip/pílula**: raio total, 32 px de altura, ícone desenhado opcional.
- **Etiqueta de área**: pílula com a cor da área a 20% e o texto em ameixa.
- **Selos**: "Novo" (sol), "Assinante" (pêssego com cadeado desenhado), "Diretriz atualizada" (céu com seta
  circular), "Revisada em" (verde-folha).
- **Balão de personagem**: fundo creme, contorno ameixa, rabinho apontando para o personagem; máximo 2 linhas;
  sempre com botão de fechar; nunca em cima do enunciado.
- **Ícones**: desenhados no estilo da casa (traço de 2 px, cantos redondos, preenchimento chapado), 24, 32 e 48 px.
  Conjunto inicial de 60 ícones (seringa, mamadeira, balança, régua, termômetro, pulmão, coração, cérebro,
  estetoscópio, carteirinha, calendário, troféu, estrela, livro, TV, ambulância...).
- **Campo de número (peso)**: grande (56 px), teclado numérico no celular, botões − e + de 0,1 kg e 1 kg, unidade
  fixa ao lado, validação viva.
- **Resultado de calculadora**: número grande, unidade por extenso, linha de limites, faixa de alerta.
- **Barra de progresso com o Pepê**: trilho de 10 px com bolinhas; o Pepê engatinha por cima.
- **Cartela de adesivos**: 7 círculos tracejados; o adesivo "cola" com uma animação de 300 ms.

### Movimento e som

- Duração padrão 200 ms (entrada), 150 ms (saída), curva elástica suave só nos personagens; interface sem
  elasticidade.
- Personagens: piscar a cada 4 a 7 s, respiração lenta, reação a acerto (pulo curto) e a erro (beicinho de 600 ms).
- `prefers-reduced-motion`: personagens estáticos, sem rolagem do Tatá (troca por barra simples).
- Sons opcionais e desligados por padrão: "plim" de acerto (xilofone), "bloop" de erro, chocalho ao ganhar adesivo.

### Acessibilidade (inegociável, herdada do Orto)

Contraste AA (4,5:1) em todo texto, inclusive sobre as cores de área; foco visível (anel água-marinha de 3 px);
navegação completa por teclado; alvos de 44 px; textos alternativos; nada de informação só por cor (acerto tem
ícone e palavra); arte decorativa com `aria-hidden`; leitura de tela testada nas calculadoras (o resultado é
anunciado quando muda).
# Parte 5 · Página por página

> Cada página tem: objetivo, quem chega, a cena (arte), o desenho da tela no celular e no computador, os blocos
> na ordem, as interações, os estados (carregando, vazio, erro, sem conta, sem assinatura), os textos-chave e o
> que medir. Os textos são propostas; o tom segue o Orto (gentil, direto, sem emoji, sem pressão) com o calor da
> pediatria.
>
> Convenção dos desenhos: `[ ]` botão, `( )` opção, `{ }` cena/arte, `▓` área de conteúdo, `…` continua.

## 5.1 Esqueleto comum a todas as páginas

**Cabeçalho (computador, 64 px):** logo "Ped Questões" (o "e"-Pepê) · Treinar · Calculadoras · Resumos ·
Cronograma · Ranking · Desempenho · [Menu ⌘K] · chip do limite ("12 de 20 hoje") · [Planos] (só sem assinatura)
· avatar · sol/lua.

**Cabeçalho (celular, 56 px):** logo · chip do limite · [Planos] · avatar · sol/lua.

**Barra de baixo (celular, 64 px, 5 itens):** Início · Treinar · Calculadoras · Resumos · Menu. O item ativo ganha
um "adesivo" (círculo água-marinha atrás do ícone) e o ícone desenhado em vez de contorno.

**Rodapé:** os três personagens espiando por cima da borda; colunas Estudar, Ferramentas, Assinante, Projeto;
linha legal; "Da mesma casa do Orto Questões"; "Ferramentas de apoio; não substituem o julgamento clínico."

**Menu "A Casa" (⌘K ou botão Menu):** abre de baixo no celular e no centro no computador. Em cima, busca ("o que
você procura? questões, dose, escala, resumo..."). Depois a **planta baixa desenhada** da casa-consultório com os
cômodos clicáveis (cada cômodo acende ao passar o mouse e mostra o nome). Abaixo da planta, a mesma lista em texto,
em grupos: **Estudar** (Treinar, Revisão, Casos discursivos, Simulados, Simulado Nacional, Flashcards, Resumos,
Temas que mais caem, Frases que caem, Vídeos), **Plantão** (Calculadoras, Emergência por peso, Escalas e
classificações, Vacinas, Curvas de crescimento), **Acompanhar** (Desempenho, Caderno de erros, Favoritas,
Cronograma, Relatório do mês), **Competir** (Ranking, Liga, Conquistas, A Turma), **Conta e ajuda** (Indique e
ganhe, Minha conta, Assinatura, Suporte, O projeto, Admin). Rodapé do menu: Termos, Condições, Direitos autorais,
Aviso de uso clínico.

**Camadas:** aviso de cookies; aviso de uso clínico (na primeira calculadora); convite diário (Pepê engatinhando
traz a cartinha); avisos de conquistas; convite para assinar (regras do Orto); faixa de aviso do admin.

**Estados padrão (todas as páginas):**
- Carregando: Tatá rolando de um lado ao outro numa faixa de 80 px + texto do que está carregando ("Separando as
  questões de neonatologia...").
- Vazio: personagem com cartaz em branco e um próximo passo ("Nenhuma favorita ainda. Toque na estrela de uma
  questão para guardar aqui.").
- Erro de rede: Gigi com o telefone de lata: "A internet tropeçou. Tentar de novo" + o que funciona offline.
- Sem conta: o conteúdo aparece com o botão trocado por "Criar conta grátis para responder".
- Sem assinatura: "degustação" (prévia real borrada + cadeado desenhado + uma frase do que libera).

---

## 5.2 Página inicial sem conta (vitrine) · `#/`

**Objetivo:** em 5 segundos a pessoa entende "questões de pediatria para o TEP + ferramentas de plantão, grátis
para começar"; em 30 segundos ela usou alguma coisa (respondeu uma questão ou calculou uma dose).

**Quem chega:** pelo Instagram (residente), pelo Google (alguém buscando "dose de amoxicilina pediátrica" ou "TEP
questões comentadas"), por indicação.

**Cena:** fachada da casa-consultório ao amanhecer (noite no modo escuro), porta aberta, placa "Ped Questões",
Pepê acenando da janela, Tatá chegando rolando pela calçada, pescoço da Gigi passando por cima do telhado.

### Celular (390 px)

```
┌──────────────────────────────┐
│ logo            [Entrar] ☀  │
├──────────────────────────────┤
│ {fachada da casa, 180 px}    │
│  Pepê acena · Tatá rola      │
├──────────────────────────────┤
│ Pediatria para a prova       │
│ e para o plantão.            │
│ Questões do TEP comentadas   │
│ como uma aula, e as doses,   │
│ escalas e vacinas na mão.    │
│ [Criar conta grátis]         │
│ [Calcular uma dose agora →]  │
├──────────────────────────────┤
│ Experimente: uma questão     │
│ ▓ enunciado TEP 2019 ▓       │
│ (A) (B) (C) (D)              │
├──────────────────────────────┤
│ Peso do paciente [ 12 ] kg   │
│ Paracetamol  Dipirona  Ibu.. │
│ ▓ 150 mg · 7,5 gotas ▓       │
│ Ver as 15 calculadoras →     │
├──────────────────────────────┤
│ …blocos abaixo…              │
└──────────────────────────────┘
```

### Computador (1440 px)

Herói em duas colunas: à esquerda o texto e os botões; à direita a cena da fachada com a **questão de amostra
respondível** pousada como um quadro na parede da casa. Logo abaixo do herói, uma faixa larga "**Uso no
plantão**" com o campo de peso e três calculadoras vivas lado a lado.

### Blocos, na ordem

1. **Herói.** Título: "Pediatria para a prova e para o plantão." Subtítulo: "Questões oficiais do TEP comentadas
   como uma aula, revisão no dia certo, cronograma até a prova. E as doses, escalas e vacinas na palma da mão."
   Botão principal (água-marinha): "Criar conta grátis". Botão secundário (contorno): "Calcular uma dose agora".
   Linha pequena: "Grátis para começar. Calculadoras sempre abertas, sem cadastro."
2. **Questão de amostra respondível** (rodízio de 10, sem conta): o aluno responde e vê o porquê de cada
   alternativa; depois "Fazer mais 19 como esta, grátis" e "Ler o comentário completo".
3. **Faixa "Uso no plantão"**: campo de peso + 3 calculadoras vivas (paracetamol, amoxicilina, Holliday-Segar)
   + "Ver todas" e "Folha de emergência por peso".
4. **"No acervo"**: chips das provas (TEP 1998 a 2019, TEP seriado, Neonatologia, Residência R1, R3 áreas
   pediátricas) sem número total (regra herdada: não divulgar totais).
5. **"Como o Ped Questões estuda com você"**: trilha de 4 passos desenhada como um caminho no tapete: (1) Questão
   oficial comentada; (2) Revisão no dia certo; (3) Cronograma até o TEP; (4) Treino da prova discursiva.
6. **Destaque do diferencial**: "A parte da prova que ninguém treina." Explica que 60% da nota do TEP vem dos
   casos discursivos e mostra um caso de amostra com o gabarito de pontos (o aluno marca o que teria escrito e vê
   a nota).
7. **Galeria "Por dentro"**: estante de resumos (Gigi na escadinha); temas que mais caem (barras por área com 2
   abertas e o resto borrado); escalas jogáveis ("qual o Apgar deste bebê?"); calendário vacinal ("o que este
   bebê de 4 meses precisa tomar?").
8. **"Um plano até a prova"**: prévia interativa do cronograma (data do TEP, minutos por dia, folgas → o plano
   aparece) + calculadora "quantas questões você faz até a prova?".
9. **Planos** (cartão curto) + "a partir de R$ 24,90 por mês" + garantia de 7 dias.
10. **Convite final**: a Turma inteira acenando: "Comece pela primeira questão." [Criar conta grátis]
11. **Instagram**: "Casos e questões no Instagram" + @pedquestoes.
12. **Bloco de SEO**: texto sobre o TEP, a prova de Neonatologia e as calculadoras, com links para as páginas
    estáticas (provas antigas, guias, calculadoras).

**Medir:** cliques no botão principal, respostas na amostra, uso das calculadoras da faixa, profundidade de
rolagem, cadastro em até 10 min.

---

## 5.3 Criar conta e entrar · `#/conta`, `#/entrar`

**Cena:** porta da casa com capacho "Bem-vindo"; Pepê segurando um crachá em branco.

**Passo 1 (obrigatório):** e-mail, senha (mínimo 8), aceite dos Termos e do aviso de uso clínico, caixa "quero
receber novidades". Botão Google acima ("Continuar com Google"). Confirmação de e-mail obrigatória (tela "Abra o
seu e-mail" com a Gigi segurando um envelope e o botão "Reenviar").

**Passo 2 (opcional, "Conte um pouco sobre você", uma pergunta por tela, como o crachá do Orto):**
1. Etapa: Estudante (ano) · Residente R1/R2/R3 de Pediatria · Residente de área de atuação (qual) · Pediatra ·
   Médico de outra área · Enfermagem · Outro.
2. Provas de interesse (várias): TEP · TEP seriado · Neonatologia · UTI pediátrica · Emergência pediátrica ·
   Outra área de atuação · Residência R1 · Residência R3.
3. Data da prova principal (se souber) → alimenta a contagem regressiva.
4. Onde faz residência ou trabalha (lista com busca + "outro") → liga, ranking por serviço.
5. Cidade e UF.
6. Como prefere chamar você (nome).
7. "Você está em plantão com frequência?" (sim/não) → muda a ordem dos atalhos da inicial.

**Entrar:** e-mail e senha, Google, "esqueci a senha". Mural ao lado (computador) com a jornada em 3 capítulos
(como o Orto): "Comece", "Construa o hábito", "Chegue pronto".

---

## 5.4 Planos e assinatura · `#/planos`

**Objetivo:** vender sem pressão, mostrando valor real (o que a pessoa já usou) e as condições claras.

**Cena:** vitrine de loja de brinquedos; os três planos como caixas de brinquedo numa prateleira (mensal =
caixinha, semestral = caixa média com laço, anual = caixa grande com laço dourado e selo "melhor preço").

### Blocos (herança da página de vendas do Orto, reordenada)

1. **Herói personalizado:** sem conta, "A residência já ocupa o seu dia. O que estudar, deixe com a gente."; com
   conta, "Fulana, você já fez 86 questões e usou 14 calculadoras este mês." Ao lado, a contagem "N dias até o
   TEP" (data oficial do ano, configurada no admin).
2. **Os três cartões de plano** (anual primeiro no celular): preço por mês grande, total, economia, "sem
   fidelidade, cancele quando quiser", "7 dias de garantia", botão, "Pix ou cartão".
3. **Preço de inauguração** (ampulheta desenhada + cadeado): "quem assina agora mantém este valor enquanto a
   assinatura seguir ativa e paga".
4. **"Não falta vontade. Falta tempo."**: três momentos (entre um plantão e outro, na sala de prescrição, à noite
   com o bebê dormindo... de quem tem filho).
5. **Cronograma que decide por você** com a prévia interativa.
6. **"Sabemos o que cai"**: incidência do TEP por área (4 visíveis, resto borrado) e o top 3 de assuntos.
7. **A discursiva**: caso de amostra com gabarito de pontos.
8. **Resumos**: trecho de um resumo de diretriz com "Já caiu 4 vezes: TEP 2011, 2015, 2018, 2019".
9. **Calculadoras e emergência**: "Abertas para todos. Assinantes salvam favoritas em todos os aparelhos,
   imprimem a folha de emergência personalizada e veem as questões ligadas a cada calculadora."
10. **Simulado Nacional no formato do TEP**.
11. **Flashcards e o jogo "Plantão Maluco"**.
12. **Tudo o que vem junto** (8 cartões desenhados).
13. **Tabela "Grátis ou assinante"** (Parte 10).
14. **Garantia de 7 dias** (selo e 3 passos).
15. **Dúvidas frequentes** (18 perguntas; Parte 10).
16. **Planos de novo** com a Turma.
17. **Barra fixa de preço** quando o herói sai da tela.
18. **Checkout** (janela central): resumo do plano, Pix (o mais prático; CPF; QR code e copia-e-cola; consulta a
    cada 10 s) ou cartão (Mercado Pago), aceite das Condições e dos Termos, "Seus dias de cortesia são
    preservados".

**Para quem já assina:** no lugar do herói, "Minha assinatura": plano, até quando, renovação, ampliar, recibos.

---

## 5.5 O projeto · `#/sobre`

Topo com a Turma e "Feito por Tales Roberto, ortopedista, com a Dra. [nome], pediatra." Capítulos: (1) O que tem
no site; (2) Como escrevemos (bibliografia: Tratado da SBP, Nelson, documentos científicos da SBP, Ministério da
Saúde, AAP, OMS; redigido com apoio de IA; revisado pela pediatra; fonte em cada fato); (3) Como as calculadoras
são feitas e revisadas (com a lista de revisões e datas); (4) Avisos importantes (projeto independente, sem
vínculo com a SBP; simulados não oficiais; não substitui o julgamento clínico; pode conter erros, relate); (5)
Dúvidas comuns. Fecho: "Bora estudar?" com o Pepê de mochila.

## 5.6 Página 404

Pepê escondido atrás da cortina, só os pés de meia listrada aparecendo: "Opa, essa página foi brincar lá fora."
[Voltar ao início] [Abrir as calculadoras].

## 5.7 Páginas públicas para o Google (estáticas, geradas no build)

- **Uma página por calculadora** (`/calculadoras/paracetamol/`), com a calculadora funcionando (sem login), a
  explicação, a fonte, perguntas frequentes e as questões ligadas (enunciado aberto, gabarito com cadastro).
- **Uma página por prova antiga** (`/provas/tep-2019/`): lista das questões com enunciado e link para responder.
- **Uma página por questão** (como o Orto): destino de busca, responder pede conta.
- **Guias**: "Como estudar para o TEP", "Prova de título de Neonatologia: como é", "TEP seriado: o que é e como
  se preparar", "Calendário vacinal 2027 explicado".
- **Resumos** com prévia (35%).
- `llms.txt` e sitemap.
## 5.8 Página inicial com conta (o painel do dia) · `#/`

**Objetivo:** uma próxima ação óbvia. A pessoa abre, sabe o que fazer em 2 segundos e começa.

**Cena:** sala de estar/sala de espera da casa. Sofá, tapete de letras, quadro de avisos de cortiça, relógio com
passarinho. Pepê no tapete, no **estágio de crescimento** do aluno (RN no berço no nível 1, anda no nível 5...).

### Celular

```
┌──────────────────────────────┐
│ {sala de estar, 160 px}      │
│ Pepê no tapete (estágio 3)   │
├──────────────────────────────┤
│ Domingo, 21 de dezembro      │
│ Bom dia, Fulana.             │
│ Faltam 142 dias para o TEP.  │
│ ┌──────────────────────────┐ │
│ │ MISSÃO DE HOJE           │ │
│ │ Cronograma: 32 questões  │ │
│ │ começando por Neonato.   │ │
│ │ [Começar]                │ │
│ └──────────────────────────┘ │
│ Depois: 18 para revisar      │
├──────────────────────────────┤
│ Cartela da semana            │
│ ★ ★ ★ ☆ · · ·   4 dias       │
├──────────────────────────────┤
│ Atalhos (rolagem lateral)    │
│ [Treinar][Calcular][Revisão] │
│ [Cronograma][Casos][Resumos] │
├──────────────────────────────┤
│ Seu progresso …              │
└──────────────────────────────┘
```

### Blocos, na ordem

0. **Aviso de vencimento** (Pix nos 7 dias finais).
1. **Herói com a missão do dia** (mesma prioridade do Orto): (a) continuar a sessão em andamento; (b) meta do
   cronograma; (c) revisão de hoje; (d) "treino rápido de 10". Para quem marcou "estou em plantão", aparece um
   botão secundário fixo "Abrir as calculadoras".
2. **Cartela de adesivos da semana** (substitui a fogueira e as tochas): 7 espaços, segunda a domingo; cada dia
   com meta cumprida ganha um adesivo diferente desenhado (estrela, coração, pato, foguete, nuvem, sol, dinossauro);
   cartela completa vira uma "figurinha de ouro" no álbum. Mostra "N dias seguidos" e o recorde.
3. **Atalhos** (ícones desenhados de 48 px, com contador): Treinar · Calculadoras · Revisão ("18 hoje") ·
   Cronograma ("142 dias") · Casos discursivos · Resumos · Flashcards · Escalas · Vacinas · Ranking · Caderno de
   erros. A ordem muda com o perfil (plantão primeiro x prova primeiro).
4. **Avisos**: Simulado Nacional aberto/abrindo; limite de hoje; planos (só sem assinatura); "diretriz nova
   publicada: 12 questões suas mudaram" (novo).
5. **Seu progresso**: (a) caminho até o TEP (linha com semanas e o Pepê no dia de hoje, "adiantado 6%"); (b)
   **Sua semana** (questões, acerto, dias ativos, 7 colunas); (c) **Para hoje** (revisar, novas, dominadas); (d)
   **Onde uma sessão rende mais** (tema mais frágil com peso na prova, botão "treinar este tema"); (e) **Nota
   estimada no TEP** (objetiva e discursiva, com a regra de corte); (f) conquistas "quase lá".
6. **Explorar**: cronograma (para quem não tem), estante de resumos, "Treinar por área" (cada área com % feito e
   um desenho que "colore" conforme avança, como livro de colorir: começa em contorno e ganha cor), indique e
   ganhe, vitrine do assinante.
7. **Fim**: planos/assinatura, Instagram.

**Regra de tato herdada:** menos de 10 questões não mostra número; acerto abaixo de 50% não aparece em destaque.

---

## 5.9 Treinar (montar sessão) · `#/treinar`

**Cena:** sala de brinquedos com mesa baixa e blocos A, B, C, D; Gigi segurando a prancheta (os filtros);
cesto de brinquedos que "enche" conforme as questões selecionadas (visual da contagem).

### Layout

- **Computador:** coluna principal com as abas numeradas; coluna lateral fixa "Sua sessão" (como o Orto).
- **Celular:** abas em sequência; "Sua sessão" vira gaveta que sobe da barra de baixo com o botão "Responder 20".

### Abas

1. **Para qual prova?** Cartões grandes desenhados: TEP (título) · TEP seriado (R1, R2, R3) · Neonatologia · UTI
   pediátrica · Emergência pediátrica · Residência R1 (pediatria) · Residência R3 (áreas pediátricas) · Todas.
   Seletor de origem: "provas + Ped Simulados", "só oficiais", "só Ped Simulados".
2. **Assunto.** Busca ("bronquiolite, Kawasaki, icterícia...") e árvore Área › Tema › Subtema com contagem.
   Atalho "Temas que mais caem".
3. **Situação.** Não respondidas · Erradas · Acertadas · Favoritas · Revisar hoje · Incertas · Dominadas · A turma
   erra (assinante) · A turma acerta e você errou (assinante) · **Mudou com diretriz nova** (novo).
4. **Mais filtros.** Prova de origem, ano, só com imagem, só com comentário, incluir anuladas, embaralhar,
   esconder etiquetas, **tipo** (objetiva, discursiva).

### Painel "Sua sessão"

Quantidade (5, 10, 20, 30, 50, 100, todas, digitar) · Modo: **Estudo**, **Prova** (1 a 4 h) ou **Modo TEP
real** (50 objetivas + 4 casos, no tempo da prova) · resumo do que vai entrar · estimativa de tempo · botão que diz
o que começa ("Responder 20 · Neonatologia · não respondidas").

### Extras

Treinos rápidos de 10 (revisar hoje, novas, erros, favoritas) · vídeo do tema (quando houver) · "10 casos
discursivos" · Shorts.

---

## 5.10 Sessão de questões · `#/sessao`

**Cena:** quase nenhuma. Fundo creme liso (ou bege, ou branco). Só o Pepê pequeno, **engatinhando na barra de
progresso** no topo (ele avança a cada questão respondida; no fim da barra ele se levanta e bate palmas).

### Barra fixa

"7 de 20" · frase viva ("três seguidas!") · cronômetro (vermelho nos últimos 5 min no modo prova) · Pomodoro ·
mapa · próxima · atalhos · personalizar.

### Cartão da questão (herança completa do Orto)

- Origem ("TEP · 2019") e selos (Ped Simulados, gabarito não oficial, anulada, **"diretriz atualizada"**).
- Ferramentas: esconder etiquetas, favoritar, marcar para revisão, copiar link, modo leitura.
- Enunciado com marcação, imagens ampliáveis, tabelas.
- Alternativas A a D (o TEP usa ABCD) com riscar e grifo.
- **Confiança antes de responder**: "Tenho certeza", "Tenho dúvida", "Foi um chute".
- Resultado com o nome da pessoa e a porcentagem da turma por alternativa (assinante).
- **Comentário-miniaula**: alerta (quando a diretriz mudou ou o gabarito oficial diverge), conceito, por que a
  certa, por que cada errada, **"> Na prova:"**, fonte (resumo, livro ou diretriz, com ano), validade da diretriz.
- **Apoio:** "Calcular" (abre a calculadora já preenchida com os dados do enunciado), "Escala" (abre a ficha),
  "Estudar este assunto" (resumo no parágrafo exato), vídeo do tema, referências.
- Nota do comentário (1 a 10), minhas anotações, histórico, relatar erro.

### Fim da sessão

Janela com a Gigi corrigindo a folha (como a coruja do Orto), acertos (porcentagem só a partir de 50%), melhor
tema, tema-oportunidade, tempo. Depois, a página de resultado.

---

## 5.11 Resultado da sessão · `#/resumo`

Topo com o Pepê no estágio atual segurando a folha corrigida. Anel de acerto; certas, erradas, puladas; **ganhos**
(adesivo do dia, sequência, emblema, meta); **o que fazer agora** (refazer erradas e incertas; "refaça erros
anteriores" leve/moderado/agressivo; aprofundar com o resumo que mais cobre os erros); confiança (sabia x chutou;
"erro com certeza" em destaque); folha de respostas com o tempo de cada questão; temas; lista com filtro; exportar
CSV, imprimir; convite para compartilhar (acerto ≥ 60%) com imagem desenhada da Turma.

---

## 5.12 Casos clínicos discursivos (NOVO) · `#/casos`

**Por que existe:** a prova teórico-prática do TEP (4 a 5 casos discursivos, peso 6) é a maior fatia da nota e a
mais negligenciada. Nenhum banco de questões treina isso bem. É o **diferencial número 1** do Ped Questões.

**Cena:** consultório com a maca de lençol de bichinhos; Gigi de jaleco com a prancheta; um "paciente" de pelúcia
na maca (o caso).

### Como funciona um caso

1. **Abertura do caso**: texto do caso (história, exame, exames complementares, imagens), como na prova.
2. **Perguntas encadeadas** (3 a 6 por caso), uma por tela: "Qual o diagnóstico mais provável?", "Cite dois
   exames para confirmar", "Prescreva a hidratação para as primeiras 4 horas", "Qual a conduta se...?".
3. **Resposta escrita** (campo de texto livre, com rascunho salvo; no celular, ditado por voz do próprio teclado).
4. **Gabarito de pontos**: depois de responder, aparece a lista de itens esperados com o peso de cada um ("cita
   desidratação grave: 2 pontos"; "calcula 20 mL/kg de SF 0,9%: 2 pontos"; "reavalia após cada etapa: 1 ponto").
   O aluno marca o que escreveu (autoavaliação honesta, como no Orto: Acertei / Em parte / Errei por item).
5. **Nota do caso** de 0 a 100, com o corte de 50% da prova sinalizado.
6. **Comentário do caso**: o raciocínio esperado, armadilhas, o que a banca costuma pedir e as fontes.
7. **Correção assistida (assinante, fase 2):** botão "Pedir uma segunda leitura": a resposta escrita é comparada
   com o gabarito de pontos por IA, que sugere os pontos atingidos e o que faltou, sempre mostrando o trecho da
   resposta que justifica cada ponto. O aluno confirma ou corrige. Custo controlado (limite mensal por assinante).

### Página de casos

Lista por área com filtros (área, prova de origem, tipo de pergunta: diagnóstico, conduta, prescrição, cálculo);
"Caso do dia"; "Treino de 4 casos" (como a prova); histórico com nota por caso e evolução.

### Fontes dos casos

(a) Casos discursivos dos TEP comentados pela SBP (1998 a 2019) quando houver; (b) **Ped Simulados discursivos**
escritos por engenharia reversa dos casos oficiais (com a pediatra), seguindo a regra do Orto de não copiar texto
(trava de 7 palavras seguidas).

---

## 5.13 Revisão espaçada · `#/revisao`

Herança integral do Orto (Parte 2). **Cena:** cantinho da leitura (pufe, abajur, pilha de livros com marca-página,
sapinho de pelúcia). Topo: "18 para hoje · ~12 min" · [Começar] [Só 5 minutos] [Adiantar amanhã]. Ritmo (leve ou
regular), filtros, ordem, "erros que mais caem", plano de resgate até o TEP, calendário da revisão, análise de
retenção, fila com motivo, recuperação ativa ("tente lembrar antes de ver as opções"). Nova seção **"Diretrizes
que mudaram"**: questões que você acertou com a regra antiga e que agora têm outra resposta.

## 5.14 Caderno de erros e Favoritas · `#/erros`, `#/favoritas`

Herança integral. Cena do caderno: escrivaninha com caderno de capa de pato e o sapinho de pelúcia "de
plantão". Cena das favoritas: caixa de tesouros com figurinhas.

## 5.15 Simulados e Simulado Nacional · `#/simulados`, `#/simulado-nacional`

**Cena:** quadra de brinquedos com arquibancada de bichinhos, placar e Tatá de capacete na linha de largada.

**Simulado Nacional mensal no formato do TEP:** 50 objetivas ABCD + 4 casos discursivos, tempo oficial, janela de
uma semana, inscrição com lembrete, sorteio por incidência (só questões oficiais nas objetivas; casos dos Ped
Simulados), salvamento contínuo, entrega automática, correção da objetiva no servidor e da discursiva por gabarito
de pontos (autoavaliação + segunda leitura por IA opcional), **ranking com as duas notas e a final ponderada
(pesos 4 e 6)**, percentil, "você passaria? objetiva sim, discursiva por 3 pontos".

**Simulados por prova:** TEP seriado R1, R2, R3 (só objetiva, como a prova), Neonatologia, Emergência, UTI.
**Mini-simulado do cronograma** a cada 14 dias.
## 5.16 Resumos (a estante) · `#/resumos`

**Cena:** estante de livros de pano e livros grandes com a lombada na cor da área (Parte 4), escadinha com a Gigi,
almofadas no chão, Pepê "lendo" um livro de cabeça para baixo.

**Catálogo** (herança do Orto, fileiras horizontais): Continuar lendo · Cobre seus erros recentes · Mais cobrados
no TEP · **Diretrizes novas** (resumos de documentos publicados nos últimos 12 meses) · uma fileira por área com
"Ver tudo". Capas de livro desenhadas (cada área tem um "livro de pano" com um desenho na capa: mamadeira para
nutrição, pulmão sorridente para respiratório, seringa para vacinas...).

**Três tipos de resumo** (selo na capa):
1. **Capítulo** (Tratado da SBP, Nelson): longo, na ordem do que cai, com "Na prova" e questões ligadas.
2. **Diretriz** (documento científico da SBP, manual do Ministério da Saúde, consenso): com selo "vigente desde
   MM/AAAA" e a comparação "o que mudou em relação à versão anterior" (tema clássico de prova).
3. **De bolso** (1 tela, para plantão): ligado à calculadora e à escala do tema.

**Leitor:** igual ao do Orto (rolagem ou páginas, claro/sépia/escuro, fonte, grifos em 5 cores, notas, índice,
busca, chips das questões que caíram abrindo ao lado, "Treinar o capítulo", fim com próximo e frases que caem,
paywall de 35%, caderno com exportação). Novo: botão **"Abrir a calculadora deste tema"** no topo dos resumos que
têm calculadora.

## 5.17 Temas que mais caem e Frases que caem · `#/temas-que-mais-caem`, `#/resumos/frases`

**Cena:** quadro de cortiça com fitas coloridas (barras) e a Gigi apontando.

Igual ao Orto, com a incidência do TEP (Parte 7): ranking das áreas, quatro níveis por assunto (máxima, alta,
média, baixa), seletor de prova (TEP, TEP seriado, Neonatologia, Residência), cada assunto vira um treino de 20,
progresso pessoal com tato, prévia gratuita com 2 assuntos de prioridade máxima por área. "Frases que caem": as
linhas "Na prova" dos comentários, por área, com busca e "li esta área" ligado ao cronograma.

## 5.18 Flashcards e o jogo "Plantão Maluco" · `#/flashcards`

**Central** (herança): uma ação certa para hoje (revisões vencidas, cronograma, começar), filas, desempenho por
área, pontos fracos.

**Modo Estudo calmo:** mesa com cartas do jogo da memória; cada flashcard vira com animação de carta.

**Tipos de flashcard no Ped:** Relâmpago (pergunta-resposta curta), Na prova (lacuna), Conceito, Imagem (exantema,
dermatose, radiografia), Par confundível (sarampo x rubéola; bronquiolite x asma), Tabela, Armadilha, **Dose
relâmpago** (peso + droga → dose, gerado pelo motor das calculadoras, com resposta conferida pelo motor),
**Calendário** (idade → vacinas), **Marco** (idade → marco do desenvolvimento esperado).

**Jogo "Plantão Maluco"** (substitui a Cripta):
- Tela: sala de espera de pronto-socorro de desenho animado. "Pacientes" chegam (bichinhos de pelúcia, figurantes,
  o próprio Pepê) com uma "queixa" que é o flashcard.
- Cada acerto = alta (o paciente sai acenando). Erro = o paciente volta para a fila. A fila não pode encher (10
  cadeiras): se encher, o plantão acaba.
- A cada 10 altas, um **"caso especial"** (o "chefe"): 3 a 5 perguntas encadeadas do mesmo tema.
- Reforços (ganhos com acertos seguidos): "café do plantão" (congela a fila por 30 s), "residente ajudante"
  (elimina duas alternativas), "chefe de plantão" (dica).
- Ranking do plantão (mais altas numa rodada), emblemas próprios ("Plantão tranquilo", "Sala vazia", "Noite sem
  intercorrências").
- Torneio semanal com tema (semana da neonatologia, semana da infecto...).
- Limite grátis: 1 plantão por dia; assinante ilimitado.

## 5.19 Cronograma · `#/cronograma`

**Cena:** parede do quarto com calendário de adesivos e mural de cortiça; Gigi colando adesivos; caminho
desenhado no chão do quarto até uma porta com a placa "TEP" (substitui a estrada até o castelo).

**Montagem em 4 passos** (herança):
1. **Prova e data**: TEP (data oficial do ano, preenchida pelo admin), TEP seriado (R1, R2 ou R3), Neonatologia,
   UTI, Emergência, Residência, "outra prova". Segunda prova opcional como marco.
2. **Tempo por dia**: Leve (50% do acervo), Firme (80%), Completo (100%), com o simulador "e se".
3. **Semana**: folgas, dias leves de plantão (10 a 25 questões), **"pós-plantão"** (novo: no dia seguinte a um
   plantão noturno marcado, a meta cai pela metade automaticamente).
4. **Prioridades**: começar por uma área, "já domino", incluir Ped Simulados, **incluir casos discursivos** (novo:
   1 caso a cada 2 dias, aumentando para 1 por dia nas últimas 6 semanas antes do TEP), revisões na meta,
   diagnóstico inicial de 30 questões.

**Motor:** herança completa (três passadas por incidência, blocos por área, mistura, dia mínimo, teto de atraso,
mini-simulado a cada 14 dias, reta final de 14 dias, dominados saem, prontidão, projeção, adiantar e puxar).
**Novo: "estudo puxado pelo rodízio"**: o residente informa o estágio do mês (berçário, alojamento conjunto,
enfermaria, UTI pediátrica, UTI neonatal, PS, ambulatório de puericultura) e o cronograma puxa para a primeira
metade do dia as questões do tema do rodízio.

**Painel:** cena com os dias que faltam e os indicadores; roteiro de hoje (resumos do dia, questões, casos,
erros do cronograma); próximos dias; calendário; agenda; exportar para o calendário do celular (.ics com alarme);
gráficos; "como funciona" em perguntas respondidas com os números do plano.

**Cronograma fictício de vendas** (herança): quem não assina vê o painel inteiro com um plano de exemplo, só a
semana aberta; o mês é uma folha de calendário desenhada com cadeado.

## 5.20 Vídeos (em breve) · `#/videos`

**Cena:** sala de TV com cortina fechada, TV antiga com antena, pipoca, Pepê de pijama esperando sentado no
tapete. Placa pendurada na TV: "Em breve".

**Conteúdo no lançamento:**
- Título: "Os vídeos estão sendo gravados."
- Texto: "Vídeos por tema, com capítulos e questões no meio para você responder. Os primeiros saem pelos temas
  que mais caem no TEP."
- **Fila dos próximos 10** (com a área e a incidência), cada um com **"Avise-me"** (gera e-mail no lançamento e
  mede interesse por tema para decidir a ordem).
- "Enquanto isso": links para os resumos dos mesmos temas.

**Depois do lançamento:** herança integral (player com capítulos, "pausa e responde", progresso, vídeo do tema em
todo o site, selo "Feito com IA"). Mascote dos vídeos: a Gigi (no Orto é a coruja), com o Pepê como "plateia".

## 5.21 Shorts · `#/shorts`

Herança integral (uma questão por tela, gaveta do porquê, revisão escondida, limites). Prioridade para questões
com imagem clínica. Questões sem imagem ganham um cartão desenhado fixo por área.
## 5.22 Calculadoras ("Farmacinha") · `#/calculadoras`

> O catálogo, a arquitetura e as regras de segurança estão na Parte 6. Aqui está a tela.

**Cena:** balcão de farmacinha com a Gigi atrás; prateleiras com frascos coloridos; o polvo-mordedor segurando
oito seringas de cores diferentes; balança de bebê no canto.

### Celular

```
┌──────────────────────────────┐
│ {farmacinha, 120 px}         │
├──────────────────────────────┤
│ Peso  [ 12,0 ] kg            │
│ Idade [ 2 a 3 m ] (opcional) │
│ Busca: dose, escala, idade…  │
├──────────────────────────────┤
│ [Doses][Emergência][Neonatal]│
│ [Escores][Crescimento][Vacina│
├──────────────────────────────┤
│ ★ Favoritas                  │
│ ▓ Paracetamol  150 mg/dose ▓ │
│ ▓ Amoxicilina  600 mg/dia  ▓ │
├──────────────────────────────┤
│ Doses · analgesia            │
│ ▓ Dipirona ▓ ▓ Ibuprofeno ▓  │
│ …                            │
└──────────────────────────────┘
```

- **Peso e idade globais fixos no topo** (ficam guardados até a pessoa limpar; botão "novo paciente" zera tudo).
- Cada cartão já mostra o resultado com o peso atual ("150 mg/dose"), sem abrir nada. Tocar abre o detalhe.
- Estrela para favoritar (favoritas primeiro e offline).
- Busca com sinônimos e por pergunta ("antibiótico para otite", "convulsão").
- Botão grande vermelho-tomate fixo: **"Emergência por peso"**.
- Selo em cada cartão: "revisada em 03/2027".

### Computador

Três colunas: filtros e peso à esquerda; grade de cartões no centro; à direita, o detalhe da calculadora aberta
(sem trocar de página), com as questões e o resumo ligados embaixo.

### Detalhe de uma calculadora de dose · `#/calculadoras/:id`

1. Nome, grupo, selo de revisão.
2. Entradas: peso (do global), indicação (quando a dose muda), apresentação (lista das comerciais), via.
3. **Resultado grande**: "150 mg por dose · de 6 em 6 horas" e, abaixo, "7,5 gotas do frasco de 200 mg/mL" ou "4,7
   mL da suspensão de 32 mg/mL". Arredondamento explícito ("arredondado para 7 gotas").
4. **Limites**: máxima por dose e por dia, em mg/kg e absoluta. Se o cálculo passou do teto, faixa tomate:
   "Limitado à dose máxima de 1 g por dose."
5. **Alertas** da droga (por exemplo, "não usar em menores de 3 meses sem orientação").
6. [Copiar prescrição] (texto pronto) · [Compartilhar] (imagem da dose sem nome de paciente) · [Adicionar à folha
   de emergência].
7. **Fonte** (com link) e **histórico de revisões**.
8. **Estudo ligado**: questões do banco sobre a droga, resumo de bolso, flashcard "dose relâmpago".
9. Aviso fixo de uso clínico.

### Detalhe de um escore

Itens em linhas de toque grande; total vivo; faixa de interpretação colorida; "o que fazer com isso" (conduta
sugerida pela fonte); modo "adivinhe primeiro" para estudo; questões ligadas.

### Detalhe de um fluxograma (PECARN, febre no lactente, Kawasaki)

Uma pergunta por vez, com "sim/não/não sei"; barra de progresso; ao final, a conduta sugerida, o caminho
percorrido (para copiar no prontuário) e a referência; botão "refazer".

## 5.23 Emergência por peso (folha PALS) · `#/emergencia`

**Cena:** carrinho de parada de brinquedo e a ambulância do Tatá com a luz girando devagar (com menos movimento:
parada). Na tela de uso, a cena some: **fundo branco, letra grande, alto contraste.**

- Entrada: peso **ou** idade (estima o peso pela fórmula e avisa "estimado").
- Tabela em blocos: **Via aérea** (tubo com e sem cuff, profundidade, lâmina, sonda de aspiração, máscara
  laríngea); **Drogas da PCR** (adrenalina, amiodarona, lidocaína, atropina, bicarbonato, cálcio, glicose) com mg
  **e** mL da diluição padrão; **Arritmias** (adenosina 1ª e 2ª, cardioversão sincronizada em J); **Choque**
  (desfibrilação 1ª, 2ª e seguintes em J, com o teto); **Volume** (bolus de cristaloide em mL); **Convulsão**;
  **Anafilaxia**; **Sequência rápida** (sedativo, bloqueador).
- Botões: [Imprimir A4] (folha para pendurar no box), [Tela cheia], [Modo noite vermelho] (preserva a visão no
  escuro).
- Cronômetro de PCR opcional com marcação de ciclos de 2 min e lembrete de adrenalina a cada 3 a 5 min (registro
  local, exportável como texto para o prontuário).
- Revisão: dupla (pediatra + intensivista convidado) antes de ir ao ar.

## 5.24 Escalas e classificações · `#/escalas`

Herança das Classificações do Orto, com cara nova. **Cena:** consultório com negatoscópio infantil e quadro de
olhos com bichinhos.

- **Índice**: busca, chips por área (Neonatal, Emergência, Infecto, Crescimento, Respiratório...), cartões com
  mini-ilustração e uma tirinha de cor de gravidade.
- **Página de uma escala** (duas faces, alternadas por abas): **Usar** (a calculadora) e **Estudar** (o que é,
  quando usar, itens explicados, armadilhas de prova, "como a prova cobra", teste "qual o escore deste caso?",
  comparação entre fontes quando divergirem, questões que caíram).
- 10 escalas grátis para estudo; uso de todas as calculadoras grátis.

## 5.25 Vacinas · `#/vacinas`

**Cena:** posto de vacina de brinquedo; Tatá em "bola-escudo"; carteirinha gigante na parede; adesivos "fui
corajoso".

- **Linha do tempo interativa** (nascimento → 15 anos) com as vacinas de cada idade (PNI e, em outra cor, as
  recomendações da SBIm/SBP que não estão no PNI). Fonte e ano em cada linha. Atualização anual obrigatória
  (tarefa do admin com lembrete).
- **"Que vacinas este paciente precisa?"**: idade + vacinas já tomadas (marcar na carteirinha desenhada) → lista
  do que falta e o **esquema de resgate** para atrasados.
- **Situações especiais**: prematuro, imunodeprimido, pós-exposição (raiva, tétano, varicela, hepatite B) com
  fluxogramas.
- **Modo estudo**: "monte a carteirinha" (arrastar vacinas para a idade certa), flashcards "Calendário", questões
  de vacina.
- Contraindicações e eventos adversos mais cobrados.

## 5.26 Curvas de crescimento · `#/crescimento`

**Cena:** parede de medir altura do quarto com marcas e datas, Gigi medindo o Pepê.

- Entradas: sexo, data de nascimento (ou idade), IG ao nascer (corrige para prematuro), medidas com data (vários
  pontos).
- Gráficos da OMS (0 a 5 anos e 5 a 19 anos): peso/idade, estatura/idade, IMC/idade, perímetro cefálico/idade,
  peso/estatura; pontos plotados, escore Z e percentil de cada medida; classificação do estado nutricional.
- Altura-alvo (estatura dos pais) com o canal familiar desenhado.
- Exportar imagem do gráfico (sem nome).
- Modo estudo: "interprete esta curva" (curvas prontas de casos clássicos: baixa estatura familiar x atraso
  constitucional x causa endócrina; microcefalia; desnutrição).
- Base técnica: tabelas LMS públicas da OMS + o código de percentis já existente na biometria do ultrassom.

## 5.27 Ped Plantão (app instalável) · `#/plantao`

- PWA com ícone próprio (o Tatá de capacete), nome "Ped Plantão", abre direto na tela de plantão: peso global,
  favoritas, emergência por peso, escalas favoritas, vacinas.
- Funciona **sem internet** (todas as calculadoras e tabelas em cache; o aviso aparece só quando há atualização de
  revisão pendente: "toque para atualizar as doses revisadas").
- Instalação guiada (iPhone: compartilhar → adicionar à tela de início; Android: botão instalar).
- Sem login para usar; login só para sincronizar favoritas.
## 5.28 Desempenho · `#/desempenho`

**Cena:** parede de medir do quarto: cada marca na parede é uma semana do aluno (a "curva de crescimento" do
estudo), com a Gigi segurando a fita métrica e o Pepê encostado na parede.

**Blocos** (herança do Orto, com o Desempenho refeito como padrão de tela, sem menu lateral):
1. Período e números de topo (questões diferentes, acerto de primeira vez, dias ativos, casos feitos).
2. **Nota estimada no TEP** em dois mostradores: objetiva (0 a 100) e discursiva (0 a 100, pelos casos), com a
   faixa de 90%, a confiança e a regra de corte ("hoje você passaria na objetiva; na discursiva faltam 6 pontos").
   A nota final ponderada (4 e 6).
3. "O que mais sobe a sua nota": temas com maior ganho esperado (incidência × distância de 80%), com treino e resumo.
4. **Curva do aluno**: o acerto semanal desenhado como curva de percentil (P3 a P97) em vez de linha simples; o
   aluno vê em que "percentil" da turma está, com a mesma linguagem das curvas da OMS (piada interna que ensina).
5. Comparação com a turma por área.
6. Assuntos (tabela de prioridades), erros e retenção (novo, recuperado, consolidado, reincidente), calendário de
   calor de 364 dias, por prova, por dia da semana.
7. "Sua próxima sessão" em 3 passos.
8. Seus dados: backup e importação.
9. Exemplo fictício para quem ainda não tem dados.

## 5.29 Ranking, ligas e a Turma · `#/ranking`, `#/ligas`, `#/turma`

- **Ranking:** pódio de blocos de montar no tapete (1º, 2º, 3º com medalhas de papelão), lista com movimento,
  apelido, adesivo da sequência, selo do serviço; geral e 7 dias; ranking do Simulado Nacional; ranking do
  "Plantão Maluco". Cerimônia do novo campeão: o Tatá rola até o pódio e entrega a medalha.
- **Ligas:** "O ranking do seu serviço" (residência), convite por link e WhatsApp, ranking geral e da semana
  (assinante).
- **A Turma** (antiga "Sala dos bichos"): ficha de cada personagem (Pepê, Gigi, Tatá, figurantes), poses
  desbloqueadas, **álbum de figurinhas** (cada cartela de adesivos completa e cada emblema raro vira figurinha),
  segredos (easter eggs): digitar "naná" faz o Pepê dormir; código Konami faz o Tatá rolar pela tela inteira;
  Pepê de óculos escuros 1 vez em cada 20 visitas; Gigi espirra quando o aluno erra três seguidas (e pede
  desculpas); na madrugada (2h às 4h) todos de pijama.

## 5.30 Conquistas · `#/conquistas`

Mecânica do Orto (famílias, níveis bronze a mítico, vitrine de 3, avisos com expectativa e comemoração, regras de
frequência). **Arte:** emblemas desenhados como adesivos redondos e figurinhas, não medalhas de metal. **Lista
inicial proposta (40 famílias, nomes de pediatria):**

| Família | Ideia | Níveis |
|---|---|---|
| Primeiro choro | Primeiras questões | 1, 10, 50 |
| Marcos do desenvolvimento | Total de questões | 100, 500, 1.000, 2.500, 5.000, 10.000 |
| Curva no percentil | Posição no ranking | P50, P75, P90, P97 |
| Apgar 10 | Acertos seguidos | 5, 10, 20 |
| Carteirinha em dia | Sequência de dias | 7, 14, 30, 60, 100, 365 |
| Mamada da madrugada | Questão entre 2h e 4h | secreta |
| Plantão de 24 h | 100 questões num dia | secreta |
| Dente de leite | Primeira sequência de 3 dias | 1 |
| Alta hospitalar | Caderno de erros zerado num tema | por tema |
| Puericultor | Área de puericultura com 80% | 1 |
| Neonatologista | Área neonatal com 80% | bronze a ouro |
| Infectologista mirim | Infecto com 80% | bronze a ouro |
| Casos resolvidos | Casos discursivos com nota ≥ 70 | 5, 25, 100 |
| Letra de médico | 50 casos com resposta escrita completa | 1 |
| Teste do pezinho | Fez o diagnóstico inicial | 1 |
| Teste da orelhinha | Ouviu um vídeo inteiro | 1 (após vídeos) |
| Calculista | Usou 20 calculadoras diferentes | 1 |
| Folha na parede | Imprimiu a folha de emergência | 1 |
| Corajoso | Errou com certeza e depois acertou a mesma | 10, 50 |
| Agosto Dourado | Sequência em agosto | 1 por ano |
| Dia das Crianças | Estudou em 12/10 | 1 por ano |
| Dia do Pediatra | Estudou em 27/07 | 1 por ano |
| Véspera do TEP | Estudou na véspera | 1 por ano |
| Revisor | Erro relatado e corrigido | 1, 5, 20 |
| Editor | Comentários avaliados | 10, 50, 200 |
| Plantão tranquilo | Rodada do jogo sem fila cheia | 1, 10 |
| Sala vazia | Zerou a fila do jogo | secreta |
| Simulado nacional | Participações e notas | vários |
| Passaria no TEP | Nota estimada acima do corte nas duas partes | 1 |
| Carteirinha completa | Todas as áreas com 80% | 1 (o "platina") |

## 5.31 Minha conta · `#/conta`

"Passaporte de estudos" vira **"Carteirinha do residente"** (desenhada como a Caderneta da Criança, com o nome,
a foto opcional e os carimbos das conquistas). Seções: Perfil (etapa, provas, data da prova, residência, plantão),
Assinatura e pagamentos, Preferências (tema, sons, personagens ligados/desligados, "menos movimento", bolinha,
avisos), Ranking e privacidade, Aparelhos e sincronização, Login e segurança, Dados e backup, Termos e privacidade,
**Calculadoras** (unidades preferidas, apresentações favoritas, aviso de uso clínico aceito em DD/MM/AAAA),
Excluir conta.

## 5.32 Indique e ganhe · `#/indicar`

**Cena:** cofrinho de porquinho gigante; cada amigo confirmado é uma moeda que cai. Mesma mecânica do Orto (7 dias
para cada, até 12 amigos, confirmação aos 20 questões), mensagem pronta para WhatsApp, placar e lista de amigos.
**Novo:** indicação em dobro para residência inteira ("convide sua turma de R1: se 5 entrarem, todos ganham 15
dias").

## 5.33 Suporte e contato · `#/contato`

Gigi no telefone de lata. Motivos: pagar, assinatura, acesso, questão, **calculadora (erro de dose: prioridade
máxima, alerta imediato ao admin e à pediatra)**, dados, direitos autorais, outro. Até 3 imagens. FAQ "talvez
resolva agora".

## 5.34 Jurídico · `#/termos`, `#/condicoes-assinatura`, `#/direitos-autorais`, `#/uso-clinico`

Base do Orto, com: novo controlador/serviço; preços do Ped; **página nova "Aviso de uso clínico"** (o que as
calculadoras são e não são, responsabilidade de quem prescreve, fontes, revisões, como relatar erro, guarda zero
de dados de paciente); cláusula específica nos Termos; versão própria das Condições; arquivo de ofertas
recomeçando em `docs/juridico/planos-ped/`. Revisão por advogado antes do lançamento (as calculadoras mudam o
perfil de risco em relação ao Orto).

## 5.35 E-mails (visual)

Carta assinada pelo Tales e pela pediatra, cabeçalho com os três personagens espiando por cima da borda, fundo
creme, botão água-marinha. Modelos do Orto adaptados (boas-vindas, começou e parou, sumiu, convites, reta final
do TEP, marco, relatório mensal, quinzenal, renovação Pix, pagamento aprovado...) + novos: **"Diretriz nova: o que
mudou e 5 questões para treinar"**, **"Seu caso discursivo da semana"**, **"Calendário vacinal novo publicado"**,
**"Faltam 30 dias para o TEP: o plano da reta final"**.

## 5.36 Painel do administrador · `#/admin`

Detalhado na Parte 9.
# Parte 6 · Calculadoras, escalas, classificações e tabelas

> O Tales (21/12/2026): "uma das coisas que mais vão precisar ali é calculadora... doses pediátricas, calculadoras
> de remédio, escalas, classificações, Glasgow, controle de TCE". Esta é a parte do Ped Questões que vai muito
> além do Orto: vira ferramenta de plantão, usada todo dia, e não só na véspera da prova. É também a maior porta
> de entrada gratuita (tráfego do Google) e o maior risco (erro de dose). Por isso a parte começa pela segurança.

## 6.1 Princípios (inegociáveis)

1. **Fonte em cada número.** Cada fórmula, dose ou ponto de corte tem uma referência visível (diretriz da SBP,
   Ministério da Saúde, AHA/PALS, AAP, OMS, ISPAD, bula) com ano. Sem fonte, não publica.
2. **Revisão dupla.** Toda calculadora passa por: (a) a pediatra revisora, (b) uma bateria de testes automáticos
   com casos-gabarito (entradas e saídas esperadas escritas pela pediatra antes do código). Igual ao
   `fixtures/` do Orto: `node fixtures/testar_calculadoras_ped.mjs` roda no `npm test`.
3. **Limites duros.** Toda dose tem dose máxima por tomada e por dia, em mg/kg **e** absoluta. A calculadora
   nunca mostra um valor acima da máxima: mostra a máxima, em vermelho-tomate, com o aviso "limitado à dose
   máxima".
4. **Entradas plausíveis.** Peso fora de 0,3 a 150 kg, idade fora de 0 a 18 anos, altura fora de 25 a 210 cm:
   bloqueia e explica. Peso incompatível com a idade (fora de ±3 escores Z): pede confirmação.
5. **Unidades explícitas.** mg, mg/kg, mg/kg/dia, mL, gotas, UI, mcg: sempre escritas por extenso no resultado,
   com o volume na apresentação comercial escolhida ("2,4 mL do frasco de 200 mg/5 mL").
6. **Aviso permanente.** Rodapé fixo em toda calculadora: "Ferramenta de apoio ao estudo e à decisão. Não
   substitui o julgamento clínico nem a prescrição médica. Confira dose, via e apresentação." Termos de uso com
   cláusula específica (ver Parte 8).
7. **Versão e data.** Cada calculadora mostra "revisada em DD/MM/AAAA por Dra. Fulana" e tem histórico de mudanças.
8. **Sem dado do paciente no servidor.** Os cálculos rodam no aparelho. Nada de nome, prontuário ou peso enviado
   ao Supabase. Opcional: "salvar no meu aparelho" para pacientes fictícios de estudo.
9. **Funciona sem internet** (PWA com cache): plantão em hospital com Wi-Fi ruim é a regra.

## 6.2 Arquitetura de dados (para o Codex e o Claude implementarem do mesmo jeito)

Tudo é dado, não código espalhado: um arquivo por calculadora em `src/ped/calculadoras/dados/*.json`, lido por
um motor único. Assim a pediatra revisa o JSON (legível) e o motor é testado uma vez.

```jsonc
// src/ped/calculadoras/dados/paracetamol.json  (exemplo de FORMATO; valores a validar)
{
  "id": "paracetamol",
  "tipo": "dose",
  "nome": "Paracetamol",
  "grupo": "Analgésicos e antitérmicos",
  "entradas": ["peso_kg"],
  "esquemas": [
    {
      "rotulo": "Dose habitual",
      "mg_kg_dose": { "min": 10, "max": 15 },
      "intervalo_h": 6,
      "max_mg_dose": 1000,
      "max_mg_kg_dia": 75,
      "max_mg_dia": 4000,
      "vias": ["VO", "VR"]
    }
  ],
  "apresentacoes": [
    { "rotulo": "Gotas 200 mg/mL", "mg_por_mL": 200, "gotas_por_mL": 20 },
    { "rotulo": "Suspensão 32 mg/mL", "mg_por_mL": 32 },
    { "rotulo": "Comprimido 500 mg", "mg_por_unidade": 500, "fracionavel": true }
  ],
  "alertas": ["Hepatotoxicidade acima da dose máxima diária."],
  "fonte": [{ "texto": "SBP, Documento Científico ... (ano)", "url": "..." }],
  "revisao": { "por": "pediatra", "em": "AAAA-MM-DD", "versao": 1 },
  "testes": [
    { "entrada": { "peso_kg": 10 }, "espera": { "mg_dose_min": 100, "mg_dose_max": 150 } }
  ]
}
```

Tipos de motor: `dose` (mg/kg com limites), `formula` (expressão com variáveis, por exemplo Holliday-Segar),
`escore` (soma de itens, com faixas de interpretação), `fluxograma` (perguntas sim/não em árvore, por exemplo
PECARN), `tabela` (consulta por idade/peso, por exemplo tubo traqueal), `curva` (escore Z com tabelas LMS da OMS),
`calendario` (vacinas por idade).

Cada calculadora também liga para: o resumo do tema, as questões do banco sobre aquilo ("12 questões do TEP
sobre Glasgow") e os flashcards. Isso é o que nenhum app de calculadora tem: **a ferramenta de plantão vira
porta para o estudo**.

## 6.3 Catálogo proposto (lote 1 a lote 4)

> Todos os valores entre parênteses são o que costuma constar nas referências e servem para orientar a
> implementação; **nenhum vai ao ar sem a revisão da pediatra contra a fonte vigente**.

### Lote 1 · Essenciais de plantão (lançamento)

| # | Calculadora | Tipo | Entradas | Saída |
|---|---|---|---|---|
| 1 | Estimativa de peso pela idade (APLS, "Best Guess") | fórmula | idade | peso estimado, com aviso "pese sempre que possível" |
| 2 | Doses de analgésicos e antitérmicos (paracetamol, dipirona, ibuprofeno) | dose | peso | mg, mL, gotas por apresentação, intervalo, máxima/dia |
| 3 | Antibióticos comuns (amoxicilina, amoxicilina-clavulanato, cefalexina, azitromicina, ceftriaxona, cefuroxima, SMX-TMP) | dose | peso, indicação | esquemas por indicação (por exemplo amoxicilina dose habitual x dose alta para otite) |
| 4 | Corticoides e broncodilatadores (prednisolona, dexametasona no crupe, salbutamol spray com espaçador) | dose | peso | dose, máxima, número de jatos |
| 5 | Antieméticos e outros (ondansetrona, sais de reidratação oral) | dose | peso | dose e máxima |
| 6 | Hidratação de manutenção (Holliday-Segar, regra 4-2-1) | fórmula | peso | mL/dia e mL/h (100 mL/kg até 10 kg, +50 mL/kg de 10 a 20 kg, +20 mL/kg acima de 20 kg) |
| 7 | Desidratação e planos A, B e C | fluxograma | sinais clínicos, peso | classificação e volumes do plano, conforme o manejo do Ministério da Saúde vigente |
| 8 | Glasgow pediático (adaptado para menores de 2 anos) e Glasgow adulto | escore | itens | total e interpretação |
| 9 | PECARN para TCE (menores de 2 anos e 2 anos ou mais) | fluxograma | critérios | risco e conduta sugerida (TC, observação) |
| 10 | Emergência (PALS) por peso: adrenalina na PCR, amiodarona, adenosina, atropina, bolus de volume, glicose, cardioversão e desfibrilação (J/kg) | dose/tabela | peso ou idade | folha de emergência com todas as doses e volumes, imprimível |
| 11 | Tubo traqueal e material de via aérea | tabela | idade ou peso | diâmetro com e sem cuff (idade/4 + 3,5 e idade/4 + 4), profundidade (3 × diâmetro), lâmina, sonda |
| 12 | Anafilaxia | dose | peso | adrenalina IM 0,01 mg/kg da solução 1 mg/mL com máxima por faixa, autoinjetor indicado |
| 13 | Crise convulsiva (benzodiazepínicos e segunda linha) | dose/fluxograma | peso, tempo de crise | midazolam (IM, IN, bucal), diazepam (IV, retal), fenitoína/fosfenitoína, fenobarbital, levetiracetam |
| 14 | Apgar | escore | 5 itens | total e interpretação |
| 15 | Idade corrigida do prematuro | fórmula | data de nascimento, IG | idade corrigida (até 2 a 3 anos, conforme a referência) |

### Lote 2 · Neonatologia (o segundo público)

| # | Calculadora | Tipo |
|---|---|---|
| 16 | Silverman-Andersen (desconforto respiratório) | escore |
| 17 | Capurro somático e New Ballard (idade gestacional) | escore |
| 18 | Icterícia: zonas de Kramer e **limites de fototerapia e exsanguineotransfusão (AAP 2022)** por IG, horas de vida e fatores de risco | curva/tabela |
| 19 | Taxa de infusão de glicose (TIG, mg/kg/min = concentração % × mL/h ÷ (6 × peso)) | fórmula |
| 20 | Necessidade hídrica e calórica do RN por dia de vida e peso | tabela |
| 21 | Nutrição parenteral básica (aminoácidos, lipídios, glicose, eletrólitos) | fórmula (lote avançado, com dupla checagem) |
| 22 | Classificação do RN: PIG, AIG, GIG (Intergrowth-21st ou Fenton, conforme licença) | curva |
| 23 | Reanimação neonatal: fluxograma do Programa de Reanimação Neonatal da SBP, doses de adrenalina e volume | fluxograma |
| 24 | Sarnat (encefalopatia hipóxico-isquêmica), critérios de hipotermia terapêutica | escore |
| 25 | Bell modificado (enterocolite necrosante), Papile (hemorragia peri-intraventricular) | classificação |
| 26 | Sepse neonatal: calculadora de risco de sepse precoce (conforme licença de uso) | fórmula |

### Lote 3 · Pronto-socorro e enfermaria

| # | Calculadora | Tipo |
|---|---|---|
| 27 | Westley (crupe) | escore |
| 28 | PRAM (crise de asma) | escore |
| 29 | Bronquiolite: gravidade e critérios de internação | fluxograma |
| 30 | Febre sem sinais localizatórios no lactente (AAP 2021, PECARN febre, Step-by-Step) | fluxograma |
| 31 | Phoenix Sepsis Score (critérios pediátricos de sepse, 2024) e pSOFA | escore |
| 32 | PEWS (alerta precoce de deterioração) | escore |
| 33 | Escore pediátrico de apendicite (PAS) e Alvarado | escore |
| 34 | Centor/McIsaac (faringite) | escore |
| 35 | Kawasaki: critérios clássicos e incompletos (fluxograma da AHA) | fluxograma |
| 36 | Febre reumática: critérios de Jones (revisão 2015, população de risco moderado/alto) | escore |
| 37 | Cetoacidose diabética: classificação e plano de hidratação e insulina (ISPAD) | fluxograma/fórmula |
| 38 | Distúrbios hidroeletrolíticos: déficit de sódio, água livre, correção de potássio, bicarbonato | fórmula (com limites de velocidade de correção) |
| 39 | Queimadura: Lund-Browder (superfície queimada infantil) e Parkland | escore/fórmula |
| 40 | Superfície corporal (Mosteller: raiz de altura × peso ÷ 3600) | fórmula |
| 41 | Taxa de filtração estimada (Schwartz à beira do leito: 0,413 × altura ÷ creatinina) | fórmula |
| 42 | Pressão arterial pediátrica por idade, sexo e altura (AAP 2017): percentil e classificação | tabela |
| 43 | Dor: FLACC, escala numérica, escala de faces (desenho próprio, sem marca registrada) | escore |
| 44 | Intoxicações: antídotos, doses e telefone do CIATox | tabela |

### Lote 4 · Puericultura e ambulatório

| # | Ferramenta | Tipo |
|---|---|---|
| 45 | Curvas de crescimento da OMS (peso, estatura, IMC, perímetro cefálico) com escore Z e gráfico | curva (tabelas LMS públicas da OMS) |
| 46 | Altura-alvo (estatura dos pais) e canal familiar | fórmula |
| 47 | Estadiamento de Tanner (com desenhos próprios, sem foto) | classificação |
| 48 | Marcos do desenvolvimento por idade (alertas de atraso) | tabela |
| 49 | **Calendário vacinal interativo** (PNI e SBIm): o que tomar na idade, atrasos e esquema de resgate | calendário |
| 50 | Suplementação: vitamina D, ferro, vitamina A (SBP e MS) por idade e situação | tabela |
| 51 | Introdução alimentar por idade (guia do MS) | tabela |
| 52 | Escala de Bristol (fezes) | classificação |
| 53 | Triagem neonatal (teste do pezinho, olhinho, orelhinha, coraçãozinho, linguinha): o que e quando | tabela |
| 54 | IMC e classificação nutricional por escore Z (OMS) | curva |

**Total proposto: 54 ferramentas.** Lançar com o Lote 1 (15) bem feito vale mais que 54 pela metade.

## 6.4 Como a página de calculadoras funciona (UX)

### Página "Farmacinha" (lista)

- Topo: cenário da farmacinha com Gigi atrás do balcão (faixa de 140 px no celular).
- **Campo "Peso do paciente" fixo no topo**, que vale para todas as calculadoras de dose da sessão ("peso
  global"), com idade opcional. Trocar o peso recalcula tudo.
- Busca com sinônimos ("dipirona" acha "metamizol"; "TCE" acha PECARN e Glasgow).
- Abas: Doses · Emergência · Neonatal · Escores · Crescimento · Vacinas · Favoritas.
- Cada item é um cartão com ícone desenhado (seringa, balança, cérebro, pulmão), nome e uma linha do que faz.
- Estrela para favoritar (as favoritas aparecem primeiro e funcionam sem internet).

### Página de uma calculadora de dose

1. Peso (pré-preenchido pelo peso global), seletor de indicação quando houver, seletor de apresentação.
2. Resultado grande: "**150 mg por dose** · de 6 em 6 horas · **7,5 gotas** do frasco de 200 mg/mL".
3. Linha de limites: "Máximo por dose: 1 g · por dia: 75 mg/kg ou 4 g".
4. Botão "Copiar prescrição" (texto pronto para colar: "Paracetamol 200 mg/mL, 7 gotas VO de 6/6 h se febre").
5. Fonte e data da revisão.
6. Estudo ligado: "3 questões do TEP sobre antitérmicos", "Resumo: febre na criança".

### Folha de emergência (PALS) por peso

Uma tela que gera, para o peso informado, a tabela inteira: adrenalina (mg e mL da diluição), amiodarona,
adenosina 1ª e 2ª doses, atropina, bicarbonato, glicose, cálcio, bolus de cristaloide, energia de cardioversão e
de desfibrilação, tubo, lâmina, sonda, dreno. Botão **"Imprimir para a beira do leito"** (PDF A4) e modo
"tela cheia, letra grande" para o celular na mão durante a PCR. Esta é a funcionalidade que mais vai circular
em grupo de WhatsApp de residentes.

### Escores e fluxogramas

- Um item por linha, com toque grande; o total atualiza ao vivo; a interpretação aparece em faixa colorida.
- Fluxograma (PECARN, febre no lactente, Kawasaki) em perguntas uma de cada vez, com "voltar" e, no fim, o
  caminho percorrido e a conduta sugerida, com a referência.
- Modo estudo: "esconda o resultado e tente adivinhar" (vira questão).

## 6.5 Classificações e escalas em formato de estudo

O Orto tem a página de Classificações com fichas (143 fichas, mesa de luz, interação). No Ped, a mesma estrutura
vira **"Escalas e Classificações"**, com duas faces para cada ficha:

- **Face "uso"**: a calculadora (acima).
- **Face "estudo"**: ficha com o que é, quando usar, os itens, as armadilhas de prova ("No Glasgow do lactente,
  a resposta verbal é balbucio/choro") e as questões que caíram.

Classificações de pediatria que cabem (lista inicial para a pediatra completar): Apgar, Silverman-Andersen,
Capurro, Ballard, Downes, Sarnat, Bell, Papile, ROP (retinopatia da prematuridade, estadiamento), Kramer,
classificação do RN por peso e IG, Tanner, Glasgow pediátrico, PECARN, Westley, PRAM, desidratação (OMS),
estado nutricional (OMS, escore Z), Waterlow e Gomez (histórico, ainda caem), Jones, Kawasaki, Phoenix,
síndrome nefrótica (sensível, dependente, resistente a corticoide), KDIGO pediátrico, Wilms e neuroblastoma
(estadiamento), leucemia (grupos de risco), queimadura (grau e extensão), Salter-Harris (ponte com o Orto),
displasia do quadril (Graf, ponte com o Orto), Bristol, FLACC.

## 6.6 Tabelas de consulta rápida (sem cálculo)

Sinais vitais normais por idade; doses de vitaminas e ferro; calendário vacinal; marcos do desenvolvimento;
triagem neonatal; antídotos; telefones úteis (CIATox, Disque 100 para violação de direitos); notificação
compulsória (o que e como); fórmulas infantis por tipo (sem marca); equivalências de corticoides; tabela de
diluição de drogas vasoativas (com dupla checagem e aviso).

## 6.7 Oportunidades em torno das calculadoras

- **SEO**: cada calculadora é uma página pública ("calculadora de dose de amoxicilina pediátrica") que atrai
  médico, residente e estudante pelo Google. É a vitrine grátis do Ped Questões.
- **Plano grátis útil de verdade**: calculadoras abertas para todos, sem login (com limite apenas em recursos
  extras como salvar favoritas sincronizadas e imprimir a folha de emergência personalizada).
- **App instalável (PWA)** "Ped Plantão" com ícone próprio, que abre direto na farmacinha.
- **Integração com o ChatGPT** (como o Orto já tem): o aluno pergunta "dose de ceftriaxona para 14 kg em
  meningite" e o servidor MCP responde com o mesmo motor e a mesma fonte.
- **Licenciamento B2B** para hospitais e residências (tela de emergência personalizada com o protocolo do
  hospital).

## 6.8 Código aberto que já existe (levantamento de 21/12/2026)

Há projetos abertos de calculadoras pediátricas que encurtam o caminho, e o Tales pediu para aproveitar o que
der, com crédito. O levantamento completo, com a licença de cada um, está em
`ideias/PESQUISA-CODIGO-ABERTO.md`. Resumo:

- **Dá para copiar com crédito (licença permissiva):** PedsCore e pediatric-calculators (calculadoras
  pediátricas e neonatais em TypeScript, com fonte e avisos), ts-fsrs (revisão espaçada), jsgrowup e
  child-growth-charts (escore Z e curvas da OMS), PediaMetric (antropometria, brasileiro) e o calendário vacinal
  brasileiro de 2026 em planilha.
- **Só para conferir resultado (GPL ou AGPL):** as bibliotecas de crescimento do colégio de pediatria do Reino
  Unido, o gigs e o pediascores-growth. Copiar obrigaria a abrir o código do Ped.
- **Só com autorização do autor (sem licença):** a calculadora de dose Paediatric-Dosing, que é o melhor modelo
  de tela de dose encontrado.
- **Auditoria dos 29 repositórios da lista do Tales:** `ideias/AUDITORIA-REPOSITORIOS.md` diz o que copiar de
  cada um, com o caminho dos arquivos. O núcleo: modelo de dados e 61 escores do PedsCore, 45 contas do
  pediatric-calculators, o Phoenix oficial, o ts-fsrs, os motores de crescimento e pressão do pedi-growth e
  do pedi-bp, o motor de nutrição parenteral e as travas de dose do projeto de UTI.
- **Regra que não muda:** dose de outro país não entra; código copiado passa pelos mesmos testes-gabarito e pela
  mesma revisão da pediatra (6.1).
# Parte 7 · Conteúdo: o que estudar, de onde vem e como é feito

## 7.1 O que mais cai no TEP (primeira leitura com dado real)

Contei, nas 22 provas do TEP comentadas pela SBP (1998 a 2019, cerca de 345 mil palavras), quantas vezes os termos
de cada grande área aparecem. **É uma aproximação** (conta menções, não questões; o comentário também entra na
conta), mas dá a ordem de grandeza e serve de ponto de partida até a incidência oficial ser calculada questão por
questão depois da importação.

| Área | Menções | % |
|---|---|---|
| Infectologia (febre, sepse, meningite, antibióticos, infecções) | 1.596 | 17,2% |
| Respiratório (asma, bronquiolite, pneumonia, crupe, coqueluche, tuberculose) | 943 | 10,2% |
| Neonatologia (RN, prematuro, icterícia, sala de parto) | 867 | 9,3% |
| Crescimento e desenvolvimento | 822 | 8,9% |
| Aleitamento e nutrição (incluindo desnutrição e obesidade) | 810 | 8,7% |
| Imunizações | 745 | 8,0% |
| Hemato-oncologia | 574 | 6,2% |
| Gastroenterologia e hepatologia | 520 | 5,6% |
| Adolescência | 496 | 5,3% |
| Neurologia | 292 | 3,1% |
| Endocrinologia | 265 | 2,9% |
| Doenças exantemáticas | 261 | 2,8% |
| Emergência, trauma e intoxicações | 239 | 2,6% |
| Cardiologia | 225 | 2,4% |
| Dermatologia | 148 | 1,6% |
| Nefrourologia | 146 | 1,6% |
| Genética e erros inatos | 103 | 1,1% |
| Alergia e imunologia | 102 | 1,1% |
| Maus-tratos, ética e ECA | 71 | 0,8% |
| Ortopedia pediátrica | 54 | 0,6% |

**Leitura:** o TEP é uma prova de **pediatria geral e puericultura**: infecto, respiratório, neonatologia,
crescimento, nutrição e vacinas somam cerca de 60%. Isso orienta a ordem de produção (resumos, comentários,
calculadoras e vídeos começam por essas seis áreas) e é um argumento de venda forte ("seis áreas são 60% da
prova").

## 7.2 Taxonomia proposta (para a pediatra revisar)

Slugs com prefixo próprio (nunca `pediatria`, que já existe no Orto como ortopedia pediátrica).

| Área (slug) | Temas (exemplos; cada tema terá subtemas) |
|---|---|
| `neo` Neonatologia | Reanimação neonatal; avaliação do RN e IG; RN pré-termo; icterícia; distúrbios respiratórios do RN; infecções congênitas (STORCH, sífilis, HIV, toxoplasmose); sepse neonatal; hipoglicemia e distúrbios metabólicos; enterocolite; triagens neonatais; alojamento conjunto; RN de mãe diabética; asfixia e EHI; retinopatia; displasia broncopulmonar |
| `puer` Puericultura, crescimento e desenvolvimento | Consulta de puericultura; crescimento e curvas; baixa estatura; desenvolvimento neuropsicomotor; marcos e atrasos; puberdade normal e alterada; sono; prevenção de acidentes; saúde escolar e telas |
| `nutri` Aleitamento e nutrição | Aleitamento materno; fórmulas; alimentação complementar; desnutrição; obesidade; micronutrientes (ferro, vitamina D, vitamina A, zinco); alergia à proteína do leite |
| `imuno` Imunizações | Calendário do PNI; vacinas especiais (CRIE); atrasos e resgate; contraindicações; eventos adversos; pós-exposição |
| `infecto` Infectologia | Febre sem sinais localizatórios; infecções de vias aéreas superiores; otite; faringite; sinusite; meningites; ITU; infecções de pele; tuberculose; HIV pediátrico; arboviroses; parasitoses; doenças exantemáticas; antimicrobianos |
| `resp` Pneumologia | Bronquiolite; asma; pneumonia; crupe e laringites; coqueluche; fibrose cística; corpo estranho; sibilância do lactente |
| `gastro` Gastroenterologia e hepatologia | Diarreia aguda e desidratação; diarreia persistente e crônica; DRGE; constipação; dor abdominal; doença celíaca; hepatites; colestase neonatal; abdome agudo |
| `cardio` Cardiologia | Cardiopatias congênitas cianóticas e acianóticas; sopro inocente; insuficiência cardíaca; febre reumática; Kawasaki; arritmias; hipertensão arterial |
| `nefro` Nefrologia e urologia | ITU; síndrome nefrótica; glomerulonefrite; hematúria; lesão renal aguda; hidronefrose; refluxo vesicoureteral; enurese; criptorquidia |
| `neuro` Neurologia | Crise febril; epilepsias; estado de mal; cefaleia; paralisia cerebral; hidrocefalia; TDAH e TEA (rastreio); hipotonia |
| `endo` Endocrinologia | Diabetes tipo 1 e cetoacidose; hipotireoidismo congênito; baixa estatura endócrina; puberdade precoce e atrasada; hiperplasia adrenal congênita; hipoglicemia |
| `hemonco` Hematologia e oncologia | Anemias (ferropriva, falciforme, hemolíticas); púrpuras e PTI; hemofilia; leucemias; linfomas; tumores sólidos (Wilms, neuroblastoma, retinoblastoma, SNC); neutropenia febril |
| `emerg` Emergência e terapia intensiva | PCR e PALS; choque; sepse; insuficiência respiratória; TCE; trauma; queimaduras; afogamento; intoxicações e acidentes com animais peçonhentos; sedação e analgesia; distúrbios hidroeletrolíticos |
| `adol` Adolescência | Crescimento e puberdade; saúde sexual e contracepção; gravidez; uso de substâncias; transtornos alimentares; saúde mental e suicídio; confidencialidade |
| `alergo` Alergia e imunologia | Anafilaxia; urticária; dermatite atópica; alergia alimentar; imunodeficiências primárias |
| `derma` Dermatologia | Dermatites; infecções de pele; escabiose e pediculose; hemangiomas; lesões do RN |
| `genet` Genética e erros inatos | Síndromes cromossômicas; erros inatos do metabolismo; triagem neonatal ampliada |
| `social` Pediatria social, ética e legislação | Maus-tratos e violência; ECA; notificação compulsória; ética; morte e luto; direitos da criança hospitalizada |
| `orto` Ortopedia pediátrica (ponte com o Orto) | DDQ; pé torto; Legg-Calvé-Perthes; epifisiólise; claudicação; escoliose; fraturas comuns |
| `cir` Cirurgia pediátrica | Hérnias; estenose hipertrófica do piloro; invaginação; apendicite; malformações |
| `oftalmo-orl` Oftalmologia e otorrino | Teste do olhinho; estrabismo; conjuntivites; perda auditiva; adenoide e amígdalas |
| `reumato` Reumatologia | Artrite idiopática juvenil; lúpus; vasculites (Henoch-Schönlein) |

Total: 22 áreas. Estimativa de 250 a 320 temas (equivalente aos 284 do Orto).

## 7.3 De onde vêm as questões (fontes do acervo)

| Fonte | Volume estimado | Situação | Prioridade |
|---|---|---|---|
| TEP comentado SBP 1998 a 2019 (22 provas, públicas) | 1.000 a 1.500 objetivas + discursivas | **Já baixado** (Parte 0 da pesquisa) | 1 |
| TEP 2020 a 2026 | ~50 objetivas + 4 a 5 casos por ano | Só na área do candidato: buscar com a pediatra, ex-candidatos, prompt do ChatGPT | 2 |
| TEP seriado (R1, R2, R3) | Teórica por ano | Buscar | 2 |
| Neonatologia (área de atuação) | Por ano | Buscar | 3 |
| Residência R1 (pediatria dentro da prova geral: ENARE, USP, UNIFESP, SUS-SP, Unicamp, UFRJ...) | Milhares (~20% de cada prova) | Muitas públicas | 3 |
| Residência R3 em áreas pediátricas (FUVEST, Unicamp, ENARE pré-requisito) | Centenas | Públicas em parte | 3 |
| Residência com pré-requisito em Pediatria e áreas pediátricas: UFG 2018 a 2022, UFCSPA 2024, SES-PE 2026 (16 provas, links na seção 3.1 da pesquisa de provas) | Centenas | **Links conferidos em 21/12/2026**; nada baixado; fora do escopo atual as áreas de nefro, pneumo, onco, endócrino e neuro (Parte 15) | 3 |
| **Ped Simulados** (autorais, por engenharia reversa) | Ilimitado | Produzir com Claude/Codex + pediatra | Contínua |

**Regra de direito autoral** (herdada do Orto): questão oficial entra com a fonte citada e comentário próprio;
nunca copiar o comentário da SBP; provas que não puderem ser usadas viram Ped Simulados reescritos (trava de 7
palavras seguidas). Vale conversar com a SBP sobre parceria (Parte 11).

## 7.4 Bibliografia-base

Tratado de Pediatria da SBP (6ª ed.); documentos científicos e consensos dos departamentos da SBP; Nelson
Textbook of Pediatrics (22ª ed.); Coleção Pediatria do Instituto da Criança HC-FMUSP; Ministério da Saúde
(calendário do PNI, Caderneta da Criança, Atenção à Saúde do RN, AIDPI, PCDT de transmissão vertical, manejo da
diarreia, dengue, tuberculose, sífilis); Programa de Reanimação Neonatal da SBP; AHA/PALS; AAP (Red Book,
bilirrubina 2022, febre no lactente 2021, hipertensão 2017); OMS (curvas, aleitamento); ISPAD (cetoacidose);
neonatologia: Cloherty & Stark, Avery, Fanaroff & Martin.

**Livros e provas nunca no git** (regra do Orto): vão para `~/PedQuestoes/Biblioteca/` no computador do Tales.

## 7.5 Linha de produção (herança do Orto, adaptada)

1. **Importar a prova**: `importar_pdf.py --tema <slug> --gabarito ...` sobre os PDFs do TEP; relatório do que
   ficou em dúvida; registro em `docs/importacoes/ped/`.
2. **Classificar** cada questão na taxonomia (área, tema, subtema), com a pediatra validando uma amostra de 10%.
3. **Gabarito**: oficial quando houver; divergência com diretriz atual vai em `alerta` ("O gabarito oficial de
   2008 era B; pela diretriz de 2023, hoje a resposta seria C") e a questão ganha o selo **"diretriz
   atualizada"**. Esta é a regra mais importante de conteúdo do Ped: pediatria muda muito (vacinas, icterícia,
   febre no lactente, bronquiolite).
4. **Comentário-miniaula** (regras do `docs/REGRAS-CONTEUDO.md`): explicar para um R1 de pediatria; mecanismo e
   sentido clínico; cada alternativa com motivo; "Na prova"; fonte com ano da diretriz; campo `validade`.
5. **Revisão da pediatra**: amostragem (1 em cada 5 comentários nos primeiros 500; depois 1 em 10) + toda questão
   com nota de aluno ≤ 5 + toda questão de dose.
6. **Resumos**: por diretriz e por capítulo, na ordem do que cai, ligados às questões.
7. **Casos discursivos**: dos TEP comentados (quando houver) e Ped Simulados discursivos com gabarito de pontos.
8. **Flashcards**: fábrica automática a partir dos comentários + "dose relâmpago" e "calendário" gerados pelo motor.
9. **Escalas e calculadoras**: JSON + testes-gabarito escritos pela pediatra antes do código.
10. **Validação**: `validar_acervo.py` com a taxonomia do Ped; testes das calculadoras; prints.

### 7.5.1 Importação em lote de provas públicas (proposta, a partir do roteiro que o ChatGPT escreveu)

O ChatGPT devolveu, junto com os links, um roteiro para importar uma lista grande de provas (ele fala em 148 PDFs
e uma planilha de metadados). O roteiro é bom e casa com a linha de produção acima. Fica registrado aqui como
ideia para a fase de construção; **nada disso roda agora**.

**As 14 regras do roteiro, já adaptadas ao Ped:**

1. Baixar os PDFs e registrar cada falha (link quebrado, arquivo vazio, PDF sem texto).
2. Guardar o original intacto e o endereço de origem. No Ped: em `~/PedQuestoes/Biblioteca/provas/`, nunca no
   git.
3. Reconhecer o tipo de cada documento: caderno, gabarito preliminar, gabarito definitivo, resposta esperada da
   discursiva, comentário oficial, checklist de prova prática.
4. Casar cada questão com o gabarito certo, respeitando ano, instituição, grupo, especialidade e versão da prova.
5. Preferir sempre o gabarito definitivo e as suas republicações.
6. Marcar questão anulada e troca de resposta entre o gabarito preliminar e o definitivo.
7. Extrair imagens, gráficos, radiografias e tabelas, cada uma presa à sua questão.
8. Deixar de fora questão só de medicina de adulto (comum em cadernos de pré-requisito).
9. Achar duplicatas por texto e por sentido, inclusive entre provas de áreas diferentes do mesmo concurso.
10. Guardar comentário oficial em campo separado do comentário feito por IA.
11. Não inventar resposta, alternativa nem enunciado que falte: o que falta vai para o relatório.
12. Não importar nome, nota nem dado pessoal de candidato (listas de resultado ficam de fora).
13. Gerar um relatório de validação antes de publicar.
14. Conferir a permissão de reprodução de cada fonte.

**Campos por questão pedidos pelo roteiro:** instituição, banca, ano, tipo de prova, especialidade,
subespecialidade, tema, subtema, enunciado, alternativas, resposta correta, comentário oficial, resposta
esperada, imagens, número original, página do PDF, endereço de origem, status de anulação, status de revisão e
status de autorização de reprodução.

**O que isso acrescenta ao que o Orto já faz (proposta):**

- **Três campos novos** no registro da questão: `banca` (separada da instituição: FundMed aplica a prova da
  UFCSPA, UPENET a da SES-PE), `pagina_pdf` e `autorizacao` (não conferida, liberada com fonte, só reescrita
  como Ped Simulado, proibida).
- **Trava de publicação por autorização:** questão com `autorizacao` não conferida não sai do rascunho. É a
  regra 14 virando trava, do mesmo jeito que a revisão da pediatra já é.
- **Casos difíceis já conhecidos:** caderno com várias provas no mesmo PDF (FundMed) e gabarito com vários
  grupos no mesmo PDF (SES-PE). O importador precisa aceitar um intervalo de páginas por prova e um grupo por
  gabarito, lidos da planilha.
- **Filtro de adulto com revisão humana:** a regra 8 erra nas bordas (adolescente, gestante, doença do adulto
  que começa na infância). Proposta: a IA separa, e a pediatra olha a lista do que foi excluído.
- **Comentário oficial nunca vai ao ar copiado.** O campo existe para consulta interna e para a pediatra;
  ao aluno vai o comentário próprio (regra de direito autoral da seção 7.3).

## 7.6 Metas de volume (proposta)

| Marco | Questões oficiais comentadas | Ped Simulados | Casos discursivos | Resumos | Calculadoras | Flashcards |
|---|---|---|---|---|---|---|
| Lançamento (mês 3) | 1.200 | 300 | 40 | 40 | 15 | 1.500 |
| Mês 6 | 2.000 | 1.000 | 120 | 100 | 30 | 4.000 |
| Mês 12 | 3.500 | 2.500 | 250 | 200 | 54 | 8.000 |

## 7.7 O papel da pediatra (proposta de acordo)

- **Revisora técnica e coautora**: assina a revisão das calculadoras, das escalas e de uma amostra dos
  comentários; aparece no site ("revisado por Dra. Fulana, CRM..."), nos e-mails e nos vídeos.
- **Entregas por mês** (sugestão): revisar 30 comentários, 5 calculadoras, 10 casos; escrever 4 casos
  discursivos-modelo; gravar 2 vídeos curtos (fase 2); 1 hora de reunião.
- **Ferramenta de revisão**: no admin, uma fila "Para a pediatra" com o comentário lado a lado com a questão e
  botões Aprovar / Corrigir / Rejeitar, com campo de nota (Parte 9).
- **Remuneração**: definir com o Tales (fixo mensal, participação nos assinantes, ou os dois).
# Parte 8 · Infraestrutura: Supabase novo, cadastro, pagamentos, e-mails, domínio

> O Tales disse: "Eu não sei criar uma conta nova no Supabase, como vai funcionar o cadastro." Esta parte responde
> em passo a passo, separando **o que só o Tales faz** (porque envolve login, cartão, documento ou senha) do que
> **os agentes fazem** (código, SQL, configuração).

## 8.1 Visão geral (como as peças conversam)

```
Aluno no navegador (pedquestoes.com.br, GitHub Pages)
   │  login, progresso, limite, ranking ──────────────► Supabase do Ped (banco + Auth + Edge Functions)
   │  pagar ─► Edge Function criar-pix/criar-checkout ─► Mercado Pago
   │                                     Mercado Pago ─► webhook-mercado-pago (Supabase do Ped) ─► libera acesso
   │  e-mails ◄──────────────── Resend ◄── enviar-email / hub-emails (Supabase do Ped)
   └─ calculadoras: rodam no próprio aparelho (sem servidor)
```

## 8.2 Passo a passo do que o Tales faz (uma vez só)

**1. Supabase (o banco e o login do site)**
1. Entrar em supabase.com com a mesma conta do Orto (o Google de sempre).
2. Clicar em **New project**. Organização: a mesma. Nome: `pedquestoes`. Senha do banco: gerar uma forte e guardar
   no gerenciador de senhas. Região: **South America (São Paulo)**.
3. Escolher o plano: começar no **Free** para montar; trocar para **Pro** (cerca de US$ 25/mês) uma semana antes de
   abrir ao público (backups diários e sem pausa por inatividade).
4. Em **Project Settings › API**, copiar e mandar para o agente na conversa: a **Project URL** e a **publishable
   key** (são públicas, vão para o site). A **service role key** NÃO vai na conversa: o agente pede pelo formulário
   seguro de credencial, ou o Tales cola direto nos segredos do GitHub (passo 5).
5. Em **Database › Extensions**, ligar `pg_cron` e `pg_net` (o agente indica quando).

**2. Mercado Pago (receber)**
1. Entrar no painel de desenvolvedor do Mercado Pago com a conta de vendedor de sempre.
2. **Criar aplicação** nova: nome "Ped Questões", produto "Pagamentos online e assinaturas".
3. Copiar o **Access Token de teste** e, depois, o **de produção** (vão como segredos, nunca na conversa).
4. Em **Webhooks**, cadastrar a URL que o agente informar (`https://<ref>.supabase.co/functions/v1/webhook-mercado-pago`)
   com os eventos **payment**, **subscription_preapproval** e **subscription_authorized_payment**; copiar a
   **assinatura secreta**.
5. Conferir se a conta tem **chave Pix** cadastrada.

**3. Resend (e-mails)**
1. Na conta do Resend do Orto, **Add domain** → `pedquestoes.com.br`.
2. Copiar os registros DNS (SPF, DKIM, DMARC) que o Resend mostrar e colar no registro.br (passo 4).
3. Criar uma **API key** só para o Ped (segredo).

**4. Domínio (registro.br)**
1. Registrar `pedquestoes.com.br` (endereço definido pelo Tales em 21/12/2026; sem registro na consulta pública
   desse dia). É o Tales quem registra, com o CPF ou CNPJ dele. Vale registrar cedo, mesmo na fase de ideias,
   porque o nome só fica garantido depois do registro. `pedquestoes.com` é opcional, para proteger a marca.
2. Na zona DNS: 4 registros A do GitHub Pages, CNAME do `www`, e os registros do Resend.

**5. GitHub**
1. Criar o repositório de publicação `pedquestoes` (privado; o Pages pode exigir público ou plano pago: o agente
   confere na hora).
2. Em **Settings › Secrets and variables › Actions**: secret `SUPABASE_SERVICE_ROLE_KEY`; variables
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ESPECIALIDADE=ped`, flags de pagamento e limite.

**6. Google (login com Google, opcional mas recomendado)**
1. No Google Cloud, criar um "OAuth client" para o Ped com a URL de retorno que o agente informar.
2. Colar o Client ID e o Secret no Supabase (Authentication › Providers › Google).

**7. Segredos das funções (o Tales cola no Supabase › Edge Functions › Secrets, ou o agente pede pelo formulário seguro):**
`APP_ORIGIN`, `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_AMBIENTE`, `MERCADO_PAGO_WEBHOOK_SECRET`,
`MERCADO_PAGO_INTEGRACAO_VALIDADA`, `MERCADO_PAGO_RESTRITO_CONTAS_TESTE`, `MERCADO_PAGO_PAYER_EMAIL_TESTE`,
`PAGAMENTOS_HABILITADOS`, `RESEND_API_KEY`, `EMAIL_REMETENTE`, `EMAIL_RESPONDER_PARA`, `EMAIL_SEGREDO`,
`SUPORTE_PARA`.

## 8.3 O que os agentes fazem

1. **Esquema inicial limpo**: em vez de rodar as 107 migrações históricas do Orto (três delas falham de propósito
   num projeto novo porque esperam agendamentos antigos), gerar **uma migração única "ped-inicial"** a partir do
   estado atual do banco do Orto, sem os restos de ortopedia (checks de 'TEOT', troca de ids de simulado, preços
   antigos) e com as tabelas novas do Ped (calculadoras favoritas sincronizadas, casos discursivos, gabarito de
   pontos, revisão da pediatra, diretrizes e validade). Entregue em passo a passo numerado com uma caixa de copiar
   por SQL (regra do Tales), também em `supabase/colar-no-painel/ped/`.
2. **Dados iniciais**: administrador (o UUID do Tales), conta de teste, linhas de configuração (paywall desligado,
   limite 20, pagamentos desligados).
3. **Auth**: Site URL e Redirect URLs do domínio novo; modelos de e-mail de confirmação e recuperação com a arte do
   Ped; SMTP do Resend.
4. **Edge Functions**: as 9 do Orto, com nomes dos planos, preços, textos, domínio e listas de versões das
   Condições do Ped; Verify JWT desligado onde o Orto já desliga (webhook, suporte, excluir-conta, chatgpt,
   enviar-email e hub-emails).
5. **Agendamentos**: ranking, entrega de simulados vencidos, campanhas, relatórios, central de e-mails, lembretes
   de Pix (com o segredo guardado no Vault).
6. **Frontend**: arquivo de especialidade `ped.ts`, chave de armazenamento `pedquestoes:`, `storageKey` do Auth
   próprio, pixels próprios.
7. **Ordem de ativação segura** (a mesma do Orto): migrações → dados → segredos → funções → agendamentos → webhook
   → site com pagamentos desligados → teste completo com a conta de teste (Pix e cartão de verdade em valor de
   teste, reembolso, cancelamento) → ligar integração → abrir para o público → por último, o limite grátis.

## 8.4 Cadastro: como funciona para o aluno

1. "Criar conta grátis" → e-mail e senha (ou Google) → aceite dos Termos e do Aviso de uso clínico.
2. E-mail de confirmação (do Resend, com a arte do Ped) → clicar → volta logado.
3. Crachá opcional (uma pergunta por vez) → já pode responder (20 por dia grátis).
4. Conta do Orto e conta do Ped **são separadas** (bancos diferentes). Fase 2: "Entrar com a conta do Orto
   Questões" (login único entre os dois sites) se houver demanda.

## 8.5 Custos mensais estimados (ordem de grandeza)

| Item | Custo |
|---|---|
| Supabase Pro | ~US$ 25 + uso |
| Domínio .com.br | ~R$ 40 por ano |
| Resend | grátis até 3 mil e-mails/mês; ~US$ 20 acima |
| GitHub Pages | grátis (Actions dentro da cota; o lote do Publicador economiza) |
| Mercado Pago | taxa por venda (Pix menor que cartão) |
| IA para correção assistida de casos (fase 2) | variável; limitar por assinante |
| Pediatra revisora | a combinar |

# Parte 9 · Painel do administrador próprio

O Ped tem o **mesmo painel do Orto** (é o mesmo código), apontando para o banco do Ped, com estes acréscimos.

## 9.1 O que vem do Orto (já pronto)

Hoje (online, pessoas, ficha completa com cortesia, reembolso, exclusão), Negócio (crescimento, funil, retenção,
origem, indicações, assinantes, receita, previsão, metas, extrato, avisos do Mercado Pago), Conteúdo (triagem de
relatos e notas, editor de questões com imagem, simulados, opiniões, Shorts, vídeos), E-mails (central do dia,
histórico, modelos), Sistema (ajustes de limite, recursos pagos e pagamentos, aviso no topo, exportação, segurança
do cofre, uso do Supabase).

## 9.2 O que é novo no Ped

1. **Calculadoras**: lista com status (rascunho, em revisão, aprovada, no ar), versão, data da revisão, quem
   revisou, uso por calculadora (quantas aberturas por dia), **relatos de erro de dose** com alerta vermelho
   imediato (e-mail e aviso no topo do painel para o Tales e a pediatra), botão "tirar do ar agora" (uma
   calculadora suspeita sai do site em segundos, sem deploy, por bandeira no banco).
2. **Fila da pediatra**: comentários, casos, escalas e calculadoras aguardando revisão; tela lado a lado (questão ×
   comentário × fonte); Aprovar / Pedir correção / Rejeitar; histórico de revisões; produtividade do mês.
3. **Diretrizes**: cadastro de cada diretriz (nome, órgão, data, link, o que mudou); ao cadastrar uma diretriz nova,
   o painel lista as questões, resumos e calculadoras que citam a anterior, para revisão; contador "conteúdo com
   diretriz vencida".
4. **Calendário vacinal**: versão do ano, data de vigência, lembrete anual para revisar.
5. **Casos discursivos**: editor de caso (texto, perguntas, gabarito de pontos com pesos), estatística de notas por
   item (que item todo mundo esquece), uso da correção assistida e custo de IA do mês.
6. **Datas das provas**: TEP, TEP seriado, Neonatologia, Emergência, UTI do ano (alimentam contagens, cronograma,
   e-mails de véspera e de resultado).
7. **SEO das calculadoras**: acessos vindos do Google por calculadora e conversão em conta.
8. **Comparativo Orto × Ped** (só para o Tales): receita, assinantes, crescimento lado a lado (lê os dois bancos
   por uma função de leitura, sem misturar dados).
# Parte 10 · Vendas: planos, preço, grátis x assinante, marketing

## 10.1 Planos e preço (proposta)

| Plano | Preço | Por mês | Para quem |
|---|---|---|---|
| Mensal | R$ 34,90 | R$ 34,90 | Quem quer testar ou está na reta final |
| Semestral | R$ 179,40 | R$ 29,90 | Quem tem o TEP em menos de 6 meses |
| **Anual** (destaque) | R$ 298,80 | **R$ 24,90** | Residente (cobre o ano do TEP seriado) |
| Combo Orto + Ped (fase 2) | anual dos dois com 30% de desconto no segundo | — | Quem estuda as duas (raro, mas existe: ortopedia pediátrica, médicos de família) |
| Residência inteira (B2B, fase 2) | por residente/ano, mínimo 10 | — | Coordenação de residência |

**Preço de inauguração garantido** enquanto a assinatura seguir ativa e paga (mesma Cláusula 6.4 do Orto).
**Garantia de 7 dias** com reembolso por botão. Pix e cartão. Sem fidelidade.

Por que abaixo do Orto: o público inclui muito R1 recém-saído da graduação; o concorrente direto são cursinhos de
centenas a milhares de reais; e a porta de entrada (calculadoras grátis) gera volume. **Validar com o Tales.**

## 10.2 Grátis x assinante

| Recurso | Sem conta | Conta grátis | Assinante |
|---|---|---|---|
| Calculadoras, escalas (uso), folha de emergência na tela, vacinas, curvas | ✔ | ✔ | ✔ |
| Imprimir a folha de emergência personalizada; favoritas sincronizadas | — | — | ✔ |
| Questão de amostra | ✔ | — | — |
| Questões por dia | — | 20 | Ilimitadas |
| Comentário completo | — | ✔ (nas 20) | ✔ |
| % da turma por alternativa | — | — | ✔ |
| Casos discursivos | — | 1 por semana | Ilimitados |
| Correção assistida dos casos | — | — | ✔ (limite mensal) |
| Revisão espaçada | — | ✔ | ✔ |
| Caderno de erros, favoritas | — | ✔ | ✔ |
| Cronograma até a prova | — | Exemplo fictício | ✔ |
| Resumos | Prévia (35%) | Prévia + 5 grátis inteiros | Todos |
| Temas que mais caem | — | 2 por área | Todos |
| Flashcards | — | 10 por dia | Ilimitados |
| Jogo "Plantão Maluco" | — | 1 rodada por dia | Ilimitado |
| Simulado Nacional | — | Edição de lançamento | ✔ |
| Ranking | Ver | Participar | Participar + ligas |
| Escalas (face estudo) | 10 | 10 | Todas |
| Desempenho e nota estimada | — | Básico | Completo |
| Relatório do mês por e-mail | — | — | ✔ |

## 10.3 Perguntas frequentes da página de planos (rascunho)

1. Serve para o TEP? 2. Serve para o TEP seriado (R1, R2, R3)? 3. E para Neonatologia, UTI e Emergência? 4. As
questões são oficiais? 5. Quem escreve e revisa os comentários? 6. E se a diretriz mudou depois da prova? 7. Como
funciona o treino da prova discursiva? 8. As calculadoras são confiáveis? Posso usar no plantão? 9. Funciona sem
internet? 10. Como é o cronograma? 11. Posso cancelar quando quiser? 12. Como funciona a garantia de 7 dias? 13.
Pix ou cartão? 14. O preço de inauguração vale para sempre? 15. Dá para usar no celular e no computador? 16. Tenho
desconto se já assino o Orto Questões? 17. Minha residência pode assinar para todos? 18. Vocês têm vínculo com a
SBP? (Não: projeto independente.)

## 10.4 Marketing

- **Instagram @pedquestoes**: motor de posts do Orto (HTML → PNG) com a Turma. Estilos que combinam: Caderneta da
  Criança (a questão numa caderneta), Receituário ("ache os 3 erros na prescrição"), Plantão das 3h14, Bula,
  Cartaz de cinema, Jornal, Stories com enquete A/B/C/D, "Qual o Apgar?" (escala jogável), "Calendário relâmpago"
  (vacina por idade). Sem emoji, sem total do acervo (regras do Orto).
- **Figurinhas de WhatsApp** com a Turma (pacote grátis: "plantão tranquilo", "alta!", "fui corajoso", "mamada da
  madrugada"): marketing viral entre residentes.
- **Folha de emergência** imprimível com a marca discreta no rodapé: circula em PS e UTI.
- **SEO** das calculadoras e das provas antigas.
- **Parcerias**: ligas acadêmicas de pediatria, residências (B2B), influenciadores pediatras (com cuidado ético e
  regras do CFM para publicidade médica).
- **E-mail**: sequência de boas-vindas em 7 dias com um caso por dia.
- **Datas**: Agosto Dourado, Dia do Pediatra (27/07), Dia das Crianças (12/10), semana do TEP.

# Parte 11 · Oportunidades novas (além do que o Orto tem)

Ideias para o Tales escolher; as marcadas com ★ são as que eu priorizaria.

1. ★ **Treino da discursiva com gabarito de pontos** (Parte 5.12): o maior diferencial; 60% da nota do TEP.
2. ★ **Correção assistida por IA dos casos** (assinante, com limite): segunda leitura que aponta o trecho que
   justifica cada ponto. Custo baixo por caso; valor percebido altíssimo.
3. ★ **"Diretriz nova" como produto**: quando sai um documento da SBP ou do Ministério, em 48 h o site publica o
   resumo "o que mudou", marca as questões afetadas e manda e-mail aos assinantes. Vira hábito e notícia.
4. ★ **Ped Plantão (PWA offline)** com folha de emergência imprimível: entrada diária no site.
5. ★ **Estudo puxado pelo rodízio** no cronograma (residente estuda o que está vendo no estágio).
6. **Simulado Nacional no formato real do TEP** com nota das duas partes e "você passaria?".
7. **TEP seriado como mercado recorrente**: o residente faz uma prova por ano por três anos; plano anual
   renovável com "trilha R1 → R2 → R3" e certificado de conclusão de cada ano.
8. **B2B para residências**: painel do preceptor (desempenho da turma por área, sem expor notas individuais sem
   consentimento), simulados internos, ranking da residência. Preço por residente.
9. **Casos com imagem clínica** (exantemas, dermatoses, radiografias, fotos de RN) com banco de imagens
   licenciadas ou de autoria própria com consentimento: Shorts e flashcards de imagem.
10. **"Qual é o diagnóstico?" semanal** (desafio com ranking, como o Simulado Nacional em miniatura): conteúdo de
    Instagram que leva para o site.
11. **Modo "Pais"? Não.** (Ideia descartada de propósito: atender leigo muda o produto, a responsabilidade e a
    regulação. Fica registrado para não voltar.)
12. **Integração com o ChatGPT** (servidor MCP) com as calculadoras: "dose de ceftriaxona para 14 kg em
    meningite" responde com o motor e a fonte do site, e convida para o site.
13. **Extensão de enfermagem** (fase 3): diluições, gotejamento, escalas de enfermagem; produto separado.
14. **Ultrassom pediátrico** reaproveitando o simulador do Orto (quadril de Graf, transfontanelar, piloro,
    invaginação, pulmão do RN): fase 3.
15. **Atlas do exame físico e do desenvolvimento** (vídeos curtos e ilustrações dos marcos, reflexos primitivos,
    Tanner com desenhos próprios): fase 3.
16. **Podcast/áudio dos resumos** com a voz do motor de vídeos ("ouvir no caminho do plantão").
17. **Certificado de horas de estudo** (para a residência ou currículo): gerado a partir do tempo de estudo.
18. **Parceria com a SBP** (ideal): selo de apoio, acesso legal às provas recentes, desconto para sócios. Proposta a
    ser levada pelo Tales e pela pediatra.
19. **"Turma do Pepê" como marca de conteúdo**: tirinhas semanais de humor de plantão de pediatria no Instagram
    (sem conteúdo técnico, só para engajar e humanizar).
20. **Concurso de casos**: residentes enviam casos (anonimizados, com consentimento) que viram casos discursivos
    com crédito ao autor (gera conteúdo e comunidade).
# Parte 12 · Claude e Codex trabalhando juntos

## 12.1 Princípio

Os dois agentes seguem **as mesmas regras** (`AGENTS.md`, `docs/REGRAS-CONTEUDO.md`, este documento) e entregam
do mesmo jeito: **PR em rascunho**, juntado pelo Publicador quando o Tales diz "subir". A divisão é por **território**
(quem é dono de qual pasta/assunto), nunca dois no mesmo arquivo ao mesmo tempo.

## 12.2 Divisão proposta

| Território | Dono principal | Por quê |
|---|---|---|
| Desortopedização do código (arquivo de especialidade) | **Codex** | Trabalho mecânico e extenso, PRs pequenos por pasta |
| Motor das calculadoras (`src/ped/calculadoras/motor.ts`, tipos, testes) | **Codex** | Código puro com testes; casos-gabarito vêm da pediatra |
| Conteúdo das calculadoras (JSON com doses, fontes) | **Claude** (rascunho) → pediatra (aprova) | Exige leitura de diretriz e cuidado clínico |
| Arte: personagens e cenários em SVG | **Claude** | Direção de arte, consistência com a Parte 4 |
| Telas (React/CSS) das páginas novas | Dividido por página: Codex faz Calculadoras, Emergência, Vacinas, Crescimento; Claude faz Inicial, Casos, Treinar adaptado | Paralelismo sem conflito |
| Importação das provas do TEP | **Claude** (lotes `cNN`) | Já conhece o `importar_pdf.py` e as regras |
| Comentários-miniaula | Ambos, por área: Claude (neo, infecto, resp, puer); Codex (nutri, imuno, gastro, hemonco...) | Volume alto; trava `flock` para um escritor por vez no acervo |
| Casos discursivos e gabaritos de pontos | **Claude** (rascunho) → pediatra | Raciocínio clínico longo |
| Supabase (esquema inicial, funções, SQL) | **Claude** | Regra do Tales: SQL inteiro na conversa, passo a passo |
| Testes, CI, Publicador | **Claude** (Publicador) | Já é o fluxo atual |
| Marketing (posts) | **Codex** (motor de posts) + Claude (textos) | Já é assim no Orto |

## 12.3 Regras de convivência

1. Branches `claude/ped-...` e `codex/ped-...`; um PR por tarefa; PR rascunho sempre.
2. Antes de começar, o agente registra a tarefa em `docs/pedquestoes/QUADRO.md` (quem, o quê, branch, status) e
   confere se ninguém está no mesmo território.
3. Acervo e conteúdo: trava de arquivo (`flock`) e lotes numerados (Claude `cNN`, Codex `NNN`), como no Orto.
4. Mudança de contrato (formato de JSON, tipo TypeScript compartilhado) só com uma nota em
   `docs/pedquestoes/CONTRATOS.md` e um PR separado, antes de quem depende dela.
5. Revisão cruzada: o PR do Codex é lido pelo Claude e vice-versa (comentário curto, não bloqueante), exceto em
   calculadoras, onde a revisão cruzada **é obrigatória** além da pediatra.
6. Toda dúvida clínica vai para `~/PedQuestoes/Biblioteca/REVISAR-PEDIATRA.md`; toda decisão de produto para
   `REVISAR-TALES.md`.

## 12.4 Prompt-mestre para o Codex (rascunho)

```
Você vai trabalhar no repositório do Orto Questões, que vai ganhar uma segunda especialidade: Ped Questões
(pediatria). Leia primeiro: AGENTS.md, docs/pedquestoes/BRAINSTORM-COMPLETO.md (Partes 1, 3, 6 e 12) e
docs/pedquestoes/QUADRO.md. Regras: PR em rascunho contra claude/pdfs-questoes-tp64dr, branch codex/ped-<tarefa>,
nada de juntar nem publicar; rodar npx tsc -b, npm test e npm run validar antes do PR; português nos textos;
sem emoji; nunca mudar território de outro agente sem registrar no QUADRO.md.
Sua tarefa agora: <tarefa>. Entregue: o PR, a lista do que mudou, o que testou e o que ficou pendente.
```

# Parte 13 · Plano de execução por fases

## Fase 0 · Decisões e contas (semana 1)

- Tales aprova (ou ajusta) este brainstorm: personagens, preço, nome, domínio, arquitetura B.
- Tales cria as contas (Parte 8.2) e fecha o acordo com a pediatra.
- Registrar domínio e Instagram.

## Fase 1 · Fundação (semanas 2 a 5)

- Desortopedização do código (Codex) com prints de antes e depois iguais no Orto.
- Arquivo de especialidade `ped.ts`, tokens de cor e fontes, `public/desenho/`.
- Folha-modelo dos personagens aprovada; kit de cenário; 3 cômodos piloto (inicial, treinar, farmacinha).
- Esquema Supabase do Ped, funções, auth, e-mails (pagamentos desligados).
- Importação das 22 provas do TEP (classificação + gabarito).
- Motor de calculadoras + 15 calculadoras do Lote 1 em revisão.

## Fase 2 · Conteúdo e telas (semanas 6 a 10)

- Comentários das 1.200 questões do TEP (ordem: as seis áreas de 60%).
- 40 resumos (diretrizes e capítulos das áreas que mais caem).
- 40 casos discursivos com gabarito de pontos.
- Telas: inicial (com e sem conta), treinar, sessão, casos, calculadoras, emergência, vacinas, crescimento,
  escalas, resumos, cronograma, planos.
- Revisão da pediatra em tudo que é dose e numa amostra dos comentários.

## Fase 3 · Lançamento fechado (semanas 11 e 12)

- 30 a 50 residentes convidados (da residência da pediatra, por exemplo), acesso cortesia, formulário de opinião.
- Teste completo de pagamentos com conta de teste; ativação segura.
- Correções.

## Fase 4 · Lançamento aberto (semana 13)

- Domínio no ar, calculadoras abertas, plano grátis, preço de inauguração, Instagram, e-mail para a lista do
  "Avise-me".

## Fase 5 · Crescimento (meses 4 a 12)

- Simulado Nacional mensal no formato TEP; correção assistida dos casos; "Diretriz nova" como rotina; Lotes 2 a 4
  das calculadoras; flashcards e "Plantão Maluco"; vídeos; B2B para residências; TEP seriado como trilha.

# Parte 14 · Riscos e como reduzir

| Risco | Probabilidade | Impacto | Redução |
|---|---|---|---|
| Erro de dose numa calculadora | Baixa | **Gravíssimo** | Fonte obrigatória, revisão dupla, testes-gabarito, limites duros, "tirar do ar agora", aviso de uso clínico, seguro de responsabilidade se necessário, revisão jurídica |
| Direito autoral das provas e dos comentários da SBP | Média | Alto | Comentário próprio, fonte citada, nunca copiar o comentário da SBP, Ped Simulados para o que não puder entrar, conversa de parceria |
| Diretriz muda e o conteúdo fica errado | **Alta** (pediatria muda muito) | Médio | Campo `validade`, cadastro de diretrizes no admin, selo "diretriz atualizada", rotina de 48 h |
| Pediatra sem tempo | Média | Alto | Fila no admin, metas mensais pequenas, segunda revisora de reserva |
| Código do Orto quebrar com a desortopedização | Média | Alto | PRs pequenos, prints de antes e depois, testes, Publicador em lote |
| Arte inconsistente entre páginas | Média | Médio | Folha-modelo única, kit de cenário, revisão do Tales por lote |
| Custo de IA da correção assistida | Baixa | Médio | Limite mensal por assinante, cache, só assinante |
| Publicidade médica (CFM) | Baixa | Médio | Sem promessa de resultado, sem depoimento inventado, sem foto de paciente |
| Dados de paciente digitados nas calculadoras | Média | Alto (LGPD) | Nada sai do aparelho; campos sem nome; aviso |

# Parte 15 · Decisões que estão com o Tales

1. ~~Aprovar a **Proposta A de personagens** (Pepê, Gigi, Tatá) ou escolher a B ou a C.~~ **Aprovado pelo Tales em 21/12/2026** ("Aprovo a Turma"). Próximo passo: folhas-modelo em `docs/pedquestoes/arte/`.
2. Aprovar o **estilo e a paleta** (desenho de TV, água-marinha e pêssego) e a regra sobre IA de imagem (só
   rascunho x proibida).
3. Aprovar a **arquitetura B** (mesmo código, banco separado).
4. Aprovar **preços** e a tabela grátis x assinante.
5. ~~Escolher o endereço do site.~~ **Definido pelo Tales em 21/12/2026: `pedquestoes.com.br`.** **Domínio comprado pelo Tales em
   21/12/2026.** Continuam com o Tales: (b) confirmar que o nome da marca é "Ped Questões"
   (o repositório se chama `pediatriaquest`, nome de trabalho); (c) decidir se registra também
   `pedquestoes.com` (proposta: sim, só redirecionando); (d) reservar o Instagram `@pedquestoes`.
6. Fechar o **acordo com a pediatra** (papel, entregas, remuneração, nome no site).
7. Decidir se procura a **SBP** para parceria antes ou depois do lançamento.
8. **Áreas pediátricas além do plano** (novo em 21/12/2026): os links que o ChatGPT trouxe incluem nefrologia,
   pneumologia, oncologia, endocrinologia e neurologia pediátricas (Parte 7.3). Proposta: guardar os links e as
   provas na biblioteca desde já, mas não lançar essas áreas; elas entram depois de TEP, Neonatologia, UTI e
   Emergência, se houver procura.
9. **Permissão de uso das provas de residência** (novo em 21/12/2026): decidir quem confere o edital ou o aviso
   de cada banca antes de qualquer questão ir ao ar. Proposta: campo de autorização por questão e trava de
   publicação (Parte 7.5.1).
10. **Código aberto de terceiros.** Decidido pelo Tales em 21/12/2026: "não se preocupe com direitos autorais,
    pode copiar, só dar os créditos depois". Auditoria dos 29 repositórios e mapa do que copiar em
    `ideias/AUDITORIA-REPOSITORIOS.md`. Para o código, a decisão quase não muda nada: 23 dos 29 já permitem
    cópia em site pago com crédito. Continuam com o Tales, como propostas: (a) pedir permissão à OMS para as
    tabelas de crescimento, porque os próprios projetos as tratam como de uso não comercial; (b) pedir
    autorização para a pressão arterial do ERICA e para as curvas de síndrome de Down e de paralisia cerebral,
    ou deixá-las desligadas; (c) manter como link os instrumentos clínicos que têm dono (FLACC, Wong-Baker e
    outros); (d) usar os projetos GPL e AGPL só como gabarito de teste.
11. ~~Começo da construção.~~ **Decidido pelo Tales em 21/12/2026:** a construção começou e o código pode ficar
    no repositório `pediatriaquest`. Primeiro passo feito: sete motores de cálculo copiados para `terceiros/`,
    com 966 testes passando. Continua com o Tales: confirmar a **arquitetura** (item 3): o Ped nasce do código
    do Orto, como a Parte 3 recomenda, ou cresce aqui do zero. Atenção: este repositório é público; o código do
    Orto e o conteúdo pago não devem vir para cá sem o Tales decidir tornar o repositório privado.
12. Dar o OK para a **Fase 0** (criar as contas) e para o primeiro lote de PRs da Fase 1.

# Apêndice A · Glossário rápido

- **TEP**: Título de Especialista em Pediatria (SBP/AMB): 50 objetivas ABCD (peso 4) + 4 a 5 casos discursivos
  (peso 6), corte de 50% em cada parte.
- **TEP seriado**: Teste de Progresso da SBP para residentes R1, R2 e R3; o do R3 vale como TEP.
- **Área de atuação**: certificado após o TEP (Neonatologia, UTI pediátrica, Emergência pediátrica etc.).
- **PR em rascunho**: entrega de um agente que ainda não foi juntada ao site.
- **Publicador**: o agente que junta os rascunhos e publica quando o Tales diz "subir".
- **Supabase**: o serviço que guarda contas, progresso, pagamentos e roda as funções do servidor.
- **Edge Function**: pequeno programa no servidor (pagamento, e-mail, suporte).
- **PWA**: site que se instala como aplicativo e funciona sem internet.
- **Escore Z / percentil**: posição de uma medida em relação à população de referência (curvas da OMS).

# Apêndice B · Fontes da pesquisa de provas

Ver `docs/pedquestoes/PESQUISA-PROVAS.md` (formatos do TEP, TEP seriado, Neonatologia, UTI, Emergência, ABP,
MRCPCH, links das 22 provas comentadas da SBP) e `docs/pedquestoes/PROMPT-CHATGPT-PROVAS.md`.
