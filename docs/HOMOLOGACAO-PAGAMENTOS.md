# Ped Questões • validação de cobranças e e-mails

## Escopo

O fluxo de homologação recebe notificações e registra o estado consultado no provedor. Não cria uma cobrança, concede acesso, altera uma assinatura ou dispara e-mails automaticamente. O projeto de testes deve ser separado do Orto e da produção do Ped. O GitHub Pages publica a interface e não instala funções no Supabase.

## Planos

A tabela compartilhada está em [precos.ts](../supabase/functions/_shared/precos.ts). Valores em reais, a partir do dobro da tabela regular do OrtoQuestões na revisão 1bc8b568e.

| Plano | Total pelo período | Equivalente mensal |
|---|---:|---:|
| Mensal | 79,80 | 79,80 |
| Semestral | 418,80 | 69,80 |
| Anual | 717,60 | 59,80 |

Cada plano deve ser identificado pelo servidor. Valores de planos antigos do Orto não se aplicam ao Ped. A equivalência mensal não é uma oferta de parcelamento.

## Resend

1. Validar os [modelos da conta](../supabase/templates/) com `node scripts/emails/previa.mjs`. Seguir [EMAILS.md](EMAILS.md) para SMTP do Supabase Auth. Manter o acompanhamento de cliques desligado em links de uso único.
2. As [cartas de assinatura](../supabase/functions/_shared/emails-ped.ts) têm HTML e texto. As mensagens de compra e renovação pressupõem que o acesso já foi confirmado. O envio é independente do SMTP de autenticação.
3. Com uma chave de envio exclusiva do Ped em RESEND_API_KEY, executar apenas no ambiente de testes `node --import tsx scripts/emails/testar-resend.ts ensaio-001`. O teste usa o destinatário de simulação do Resend e o remetente de testes, sem nome de aluno. Reutilizar o mesmo identificador para repetir a mesma tentativa. Não compartilhar chaves por chat, em arquivos públicos ou variáveis VITE.
4. Para uso real, validar domínio e respostas em separado. A aceitação da mensagem simulada não comprova entrega de mensagens do domínio próprio.

## Mercado Pago em ambiente isolado

1. Confirmar um projeto Supabase exclusivo de teste e uma aplicação Mercado Pago do Ped. Conferir as tabelas já existentes. Aplicar [o SQL de homologação](../supabase/testes/mercado-pago.sql) uma vez nesse projeto. Não faz parte das migrações automáticas.
2. No ambiente de teste da função cadastrar PED_MP_AMBIENTE com valor teste, MERCADO_PAGO_ACCESS_TOKEN de teste com prefixo TEST-, PED_MP_VENDEDOR_TESTE com o identificador numérico do vendedor de teste e MERCADO_PAGO_WEBHOOK_SECRET gerado no painel. SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são usados apenas no servidor. Sem essas condições o receptor permanece bloqueado.
3. Instalar apenas a função `webhook-mercado-pago` no projeto de homologação com a configuração de [config.toml](../supabase/config.toml). A autenticação externa usa a assinatura do provedor em lugar de um JWT de aluno.
4. No painel da aplicação, em Webhooks, modo de teste, usar `https://<ref-de-homologacao>.supabase.co/functions/v1/webhook-mercado-pago`. Selecionar pagamentos, cobranças de assinaturas e assinaturas. Testar com recursos de teste consultáveis na API. Um exemplo fictício do simulador sem recurso correspondente pode falhar na consulta.
5. Conferir resposta HTTP 200 e um registro em ped_eventos_mp_teste por tipo e ID de evento mesmo após reenvio. Verificar separadamente pagamentos Pix, faturas de cartão, mudanças de assinatura, recusa, reembolso, valor divergente e falha temporária. A coluna plano é apenas correspondência de valor, moeda e, na recorrência, periodicidade. Nunca interpretar essa coluna como autorização.
6. Antes de uma futura venda real, tratar a associação entre pedido, usuário, pagamento e plano, validar data e estado, reconciliar cancelamentos e estornos, impedir créditos repetidos por ID de pagamento, testar retentativas e envio de cartas após confirmação de acesso. A função atual é deliberadamente restrita à homologação.

## Referências técnicas

- [Webhooks do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks)
- [Autenticação de Edge Functions](https://supabase.com/docs/guides/functions/auth)
- [SMTP do Resend](https://resend.com/docs/send-with-smtp)
- [Destinatários de simulação](https://resend.com/docs/dashboard/emails/send-test-emails)
