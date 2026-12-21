import { createRoot } from 'react-dom/client'
import { Casca } from '../../src/planejador/v2/Casca'
import { redirecionarRotaAntiga } from '../../src/planejador/v2/areas'
import '../../src/planejador/v2/v2.css'
import '../../src/planejador/v2/acessibilidade.css'

// O app único (v2) é o padrão. Endereços antigos (#/hto, #/alinhamento...) vão ao módulo equivalente da v2;
// a versão anterior só abre pelo próprio endereço (../antigo/).
redirecionarRotaAntiga()
createRoot(document.getElementById('raiz')!).render(<Casca />)

// Sem internet: o app e os casos já abertos continuam funcionando (cópias só neste aparelho; nada vai a servidor).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => undefined) })
}
