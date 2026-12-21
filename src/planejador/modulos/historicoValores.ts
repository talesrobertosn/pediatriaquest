import { useEffect, useMemo, useReducer, useRef } from 'react'
import { historicoMarcos, iniciarMarcos } from '../nucleo/historicoMarcos'
import { lerValoresSessao, mesmosValores, type LimitesValores, type ValoresModulo } from '../nucleo/valoresSessao'

const PREFIXO = 'oq-sp-valores:'
/** mexidas seguidas no mesmo controle dentro deste intervalo viram um passo só (arrastar um slider) */
const AGRUPAR_MS = 700

/**
 * Desfazer, refazer, restaurar e guardar na sessão os valores de um módulo sem marcos. Usa o mesmo
 * histórico dos marcos (historicoMarcos), com o estado inteiro de valores como "marcos".
 * - editar(grupo, novo): um passo por gesto; mexidas seguidas no mesmo controle se juntam.
 * - plano: o adaptador que a BarraPlano usa para abrir um plano como UM passo (Desfazer volta tudo).
 */
export function useHistoricoValores(chave: string, inicial: ValoresModulo, limites: LimitesValores) {
  const ler = () => { try { return lerValoresSessao(sessionStorage.getItem(PREFIXO + chave), inicial, limites) } catch { return inicial } }
  const [h, despachar] = useReducer(historicoMarcos<ValoresModulo>, undefined, () => iniciarMarcos(ler()))
  const hRef = useRef(h); hRef.current = h
  const ultimo = useRef<{ grupo: string; t: number } | null>(null)
  useEffect(() => { try { sessionStorage.setItem(PREFIXO + chave, JSON.stringify(h.p)) } catch { /* sem armazenamento: só na memória */ } }, [chave, h.p])
  const editar = (grupo: string, novo: ValoresModulo) => {
    if (mesmosValores(novo, hRef.current.p)) return
    const agora = performance.now(), u = ultimo.current
    if (u && u.grupo === grupo && agora - u.t < AGRUPAR_MS) despachar({ tipo: 'definir', p: novo })
    else { despachar({ tipo: 'pegar' }); despachar({ tipo: 'mover', p: novo }); despachar({ tipo: 'soltar' }) }
    ultimo.current = { grupo, t: agora }
  }
  const desfazer = () => { ultimo.current = null; despachar({ tipo: 'desfazer' }) }
  const refazer = () => { ultimo.current = null; despachar({ tipo: 'refazer' }) }
  const restaurar = () => { ultimo.current = null; if (!mesmosValores(hRef.current.p, inicial)) despachar({ tipo: 'restaurar', inicial }) }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null
      if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) && (alvo as HTMLInputElement).type !== 'range' && (alvo as HTMLInputElement).type !== 'checkbox') return
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); desfazer() }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); refazer() }
    }
    addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla)
  })
  // abrir um plano: empilha o estado de agora; a BarraPlano aplica os valores novos logo depois (aplicar)
  const plano = useMemo(() => ({
    substituir: () => { ultimo.current = null; despachar({ tipo: 'substituir', p: hRef.current.p }) },
    registrarAnexo: () => { /* sem anexos: os valores são o próprio estado do histórico */ },
  }), [])
  const aplicar = (v: ValoresModulo) => { ultimo.current = null; despachar({ tipo: 'definir', p: { numeros: { ...v.numeros }, opcoes: { ...v.opcoes } } }) }
  return { v: h.p, editar, desfazer, refazer, restaurar, aplicar, plano, podeDesfazer: h.passado.length > 0, podeRefazer: h.futuro.length > 0 }
}
