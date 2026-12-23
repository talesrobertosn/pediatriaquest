import {readFileSync,statSync} from "node:fs";
import {expect,it} from "vitest";
import {slug} from "./dados";

it("cada área da biblioteca tem capa de dia e de noite até 45 KB",()=>{
  const livros: {area:string}[]=JSON.parse(readFileSync("public/biblioteca-tep.json","utf8"));
  for(const area of new Set(livros.map(l=>l.area))){
    for(const luz of ["dia","noite"]){
      const arquivo=`src/arte/estudo/${slug(area)}-${luz}.webp`;
      expect(statSync(arquivo).size,arquivo).toBeLessThanOrEqual(45000);
    }
  }
});
