# Parte 1 · A ideia em uma página, as decisões e o produto

## 1.1 A ideia

**Ped Questões é o Orto Questões da pediatria, com uma coisa a mais que a ortopedia não tinha: ferramentas de
plantão.** O aluno estuda para o TEP e para as provas de área de atuação com o mesmo método que já funciona no
Orto (questão oficial, comentário que é uma miniaula, revisão no dia certo, cronograma que decide por ele, resumo
na ordem do que cai). E, no meio do plantão, abre o mesmo site para calcular a dose de amoxicilina, montar a
folha de emergência por peso, conferir o Glasgow do lactente ou ver quais vacinas faltam. A ferramenta de plantão
traz o médico todo dia; o estudo vende a assinatura.

Tudo embalado num desenho animado de TV infantil, original, com três personagens (Pepê, o bebê; Gigi, a girafa;
Tatá, o tatu-bola) e uma casa-consultório em que cada página é um cômodo.

## 1.2 Para quem

| Público | Quantos (ordem de grandeza, a confirmar) | Do que precisa | O que paga |
|---|---|---|---|
| Residente de pediatria R1, R2, R3 | Milhares por ano no Brasil | TEP seriado, TEP no R3, plantão | Assinatura anual |
| Pediatra recém-formado que vai fazer o TEP | Milhares | Prova de título, 50 objetivas + discursiva | Semestral/anual |
| Pediatra fazendo área de atuação (Neonatologia, UTI, Emergência) | Centenas a milhares | Prova específica | Plano com a área |
| Estudante de Medicina e candidato a R1 | Dezenas de milhares | Pediatria para residência | Plano estudante (fase 2) |
| Médico generalista, de UPA, de PSF que atende criança | Muito grande | Calculadoras e escalas | Grátis (porta de entrada) |
| Enfermagem pediátrica e neonatal | Grande | Calculadoras de diluição, escalas | Grátis/futuro |

## 1.3 Decisões principais (o que este projeto recomenda)

| # | Decisão | Recomendação | Por quê |
|---|---|---|---|
| 1 | Mesmo código do Orto ou site separado? | **Mesmo código, como segunda especialidade**, com domínio, marca, banco e conteúdo próprios | Herda conta, pagamento, cronograma, revisão, simulados, flashcards, admin e testes sem manter tudo em dobro (Parte 3) |
| 2 | Mesmo Supabase ou novo? | **Projeto Supabase novo** | Dados de clientes, pagamentos e limites separados; o Orto não corre risco; métricas limpas (Parte 8) |
| 3 | Mesmo Mercado Pago? | **Mesma conta de vendedor, aplicação nova** (ou mesma aplicação com webhook novo), produtos com nome "Ped Questões" | Um CNPJ/CPF, extratos separados por aplicação (Parte 8) |
| 4 | Arte | **Desenho de TV infantil, original, em SVG**, três personagens | Pedido do Tales; leve; consistente; vira marca (Parte 4) |
| 5 | Personagens | **Pepê (bebê), Gigi (girafa), Tatá (tatu-bola)** | Papéis claros, silhuetas fortes, fauna brasileira (Parte 4) |
| 6 | O que lança primeiro | **Calculadoras (15) + TEP 1998-2019 comentado + treino/revisão/cronograma** | Calculadoras trazem tráfego; o TEP público dá o primeiro acervo (Parte 13) |
| 7 | Plano grátis | Calculadoras ilimitadas e sem login; 20 questões por dia; amostra de resumos | Porta de entrada larga (Parte 10) |
| 8 | Preço | Ancorar abaixo do Orto no lançamento: **R$ 34,90 mensal, R$ 29,90/mês semestral, R$ 24,90/mês anual**, com preço de inauguração garantido | Público maior e mais jovem; competir com cursinhos caros (Parte 10) |
| 9 | Diferencial de produto | **Treino da prova teórico-prática (casos discursivos)** | 60% da nota do TEP, e ninguém treina isso direito (Parte 5) |
| 10 | Quem escreve | Claude e Codex produzem; **a pediatra revisa e assina**; o Tales aprova | Credibilidade médica e segurança das doses (Parte 12) |

## 1.4 O que o Ped Questões é e não é

**É:** banco de questões oficiais comentadas; treino da discursiva; cronograma; revisão espaçada; resumos na
ordem da prova; flashcards; simulado nacional mensal; calculadoras e escalas com fonte; calendário vacinal e
curvas; ranking e ligas; tudo no celular, funcionando sem internet nas ferramentas.

**Não é:** prontuário; prescrição eletrônica; substituto de protocolo institucional; curso com professor ao vivo;
rede social. Não guarda dado de paciente.

## 1.5 Nome, marca e domínio

- Nome: **Ped Questões** (grafia alternativa aceita: PedQuestões). Fala: "Péd Questões".
- Assinatura: "Questões de pediatria comentadas e ferramentas de plantão."
- Domínio: **`pedquestoes.com.br`** (definido pelo Tales em 21/12/2026: "O site será pedquestoes.com.br"). Na
  consulta pública de 21/12/2026 ele aparecia sem registro, mas só fica garantido quando o Tales registrar no
  registro.br (Fase 0). Proposta: registrar também `pedquestoes.com`, redirecionando (Parte 15).
- Nome do repositório de ideias: `pediatriaquest` ("Pediatria Quest" é o nome de trabalho; a marca e o endereço
  usam "Ped Questões").
- Instagram: `@pedquestoes` (checar).
- Ligação com o Orto: rodapé discreto "Da mesma casa do Orto Questões"; a coruja do Orto aparece como figurante
  "prima" no Ped. Pacote combinado com desconto para quem assina os dois (Parte 10).

## 1.6 Métricas de sucesso (as que o painel precisa mostrar desde o dia 1)

| Métrica | Meta dos primeiros 6 meses (proposta) |
|---|---|
| Usuários únicos nas calculadoras por mês | 20 mil |
| Contas criadas | 5 mil |
| Conversão conta → assinante | 6% a 10% |
| Assinantes ativos | 400 a 600 |
| Retenção de assinantes no 3º mês | 75% |
| Questões oficiais comentadas no ar | 1.200 (TEP 1998-2019) + 300 de residência |
| Calculadoras revisadas pela pediatra | 30 |
| Nota média dos comentários | 8,5 de 10 |
| Erros de dose relatados e confirmados | **zero** (meta absoluta) |
