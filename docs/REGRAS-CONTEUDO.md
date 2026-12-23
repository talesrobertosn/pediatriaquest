# Regras de conteúdo do Ped Questões: a página única

Fonte única das regras de comentário, Ped Questões Simulados e resumo. Vem do Orto Questões
(`~/ortoquestoes/docs/REGRAS-CONTEUDO.md`, que continua sendo a referência quando faltar algo aqui) e das
orientações do Tales de 22/12/2026. Orientação nova do Tales sobre conteúdo entra aqui, com a data.

## 0. O fluxo (Tales, 22/12/2026)

A ordem é sempre **do assunto que mais cai para o que menos cai** (contagem das questões do TEP por subtema, em
`public/provas/temas.json`). Em cada assunto, nesta sequência:

1. **Comentar as questões** do assunto, cada comentário uma miniaula, citando livro e capítulo.
2. **Criar os Ped Questões Simulados** do assunto: questões autorais baseadas no que já caiu (gêmeas e
   parecidas). Cada uma diz por que foi criada ("no TEP de tal ano caiu tal coisa") e cita o livro.
3. **Colocar no site** (comentários e simulados).
4. **Escrever o resumo** do assunto, na estrutura dos resumos do Orto, ligado às questões e aos simulados.

Só depois disso passa-se ao assunto seguinte.

## 0.1. Orientações de 23/12/2026 (prevalecem sobre o resto)

- Todo comentário é miniaula, também nos Ped Questões Simulados, no nível dos OrtoQuestões Simulados. Comentário de
  três parágrafos não vale e é refeito.
- Livro com moderação: em geral uma etiqueta por parágrafo, sem narrar o livro a cada frase. Sempre que possível,
  mais de um livro, comparados quando divergem.
- O resumo ensina o tema a partir das questões. Resumo curto não vale: 25 a 45 mil caracteres.
- Todas as provas que temos ficam no site, comentadas.
- Comentário, simulado e resumo são escritos só pelo Claude, nunca pelo Codex.
- Leitura do resumo: coluna larga, letra de 19 a 20 px, entrelinha normal, texto justificado, em rolagem.

## 1. A regra de ouro: explicar para um R1

Todo comentário e todo resumo é escrito como quem explica para um residente do primeiro ano de pediatria.

- Cada termo técnico, epônimo, sigla e classificação é apresentado na primeira vez (o que é, para que serve).
- Cada fato vem com o porquê (fisiopatologia, mecanismo, fundamento ético ou legal) e o sentido clínico (o que
  muda no exame, na conduta, na prova).
- Ordem lógica, do básico ao detalhe. A citação entra dentro da explicação, não no lugar dela, e é trabalhada:
  o que quer dizer e por que é assim. Nunca citação empilhada.
- Teste final: um R1 que nunca viu o assunto consegue explicar de volta depois de ler?

## 2. Comentário de questão (miniaula)

Campos (origem em `../conteudo-ped/claude/comentarios/tep-<ano>.json`, chave `<ano>-<numero>`):

| Campo | O que traz |
|---|---|
| `conceito` | A aula. Introdução quando o assunto não é trivial; subtítulos `### ` em frase natural; tabela quando compara de fato. Não cita alternativa por letra. |
| `correta` | Começa com `**X: texto da alternativa.**` e explica por que é a resposta, com a fonte. |
| `incorretas` | Uma entrada por letra errada. Cada uma começa com `**texto curto da alternativa**` e dá o motivo próprio: o que diz, quando seria verdadeira, por que não serve aqui. |
| `alerta` | Só quando o gabarito oficial diverge da norma ou diretriz atual, ou quando a regra mudou desde a prova. O aluno vê em destaque. |
| `referencias` | Lista de `{livro, edicao, capitulo, pagina}` do que foi lido. |
| `geradoEm`, `conferido` | Data (AAAA-MM-DD) e `false` até a pediatra revisar. |
| `pendencias`, `paginasLidas` | Internos, nunca publicados: o que faltou de fonte e as folhas lidas. |

- **Tamanho pela importância**, sem meta de caracteres: fato seco 0,8 a 2 mil; conceito com pegadinha 2 a 3 mil;
  mecanismo 3 a 5 mil; conduta, caso clínico ou questão-chave 4 a 8 mil.
- **Nada copiado**: nenhum parágrafo repetido entre questões; nunca copiar o comentário da SBP.
- **"> Na prova:"** só quando houver uma frase de memória que valha.
- **Ponte para o resumo** quando ele existir: "isso está no resumo de X, seção Y".
- **Gabarito oficial não se troca.** Divergência vai para o `alerta`. Nunca ensinar algo falso para defender o
  gabarito. Questão sem gabarito oficial fica sem comentário até haver regra para o gabarito provável.
