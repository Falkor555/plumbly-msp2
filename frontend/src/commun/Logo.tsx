/*
 * Logo Plumbly (#78). Tracés, couleurs et transformation recopiés À L'IDENTIQUE de
 * docs/design/assets/logo-plumbly-*.svg (export Stitch) : ne pas les redessiner ni les retoucher
 * (CLAUDE.md). Les couleurs sont donc écrites en hexadécimal, seule exception aux jetons de la
 * charte ; l'orange #F97316 n'y colore que le point du symbole, jamais un texte.
 * Logo.test.tsx compare ce composant aux fichiers de référence.
 */

interface Props {
  /** « horizontal » : symbole et nom ; « symbole » : le « P » seul. */
  variante?: 'horizontal' | 'symbole';
  className?: string;
  /** Nom accessible ; vide quand un texte voisin nomme déjà l'élément (le logo devient décoratif). */
  libelle?: string;
}

export function Logo({ variante = 'horizontal', className, libelle = 'Plumbly' }: Props) {
  const accessibilite =
    libelle === '' ? { 'aria-hidden': true } : { role: 'img', 'aria-label': libelle };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={variante === 'horizontal' ? '0 0 320 80' : '8 0 80 80'}
      fill="none"
      className={className}
      {...accessibilite}
    >
      <g transform="translate(10, 0) scale(0.8)">
        <path
          d="M 26 18 V 84"
          stroke="#0F766E"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="12"
        />
        <path
          d="M 26 18 H 54 C 70 18, 70 54, 54 54 H 42"
          stroke="#0F766E"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="12"
        />
        <circle cx="44" cy="54" fill="#F97316" r="6" />
      </g>
      {variante === 'horizontal' && (
        <text
          fill="#0F766E"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontSize="40"
          fontWeight="700"
          letterSpacing="-0.03em"
          x="96"
          y="55"
        >
          Plumbly
        </text>
      )}
    </svg>
  );
}
