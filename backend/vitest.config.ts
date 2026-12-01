import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    // Rapport de couverture (npm run test:cov, #22) : tout le code de src/, même celui qu'aucun
    // test unitaire n'importe. Contrôleurs, modules et dépôts y sont peu couverts : ils sont
    // prouvés par les tests d'intégration (test/*.e2e-spec.ts), qui ne comptent pas ici.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/generated/**', 'src/main.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
    },
  },
});