- **Pediatria muda** (vacinas, icterícia, bronquiolite, normas do CFM). Prova antiga é comentada com a regra de
  hoje, dizendo no `alerta` o que valia na época quando isso mudar a resposta.

### Nível do comentário (Tales, 22/12/2026, depois de achar fraca a primeira versão)

- **Ler o livro de verdade:** o capítulo inteiro que a questão toca, antes de escrever. Cada fato vem com o lugar
  do livro na própria frase: seção, capítulo, parte e **página, quando convém**.
- **Credibilidade:** o número do artigo, a lista inteira, o passo a passo, o nome do órgão. Nada de "o Tratado
  recomenda" sem dizer onde. Quando o livro discorda da banca, explicar o raciocínio dos dois.
- **Explicação de verdade para um R1 de pediatria:** usar o termo técnico, apresentá-lo e dar o porquê.
- **Interativo e gostoso de ler:** uma pergunta para o leitor responder antes, um "mude um dado do caso", um
  contraste que surpreende. Sem molde: cada comentário abre de um jeito.
- **Etiqueta de fonte** (`[[Tratado SBP, 6ª ed., vol. 1, cap. 5, p. 43]]`; nas seguintes do mesmo livro,
  `[[cap. 5, p. 44]]`): toda citação de livro ou norma vai nela, no fim da frase que sustenta. O site desenha uma
  etiqueta sempre igual, na cor pêssego do Ped, para o olho reconhecer e pular. Nunca a citação solta entre parênteses.
- **Trecho do livro ao pé da letra** (Tales, 22/12/2026: "vejo isso como muito valor"): quando a letra do livro
  decide ou diz melhor, citar a frase entre aspas num quadro próprio, `> **No livro:** "frase curta." [[cap. 5, p. 45]]`.
  Uma ou duas por comentário, de uma a três linhas; sem obrigação, só onde vale.
- **Figura do livro** no ponto do texto em que ela ajuda, numa linha só:
  `![Fonte: livro, edição, capítulo, Fig. N, p. X. O que olhar.](figuras/<area>/<arquivo>.jpeg)`.
- **Marca-texto** (`==trecho==`) nas duas a oito frases que o aluno precisa levar: a regra, o número, a exceção.
  Marcar pouco; se tudo está marcado, nada está.
- **Cada alternativa é um parágrafo** (em geral 500 a 900 caracteres): o que afirma, o que a derruba, quando seria
  a certa e por que o aluno cai nela.
- Fecho "> **Na prova:**" quando houver regra de bolso, e a ponte para o resumo.
- Modelo: TEP 2021, questão 17, em `public/provas/comentarios/tep-2021.json`.

## 3. Ped Questões Simulados

Questões autorais por engenharia reversa das provas, como os OrtoQuestões Simulados
(`~/ortoquestoes/docs/padrao-questoes-simulado-teot-taro.md`).

- **Antes de escrever, ler todas as questões oficiais do assunto** e anotar: o que a banca repete, o nível, o
  formato (número de alternativas, tamanho, caso clínico ou frase direta).
- Cada questão nasce de **um fato do livro que a banca cobraria**, na forma em que a prova cobra. Pode ser gêmea
  (mesmo fato, outro caso) ou parecida (o fato vizinho que a banca ainda não perguntou).
- Formato do TEP atual: quatro alternativas (A a D), caso clínico curto com idade quando a prova usa, distratores
  plausíveis e verdadeiros em outro contexto, gabarito distribuído sem padrão.
- **Nada de enunciado ou alternativa copiados**: 7 palavras seguidas iguais às de uma prova é cópia.
- O comentário segue a seção 2 e termina com a seção **"### Por que esta questão foi criada"**, que diz a prova e
  o ano em que o fato caiu (por exemplo "o TEP de 2018, questão 3, cobrou...") e o que esta questão acrescenta.
- Toda questão cita o livro, como qualquer comentário.

## 4. Resumo (igual ao do Orto)

Resumo é aula, não resumo: cada seção explica como uma miniaula, com o texto mais autoral possível. Estrutura
dos resumos do Orto (`~/oq-pub/conteudo/biblioteca/<id>.md`), que o Ped segue:

- **Abertura "Como ler este resumo"**: de que livro e capítulos ele vem, a ideia que organiza o assunto e como a
  banca cobra (quantas questões, em que provas, em que blocos), fechando com um "> **Na prova:**".
