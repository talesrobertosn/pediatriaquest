import {readdirSync,readFileSync} from "node:fs";
import {expect,test} from "vitest";

const pasta="public/provas/";
type Item={numero:number;gabarito:string};
type Comentario={correta?:string;incorretas?:Record<string,string>};

test("Nos Ped Questões Simulados, a explicação começa com a letra do gabarito e não a trata como incorreta",()=>{
  const erros:string[]=[];
  for(const nome of readdirSync(pasta).filter(n=>/^ped-simulado-.*\.json$/.test(n))){
    const prova=JSON.parse(readFileSync(pasta+nome,"utf8")) as Item[];
    const comentarios=JSON.parse(readFileSync(pasta+"comentarios/"+nome,"utf8")) as Record<string,Comentario>;
    for(const q of prova){
      const c=comentarios[q.numero];
      const letra=/^\*\*([A-D]):/.exec(c?.correta??"")?.[1];
      if(letra&&letra!==q.gabarito)erros.push(`${nome} ${q.numero}: explica ${letra}, gabarito ${q.gabarito}`);
      if(c?.incorretas&&q.gabarito in c.incorretas)erros.push(`${nome} ${q.numero}: gabarito entre as incorretas`);
    }
  }
  expect(erros).toEqual([]);
});
