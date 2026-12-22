# Página de questão: Orto e Ped, linha a linha

Levantamento de 22/12/2026, com o Orto como padrão (`src/componentes/CartaoQuestao.tsx`, `src/paginas/Sessao.tsx`,
`src/paginas/Resumo.tsx` e componentes ligados). A coluna "Antes" é o Ped de antes deste ramo.

## 1. Tudo o que a página tem

### Antes de responder

| Item | No Orto | Antes, no Ped | O que foi feito |
|---|---|---|---|
| Confiança | Três segmentos sempre à vista; "Tenho certeza" já marcado; clicar troca e nunca desmarca | Opcional, começava sem marca | Copiado. Toda resposta do treino leva a confiança |
| Teclas S, D, C e Enter | Certeza, dúvida, chute e responder | S, D e C desmarcavam | Copiado |
| Dica | "Acerto com dúvida ou chute volta antes para revisão." | Outro texto | Copiado |
| Botão | "Escolha uma alternativa", depois "Responder B" | "Confirmar resposta" | Copiado |
| Celular | Com alternativa marcada, confiança e botão ficam presos embaixo | Era preciso rolar | Copiado, acima da navegação do Ped |
| Clique na alternativa | Marca; clicar de novo não desmarca; arrastar o mouse seleciona texto e não marca | Clicar de novo desmarcava | Copiado |
| Riscar | Tesoura ou Shift com o número | Já tinha | Mantido, com desfazer |
| Grifar | Botão ao lado do texto selecionado | Botão fixo embaixo | Botão junto da seleção; "Desfazer último grifo" |
| Etiquetas | Olho e tecla E | Já tinha | Mantido; aparecem sozinhas depois da resposta |
| Favoritar, marcar para rever, copiar link | F, R e botão | Já tinha | Mantido, com "Desfazer" da última ação |
| Ordem nova na revisão | Ligada de fábrica, com aviso e "Ver na ordem da prova" | Desligada de fábrica e sem volta à ordem da prova | Copiado |
| Recuperação ativa | "Antes das opções, tente lembrar." nas revisões, se a pessoa ligar | Não tinha | Criado; liga na aba Revisão |
| Linha de teclas | Opção nas preferências | Já tinha | Texto do Orto |
| Questão sem enunciado | Não existe | Mandava abrir o PDF da instituição | Texto novo, sem link para fora |

### A rolagem

| Momento | No Orto | Antes, no Ped | O que foi feito |
|---|---|---|---|
| Ao marcar | Não rola; no celular o botão vem até o dedo | Não rolava | Copiado |
| Ao errar | Rola uma vez até o começo do comentário, quando ele já carregou | Rolava sempre, até o resultado | Copiado |
| Ao acertar | Não rola | Rolava | Copiado |
| Ao reler uma respondida | Não rola | Não rolava | Mantido |
| Ao trocar de questão | Sobe só até o começo do cartão, abaixo da barra fixa | Ia ao topo da página | Copiado |
| Movimento reduzido | Sem animação | Já respeitava | Mantido em tudo o que é novo |

### Depois de responder

| Item | No Orto | Antes, no Ped | O que foi feito |
|---|---|---|---|
| Resultado | Selo, frase com o nome, letra marcada, quando volta | Já tinha | Textos do Orto |
| Turma | Porcentagem por alternativa e "acertaram de primeira" | Já tinha | Mantido |
| Comentário | Conceito, por que a certa, por que as outras, apoio | Tinha, com o selo "aguardando revisão da pediatra" | Selo retirado; com ordem nova, as letras seguem a tela |
| Links para fora | Não tem | "Consultar caderno original", "Abrir PDF na página N" e "Abrir a fonte oficial" | Retirados. As referências ficam como texto |
| Nota do comentário | 1 a 10 em régua, motivo até 5, frase, relato, "mudar" | Não tinha | Criado; guarda no aparelho e reenvia |
| Modo leitura | L, por questão, só depois de responder | Valia para a sessão toda | Copiado |
| Minhas anotações | No pé, com contador | Tinha | Passou para o pé; tecla A |
| Histórico desta questão | No pé | Ficava junto do resultado | Passou para o pé |
| Relatar erro | No pé; abre também pela nota baixa | Tinha, só pelo botão | Ligado à nota do comentário |
| Próxima | No pé, na barra do alto e nas setas | Barra presa embaixo | Copiado |
| Questão avulsa | "Treinar este tema" e "Montar outra sessão"; mostra a resposta do dia | Terminava em um resultado de uma questão | Copiado |

