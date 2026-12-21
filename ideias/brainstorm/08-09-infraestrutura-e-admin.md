# Parte 8 · Infraestrutura: Supabase novo, cadastro, pagamentos, e-mails, domínio

> O Tales disse: "Eu não sei criar uma conta nova no Supabase, como vai funcionar o cadastro." Esta parte responde
> em passo a passo, separando **o que só o Tales faz** (porque envolve login, cartão, documento ou senha) do que
> **os agentes fazem** (código, SQL, configuração).

## 8.1 Visão geral (como as peças conversam)

```
Aluno no navegador (pedquestoes.com.br, GitHub Pages)
   │  login, progresso, limite, ranking ──────────────► Supabase do Ped (banco + Auth + Edge Functions)
   │  pagar ─► Edge Function criar-pix/criar-checkout ─► Mercado Pago
   │                                     Mercado Pago ─► webhook-mercado-pago (Supabase do Ped) ─► libera acesso
   │  e-mails ◄──────────────── Resend ◄── enviar-email / hub-emails (Supabase do Ped)
   └─ calculadoras: rodam no próprio aparelho (sem servidor)
```

## 8.2 Passo a passo do que o Tales faz (uma vez só)

**1. Supabase (o banco e o login do site)**
1. Entrar em supabase.com com a mesma conta do Orto (o Google de sempre).
2. Clicar em **New project**. Organização: a mesma. Nome: `pedquestoes`. Senha do banco: gerar uma forte e guardar
   no gerenciador de senhas. Região: **South America (São Paulo)**.
3. Escolher o plano: começar no **Free** para montar; trocar para **Pro** (cerca de US$ 25/mês) uma semana antes de
   abrir ao público (backups diários e sem pausa por inatividade).
4. Em **Project Settings › API**, copiar e mandar para o agente na conversa: a **Project URL** e a **publishable
   key** (são públicas, vão para o site). A **service role key** NÃO vai na conversa: o agente pede pelo formulário
   seguro de credencial, ou o Tales cola direto nos segredos do GitHub (passo 5).
5. Em **Database › Extensions**, ligar `pg_cron` e `pg_net` (o agente indica quando).

**2. Mercado Pago (receber)**
1. Entrar no painel de desenvolvedor do Mercado Pago com a conta de vendedor de sempre.
2. **Criar aplicação** nova: nome "Ped Questões", produto "Pagamentos online e assinaturas".
3. Copiar o **Access Token de teste** e, depois, o **de produção** (vão como segredos, nunca na conversa).
4. Em **Webhooks**, cadastrar a URL que o agente informar (`https://<ref>.supabase.co/functions/v1/webhook-mercado-pago`)
   com os eventos **payment**, **subscription_preapproval** e **subscription_authorized_payment**; copiar a
   **assinatura secreta**.
5. Conferir se a conta tem **chave Pix** cadastrada.

**3. Resend (e-mails)**
1. Na conta do Resend do Orto, **Add domain** → `pedquestoes.com.br`.
2. Copiar os registros DNS (SPF, DKIM, DMARC) que o Resend mostrar e colar no registro.br (passo 4).
3. Criar uma **API key** só para o Ped (segredo).

**4. Domínio (registro.br)**
1. Registrar `pedquestoes.com.br` (endereço definido pelo Tales em 21/12/2026; sem registro na consulta pública
   desse dia). É o Tales quem registra, com o CPF ou CNPJ dele. Vale registrar cedo, mesmo na fase de ideias,
   porque o nome só fica garantido depois do registro. `pedquestoes.com` é opcional, para proteger a marca.
2. Na zona DNS: 4 registros A do GitHub Pages, CNAME do `www`, e os registros do Resend.

**5. GitHub**
1. Criar o repositório de publicação `pedquestoes` (privado; o Pages pode exigir público ou plano pago: o agente
   confere na hora).
