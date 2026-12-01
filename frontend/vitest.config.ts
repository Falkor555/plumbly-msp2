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
    // Logo.test.tsx compare le logo aux fichiers de référence de docs/design (#78), hors de
    // frontend/ : Vite refuse par défaut de lire au-dessus de la racine du projet.
    server: { fs: { allow: ['..'] } },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      // Par défaut, Vitest occupe presque tous les cœurs : les tests de parcours dépassent alors leurs
      // délais (1 s par attente, 5 s par test) sans défaut du code (#66). Trois processus suffisent.
      maxWorkers: 3,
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
    },
  }),
);
