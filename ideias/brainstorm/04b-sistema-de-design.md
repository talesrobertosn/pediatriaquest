## 4.8 Sistema de design (tokens e componentes)

### Tokens

```css
:root {                     /* dia */
  --ped-fundo: #FFF8EE;      --ped-cartao: #FFFFFF;     --ped-cartao-2: #FFF1DD;
  --ped-texto: #3B2A3A;      --ped-texto-2: #6F6080;    --ped-traco: #EADFD0;
  --ped-marca: #2BB3A3;      --ped-marca-forte: #178C80; --ped-marca-veu: #DDF5F1;
  --ped-quente: #FF9F7A;     --ped-sol: #FFD24D;        --ped-ceu: #6EC1FF;
  --ped-acerto: #2F9E5A;     --ped-erro: #D6454B;       --ped-aviso: #C98A10;
  --ped-dose-alerta: #E5484D;
  --raio-1: 8px; --raio-2: 14px; --raio-3: 22px; --raio-pilula: 999px;
  --e-1: 4px; --e-2: 8px; --e-3: 12px; --e-4: 16px; --e-5: 24px; --e-6: 32px; --e-7: 48px; --e-8: 64px;
  --sombra-1: 0 2px 0 #EADFD0;          /* sombra "de papel": sólida, curta, sem desfoque */
  --sombra-2: 0 4px 0 #E2D3C0;
  --contorno: 2px solid #3B2A3A;        /* para elementos "desenhados" (botões principais, cartões-herói) */
  --fonte-titulo: "Baloo 2", "Fredoka", system-ui, sans-serif;
  --fonte-texto: "Inter", "Nunito Sans", system-ui, sans-serif;
}
:root[data-tema="escuro"] { /* "hora de dormir" */
  --ped-fundo: #1E1A2E; --ped-cartao: #2A2440; --ped-cartao-2: #332C4D;
  --ped-texto: #F5EFFF; --ped-texto-2: #C7BCE0; --ped-traco: #3D355A;
  --ped-marca: #4FD1C1; --ped-marca-forte: #7FE3D6; --ped-marca-veu: #1F3B3E;
  --sombra-1: 0 0 0 1px #3D355A; --sombra-2: 0 0 0 1px #4A4170;
}
```

### Tipografia (escala)

| Uso | Fonte | Tamanho/peso |
|---|---|---|
| Título de página | Baloo 2 | 32 (celular) / 44 (computador), 700 |
| Título de seção | Baloo 2 | 22 / 28, 700 |
| Título de cartão | Baloo 2 | 18, 600 |
| Corpo | Inter | 17, 400, entrelinha 1,6, coluna até 72 caracteres |
| Enunciado e comentário | Inter | 18, 400, entrelinha 1,65 |
| Rótulo | Inter | 13, 700, caixa alta, espaçamento +0,06em |
| Número grande (resultado de dose, nota) | Baloo 2 | 40 a 56, 700, números tabulares |

### Componentes

- **Botão principal**: fundo água-marinha, texto branco, contorno ameixa de 2 px, sombra de papel embaixo (4 px);
  ao pressionar, "afunda" (sombra some, desce 2 px). Altura 48 px (celular) e 44 px (computador).
- **Botão secundário**: fundo cartão, contorno ameixa, texto ameixa.
- **Botão de perigo/dose**: tomate, só para "tirar do ar", "excluir" e emergência.
- **Cartão**: fundo branco, raio 22, traço `--ped-traco`, sombra de papel; cartões-herói com contorno desenhado.
- **Chip/pílula**: raio total, 32 px de altura, ícone desenhado opcional.
- **Etiqueta de área**: pílula com a cor da área a 20% e o texto em ameixa.
- **Selos**: "Novo" (sol), "Assinante" (pêssego com cadeado desenhado), "Diretriz atualizada" (céu com seta
  circular), "Revisada em" (verde-folha).
- **Balão de personagem**: fundo creme, contorno ameixa, rabinho apontando para o personagem; máximo 2 linhas;
  sempre com botão de fechar; nunca em cima do enunciado.
- **Ícones**: desenhados no estilo da casa (traço de 2 px, cantos redondos, preenchimento chapado), 24, 32 e 48 px.
  Conjunto inicial de 60 ícones (seringa, mamadeira, balança, régua, termômetro, pulmão, coração, cérebro,
  estetoscópio, carteirinha, calendário, troféu, estrela, livro, TV, ambulância...).
- **Campo de número (peso)**: grande (56 px), teclado numérico no celular, botões − e + de 0,1 kg e 1 kg, unidade
  fixa ao lado, validação viva.
- **Resultado de calculadora**: número grande, unidade por extenso, linha de limites, faixa de alerta.
- **Barra de progresso com o Pepê**: trilho de 10 px com bolinhas; o Pepê engatinha por cima.
- **Cartela de adesivos**: 7 círculos tracejados; o adesivo "cola" com uma animação de 300 ms.

### Movimento e som

- Duração padrão 200 ms (entrada), 150 ms (saída), curva elástica suave só nos personagens; interface sem
  elasticidade.
- Personagens: piscar a cada 4 a 7 s, respiração lenta, reação a acerto (pulo curto) e a erro (beicinho de 600 ms).
- `prefers-reduced-motion`: personagens estáticos, sem rolagem do Tatá (troca por barra simples).
- Sons opcionais e desligados por padrão: "plim" de acerto (xilofone), "bloop" de erro, chocalho ao ganhar adesivo.

### Acessibilidade (inegociável, herdada do Orto)

Contraste AA (4,5:1) em todo texto, inclusive sobre as cores de área; foco visível (anel água-marinha de 3 px);
navegação completa por teclado; alvos de 44 px; textos alternativos; nada de informação só por cor (acerto tem
ícone e palavra); arte decorativa com `aria-hidden`; leitura de tela testada nas calculadoras (o resultado é
anunciado quando muda).
