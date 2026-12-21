# Ped Questões: auditoria dos 29 repositórios (21/12/2026)

Pedido do Tales em 21/12/2026: avaliar todos os repositórios da lista e dizer o que copiar de cada um. Este
arquivo é a auditoria. Complementa o levantamento geral em `PESQUISA-CODIGO-ABERTO.md`.

**Como foi feita:** leitura de cada repositório pelo GitHub (licença, avisos, README, lista de arquivos, código
do motor de cálculo e dados), sem clonar e sem rodar nada. Onde um arquivo não foi aberto, está escrito "não
conferido". **Nenhum código foi copiado para este repositório**: a fase ainda é de ideias e o Ped ainda não tem
base de código para receber as peças. O que está aqui é o mapa do que copiar, com o caminho de cada arquivo.

## 1. Resumo em uma página

**Copiar primeiro (o núcleo das calculadoras e da revisão):**

1. **PedsCore**: o modelo de dados de cada ferramenta e 61 calculadoras e escores com cálculo de verdade.
2. **pediatric-calculators**: 45 calculadoras de conta (hidratação, glicose, infusões, rim, respiratório).
3. **phoenix**: a implementação oficial dos autores do critério de sepse Phoenix (precisa ser passada de
   Python para TypeScript).
4. **ts-fsrs**: o motor de revisão espaçada, instalado como pacote.
5. **pedi-growth e pedi-bp**: os motores de escore Z e de pressão arterial, de autor brasileiro, já com rótulos
   em português no de pressão.
6. **tpn-calculator**: o motor de nutrição parenteral neonatal.
7. **ICU-Drug-Dosage-Calculator**: o esquema de registro de medicamento e as travas de segurança de dose.

**Usar só como gabarito de teste (não copiar código):** WHO anthro, WHO anthroplus, rcpchgrowth-python,
Informedica.PimPrism.Lib. Todos trazem casos com resultado esperado.

**Deixar para depois:** human-atlas e model-viewer (3D), plotly.js (gráficos), pediatric-aortic-root.

**Descartar:** OHIF, cornerstone3D, vtk-js, synthea (pesados demais para um site de questões),
pediatric-drug-calculator (tem erro grave), bilicalc (diretriz de 2004, já substituída).

**O que nenhum deles resolve:** não existe em nenhum dos 29 uma base de doses e apresentações do Brasil, nem
texto em português (só o pedi-bp), nem revisão clínica independente. A camada de medicamentos brasileira e a
revisão da pediatra continuam sendo trabalho nosso.

## 2. Tabela dos 29

Licenças conferidas no GitHub em 21/12/2026. "Estrelas" indica o tamanho da comunidade: a maioria dos projetos
de calculadora é de uma pessoa só e tem poucos meses.

