/** Endereço de um arquivo público do planejador (casos, ossos, catálogos), independente da página. */
export const ativo = (caminho: string) => `${import.meta.env.BASE_URL}${caminho.replace(/^\//, '')}`
