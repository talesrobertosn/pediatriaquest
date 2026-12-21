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