| # | Repositório | Licença do código | O que é de verdade | Veredito |
|---|---|---|---|---|
| 1 | sferurek/PedsCore | MIT | 137 ferramentas catalogadas, **61 com cálculo local**; o resto é link externo | **Copiar** |
| 2 | ssk185-ux/pediatric-calculators | MIT | 45 calculadoras de conta; não sugere dose, só converte a prescrita | **Copiar** |
| 3 | suradet-ps/pedi-dose | MIT | 11 xaropes, doses da Tailândia, sem fonte | Copiar pouco |
| 4 | CU-DBMI-Peds/phoenix | MIT | Phoenix e Phoenix-8 em R e Python, dos autores do critério | **Copiar (portar)** |
| 5 | open-spaced-repetition/ts-fsrs | MIT | Revisão espaçada FSRS, versão 6.0.1 | **Usar já** |
| 6 | ashemag/human-atlas | MIT (modelos: CC BY 4.0) | Atlas 3D de adulto masculino, 2.234 estruturas, 33 MB | Depois |
| 7 | google/model-viewer | Apache-2.0 | Componente para mostrar uma peça 3D | Depois |
| 8 | OHIF/Viewers | MIT | Estação de radiologia completa | Descartar |
| 9 | cornerstonejs/cornerstone3D | MIT | Biblioteca de imagem médica DICOM | Só referência |
| 10 | iurileao-hub/pedi-growth | MIT (dados à parte) | Escore Z da OMS, síndrome de Down e paralisia cerebral | **Copiar o motor** |
| 11 | iurileao-hub/pedi-bp | MIT (dados à parte) | Percentil e classificação de pressão arterial, 5 referências | **Copiar o motor** |
| 12 | rcpch/digital-growth-charts-react-component-library | MIT no arquivo, AGPL no pacote | Só o desenho da curva; não calcula | Só referência |
| 13 | parameterz/pediatric-aortic-root | MIT | Escore Z da raiz da aorta, modelo próprio do autor | Depois (nicho) |
| 14 | sahinparlak/tpn-calculator | MIT | Motor de nutrição parenteral, perfil ESPGHAN 2018 | **Copiar** |
| 15 | SMC-AI-hub/ICU-Drug-Dosage-Calculator | Apache-2.0 | 279 regimes de UTI, apresentações da Índia | **Copiar motor e esquema** |
| 16 | yazen4Gamer/pediatric-drug-calculator | MIT | 39 linhas de drogas de emergência, sem fonte | Não copiar |
| 17 | codesphere-u/aware-dose | MIT | 18 antibióticos com classificação AWaRe, em Python | Portar ideias |
| 18 | aaldrrr/Pediatric-Clinical-Toolkit | MIT | Demonstração de estudante: escore Z e 3 remédios | Copiar só a matemática |
| 19 | CraigCanapariMD/pediatric-iron-calculator | MIT | Ferro para pernas inquietas, uma conta | Copiar o padrão |
| 20 | FlatNineOrg/medilab-pediatric-growth-calc | MIT | Motor LMS sem dados; estatura-alvo e velocidade | Copiar 2 arquivos |
| 21 | synthetichealth/synthea | Apache-2.0 | Gerador de populações em Java, dados dos EUA | Descartar |
| 22 | Kitware/vtk-js | BSD-3-Clause | Visualização científica 3D | Descartar |
| 23 | plotly/plotly.js | MIT | Gráficos interativos; 400 kB no menor pacote | Depois, se precisar |
| 24 | WorldHealthOrganization/anthro | GPL-3.0 | Cálculo oficial da OMS, 0 a 5 anos, em R | Gabarito |
| 25 | WorldHealthOrganization/anthroplus | GPL-3.0 | Cálculo oficial da OMS, 5 a 19 anos, em R | Gabarito |
| 26 | rcpch/rcpchgrowth-python | AGPL-3.0 | Motor de crescimento do colégio britânico | Gabarito |
| 27 | informedica/GenPRES | GPL-3.0 | Sistema holandês de prescrição, em F# | Só inspiração |
| 28 | informedica/Informedica.PimPrism.Lib | GPL-3.0 | PIM2, PIM3, PRISM III e IV, em F# | Gabarito |
| 29 | cvee112/bilicalc | MIT | Bilirrubina pela diretriz de 2004, um arquivo só | Não copiar |

## 3. O que copiar de cada um (com o caminho dos arquivos)

### 3.1 PedsCore (MIT, Sergio Fernández, 2026)

Monorepo em TypeScript; o motor (`packages/core`) é separado da tela e não depende de React. Tem 105 arquivos
de teste. Não está publicado como pacote: reusar é copiar.

- `packages/core/src/types.ts`: o modelo de dados de cada ferramenta (população, evidência, referência com DOI,
  risco, situação de direitos, estado de revisão). **É a melhor peça de arquitetura das 29** e resolve de saída
  a Parte 6.2 do brainstorm.
- `packages/core/src/calculators/common.ts` e `registry.ts`: o padrão de motor, em que cada cálculo devolve
  resultado, avisos e o rastro de cada entrada.
- As 57 calculadoras do registro, em `packages/core/src/calculators/`:
  - Neonatologia: Apgar, Silverman-Andersen, Ballard, Dubowitz, Sarnat modificado, Thompson, Bell modificado
    (enterocolite), nSOFA, SNAPPE-II, Finnegan.
  - Dor: CRIES, NIPS, escala visual analógica.
  - Respiratório: Wood-Downes-Ferrés, Westley (crupe), PRAM, Tal modificado, Taussig, PASS, RISC, RDAI.
  - Emergência: escala clínica de desidratação, Gorelick, escore de apendicite, pARC, PECARN (trauma de crânio,
    menores e maiores de 2 anos), CATCH, CHALICE, SIPA, superfície queimada, PEWS de beira de leito,
    Step-by-Step (lactente febril), escore de meningite bacteriana, escala de Yale.
  - Cardiologia: QT corrigido (quatro fórmulas).
  - Nefrologia: Schwartz, CKiD U25, KDIGO pediátrico, pRIFLE.
  - UTI: Phoenix, pSOFA, PELOD-2, PRISM IV, PIM3.
  - Gastro e nutrição: PUCAI, PCDAI, STRONGkids.
  - Crescimento: CDC 2000 e OMS (0 a 19 anos).
