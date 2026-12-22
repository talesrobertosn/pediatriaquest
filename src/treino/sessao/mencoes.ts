import {semAcento,type ResumoCurto} from "../temas/areas.ts";

const sinonimos:Record<string,string[]>={
  "Genética e erros inatos":["genética","erros inatos"],
  "Distúrbios hidroeletrolíticos e acidobásicos":["acidobásico","distúrbios acidobásicos","distúrbios hidroeletrolíticos"],
  "Avaliação e achados do recém-nascido":["avaliação do recém-nascido"],
  "Violência e maus-tratos":["violência contra a criança","maus-tratos","violência física","violência sexual"],
  "Infecções cutâneas":["infecções de pele"],
  "Ética e bioética":["sigilo e autonomia"],
  "Transtornos do neurodesenvolvimento":["TDAH e dificuldade escolar"],
  "Anemias":["anemia ferropriva","doença falciforme"],
  "Vitaminas e raquitismo":["vitaminas"],
  "Vacinação e imunobiológicos":["vacinação","imunizações"],
};

export type Mencao={inicio:number;texto:string;resumo?:ResumoCurto};
export function indiceMencoes(livros:(ResumoCurto&{subtemas?:string[]})[],subtema:string){
  const nomes=new Map<string,ResumoCurto>();
  for(const livro of livros){
    for(const nome of [...sinonimos[livro.titulo]??[],...livro.subtemas??[]])nomes.set(semAcento(nome),livro);
  }
  for(const livro of livros)nomes.set(semAcento(livro.titulo),livro);
  const assunto=nomes.get(semAcento(subtema));
  if(assunto)for(const nome of ["assunto","tema"])nomes.set(nome,assunto);
  const ordem=[...nomes.keys()].filter(Boolean).sort((a,b)=>b.length-a.length);
  return (linha:string):Mencao[]=>{
    const lista:Mencao[]=[];
    // Ignora as etiquetas de fonte. A pontuação e o restante da frase ficam fora do link.
    for(const m of linha.matchAll(/\[\[[^\]]+\]\]|\bresumo\s+(?:de|do|da|sobre)\s+/gi)){
      if(m[0].startsWith("[["))continue;
      const inicio=m.index!,resto=linha.slice(inicio+m[0].length);
      const chave=semAcento(resto);
      const nome=ordem.find(n=>chave.startsWith(n)&&!/[\p{L}\p{N}-]/u.test(chave[n.length]??""));
      const texto=m[0]+(nome?resto.slice(0,nome.length):resto.split(/[.,;:!?\n[\]]/)[0].trim());
      lista.push({inicio,texto,resumo:nome?nomes.get(nome):undefined});
    }
    return lista;
  };
}
