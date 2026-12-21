/**
 * "Copiar para o prontuário": o botão, o retorno "Copiado ✓" por 2 s e a pré-visualização que expande ou recolhe.
 * Igual em todos os módulos; o texto vem de uma função pura (prontuario.ts). Sem nome de paciente.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icone } from '../icones'
import './laudo.css'

/** navigator.clipboard e, se o navegador recusar, a cópia por textarea. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(texto); return true } catch { /* tenta o plano B */ }
  const a = document.createElement('textarea'); a.value = texto; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'
  document.body.appendChild(a); a.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { /* cópia bloqueada */ } finally { a.remove() }
  return ok
}

/** estado do retorno "Copiado ✓" (2 s) */
export function useCopiar() {
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState(false)
  const t = useRef<number>()
  useEffect(() => () => window.clearTimeout(t.current), [])
  const copiar = async (texto: string) => {
    setCopiado(false); setErro(false)
    if (!(await copiarTexto(texto))) { setErro(true); return false }
    setCopiado(true); window.clearTimeout(t.current); t.current = window.setTimeout(() => setCopiado(false), 2000)
    return true
  }
  return { copiado, erro, copiar }
}

export function BotaoProntuario({ texto, opcoes, rodape }: { texto: string; opcoes?: ReactNode; rodape?: ReactNode }) {
  const { copiado, erro, copiar } = useCopiar()
  const [aberto, setAberto] = useState(false)
  return <div className="l-pront" role="group" aria-label="Copiar para o prontuário">
    <button type="button" className={`v-btn ${copiado ? 'borda' : 'primario'} largo l-copiar`} onClick={() => void copiar(texto)}>
      <Icone nome={copiado ? 'check' : 'copiar'} tam={18} />{copiado ? 'Copiado ✓' : 'Copiar para o prontuário'}</button>
    {erro && <p role="alert" className="l-ctx-nota">O navegador bloqueou a cópia. Abra o texto abaixo, selecione e copie.</p>}
    <span className="so-leitor" aria-live="polite">{copiado ? 'Texto copiado para o prontuário' : ''}</span>
    <button type="button" className="l-pront-ver" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>{aberto ? 'Recolher o texto' : 'Ver o texto que será copiado'}</button>
    {aberto && <>
      {opcoes}
      <pre className="l-pront-texto">{texto}</pre>
      <p className="l-ctx-nota">Sem dados do paciente. Confira os pontos, a escala e as faixas dos livros antes de colar.</p>
    </>}
    {rodape}
  </div>
}