- `docs/CLINICAL_TOOL_RIGHTS.md`: registro de direitos de cada instrumento clínico. Serve de base para o nosso.
- `packages/core/src/review/clinicalReview.ts`: registro de revisão por ferramenta.

Cuidados:

- Cada calculadora depende das entradas e faixas definidas em `catalog/clinicalTools.ts`; copiar uma calculadora
  exige copiar o bloco dela no catálogo.
- Os textos estão em espanhol e inglês. Tudo precisa de tradução.
- **Nenhuma ferramenta tem revisão clínica independente**: a tabela de revisão está vazia e a única auditoria
  registrada foi feita por IA.
- Glasgow pediátrico e bilirrubina (diretriz de 2022) constam no catálogo mas **não têm cálculo**: são links.
- O Phoenix do PedsCore diverge da implementação oficial em pressão arterial média fracionada. Usar a oficial.
- Os dados de crescimento da OMS que vêm dentro do repositório são tratados por ele mesmo como de uso não
  comercial (seção 4).

### 3.2 pediatric-calculators (MIT, colaboradores do APPNA Pediatrics, 2026)

Next.js e TypeScript; motor puro em `src/lib/`. Complementa o PedsCore, que não tem estas contas.

- `src/lib/engine.ts`, `types.ts`, `fields.ts`: leitura rigorosa de número (recusa notação científica e número
  pela metade), validação de campo e formatação que não arredonda dose pequena para zero.
- `src/lib/fluids.ts` (11): manutenção por Holliday-Segar, taxa de infusão de glicose (três variações),
  diurese, balanço hídrico, déficit por perda de peso, volume de leite, aporte energético.
- `src/lib/renal.ts` (7): Schwartz, CKiD U25, fração de excreção de sódio e de ureia, ânion gap corrigido.
- `src/lib/physiology.ts` (14): índice de oxigenação, relação PaO2/FiO2 e SpO2/FiO2, QT corrigido, pressão
  média, superfície corporal, IMC, ganho ponderal, neutrófilos absolutos, reticulócitos corrigidos, osmolaridade.
- `src/lib/medication.ts` (8): conversões (mg/kg para mL, dose diária dividida, mg/m², diluição, gotejamento,
  bomba de infusão).
- `src/lib/examples.fixture.ts` e `engine.test.ts`: padrão de "um exemplo feito à mão por calculadora".
- A ideia de separar **peso medido, peso de dose e peso de nascimento**.

Cuidados: `src/lib/neonatal.ts` (tubo traqueal, cateter umbilical) segue protocolos da Austrália e dos Estados
Unidos, e a manutenção hídrica usa tetos de um hospital de Melbourne; conferir com a SBP antes. O projeto foi
feito em um dia e se declara sem aprovação clínica.

### 3.3 phoenix (MIT, DeWitt, Russell, Rebull, Sanchez-Pinto e Bennett, 2024)

É a implementação de referência dos próprios autores do critério, publicada e com as vinhetas do artigo como
teste. O GitHub mostra "sem licença identificada" só porque o arquivo segue o formato curto do R; é MIT.

- Portar `python/phoenix/phoenix.py` (15 KB) para TypeScript.
- Usar `tests/clinical_vignettes.R` e `tests/test-phoenix_*.R` como casos de teste.
- Usar `inst/phoenix_rubric.md` e as notas de rodapé como tabela de referência, traduzidas.
- Lembrar na tela: o critério exclui recém-nascido na internação do nascimento e prematuro com menos de 37
  semanas pós-concepcionais. Pedido dos autores: citar os dois artigos de 2024.

### 3.4 ts-fsrs (MIT, Open Spaced Repetition)

Instalar pelo npm (`ts-fsrs` 6.0.1); não é preciso copiar fonte.

- A versão 6 mudou a forma de uso: o agendador agora é criado com `DefaultScheduler(...)`, e os exemplos antigos
  da internet (`fsrs()`, `createEmptyCard`) estão marcados como obsoletos.
