# Contrato das leituras do painel

Para quem escreve as funções no Supabase. O painel lê tudo por `src/admin/dados/fontes.ts`; as formas abaixo são conferidas lá, campo a campo. Quando uma função passa a existir e responde neste formato, a tela liga sozinha, sem mudança no site.

## Regras de todas

- **Permissão:** só administrador. A função confere no servidor (`ped_sou_admin()` ou `ped_interno.eh_administrador()`) e, se não for, levanta `insufficient_privilege` (código `42501`). `execute` só para `authenticated`; nunca para `anon` ou `public`. O navegador não decide nada.
- **Chamada:** `rpc(nome, argumentos)`, com resposta `jsonb`. Lista vazia é `[]`, nunca `null`.
- **Só leitura.** Nenhuma destas funções muda dados.
- **Dinheiro:** centavos, sempre inteiro. Nunca reais com vírgula.
- **Datas:** `timestamptz` em ISO 8601. O painel mostra no horário de Brasília. Onde está escrito "dia", o formato é `AAAA-MM-DD`.
- **Campo que pode faltar:** mandar `null`. Omitir o campo conta como fora do contrato.
- **Segredos:** nunca devolver token, chave, dado de cartão nem o corpo bruto do Mercado Pago ou do Resend.

| Resposta do servidor | O que a tela mostra |
|---|---|
| Formato certo | O dado |
| `PGRST202` ou `42883` (função não existe) | "Ainda não ligado" |
| `42501` | Confere o acesso de novo e mostra "Acesso restrito" |
| Outro erro, queda de rede ou formato errado | "Não foi possível carregar", sem trocar valor por zero |

## Agora e as leituras parciais

A fila Pede ação mostra grupos e ocorrências individuais por prioridade. A contagem filtrada usa o total de itens da fila disponível. Relatos abrem os pendentes e avaliações abrem Notas por faixa, com prioridade primeiro. A Linha do dia e a fila identificam as fontes que não responderam mesmo quando há outra consulta em curso. Sem a leitura de decisões, a fila não afirma que um aviso de pagamento continua aberto. A Linha do dia mantém o registro histórico do erro. Uma série vazia não interrompe a página.

Uma atualização ou gravação confirmada prevalece sobre a leitura anterior. Mesmo quando uma resposta está desatualizada, o código de permissão negada continua exigindo nova verificação de acesso. Testar com identificadores sintéticos e sem chamar serviços reais.

## Leituras que já existem

| Função | Argumentos | Telas |
|---|---|---|
| `ped_painel` | nenhum | Abre o painel; totais de Agora |
| `ped_estudo_admin` | `{modo:"pessoas"}` | Agora, Pessoas, ficha, Crescimento, Metas, Exportar, busca |
| `ped_estudo_admin` | `{modo:"dias"}` | Agora, Crescimento, Exportar |
| `ped_relatos_admin` | `{acao:"listar"}` | Contador do menu, Agora, Relatos e avaliações, Exportar |
| `ped_notas_comentarios_admin` | nenhum | Agora, Relatos e avaliações |
| `ped_uso_supabase_admin` | nenhum | Ajustes, Uso do Supabase. Escrita em `20261223200000_painel_crescimento_uso.sql`, liga quando a migração for aplicada |
| `ped_crescimento_admin` | nenhum | Crescimento, parte de baixo. Mesma migração. `origens` vem vazia: o site ainda não registra a origem |

Edições de questões, avisos do topo e simulados continuam com as funções próprias que já tinham.

## Leituras que faltam

### 1. `ped_assinantes_admin()`

