# Testes do Ped: o que vale do conjunto do Orto

Medição de 21/12/2026, em Windows, com Node 24 e Python 3.11. Cada comando do script `test` do `package.json`
(mais o `test:compra`) foi rodado sozinho, com limite de 4 minutos, por `node scripts/ped/medir_testes.mjs`.
A saída de cada um fica em `.capturas/testes/` (fora do git).

Resultado bruto: **103 comandos, 48 passam e 55 falham**. Depois de dois consertos de teste (ver "Consertos"),
**50 passam e 53 falham**. Nenhuma das 53 falhas é defeito de lógica ligada no Ped: 39 pedem conteúdo, documento ou
infraestrutura de ortopedia que não foi copiado, 9 conferem recurso desligado e 5 conferem a identidade do Orto ou o
ambiente. Há uma medida de verdade fora do limite (o orçamento de CSS, na seção "Regressões").

## Como verificar o Ped

```
npm run verificar:ped              # tsc, vite build, testes de lógica, testes do Ped, conferência do pacote
npm run verificar:ped -- --rapido  # sem o build e sem a conferência do pacote
npm run verificar:ped -- --telas   # acrescenta a sonda de telas e a navegação de fumaça (pede o servidor em 5180)
npm run sondar                     # só a sonda de telas: node scripts/ped/sondar_rotas.mjs [porta] [pasta]
npm run fumaca                     # só os cliques de menu e rodapé: node scripts/ped/navegacao_fumaca.mjs [porta] [pasta]
```

O `verificar:ped` roda tudo até o fim e sai com código 1 se algum passo falhar. O script `test` original do Orto
continua no `package.json`, sem alteração, para o dia em que os recursos forem religados.

Peças novas em `scripts/ped/`:

| Arquivo | O que faz |
|---|---|
| `verificar.mjs` | A verificação do Ped (lista de testes dentro do arquivo). |
| `medir_testes.mjs` | Roda cada comando do `test` isolado e grava `resultado.json`. Serve para refazer esta tabela. |
| `sondar_rotas.mjs` | Abre todas as rotas do `App.tsx` em 1280 e 390 de largura, tema claro e escuro, com print de cada uma. |
| `navegacao_fumaca.mjs` | Do início, clica em cada item do cabeçalho, do Menu, da barra do celular e do rodapé. |
| `conferir_dist.mjs` | Procura no `dist/` endereço de servidor do Orto, Supabase e chaves. |

## Entram no `verificar:ped` (passam e conferem lógica que o Ped usa)

| Teste | O que confere |
|---|---|
| `testar_agenda_cronograma.mjs` | Agenda do cronograma: semana, mês, folga, prova, virada de dia. |
| `testar_vista_cronograma.mjs` | Vista do cronograma, real e de exemplo. |
| `testar_dia.mjs` | Dia de São Paulo em 7 fusos: revisão, sequência, cronograma. |
| `testar_revisao.mjs` | Revisão espaçada, filtros, endereços e validação de backup. Consertado. |
| `testar_revisoes_painel.mjs` | Central de revisões: teto diário, retomada, previsão, retenção. |
| `testar_pomodoro.mjs` | Pomodoro da sessão. |
| `testar_deteccao.py` | Detecção de "a questão cita figura" no enunciado. |
| `testar_desempenho.mjs` | Retenção, nota estimada, evolução, calendário. Consertado. |
| `testar_notas_comentario.mjs` | Notas dos comentários. |
| `testar_conquistas.mjs` | Regras dos emblemas (tela desligada, lógica pronta). |
| `testar_reinicio.mjs` | Sincronia: item recusado não trava a fila. |
| `testar_sincronia_incremental.mjs` | Sincronia entre dois aparelhos, com conflito. |
| `testar_perfil_ficha.mjs` | Perfil e ficha. |
| `testar_servicos.mjs` | Lista de serviços e hospitais do cadastro (86 nomes vindos do Orto: revisar para pediatria). |
| `testar_exclusao_conta.mjs` | Exclusão de conta. |
| `testar_suporte.mjs` | Formulário de suporte. |
| `npm run test:ped` | Testes próprios do Ped: calculadoras e curvas (de outro agente). |