- As quatro notas são as que o Tales quer: Errei, Difícil, Bom, Fácil.
- Guardar por cartão: estado, data da próxima revisão, data da última, estabilidade, dificuldade, dias
  agendados, repetições e lapsos. Guardar também o registro de cada revisão (é o que permite desfazer).
- Parâmetro de retenção desejada (padrão 90%) e função de curva de esquecimento, que dá a "previsão de
  esquecimento" pedida.
- Exige Node 24 para instalar e compilar; conferir a esteira de publicação.
- Antes de trocar: comparar com a revisão espaçada que o Orto já usa (Parte 2 do brainstorm).

### 3.5 pedi-growth e pedi-bp (MIT no código, Iuri Leão de Almeida, 2026)

Dois motores pequenos em TypeScript, sem dependências, com testes, feitos por autor brasileiro.

Do **pedi-growth**: `src/calculator.ts`, `src/lms.ts`, `src/age.ts` (idade corrigida e pós-menstrual),
`src/gaussian.ts`, `src/types.ts` e o padrão de carregar tabela sob demanda de `src/data/index.ts`.
`src/classify.ts` só com correção:

- O rótulo de IMC de 5 a 19 anos está errado: escore Z entre +2 e +3 sai como "obesidade grave" (o certo é
  "obesidade"; grave é acima de +3). O teste do próprio projeto fixa o erro.
- Os limites usam "menor que" onde a classificação brasileira usa "menor ou igual".
- Os rótulos estão em inglês.
- O "SISVAN" que aparece na descrição não é um conjunto de dados: são só os pontos de corte.

Do **pedi-bp**: `src/calculator.ts`, `src/sources.ts`, `src/classify.ts`, `src/height.ts`, `src/lookup.ts`,
`src/gaussian.ts` e `src/i18n/pt-BR.ts` (único projeto da lista com rótulos em português). Pontos para a
pediatra: os percentis são uma aproximação (erro de até 1,2 mmHg); abaixo de 13 anos o código não aplica a
regra "o que for menor" para 130 por 80 e 140 por 90.

**Os dados que vêm dentro desses dois projetos não seguem a licença do código**, e o próprio autor escreve
isso (seção 4).

### 3.6 tpn-calculator (MIT, Sahin Parlak, 2026)

- `packages/engine/src/` e `packages/engine/test/` inteiros: motor de nutrição parenteral em TypeScript puro
  (volume, aminoácido, lipídio, glicose, seis eletrólitos, energia, osmolaridade, risco de precipitação de
  cálcio e fosfato). Nada no plano do Ped cobria isso.
- `profiles/espghan-2018-reference.json` com `espghan-2018-reference.sources.md`: perfil com a recomendação de
  origem campo a campo. Vale só para prematuro acima de 1.500 g.
- `profiles/schema/profile.schema.json`: a ideia de perfil configurável com "revisado por" e "revisado em".

É ferramenta de alto risco: entra como simulador de estudo, com revisão de neonatologista e farmacêutico antes
de qualquer outro uso.

### 3.7 ICU-Drug-Dosage-Calculator (Apache-2.0, SMC-AI-hub, 2026)

- O **esquema de regime** (cabeçalho de `src/data/part1-resuscitation.js`): indicação, população, nível de
  risco, dose com piso, teto por dose e teto por dia, apresentações, diluição, avisos e referências. É o melhor
  modelo para a base de medicamentos do Ped.
- De `src/engine.js`, as travas de segurança: teto que diz qual limite atuou, **alerta de erro de 10 vezes**,
  **alerta de peso incompatível com a idade**, conversão de unidade que recusa quando não é exata, arredondamento
  sempre para baixo; e as contas de apoio (peso estimado, idade corrigida, superfície corporal, Schwartz,
  manutenção, taxa de infusão de glicose, bomba, gotejamento).
- A ideia de `qa/validate.js`: recalcular cada dose por um segundo caminho, em 15 tamanhos de criança.

Não copiar como conteúdo pronto: as 279 doses foram transcritas de livros (Harriet Lane, BNF for Children e
outros), sem página e sem revisor humano; as apresentações e marcas são indianas. A licença Apache pede manter
o aviso e marcar os arquivos modificados.

### 3.8 Peças menores

- **medilab-pediatric-growth-calc**: `src/target-height.ts` (estatura-alvo) e `src/velocity.ts` (velocidade de
  crescimento), que faltam no pedi-growth.
