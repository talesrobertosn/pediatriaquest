import type { ReactNode } from 'react'
import { CorujaPixel, type EstadoCoruja } from '../biblioteca/sala/CorujaPixel'
import '../estilos/paginas/Estados.css'

/** Carregando: esqueleto com a forma do conteúdo que vem, sem texto de espera. */
export function Carregando({ linhas = 4, rotulo = 'Carregando questões' }: { linhas?: number; rotulo?: string }) {
  return (
    <div role="status" aria-live="polite" className="cartao">
      <span className="so-leitor">{rotulo}</span>
      <div className="cartao__corpo">
        {Array.from({ length: linhas }, (_, i) => (
          <div
            key={i}
            className="esqueleto"
            style={{ width: i === 0 ? '40%' : i === linhas - 1 ? '70%' : '100%' }}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Lista vazia e erro dizem o que fazer em seguida, sem pedir desculpas. `coruja` (30/11/2026) põe a coruja do site ao
 * lado do texto, numa das poses (livro para caderno vazio, pensando para erro de carga...): só o desenho, aria-hidden,
 * e o texto e os botões continuam sendo o conteúdo.
 */
export function Estado({
  titulo,
  children,
  acoes,
  coruja,
}: {
  titulo: string
  children?: ReactNode
  acoes?: ReactNode
  coruja?: EstadoCoruja
}) {
  const texto = <>
    <p className="estado__titulo">{titulo}</p>
    {children}
    {acoes && <div className="estado__acoes">{acoes}</div>}
  </>
  if (!coruja) return <div className="estado">{texto}</div>
  return (
    <div className="estado estado--coruja">
      <CorujaPixel estado={coruja} className="estado__coruja" />
      <div className="estado__texto">{texto}</div>
    </div>
  )
}
