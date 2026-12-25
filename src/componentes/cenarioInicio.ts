// Mesmo marco do Orto. Com dois ambientes, a alternância é o único ciclo sem repetição.
export const marco=Date.UTC(2026,0,1,3);
export const duracao=2*60*60*1000;

/** Larguras da pintura do observatório. No celular a tela mostra só um pedaço dela: o arquivo menor já basta. */
export const larguras=[1086,1448,2172];
export const tamanhos="(max-width: 600px) 400px, min(100vw, 1440px)";
/** Rio e aquário: no celular desce a versão -cel (scripts/artes-celular.mjs). */
export const larguraViagem=1100;
export const tamanhosViagem="(max-width: 600px) 360px, max(100vw, 1101px)";

export function faixaInicio(agora:number, busca=""){
  const faixa=Math.floor((agora-marco)/duracao);
  const previa=new URLSearchParams(busca).get("cenario");
  const cenario=previa==="quarto"||previa==="observatorio"?previa:
    faixa%2===0?"observatorio":"quarto";
  return {cenario,proxima:marco+(faixa+1)*duracao};
}
