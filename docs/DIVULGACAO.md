# Imagens do Ped Questões para o Instagram

Use um Mac com o Google Chrome em Aplicativos e Node.js 22.12 ou mais recente. Não precisa entrar no site. Use uma cópia local do projeto sem as variáveis de conexão do Supabase.

1. Abra o Terminal na pasta do projeto, onde fica o arquivo `package.json`.
2. Na primeira vez e depois de atualizar o projeto, rode `npm ci`.
3. Para preparar o site e gerar as imagens, rode o comando abaixo.

```sh
npm run divulgacao
```

O Terminal lista cada PNG salvo. Quando terminar, abra a pasta **divulgacao** no Finder. São 36 imagens, com margem branca e a assinatura da Gigi. Uma nova execução substitui os arquivos de mesmo nome. Guarde em outra pasta as versões que quiser preservar.

Cada assunto tem quatro versões. Por exemplo, procure por `temas-claro-1080x1350.png` para uma publicação no tema claro ou `temas-escuro-1080x1920.png` para um story no tema escuro.

| Início do nome | Recorte |
| --- | --- |
| inicio | Página inicial com o quarto da turma |
| questao | TEP 1998, questão 76 respondida e início do comentário |
| no-livro | Quadro com a citação e seu contexto |
| tabela | Tabela do comentário com a fonte |
| temas | Temas que mais caem com a Gigi e os primeiros lugares |
| resumo | Abertura de Cardiopatias congênitas |
| cronograma | Plano e indicadores do dia |
| desempenho | Resultados da aluna fictícia |
| celular | Início em tela de 390 pixels com a navegação inferior |

O Chrome usa um perfil temporário com dados inventados da Marina. A página inicial mantém a apresentação de visitante. O gerador serve os arquivos de `dist` dentro do próprio navegador, bloqueia pedidos externos e não publica nada. Os PNGs ficam fora do Git.

Se o Chrome não abrir, confira se o aplicativo está instalado em `/Applications/Google Chrome.app` e se o Terminal pode iniciá-lo. Se uma captura parar, confira o nome indicado no erro e a configuração local. Para repetir sem reconstruir o site, rode `node scripts/divulgacao/gerar.mjs` na raiz. Antes de usar, confira se o Terminal listou os 36 arquivos e se os textos e a marca estão inteiros.