Lista, uma linha por assinatura, inclusive as antigas. Telas: Assinantes, Financeiro (valor por mês e vencimentos), Metas (assinaturas novas), ficha da pessoa.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `id` | texto | Número da assinatura |
| `conta` | texto | `auth.users.id` |
| `nome`, `email` | texto ou null | Da conta |
| `plano` | `mensal`, `semestral` ou `anual` | As chaves de `PRECOS` em `_shared/precos.ts` |
| `situacao` | `ativa`, `cancelada`, `atrasada`, `vencida`, `pendente` ou `recusada` | `cancelada` com `vence` no futuro ainda tem acesso |
| `meio` | `cartao`, `pix` ou null | |
| `centavos` | inteiro | O que a pessoa pagou pelo período inteiro, não por mês |
| `inicio` | data e hora | Começo da assinatura. É por ela que Metas conta as novas do mês |
| `vence` | data e hora ou null | Fim do período pago |
| `renova` | sim ou não | Cobrança automática ligada |
| `cancelada` | data e hora ou null | Quando a pessoa desligou a renovação |
| `motivo` | texto ou null | Motivo da recusa, já em português |

O painel conta como acesso pago: `ativa` ou `cancelada`, com `vence` no futuro (ou `ativa` sem `vence`). Cortesia não é assinatura e não deve vir nesta lista.

### 2. `ped_cobrancas_admin()`

Lista, uma linha por cobrança, sem limite de período. Um corte na lista tornaria falso o total "Desde o começo". Telas: Financeiro, Metas (recebido no mês), Extrato.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `id` | texto | Número da cobrança, único |
| `conta`, `nome`, `email` | texto ou null | Null se a conta foi excluída |
| `plano` | plano ou null | |
| `centavos` | inteiro | Valor cobrado, sem descontar tarifa |
| `devolvidos` | inteiro | Quanto voltou para a pessoa. De 0 até `centavos` |
| `situacao` | `aprovada`, `pendente`, `recusada`, `estornada` ou `contestada` | Devolução parcial continua `aprovada`, com `devolvidos` maior que 0 |
| `meio` | `cartao`, `pix` ou null | |
| `criada` | data e hora | |
| `paga` | data e hora ou null | Quando foi aprovada |
| `primeira` | sim ou não | Primeira compra da pessoa. Falso é renovação |
| `motivo` | texto ou null | Motivo da recusa, em português |

Recebido é a soma de `centavos - devolvidos` das que têm `paga` e estão `aprovada` ou `estornada`, no mês de `paga` em Brasília. Contestada fica fora. A devolução é descontada do mês do pagamento, não do mês em que voltou.

### 3. `ped_avisos_pagamento_admin()`

Lista dos avisos recebidos do Mercado Pago, mais recentes primeiro. Sugestão: 500. Telas: Avisos do Mercado Pago e o "Pede ação" de Agora.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `id` | texto | Número do aviso no nosso banco |
| `tipo` | texto | `payment`, `subscription_preapproval`, `subscription_authorized_payment`, `chargebacks`; outro aparece como veio |
| `recurso` | texto ou null | Número do pagamento ou da assinatura no Mercado Pago |
| `recebido` | data e hora | |
| `processado` | data e hora ou null | |
| `situacao` | `processado`, `ignorado`, `pendente` ou `erro` | Avisos com erro devem vir mesmo se antigos |
| `erro` | texto ou null | Explicação curta, sem dado sensível |
| `conta`, `nome` | texto ou null | Se a pessoa foi identificada |

### 4. `ped_emails_admin(modo text)`

`{modo:"hoje"}`: o dia corrente em Brasília. `{modo:"historico"}`: os mais recentes, sugestão de 1.000. As duas devolvem a mesma lista. Telas: E-mails, Hoje e Histórico.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `id` | texto | |
| `modelo` | texto | Nome do modelo, como em `supabase/templates` |
| `assunto` | texto | |
| `para` | texto ou null | Endereço de destino |
| `conta` | texto ou null | |
| `criado` | data e hora | |
| `situacao` | `fila`, `enviado`, `entregue`, `devolvido`, `falhou` ou `reclamado` | `enviado`: o Resend aceitou. `entregue`: só com o aviso de entrega |
| `erro` | texto ou null | |

Os e-mails do próprio Supabase Auth só entram se passarem por um registro nosso. Nunca devolver o corpo: ele leva links de acesso.

### 5. `ped_config_comercial_admin()`

