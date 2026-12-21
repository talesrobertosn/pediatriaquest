import react from "@vitejs/plugin-react";
import { configurarConta } from "./src/treino/configConta";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { readFileSync, existsSync } from "node:fs";

// O motor filtra por texto e por tema. Um único pedido evita baixar dezenas de cadernos em sequência.
function acervo():Plugin {
  const arquivo = (nome:string) => "public/provas/"+nome+".json";
  const ler = (nome:string) => JSON.parse(readFileSync(arquivo(nome),"utf8"));
  function montar() {
    const provas = ler("catalogo");
    const temas = existsSync(arquivo("temas")) ? ler("temas") : {};
    return JSON.stringify({provas,temas,itens:provas.map(({id}:{id:string})=>ler(id))});
  }
  return {
    name:"acervo-ped",
    configureServer(server){
      server.middlewares.use("/treino.json",(_req,res,next)=>{
        try {res.setHeader("Content-Type","application/json");res.end(montar())}
        catch(e){next(e)}
      });
    },
    generateBundle(){this.emitFile({type:"asset",fileName:"treino.json",source:montar()})}
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), "VITE_SUPABASE_");
  const conta = configurarConta(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
  return {
  define: { __CONTA_PED__: JSON.stringify(conta) },
  base: "./",
  plugins: [react(),acervo()],
  build: { outDir: "dist", sourcemap: false }
  };
});
