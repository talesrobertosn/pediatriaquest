# Pendências clínicas

O que a pediatra precisa decidir ou conferir antes de qualquer ferramenta aparecer para o aluno.
Todas as ferramentas do registro nascem com `revisao: "pendente"`.

| Ferramenta | Pendência |
|---|---|
| Todas | Conferir pontuação, faixas e textos contra a fonte vigente e marcar como aprovada |
| Silverman-Andersen | As faixas 0 a 3, 4 a 6 e 7 a 10 vieram do motor copiado como "pendente de validação"; os descritores em português de cada item foram escritos por nós |
| Apgar | Confirmar os rótulos em português de cada item e se a faixa descritiva do 5º minuto deve aparecer |
| Westley | Confirmar as faixas (0 a 2, 3 a 7, 8 a 11, 12 a 17) |
| PECARN | Confirmar a tradução dos critérios e o texto do mecanismo grave por faixa de idade |
| Hidratação de manutenção | O motor aceita a partir de 3 kg e de 29 dias de vida, com tetos de 2.400 mL/dia e 100 mL/h; confirmar se são os limites desejados |
| Taxa de infusão de glicose | Confirmar faixas aceitas de concentração e vazão |
| IMC | Só calcula o número; a interpretação por escore Z ainda não está ligada |
| Crescimento | Validar a conversão por 30,4375 dias por mês, o arredondamento ao dia mais próximo até o dia 1856 e a troca de tabela aos 61 meses |
| Crescimento | Conferir os limites inclusivos e a classificação pelo Z já arredondado pelo motor a duas casas |
| Peso para a idade | Validar a faixa provisória de 0,3 a 150 kg e o aviso para confirmar peso fora de ±3 escores Z |
| Comprimento ou estatura para a idade | Validar a faixa provisória de 25 a 210 cm e a orientação de posição da medida aos 2 anos |
| IMC para a idade | Confirmar na referência de 2007 o rótulo obesidade para Z acima de +2 até +3 inclusive e obesidade grave somente acima de +3 |
| IMC para a idade | Definir com fonte a faixa plausível de entrada em kg/m². O motor só exige valor positivo e finito |
| Phoenix | Conferir as duas vinhetas, as unidades de plaquetas e dímero D e o uso da relação SpO₂/FiO₂ somente com SpO₂ ≤ 97%. Validar o aviso de zero ponto para dados ausentes, inclusive suporte respiratório. |
| Phoenix | Definir a orientação para recém-nascidos e prematuros e para idade acima de 216 meses, quando o motor deixa de pontuar a pressão média. |
| Pressão arterial | Conferir os percentis estimados com as tabelas da AAP 2017. O ajuste gaussiano tem erro de reconstrução de até 1,22 mmHg segundo NOTICE.md. Validar a interpolação por idade, a troca de comprimento para estatura aos 24 meses e a escolha da coluna mais próxima pelo CDC 2000. |
| Pressão arterial | Validar os rótulos para uma medida isolada e os cortes da [tabela 3 da AAP](https://doi.org/10.1542/peds.2017-1904), inclusive o menor limite por componente antes dos 13 anos e os limites absolutos a partir dos 13. |

## Calculadoras de fonte própria (22/12/2026)

Tubo traqueal, sequência rápida de intubação, sedação e analgesia, anestésico local, PAS, NIH e Wood modificada.
Capurro somático, Alvarado e PRAM entraram depois, com fonte de fora dos livros. Os números saem de `ESPECIFICACAO-CALCULADORAS-NOVAS.md` e `calculadoras-novas.json`, que ficam fora do repositório
(`~/PedQuestoes/conteudo-ped/claude/calculadoras/`). A página citada é a posição no arquivo digital do livro.

### Não programadas

- **New Ballard:** postura, sinal do xale e calcanhar-orelha só existem como desenho no livro. Falta figura ou descrição aprovada, e há dois rótulos suspeitos.
- **Capurro somatoneurológico:** a última opção do sinal do xale vale 16 pontos no material do Paraná e 18 em dois da UFPA. Falta conferir no artigo original, que é pago.

### Decisões que faltam, na ordem da especificação

1. PRAM, Capurro e Alvarado: ou o Tales indica uma fonte (artigo original ou diretriz) e a pediatra aprova, ou ficam New Ballard, NIH, Wood e PAS no lugar. **Hoje no site:** Capurro somático, PRAM e Alvarado entraram com fonte de fora dos livros, avisada na tela, ao lado de NIH, Wood e PAS.
2. Atropina abaixo de 5 kg: com mínimo de 0,1 mg (Tratado 2025) ou sem mínimo (USP e SOPERJ 2023). **Hoje no site:** abaixo de 5 kg a tela mostra as duas regras lado a lado.
3. PAS de 3 e de 7 pontos: qual faixa mostrar primeiro. A ficha propõe Tratado 2025, com a leitura da SOPERJ ao lado. **Hoje no site:** Tratado 2025 primeiro, SOPERJ ao lado, com alerta em 3 e em 7 pontos.
4. NIH com 11 pontos: manter como limite ou assumir uma das faixas. **Hoje no site:** mostrado como limite, com nota.
5. New Ballard: figuras de postura, xale e calcanhar-orelha, e os dois rótulos suspeitos. **Hoje no site:** não programado.
6. Cetamina na hipertensão intracraniana: os livros discordam; a ficha mostra o alerta e não bloqueia. **Hoje no site:** mostra a divergência e não bloqueia.
7. Succinilcolina após queimadura ou trauma: os prazos impressos se contradizem; a ficha bloqueia em qualquer prazo. **Hoje no site:** bloqueia em qualquer prazo e mostra as duas redações.
8. Tubo com cuff como primeira opção (Tratado v. 2, p. 1089, e USP, p. 118) contra o cap. de cirurgia do Tratado (p. 1730), que prefere sem cuff até 7 anos. A ficha propõe mostrar os dois calibres, com cuff primeiro. **Hoje no site:** mostra os dois calibres, com balonete primeiro, e a divergência em nota.

### Suspeitas de erro nos livros

Nenhuma entra como valor.

| Onde | O que |
|---|---|
| Tratado v. 2, p. 1730 | "16 + idade (anos)/4" para o tubo: faltam os parênteses. |
| Tratado v. 2, p. 1123 | Escore de asma do NIH: 11 pontos em duas faixas (8-11 e 11-15). |
| Tratado v. 1, p. 804 | New Ballard: ângulo do punho com 90° em -1 e em 0; lanugo 3 "áreas com pelos". |
| Tratado v. 2, p. 1198 | Midazolam contínuo em "mg/hg/h". |
| Tratado v. 2, p. 1169 | Cetorolaco "0,5 m/kg/dose". |
| USP, p. 1564 | Midazolam contínuo 0,05 a 2 mcg/kg/min, contra 1 a 18 mcg/kg/min na p. 205. |
| USP, p. 108 | Início do tiopental "2 a 5 s", repetindo os números da dose. |
| USP, p. 1580 | Morfina para 50 kg ou mais: repete 0,05 a 0,2 mg/kg sem teto na linha que deveria ter dose fixa. |
| USP, p. 1565 e 298 | Propofol contínuo listado no apêndice e não recomendado em crianças no cap. 16. |
| SOPERJ, p. 54 | Atracúrio citado entre os revertidos pelo sugamadex. |
| USP, p. 116 | Fórmulas do tubo com um parêntese sobrando; sem efeito no número. |
| SOPERJ, p. 184 | Fora do pedido, no capítulo de asma: salbutamol "máximo 5g". |
| Tratado v. 2, p. 1170 | Achada ao programar: a infusão de fentanil vem como 0,02 a 0,05 mcg/kg/min e, entre parênteses, 1 a 5 mcg/kg/h. 0,05 mcg/kg/min dá 3 mcg/kg/h, não 5. A linha ficou fora. |

### Escores com fonte de fora dos livros

A tela de cada um avisa que a tabela não está nos livros da biblioteca e dá o endereço da fonte.

| Ferramenta | Pendência |
|---|---|
| PRAM | **Falta a pediatra escolher a faixa.** CHU Sainte-Justine, que mantém o escore: 1 a 3, 4 a 7 e 9 a 12, com o 8 sem faixa. Jornal de Pediatria 2026: 0 a 4, 5 a 8 e 9 a 12. A tela mostra as duas lado a lado. JAMA Netw Open e SINA (2021) usam 8 a 12 como grave: com 8 pontos a tela avisa |
| PRAM | A tradução dos itens é nossa e não é validada |
| PRAM | Conferir a permissão de uso antes de publicar: a tabela foi adaptada com licença da Elsevier e a página do CHU Sainte-Justine reserva os direitos |
| Capurro somático | Decidir se fica ao lado do New Ballard. A conta segue a divisão por 7; a tabela de dias do AIDPI mostra 257 e 258 dias como 37 semanas, e a tela avisa |
| Alvarado | Confirmar se deve aparecer para criança. Faixas do próprio autor, sem conduta de alta. Os livros preferem o PAS, que vem antes na lista |
| Os três | Os artigos originais são pagos e não foram lidos inteiros |

### Outras conferências pedidas à pediatra

| Ferramenta | Pendência |
|---|---|
| Tubo traqueal | Arredondamento para o meio milímetro mais próximo, com os dois calibres no empate (idades ímpares). É proposta nossa |
| Tubo traqueal | A fórmula usa anos completos e começa depois de 2 anos e 0 mês. Aos 12 meses vale a linha de 1 a 2 anos |
| Tubo traqueal | Recém-nascido a termo: 3,0 mm no Tratado v. 1, p. 169, e 3,5 ou 3,5 a 4,0 mm na tabela da p. 829. A tela usa a p. 829 e mostra a outra em nota |
| Intubação | Succinilcolina também não é calculada nos cenários de trauma craniano (Tratado v. 2, p. 1115, manda evitar) |
| Intubação | Com exatamente 10 kg, a succinilcolina usa a faixa de cima (1 a 1,5 mg/kg) |
| Intubação | O máximo de 20 mg do etomidato só está no apêndice da USP e foi aplicado à dose do capítulo 4 |
| Intubação | Midazolam na hipotensão grave: o livro pede dose baixa e não diz quanto. A tela mostra a faixa usual com alerta |
| Intubação e sedação | A dose some da tela com: cetamina antes de 3 meses, etomidato na sepse, propofol na alergia a ovo ou soja, tiopental na porfiria |
| Sedação | A dose some da tela com: tramadol em convulsivos, flumazenil depois de mal epiléptico, cetorolaco antes de 6 meses |
| Sedação | Morfina passa para a dose fixa a partir de 50 kg; fentanil, acima de 50 kg. Aos 6 meses completos a morfina usa a faixa maior |
| Sedação | Naloxona decidida só pelo peso (20 kg), sem o critério de 5 anos da USP |
| Sedação | Tramadol: o máximo de 100 mg por dose só vale por via oral (USP, p. 1587). Máximo por dia: 400 mg na USP e 500 mg no Tratado v. 2, p. 1171 |
| Sedação | Tiopental ficou fora: a especificação só traz linha alternativa para esse uso |
| Sedação | Cetorolaco IV 0,5 mg/kg (USP, p. 1571), mostrado só em outras fontes: o trecho guardado na especificação fala em 1 mg/kg IM. Conferir a página |
| Anestésico local | A redução de 50% no recém-nascido só está escrita para a bupivacaína |
| Todas as novas | Limites de peso (1 a 100 kg), idade (até 18 anos), peso ao nascer (400 a 6.000 g) e frequência respiratória (5 a 120) são nossos, para barrar erro de digitação |
