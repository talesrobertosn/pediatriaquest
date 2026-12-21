import { Objeto } from "../Objeto";
import type { IconeMenu as Nome } from "./rotas";

/** O desenho de um item do menu: um objeto ilustrado da folha geral ou da folha do menu. O tamanho vem do CSS de quem usa. */
export function IconeMenu({ nome }: { nome: Nome }) {
  if (!nome.startsWith("menu-")) return <Objeto id={nome} />;
  const n = Number(nome.slice(5));
  return <span aria-hidden="true" className="pt-medalha" style={{ backgroundPosition: (n % 4) * 100 / 3 + "% " + Math.floor(n / 4) * 100 / 3 + "%" }} />;
}
