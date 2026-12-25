// Versões de celular das pinturas largas: node scripts/artes-celular.mjs
// O computador continua com o arquivo original. Rodar de novo quando uma destas pinturas mudar.
import {readdirSync} from "node:fs";
import sharp from "sharp";

const grupos=[
  {pasta:"src/arte/cenarios/",largura:1100,quais:/^(?:rio|aquario)-(?:dia|noite)\.webp$/},
  {pasta:"src/arte/casa/",largura:840,quais:/^(?:treinar|cronograma|desempenho|resumos|revisao|ranking|biblioteca|varanda)-(?:dia|noite)\.webp$/},
  {pasta:"src/arte/objetivos/",largura:720,quais:/^[a-z0-9]+\.webp$/},
  {pasta:"src/arte/r4/",largura:720,quais:/^[a-z]+\.webp$/},
];
for(const {pasta,largura,quais} of grupos)for(const nome of readdirSync(pasta).filter(n=>quais.test(n))){
  const saida=await sharp(pasta+nome).resize({width:largura}).webp({quality:78,effort:6,smartSubsample:true})
    .toFile(pasta+nome.replace(".webp","-cel.webp"));
  console.log(nome,Math.round(saida.size/1024)+" KB");
}
// Os objetos aparecem com até 78 px: cada um dos 16 tem 200 px nesta folha.
await sharp("src/arte/turma/objetos.webp").resize({width:800}).webp({quality:80,effort:6,smartSubsample:true}).toFile("src/arte/turma/objetos-800.webp");
