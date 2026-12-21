# Ombro direito: de onde vem cada coisa

## Malhas

Todas as peças vêm do Atlas Ortopédico 3D do OrtoQuestões, que usa as malhas do **BodyParts3D** (Database Center
for Life Science, CC BY-SA 2.1 Japão) e do **Z-Anatomy** (CC BY-SA 4.0), via Anatomy Atlas 3D. O volume de tecidos,
os tendões, a bolsa, a cartilagem, a pele, as paredes dos vasos, o epineuro e o corte anatômico são derivados dessas
malhas e seguem a mesma licença, CC BY-SA, com o crédito aos dois projetos (também na tela, em "Créditos").

Camadas usadas: osso, músculo, tecido conjuntivo, fáscia, vasos e nervos (`caixa.ts`). Na caixa há 31 nervos do lado
direito (`nervos.ts`) e as artérias e veias do ombro, da axila e do braço proximal; os vasos do pulmão e do diafragma
ficam de fora (`papel.ts`).

## Motor de ultrassom

Insonate, de kenshln47, licença MIT (`src/ultrassom/motor`, sem alterações).

## Números

Nenhum valor normal (espessura, área, profundidade de estrutura) é mostrado na tela. Os parâmetros de montagem e de
desenho estão em `docs/ultrassom/REVISAR.md`, todos marcados como sem fonte até a revisão médica. Regra do Tales
(03/12/2026): só entra número com a fonte citada (autor, revista, ano).
