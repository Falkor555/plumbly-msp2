import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { afficherALAdresse } from '../test/routeur';
import { serveurApi } from '../test/msw/serveur';
import { A_PLANIFIER_DEMO, compteursDemo, PLANNING_DEMO, positionSurLEchelle } from './donneesDemo';
import { PageVitrine } from './PageVitrine';

function afficherLaVitrine() {
  return afficherALAdresse(<PageVitrine />, '/');
}

describe('page vitrine (US35, #78)', () => {
  it('US35 : présente Plumbly avec un titre de niveau 1 et une section par thème', () => {
    afficherLaVitrine();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Organisez vos tournées, suivez vos interventions',
    );
    expect(screen.getAllByRole('heading', { level: 2 }).map((titre) => titre.textContent)).toEqual([
      'Vos interventions méritent un suivi clair.',
      'Plumbly centralise l’organisation de vos interventions.',
      'Le bureau et le terrain, chacun avec son outil.',
      'L’essentiel pour piloter vos interventions.',
      'Gagnez en visibilité, sans complexifier votre organisation.',
      'Organisez vos tournées avec Plumbly.',
    ]);
  });

  it('US35 : chaque accès à l’application mène à la page de connexion', () => {
    afficherLaVitrine();

    const acces = [
      ...screen.getAllByRole('link', { name: /Se connecter/ }),
      screen.getByRole('link', { name: /Accéder à mon espace/ }),
    ];
    expect(acces).toHaveLength(3);
    for (const lien of acces) {
      expect(lien).toHaveAttribute('href', '/connexion');
    }
  });

  it('US35 : la navigation de l’en-tête pointe vers des sections présentes dans la page', () => {
    const { container } = afficherLaVitrine();

    const navigation = screen.getByRole('navigation', { name: 'Sections de la page' });
    for (const lien of within(navigation).getAllByRole('link')) {
      const cible = lien.getAttribute('href') ?? '';
      expect(container.querySelector(cible)).not.toBeNull();
    }
  });

  it('US35 : propose un lien d’évitement vers le contenu principal', () => {
    afficherLaVitrine();

    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute(
      'href',
      '#contenu',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenu');
  });

  it('US35 : n’affiche ni formulaire ni champ de saisie (aucune donnée n’est collectée)', () => {
    const { container } = afficherLaVitrine();

    expect(container.querySelector('form, input, textarea, select')).toBeNull();
  });

  it('US35 : n’envoie aucune requête à l’API', async () => {
    const requetes: string[] = [];
    const noter = ({ request }: { request: Request }) => requetes.push(request.url);
    serveurApi.events.on('request:start', noter);
    afficherLaVitrine();

    await new Promise((resolve) => setTimeout(resolve, 50));
    serveurApi.events.removeListener('request:start', noter);
    expect(requetes).toEqual([]);
  });

  it('US35 : cache les aperçus décoratifs et les résume par une phrase lisible', () => {
    const { container } = afficherLaVitrine();

    const apercus = container.querySelectorAll('figure');
    expect(apercus).toHaveLength(4);
    for (const apercu of apercus) {
      expect(apercu.querySelector('figcaption')?.textContent?.trim()).not.toBe('');
      expect(apercu.querySelector('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(screen.getByText(/Aperçu du planning du jeudi 24 octobre 2024/)).toBeInTheDocument();
  });
});

describe('données de démonstration de la vitrine (#78)', () => {
  const toutes = [...PLANNING_DEMO.flatMap((ligne) => ligne.interventions), ...A_PLANIFIER_DEMO];

  it('n’emploie que les références IT-897 à IT-910, chacune une seule fois', () => {
    const numeros = toutes.map((intervention) => Number(intervention.reference.slice(3)));

    expect(new Set(numeros).size).toBe(numeros.length);
    for (const numero of numeros) {
      expect(numero).toBeGreaterThanOrEqual(897);
      expect(numero).toBeLessThanOrEqual(910);
    }
  });

  it('accorde les statuts à l’heure affichée (09:42) : terminées avant, planifiées après, en cours à cheval', () => {
    for (const intervention of toutes.filter((i) => i.debut !== undefined)) {
      const debut = intervention.debut ?? '';
      const fin = intervention.fin ?? '';
      if (intervention.statut === 'TERMINEE') expect(fin <= '09:42').toBe(true);
      if (intervention.statut === 'PLANIFIEE') expect(debut > '09:42').toBe(true);
      if (intervention.statut === 'EN_COURS') expect(debut <= '09:42' && fin > '09:42').toBe(true);
    }
  });

  it('compte 3 à planifier, 2 planifiées, 1 en cours et 2 terminées', () => {
    expect(compteursDemo()).toEqual({ A_PLANIFIER: 3, PLANIFIEE: 2, EN_COURS: 1, TERMINEE: 2 });
  });

  it('place chaque créneau dans l’échelle 08:00–14:00 du planning', () => {
    expect(positionSurLEchelle('08:00', '09:30')).toEqual({ gauche: 0, largeur: 25 });
    for (const intervention of PLANNING_DEMO.flatMap((ligne) => ligne.interventions)) {
      const { gauche, largeur } = positionSurLEchelle(
        intervention.debut ?? '',
        intervention.fin ?? '',
      );
      expect(gauche).toBeGreaterThanOrEqual(0);
      expect(gauche + largeur).toBeLessThanOrEqual(100);
    }
  });
});
