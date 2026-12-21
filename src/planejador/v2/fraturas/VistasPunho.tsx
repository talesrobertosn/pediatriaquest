import type { ParPunho } from './lerPunho'
import './vistasPunho.css'

/** Coordenadas da imagem inteira. O pixel da divisão pertence à segunda vista, como no motor. */
export function metadesPunho(par: ParPunho, largura: number) {
  const esquerda = { x: 0, w: par.corte }, direita = { x: par.corte, w: largura - par.corte }
  if (par.perfilEsquerda === null) return []
  return [
    { id: 'PA', rotulo: 'PA', ...(par.perfilEsquerda ? direita : esquerda) },
    { id: 'perfil', rotulo: 'Perfil', ...(par.perfilEsquerda ? esquerda : direita) },
  ]
}

export function naVista(par: ParPunho, vista: string | undefined, x: number) {
  if (vista !== 'PA' && vista !== 'perfil') return true
  return par.perfilEsquerda !== null && (x < par.corte) === (vista === 'perfil' ? par.perfilEsquerda : !par.perfilEsquerda)
}

export function destinoDoPonto(vista?: string, lado?: string) {
  const onde = vista === 'perfil' || vista === 'lateral' ? 'no perfil'
    : vista === 'AP' || vista === 'PA' ? 'na ' + vista
    : vista === 'axial' || vista === 'oblíqua' ? 'na ' + vista : 'na radiografia'
  return lado ? onde + ', à ' + lado : onde
}

interface Props {
  par: ParPunho
  largura: number
  ativa?: string
  isolada: boolean
  aoIsolar: (isolar: boolean) => void
  aoMudar: (par: ParPunho, reiniciar: boolean) => void
  travada: boolean
  lendo: boolean
}

export function VistasPunho({ par, largura, ativa, isolada, aoIsolar, aoMudar, travada, lendo }: Props) {
  const incerta = par.perfilEsquerda === null
  const primeira = par.perfilEsquerda ? 'Perfil' : 'PA'
  const segunda = par.perfilEsquerda ? 'PA' : 'Perfil'
  return <section className="v-par-punho" aria-label="Vistas do punho">
    <div className="v-par-topo">
      <b>{incerta ? 'Qual vista está à esquerda?' : primeira + ' à esquerda · ' + segunda + ' à direita'}</b>
      {!incerta && ativa && <button type="button" aria-pressed={isolada} onClick={() => aoIsolar(!isolada)}>
        {isolada ? 'Ver as duas' : ativa === 'perfil' ? 'Isolar perfil' : 'Isolar PA'}
      </button>}
    </div>
    {incerta ? <>
      <p>Confira a ordem antes de marcar. Na PA, o rádio e a ulna aparecem lado a lado. No perfil, eles se sobrepõem.</p>
      <div className="v-par-ordem">
        <button type="button" onClick={() => aoMudar({ ...par, perfilEsquerda: false }, false)}>PA à esquerda</button>
        <button type="button" onClick={() => aoMudar({ ...par, perfilEsquerda: true }, false)}>Perfil à esquerda</button>
      </div>
    </> : !lendo && !isolada && <details>
      <summary>Conferir ordem{par.origem === 'imagem' ? ' e divisão' : ''}</summary>
      {travada ? <button type="button" onClick={() => {
        if (window.confirm('Rever a divisão remove os pontos, as sugestões e a calibração deste par. Continuar?')) aoMudar({ ...par, perfilEsquerda: null }, true)
      }}>Rever as vistas e limpar marcações</button> : <>
        <button type="button" onClick={() => aoMudar({ ...par, perfilEsquerda: !par.perfilEsquerda }, false)}>Inverter PA e perfil</button>
        {par.origem === 'imagem' && <label>Divisão das vistas · {Math.round(100 * par.corte / largura)}%
          <input type="range" min={1} max={largura - 1} value={par.corte} onChange={e => aoMudar({ ...par, corte: Number(e.target.value) }, false)} />
        </label>}
      </>}
    </details>}
  </section>
}
