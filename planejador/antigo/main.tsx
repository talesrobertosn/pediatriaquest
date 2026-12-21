import { createRoot } from 'react-dom/client'
import { Casca } from '../../src/planejador/casca/Casca'
import '../../src/planejador/ui/estilo.css'
import '../../src/planejador/modulos/modulos.css'
import '../../src/planejador/aprender/aprender.css'
import '../../src/planejador/estudio/estudio.css'
import '../../src/planejador/casca/casca.css'

createRoot(document.getElementById('raiz')!).render(<Casca />)
