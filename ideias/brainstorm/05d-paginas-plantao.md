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
