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

Este modelo curto serve para mostrar os campos. O publicador exige área válida e referências. Em ligacoes, copie o título sem cerquilhas, negrito ou selo de radar. As chaves também podem apontar a Ped Simulados já publicados. O leitor mostra “Questões desta seção”. Na correção, Material de apoio dá prioridade ao vínculo explícito. Em caso de várias ligações, vale a primeira.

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
  A extensão é informativa. A figura em linha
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

## Conferência do ciclo por assunto

Na raiz, rode `node --import tsx scripts/conferir-ciclo.mjs`. Acrescente `--json` para consultar
identificadores e medidas individuais. O relatório só lê o acervo local e não altera publicações.

- A fila agrupa pelo subtema cadastrado e ordena pelo total de oficiais de todas as provas.
  Simuladas não aumentam a frequência. Os itens sem classificação permanecem visíveis.
- As etapas mostram oficiais comentadas, originais distintas com variações, simuladas comentadas,
  associação a resumo, disponibilidade de versão integral e seção exata com retorno.
  As colunas de fontes, extensão e destinos somam os dois tipos de item. Uma ligação pelo assunto
  ou por proximidade de palavras não comprova uma seção exata.
- Cada par distinto de `baseadaEm` registra ano e comprimentos de origem e variação, incluindo
  alternativas. Uma origem não prova que a variação seja uma gêmea editorial. A seção comum exige
  o mesmo livro, versão e bloco. A ida usa a escolha do Material de apoio e a volta verifica a
  lista de identificadores da seção. A prévia continua sujeita às regras de acesso.
- A lista de pendências separa vínculos inexistentes, citações sem seção, destinos ambíguos,
  comentários sem item e pares sem seção comum. Uma pendência pode coexistir com outra.
  Use também `node scripts/conferir-ligacoes.mjs` para figuras, pacotes e blocos especiais.
- A extensão soma alerta, conceito, justificativas, resposta-modelo e respostas dos itens, sem
  bibliografia nem campos administrativos. As faixas de 4.000 a 8.000 caracteres são descritivas.
  O relatório conta etiquetas no corpo, obras distintas pela identificação bibliográfica e obras
  com edição, capítulo e página registrados juntos. Preservar todas as citações no corpo.
  Uma obra pode bastar. A contagem não verifica a leitura, a exatidão ou a concordância das fontes.
- A Biblioteca e o publicador usam a mesma divisão por 200 palavras por minuto, arredondada
  para cima. A média inclui apenas versões integrais, separando compactos de aprofundamentos.
  Os 70 a 80 minutos em média (aproximadamente 14 a 16 mil palavras) são uma orientação flexível.
  Nenhuma faixa de tamanho bloqueia o fluxo.

### Como interpretar a navegação

O campo `porSituacao` separa a ausência de seção em cada lado do par, seções distintas na mesma
versão, livros ou versões distintos e seção comum. Basta um bloco em comum entre todos os vínculos
explícitos. Já `mesmoDestino` exige que os dois atalhos principais abram o mesmo bloco da mesma versão.
Podem existir vários destinos válidos para um item.

A contagem `semSecao` inclui itens sem vínculo declarado, mesmo sem comentário.
`falhaNavegacao` conta itens com vínculo declarado inválido, bloco de destino incompatível ou
identificador ausente da lista que o leitor monta naquele bloco. A verificação usa a versão integral
do acesso ao leitor, sem simular conta, rede ou clique. Não transferir ligações entre originais e
variações só porque compartilham o assunto ou a origem.

Próxima revisão editorial para o Claude após a base #543: verificar primeiro as simuladas sem seção
nos assuntos mais frequentes e depois os pares com destinos distintos. Repetir a conferência após cada
lote. Manter apenas ligações confirmadas na autoria.

## Controle conjunto da leitura

Execute `node --import tsx scripts/conferir-qualidade.mjs` na raiz. A opção `--json` acrescenta
contagens por tema, distribuição dos pares e uma ficha por ID. O relatório não inclui trechos,
alternativas, respostas ou endereços externos. O total geral conta cada ID uma vez. Um resumo
com vários subtemas aparece em cada grupo associado. Quando não há subtema, a ficha do resumo
usa seu título de catálogo. Os indicadores de extensão são informativos.

- `tecnica` identifica falhas de estrutura, marcação, blocos, links internos, formato de URLs,
  figuras locais, colunas das tabelas e análise fora do formato. Não faz pedidos a sites externos.
- `editorial` reúne cobertura incompleta, ausência de etiquetas ou fontes e repetições integrais
  após normalizar espaços. Uma ocorrência repetida não autoriza excluir ou substituir o conteúdo.
  `repete` aponta para o primeiro ID do grupo. As pendências não são exclusivas entre si.
- Uma análise ausente é contada a partir das letras disponíveis e da chave registrada, sem alterar
  a correção. A conferência das discursivas usa os campos próprios desse formato.
- As contagens por categoria são de IDs afetados. O total de pares sem seção comum é calculado
  separadamente. A ausência de etiqueta não prova que uma referência esteja ausente.

Para reproduzir o controle de tela com marcadores neutros, inicie o Vite e execute
`node scripts/testar-controles-leitura.cjs` com Playwright e Chrome disponíveis.
As variáveis `PORTA` e `CHROME` permitem indicar a porta local e o executável.
O teste percorre os controles da Biblioteca, os temas independentes do leitor, o destaque
com sinal de igualdade, a tabela, a abertura da fonte por teclado e o retorno de foco.

### Integridade dos blocos no leitor

Feche cada diretiva com `!fim` em linha própria antes de abrir outra ou iniciar uma seção.
A publicação e a conferência das ligações sinalizam a linha de abertura quando falta o fechamento.
O leitor também impede que uma diretiva absorva uma seção posterior. Os testes de
`limitesDeBloco.test.ts` cobrem essas fronteiras e a estabilidade dos identificadores.

Para conferir o catálogo inteiro, execute `npx vite build`, inicie `npm run dev` e,
em outro terminal com Playwright e Chrome disponíveis, execute
`node scripts/testar-catalogo-leitor.cjs`. Use `PORTA` se o Vite não estiver em 5173
e `CHROME` para indicar outro caminho do executável. A compilação deve corresponder
aos arquivos atuais. O teste compara a origem e o índice compilado, substitui os textos
por marcadores neutros e percorre o índice de cada versão no leitor local. Confere
a ordem e a visibilidade dos blocos, os destinos, as tabelas, suas linhas e os espaços
das figuras. A existência dos arquivos de imagem é verificada separadamente por
`node scripts/conferir-ligacoes.mjs`. Não há autenticação nem gravação em conta.
