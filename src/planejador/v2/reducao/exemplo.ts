/**
 * Exemplo pronto da avaliação da redução: radiografias reais de UMA paciente (39 anos), perfil do punho antes da
 * redução e depois dela, já com a tala gessada (a malha aparece sobre as partes moles). Montagem original de
 * Hellerhoff, Wikimedia Commons, CC BY-SA 4.0 ("Radiusfraktur-Bruchspaltanaesthesie-39W-CR-CT-001.jpg"), recortada:
 * só os dois perfis; os cortes de tomografia ficaram de fora. Não há PA nas duas fases nem régua: o exemplo mostra
 * também o que acontece quando falta uma vista e quando não há escala. Os pontos de partida são leituras aproximadas
 * do autor do código, para conferir; não são gabarito.
 */
import { ativo } from '../../ativos'
import { casoVazio, type CasoReducao, type IdPonto, type PontoMarcado } from '../../nucleo/reducaoRadio'
import type { Vec } from '../../nucleo/geometria'

export interface ImagemReducao { url: string; w: number; h: number; nome: string; exemplo?: boolean; /** escala gravada no DICOM */ mmPorPx?: number }

export const CREDITO_EXEMPLO = {
  curto: 'RX: Hellerhoff, Wikimedia Commons, CC BY-SA 4.0',
  longo: 'Radiografias: Hellerhoff, "Radiusfraktur-Bruchspaltanaesthesie-39W-CR-CT-001.jpg", Wikimedia Commons, CC BY-SA 4.0; recortadas (só os dois perfis).',
  url: 'https://commons.wikimedia.org/wiki/File:Radiusfraktur-Bruchspaltanaesthesie-39W-CR-CT-001.jpg',
}

const ok = (x: number, y: number): PontoMarcado => ({ p: { x, y }, estado: 'ok' })
const incerto = (x: number, y: number, raio: number): PontoMarcado => ({ p: { x, y } as Vec, estado: 'incerto', raio })

export function casoExemplo(): { caso: CasoReducao; imagens: { 'antes-perfil': ImagemReducao; 'depois-perfil': ImagemReducao } } {
  const caso = casoVazio()
  const pAntes: Partial<Record<IdPonto, PontoMarcado>> = {
    eixoLA: ok(178, 950), eixoLB: ok(196, 650), bordaDorsal: ok(97, 503), bordaVolar: ok(200, 472),
  }
  // no depois a malha da tala cobre o lábio dorsal: o ponto vai como incerto, com raio de 10 px
  const pDepois: Partial<Record<IdPonto, PontoMarcado>> = {
    eixoLA: ok(200, 950), eixoLB: ok(189, 650), bordaDorsal: incerto(103, 452, 10), bordaVolar: ok(262, 470),
  }
  caso.imagens['antes-perfil'] = { tem: true, pontos: pAntes, escala: { tipo: 'nenhuma' } }
  caso.imagens['depois-perfil'] = { tem: true, pontos: pDepois, escala: { tipo: 'nenhuma' } }
  return {
    caso,
    imagens: {
      'antes-perfil': { url: ativo('casos/radio-distal-reducao-perfil-antes.jpg'), w: 426, h: 1024, nome: 'perfil antes (exemplo)', exemplo: true },
      'depois-perfil': { url: ativo('casos/radio-distal-reducao-perfil-depois.jpg'), w: 427, h: 1024, nome: 'perfil depois, com tala (exemplo)', exemplo: true },
    },
  }
}
