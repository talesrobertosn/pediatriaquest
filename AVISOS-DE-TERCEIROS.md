# Avisos de terceiros

O Ped Questões usa código aberto dos projetos abaixo. Os textos originais das licenças estão dentro de cada pasta
em `terceiros/`. Estes autores não são parceiros nem revisores do Ped Questões.

- **sferurek/PedsCore** (https://github.com/sferurek/PedsCore), commit `fba367fc76cf2aef7229291f9e82bf245f49fba5`. MIT. Copyright (c) 2026 Sergio Fernández. Pasta `terceiros/pedscore-core/`.
- **ssk185-ux/pediatric-calculators** (https://github.com/ssk185-ux/pediatric-calculators), commit `cc3affaab369225507d3a3b87ca96135b9d66ae0`. MIT. Copyright (c) 2026 APPNA Pediatrics calculator contributors. Pasta `terceiros/pediatric-calculators/`.
- **iurileao-hub/pedi-growth** (https://github.com/iurileao-hub/pedi-growth), commit `39567d8ba9c6619d10ee94132e4da9f93ccf8ac5`. MIT (código); dados com termos próprios, ver `NOTICE.md`. Copyright (c) 2026 Iuri Leão de Almeida. Pasta `terceiros/pedi-growth/`.
- **iurileao-hub/pedi-bp** (https://github.com/iurileao-hub/pedi-bp), commit `627c84cf106ba62a6a264060a82556e53a819d0f`. MIT (código); dados com termos próprios, ver `NOTICE.md`. Copyright (c) 2026 Iuri Leão de Almeida. Pasta `terceiros/pedi-bp/`.
- **sahinparlak/tpn-calculator** (https://github.com/sahinparlak/tpn-calculator), commit `a9f92e980c0c924b8cb2e45a09790e086d9e38d3`. MIT. Copyright (c) 2026 Sahin Parlak. Pasta `terceiros/tpn-engine/`.
- **CU-DBMI-Peds/phoenix** (https://github.com/CU-DBMI-Peds/phoenix), commit `4f091024dd1b44a0008381cc8599028dafa51ea0`. MIT. Copyright (c) 2024 Peter E. DeWitt, Seth Russell, Margaret N. Rebull, L. Nelson Sanchez-Pinto, Tellen D. Bennett. Pasta `terceiros/phoenix/`.
- **FlatNineOrg/medilab-pediatric-growth-calc** (https://github.com/FlatNineOrg/medilab-pediatric-growth-calc), commit `d18546a858a061ae0dfeb6ee727f5b7e6f4a6ef4`. MIT. Copyright (c) 2026 Mike Rubini. Pasta `terceiros/medilab-growth/`.

Ferramentas de desenvolvimento (não vão para o site): vitest, typescript e tsx, todas MIT.

Dados de referência embutidos nesses projetos e seus titulares: Organização Mundial da Saúde (padrões de
crescimento de 2006 e referência de 2007); CDC (curvas de 2000); Brooks e colaboradores, 2011 (paralisia
cerebral); Zemel e colaboradores, 2015 (síndrome de Down); Flynn e colaboradores, 2017, e NHLBI (pressão
arterial); Jardim e colaboradores, 2020, estudo ERICA; Lo e colaboradores, 2013; Gemelli e colaboradores, 1990;
diretrizes ESPGHAN/ESPEN/ESPR/CSPEN de 2018 (nutrição parenteral); Sanchez-Pinto, Bennett e colaboradores, 2024
(critérios Phoenix).

## Atlas 3D de anatomia

O Atlas 3D (`src/atlas3d/` e `public/atlas3d/v1/`) foi portado do Atlas 3D do Orto Questões, do mesmo dono. Os modelos e os dados
derivados **não** são código do Ped Questões e seguem as licenças das fontes; o texto completo está em
`public/atlas3d/v1/LICENCAS.md`, que vai junto com o site.

- **BodyParts3D**, © The Database Center for Life Science (DBCLS), https://lifesciencedb.jp/bp3d/. Creative Commons Atribuição-CompartilhaIgual 2.1 Japão (CC BY-SA 2.1 JP). Mitsuhashi N. et al., BodyParts3D: 3D structure database for anatomical concepts. Nucleic Acids Research 37 (2009): D782-D785.
- **Z-Anatomy**, https://www.z-anatomy.com/. Creative Commons Atribuição-CompartilhaIgual 4.0 (CC BY-SA 4.0). Geometria, áreas de origem e inserção, regiões do corpo, hierarquia e nomes da Terminologia Anatômica 2 (FIPAT).
- **Anatomy Atlas 3D** (Grypa-JJ, https://github.com/Grypa-JJ/anatomy-atlas-3d, versão 0.1.3). Pacote dos modelos em GLB (CC BY-SA, como as fontes) e catálogos de nomes (MIT, © Grypa-JJ).
- **Human Reference Atlas, HuBMAP** (CCF 3D Reference Object Library v1.2, https://github.com/hubmapconsortium/ccf-releases). Creative Commons Atribuição 4.0 (CC BY 4.0). Útero, colo, ovários e tubas (`modelos/female.glb`), encaixados na pelve do modelo; a posição é aproximada.
- **three.js** (https://github.com/mrdoob/three.js), pacote npm `three` 0.170. MIT. Copyright © 2010-2024 three.js authors.
- **Draco** (https://github.com/google/draco), decodificador em `public/atlas3d/v1/draco/`, distribuído no pacote `three`. Apache-2.0. © Google.
- **Banco anatômico** (`anatomia.json`): texto próprio do Orto Questões; os fatos foram conferidos em Thompson JC, Netter Atlas de Anatomia Ortopédica, 2ª ed. (Elsevier, 2012) e em Netter FH, Atlas of Human Anatomy, 6ª ed. Nenhum texto, tabela ou ilustração dos livros foi reproduzido.

Os modelos continuam sob CC BY-SA: quem modificar os arquivos de `public/atlas3d/v1/modelos/` precisa manter a mesma licença e os créditos acima.
O atlas é material educativo. Não é ferramenta diagnóstica nem cirúrgica e mostra anatomia de adulto.

## Fotos do Manual de exantemas (Wikimedia Commons, CDC PHIL e PubMed Central)

As fotos em `public/figuras/exantemas/` são de domínio público ou de licença Creative Commons (CC BY e CC BY-SA). Autor, licença e página de origem de cada uma estão em `src/exantemas/fotosAbertas.json` e aparecem na legenda e na página Direitos autorais e fontes. Foram recortadas e reduzidas; os recortes de fotos CC BY-SA continuam sob a mesma licença.

## Fonte Plus Jakarta Sans

`src/fontes/plus-jakarta-sans.woff2`, usada nos títulos da página de planos. Copyright 2020 The Plus Jakarta Sans Project Authors (https://github.com/tokotype/PlusJakartaSans). SIL Open Font License 1.1 (https://openfontlicense.org). Veio do Orto Questões, do mesmo dono, já reduzida aos caracteres usados.
