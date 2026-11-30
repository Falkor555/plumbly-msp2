import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import feuilleDeStyle from '../index.css?raw';
import { PanneauDeMarque } from './PanneauDeMarque';

/** Bloc CSS d'un sélecteur, en ignorant les espaces. */
function regle(css: string, selecteur: string): string {
  const debut = css.indexOf(`${selecteur} {`);
  return debut === -1 ? '' : css.slice(debut, css.indexOf('}', debut) + 1).replace(/\s+/g, ' ');
}

describe('panneau de marque de la connexion (US35, #78)', () => {
  it('US35 : présente la promesse et les trois repères dans un complément nommé', () => {
    render(<PanneauDeMarque />);

    const panneau = screen.getByRole('complementary', { name: 'Plumbly en bref' });
    expect(panneau).toHaveTextContent('Organisez vos tournées, suivez vos interventions');
    expect(screen.getAllByRole('listitem').map((point) => point.textContent)).toEqual([
      'Planning clair',
      'Tournée du jour',
      'Comptes rendus traçables',
    ]);
  });

  it('US35 : les lignes de tournée sont décoratives et portent la classe animée', () => {
    const { container } = render(<PanneauDeMarque />);

    const lignes = container.querySelector('svg[aria-hidden="true"]');
    expect(lignes).not.toBeNull();
    expect(lignes?.querySelectorAll('path.trace-tournee')).toHaveLength(3);
  });

  it('WCAG 2.2.2 : le tracé dure moins de 5 s et ne se répète pas', () => {
    const animation = regle(feuilleDeStyle, '.trace-tournee');
    const duree = Number(/animation: tracer-tournee ([\d.]+)s/.exec(animation)?.[1]);

    expect(duree).toBeGreaterThan(0);
    expect(duree).toBeLessThan(5);
    expect(animation).toContain('forwards');
    expect(animation).not.toContain('infinite');
  });

  it('WCAG 2.3.3 : aucun mouvement sous prefers-reduced-motion, les lignes restent visibles', () => {
    const debut = feuilleDeStyle.indexOf('@media (prefers-reduced-motion: reduce)');
    const bloc = feuilleDeStyle.slice(debut).replace(/\s+/g, ' ');

    expect(debut).toBeGreaterThan(-1);
    expect(bloc).toMatch(/\.trace-tournee \{ animation: none; stroke-dashoffset: 0; \}/);
  });
});
