import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import horizontal from '../../../docs/design/assets/logo-plumbly-horizontal.svg?raw';
import symbole from '../../../docs/design/assets/logo-plumbly-symbole.svg?raw';
import { Logo } from './Logo';

/**
 * Fichiers de référence du logo (#78), importés tels quels (« ?raw ») depuis docs/design/assets.
 */
const REFERENCES = { horizontal, symbole };

function referenceDuLogo(variante: keyof typeof REFERENCES): SVGSVGElement {
  const source = REFERENCES[variante];
  const document = new DOMParser().parseFromString(source, 'image/svg+xml');
  return document.documentElement as unknown as SVGSVGElement;
}

const ATTRIBUTS_DESSINES = [
  'd',
  'cx',
  'cy',
  'r',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'transform',
  'x',
  'y',
  'font-family',
  'font-size',
  'font-weight',
  'letter-spacing',
];

/** Chaque élément dessiné, avec ses attributs de dessin et son texte, dans l'ordre. */
function dessin(svg: Element): string[] {
  return [...svg.querySelectorAll('g, path, circle, text')].map((element) => {
    const attributs = ATTRIBUTS_DESSINES.filter((nom) => element.hasAttribute(nom))
      .map((nom) => `${nom}=${element.getAttribute(nom)}`)
      .join(' ');
    return `${element.tagName} ${attributs} ${element.textContent?.trim() ?? ''}`.trim();
  });
}

describe('logo Plumbly (#78)', () => {
  it.each(['horizontal', 'symbole'] as const)(
    'reprend à l’identique les tracés et le cadrage de la référence (%s)',
    (variante) => {
      const reference = referenceDuLogo(variante);
      const { container } = render(<Logo variante={variante} />);
      const rendu = container.querySelector('svg');

      expect(rendu).not.toBeNull();
      expect(rendu?.getAttribute('viewBox')).toBe(reference.getAttribute('viewBox'));
      expect(dessin(rendu as Element)).toEqual(dessin(reference));
    },
  );

  it('porte le nom accessible « Plumbly » par défaut', () => {
    render(<Logo />);

    expect(screen.getByRole('img', { name: 'Plumbly' })).toBeInTheDocument();
  });

  it('se cache des technologies d’assistance quand son libellé est vide', () => {
    const { container } = render(<Logo libelle="" />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
