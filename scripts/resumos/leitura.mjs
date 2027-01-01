export function medirLeitura(texto){
  const palavras=texto.trim().split(/\s+/).filter(Boolean).length;
  return {palavras,minutos:Math.ceil(palavras/200)};
}