## Passam, mas ficam de fora (recurso desligado ou arte do Orto)

Voltam para o `verificar:ped` quando o recurso for ligado na especialidade.

- Planos e pagamento (`planos: false`): `testar_reajuste_precos`, `testar_recibo`, `testar_resumo_acesso`,
  `testar_checkout_cortesia`, `testar_previsao_pix`, `testar_receita`, `testar_cobranca_cartao`, `testar_pagina_vendas`,
  `testar_rotulos_financeiro`. Conferem preços e textos do Orto; no Ped o preço ainda não existe.
- Painel do administrador e e-mails (`admin: false`): `testar_metas`, `testar_negocio`, `testar_hub`,
  `testar_indicacao_admin`, `testar_admin_secoes`, `testar_admin_simulados`, `testar_hub_emails`,
  `testar_modelos_email`, `testar_gatilhos_email`, `testar_descadastro_email`.
- Flashcards (`flashcards: false`): `testar_flashcards` (31 s), `testar_progressao_flashcards`,
  `testar_flashcards_desempenho`, `testar_cronograma_sequencia_flashcards`, `testar_continuidade_flashcards`,
  `testar_salao_cem`.
- Arte e cenários do Orto (`artePixel: false`): `testar_ambiente_vivo`, `testar_paisagem_treinar`,
  `testar_diario_biblioteca`, `testar_espera_gato`, `testar_frases_inicio`, `testar_carta_convite`.
- Só do Orto: `testar_dataset_planejador.py` (planejador), `testar_chatgpt.mjs` (ChatGPT), `testar_impacto_ci.py`
  (regras do GitHub Actions do Orto).

## Falham por conteúdo, documento ou infraestrutura de ortopedia que não foi copiado (39)

O acervo do Ped está vazio (`public/acervo/indice.json` com 0 questões). Estes testes leem o acervo, a biblioteca,
os flashcards, imagens ou documentos do Orto.

Lógica ligada no Ped, hoje sem teste por falta de acervo (são os mais importantes de recuperar quando o acervo de
pediatria entrar, trocando os assuntos de ortopedia dos testes pelos de pediatria):

- Cronograma: `testar_cronograma_simulados`, `testar_cronograma_reforma`, `testar_cronograma_adiantar`,
  `testar_cronograma_puxar`, `testar_cronograma_roteiro`, `testar_hub_cronograma`, `testar_adiantar_ponta_a_ponta`.
- Treino e sessão: `testar_erros_pos_sessao`, `testar_ordem_alternativas`, `testar_sincronia_aparelhos`,
  `testar_modalidades` (a parte com acervo sintético passa; a parte com o acervo real falha em "teot vazio"),
  `testar_simulados_areas`, `testar_texto_editorial` (`public/acervo/comentarios`).
- Página inicial e amostras: `testar_amostras_inicio`, `testar_amostras_acesso`, `testar_imagens_inicio`
  (a `Inicio.tsx` herdada cita `public/flashcards/promo/capa-retrato.png`, que não existe aqui).
- Biblioteca de resumos (`public/biblioteca`, `conteudo/biblioteca`): `testar_comentarios_resumos.py` (13 de 14
  casos passam), `testar_biblioteca`, `testar_porta_resumos`, `testar_estante_biblioteca`, `testar_busca_biblioteca`,
  `testar_simulado_resumao` (`public/acervo/resumao.json`).

Recurso desligado e também sem conteúdo:

- Flashcards (`public/flashcards`): `testar_filtro_flashcards`, `testar_ligacoes_resumos`, `testar_aprendizagem`,
  `testar_expansao_flashcards.py`, `testar_cronograma_flashcards.py`, `testar_estacoes_biblioteca`, `testar_paisagens`.
- `vitest run -c vite.planejador.config.ts`: 88 de 217 arquivos falham, por `docs/planejador/**` ausente.
- `testar_ultrassom` e `scripts/atlas3d/montar_anatomia.mjs --checar`: `public/atlas3d/v1/estruturas.json`.
- `testar_shorts` (`public/acervo/shorts.json`), `testar_videoaulas` (miniaturas), `testar_sorteio_nacional`
  (acervo), `testar_cronograma_mao` (acervo de mão), `testar_campanhas_email` (`public/biblioteca`).