2. Em **Settings › Secrets and variables › Actions**: secret `SUPABASE_SERVICE_ROLE_KEY`; variables
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_ESPECIALIDADE=ped`, flags de pagamento e limite.

**6. Google (login com Google, opcional mas recomendado)**
1. No Google Cloud, criar um "OAuth client" para o Ped com a URL de retorno que o agente informar.
2. Colar o Client ID e o Secret no Supabase (Authentication › Providers › Google).

**7. Segredos das funções (o Tales cola no Supabase › Edge Functions › Secrets, ou o agente pede pelo formulário seguro):**
`APP_ORIGIN`, `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_AMBIENTE`, `MERCADO_PAGO_WEBHOOK_SECRET`,
`MERCADO_PAGO_INTEGRACAO_VALIDADA`, `MERCADO_PAGO_RESTRITO_CONTAS_TESTE`, `MERCADO_PAGO_PAYER_EMAIL_TESTE`,
`PAGAMENTOS_HABILITADOS`, `RESEND_API_KEY`, `EMAIL_REMETENTE`, `EMAIL_RESPONDER_PARA`, `EMAIL_SEGREDO`,
`SUPORTE_PARA`.

## 8.3 O que os agentes fazem

1. **Esquema inicial limpo**: em vez de rodar as 107 migrações históricas do Orto (três delas falham de propósito
   num projeto novo porque esperam agendamentos antigos), gerar **uma migração única "ped-inicial"** a partir do
   estado atual do banco do Orto, sem os restos de ortopedia (checks de 'TEOT', troca de ids de simulado, preços
   antigos) e com as tabelas novas do Ped (calculadoras favoritas sincronizadas, casos discursivos, gabarito de
   pontos, revisão da pediatra, diretrizes e validade). Entregue em passo a passo numerado com uma caixa de copiar
   por SQL (regra do Tales), também em `supabase/colar-no-painel/ped/`.
2. **Dados iniciais**: administrador (o UUID do Tales), conta de teste, linhas de configuração (paywall desligado,
   limite 20, pagamentos desligados).
3. **Auth**: Site URL e Redirect URLs do domínio novo; modelos de e-mail de confirmação e recuperação com a arte do
   Ped; SMTP do Resend.
4. **Edge Functions**: as 9 do Orto, com nomes dos planos, preços, textos, domínio e listas de versões das
   Condições do Ped; Verify JWT desligado onde o Orto já desliga (webhook, suporte, excluir-conta, chatgpt,
   enviar-email e hub-emails).
5. **Agendamentos**: ranking, entrega de simulados vencidos, campanhas, relatórios, central de e-mails, lembretes
   de Pix (com o segredo guardado no Vault).
6. **Frontend**: arquivo de especialidade `ped.ts`, chave de armazenamento `pedquestoes:`, `storageKey` do Auth
   próprio, pixels próprios.
7. **Ordem de ativação segura** (a mesma do Orto): migrações → dados → segredos → funções → agendamentos → webhook
   → site com pagamentos desligados → teste completo com a conta de teste (Pix e cartão de verdade em valor de
   teste, reembolso, cancelamento) → ligar integração → abrir para o público → por último, o limite grátis.

## 8.4 Cadastro: como funciona para o aluno

1. "Criar conta grátis" → e-mail e senha (ou Google) → aceite dos Termos e do Aviso de uso clínico.
2. E-mail de confirmação (do Resend, com a arte do Ped) → clicar → volta logado.
3. Crachá opcional (uma pergunta por vez) → já pode responder (20 por dia grátis).
4. Conta do Orto e conta do Ped **são separadas** (bancos diferentes). Fase 2: "Entrar com a conta do Orto
   Questões" (login único entre os dois sites) se houver demanda.

## 8.5 Custos mensais estimados (ordem de grandeza)

| Item | Custo |
|---|---|
| Supabase Pro | ~US$ 25 + uso |
| Domínio .com.br | ~R$ 40 por ano |
| Resend | grátis até 3 mil e-mails/mês; ~US$ 20 acima |
| GitHub Pages | grátis (Actions dentro da cota; o lote do Publicador economiza) |
| Mercado Pago | taxa por venda (Pix menor que cartão) |
| IA para correção assistida de casos (fase 2) | variável; limitar por assinante |
| Pediatra revisora | a combinar |

# Parte 9 · Painel do administrador próprio

O Ped tem o **mesmo painel do Orto** (é o mesmo código), apontando para o banco do Ped, com estes acréscimos.

## 9.1 O que vem do Orto (já pronto)

Hoje (online, pessoas, ficha completa com cortesia, reembolso, exclusão), Negócio (crescimento, funil, retenção,
origem, indicações, assinantes, receita, previsão, metas, extrato, avisos do Mercado Pago), Conteúdo (triagem de
relatos e notas, editor de questões com imagem, simulados, opiniões, Shorts, vídeos), E-mails (central do dia,
histórico, modelos), Sistema (ajustes de limite, recursos pagos e pagamentos, aviso no topo, exportação, segurança
do cofre, uso do Supabase).

## 9.2 O que é novo no Ped

1. **Calculadoras**: lista com status (rascunho, em revisão, aprovada, no ar), versão, data da revisão, quem
   revisou, uso por calculadora (quantas aberturas por dia), **relatos de erro de dose** com alerta vermelho
   imediato (e-mail e aviso no topo do painel para o Tales e a pediatra), botão "tirar do ar agora" (uma
   calculadora suspeita sai do site em segundos, sem deploy, por bandeira no banco).
2. **Fila da pediatra**: comentários, casos, escalas e calculadoras aguardando revisão; tela lado a lado (questão ×
   comentário × fonte); Aprovar / Pedir correção / Rejeitar; histórico de revisões; produtividade do mês.
3. **Diretrizes**: cadastro de cada diretriz (nome, órgão, data, link, o que mudou); ao cadastrar uma diretriz nova,
   o painel lista as questões, resumos e calculadoras que citam a anterior, para revisão; contador "conteúdo com
   diretriz vencida".
4. **Calendário vacinal**: versão do ano, data de vigência, lembrete anual para revisar.
5. **Casos discursivos**: editor de caso (texto, perguntas, gabarito de pontos com pesos), estatística de notas por
   item (que item todo mundo esquece), uso da correção assistida e custo de IA do mês.
6. **Datas das provas**: TEP, TEP seriado, Neonatologia, Emergência, UTI do ano (alimentam contagens, cronograma,
   e-mails de véspera e de resultado).
7. **SEO das calculadoras**: acessos vindos do Google por calculadora e conversão em conta.
8. **Comparativo Orto × Ped** (só para o Tales): receita, assinantes, crescimento lado a lado (lê os dois bancos
   por uma função de leitura, sem misturar dados).
