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
