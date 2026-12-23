import {readFileSync,statSync} from "node:fs";
import {expect,it} from "vitest";
import {areaDaCapa,novosPrimeiro} from "./dados";
import {pinturaDaCapa} from "./capas";

const catalogo:{area:string;id:string;referencias?:unknown[]}[]=JSON.parse(readFileSync("public/biblioteca-tep.json","utf8"));
const livros=novosPrimeiro(catalogo.map(l=>({...l,antigo:!Array.isArray(l.referencias)})));
const peso=(nome:string)=>statSync("src/arte/estudo/"+nome+".webp").size;

it("cada pintura soma até 45 kB, incluindo tecido e objeto nos dois temas",()=>{
  for(const {area,id} of livros){
    for(const noite of [false,true]){
      const arte=pinturaDaCapa(area,id,noite)!;
      expect(peso(arte.tecido)+peso(arte.objeto),id).toBeLessThanOrEqual(45000);
    }
  }
});

it("preserva os nomes, compartilha a pintura e alterna objetos nas fileiras",()=>{
  for(const area of new Set(livros.map(l=>l.area))){
    const fila=livros.filter(l=>l.area===area);
    const objetos=fila.map(({id})=>{
      const arte=pinturaDaCapa(area,id)!;
      expect(arte).toEqual(pinturaDaCapa(areaDaCapa(area),id));
      return arte.objeto;
    });
    for(let i=1;i<fila.length;i++)expect(objetos[i],fila[i].id).not.toBe(objetos[i-1]);
    if(fila.length>3)expect([2,3,4]).toContain(new Set(objetos).size);
  }
});
