import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// "base" relativo: o site funciona em qualquer pasta (inclusive no GitHub Pages) porque as rotas usam "#/".
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "dist", sourcemap: false }
});
