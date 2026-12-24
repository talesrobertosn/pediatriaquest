# Cartas aos estudantes

O sistema de e-mails do Orto Questões, adaptado ao Ped. Nasce desligado: nada sai até um administrador ligar no painel. Os e-mails de cadastro e senha continuam em [EMAILS.md](../EMAILS.md). Recibos, cancelamentos, devoluções, avisos de venda e suporte continuam em `_shared/avisos.ts` e `_shared/suporte.ts` e não dependem do que está aqui.

## O que existe

| Parte | Onde |
|---|---|
| Quem recebe, sorteio das versões e montagem | `supabase/functions/_shared/cartas.ts` |
| Os textos, de 2 a 4 versões por carta | `supabase/functions/_shared/cartas-textos.ts` |
| Preparar, iniciar, mover a fila e descadastrar | `supabase/functions/cartas` (`_shared/central.ts`) |
| Preferências, fatos, fila e comandos do painel | `supabase/migrations/20261224020000_cartas_ped.sql` |
| Painel | E-mails: Hoje, Histórico, Modelos e regras |
| Estudante | Minha página, Preferências, bloco E-mails; e a página `#/emails` do link de saída |

Todo envio passa por `correio()`, com chave única em `ped_interno.emails`.

**Cartas:** boas-vindas, primeiras 10 respostas, nunca começou, começou e parou, parou há 3 dias, parou há 7 dias, voltou a estudar, marcos de 100, 250, 500, 1.000 e 2.000 questões, cronograma pronto, reta final, véspera, depois da prova, Pix termina em 3 dias, Pix termina hoje, acesso terminou, resumo do mês, inscrição e resultado do Simulado Nacional, convite para assinar.

**Regras:** uma carta por pessoa por dia; 48 horas entre cartas; no máximo 3 em 14 dias; sobre pausa no estudo, uma em 30 dias. Fora: equipe, conta de teste, suspensa ou sem e-mail confirmado. Cada pessoa liga e desliga cinco tipos; novidades e convites nascem desligados. O convite exige três coisas juntas: novidades ligadas pela pessoa, convites ligados no painel e venda aberta no servidor. Os avisos do Pix ficam fora do intervalo entre cartas.

**Fila:** alguém da equipe inicia o envio do dia. O relógio do banco chama a função a cada minuto e saem cerca de 20 cartas por vez. Tudo é conferido de novo antes de cada uma. Pausar para na próxima; o que sobra no fim do dia não passa para amanhã. Falha confirmada pode ser repetida no painel. Envio sem confirmação não é repetido, porque pode ter chegado. Só o fim do Pix entra sozinho, das 8h às 20h, e também depende da chave geral.

## Como instalar

Nesta ordem, com os servidores de venda e correio (`20261224000000`, `20261224010000` e `20261224015000`) já instalados:

1. Aplicar `20261224020000_cartas_ped.sql`. Nada muda para quem usa o site.
2. Criar os segredos da função: `EMAIL_SEGREDO` (assina o link de saída, 32 letras ou mais, aleatório) e `CARTAS_SEGREDO` (o relógio se identifica com ele). Já devem existir: `RESEND_API_KEY`, `EMAIL_REMETENTE`, `EMAIL_RESPONDER_PARA` e `PED_VENDAS_ABERTAS`. Trocar o `EMAIL_SEGREDO` depois invalida os links das cartas já enviadas.
3. Publicar a função `cartas`, sem verificação de JWT, como está em `supabase/config.toml`.
4. Publicar o site. Enquanto os passos anteriores não estiverem prontos, o painel mostra "Ainda não ligado" e o bloco de preferências não aparece.
5. Ligar o relógio, em separado, porque depende de duas extensões. Com `pg_cron` e `pg_net` ativas, guardar no Vault `cartas_endereco` (o endereço da função) e `cartas_segredo` (o mesmo valor de `CARTAS_SEGREDO`) e rodar:

```sql
select cron.schedule('ped-cartas','* * * * *',$$
 select net.http_post(
  url:=(select decrypted_secret from vault.decrypted_secrets where name='cartas_endereco'),
  headers:=jsonb_build_object('Content-Type','application/json','x-cartas-segredo',(select decrypted_secret from vault.decrypted_secrets where name='cartas_segredo')),
  body:='{"acao":"processar"}'::jsonb,timeout_milliseconds:=60000)
$$);
```

Para desligar o relógio: `select cron.unschedule('ped-cartas');`

6. No painel, em Modelos e regras, conferir que o relógio respondeu. Ler os textos.
7. Começar com uma carta só, para um endereço de teste confirmado. Depois, ligar a chave de vez.

Para parar tudo na hora: desligar "Envio de cartas" no painel.

## O que ficou de fora, e por quê

- Cartas por área ou tema, por faixa de acerto e "como estão os estudos": o banco não guarda o tema de cada resposta.
- Aniversário, um ano de casa e cidade: o Ped não pede esses dados.
- Resumos lidos e resumo do tema: a leitura fica só no aparelho.
- Posição no ranking: o número muda entre a escrita e a leitura. A carta de marco só lembra que o ranking é opcional.
- Nome da prova: a escolha da pessoa e a data do cronograma podem ser de provas diferentes. As cartas dizem "a sua prova".
- Indicações, preço antigo, ofertas do Atlas e pedidos de opinião: não existem no Ped.
- Resumo quinzenal: o mensal basta para o volume atual.
- Carta avulsa pela ficha da pessoa e campanhas livres: ficam para quando houver uso.
- As telas antigas Prontas, Lembretes e Campanhas do Orto e os tipos aposentados.
- Aviso de entrega, devolução ou spam: depende do webhook do Resend, que ainda não existe aqui. "Enviado" quer dizer que o Resend aceitou.

## Como testar

- `node scripts/teste-cartas.cjs`: o banco, com PGlite em memória.
- `npx deno test supabase/testes/`: a função, com banco e Resend simulados.
- `npx vitest run scripts/emails src/treino/emails.test.ts src/admin`: regras, textos e telas.

## De onde veio

No Orto: `docs/emails/`, `supabase/functions/_shared/{cartas,cartas-versoes,modelo-email,email,hub-regras,preferencias}.ts`, `supabase/functions/{enviar-email,hub-emails}`, `src/admin/modulos/HubEmails.tsx`, `src/admin/dados/hub.ts`, o bloco de e-mails de `src/paginas/Conta.tsx` e a página `#/emails`.
