// A mesma leitura de cabeçalhos orienta o publicador e o leitor.
export const caminhoFigura = s => typeof s==="string" && /^[\w-]+\/[\w-][\w.-]*\.jpeg$/.test(s);
export const radar = /\s*\{radar=(confirmado|clinico|fundamento)\}\s*$/;
export function grupos(linha) {
  const ids = nome => [...new Set((linha.match(new RegExp("\\b"+nome+"=([^\\s]+)"))?.[1]??"")
    .split(/[,;]/).filter(id=>/^[a-z0-9-]+:\d+$/.test(id)))];
  return {central:ids("central"),relacionadas:ids("relacionadas"),treino:ids("treino")};
}
export function vinculos(texto) {
  let secao="";
  const lista=[];
  for(const linha of texto.split("\n")){
    if(/^#{2,3} /.test(linha)) secao=linha.replace(/^#+ |\*\*|==/g,"").replace(radar,"").trim();
    if(secao && linha.startsWith("!questoes ")) lista.push({secao,questoes:Object.values(grupos(linha)).flat()});
  }
  return lista;
}

/** Separa as células de "| a | b |"; "\\|" é uma barra dentro da célula, não uma divisória. */
export function celulasDaLinha(linha) {
  const SUBSTITUTO = '\u0000'
  return linha.slice(1, -1).replace(/\\\|/g, SUBSTITUTO).split('|').map((c) => c.trim().replace(/\u0000/g, '|'))
}
