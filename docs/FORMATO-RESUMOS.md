# Resumos e ligações por seção

A origem é `../conteudo-ped/claude/resumos/<id>.json`. O leitor do Orto usa capítulos, seções e blocos de questões. O Ped preserva o JSON da Biblioteca e deriva os blocos de `texto`. Os títulos de seção ficam em linhas iniciadas por ## ou ###. Separe parágrafos com linha em branco. Use títulos distintos.

## Estrutura de autoria

```json
{
  "id": "exemplo",
  "area": "",
  "titulo": "",
  "subtemas": [],
  "texto": "# Título\n\n## Uma seção\n\n[[Fonte]]",
  "questoes": [],
  "ligacoes": [{"secao":"Uma seção","questoes":["tep-2018:3"]}],
  "referencias": [{"livro":"","edicao":"","capitulo":"","pagina":""}],
  "geradoEm": "",
  "conferido": false
}
```

Este modelo curto serve para mostrar os campos. O publicador exige 20 mil caracteres, área válida e referências. Em ligacoes, copie o título sem cerquilhas, negrito ou selo de radar. As chaves também podem apontar a Ped Simulados já publicados. O leitor mostra “Questões desta seção”. Na correção, Material de apoio dá prioridade ao vínculo explícito. Em caso de várias ligações, vale a primeira.

## Marcações

Escreva a fonte como `[[Livro, cap. 1, p. 2]]` e o destaque como `==trecho==`. Cada seção precisa da própria fonte. O exemplo abaixo mostra as diretivas disponíveis. Os nomes de arquivo são ilustrativos.

```text
> **No livro**
> Trecho citado. [[Livro, cap. 1, p. 2]]

!tabela Título
| A | B |
|---|---|
| 1 | 2 |
!fim

!figura 1 imagem=area/arquivo.jpeg
Fonte: Livro, capítulo, página e legenda.
!fim

!questoes central=tep-2018:3 relacionadas=tep-2019:2 treino=ped-simulado-exemplo:1
conceito: ...
como: ...
armadilha: ...
!fim
```

A figura deve existir sob public/figuras. O bloco !questoes gera ligações na seção atual. Separe múltiplas chaves de um mesmo grupo por vírgula sem espaço.

## Conferência e flashcards

Execute `node scripts/resumos/conferir.mjs [arquivo ou pasta]`. O padrão é PED_RESUMOS ou a pasta de origem. O comando aponta seções sem fonte, vínculos inválidos e figuras ausentes. Não grava no site. O publicador mantém sua conferência própria em `node scripts/resumos/publicar.mjs --conferir`.

No cartão, inclua `"resumo": "exemplo#uma-secao"`. Antes de # use o id do resumo ou o subtema. Depois use o título da seção. Aceitam-se nomes sem acentos e com hífens. O verso resolve o bloco atual ao abrir. Quando o destino não é encontrado, continua disponível a busca automática do resumo pela questão ou pelo assunto. O campo questoes dos cartões mantém o formato próprio, por exemplo `tep-2018-3`.

## Pacote por assunto

Use `node scripts/pacotes/publicar.mjs <id> --conferir` na raiz. O diretório padrão é
`../conteudo-ped/claude/pacotes/<id>`. PED_PACOTES troca a pasta que contém os assuntos.
O conferidor lê juntos os arquivos abaixo.

- `resumo-publicavel.json` usa o mesmo id da pasta. O conversor define `versao: "compacto"`.
  São necessários 8 mil caracteres após retirar as linhas de ligações. A figura em linha
  `![legenda](figuras/area/arquivo.jpeg)` vira um bloco de figura. Cada linha
  `**Questões desta seção:**` usa chaves como `tep-2018:3` e os ids dos simulados.
  Um `resumo.json` opcional mapeia `secoes[].id` para o título exato da seção.
- `simulados.json` contém 20 questões com id terminado em número único, alternativas por letra
  de A a D, gabarito, origem (lista de chaves ano-número do TEP), justificativa, comentario e
  secaoDoResumo. O número final do id identifica a questão no site.
- `flashcards.json` contém a lista de cartões do baralho. Cada cartão indica a fonte e pelo menos
  uma origem, que pode ser uma seção existente em resumo ou uma questão em questoes. Sem id personalizado, use o título
  em minúsculas sem acentos e com hífens no lugar dos espaços.

Qualquer recusa impede a gravação do pacote. Para instalar localmente um pacote aprovado
use `node scripts/pacotes/publicar.mjs <id> --com-aprofundamento`. O resumo anterior fica
em `aprofundamento` com seus grifos e posição de leitura. Uma atualização posterior do
longo atualiza apenas esse campo. A opção `--conferir` sempre impede a gravação.
