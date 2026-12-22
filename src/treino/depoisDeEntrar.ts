import {abrirRodada} from "./historico";
import {tomarVoltar} from "./passagem";

/** Entrou: volta para onde estava, ou abre o treino que tinha pedido, ou vai para a Minha página. */
export function seguirDepoisDeEntrar(){
  const destino=tomarVoltar();
  const r=destino?.rodada;
  if(r&&abrirRodada(r.ids,r.modo,r.titulo,undefined,r.minutos)) return;
  location.replace("#"+(destino?.rota??"/minha-pagina"));
}
