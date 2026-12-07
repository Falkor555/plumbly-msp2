import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { afficherALAdresse } from '../test/routeur';
import { PageConfidentialite } from './PageConfidentialite';

function afficherLaPage() {
  return afficherALAdresse(<PageConfidentialite />, '/confidentialite');
}

describe('mentions légales et confidentialité (US35, cahier des charges 6.2)', () => {
  it('US35 : présente une section par sujet attendu par le RGPD', () => {
    afficherLaPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Mentions légales et confidentialité',
    );
    expect(screen.getAllByRole('heading', { level: 2 }).map((titre) => titre.textContent)).toEqual([
      'Éditeur et hébergement',
      'Responsable du traitement',
      'Données traitées et finalités',
      'Durées de conservation',
      'Destinataires',
      'Cookies et stockage',
      'Vos droits',
    ]);
  });

  it('US35 : donne les durées appliquées par l’application, dont les 6 mois des journaux d’accès', () => {
    afficherLaPage();

    const tableau = screen.getByRole('table', {
      name: 'Durée de conservation de chaque type de donnée',
    });
    const journaux = within(tableau).getByRole('row', { name: /Journaux des connexions/ });
    expect(journaux).toHaveTextContent('6 mois, puis suppression automatique');
    expect(within(tableau).getByRole('row', { name: /Session de connexion/ })).toHaveTextContent(
      '7 jours au plus',
    );
  });

  it('US35 : nomme les services extérieurs qui reçoivent des données', () => {
    afficherLaPage();

    const destinataires = screen.getByRole('heading', { name: 'Destinataires' }).closest('section');
    expect(destinataires).not.toBeNull();
    expect(within(destinataires as HTMLElement).getByText('Anthropic')).toBeInTheDocument();
    expect(within(destinataires as HTMLElement).getByText('Google Fonts')).toBeInTheDocument();
  });

  it('US35 : ne promet pas l’anonymisation sur demande, qui reste une évolution', () => {
    afficherLaPage();

    expect(
      screen.getByText(
        /l’anonymisation d’un client sur demande est prévue dans une version suivante/,
      ),
    ).toBeInTheDocument();
  });

  it('US35 : le logo et le lien du bas ramènent à l’accueil, sans formulaire dans la page', () => {
    const { container } = afficherLaPage();

    expect(screen.getByRole('link', { name: "Plumbly, retour à l'accueil" })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
    expect(container.querySelector('form')).toBeNull();
  });
});
