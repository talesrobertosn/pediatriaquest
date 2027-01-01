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

/** Uma diretiva nunca pode atravessar o início de outra diretiva ou seção. */
export function errosDeLimites(texto) {
  const erros=[];
  let inicio=0;
  for(const [i,linha] of texto.replace(/\r/g,"").split("\n").entries()){
    if(/^!fim[ \t]*$/.test(linha)){
      if(!inicio)erros.push("linha "+(i+1)+": !fim sem abertura");
      inicio=0;
    }else if(/^(?:!(?:tabela|figura|questoes)|#{2,3}) /.test(linha)){
      if(inicio)erros.push("linha "+inicio+": falta !fim antes da linha "+(i+1));
      if(linha.startsWith("!"))inicio=i+1;
    }
  }
  if(inicio)erros.push("linha "+inicio+": falta !fim");
  return erros;
}
