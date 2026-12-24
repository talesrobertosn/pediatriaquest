import { defineConfig } from "vitest/config";

// Roda os testes dos motores copiados de terceiros e, depois, os do nucleo do Ped.
export default defineConfig({
  test: {
    include: ["src/totalQuestoes.test.ts", "terceiros/**/*.test.ts", "nucleo/**/*.test.ts", "src/inicio/**/*.test.ts", "src/investiga/**/*.test.ts", "src/treino/**/*.test.ts", "src/biblioteca/**/*.test.ts", "src/componentes/**/*.test.ts", "src/admin/**/*.test.ts", "src/flashcards/**/*.test.ts", "src/vendas/**/*.test.ts", "scripts/alternativas.test.ts", "scripts/biblioteca-local.test.ts", "scripts/emails/*.test.ts"],
    // O teste do pediatric-calculators usa o executor do proprio Node (npm run test:contas).
    exclude: ["**/node_modules/**", "terceiros/pediatric-calculators/**"],
  },
});
