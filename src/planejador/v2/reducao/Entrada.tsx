/** Entrada do "Avaliar a redução" no módulo do rádio distal (arquivo próprio e leve: a tela em si carrega só ao abrir). */
export function EntradaReducao() {
  return (
    <a className="v-btn borda largo" href="#/radio-distal?modo=reducao" style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44, padding: '8px 12px', textAlign: 'left', lineHeight: 1.3, display: 'grid', gap: 2 }}>
      <b>Avaliar a redução</b>
      <small style={{ fontWeight: 500, opacity: 0.8 }}>Compare o antes com o depois com tala, em PA e perfil.</small>
    </a>
  )
}
