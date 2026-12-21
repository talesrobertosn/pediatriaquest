# Ped Questões: código aberto que já existe e pode agregar (levantamento de 21/12/2026)

Pedido do Tales em 21/12/2026: buscar no GitHub coisas prontas de pediatria (calculadoras de medicamentos,
classificações, 3D, o que agregar) para copiar dando os créditos. Este arquivo é o levantamento. **Nada foi
copiado para o repositório**; é só a lista, com a licença de cada projeto conferida no GitHub em 21/12/2026.

## 1. Antes de copiar: dar crédito nem sempre basta

A licença de cada projeto é que diz o que pode. São quatro situações:

| Situação | Exemplos | Pode copiar? | O que exige |
|---|---|---|---|
| **Licença permissiva** | MIT, BSD, ISC, Apache-2.0 | **Sim**, inclusive em site pago | Manter o aviso de direito autoral e o texto da licença; crédito na página "Sobre" |
| **Licença recíproca** | GPL-3.0, AGPL-3.0 | Só se o código do Ped também for aberto na mesma licença | AGPL vale até para site na internet: copiar um pedaço obriga a abrir o código do site inteiro. Proposta: **não copiar**; usar só para conferir resultado |
| **Sem licença** | repositório público sem arquivo de licença | **Não**. Público não é livre: todos os direitos são do autor | Pedir autorização por escrito ao autor; sem ela, só serve de inspiração |
| **Licença própria ou mista** | Z-Anatomy, modelos 3D, bases de imagem | Depende de cada arquivo | Ler a licença; muitas proíbem uso comercial ou exigem que o derivado seja aberto |

Três cuidados a mais:

- **Dado é diferente de código.** As tabelas da OMS, do CDC, do INTERGROWTH-21st e de Fenton têm termos de uso
  próprios, separados da licença do programa que as usa. Conferir na fonte original.
- **Dose de outro país não vale aqui.** Calculadoras da Nova Zelândia, do Reino Unido ou dos Estados Unidos usam
  apresentações, concentrações e limites de lá. Do projeto alheio aproveita-se a estrutura e os testes; a dose
  vem das fontes do Ped e passa pela pediatra (Parte 6 e Parte 7.5).
- **Código copiado não dispensa revisão.** Vários desses projetos avisam que ainda não têm aprovação clínica.
  Toda fórmula copiada entra com os testes-gabarito da pediatra, como qualquer outra.

## 2. Os que mais valem a pena (licença permissiva, dá para copiar com crédito)

