# O que cada página mostra a cada pessoa

Pedido do Tales em 22/12/2026. O modelo é o do Orto Questões, adaptado ao Ped.

## Como funciona por dentro

- **Um lugar só decide:** `src/treino/niveis.ts`. A situação da conta (`situacaoConta.ts`) vira um nível, e a tabela `PEDE` diz o nível que cada recurso exige. Hoje existem dois níveis, visitante e conta. Um terceiro entra no fim de `NIVEIS`, ganha a sua linha em `nivelDe`, e os recursos dele mudam de nível na tabela.
- **Um convite só:** `src/componentes/ConviteConta.tsx`, com quatro formas: a página inteira (`ExigeConta`), a janela sobre a tela (`PortaoConta`), o corte com as linhas esmaecidas (`CorteConta`) e os dois botões (`BotoesConta`). Todas guardam onde a pessoa estava. Depois de entrar, ela volta ao mesmo lugar; numa questão, volta com a alternativa marcada, ainda por confirmar.
- **Páginas de exemplo:** `src/componentes/Exemplo.tsx` e `src/treino/modelo/`. É a página de verdade com um estudo inventado. O que ela tentaria gravar fica só na memória. As questões do exemplo entram em número igual por tema, para o exemplo não contar quais temas mais caem.
- **Enquanto a conta é conferida**, aparece "Conferindo sua conta…". Quem está logado não vê convite passar pela tela.
- **O bloqueio é de interface.** Os arquivos do conteúdo são públicos e quem souber procurar os encontra. O que está fechado não vai para a página.
- Sem servidor de contas configurado (desenvolvimento local), tudo fica aberto.

## Página por página

| Página | Visitante | Com conta |
|---|---|---|
| Treinar | Abre e monta o filtro. Não vê quantas questões há em cada assunto, porque essa conta é o ranking dos temas. | Tudo |
| Questão (sessão, avulsa, Por prova, Ped Simulados, simulado com tempo) | Lê o enunciado e as alternativas, passa de uma questão a outra, marca e risca. Responder, entregar, marcar certeza, favoritar, anotar e marcar para rever abrem o convite. Gabarito e comentário não aparecem. | Tudo |
| Questão na página inicial | Marca a alternativa; o gabarito pede a conta (já era assim). | Tudo |
| Desempenho, Cronograma, Conquistas, Minha página | Página de exemplo, com a faixa "Exemplo: entre para ver o seu" sempre à vista. Tocar em qualquer ponto abre o convite. | Os próprios dados |
| Perfil, Preferências, Histórico e Dados, dentro de Minha página | Convite | Tudo |
| Revisão, Caderno de erros, Favoritas | Convite, como no Orto | Tudo |
| Temas que mais caem | Os 5 primeiros assuntos. No lugar do resto, linhas sem texto e o convite. | A lista inteira |
| Resumos, a lista | Aberta, sem a contagem de questões por tema, sem a fileira "Mais cobrados nas provas" e sem a ordem por número de questões. A busca só procura na parte aberta dos textos. | Tudo |
| Resumo | O primeiro quarto do texto. Depois, o convite. Grifo, nota, marcador e favorito pedem a conta. | O texto inteiro |
| Caderno de leitura | Convite | Tudo |
| Flashcards | A lista de baralhos fica aberta. Estudar e ver os cartões pedem a conta, como no Orto. | Tudo |
| Calculadoras | Abre, vê os campos, a explicação e a fonte. Preencher e fixar no início pedem a conta. O aviso de versão de teste continua. | Tudo |

## Detalhes que valem lembrar

- **Os 25% do resumo** são contados pelo tamanho do texto (`src/biblioteca/porta.ts`), sem a capa. Na tela, o ponto exato varia um pouco com a largura e com as tabelas.
- **Respostas antigas:** quem respondeu neste navegador antes de o site pedir a conta não perde nada. A sessão antiga fica guardada, e a visita abre outra, limpa.
- **Decisões do Tales em aberto:** se 5 assuntos é um bom começo de lista, e se os flashcards devem mostrar alguns cartões antes do convite.
