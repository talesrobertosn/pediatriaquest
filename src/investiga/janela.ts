/** A janela aberta e o endereço em que ela foi aberta. */
export type Janela<T> = { conteudo: T; endereco: string };

/** A janela vale só no endereço em que abriu: se o Voltar do navegador troca a tela, ela não fica por cima. */
export const janelaDoEndereco = <T>(janela: Janela<T> | null, endereco: string): T | null =>
  janela?.endereco === endereco ? janela.conteudo : null;
