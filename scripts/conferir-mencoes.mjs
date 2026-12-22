// Relatório editorial, sem alterar arquivos nem barrar a publicação.
import {readFileSync,readdirSync} from "node:fs";
import {tsImport} from "tsx/esm/api";
const {indiceMencoes}=await tsImport("../src/treino/sessao/mencoes.ts",import.meta.url);
const ler=nome=>JSON.parse(readFileSync(new URL("../public/"+nome,import.meta.url),"utf8"));
const livros=ler("biblioteca-tep.json"),temas=ler("provas/temas.json");
const pasta="provas/comentarios/",grupos=new Map();
let total=0,sem=0;
for(const arquivo of readdirSync(new URL("../public/"+pasta,import.meta.url))){
  if(!arquivo.endsWith(".json")||arquivo==="indice.json")continue;
  for(const [n,c] of Object.entries(ler(pasta+arquivo))){
    const id=arquivo.slice(0,-5)+":"+n, assunto=temas[id]?.subtema??"Sem subtema";
    const buscar=indiceMencoes(livros,assunto);
    for(const texto of [c.alerta,c.conceito,c.correta,...Object.values(c.incorretas??{})]){
      if(!texto)continue;
      for(const m of buscar(texto)){
        total++;
        if(m.resumo)continue;
        sem++;
        if(!grupos.has(assunto))grupos.set(assunto,[]);
        grupos.get(assunto).push(id+" · "+m.texto);
      }
    }
  }
}
console.log(sem+" menções sem destino de "+total+" encontradas.");
for(const [nome,lista] of [...grupos].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],"pt-BR")))
  console.log("\n"+nome+" ("+lista.length+")\n"+lista.join("\n"));
