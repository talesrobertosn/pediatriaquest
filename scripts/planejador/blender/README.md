# Implantes renderizados no Blender

As imagens de `planejador/public/implantes/` (haste, cabeça, cúpula e componentes do joelho, nas
aparências "metal" e "radiográfico") saem da MESMA geometria do catálogo genérico usada nas medidas.
Nada é cópia de produto: só traços comuns de implantes (cunha plana com revestimento poroso proximal,
cone de encaixe com ranhuras, cúpula porosa com furos, escudo troclear, bandeja com quilha e aletas).
As imagens vestem o desenho; as medidas continuam vindo do núcleo.

1. `npx vite-node scripts/planejador/blender/exportar_geometria.ts > geometria.json`
2. `blender --background --factory-startup --disable-autoexec --python scripts/planejador/blender/implantes.py -- geometria.json pasta_lote tudo`
   (Blender 3.6; cerca de 20 min para as 78 peças em 16 núcleos; um filtro como `haste:edu-haste-conica-132:5:std` refaz uma só)
4. Componentes do joelho em GLB para os Ossos 3D: `blender ... --python scripts/planejador/blender/implantes.py -- geometria.json planejador/public/implantes glb`
3. `python -I scripts/planejador/blender/converter.py pasta_lote planejador/public/implantes src/planejador/ui/implantes-manifesto.json`

Escala: 8 px/mm. Referencial da haste: +x medial, +y distal (o mesmo do planejador); cabeça e cúpula
centradas na origem, com a abertura da cúpula para −y; joelho com 70 mm (fêmur) e 72 mm (tíbia) de
largura canônica, escalados pela linha de corte no app.