### Sessão

| Item | No Orto | Antes, no Ped | O que foi feito |
|---|---|---|---|
| Barra do alto | Fixa, com progresso, relógio, mapa e Próxima | Não era fixa | Copiado |
| Linha viva | Placar, cinco e dez seguidas por um instante | Sequência no resultado | Copiado |
| Cronômetro por questão | Só com a página visível | Contava com a aba escondida | Copiado; o relógio da sessão segue correndo |
| Aviso de tempo | Aos 15 e aos 5 minutos | Não tinha | Copiado |
| Pomodoro | Tem | Já tinha | Mantido |
| Mapa | Tecla M | Já tinha | Mantido |
| Trocar arrastando | Tem, com dica de 3 s uma vez por sessão | Não tinha | Copiado. A dica é só texto: nenhum personagem se mexe durante a questão |
| Setas laterais e menu "…" | Tem | Não tinha | Copiado |
| Preferências | Título e explicação | Só o título | Copiado |
| Simulado | Sem confiança e sem gabarito até entregar | Perguntava a confiança | Copiado |
| Discursiva | Compara com a resposta esperada e se avalia | Só registrava | Copiado. Só aparece quando a questão tiver comentário; hoje nenhuma discursiva tem |
| Fim da sessão | Cartão ao responder a última e botão "Concluir" | Não tinha | Criado, com a turma do Ped |
| Resultado | Números, folha, tempo, confiança, temas, lista, CSV, imprimir | Só o total | Copiado |
| Erros depois da sessão | Leve, moderada, agressiva, misturando assunto e data | Não tinha | Copiado |
| Resultado da revisão | O que avançou e próximos agendamentos | Não tinha | Copiado |

## 2. Para onde vai cada dado

| Dado | No Orto alimenta | No Ped |
|---|---|---|
| Resposta | Desempenho, revisão, caderno de erros, temas, conquistas, sequência, cronograma | Já alimentava tudo isso; agora também o resultado e os erros anteriores |
| Confiança | Intervalos da revisão, "Sua sensação combina com o resultado?", erros com certeza | Ligado. Sem trocar a marca, vale certeza, inclusive nas respostas antigas do treino. Entrou o grupo "Com certeza" no caderno de erros e "Marcar todas como vistas" no desempenho |
| Confiança no simulado | Vale certeza | **Diferente de propósito:** fica de fora, porque ali ninguém pergunta |
| Tempo | Ritmo no desempenho, resultado, tempo previsto das revisões | Ligado |
| Autoavaliação da discursiva | Acerto, revisão e desempenho | Ligado; a cópia de segurança preserva |
| Nota do comentário | Painel do administrador. Não aparece no desempenho | Igual: painel "Notas e relatos", com faixas, distribuição, semanas, motivos e reescritas |
| Relato de erro | Fila do administrador | A função já existia sem tela; agora há resolver, descartar e reabrir |
| Anotação e favorita | Caderno e favoritas | Já ligado |

## 3. O que ficou de fora

| O que | Por quê |
|---|---|
| Nota estimada | A classificação do acervo é parcial e não há base para a régua (decisão já registrada em `desempenho/Pagina.tsx`) |
| Assinatura e limite diário, ranking, Simulado Nacional, e-mails de marco | O Ped não tem essas partes |
| Videoaulas, atlas do Orto e planejador ligados à questão | O Ped não tem esse conteúdo |
| Emblemas de calibragem | O álbum pede arte nova, aprovada |
| Mapa de pontos e achados em frase no painel das notas | A lista por faixa já leva à questão; vale quando houver muitas notas |
| Mascote dando a dica de troca | A direção de arte pede personagens parados durante a questão |

## 4. Depende do banco

`supabase/migrations/20261222200000_avaliacoes_comentario_ped.sql` guarda as notas e abre o painel. Sem ela, a nota
fica no aparelho, a tela não mostra erro e o envio é tentado de novo em outra visita. A lista de relatos usa a migração
`20261222141000_relatos_ped.sql`. Um comentário mudado pelo editor do site mantém a data original, então o "efeito das
reescritas" só enxerga as versões publicadas pelos arquivos.
