import { describe, expect, it } from 'vitest'
import { avaliar, planoVazio, sugerirHaste } from '../../src/planejador/nucleo/plano'
import { calibrarPorDicom, calibrada, SEM_CALIBRACAO } from '../../src/planejador/nucleo/calibracao'
import { CATALOGO } from '../../src/planejador/nucleo/implantes'
const base = { modelo: CATALOGO.hastes[0].id, tamanho: '6', variante: 'std' as const, colo: 0, cabecaMm: 32 }
const plano = () => { const p=planoVazio(); p.marcos.D.bordaCabeca=[{x:0,y:1},{x:1,y:0},{x:0,y:-1},{x:-1,y:0}]; p.marcos.lagrimaD={x:0,y:10};p.marcos.lagrimaE={x:100,y:10};p.marcos.D.eixoProximal={x:0,y:3};p.marcos.D.eixoDistal={x:0,y:30};return p }
describe('geometria externa incompleta ou degenerada',()=>{
 it('lágrimas coincidentes tornam a linha indisponível sem derrubar avaliação',()=>{const p=plano();p.marcos.lagrimaE=p.marcos.lagrimaD;const a=avaliar(p);expect(a.linhaInterlagrimas).toBeUndefined();expect(a.alertas.join(' ')).toMatch(/coincidentes/);expect(a.pre.D.alturaCentroMm).toBeUndefined()})
 it('eixo coincidente não inventa offset nem impede avaliação',()=>{const p=plano();p.marcos.D.eixoDistal=p.marcos.D.eixoProximal;const a=avaliar(p);expect(a.pre.D.offsetFemoralMm).toBeUndefined();expect(()=>sugerirHaste(p,base)).toThrow(/eixo/);expect(a.alertas.join(' ')).toMatch(/eixo/)})
 it('eixo paralelo à linha interlágrimas não produz origem infinita',()=>{const p=plano();p.marcos.D.eixoDistal={x:10,y:3};expect(()=>sugerirHaste(p,base)).toThrow(/paralelo/)})
 it('eixo invalidado depois de posicionar a haste não publica redução NaN',()=>{const p=plano();p.haste=sugerirHaste(p,base);p.marcos.D.eixoDistal=p.marcos.D.eixoProximal;const a=avaliar(p);expect(a.reducao).toBeUndefined();expect(a.haste?.alinhamentoGraus).toBeUndefined()})
 it('geometria normal continua produzindo origem finita',()=>{const h=sugerirHaste(plano(),base);expect(Number.isFinite(h.origem.x)&&Number.isFinite(h.origem.y)).toBe(true)})
 it.each([0,-0.2,NaN,Infinity])('DICOM rejeita spacing inválido %s',(v)=>{const c=calibrarPorDicom({pixelSpacing:[v,v],tipoCalibracao:'GEOMETRY'});expect(c.metodo).toBe('nenhuma');expect(calibrada(c)).toBe(false)})
 it('usa detector válido quando PixelSpacing inválido',()=>{const c=calibrarPorDicom({pixelSpacing:[0,0],imagerPixelSpacing:[0.2,0.2],tipoCalibracao:'GEOMETRY',magnificacaoEstimada:1.2});expect(c.metodo).toBe('dicom-detector-com-magnificacao');expect(c.mmPorPx).toBeCloseTo(0.2/1.2)})
 it('magnificação infinita não produz escala zero',()=>{const c=calibrarPorDicom({pixelSpacing:[0.2,0.2],magnificacaoEstimada:Infinity});expect(c.mmPorPx).toBeGreaterThan(0);expect(Number.isFinite(c.mmPorPx)).toBe(true)})
 it('calibrada exige escala finita e positiva',()=>{expect(calibrada({...SEM_CALIBRACAO,metodo:'esfera',mmPorPx:0})).toBe(false)})
})