- **Seções** na ordem lógica do assunto, cada uma marcada pelo que ela é para a prova: `confirmado` (tem questão
  de prova oficial ligada), `clinico` ou `fundamento`.
- **Tabela** quando compara de fato, sempre com a fonte no título. Gráfico do livro vira tabela.
- **Bloco de questões** ao fim de cada ponto cobrado, com três linhas: `conceito` (o fato em uma frase), `como`
  (como a prova perguntou, com prova e ano) e `armadilha` (o que as alternativas erradas fazem). Questão de prova
  é ligada como relacionada; Ped Simulado, como treino. Todas as questões do assunto ficam ligadas na seção certa.
- **Figura** só quando necessária (seção 5).
- Tamanho: 45 mil caracteres ou mais, sem seção-enchimento.
- Resumo existente não perde ligação de questão ao ser revisto.

Publicação em `scripts/resumos/` (um `<id>.json` por resumo em `../conteudo-ped/claude/resumos/`).

## 5. Figuras dos livros (Tales, 22/12/2026: comentários e resumos levam imagem, no padrão do Orto)

- **Critério do Orto (Tales, 08/12/2026):** a figura entra quando, sem ela, o aluno erra ou não entende o ponto que
  a questão ou a seção cobra: sinal de imagem que só se reconhece vendo, lesão de pele, radiografia,
  eletrocardiograma, curva de crescimento, classificação desenhada, técnica (pega da mama, manobra, punção),
  algoritmo. Não entra a que só ilustra ou repete o texto, nem em pergunta de número, epidemiologia, conduta em
  lista, norma ética. Uma questão sem figura, por bom motivo, é resultado tão bom quanto uma com figura.
- **Recorte da figura do livro, nunca gerada nem redesenhada.** Reusar antes de recortar. Sem a legenda original
  nem texto de outra figura; largura final entre 600 e 1600 px.
- **Legenda:** "Fonte: <livro>, <edição> (<ano>), <capítulo>, Fig. ou Quadro N. <o que a figura mostra, em uma ou
  duas frases nossas>".
- **O texto diz o que olhar na figura**, no ponto da explicação em que ela entra.
- Comentário: a figura entra no próprio texto (0 a 2 por questão), na linha `![Fonte: ...](figuras/<area>/<arquivo>.jpeg)`;
  o publicador recusa figura fora de `figuras/` ou com legenda que não comece por "Fonte:".
- **Nunca foto com rosto nem dado de paciente** (conferir nome, data e hora nos cantos de radiografias).
- Cada decisão é registrada com o motivo (`id`, sim ou não, figura, motivo).
- **Onde ficam (Tales, 22/12/2026: "pode ir subindo tudo no público"):** os recortes usados no site entram no
  repositório, em `public/figuras/<area>/<livro>-<capitulo>-<figura>.jpeg`, sempre com a legenda de fonte. Só o
  recorte usado entra; o livro inteiro, a prova original e o texto extraído continuam fora do git.

## 6. Fontes e citação

- Os livros ficam em `~/PedQuestoes/Biblioteca/livros/` e se consultam com `python3 scripts/livros/livros.py`
  (`lista`, `sumario`, `buscar`, `ler`).
- Cita-se livro, edição, capítulo, a parte lida e a página (Tales, 22/12/2026). **O Tratado de Pediatria da SBP,
  6ª ed., é edição digital sem número impresso na página**: nele a página citada é a da edição digital que está
  na Biblioteca (a mesma que `livros.py ler` mostra), escrita só como "p. 43" no texto e "43 a 46 da edição
  digital" nas referências. Livro com página impressa leva a impressa. Nunca inventar página.
- Norma citada (artigo do Código de Ética Médica, do ECA, resolução do CFM) só com o número e o texto conferidos
  no livro ou na própria norma lida. Estudo citado só se estiver nas referências do capítulo.
- Fato sem fonte lida sai do texto ou vira pendência. Nenhuma dose, limite ou referência inventados.

## 7. Nunca

- Travessão, itálico ou emoji no texto do site. Epônimos e classificações em MAIÚSCULAS.
- Escrever que o livro é PDF, "folha", "página do PDF" ou "sem página impressa" no texto que o aluno lê.
- Livros, provas originais e a pasta `conteudo-ped` no git.
- Dado de paciente, nem em exemplo.

## 8. Publicar

```
node scripts/comentarios/publicar.mjs     comentários para public/provas/comentarios/
node scripts/resumos/publicar.mjs         resumos para public/biblioteca-tep.json
npm test
```

Tudo sai com `conferido: false` até a revisão da pediatra.
