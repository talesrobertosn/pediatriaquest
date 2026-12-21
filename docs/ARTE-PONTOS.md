# Pontos de arte: o que o Orto mostra e o que o Ped precisa

Levantamento de 21/12/2026. Serve de lista de encomenda de ilustração. Nenhuma imagem foi gerada para este
documento. A direção está em [DIRECAO-DE-ARTE.md](DIRECAO-DE-ARTE.md).

## Como a arte está ligada hoje

- O Orto guarda a arte em `public/pixel`, `public/mascote`, `public/ranking`, `public/emblemas`, `public/eventos`,
  `public/conquistas` e `public/convite`. No Ped, todo pedido a essas pastas passa por `caminhoDaArte`
  (`src/especialidade/arte.ts`) e vira uma imagem transparente. Os bichos em pixel (`CorujaPixel`, `GatoPixel`,
  `DragaoPixel`) devolvem `null` com `artePixel` desligado.
- A Turma do Ped entra por um componente só: `src/especialidade/Personagem.tsx`. A arte fica em
  `src/especialidade/arte-ped/`.
- O quarto fica em `src/ped/QuartoDaTurma.tsx`.

## O que já existe de arte do Ped

| Peça | Arquivo | Observação |
|---|---|---|
| Quarto de dia | `arte-ped/dia.webp` (1672 x 941) | Luz da janela no chão de madeira |
| Quarto à noite | `arte-ped/noite.webp` | Abajur aceso |
| Retratos parados | `pepe.webp`, `gigi.webp`, `tata.webp` | Usados com "menos movimento" e em telas quietas |
| Folhas de 12 quadros | `pepe-quadros.webp`, `gigi-quadros.webp`, `tata-quadros.webp` | Só para o quarto |
| Pepê, 6 movimentos | `movimentos/pepe/`: aceno, palmas, esconde, leitura, soneca, festa | WebP animado |
| Gigi, 6 movimentos | `movimentos/gigi/`: orelhas, oculos, curiosa, leitura, soneca, festa | WebP animado |
| Tatá, 6 movimentos | `movimentos/tata/`: farejo, passos, bola, leitura, soneca, festa | WebP animado |

## Onde a Turma já aparece no Ped

| Tela | Arquivo | O que aparece |
|---|---|---|
| Início (sem acervo) | `src/ped/InicioPed.tsx` | O quarto com os três, dia no tema claro e noite no escuro |
| O projeto | `src/ped/SobrePed.tsx` | Gigi no cabeçalho e o bloco "Conheça a Turma" com os 18 movimentos |
| Acervo em preparo (treinar, resumos e outras) | `src/ped/AcervoEmPreparo.tsx` | Gigi lendo e ajeitando os óculos |
| Página não encontrada | `src/componentes/CenasPixel.tsx` (`MapaPerdido`) | Pepê brincando de esconder |
| Entrar (contas em preparo) | `src/paginas/Conta.tsx` | Tatá farejando e de patrulha |
| Espera de carregamento | `src/componentes/EsperaPixel.tsx` | Tatá parado (retrato) |

## Regra para todas as encomendas

Durante uma questão nenhum personagem se mexe. Nas linhas marcadas "questão" abaixo só entra peça parada, ou nada.

## Pontos de arte do Orto, tela por tela

"Hoje no Ped" é o que aparece com a arte do Orto desligada. "Recurso desligado" quer dizer que a tela nem abre no
Ped hoje (flag em `src/especialidade/ped.ts`); a peça só é necessária quando o recurso for ligado.

### Início e menu

