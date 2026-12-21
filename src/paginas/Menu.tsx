import { Portal } from "../componentes/portal/Portal";

/** O menu inteiro como página (#/menu): o mesmo portal da janela, sem o botão de fechar. */
export const Menu = () => <div className="pagina"><div className="pt pt--pagina"><Portal caminho="/menu" /></div></div>;
