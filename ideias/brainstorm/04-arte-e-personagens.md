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