Um objeto. Tela: Ajustes, Acesso e pagamentos, só para leitura.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `pagamentos_ativos` | sim ou não | O que vale de fato no servidor |
| `limite_ativo` | sim ou não | Limite diário para quem não assina |
| `limite_diario` | inteiro ou null | Questões por dia |
| `atualizado` | data e hora ou null | |

Os preços não vêm daqui. O painel usa `supabase/functions/_shared/precos.ts`.

### 6. `ped_uso_supabase_admin()` (escrita)

Um objeto. Tela: Ajustes, Uso do Supabase.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `medido` | data e hora | |
| `banco_bytes`, `arquivos_bytes` | inteiro | |
| `contas` | inteiro | Todas as contas |
| `ativas_30_dias` | inteiro | Contas com login em 30 dias |
| `limites` | objeto `{banco_bytes, arquivos_bytes, ativas}` | Inteiro ou null. Com null, a tela mostra o uso sem porcentagem |
| `tabelas` | lista de `{nome, bytes, linhas}` | As 10 maiores, com índices |
| `baldes` | lista de `{nome, arquivos, bytes}` | |

### 7. `ped_crescimento_admin()` (escrita)

Um objeto, sem a equipe. Tela: Crescimento, parte de baixo.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `semanas` | lista de `{inicio, contas, voltaram}` | `inicio` é o dia da segunda-feira. `voltaram` é a quantidade de contas que estudou 1, 2, 3… semanas depois; todas as linhas com o mesmo tamanho; null na semana que ainda não terminou |
| `origens` | lista de `{origem, contas}` | Nome pronto para exibir. Quem não tem origem vem como "Não informada" |
| `horas` | lista de `{dia, hora, respostas}` | `dia` de 0 (domingo) a 6; `hora` de 0 a 23, em Brasília |

### 8. `ped_cartas_admin(acao text)` (escrita)

Um objeto. Telas: E-mails, Hoje, Histórico e Modelos e regras. `{acao:"estado"}` só lê. `ligar`, `desligar`, `convites_ligar`, `convites_desligar`, `pausar`, `retomar` e `repetir` mudam e devolvem o estado novo. A chave guarda quem mudou e quando.

| Campo | Tipo | Conteúdo |
|---|---|---|
| `ligado`, `convites` | sim ou não | As duas chaves. Nascem desligadas |
| `visto` | data e hora ou null | Última vez que o relógio da fila respondeu |
| `mudou` | data e hora ou null | Última mudança de uma chave |
| `hoje` | dia | O dia corrente em Brasília |
| `envios` | lista de `{dia, pausado, criado, contagem}` | Os 14 mais recentes. `contagem` tem a quantidade por estado |
| `itens` | lista de `{id, conta, nome, tipo, assunto, estado, motivo, automatica, atualizado}` | Os de hoje, os automáticos de 3 dias e os que falharam em 7 dias. Sem o corpo |

`estado`: `pendente`, `processando`, `enviado`, `adiado`, `falhou` ou `incerto`. Quem pode receber e o início do envio passam pela função `cartas`, que confere se a conta é de administrador e refaz a seleção. Ver [as cartas](../emails/PED.md).

### 9. A ficha, Agora e a conferência dos pagamentos (escritas)

Migrações `20261224064000_painel_ficha.sql` e `20261224065000_painel_agora.sql`. Os campos exatos são os tipos de `src/admin/dados/ficha.ts` e `src/admin/dados/fontes.ts`; os testes em `scripts/teste-painel-acoes.cjs` conferem a resposta do banco. Sem elas, o painel volta para os totais e esconde o que não consegue ler.

