# Gigi Investiga

A página usa as pinturas em `src/arte/investiga/`. As capas mostram a Gigi examinando o prontuário em branco. No painel de trabalho ela fica no cabeçalho. Durante o caso só aparece no resultado de um diagnóstico correto.

## Pinturas e enquadramento

As versões com febre e sem febre têm o mesmo enquadramento. Os arquivos menores têm 800 px de altura e são usados em telas de até 760 px de largura. As figuras mantêm a transparência e as proporções originais. A cena ocupa 38 das 100 partes da grade no computador. Até 900 px em retrato, fica sobre o painel clínico.

| Arquivo | Pixels | Bytes |
|---|---:|---:|
| capa-dia.webp | 900 × 506 | 127446 |
| capa-noite.webp | 900 × 506 | 110212 |
| crianca-800.webp | 438 × 800 | 80256 |
| crianca-febre-800.webp | 438 × 800 | 80090 |
| crianca-febre.webp | 656 × 1199 | 143166 |
| crianca.webp | 656 × 1199 | 143336 |
| lactente-800.webp | 600 × 800 | 112848 |
| lactente-febre-800.webp | 600 × 800 | 112972 |
| lactente-febre.webp | 768 × 1024 | 151000 |
| lactente.webp | 768 × 1024 | 153234 |

## Áreas de toque

Em `src/investiga/Cena.tsx`, cada linha de `corpo` define o nome da região e dois pares de coordenadas. As porcentagens incluem as margens transparentes da pintura. A origem é o canto superior esquerdo. X cresce para a direita e Y para baixo. Cada ponto aceita toques num raio de 22 px. Se os raios se cruzarem, vale o centro mais próximo. Cada região também tem um botão independente de pelo menos 44 × 44 px, acessível por Tab e ativado por Enter ou espaço.

| Região | Criança X | Criança Y | Lactente X | Lactente Y |
|---|---:|---:|---:|---:|
| Cérebro | 47 | 5 | 48 | 10 |
| Cabeça | 59 | 10 | 60 | 18 |
| Olhos | 44 | 14,5 | 45 | 27 |
| Ouvidos | 64 | 17 | 73 | 32 |
| Garganta | 50 | 25 | 52 | 41 |
| Peito | 55 | 34 | 57 | 47 |
| Pele | 26 | 41 | 16 | 49 |
| Barriga | 51 | 47 | 53 | 55 |
| Urina | 48 | 58 | 50 | 66 |
| Braços e pernas | 60 | 74 | 70 | 75 |

Os botões se alternam entre esquerda e direita, com centros a 10%, 30%, 50%, 70% e 90% da altura. As linhas ligam os botões aos pontos. Com o painel ampliado no celular, os botões de texto passam para o painel. Em Hipóteses e Caso clínico, a pintura não recebe toques.

## Faixa de idade

A régua percorre as cinco faixas de navegação. Use os botões, arraste ou pressione as setas sobre o controle. O arraste só confirma a escolha ao soltar. O painel mantém a seleção de dias de vida e as subdivisões clínicas do banco.

O lactente aparece nas duas faixas de recém-nascido, nas duas de lactente e na opção conjunta de 1 a 2 anos. Como esta última não distingue as idades, a ilustração acompanha o início da faixa. A partir de 3 a 5 anos, ou sem idade informada, aparece a criança em pé. A imagem muda com os achados positivos de febre. No caso clínico, só entram pistas já reveladas até a confirmação do diagnóstico.

## Mapa

As medidas são porcentagens da pintura inteira, a partir do canto superior esquerdo.

| Região | X | Y | Largura | Altura |
|---|---:|---:|---:|---:|
| Casa | 3 | 10 | 27 | 28 |
| Creche | 33 | 10 | 30 | 30 |
| Cidade | 69 | 1 | 31 | 38 |
| Mata | 0 | 42 | 30 | 58 |
| Rio | 36 | 46 | 28 | 54 |
| Sítio | 67 | 46 | 32 | 45 |
