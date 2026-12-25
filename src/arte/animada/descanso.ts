/**
 * A turma descansa quando ninguém mexe na página: depois de um tempo sem toque, rolagem, ponteiro ou tecla, os
 * movimentos de enfeite param onde estão e voltam no primeiro gesto. Poupa bateria e deixa o aparelho frio durante a
 * leitura. O atributo data-descanso no <html> pausa também os enfeites em CSS (cenarios.css).
 */
export const ESPERA = 40_000;
const ouvintes = new Set<() => void>();
let parada = false, ultimoToque = 0, ultimaRolagem = -1000, timer = 0;

export const descansando = () => parada;
export const rolando = (agora = performance.now()) => agora - ultimaRolagem < 140;
export const aoDescansar = (avisar: () => void) => { ouvintes.add(avisar); };

function mudar(valor: boolean) {
  if (parada === valor) return;
  parada = valor;
  if (valor) document.documentElement.dataset.descanso = "true";
  else delete document.documentElement.dataset.descanso;
  ouvintes.forEach(avisar => avisar());
}
// Um só temporizador: em vez de reiniciar a cada movimento do ponteiro, confere quanto falta quando vence.
function conferir() {
  const falta = ESPERA - (performance.now() - ultimoToque);
  if (falta <= 0) { timer = 0; return mudar(true); }
  timer = window.setTimeout(conferir, falta);
}
function mexeu() {
  ultimoToque = performance.now();
  mudar(false);
  if (!timer) timer = window.setTimeout(conferir, ESPERA);
}
if (typeof document !== "undefined") {
  for (const tipo of ["pointerdown", "pointermove", "touchmove", "keydown", "focusin"])
    document.addEventListener(tipo, mexeu, { capture: true, passive: true });
  document.addEventListener("scroll", () => { ultimaRolagem = performance.now(); mexeu(); }, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) mexeu(); });
  window.addEventListener("hashchange", mexeu);
  mexeu();
}
