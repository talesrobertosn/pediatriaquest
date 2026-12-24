# Atlas 3D de anatomia

Rota `#/atlas[/<região>]?e=<id>&f=<proximal|diafise|distal>&lado=d|e&m=corpo&c=<camadas>`. Abre em tela cheia por cima
do site; o X volta à página de onde a pessoa veio. No menu: Ferramentas de estudo, "Atlas 3D", selo Novo.

## De onde veio

Portado do Atlas 3D do Orto Questões (mesmo dono, com autorização) em 21/12/2026: motor (`motor/`), dados (`dados/`),
telas (`ui/`) e folha de estilo (`atlas.css`). `ped.tsx` é a ponte com o site do Ped (ícones, endereço, preferências
no aparelho) e `PaginaAtlas.tsx` é a entrada da rota.

O que mudou em relação ao Orto:

- Acesso por camada como no Orto. Visitantes veem ossos, a conta grátis também vê músculos e assinantes podem ligar todas as camadas.
- Saíram as partes que dependiam do acervo do Orto: questões ligadas a cada osso, classificações de fratura da
  Biblioteca, "o que cai", o atalho do ultrassom e o "ver no atlas" dentro da questão.
- O modo de abertura se chama Locomotor (no Orto, Ortopedia). O Corpo inteiro é igual.
- Tela cheia também no computador (no Orto é uma janela com a página anterior atrás).
- Cores, fontes e botões do Ped; o começo de `atlas.css` traduz os nomes de cor do Orto para os tokens do Ped.

## Como funciona

- Nada do atlas entra no resto do site: `src/App.tsx` importa `PaginaAtlas` com `lazy`, e three.js, o motor e a folha
  de estilo saem num pacote próprio. O Teste-se sai num segundo pacote, baixado só quando abre.
- Modelos em `public/atlas3d/v1/` (GLB com Draco). Cada camada é baixada quando é ligada e fica no Cache Storage
  (`atlas3d-v1`). Abrir o atlas baixa só os ossos e os catálogos.
- Motor (`motor/Motor.ts`): desenha sob demanda, baixa a resolução durante o giro, seleciona por raio (clicar de novo
  no mesmo ponto pega a estrutura de baixo), foca, isola, esconde, corta e troca de vista.
- Preferências (favoritas, recentes, guia visto, nomes no modelo) em `localStorage`, chave `ped:atlas3d:preferencias`.

## Conteúdo

Nomes, hierarquia, fichas e visualizações prontas vêm dos dados do Orto, sem acréscimo. O banco anatômico
(`anatomia.json`) foi escrito para ortopedia: a ficha diz a fonte de cada registro. Os modelos são de adulto.
Licenças e créditos: `public/atlas3d/v1/LICENCAS.md` e `AVISOS-DE-TERCEIROS.md`.