| Ponto no Orto | Arquivo | Hoje no Ped | Peça do Ped |
|---|---|---|---|
| Diorama da vila (cena de dia, tarde e noite, estação a vapor) | `componentes/inicio/cena/CenaDiorama.tsx`, `EstacaoVapor.tsx`, `paginas/Inicio.tsx` | Vazio (a página herdada só abre com acervo) | O quarto da Turma (pronto). Falta uma versão larga do quarto para o herói com acervo, com espaço livre para os cartões |
| Jornada do aluno (trilha com marcos) | `componentes/inicio/jornada/Jornada.tsx` | Vazio | Trilha no chão do quarto: blocos, trenzinho e almofadas como marcos. Encomenda: 5 marcos |
| Caminho da prova | `componentes/inicio/CaminhoProva.tsx` | Vazio | Calendário de parede do quarto com a Gigi apontando (pose nova: Gigi apontando) |
| Painel de sequência de dias (chama) | `componentes/inicio/PainelSequencia.tsx`, ícone `ranking/chama.png` | Ícone vazio | Estrelinha que brilha no escuro (as da parede do quarto) em 3 tamanhos |
| Banners de destaque | `componentes/inicio/BannersDestaque.tsx` | Vazio | 3 recortes do quarto (lousa, estante, cabana) como fundo de banner |
| Topo da vila | `componentes/vila/TopoVila.tsx` | Vazio | Faixa do rodapé do quarto (chão de madeira com brinquedos) |
| Visitantes do menu (coruja e gato com falas) | `componentes/portal/Visitantes.tsx` | Nada | Pepê e Tatá com `Personagem` (aceno, farejo). Falas a escrever pelo redator |
| Fogueira do menu | `componentes/portal/FogueiraDoMenu.tsx` | Vazio | Abajur do quarto (aceso e apagado), 2 peças |
| Ícones do menu em pixel | `componentes/portal/IconePixel.tsx`, `componentes/IconePixel.tsx`, `public/pixel/*.png` (treinar, revisao, erros, simulado, ranking, flashcards, atlas, planos...) | Transparente | Conjunto de ícones no traço da Turma, contorno #3B2A3A. Encomenda: 12 ícones |

### Estudo

| Ponto no Orto | Arquivo | Hoje no Ped | Peça do Ped |
|---|---|---|---|
| Palco do Treinar (cena no topo) | `paginas/Treinar.tsx` | Vazio | Recorte do quarto na mesa de estudo, com a Gigi lendo (movimento pronto: leitura) |
| Sessão de questões: chama do combo | `paginas/Sessao.tsx` (questão) | Ícone vazio | Estrelinha parada. Sem animação |
| Sessão de questões: coruja na dica | `paginas/Sessao.tsx`, popup de dica (questão) | Nada | Retrato parado da Gigi, ou nada. Nunca animado |
| Pausa do pomodoro (coruja com café) | `componentes/PomodoroSessao.tsx` | Nada | Soneca de qualquer um dos três (pronto), só na pausa |
| Fim da sessão (coruja comemora) | `componentes/ModalFimSessao.tsx` | Nada | Os três em "festa" (pronto). Pose nova desejável: Turma abraçada |
| Resultado da sessão (biblioteca com coruja) | `paginas/Resumo.tsx` | Cena vazia | Quarto com confete e a Turma em festa. Encomenda: camada de confete sobre o quarto |
| Entrega do resultado (coruja voando) | `paginas/Resumo.tsx` | Nada | Tatá "passos" (pronto) |
| Revisão (cena) | `componentes/revisao/CenaRevisao.tsx` | Vazio | Recorte da lousa do quarto com o Pepê apontando (pose nova) |
| Caderno de erros | `paginas/CadernoErros.tsx` | Sem arte | Tatá socorrista com a maleta (pose nova: Tatá com maleta de primeiros socorros) |
| Estados vazios e de erro (coruja) | `componentes/Estados.tsx` | Só texto | `Personagem`: Gigi "curiosa" no vazio, Tatá "farejo" no erro (prontos) |
| Limite de respostas (cena) | `componentes/LimiteRespostas.tsx` | Fundo vazio | Quarto à noite com a Turma em soneca (pronto, falta recorte largo) |
| Desempenho (observatório, gato e coruja) | `paginas/Desempenho.tsx` | Cena vazia | Recorte da janela do quarto com a Gigi olhando as estrelas (pose nova: Gigi com luneta) |

### Conta e entrada