| Projeto | Licença | O que é | Como agrega ao Ped |
|---|---|---|---|
| [sferurek/PedsCore](https://github.com/sferurek/PedsCore) | MIT | Ferramentas clínicas de pediatria e neonatologia em TypeScript, com rastreio de evidência, controle de direitos de reuso e fluxo de revisão clínica; bilíngue (inglês e espanhol); ativo em 12/2026 | **O mais parecido com a Parte 6.** Modelo de como registrar fonte, validade e revisão de cada calculadora; fórmulas e testes reaproveitáveis |
| [ssk185-ux/pediatric-calculators](https://github.com/ssk185-ux/pediatric-calculators) | MIT | 45 calculadoras pediátricas e neonatais (tubo traqueal, cateter umbilical, infusões, taxa de infusão de glicose, volumes, rim, índices respiratórios), site estático em Next.js, sem conta e sem dado de paciente | Mesmo desenho do Ped (sem login, nada sai do aparelho). Boa base para o Lote 1 e para a lista de avisos ao lado do resultado |
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | MIT | Algoritmo de revisão espaçada FSRS em TypeScript; mais de 900 estrelas; muito ativo | Motor pronto para a revisão e os flashcards. Comparar com o que o Orto usa hoje antes de trocar |
| [rcpch/digital-growth-charts-react-component-library](https://github.com/rcpch/digital-growth-charts-react-component-library) | MIT | Componente React de curvas de crescimento do colégio de pediatria do Reino Unido | Desenho da curva (zoom, pontos, idade corrigida). **Atenção:** ele mostra dados que vêm de um servidor em AGPL; o cálculo teria de ser nosso |
| [fkleon/child-growth-charts](https://github.com/fkleon/child-growth-charts) | ISC | Curvas digitais da OMS em TypeScript | Alternativa leve para a tela de curvas |
| [GlobalStrategies/jsgrowup](https://github.com/GlobalStrategies/jsgrowup) | BSD-3-Clause | Escore Z de peso, estatura, IMC e perímetro cefálico pelas tabelas da OMS e do CDC, em JavaScript (tradução do pygrowup) | Cálculo de escore Z no navegador, sem servidor. Parado desde 2023: conferir os resultados |
| [deyvidmathias/PediaMetric](https://github.com/deyvidmathias/PediaMetric) | MIT | Site brasileiro de avaliação antropométrica pela OMS, em TypeScript | Já em português e com a nossa nomenclatura de classificação nutricional |
| [breudes/calendario-vacinal-brasileiro-2026](https://github.com/breudes/calendario-vacinal-brasileiro-2026) | MIT | Calendário vacinal brasileiro de 2026 passado de PDF para planilha e CSV | Ponto de partida do calendário vacinal em dado estruturado. Conferir linha a linha com o PNI e a SBP |
| [mguibtech/bebecare](https://github.com/mguibtech/bebecare) | MIT | Aplicativo de bebê com calendário do PNI, marcos e remédios | Estrutura de dados do calendário e dos marcos do desenvolvimento |
| [explain-labs/explain-engine](https://github.com/explain-labs/explain-engine) | MIT | Simulador de fisiologia cardiorrespiratória neonatal e adulta que roda no navegador | **Ideia nova:** casos interativos de UTI neonatal (mexer no ventilador e ver a gasometria mudar). Fase 2 ou 3 |
| [u9401066/medical-calc-mcp](https://github.com/u9401066/medical-calc-mcp) | Apache-2.0 | 121 calculadoras médicas validadas, com referência de cada fórmula, em Python | Conferir fórmulas e referências (Glasgow, superfície corporal, função renal). A maioria é de adulto |
| [paulish/medcalc](https://github.com/paulish/medcalc) e [computerdude11111/medical-calculator-formulas](https://github.com/computerdude11111/medical-calculator-formulas) | MIT | Fórmulas e escores gerais em TypeScript | Reaproveitar funções pequenas e testes |

## 3. Bons, mas a licença não deixa copiar para um site pago e fechado

| Projeto | Licença | O que é | O que dá para fazer |
|---|---|---|---|
| [rcpch/rcpchgrowth-python](https://github.com/rcpch/rcpchgrowth-python) e [rcpch/digital-growth-charts-server](https://github.com/rcpch/digital-growth-charts-server) | AGPL-3.0 | Cálculo de crescimento de referência (OMS, UK90, Turner, Down) | Usar como **gabarito externo**: rodar à parte e comparar com o nosso resultado. Não copiar código |
| [karimnasiff/pediascores-growth](https://github.com/karimnasiff/pediascores-growth) | GPL-3.0 | Escore Z da OMS (0 a 19 anos) e INTERGROWTH-21st em TypeScript | Mesmo uso: conferência. Ou pedir ao autor uma licença permissiva |
| [ropensci/gigs](https://github.com/ropensci/gigs) | GPL-3.0 | INTERGROWTH-21st e OMS em R, revisado por pares | Gabarito para as curvas do prematuro |
| [radioxoma/heval](https://github.com/radioxoma/heval) | GPL-3.0 | Calculadora de terapia intensiva | Referência de quais contas uma UTI usa |
| [ohtf/clincalc](https://github.com/ohtf/clincalc) | AGPL-3.0 | Calculadoras clínicas em linha de comando | Conferência de resultado |

## 4. Bons, mas sem licença (só com autorização do autor)

| Projeto | O que é | Observação |
|---|---|---|
| [jeremy-steinberg/Paediatric-Dosing](https://github.com/jeremy-steinberg/Paediatric-Dosing) | Calculadora de dose por peso: escolhe o remédio, digita o peso, sai a dose em mg e em mL | O autor escreve que autoriza uso **não comercial** mediante contato. O Ped é pago: precisa de autorização específica. Doses do formulário da Nova Zelândia. É o melhor modelo de tela de dose que apareceu |
| [dewittpe/pedbp](https://github.com/dewittpe/pedbp) | Percentis de pressão arterial por idade e estatura (pacote de R, publicado no CRAN) | Conferido depois: o arquivo DESCRIPTION declara GPL-2. Passa para o grupo de gabarito de teste |
| [annaluizafistarol/BaymaxVital](https://github.com/annaluizafistarol/BaymaxVital) | Projeto brasileiro em React para medir dor em criança com escala de faces | A escala de faces Wong-Baker também tem direito autoral próprio e exige licença da fundação |
| [Mountex/fenton_data](https://github.com/Mountex/fenton_data) | Dados das curvas de Fenton de 2025 | Os dados são dos autores das curvas; conferir os termos na fonte |
| [chvanlennep/dotkid-web](https://github.com/chvanlennep/dotkid-web) | Calculadora pediátrica e neonatal do Reino Unido | Parado desde 2021 |
| [dmr001/biligram-3](https://github.com/dmr001/biligram-3) | Nomograma de bilirrubina ligado a prontuário | Parado desde 2021; anterior à diretriz de 2022 |
| [tgh-apil/TorontoHeartAtlas](https://github.com/tgh-apil/TorontoHeartAtlas) | Modelos 3D de coração feitos a partir de tomografia | Corações de adulto; serve de exemplo de visualizador |

## 5. Coisas em 3D

| Projeto | Licença | O que é | Observação |
|---|---|---|---|
| [LluisV/Z-Anatomy](https://github.com/LluisV/Z-Anatomy) | própria (ler o arquivo) | Atlas 3D do corpo humano, mais de 400 estrelas, feito em Unity | O atlas se apoia em modelos de licença recíproca (derivado tem de ser aberto e creditado). Conferir antes de qualquer uso |
| [MervinR07/open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) | própria (ler o arquivo) | Anatomia 3D para a web em glTF (pele, esqueleto, músculos, órgãos, vasos) | Já no formato que o navegador abre. Modelo adulto |

O que a busca mostrou: **quase não existe 3D pediátrico aberto**. Os atlas são de adulto. Onde o 3D mais ajudaria
no Ped (cardiopatias congênitas, via aérea do lactente, manobras de reanimação neonatal, fontanelas e suturas)
não apareceu nada pronto e livre. Proposta: tratar 3D como oportunidade de fase posterior e, se entrar, encomendar
ou modelar o que for nosso, no estilo da Turma.

## 6. Fora do GitHub: acervos abertos que valem conferir

**Não conferidos nesta sessão.** São de conhecimento geral; licença e endereço precisam ser confirmados na fonte
antes de qualquer uso.

- **Sons do coração de criança:** base CirCor DigiScope, gravada em crianças no Brasil, publicada na PhysioNet.
  Abriria questões com som de sopro.
- **Sons respiratórios de criança:** base SPRSound (sibilos, estertores).
- **Radiografia de tórax pediátrica:** base de pneumonia de Kermany e colaboradores; base VinDr-PedCXR.
- **Radiografia de punho pediátrico com fratura:** base GRAZPEDWRI-DX (ponte com o Orto).
- **Ilustração médica:** Servier Medical Art e Bioicons, para esquemas dos resumos. A arte da Turma continua
  sendo só nossa.
- **Marcos do desenvolvimento e curvas:** materiais do CDC (governo dos Estados Unidos, em geral domínio
  público) e tabelas da OMS (termos próprios).
- **Calendário de vacinação em regras de computador:** dados de apoio do CDC para sistemas de vacinação, como
  modelo de estrutura; o conteúdo do Ped segue o PNI e a SBP.

## 7. Proposta de como usar

1. **Página de créditos** no site ("Sobre", seção "Código aberto que usamos"), com projeto, autor, licença e
   endereço. Um arquivo `CREDITOS.md` no repositório do código guarda a mesma lista e os textos das licenças.
2. **Regra para os agentes:** só entra código de licença permissiva (MIT, BSD, ISC, Apache-2.0). Licença
   recíproca e projeto sem licença não entram; servem de referência e de gabarito de teste.
3. **Primeiro passo quando a construção começar:** ler a fundo o PedsCore e o pediatric-calculators e montar uma
   tabela cruzando as calculadoras deles com as 54 da Parte 6, para saber quais já têm fórmula e teste prontos.
4. **Pedidos de autorização** que valem a pena: Paediatric-Dosing (modelo de tela de dose) e
   pediascores-growth (licença permissiva para o cálculo do INTERGROWTH).

## Como a busca foi feita

Busca de repositórios do GitHub em 21/12/2026, cerca de 60 termos em português e inglês (calculadora pediátrica,
dose, curvas de crescimento, bilirrubina, neonatal, emergência, vacinas, escores, anatomia 3D, coração
congênito). A maior parte do que aparece são projetos pequenos, de uma pessoa, sem licença e sem revisão. A
busca parou no limite de consultas do GitHub antes de cobrir alguns termos (hidratação, escores de asma, Glasgow,
superfície corporal, marcos do desenvolvimento, bulário). A segunda rodada foi feita no mesmo dia e está na
seção 6 de `AUDITORIA-REPOSITORIOS.md`, junto com a auditoria dos 29 repositórios indicados pelo Tales.
