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

## 4. Resumo

Igual ao do Orto: resumo é aula, cada seção explica como uma miniaula; abre dizendo como a banca cobra o assunto
(quantas questões, em que blocos); traz "> Na prova:" nos pontos de memória; liga cada seção às questões e aos
simulados que ela explica (`ligacoes`); lista as referências lidas. Formato e publicação em
`scripts/resumos/` (um `<id>.json` por resumo em `../conteudo-ped/claude/resumos/`).

## 5. Fontes e citação

- Os livros ficam em `~/PedQuestoes/Biblioteca/livros/` e se consultam com `python3 scripts/livros/livros.py`
  (`lista`, `sumario`, `buscar`, `ler`).
- Cita-se livro, edição, capítulo e a parte lida. **O Tratado de Pediatria da SBP, 6ª ed., é edição digital sem
  página impressa**: nele a citação é volume, seção, capítulo e título da parte (e o número do quadro ou da
  tabela, quando houver). Livro com página impressa leva a página. Nunca inventar página.
- Norma citada (artigo do Código de Ética Médica, do ECA, resolução do CFM) só com o número e o texto conferidos
  no livro ou na própria norma lida. Estudo citado só se estiver nas referências do capítulo.
- Fato sem fonte lida sai do texto ou vira pendência. Nenhuma dose, limite ou referência inventados.

## 6. Nunca

- Travessão, itálico ou emoji no texto do site. Epônimos e classificações em MAIÚSCULAS.
- Escrever que o livro é PDF, "folha", "página do PDF" ou "sem página impressa" no texto que o aluno lê.
- Livros, provas originais e a pasta `conteudo-ped` no git.
- Dado de paciente, nem em exemplo.

## 7. Publicar

```
node scripts/comentarios/publicar.mjs     comentários para public/provas/comentarios/
node scripts/resumos/publicar.mjs         resumos para public/biblioteca-tep.json
npm test
```

Tudo sai com `conferido: false` até a revisão da pediatra.