- Documentos e infraestrutura: `testar_paywall.py` (`.github/workflows/publicar.yml`), `testar_arquivo_planos`
  (`docs/juridico/planos`), `testar_admin_metricas` (`docs/admin/METRICAS.md`), `testar_avisos_conquistas`
  (`docs/conquistas/AVISOS.md`).

## Falham por recurso desligado no Ped (9)

| Teste | Por quê |
|---|---|
| `testar_pixels` | O Ped não tem pixel de anúncio de reserva (`PIXEL_PADRAO = ''`); o teste espera os dois SDKs do Orto. |
| `testar_pre_carga` | A parte de rotas passa. Falha na pré-carga das duas imagens do login do Orto, tirada do `index.html`. |
| `testar_eventos` | Eventos sazonais desligados; também espera a chave `oq:eventos:` (no Ped o prefixo é `pedquestoes:`). |
| `testar_cenarios_inicio` | Cenários de Natal da inicial do Orto: espera 10, o Ped devolve 8. |
| `testar_salao_biblioteca` | Época de Natal da biblioteca: espera `natal`, o Ped devolve `null`. |
| `testar_calendarios` | Só o último caso falha: link `ortoquestoes.com.br/#/cronograma-mao` no arquivo de calendário. |
| `testar_prova_nacional` | Simulado Nacional desligado; espera `UID ...@ortoquestoes.com.br` no calendário. |
| `testar_bolinha_chatgpt` | ChatGPT desligado; espera "Orto Questões" no pedido. |
| `testar_exportacao_painel` | Painel desligado; espera o título "Orto Questões · dados do painel". |

Em `testar_calendarios` e `testar_prova_nacional` o código está certo para o Ped (usa o domínio do Ped); é o teste
que precisa trocar a expectativa quando o recurso for ligado.

## Falham por identidade do Orto ou por ambiente (5)

| Teste | Por quê |
|---|---|
| `testar_revisao` | Esperava backup com `aplicativo: 'OrtoQuestões'`; o Ped grava e aceita `'Ped Questões'`. **Consertado.** |
| `testar_desempenho` | Lógica passa; o exemplo da residente fictícia pede mais de 3 mil questões no acervo. **Consertado.** |
| `testar_classificacoes` | Erro de caminho no Windows (`\C:\...\gerar.mjs`), antes de testar qualquer coisa. Recurso desligado. |
| `testar_compra_planos` (script `test:compra`) | `spawnSync npx ENOENT` no Windows. Recurso desligado. |
| `testar_orcamento_chunks` | Medida real fora do limite. Ver "Regressões". |

## Consertos de teste feitos

- `fixtures/testar_revisao.mjs`: o backup de exemplo passa a usar `aplicativo: 'Ped Questões'`, igual a
  `src/estado/backup.ts`. Um backup do Orto continua sendo recusado pelo Ped, e isso é o comportamento esperado.
- `fixtures/testar_desempenho.mjs`: o trecho do exemplo com 3 mil questões só roda com acervo desse tamanho; com o
  acervo em preparo, o teste confere toda a lógica e avisa que o exemplo não foi conferido.

## Regressões

- **CSS global acima do orçamento** (`testar_orcamento_chunks`): 34,8 KB comprimidos contra o limite de 34,0 KB do
  Orto. JS de entrada (45,9 KB) e total inicial (125,5 KB) estão dentro. A folga foi consumida pelos estilos novos do
  Ped que entram no CSS global (`src/especialidade/tokens-ped.css` e estilos de `src/ped/`). Conserto sugerido:
  carregar os estilos das telas do Ped junto de cada tela (import no próprio componente carregado sob demanda) ou
  apagar do CSS global os blocos de recursos desligados; só depois, se preciso, subir o limite em
  `fixtures/testar_orcamento_chunks.mjs`. Fica fora do `verificar:ped` até lá.

Nenhuma outra regressão de lógica apareceu nos testes. As encontradas nas telas estão no relatório da sonda.
