/**
 * O foco no cartão. Ao desfazer na tela final, o cartão ainda não voltou para a página: o pedido espera por ele.
 * Sem isso o foco ficava no botão Desfazer, e a barra de espaço desfazia mais uma resposta em vez de virar o cartão.
 */
export function focoDaMesa() {
  let mesa: HTMLElement | null = null, pendente = false;
  return {
    ref(elemento: HTMLElement | null) {
      mesa = elemento;
      if (mesa && pendente) { pendente = false; mesa.focus({ preventScroll: true }); }
    },
    focar() {
      if (mesa) mesa.focus({ preventScroll: true });
      else pendente = true;
    },
  };
}