| Função | Devolve | Tela |
|---|---|---|
| `ped_ficha_admin(conta)` | Estudo de 30 dias, horários, linha do tempo, assinatura, pagamentos, pedidos, avisos, cortesia, ranking e registros; null se a conta não existe | Ficha |
| `ped_ficha_acao(conta, acao, d)` | `{ok}` ou `{erro}` com a frase pronta. Ações: `cortesia`, `retirar_cortesia`, `teste`, `retirar_teste`, `observacao`, `desconectar`, `ocultar_ranking`, `mostrar_ranking` | Ficha, Ações |
| `ped_sinais_admin()` | Uma linha por conta: plano, cortesia ou teste, último sinal, limite, compra em aberto e ritmo | Selos, Agora, Pessoas, Assinantes |
| `ped_agora_admin()` | Respostas por hora (hoje, ontem e 7 dias), ontem até a mesma hora e quem estudou hoje | Agora |
| `ped_avisos_decisoes_admin()`, `ped_aviso_decidir_admin(aviso, decisao, nota)` | O histórico de decisões e o registro de uma nova. Ignorar exige nota | Avisos do Mercado Pago |
| `ped_auditoria_pagamentos_admin()` | O que não fecha entre pagamento e acesso | Avisos do Mercado Pago |

### 10. Função `painel-acoes` (escrita)

O que fala com o Mercado Pago ou com o correio. Confere sessão e administrador no servidor e grava o registro antes de agir.

| `acao` | Corpo | O que faz |
|---|---|---|
| `reembolsar` | `conta, pagamento, centavos, motivo, confirma:"REEMBOLSAR"` | Devolve o pagamento inteiro. O valor é conferido com o do banco e o do Mercado Pago, e a repetição não devolve duas vezes |
| `encerrar` | `conta, motivo` | Desliga a renovação do cartão. O acesso vai até o fim do período |
| `escrever` | `conta, assunto, corpo, envio` | Envia uma carta. `envio` impede que a mesma carta saia duas vezes |
| `reprocessar` | `aviso` | Consulta o Mercado Pago de novo e aplica o estado atual |

### 11. Crescimento, metas, conteúdo e ajustes (escritas)

Migrações 20261224070000, 20261224071000 e 20261224072000, instaladas nessa ordem. Todas exigem administrador (42501). Sem elas, a tela esconde só o quadro que depende da função. As que gravam devolvem o mesmo formato da leitura.

| Função | Devolve | Grava |
|---|---|---|
| `ped_metas_admin(acao, mes, meta)` | lista de `{mes, cadastros, assinaturas, recebido, ativos, mensal, editado}`, dinheiro em centavos | `salvar` e `remover`, do mês atual até 23 meses à frente |
| `ped_anotacoes_admin(acao, anotacao, dia, texto)` | lista de `{id, dia, texto}` | `salvar` e `remover` |
| `ped_fora_publico_admin(acao, contas, motivo)` | lista de `{conta, motivo, marcada}` | `marcar` e `desmarcar`. Não muda o acesso da pessoa |
| `ped_jornada_admin()` | `{dias, contas}`: 90 dias de `{dia, pessoas, respostas}`; por conta, `{conta, primeira, decima, ultima, cartoes}` | nada |
| `ped_desempenho_questoes_admin()` | lista de `{questao, pessoas, acertos, agora}`; `acertos` é da primeira resposta, `agora` é da última | nada |
| `ped_relatos_notas_admin(relato, nota)` | lista de `{relato, nota, mudou}` | nota vazia apaga |
| `ped_acesso_admin()` | `{vendas, limite, questoes, flashcards, atualizado, antigas_antes, antigas_ate, antigas, mudancas}` | nada |
| `ped_acesso_mudar_admin(vendas, limite, questoes, flashcards, esperado)` | o mesmo de `ped_acesso_admin` | a configuração e o registro de quem mudou. 40001 quando outra pessoa mudou antes. Nunca toca `antigas_antes` nem `antigas_ate` |
| `ped_servidor_plano_admin(novo)` | `{plano, mudou}` | `free` ou `pro`, só para comparar o uso com o limite |

A mesma migração refaz `ped_interno.crescimento_admin()` com uma linha a mais: quem está fora do público não entra.

## O que o painel não faz

Cobrar alguém, devolver só uma parte, mudar preço e apagar conta. Não há bloqueio de conta: desconectar encerra os acessos, mas a pessoa pode entrar de novo.