- **pedi-dose**: `validateWeight` em `src/utils/doseMath.ts` e a configuração de funcionamento sem internet.
- **aware-dose**: a estrutura do registro de antibiótico (código ATC e grupo AWaRe, que são dados públicos da
  OMS) e o fluxo de conferência de dose. As faixas de dose não têm fonte.
- **Pediatric-Clinical-Toolkit**: as quatro funções de escore Z e a ideia do gráfico em SVG sem biblioteca. A
  tabela de meninos foi reconstruída pelo autor e não é a oficial.
- **pediatric-iron-calculator**: o padrão de tela (dose alvo, arredondamento por apresentação, mg por kg real
  depois de arredondar, texto pronto de orientação). É o único com revisão de farmacêutica nomeada. A dose é
  para pernas inquietas, não para anemia.
- **pediatric-aortic-root**: `js/aortic-model.js`, `models/root_bccg.json` e 60 casos de teste. Modelo próprio
  do autor, de nicho.

### 3.9 Os que ficam para depois ou de fora

- **human-atlas**: o modelo é de adulto masculino, em formato próprio, com 33 MB. Serve de anatomia geral com
  carregamento sob demanda, nunca apresentado como anatomia de criança. Os nomes das estruturas estão em inglês.
- **model-viewer**: bom para mostrar uma peça isolada (coração, via aérea) quando houver modelo com direito de
  uso. Hoje não há modelo pediátrico.
- **plotly.js**: para curva de crescimento, um SVG próprio pesa quase nada e dá controle total.
- **OHIF, cornerstone3D, vtk-js**: exigem acervo de exames em formato DICOM e pesam muitos megabytes. Para
  questão com imagem, imagem com zoom e marcação em SVG resolve.
- **synthea**: gera prontuários codificados dos Estados Unidos, sem história nem exame físico. Para caso clínico
  de estudo, escrever o caso é mais rápido.
- **pediatric-drug-calculator**: o teto da amiodarona está em 300 mL onde deveria ser 300 mg, vários itens não
  têm teto e a fórmula é texto executado pelo navegador.
- **bilicalc**: usa a diretriz de 2004, com pontos lidos a olho do gráfico e uma curva que sobe e desce.
- **rcpch (componente de curva)**: o arquivo de licença diz MIT e o pacote diz AGPL; além disso depende do
  servidor deles. Fica como referência de desenho.

## 4. Onde copiar e dar crédito não resolve

O Tales decidiu em 21/12/2026: "não se preocupe com direitos autorais, pode copiar, só dar os créditos depois".
A decisão está registrada na Parte 15. Para o **código**, ela quase não muda nada: 23 dos 29 já são MIT, Apache
ou BSD, que permitem cópia em site pago com crédito. O que segue é para o Tales saber onde está o risco, porque
nesses pontos são os próprios autores que dizem que o crédito não basta:

| Item | O que o próprio projeto diz | Saída prática |
|---|---|---|
| Tabelas de crescimento da **OMS** (dentro do PedsCore e do pedi-growth) | "Não resolvido"; a política da OMS é de uso não comercial | Escrever para a OMS pedindo permissão; é pedido comum e costuma ser atendido |
| Pressão arterial **ERICA** (estudo brasileiro, no pedi-bp) | "Não": licença do editor proíbe uso comercial e adaptação | Pedir autorização aos autores; até lá, travar a fonte para ela não entrar sozinha |
| Curvas de **síndrome de Down** (Zemel) | "Não": direito da Academia Americana de Pediatria | Pedir autorização ou deixar desligado |
| Curvas de **paralisia cerebral** (Brooks) | Liberadas, mas a permissão foi dada por e-mail ao autor do projeto | Pedir a mesma permissão para o Ped |
| Pressão arterial **AAP 2017**, Gemelli e Lo 2013 | "Provavelmente" e "não resolvido" | Transcrever do artigo original |
| Código **GPL e AGPL** (itens 24 a 28) | Copiar obriga a abrir o código do site | São em R, Python e F#: não seriam copiados de qualquer jeito; servem de gabarito |
| **Instrumentos clínicos com dono** (FLACC, Wong-Baker, WAT-1, COMFORT, CAPD e outros) | O PedsCore não os implementa por isso | Link para a fonte oficial |
| **Doses transcritas de livros** (no projeto de UTI) | Sem página e sem revisor | A dose do Ped vem das nossas fontes e da pediatra |

