// As figuras das provas ficam em PNG no repositório, como vieram. Na publicação, o site mostra uma cópia em WebP, com um
// quarto do peso e a mesma dimensão. O PNG continua no ar para quem tem uma versão antiga aberta.
import {createHash} from "node:crypto";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {availableParallelism} from "node:os";
import sharp from "sharp";

const receita="q88-1", guarda="node_modules/.cache/ped-figuras/";
async function converter(png){
  const nome=guarda+createHash("sha256").update(receita).update(png).digest("hex")+".webp";
  if(existsSync(nome))return readFileSync(nome);
  let leve=await sharp(png).webp({quality:88,smartSubsample:true,effort:4}).toBuffer();
  // Gráfico simples às vezes fica menor sem perda nenhuma.
  const exata=await sharp(png).webp({lossless:true,effort:2}).toBuffer();
  if(exata.length<=leve.length)leve=exata;
  mkdirSync(guarda,{recursive:true});
  writeFileSync(nome,leve);
  return leve;
}
/** Recebe os caminhos dos PNG e devolve um mapa caminho -> WebP. */
export async function aliviarFiguras(caminhos){
  const fila=[...new Set(caminhos)],prontas=new Map();
  await Promise.all(Array.from({length:Math.min(4,availableParallelism())},async()=>{
    for(let c;c=fila.pop();)prontas.set(c,await converter(readFileSync(c)));
  }));
  return prontas;
}
