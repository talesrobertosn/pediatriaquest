import type { ConjuntoCriterios } from '../laudo/criterios'

// A oblíqua do exemplo e o PA do pós não medem a angulação sagital do perfil.
export const COLO_PERFIL: ConjuntoCriterios = {
  id: 'colo-mc5-perfil', nome: 'Green, 7ª ed.',
  fonte: { titulo: "Green’s Operative Hand Surgery, cap. 7", pagina: 'p. 237' },
  aplicacao: 'Colo do 5º metacarpo no perfil verdadeiro',
  criterios: [{
    id: 'colo5', rotulo: 'Angulação sagital', medida: 'colo5Perfil', operador: '>', limite: 60,
    unidade: '°', limiteTexto: '> 60°', fonte: { pagina: 'p. 237' },
  }],
}

export function EvidenciaMetacarpo() {
  const [angulo] = COLO_PERFIL.criterios
  return <details className="v-nota">
    <summary>Como interpretar a medida · conferir</summary>
    <p>{COLO_PERFIL.aplicacao} · {angulo.limiteTexto} é um dos critérios cirúrgicos descritos por {COLO_PERFIL.nome}, {angulo.fonte.pagina}.
      A oblíqua pode superestimar o ângulo. Confira o perfil, a rotação clínica e a pseudogarra.</p>
    <p>Em adultos com fratura aguda do colo do 5º, angulação volar menor que 70° e sem deformidade rotacional,
      a redução com gesso não trouxe vantagem sobre unir os dedos com fita e iniciar movimento precoce.
      Esse limite definiu a entrada no estudo. Martínez-Catalán et al., 2020, p. 1134.</p>
    <p>Na falange proximal, confira se o alinhamento se mantém durante a mobilização orientada.
      A radiografia isolada pode não mostrar a instabilidade. Lögters et al., 2018, p. 376–383.</p>
  </details>
}
