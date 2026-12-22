# Ped Questões como aplicativo

O manifesto usa caminhos relativos para funcionar também quando o site fica em uma subpasta. O Vite monta o arquivo final `dist/ped-offline.js` com a versão e as dependências da página inicial. Para testar, sirva a pasta compilada em localhost ou HTTPS. Em desenvolvimento, o site não registra o serviço.

## Instalação e atalhos

1. Rode `npm run build` e `npm run preview`. Abra o endereço local em um perfil comum do Chrome sem instalação anterior.
2. Em Aplicativo (Application), confira Manifesto e Service Workers. A Gigi no Q deve aparecer em 192 e 512 px. O serviço deve estar ativo e controlar a página.
3. Na primeira abertura não há convite do Ped. Trocar de seção não conta como visita. Reabra a página inicial. Quando o navegador oferecer instalação, use **Instalar**. Abra pelo ícone e confira a janela independente, sem novo convite. Nos sistemas com menu de atalhos, verifique Treinar, Revisão e Flashcards. Revisão continua exigindo conta.
4. Em outro perfil, escolha **Não mostrar mais** e reabra a página. O convite permanece dispensado até apagar os dados locais do site. Para repetir só esse teste, remova a chave `ped-aplicativo` do armazenamento local.
5. No iPhone, abra a página inicial no Safari pela segunda vez. Toque em **Compartilhar**, **Adicionar à Tela de Início** e **Adicionar**. Abra pelo ícone e confira que a orientação sumiu.

## Sem internet e privacidade

1. Aguarde a ativação e recarregue com rede. Abra Treinar, Resumos e um baralho de Flashcards. Confira o armazenamento de cache. A instalação baixa a estrutura da página inicial. As outras telas, artes e leituras entram conforme o uso.
2. Desconecte a rede e reabra a página inicial. Volte ao que já abriu. Um baralho ainda não lido pode exigir conexão. Reconecte e recarregue. As leituras públicas consultam primeiro a rede e usam a cópia se a conexão falhar ou o servidor devolver erro 5xx.
3. Verifique que não há respostas do Supabase, URLs de autenticação ou páginas da conta nos caches. O único HTML gravado é o arquivo de entrada estático da instalação. O histórico local do aluno continua separado.
4. **Estudar sem internet** continua sendo um download opcional, com verificação própria. Remover o pacote não desativa o aplicativo nem apaga as cópias automáticas. Para conferir essa separação, baixe, confira e remova o pacote. O serviço deve continuar ativo.

## Versão nova

Mantenha duas abas abertas na prévia. Para simular outra edição local, altere apenas o valor de `versao` na primeira linha de `dist/ped-offline.js`. Em Aplicativo, Service Workers, clique em **Update**. Deixe desmarcada a opção de atualizar ao recarregar. Na página inicial, clique em **Atualizar**. Só essa aba deve recarregar. Confira que o cache da versão anterior saiu e que as leituras foram preservadas. Rode `npm run build` de novo para restaurar a compilação.

Os testes de manifesto, dimensões dos ícones e permissão de armazenamento rodam com `npm test`. Para conferir só esses pontos, use `npx vitest run src/componentes/aplicativo.test.ts src/componentes/sitePublico.test.ts src/treino/pacote.test.ts`.
