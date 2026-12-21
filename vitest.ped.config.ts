import { defineConfig } from 'vitest/config'

// Testes das ferramentas do Ped (npm run test:ped): os motores copiados em terceiros/ e o nucleo/.
// O teste do pediatric-calculators usa o executor do próprio Node (npm run test:ped:contas).
export default defineConfig({
  // O tsconfig do tpn-engine estende um arquivo que ficou no repositório de origem. Como terceiros/ não se
  // edita, o esbuild dos testes recebe a configuração aqui e não lê os tsconfig das pastas copiadas.
  esbuild: { tsconfigRaw: '{}' },
  test: {
    include: ['terceiros/**/*.test.ts', 'nucleo/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'terceiros/pediatric-calculators/**'],
  },
})
