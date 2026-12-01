import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

// Fuseau des tests figé sur UTC, avant le lancement des processus de test qui en héritent : un poste
// réglé sur un fuseau à +04:00 (Dubaï, Maurice) se confondrait avec La Réunion, et un formatage
// qui oublierait timeZone: 'Indian/Reunion' passerait alors inaperçu.
process.env.TZ = 'UTC';

// Reprend la configuration de Vite (plugin React) pour que les tests compilent le code comme l'application.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['./src/test/setup.ts'],
      env: {
        // fetch de Node refuse les URL relatives (pas de page d'origine comme dans le navigateur) :
        // les tests visent donc une URL absolue, interceptée par MSW, jamais un vrai serveur.
        VITE_API_URL: 'http://localhost/api/v1',
      },
      // Vitest vide les feuilles de style par défaut : le test des contrastes lit les jetons de la
      // charte dans index.css (import « ?raw »), il lui faut donc son vrai contenu. À garder :
      // sans cette option, index.css arrive vide et tous les couples de contraste échouent.
      css: { include: [/\/src\/index\.css/] },
      // Rapport de couverture (npm run test:cov, #22) : tout le code de src/, même celui qu'aucun
      // test n'importe, pour que le pourcentage ne flatte pas. Le mode simulé (src/simulation/)
      // reste compté : ses handlers servent aussi de faux back-end aux tests.
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
        reporter: ['text-summary', 'html', 'json-summary'],
      },
      restoreMocks: true,
      unstubGlobals: true,
      // npm run test:cov : sans include, Vitest ne compte que les fichiers chargés par un test, et
      // un écran jamais testé disparaîtrait du rapport au lieu d'y figurer à 0 %. Les outils des
      // tests (src/test) ne sont pas du code de l'application.
      coverage: {
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/test/**', 'src/**/*.d.ts'],
      },
    },
  }),
);
