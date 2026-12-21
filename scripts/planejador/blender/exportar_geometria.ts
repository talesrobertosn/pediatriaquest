// Exporta a geometria dos implantes genéricos (a mesma que o planejador usa para medir) para o Blender.
// Uso: npx vite-node scripts/planejador/blender/exportar_geometria.ts > saida.json
import { CATALOGO } from '../../../src/planejador/nucleo/implantes'
import { silhuetaHaste, zonaPorosa } from '../../../src/planejador/nucleo/silhueta'

const hastes = CATALOGO.hastes.map((h) => ({
  id: h.id, ccdGraus: h.ccdGraus, direcaoColo: h.direcaoColo,
  tamanhos: h.tamanhos.map((t) => ({
    rotulo: t.rotulo, contorno: t.contorno, ponta: t.ponta, calcar: t.calcar,
    silhueta: silhuetaHaste(t),
    limitePoroso: Math.max(...zonaPorosa(t).map((p) => p.y)),
    variantes: t.variantes.map((v) => ({ id: v.id, centroCabeca0: v.centroCabeca0 })),
  })),
}))
const cupulas = CATALOGO.cupulas.map((c) => ({ id: c.id, espessuraConchaMm: c.espessuraConchaMm, diametros: c.tamanhos.map((t) => t.diametroExternoMm) }))
process.stdout.write(JSON.stringify({ hastes, cupulas, cabecasMm: CATALOGO.cabecasMm, comprimentosColo: CATALOGO.hastes[0].comprimentosColo.map((c) => c.mm) }))
