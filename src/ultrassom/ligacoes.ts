/**
 * As pontes entre o Atlas 3D e o Ultrassom (04/12/2026): a mesma parte do corpo nos dois. No atlas, o botão
 * "Ultrassom" abre o simulador na região certa; no simulador, o menu de regiões leva de volta ao atlas e à página
 * de entrada (#/ultrassom). Leve de propósito: o atlas importa daqui sem trazer nada do simulador.
 */

/** Região do Atlas 3D (dados/regioes.ts) → região do ultrassom (regioes/index.ts). */
export const ULTRASSOM_DO_ATLAS: Record<string, string> = {
  ombro: 'ombro', braco: 'ombro', cotovelo: 'cotovelo', antebraco: 'punho', 'punho-mao': 'punho',
  'pelve-quadril': 'quadril', coxa: 'coxa', joelho: 'joelho', perna: 'perna', 'tornozelo-pe': 'tornozelo',
  'cabeca-pescoco': 'pescoco', abdome: 'abdome', pelve: 'pelve',
}

/** Região do ultrassom → região do Atlas 3D. */
export const ATLAS_DO_ULTRASSOM: Record<string, string> = {
  ombro: 'ombro', cotovelo: 'cotovelo', punho: 'punho-mao', mao: 'punho-mao', quadril: 'pelve-quadril', coxa: 'coxa',
  joelho: 'joelho', perna: 'perna', tornozelo: 'tornozelo-pe', pe: 'tornozelo-pe', pescoco: 'cabeca-pescoco',
  abdome: 'abdome', pelve: 'pelve',
}

/** O endereço do ultrassom a partir de uma região do atlas (sem região: a página de entrada). */
export const ultrassomDoAtlas = (regiaoAtlas?: string | null) => {
  const id = regiaoAtlas ? ULTRASSOM_DO_ATLAS[regiaoAtlas] : undefined
  return id ? `/ultrassom/${id}` : '/ultrassom'
}

/** Regiões do Corpo inteiro do atlas (REGIOES_CORPO): os órgãos só aparecem nesse modo, que o link pede com m=corpo. */
const REGIOES_DO_CORPO = new Set(['cabeca-pescoco', 'abdome', 'pelve'])

/** O endereço do atlas a partir de uma região do ultrassom (pescoço, abdome e pelve no modo Corpo inteiro). */
export const atlasDoUltrassom = (regiao: string) => {
  const id = ATLAS_DO_ULTRASSOM[regiao]
  if (!id) return '/atlas'
  return REGIOES_DO_CORPO.has(id) ? `/atlas/${id}?m=corpo` : `/atlas/${id}`
}
