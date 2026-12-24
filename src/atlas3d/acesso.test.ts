import { expect, test } from 'vitest'
import { camadasIniciais, permiteCamada } from './acesso'
import { ORDEM_GRUPOS } from './config'

test('o Atlas só carrega as camadas do nível atual', () => {
  const liberadas = (nivel: Parameters<typeof permiteCamada>[0]) => ORDEM_GRUPOS.filter(g => permiteCamada(nivel, g))
  expect(liberadas('visitante')).toEqual(['osso'])
  expect(liberadas('conta').sort()).toEqual(['musculo', 'osso'])
  expect(liberadas('assinante')).toEqual(ORDEM_GRUPOS)
})
test('o link pode pedir várias camadas, nenhuma ou apenas uma fechada', () => {
  expect(camadasIniciais('visitante', ['musculo'])).toEqual({ livres: ['osso'], fechada: 'musculo' })
  expect(camadasIniciais('conta', ['orgao', 'musculo', 'veia'])).toEqual({ livres: ['musculo'], fechada: 'orgao' })
  expect(camadasIniciais('assinante', ['orgao', 'musculo']).livres).toEqual(['orgao', 'musculo'])
  expect(camadasIniciais('conta', []).livres).toEqual(['osso'])
})
