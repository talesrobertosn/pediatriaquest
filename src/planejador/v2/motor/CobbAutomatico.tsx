import { useEffect, useRef, useState } from 'react'
import { ativo } from '../../ativos'
import { CURVAS } from '../../nucleo/motor/cobbHrnet'
import type { PedidoCobb } from './cobb.worker'

/** Resultado isolado do plano. A rede não localiza vértebras e não pode aceitar ou deslocar pontos. */
export function CobbAutomatico({ url, pronto }: { url: string; pronto: boolean }) {
  const [confirmou, confirmar] = useState(false)
  const [lendo, definirLendo] = useState(false)
  const [angulos, definirAngulos] = useState<number[] | null>(null)
  const [erro, falhou] = useState(false)
  const encerrar = useRef<(() => void) | null>(null)
  useEffect(() => () => encerrar.current?.(), [])
  function analisar() {
    if (!pronto || !confirmou || encerrar.current) return
    definirLendo(true)
    falhou(false)
    let worker: Worker | undefined
    const parar = () => {
      clearTimeout(limite)
      worker?.terminate()
      encerrar.current = null
    }
    const concluir = (resultado: number[] | null) => {
      if (encerrar.current !== parar) return
      parar()
      definirLendo(false)
      definirAngulos(resultado)
      falhou(!resultado)
    }
    const limite = setTimeout(() => concluir(null), 90000)
    encerrar.current = parar
    try {
      worker = new Worker(new URL('./cobb.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = e => concluir(e.data)
      worker.onerror = worker.onmessageerror = () => concluir(null)
      worker.postMessage({ base: new URL(ativo('modelos/'), location.origin).href, url } satisfies PedidoCobb)
    } catch { concluir(null) }
  }

  return <details className="v-auto v-medir">
    <summary><b>Cobb automático · experimental</b> <span className="v-alvo-selo">conferir</span></summary>
    <p className="v-nota">Só para estudo. Em 30 radiografias, o maior ângulo teve erro absoluto médio de 8,4° e máximo de 30,0°.</p>
    <div aria-live="polite">
      {angulos ? <>
        {CURVAS.map((curva, i) => <div key={curva} className="v-linha"><span>{curva}</span>
          <b>{angulos[i].toFixed(1).replace('.', ',')}°</b></div>)}
        <p className="v-nota">A rede não marcou as vértebras. Confira os quatro cantos dos platôs para a curva desejada. Só a medida manual entra no laudo.</p>
        <button type="button" className="v-btn borda" onClick={() => definirAngulos(null)}>Descartar estimativas</button>
      </> : lendo ? <>
        <p>Estimando os três ângulos neste aparelho…</p>
        <button type="button" className="v-btn borda" onClick={() => { encerrar.current?.(); definirLendo(false) }}>Cancelar</button>
      </> : <>
        {!pronto && <p className="v-nota">Marque primeiro os dois cantos de cada platô terminal para comparar.</p>}
        <label><input type="checkbox" disabled={!pronto} checked={confirmou} onChange={e => confirmar(e.currentTarget.checked)} /> Já marquei os quatro cantos em uma única AP de coluna inteira em pé.</label>
        <p className="v-nota">A radiografia fica neste aparelho. O modelo ocupa 13 MB.</p>
        {erro && <p role="alert">Sem estimativa confiável ou rede indisponível. Marque os quatro pontos para medir.</p>}
        <button type="button" className="v-btn primario" disabled={!pronto || !confirmou} onClick={analisar}>Estimar ângulos de Cobb</button>
      </>}
    </div>
    <details><summary>Limites e créditos</summary>
      <p className="v-nota">HRNet-W32 de Sérgio Moniz, UTAD. Regra do modelo, sem fonte. Sem validação clínica.</p>
      <a href={ativo('creditos/cobb.txt')} target="_blank" rel="noreferrer">Avaliação e licença MIT</a>
    </details>
  </details>
}
