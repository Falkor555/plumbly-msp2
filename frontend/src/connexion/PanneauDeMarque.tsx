import { ApercuTournee } from '../vitrine/Apercus';
import { Icone } from '../vitrine/Icone';

/*
 * Colonne de droite de la connexion (US35, #78), affichée à partir de 1024 px. Les lignes de
 * tournée se tracent UNE fois au chargement (2,5 s, classe « trace-tournee » dans index.css) puis
 * restent fixes : moins de 5 s, elles n'appellent pas de bouton pause (WCAG 2.2.2), et elles ne
 * bougent pas du tout sous prefers-reduced-motion. Décoratives, elles sont cachées aux
 * technologies d'assistance.
 */

const TRACES = [
  'M -20 140 L 120 140 L 160 90 L 320 90 L 360 150 L 560 150',
  'M -20 520 L 90 520 L 140 460 L 300 460 L 340 560 L 560 560',
  'M 60 -20 L 60 60 L 200 60 L 240 20 L 420 20 L 460 70 L 560 70',
];

const ARRETS: [number, number][] = [
  [160, 90],
  [320, 90],
  [140, 460],
  [300, 460],
  [240, 20],
  [460, 70],
];

const POINTS = ['Planning clair', 'Tournée du jour', 'Comptes rendus traçables'];

export function PanneauDeMarque() {
  return (
    <aside
      aria-label="Plumbly en bref"
      className="relative hidden overflow-hidden bg-sarcelle-profonde text-white lg:flex"
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 540 600"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full text-sarcelle-claire opacity-20"
      >
        {TRACES.map((trace) => (
          <path
            key={trace}
            d={trace}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="trace-tournee"
          />
        ))}
        {ARRETS.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="currentColor" />
        ))}
      </svg>

      <div className="relative mx-auto flex max-w-lg flex-col justify-center gap-10 px-12 py-16">
        <p className="font-titre text-3xl leading-tight font-bold">
          Organisez vos tournées, suivez vos interventions, gardez une trace claire de chaque
          chantier.
        </p>
        <ul className="space-y-3">
          {POINTS.map((point) => (
            <li key={point} className="flex items-center gap-3 font-semibold">
              <Icone nom="coche" className="size-5 shrink-0" />
              {point}
            </li>
          ))}
        </ul>
        <ApercuTournee />
      </div>
    </aside>
  );
}