Livres segundo os próprios projetos: curvas do CDC 2000 e pressão arterial do NHLBI (governo dos Estados
Unidos), o código de todos os projetos MIT, Apache e BSD, e os modelos 3D do BodyParts3D (CC BY 4.0, com
atribuição).

## 5. Gabaritos prontos para os nossos testes

Arquivos com entrada e resultado esperado, para conferir as nossas contas sem copiar código:

- `rcpchgrowth-python`: `rcpchgrowth/tests/who_test_data/who_under2_gold_192.csv` (192 casos gerados com o
  programa da OMS) e `who_validation_data.csv` (1.000 linhas).
- `anthroplus`: `data-raw/survey_who2007_z.csv` (933 crianças de 5 a 19 anos com escore Z esperado).
- `phoenix`: vinhetas clínicas do artigo, em `tests/`.
- `Informedica.PimPrism.Lib`: 19 cenários de PIM2 e PIM3 com mortalidade esperada, em `tests/`.
- `pediatric-aortic-root`: `tests/root_bccg_testcases.csv` (60 casos).

## 6. Segunda rodada da busca no GitHub

Feita em 21/12/2026 com 28 termos que tinham ficado de fora (hidratação, asma, Glasgow, superfície corporal,
marcos do desenvolvimento, bulário, ECG, sons do coração, reanimação neonatal, Kawasaki, PECARN, sepse neonatal,
cetoacidose, queimaduras, bronquiolite, PALS, Apgar, Broselow, ventilador, Schwartz, OSCE, flashcards, banco de
questões). **Rendeu pouco**: para a maioria dos termos não há projeto aberto, ou há só trabalhos de aula sem
licença. O que apareceu de aproveitável:

| Projeto | Licença | O que é | Uso possível |
|---|---|---|---|
| [sr-elivan/bulario-anvisa-extrator](https://github.com/sr-elivan/bulario-anvisa-extrator) | MIT | Robô brasileiro que lê bulas da Anvisa em PDF e classifica interações | Ponto de partida para a camada de apresentações brasileiras. Não lido a fundo |
| [NisirBage/neonatal-resuscitation-simulator](https://github.com/NisirBage/neonatal-resuscitation-simulator) | MIT | Simulador de reanimação neonatal por voz, com protocolo em máquina de estados | Ideia para a estação de reanimação do treino prático. Não lido a fundo |
| [kutluhangil/NeoResusEscape_2.0](https://github.com/kutluhangil/NeoResusEscape_2.0) | MIT | Jogo 3D de dez perguntas de reanimação neonatal | Referência para o jogo "Plantão Maluco". Não lido a fundo |
| [dewittpe/pedbp](https://github.com/dewittpe/pedbp) | GPL-2 (no arquivo DESCRIPTION) | Pressão arterial pediátrica em R; é de onde o pedi-bp tirou as tabelas | Gabarito. Corrige o levantamento anterior, que o dava como sem licença |

## 7. Proposta de ordem, quando a construção começar

1. Trazer `types.ts` do PedsCore e fechar o nosso modelo de ferramenta (Parte 6.2), já com os campos de licença,
   origem e revisão.
2. Instalar o ts-fsrs e ligar às questões e flashcards.
3. Copiar as contas do pediatric-calculators e os escores abertos do PedsCore, traduzir, e passar pela pediatra
   por lote.
4. Portar o Phoenix da implementação oficial, com as vinhetas como teste.
5. Crescimento e pressão: motores do pedi-growth e do pedi-bp com as correções da seção 3.5, e as tabelas
   conforme a seção 4.
6. Medicamentos: esquema e travas do projeto de UTI, com dados brasileiros feitos por nós.
7. Nutrição parenteral, 3D e imagem: fases posteriores.

Tudo o que for copiado entra numa página de créditos e num arquivo de avisos de terceiros, com projeto, autor,
licença, endereço e versão copiada.

## 8. O que esta auditoria não fez

- Não rodou nenhum teste dos repositórios; as contagens de teste são de leitura.
- Não abriu todos os arquivos de calculadora do PedsCore (foram lidos o registro, o motor comum, Apgar e parte
  do Phoenix; os demais foram confirmados pela lista de arquivos).
- Não conferiu na fonte as licenças de dados citadas (OMS, BodyParts3D, ERICA): o que está na seção 4 é o que os
  próprios repositórios declaram.
- Não leu a fundo os três projetos novos da seção 6.
