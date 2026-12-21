/**
 * Módulo "Placa e parafusos" (#/placa): dois casos REAIS de fratura do planalto tibial lateral, com licença
 * aberta registrada em docs/planejador/ORIGEM-IMAGENS.md. O antigo caso simulado (fratura recortada sobre uma
 * radiografia normal do acervo, sem licença registrada) foi aposentado em 13/12/2026.
 * ?caso=afundamento abre o caso 2; qualquer outro valor abre o caso 1.
 */
import { useState } from 'react'
import { type CasoSchatzker } from './SeletorCasoSchatzker'
import { ModuloSchatzkerReal } from './ModuloSchatzkerReal'

// ?caso= vale antes do # (app/?caso=afundamento#/placa) e dentro da rota em hash (app/#/placa?caso=afundamento)
const Q = new URLSearchParams(location.search || (location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?')) : ''))

export function ModuloSchatzkerRx() {
  const [caso, setCaso] = useState<CasoSchatzker>(Q.get('caso') === 'afundamento' ? 'afundamento' : 'real')
  return <ModuloSchatzkerReal key={caso} caso={caso} aoMudarCaso={setCaso} />
}
