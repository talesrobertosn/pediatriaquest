import {readFileSync,readdirSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";

// Incluir só o aplicativo estático e os dados públicos usados pelas páginas de estudo.
const listar=(pasta,ext)=>readdirSync("dist/"+pasta).filter(nome=>ext.test(nome)).sort().map(n=>pasta+"/"+n);
const nomes=[
  "index.html","treino.json","biblioteca-tep.json","provas/catalogo.json","provas/temas.json",
  "gigi.png","gigi-q-16.png","gigi-q-32.png","gigi-q-48.png",
  ...listar("assets",/\.(js|css|webp|woff2)$/),
  ...listar("provas/comentarios",/\.json$/),
  ...listar("provas/figuras",/\.png$/)
];
const arquivos=nomes.map(nome=>{
  const bytes=readFileSync("dist/"+nome);
  return {nome,bytes:bytes.length,integridade:"sha256-"+createHash("sha256").update(bytes).digest("base64")};
});
const versao=createHash("sha256").update(JSON.stringify(arquivos)).digest("hex").slice(0,12);
writeFileSync("dist/pacote.json",JSON.stringify({versao,arquivos}));
