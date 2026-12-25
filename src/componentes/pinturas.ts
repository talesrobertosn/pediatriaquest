/**
 * As pinturas largas têm uma versão de celular ao lado (nome-cel.webp, scripts/artes-celular.mjs). O tamanho declarado
 * para o celular é menor que o da tela de propósito: a arte aparece recortada, e a versão leve já basta para ela.
 */
export const CENA_CEL=840, CARTAO_CEL=720;
type Artes=Record<string,string>;
const versao=(artes:Artes,caminho:string)=>artes[caminho.replace(/\.webp$/,"-cel.webp")];

/** Faixa do topo das páginas (src/arte/casa). */
export function cenaLarga(artes:Artes,caminho:string,largura:number){
  const src=artes[caminho],cel=versao(artes,caminho);
  return cel?{src,srcSet:`${cel} ${CENA_CEL}w, ${src} ${largura}w`,sizes:"(max-width: 600px) 270px, max(100vw, 841px)"}:{src};
}
/** Cartão ilustrado (src/arte/objetivos e src/arte/r4). */
export function cartao(artes:Artes,caminho:string,largura:number){
  const src=artes[caminho],cel=versao(artes,caminho);
  return cel?{src,srcSet:`${cel} ${CARTAO_CEL}w, ${src} ${largura}w`,sizes:"(max-width: 600px) 240px, 560px"}:{src};
}
