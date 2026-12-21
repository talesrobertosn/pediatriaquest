/**
 * "Planejar sozinho": a camada de tela comum a todas as ferramentas. Dados os marcos (do "Medir sozinho" ou marcados
 * à mão), a ferramenta propõe o implante; aqui ficam o botão, a prévia, o cartão "Por que este tamanho" (uma linha
 * por escolha, a fonte ao toque), Aplicar, Descartar e Desfazer. O ajuste à mão continua sempre disponível.
 * Regras de escolha e fontes: docs/planejador/PLANEJAR-SOZINHO.md.
 */
import { useState, type ReactNode } from 'react'
import type { Escolha } from '../nucleo/autoImplante'
import type { Vec } from '../nucleo/geometria'
import { Cartoes, type Medida } from './Tela'
import { Icone } from './icones'

export const AVISO_AUTO = 'Automático: pode errar. Confira.'

/** O que uma ferramenta devolve ao planejar sozinho. */
export interface PlanoTela {
  /** pontos do molde a pôr na imagem (só os do implante) */
  pontos: Record<string, Vec>
  /** opções do molde (ângulo, tamanho, furos...) */
  opcoes: Record<string, number>
  escolhas: Escolha[]
  avisos: string[]
  /** o que os livros descrevem para o tipo (nunca ordem) */
  tipo?: Escolha | null
  /** 2 a 4 números principais do plano */
  resumo: Medida[]
  /** quando a escala não foi medida: de onde ela veio */
  escala?: string
  /** Trajeto inválido ou sem interseção. A prévia explica o problema, sem sugestão no topo. */
  semTamanho?: boolean
}

export type EstadoPlano = 'nada' | 'previa' | 'aplicado'

export function useEstadoPlano() {
  const [plano, setPlano] = useState<PlanoTela | null>(null)
  const [estado, setEstado] = useState<EstadoPlano>('nada')
  return { plano, estado, setPlano, setEstado, limpar: () => { setPlano(null); setEstado('nada') } }
}

/** Uma linha por escolha; a regra e a fonte abrem ao toque. */
export function PorQue({ escolhas, titulo = 'Por que este tamanho' }: { escolhas: Escolha[]; titulo?: string }) {
  const [aberta, setAberta] = useState<number | null>(null)
  return <div className="v-porque" role="list" aria-label={titulo}>
    <h3>{titulo}</h3>
    {escolhas.map((e, i) => <div key={i} role="listitem" className={`v-porque-item${aberta === i ? ' aberta' : ''}`}>
      <button type="button" aria-expanded={aberta === i} onClick={() => setAberta(aberta === i ? null : i)}>
        <span className="rot">{e.rot}</span><b>{e.valor}</b><span className="mais" aria-hidden="true">{aberta === i ? '−' : 'i'}</span>
      </button>
      {aberta === i && <div className="v-porque-det">
        <p>{e.regra}</p>
        <p className="fonte">{e.fonte ?? 'Sem fonte para este número.'} <span className="v-conferir">conferir</span></p>
      </div>}
    </div>)}
  </div>
}

/**
 * Painel do "Planejar sozinho". `planejar` calcula a proposta (ou devolve null se faltam marcos); `aplicar` põe na
 * imagem (um passo só no desfazer); `desfazer` volta ao que estava antes de aplicar.
 */
export function PainelPlanejar({ plano, estado, planejar, aplicar, descartar, desfazer, controles, secundario, rotulo = 'Planejar sozinho' }: {
  plano: PlanoTela | null
  estado: EstadoPlano
  planejar: () => void
  aplicar: () => void
  descartar: () => void
  desfazer: () => void
  secundario?: boolean
  controles?: ReactNode
  rotulo?: string
}) {
  if (estado === 'nada' || !plano) return <div className="v-planejar">
    {controles}
    <button type="button" className={`v-btn ${secundario ? 'borda' : 'primario'} largo`} onClick={planejar}><Icone nome="varinha" tam={18} />{rotulo}</button>
    <p className="v-nota">Posição, trajetória e tamanhos pelos marcos, com o porquê. Você ajusta à mão.</p>
  </div>
  return <div className="v-planejar ativo">
    <p className="v-aviso v-auto"><b>{AVISO_AUTO}</b>{estado === 'previa' ? ' Prévia em molde: nada mudou ainda.' : ' Aplicado: arraste para ajustar.'}</p>
    {plano.escala && <p className="v-aviso">{plano.escala}</p>}
    {plano.avisos.map((a) => <p key={a} className="v-aviso">{a}</p>)}
    <Cartoes itens={plano.resumo} />
    {plano.tipo && <PorQue titulo="Tipo de implante: a escolha é sua" escolhas={[plano.tipo]} />}
    <PorQue escolhas={plano.escolhas} />
    {estado === 'previa'
      ? <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={descartar}>Descartar</button>
        <button type="button" className="v-btn primario" style={{ flex: 1 }} onClick={aplicar}>Aplicar</button>
      </div>
      : <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={desfazer}><Icone nome="voltar" tam={18} />Desfazer</button>
        <button type="button" className="v-btn borda" style={{ flex: 1 }} onClick={planejar}>Planejar de novo</button>
      </div>}
    {controles}
  </div>
}