| Ponto no Orto | Arquivo | Hoje no Ped | Peça do Ped |
|---|---|---|---|
| Cena do portal de entrada (salão do castelo, esqueleto, coruja no painel) | `componentes/acesso/CenaPortal.tsx`, `CorujaDoPainel.tsx`, `QuestaoAcesso.tsx` | Não abre: as contas estão em preparo | A porta do quarto entreaberta com a Turma espiando. Encomenda: cenário novo "porta do quarto", dia e noite |
| Mascote do acesso (herói por estágio) | `componentes/MascoteAcesso.tsx`, `public/mascote/heroi-*.png` | Vazio | Pepê em 3 idades de estudo (pose nova, a decidir com o Tales) |
| Passaporte da conta (coruja carimba) | `componentes/conta/Passaporte.tsx` | Nada | Tatá carimbando (pose nova) |
| Confirmar e-mail | `componentes/ModalConfirmarEmail.tsx` | Nada | Tatá "passos" levando uma carta (pose nova: Tatá com envelope) |

### Recursos desligados no Ped

| Ponto no Orto | Arquivo | Hoje no Ped | Peça do Ped |
|---|---|---|---|
| Biblioteca e sala de leitura (salão, coruja, mesa) | `biblioteca/sala/*` | Recurso desligado | Estante do quarto em tela cheia |
| Cronograma (torre e oficina) | `componentes/cronograma/CenaTorre.tsx`, `CenaOficina.tsx`, `VisitaCronograma.tsx` | Sem cena | Calendário de parede e a lousa |
| Flashcards (arquivo) | `componentes/flashcards/CenaArquivo.tsx`, `paginas/CentralFlashcards.tsx` | Recurso desligado | Caixa de brinquedos com cartões |
| Ranking, ligas e salão dos cem | `componentes/cem/*`, `paginas/Ranking.tsx`, `RankingCripta.tsx`, `public/ranking` | Recurso desligado | Pódio de blocos de montar; medalhas de papel coladas na parede |
| Emblemas, medalhas e inventário | `componentes/Medalha.tsx`, `Inventario.tsx`, `CaixasAssinante.tsx`, `public/emblemas` | Recurso desligado | Adesivos e desenhos presos à parede, um por conquista |
| Conquistas | `conquistas/CartaoConquista.tsx`, `public/conquistas` | Recurso desligado | Mesmo conjunto de adesivos |
| Classificações | `paginas/Classificacoes.tsx` | Recurso desligado | A definir |
| Videoaulas (quadro, aviso, coruja das aulas) | `videoaulas/*` | Recurso desligado | Gigi professora na lousa (pose nova) |
| Planos e assinatura | `paginas/Assinatura.tsx`, `DetalhesAssinatura.tsx`, `componentes/vendas/CartoesPlanos.tsx` | Recurso desligado | A Turma na cabana. Só quando houver plano |
| Indique e convite | `paginas/Indicar.tsx`, `componentes/SecaoIndique.tsx`, `convite/*`, `componentes/convite/CartaConvite.tsx` | Recurso desligado | Carta desenhada pelo Pepê |
| Eventos, encontros e Natal | `eventos/*`, `natal/*`, `componentes/portal/NatalMenu.tsx` | Recurso desligado | Enfeites no quarto por data. Só com pedido do Tales |
| Sala dos bichos | `paginas/Bichos.tsx` | Recurso desligado | Não se aplica: a Turma mora no quarto |

## Resumo das encomendas novas

Poses: Gigi apontando, Gigi com luneta, Gigi professora na lousa, Pepê apontando, Pepê em 3 idades de estudo, Tatá com
maleta, Tatá carimbando, Tatá com envelope, Turma abraçada.

Cenários e recortes: quarto largo para o herói com acervo, porta do quarto (dia e noite), recortes do quarto (lousa,
estante, cabana, janela, mesa de estudo, chão com brinquedos), camada de confete, abajur aceso e apagado.

Miúdos: estrelinha em 3 tamanhos (no lugar da chama), 12 ícones de menu, adesivos de conquista.

As sugestões de peça são proposta do levantamento. Quem decide o que entra é o Tales.
