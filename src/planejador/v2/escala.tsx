import { useNumeroSessao } from '../modulos/ui'
import { AMPLIACOES } from './exportar'
import { useId } from 'react'
import { Icone } from './icones'

/** Ampliação do molde impresso (100–120%), a mesma em todos os módulos, guardada na sessão. Só a impressão muda. */
export function useAmpliacao(): [number, (n: number) => void] {
  const [v, set] = useNumeroSessao('v2:ampliacao-molde', 100)
  return [(AMPLIACOES as readonly number[]).includes(v) ? v : 100, set]
}

/**
 * Controle discreto do passo Implante: a ampliação do molde impresso e o PDF em escala com régua de 100 mm.
 * `bloqueio`: por que não dá para imprimir em escala agora (ex.: sem a medida real).
 */
export function ImprimirEscala({ amp, setAmp, imprimir, bloqueio }: { amp: number; setAmp: (n: number) => void; imprimir: () => void; bloqueio?: string }) {
  const ajuda = useId()
  const dica = 'Para sobrepor à radiografia em tamanho real, escolha 100% e imprima o PDF a 100%, sem ajustar à página. Confira a régua de 100 mm no papel.'
  return (
    <div className="v-escala-imp">
      <label className="v-linha" title={dica}><span>Molde impresso</span>
        <select value={amp} onChange={(e) => setAmp(Number(e.target.value))} aria-label="Ampliação do molde impresso" aria-describedby={ajuda}>
          {AMPLIACOES.map((a) => <option key={a} value={a}>{a === 100 ? '100% (real)' : `${a}%`}</option>)}
        </select>
      </label>
      <button type="button" className="v-btn borda largo" onClick={imprimir} disabled={!!bloqueio} title={bloqueio}><Icone nome="pdf" tam={18} />PDF em escala, com régua</button>
      <p className="v-nota" id={ajuda}>{bloqueio ?? (amp === 100 ? dica : `O desenho sai a ${amp}% no papel. Imprima o PDF a 100%, sem ajustar à página. As medidas do plano não mudam.`)}</p>
    </div>
  )
}

export function bloqueioMoldeFratura(pronto: boolean, mmPx: number, exigeMedida: boolean, medido: boolean) {
  if (!pronto) return 'Para imprimir em escala, complete os marcos e as incidências.'
  if (!Number.isFinite(mmPx) || mmPx <= 0 || (exigeMedida && !medido)) return 'Para imprimir em escala, informe a medida real e marque as duas pontas no passo Calibrar.'
  return undefined
}
