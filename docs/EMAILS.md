# E-mails de conta do Ped Questões

O Supabase Auth monta a mensagem e o Resend faz o envio por SMTP. Os arquivos estão preparados para instalação manual. Nada aqui ativa o serviço. Autenticar o domínio ajuda na entrega, mas nenhum modelo garante a caixa de entrada.

## 1. Conta, domínio e respostas

1. Tales, crie a conta em [Resend](https://resend.com/signup), confirme seu acesso e ative a autenticação em duas etapas. Em **Domains**, escolha **Add Domain**, informe `pedquestoes.com.br`, escolha a região e habilite o envio. Deixe desligados o rastreamento de cliques e o de aberturas. Isso preserva o link de uso único e evita uma imagem adicional.
2. Para enviar como **Ped Questões &lt;conta@pedquestoes.com.br&gt;**, verifique o domínio raiz. O [Resend recomenda separar envios por subdomínio](https://resend.com/docs/dashboard/domains/introduction). Se preferir isolar a reputação das mensagens de conta, use `auth.pedquestoes.com.br` e mude também o remetente para `conta@auth.pedquestoes.com.br`. Verificar apenas esse subdomínio não libera o remetente original. O subdomínio técnico `send` abaixo é só para retornos.
3. No provedor que recebe os e-mails do domínio, crie a caixa ou o encaminhamento do endereço remetente para uma caixa que você acompanha. Teste uma resposta e confirme o recebimento antes de ativar. Se houver campo **Reply-To**, use a mesma caixa real. Sem ele, a resposta vai ao remetente. O SMTP de envio sozinho não cria essa caixa. Prepare também `dmarc@pedquestoes.com.br` para receber relatórios.

## 2. Registros de DNS

Abra o painel que administra a zona de pedquestoes.com.br. Copie os valores de **Domains → pedquestoes.com.br → DNS Records**. Use os nomes relativos da tabela se o painel já acrescenta o domínio. Confira os [registros de envio do Resend](https://resend.com/docs/guides/dns/cloudflare). O destino do MX depende da região e a chave DKIM é própria do domínio.

| Tipo | Nome padrão na zona | Valor |
| --- | --- | --- |
| TXT de assinatura DKIM | `resend._domainkey` | Chave pública completa exibida pelo Resend |
| TXT de autorização SPF | `send` | Linha inteira iniciada por `v=spf1` exibida pelo Resend |
| MX de retorno | `send` | Servidor de retorno do painel, prioridade indicada, normalmente 10 |
| TXT de política DMARC | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@pedquestoes.com.br` |

Se usar a opção com `auth`, confira no painel os nomes `resend._domainkey.auth` e `send.auth`. A política da raiz pode ser herdada. Não duplique SPF no mesmo nome nem DMARC. Se já houver política mais rigorosa, preserve-a. Mantenha os MX da caixa de entrada na raiz e não habilite recebimento no Resend para esse envio. Se houver conflito em `send`, configure outro Return-Path no Resend antes de copiar os valores.

Clique em **Verify DNS Records** e espere **Verified**. Comece com monitoramento. Revise os relatórios de todos os serviços que enviam pelo domínio. Quando os envios legítimos estiverem alinhados, edite o mesmo TXT para `v=DMARC1; p=quarantine; rua=mailto:dmarc@pedquestoes.com.br`. A [política de quarentena](https://resend.com/docs/dashboard/domains/dmarc) pode direcionar mensagens que falham para o spam.

## 3. Ligar o SMTP

1. Em **API Keys → Create API Key** no Resend, crie uma chave exclusiva para o Supabase, com permissão de envio e restrita ao domínio verificado. Guarde-a em um gerenciador de senhas. Não coloque a chave no site, no Git, em prints ou na fila.
2. No projeto correto do Supabase, abra **Authentication → Emails → SMTP Settings** e habilite **Custom SMTP**. Salve a configuração abaixo. Faça primeiro em ambiente de teste. Salvar pode mudar imediatamente os envios.

| Campo | Valor |
| --- | --- |
| Sender name | Ped Questões |
| Sender email | conta@pedquestoes.com.br |
| Host | smtp.resend.com |
| Port | 587 com STARTTLS |
| Username | resend |
| Password | A chave de API criada no Resend |

3. Em **Authentication → URL Configuration**, confira **Site URL** como `https://pedquestoes.com.br` e autorize o retorno do acesso na raiz `https://pedquestoes.com.br/?ped_login=1`. Para testes, use o endereço do ambiente de teste. Confira o caminho efetivo se o aplicativo estiver em uma subpasta.
4. Confira **Authentication → Rate Limits**. Ao ativar SMTP próprio pelo painel, o [Supabase indica 30 mensagens por hora](https://supabase.com/docs/guides/auth/auth-smtp). Comece com esse limite, confira o intervalo de reenvio e ajuste segundo o uso. O [plano gratuito do Resend](https://resend.com/docs/knowledge-base/account-quotas-and-limits) prevê 100 por dia e 3.000 por mês. Vale o limite que acabar primeiro. Confira a cota atual da conta e os [dados de SMTP](https://resend.com/docs/send-with-smtp).

## 4. Instalar os modelos

Use [supabase/templates](../supabase/templates/), não a pasta antiga `modelos-email`. Salve uma cópia dos modelos atuais antes de trocar. Em **Authentication → Emails → Templates**, abra cada evento, copie o assunto de [assuntos.json](../supabase/templates/assuntos.json) sem aspas, cole o HTML inteiro no editor de código e salve. Preserve as [variáveis do Auth](https://supabase.com/docs/guides/auth/auth-email-templates). Os arquivos .txt são versões independentes para canais que aceitam texto puro. Não cole os dois no mesmo campo. As prévias têm dados de exemplo e não servem para instalação.

| Evento | Arquivo HTML | Assunto |
| --- | --- | --- |
| Confirm signup | confirmar-cadastro.html | Confirme seu cadastro no Ped Questões |
| Magic link | link-magico.html | Seu link de acesso ao Ped Questões |
| Reset password | recuperar-senha.html | Redefina sua senha do Ped Questões |
| Change email address | alterar-email.html | Confirme a troca de e-mail no Ped Questões |
| Invite user | convite.html | Um convite para o Ped Questões |
| Reauthentication | reautenticacao.html | Seu código de verificação do Ped Questões |

O Auth preenche `{{ .Email }}` e, nos cinco fluxos por link, `{{ .ConfirmationURL }}`. Na reautenticação a pessoa digita `{{ .Token }}` na tela de origem. O botão e o endereço mostram apenas `{{ .SiteURL }}`. O código não vai na URL. Instalar o modelo não cria a tela de troca de senha ou de digitação do código.

Para uma data especial, substitua apenas o HTML de **Confirm signup** pelo arquivo com sufixo `-volta-as-aulas`, `-vespera-tep` ou `-fim-de-ano`. Volte ao padrão depois. A troca é manual.

## 5. Conferir antes de liberar

1. Na raiz, rode `node scripts/emails/conferir.mjs` e `node scripts/emails/previa.mjs`. Abra os HTML de `divulgacao/emails/` no navegador. A prévia usa a imagem local. Confira também se [a marca pública](https://pedquestoes.com.br/email/marca.png) abre sem login após a publicação.
2. No [mail-tester](https://www.mail-tester.com/), copie o endereço temporário. Envie pelo mesmo SMTP e remetente uma cópia com dados fictícios e imagem pública. Nunca envie código ou link de acesso real ao avaliador. Confira o relatório de autenticação e de conteúdo.
3. Em contas de teste próprias no Gmail e Outlook, dispare os fluxos disponíveis. No Gmail, abra **Mostrar original**. No Outlook, abra **Exibir detalhes da mensagem**. Procure em Authentication-Results os três resultados `spf=pass`, `dkim=pass` e `dmarc=pass`. Confira remetente, resposta, spam, pré-cabeçalho, celular, computador, temas claro e escuro e leitura com imagens bloqueadas.
4. Abra a confirmação e o link mágico no mesmo navegador do pedido. Teste botão e endereço copiado com mensagens distintas, pois o link é de uso único. Confira o convite, a senha nova, as duas caixas na troca de endereço se a confirmação dupla estiver ativa e o código na tela de reautenticação. Só libere cada fluxo depois de testar também a tela de destino. Se o link chegar consumido, investigue o rastreamento e os leitores automáticos de links nos registros antes de repetir o envio.

**Cabe ao Tales** criar e proteger a conta, confirmar que as caixas recebem mensagens, autorizar mudanças no DNS e no projeto real, guardar a chave e validar as entregas em suas caixas. O Claude pode aplicar os modelos e a configuração com os acessos e a autorização correspondentes.
