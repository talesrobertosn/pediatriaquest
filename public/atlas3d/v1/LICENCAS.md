# Atlas 3D de anatomia: origem e licenças dos modelos

Os arquivos desta pasta (modelos/*.glb, estruturas.json e pontos.json) são materiais derivados e
**não** fazem parte do código do Ped Questões. Eles seguem as licenças das fontes abaixo.

Esta pasta foi copiada do Atlas 3D do Orto Questões (mesmo dono, com autorização), sem alteração nos modelos.
Ficaram de fora só os arquivos que ligavam o atlas às questões de ortopedia.

## Geometria 3D (CC BY-SA)

Adaptada pelo projeto Anatomy Atlas 3D (Grypa-JJ, https://github.com/Grypa-JJ/anatomy-atlas-3d,
pacote da versão 0.1.3) a partir de:

- **BodyParts3D**, © The Database Center for Life Science (DBCLS),
  https://lifesciencedb.jp/bp3d/ · licença **Creative Commons Atribuição-CompartilhaIgual 2.1 Japão
  (CC BY-SA 2.1 JP)**. Mitsuhashi N. et al., BodyParts3D: 3D structure database for anatomical
  concepts. Nucleic Acids Research 37 (2009): D782–D785.
- **Z-Anatomy**, https://www.z-anatomy.com/ · licença **Creative Commons
  Atribuição-CompartilhaIgual 4.0 (CC BY-SA 4.0)**. O Z-Anatomy se baseia no BodyParts3D.

Os GLB são distribuídos aqui sem modificação geométrica. Esta pasta, e qualquer modificação dos
modelos, permanece sob CC BY-SA, com os créditos acima.

## Direto do Z-Anatomy (desde 11/11/2026)

Exportados do arquivo completo do Z-Anatomy (`Startup.blend`, CC BY-SA 4.0) por
`scripts/atlas3d/blender/exportar_extras.py`, sem alteração de forma (só escala para milímetros):

- `modelos/insercoes.glb` e `insercoes.json`: 705 áreas de origem e inserção muscular desenhadas sobre os ossos.
- `modelos/regions.glb`: 256 regiões topográficas da superfície do corpo (camada "Regiões do corpo").
- `arvore.json`: a hierarquia sistema › parte de cada estrutura.
- `nomes-ta2.json`: nomes em português da coluna portuguesa do `TA2.csv` do Z-Anatomy (Terminologia Anatômica 2,
  FIPAT), com acabamento de grafia descrito em docs/atlas3d/NOMES.md.

## Pelve feminina (desde 11/11/2026)

`modelos/female.glb` (útero, colo do útero, ovários e tubas uterinas) vem da **Human Reference Atlas** do
HuBMAP (CCF 3D Reference Object Library v1.2, modelos da Visible Human Female,
https://github.com/hubmapconsortium/ccf-releases), licença **Creative Commons Atribuição 4.0 (CC BY 4.0)**.
Os modelos foram encaixados na pelve do modelo do atlas (escala uniforme e translação, por
`scripts/atlas3d/blender/exportar_feminino.py`); a posição é aproximada.

## Nomes e dados

- Identificadores e nomes em inglês: catálogos do Anatomy Atlas 3D (código MIT).
- Nomes latinos: correspondência do Anatomy Atlas 3D com a Terminologia Anatomica 2 (FIPAT).
- Pontos anatômicos dos ossos (pontos.json): Anatomy Atlas 3D, a partir das fontes acima.
- Nomes em português: tradução própria do Orto Questões, em revisão.

## Código de origem

O visualizador original é licenciado sob MIT (© Grypa-JJ). O Atlas 3D do Orto Questões é uma
reimplementação própria, portada para o Ped Questões; o three.js (MIT, © three.js authors) e o
decodificador Draco (Apache-2.0, © Google), em `draco/`, vêm do pacote npm `three`.

Este material é educativo. Não é ferramenta diagnóstica nem cirúrgica e não representa todas as
estruturas ou variações anatômicas humanas.

## Banco anatômico (anatomia.json)

Texto próprio do Orto Questões. Os fatos anatômicos (origem, inserção, inervação, ação, fixações e funções de
ligamentos, trajeto de nervos) foram conferidos em Thompson JC, *Netter Atlas de Anatomia Ortopédica*, 2ª ed.
(Elsevier, 2012), citado em cada ficha. Nenhum texto, tabela ou ilustração do livro foi reproduzido.
